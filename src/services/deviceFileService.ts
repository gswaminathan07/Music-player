import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory, FileInfo } from '@capacitor/filesystem';
import { Track, TrackMood } from '../types/music';
import {
  offlineStorage,
  getCanonicalAudioMimeType,
  NativeAwareTrack,
} from './offlineStorage';
import { cleanTrackMetadata } from '../utils/trackFormatter';
import { readAudioTags } from './audioTagReader';
import { aiService } from './aiService';

const AUDIO_EXTENSIONS = /\.(mp3|wav|flac|m4a|aac|ogg|oga|opus|aiff|aif|alac|wma|weba|mid|midi|mp4)$/i;
const MAX_SCAN_DEPTH = 8;
const TAG_HEADER_SLICE_BYTES = 1024 * 1024; // 1MB header read limit
const FALLBACK_BRIDGE_READ_LIMIT = 15 * 1024 * 1024; // 15MB safety ceiling for base64 bridge fallback

export interface ScanProgress {
  current: number;
  total: number;
  filename: string;
  percent: number;
}

export const isAndroidDevice = (): boolean => {
  if (typeof navigator === 'undefined') return false;
  return Capacitor.getPlatform() === 'android' || /Android/i.test(navigator.userAgent || '');
};

export const isMobileDevice = (): boolean => {
  if (typeof navigator === 'undefined') return false;
  return (
    Capacitor.isNativePlatform() ||
    /Android|iPhone|iPad|iPod|webOS|BlackBerry|IEMobile|Opera Mini/i.test(
      navigator.userAgent || ''
    )
  );
};

export interface ProcessResult {
  successTracks: Track[];
  failedFiles: Array<{ file: File; reason: string }>;
}

export interface DeviceAudioFile extends File {
  nativeUri?: string;
  nativePath?: string;
  nativeDirectory?: Directory;
  nativeSize?: number;
}

class DeviceFileService {
  /**
   * Ensures Android / Capacitor storage read permissions are granted before scanning filesystem.
   */
  private async ensureStoragePermissions(): Promise<void> {
    if (!Capacitor.isNativePlatform()) return;

    try {
      const current = await Filesystem.checkPermissions();
      if (current.publicStorage === 'granted') return;

      const requested = await Filesystem.requestPermissions();
      if (requested.publicStorage === 'denied') {
        throw new Error(
          'Storage permission denied. Please grant Audio/Files permission in Android App Settings.'
        );
      }
    } catch (err: any) {
      if (err?.message?.includes('permission denied')) {
        throw err;
      }
      // On Android 13+ scoped storage, checkPermissions may report prompt until media permissions resolve
    }
  }

  /**
   * Wraps a Capacitor FileInfo entry as a lightweight DeviceAudioFile without copying audio bytes to JS heap.
   */
  private createDeviceAudioFile(
    entry: FileInfo,
    relativePath: string,
    directory: Directory
  ): DeviceAudioFile {
    const canonicalMime = getCanonicalAudioMimeType(entry.name);
    const actualSize = typeof entry.size === 'number' && entry.size >= 0 ? entry.size : 0;

    const file = new File([], entry.name, {
      type: canonicalMime,
      lastModified: entry.mtime || Date.now(),
    }) as DeviceAudioFile;

    file.nativeUri = entry.uri;
    file.nativePath = relativePath;
    file.nativeDirectory = directory;
    file.nativeSize = actualSize;

    try {
      Object.defineProperty(file, 'size', {
        value: actualSize,
        writable: false,
        enumerable: true,
        configurable: true,
      });
    } catch {
      // Fallback relies on file.nativeSize
    }

    return file;
  }

  /**
   * Recursively scans a native Android directory via @capacitor/filesystem readdir().
   */
  private async scanNativeDirectoryRecursive(
    directory: Directory,
    basePath: string,
    results: DeviceAudioFile[],
    seenKeys: Set<string>,
    depth: number = 0
  ): Promise<void> {
    if (depth > MAX_SCAN_DEPTH) return;

    let entries: FileInfo[] = [];
    try {
      const res = await Filesystem.readdir({ path: basePath, directory });
      entries = res.files || [];
    } catch {
      // Directory may not exist or may not be accessible on this device
      return;
    }

    for (const entry of entries) {
      if (!entry.name || entry.name.startsWith('.') || entry.name === 'Android') {
        continue;
      }

      const entryPath = basePath ? `${basePath}/${entry.name}` : entry.name;

      if (entry.type === 'directory') {
        await this.scanNativeDirectoryRecursive(
          directory,
          entryPath,
          results,
          seenKeys,
          depth + 1
        );
        continue;
      }

      if (!AUDIO_EXTENSIONS.test(entry.name)) {
        continue;
      }

      let resolvedEntry = entry;
      if (!resolvedEntry.uri) {
        try {
          const statRes = await Filesystem.stat({ path: entryPath, directory });
          resolvedEntry = {
            ...entry,
            uri: statRes.uri,
            size: statRes.size ?? entry.size,
            mtime: statRes.mtime ?? entry.mtime,
          };
        } catch {
          // Keep existing entry metadata if stat is unsupported
        }
      }

      const uriKey = resolvedEntry.uri || `${directory}:${entryPath}`;
      const sizeKey = `${entry.name.toLowerCase()}::${resolvedEntry.size || 0}`;
      if (seenKeys.has(uriKey) || seenKeys.has(sizeKey)) {
        continue;
      }

      seenKeys.add(uriKey);
      seenKeys.add(sizeKey);
      results.push(this.createDeviceAudioFile(resolvedEntry, entryPath, directory));
    }
  }

  /**
   * Scans Android's native Directory.Documents and external /Music folders using @capacitor/filesystem.
   */
  private async scanNativeAudioDirectories(): Promise<DeviceAudioFile[]> {
    await this.ensureStoragePermissions();

    const discovered: DeviceAudioFile[] = [];
    const seenKeys = new Set<string>();

    const scanTargets: Array<{ directory: Directory; path: string }> = [
      { directory: Directory.Documents, path: '' },
      { directory: Directory.ExternalStorage, path: 'Music' },
      { directory: Directory.ExternalStorage, path: 'Documents/Music' },
    ];

    for (const target of scanTargets) {
      await this.scanNativeDirectoryRecursive(
        target.directory,
        target.path,
        discovered,
        seenKeys,
        0
      );
    }

    return discovered;
  }

  /**
   * Scans device Documents and Music directories via @capacitor/filesystem.
   */
  async selectDeviceFiles(): Promise<File[]> {
    return this.scanNativeAudioDirectories();
  }

  /**
   * Scans native Android Directory.Documents and external /Music folders via @capacitor/filesystem.
   */
  async selectDeviceFolder(): Promise<File[]> {
    return this.scanNativeAudioDirectories();
  }

  private isAudio(file: File): boolean {
    if (
      file.type &&
      (file.type.startsWith('audio/') ||
        file.type.includes('mp4') ||
        file.type.includes('flac') ||
        file.type.includes('ogg') ||
        file.type.includes('wav') ||
        file.type.includes('mpeg') ||
        file.type.includes('aac'))
    ) {
      return true;
    }
    return AUDIO_EXTENSIONS.test(file.name);
  }

  private decodeBase64ToBytes(base64: string): Uint8Array {
    const clean = base64.includes(',') ? base64.split(',')[1] : base64;
    const binary = atob(clean);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  }

  /**
   * Reads only bounded header bytes for ID3 / M4A metadata extraction so large lossless files never OOM WebView.
   */
  private async readHeaderFileForTags(
    file: DeviceAudioFile,
    canonicalMime: string
  ): Promise<File | null> {
    if (!file.nativeUri) {
      return file.size > 0 ? file : null;
    }

    const convertedSrc = offlineStorage.convertNativeUriToSrc(file.nativeUri);
    if (convertedSrc) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 2500);
        const res = await fetch(convertedSrc, {
          headers: { Range: `bytes=0-${TAG_HEADER_SLICE_BYTES - 1}` },
          signal: controller.signal,
        });
        clearTimeout(timeoutId);

        if (res.ok) {
          if (res.body && typeof res.body.getReader === 'function') {
            const reader = res.body.getReader();
            const chunks: Uint8Array[] = [];
            let totalBytes = 0;

            while (totalBytes < TAG_HEADER_SLICE_BYTES) {
              const { done, value } = await reader.read();
              if (done || !value) break;

              const remaining = TAG_HEADER_SLICE_BYTES - totalBytes;
              const slice = value.byteLength > remaining ? value.subarray(0, remaining) : value;
              chunks.push(slice);
              totalBytes += slice.byteLength;

              if (totalBytes >= TAG_HEADER_SLICE_BYTES) {
                await reader.cancel().catch(() => {});
                break;
              }
            }

            if (totalBytes > 0) {
              const combined = new Uint8Array(totalBytes);
              let offset = 0;
              for (const chunk of chunks) {
                combined.set(chunk, offset);
                offset += chunk.byteLength;
              }
              return new File([combined], file.name, { type: canonicalMime });
            }
          } else {
            const buf = await res.arrayBuffer();
            const bounded = buf.byteLength > TAG_HEADER_SLICE_BYTES
              ? buf.slice(0, TAG_HEADER_SLICE_BYTES)
              : buf;
            return new File([bounded], file.name, { type: canonicalMime });
          }
        }
      } catch {
        // Fall through to bounded Filesystem.readFile fallback
      }
    }

    const totalSize = file.nativeSize ?? file.size;
    if (file.nativePath && file.nativeDirectory && totalSize > 0 && totalSize <= FALLBACK_BRIDGE_READ_LIMIT) {
      try {
        const readRes = await Filesystem.readFile({
          path: file.nativePath,
          directory: file.nativeDirectory,
        });
        if (typeof readRes.data === 'string') {
          const bytes = this.decodeBase64ToBytes(readRes.data);
          return new File([bytes.buffer as ArrayBuffer], file.name, { type: canonicalMime });
        }
        if (readRes.data instanceof Blob) {
          return new File([readRes.data], file.name, { type: canonicalMime });
        }
      } catch {
        // Fallback safely to filename heuristics
      }
    }

    return null;
  }

  /**
   * Fast, reliable acoustic heuristics extracted instantly from file naming & tags.
   */
  private extractMetadataFromFilename(filename: string): {
    title: string;
    artist: string;
    album: string;
    genre: string;
    mood: TrackMood;
    bpm: number;
    vibeSummary: string;
  } {
    const { title, artist } = cleanTrackMetadata(filename);
    const album = '';

    const lower = filename.toLowerCase();
    let genre = 'Electronic';
    let mood: TrackMood = 'Chill';
    let bpm = 110;
    let vibeSummary = 'Direct device audio file';

    if (lower.includes('lofi') || lower.includes('lo-fi') || lower.includes('chill') || lower.includes('coffee')) {
      genre = 'Lo-Fi Hip Hop';
      mood = 'Chill';
      bpm = 85;
      vibeSummary = 'Relaxing Lo-Fi beats with warm cassette textures.';
    } else if (lower.includes('synth') || lower.includes('wave') || lower.includes('80s') || lower.includes('retro')) {
      genre = 'Synthwave';
      mood = 'Groovy';
      bpm = 124;
      vibeSummary = 'Vintage analog synthesizers and driving arpeggios.';
    } else if (lower.includes('rock') || lower.includes('guitar') || lower.includes('band')) {
      genre = 'Indie Rock';
      mood = 'Energetic';
      bpm = 130;
      vibeSummary = 'Crisp organic instruments with lively melodic presence.';
    } else if (lower.includes('ambient') || lower.includes('sleep') || lower.includes('meditation') || lower.includes('focus') || lower.includes('drone')) {
      genre = 'Ambient';
      mood = 'Ambient';
      bpm = 70;
      vibeSummary = 'Atmospheric soundscapes for deep concentration.';
    } else if (lower.includes('rap') || lower.includes('hip') || lower.includes('trap') || lower.includes('beat')) {
      genre = 'Hip Hop';
      mood = 'Energetic';
      bpm = 135;
      vibeSummary = 'Punchy rhythm section with high dynamic energy.';
    } else if (lower.includes('jazz') || lower.includes('piano') || lower.includes('soul')) {
      genre = 'Neo-Soul / Jazz';
      mood = 'Chill';
      bpm = 95;
      vibeSummary = 'Soulful acoustic arrangements with warm harmonies.';
    } else if (lower.includes('pop') || lower.includes('dance') || lower.includes('club') || lower.includes('edm')) {
      genre = 'Dance / Pop';
      mood = 'Energetic';
      bpm = 128;
      vibeSummary = 'Uplifting tempo crafted for movement and positivity.';
    } else if (lower.includes('acoustic') || lower.includes('folk')) {
      genre = 'Acoustic';
      mood = 'Uplifting';
      bpm = 100;
      vibeSummary = 'Natural acoustic timbre and gentle melodic flow.';
    }

    return { title, artist, album, genre, mood, bpm, vibeSummary };
  }

  /**
   * Processes native Android filesystem audio entries (or dropped web Files) offline-first.
   * Registers native device URIs in offlineStorage without duplicating raw binaries or leaking blob: URLs.
   */
  async processDeviceFiles(
    files: File[],
    onProgress?: (progress: ScanProgress) => void,
    existingTracks: Track[] = []
  ): Promise<ProcessResult> {
    if (!files || files.length === 0) {
      return { successTracks: [], failedFiles: [] };
    }

    const failedFiles: Array<{ file: File; reason: string }> = [];

    // Build deduplication sets from existing local library (offline-first, zero server calls)
    const existingUriSet = new Set<string>();
    const existingFileSet = new Set<string>();
    existingTracks.forEach((t) => {
      const nativeTrack = t as NativeAwareTrack;
      if (nativeTrack.nativeUri) {
        existingUriSet.add(nativeTrack.nativeUri);
      }
      const fileKey = `${(t.title || '').toLowerCase().trim()}::${t.fileSize || 0}::${Math.round((t.fileSize || 0) / 32768)}`;
      if (fileKey && fileKey !== '::0::0') existingFileSet.add(fileKey);
    });

    const validFiles = files.filter((f) => this.isAudio(f));
    files.forEach((f) => {
      if (!this.isAudio(f)) {
        failedFiles.push({ file: f, reason: 'Unsupported non-audio file format' });
      }
    });

    if (validFiles.length === 0) {
      return { successTracks: [], failedFiles };
    }

    const gradients = [
      'from-violet-600 via-indigo-600 to-sky-600',
      'from-pink-600 via-purple-600 to-indigo-800',
      'from-emerald-600 via-teal-700 to-cyan-800',
      'from-amber-500 via-orange-600 to-rose-700',
      'from-cyan-600 via-blue-700 to-indigo-900',
      'from-rose-600 via-pink-600 to-purple-800',
      'from-fuchsia-600 via-purple-700 to-slate-900',
      'from-teal-500 via-emerald-600 to-blue-800',
    ];

    const successTracks: Track[] = [];

    for (let i = 0; i < validFiles.length; i++) {
      const file = validFiles[i] as DeviceAudioFile;
      const fileSize = file.nativeSize ?? file.size;

      if (onProgress) {
        onProgress({
          current: i + 1,
          total: validFiles.length,
          filename: file.name,
          percent: Math.round(((i + 1) / validFiles.length) * 100),
        });
      }

      try {
        if (file.nativeUri && existingUriSet.has(file.nativeUri)) {
          failedFiles.push({ file, reason: `Skipped: "${file.name}" already indexed in library` });
          continue;
        }

        const ext = (file.name.split('.').pop()?.toUpperCase() || 'MP3') as any;
        const isM4a = ext === 'M4A' || ext === 'AAC' || ext === 'MP4';
        const canonicalMime = getCanonicalAudioMimeType(file.name, file.type);

        const meta = this.extractMetadataFromFilename(file.name);
        const tagSourceFile = await this.readHeaderFileForTags(file, canonicalMime);
        const tags = tagSourceFile ? await readAudioTags(tagSourceFile).catch(() => null) : null;

        const cleaned = cleanTrackMetadata(
          tags?.title || meta.title,
          tags?.artist || meta.artist,
          tags?.album || meta.album
        );
        const title = cleaned.title || file.name.replace(/\.[^/.]+$/, '').trim();
        const artist = cleaned.artist || 'Local Upload';
        const album = cleaned.album || tags?.album || '';
        const genre = tags?.genre || meta.genre;
        const coverUrl = tags?.coverUrl;

        const exactFileKey = `${title.toLowerCase().trim()}::${fileSize}::${Math.round(fileSize / 32768)}`;
        if (existingFileSet.has(exactFileKey)) {
          failedFiles.push({ file, reason: `Skipped: "${title}" already exists in library` });
          continue;
        }

        const existingTrackMatch = existingTracks.find(
          (t) =>
            `${(t.title || '').toLowerCase().trim()}::${t.fileSize || 0}` ===
            `${title.toLowerCase().trim()}::${fileSize}`
        ) as NativeAwareTrack | undefined;

        const trackId =
          existingTrackMatch?.blobId ||
          existingTrackMatch?.id ||
          `track-${Date.now()}-${i}-${Math.random().toString(36).substring(2, 7)}`;

        const finalIsM4a = isM4a || tags?.format === 'M4A';
        const finalFormat = finalIsM4a ? 'M4A' : ext;
        const finalBitrate =
          tags?.bitrate ||
          (finalIsM4a
            ? '256 kbps (AAC HQ)'
            : ext === 'FLAC' || ext === 'WAV'
            ? 'Lossless Hi-Res'
            : '320 kbps');

        let resolvedPlaybackUrl = '';
        let duration = tags?.duration || existingTrackMatch?.duration || 0;

        if (file.nativeUri) {
          // Native Capacitor path: register URI pointer and stream directly via Capacitor.convertFileSrc()
          resolvedPlaybackUrl = await offlineStorage.registerNativeUri(trackId, file.nativeUri, {
            path: file.nativePath,
            directory: file.nativeDirectory,
            mimeType: canonicalMime,
            size: fileSize,
          });

          if (!duration && resolvedPlaybackUrl) {
            duration = await this.probeAudioDuration(resolvedPlaybackUrl, fileSize);
          }
        } else {
          // Non-native fallback (e.g. desktop drag-and-drop): normalize M4A/AAC -> audio/mp4, probe safely & revoke
          const normalizedBlob = offlineStorage.normalizeAudioBlob(file, {
            format: finalFormat,
            title,
          });

          if (!duration) {
            const tempProbeUrl = URL.createObjectURL(normalizedBlob);
            try {
              duration = await this.probeAudioDuration(tempProbeUrl, fileSize);
            } finally {
              try {
                URL.revokeObjectURL(tempProbeUrl);
              } catch {
                // Ignore revocation error
              }
            }
          }

          await offlineStorage.saveAudioBlob(trackId, normalizedBlob, {
            format: finalFormat,
            title,
          });
        }

        if (!duration || duration <= 0) {
          duration = Math.max(30, Math.min(600, Math.round(fileSize / (1024 * 32))));
        }

        const gradient = existingTrackMatch?.coverGradient || gradients[i % gradients.length];

        // Classify genre, mood/vibe, BPM, and language from extracted M4A/ID3 tags & filename cues
        const classified = aiService.classifyTrackAttributes({
          title,
          artist,
          album,
          genre,
          mood: meta.mood,
          bpm: meta.bpm,
          format: finalFormat,
        });

        const localTrack: NativeAwareTrack = {
          id: trackId,
          title,
          artist,
          album,
          duration,
          genre: classified.genre,
          mood: classified.mood,
          bpm: classified.bpm,
          coverGradient: gradient,
          coverUrl: existingTrackMatch?.coverUrl || coverUrl,
          audioUrl: resolvedPlaybackUrl,
          nativeUri: file.nativeUri,
          nativePath: file.nativePath,
          nativeDirectory: file.nativeDirectory,
          isLocal: true,
          isOfflineAvailable: true,
          isCloudSynced: false,
          uploadedAt: existingTrackMatch?.uploadedAt || Date.now(),
          format: finalFormat,
          bitrate: finalBitrate,
          fileSize,
          playCount: existingTrackMatch?.playCount || 0,
          liked: existingTrackMatch?.liked || false,
          blobId: trackId,
          vibeSummary: classified.vibeSummary,
          language: classified.language,
          culturalGenre: classified.culturalGenre,
        };

        successTracks.push(localTrack);
        if (file.nativeUri) existingUriSet.add(file.nativeUri);
        existingFileSet.add(exactFileKey);
      } catch (fileErr: any) {
        failedFiles.push({
          file,
          reason: `Failed to index: ${fileErr?.message || 'Filesystem error or corrupt file'}`,
        });
      }
    }

    // Persist track metadata & native URI pointers in IndexedDB
    if (successTracks.length > 0) {
      await offlineStorage.saveTracks(successTracks).catch((err) => {
        console.warn('Could not save tracks to IndexedDB:', err);
      });
    }

    return { successTracks, failedFiles };
  }

  private probeAudioDuration(audioUrl: string, fileSize: number): Promise<number> {
    return new Promise((resolve) => {
      // Estimate fallback from filesize: ~1MB is approx 45 seconds for 192-320kbps MP3
      const estimatedSecs = Math.max(30, Math.min(600, Math.round(fileSize / (1024 * 32))));

      const audio = new Audio();
      let resolved = false;

      const cleanup = () => {
        try {
          audio.pause();
          audio.removeAttribute('src');
          audio.load();
        } catch {
          // Ignore cleanup errors
        }
      };

      const timer = setTimeout(() => {
        if (!resolved) {
          resolved = true;
          cleanup();
          resolve(estimatedSecs);
        }
      }, 600);

      audio.addEventListener(
        'loadedmetadata',
        () => {
          if (!resolved) {
            resolved = true;
            clearTimeout(timer);
            const dur = Math.round(audio.duration);
            cleanup();
            resolve(Number.isFinite(dur) && dur > 0 ? dur : estimatedSecs);
          }
        },
        { once: true }
      );

      audio.addEventListener(
        'error',
        () => {
          if (!resolved) {
            resolved = true;
            clearTimeout(timer);
            cleanup();
            resolve(estimatedSecs);
          }
        },
        { once: true }
      );

      audio.preload = 'metadata';
      audio.src = audioUrl;
    });
  }
}

export const deviceFileService = new DeviceFileService();
