import { Capacitor } from '@capacitor/core';
import { Track, Playlist, SmartFolder } from '../types/music';

const DB_NAME = 'Vettify_OfflineDB';
const DB_VERSION = 3;

export interface NativeAudioRef {
  trackId: string;
  uri: string;
  path?: string;
  directory?: string;
  mimeType: string;
  size?: number;
  updatedAt: number;
}

export type NativeAwareTrack = Track & {
  nativeUri?: string;
  nativePath?: string;
  nativeDirectory?: string;
};

/**
 * Strictly normalizes audio MIME types across Android & WebView demuxers.
 * M4A, AAC, and MP4 containers are always mapped to "audio/mp4".
 */
export function getCanonicalAudioMimeType(formatOrName?: string, rawMime?: string): string {
  const hint = (formatOrName || '').toLowerCase();
  const mime = (rawMime || '').toLowerCase();

  if (
    /\b(m4a|aac|mp4)\b/.test(hint) ||
    /\.(m4a|aac|mp4)(\?.*)?$/i.test(hint) ||
    mime.includes('mp4') ||
    mime.includes('m4a') ||
    mime.includes('aac')
  ) {
    return 'audio/mp4';
  }
  if (/\bflac\b/.test(hint) || /\.flac(\?.*)?$/i.test(hint) || mime.includes('flac')) {
    return 'audio/flac';
  }
  if (/\bwav\b/.test(hint) || /\.wav(\?.*)?$/i.test(hint) || mime.includes('wav')) {
    return 'audio/wav';
  }
  if (/\b(ogg|oga)\b/.test(hint) || /\.(ogg|oga)(\?.*)?$/i.test(hint) || mime.includes('ogg')) {
    return 'audio/ogg';
  }
  if (/\bopus\b/.test(hint) || /\.opus(\?.*)?$/i.test(hint) || mime.includes('opus')) {
    return 'audio/opus';
  }
  if (/\b(weba|webm)\b/.test(hint) || /\.(weba|webm)(\?.*)?$/i.test(hint) || mime.includes('webm')) {
    return 'audio/webm';
  }
  if (/\b(aiff|aif)\b/.test(hint) || /\.(aiff|aif)(\?.*)?$/i.test(hint) || mime.includes('aiff')) {
    return 'audio/aiff';
  }
  if (mime.startsWith('audio/') && mime !== 'application/octet-stream') {
    return rawMime!;
  }
  return 'audio/mpeg';
}

class OfflineStorage {
  private dbPromise: Promise<IDBDatabase> | null = null;

  // Deterministic playback URLs mapped from native Capacitor URIs (zero blob: leaks)
  private resolvedUrlCache: Map<string, string> = new Map();
  // Session-only web fallback blob URLs, strictly revoked on replacement/cleanup
  private ephemeralBlobUrls: Map<string, string> = new Map();

  private openDB(): Promise<IDBDatabase> {
    if (this.dbPromise) return this.dbPromise;

    this.dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = (event: IDBVersionChangeEvent) => {
        const db = (event.target as IDBOpenDBRequest).result;

        if (!db.objectStoreNames.contains('audio_blobs')) {
          db.createObjectStore('audio_blobs');
        }
        if (!db.objectStoreNames.contains('native_uris')) {
          db.createObjectStore('native_uris', { keyPath: 'trackId' });
        }
        if (!db.objectStoreNames.contains('tracks')) {
          db.createObjectStore('tracks', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('playlists')) {
          db.createObjectStore('playlists', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('folders')) {
          db.createObjectStore('folders', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('app_state')) {
          db.createObjectStore('app_state');
        }
      };

      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => {
          db.close();
          this.dbPromise = null;
        };
        resolve(db);
      };

      request.onerror = () => {
        this.dbPromise = null;
        reject(request.error);
      };
    });

    return this.dbPromise;
  }

  /**
   * Normalizes audio blob MIME type ensuring M4A/AAC files strictly resolve to "audio/mp4".
   */
  public normalizeAudioBlob(blob: Blob, trackHint?: Partial<Track>): Blob {
    if (!blob) return blob;
    const hintStr = [trackHint?.format || '', trackHint?.title || '', (blob as any).name || '']
      .filter(Boolean)
      .join(' ');
    const targetMime = getCanonicalAudioMimeType(hintStr, blob.type);

    if (blob.type === targetMime) {
      return blob;
    }
    return new Blob([blob], { type: targetMime });
  }

  /**
   * Converts a native device URI (file:// or content://) to a WebView-streamable URL via Capacitor.
   * Never trusts stale blob: URLs across sessions.
   */
  public convertNativeUriToSrc(uri?: string): string {
    if (!uri || uri.startsWith('blob:')) return '';
    if (
      uri.startsWith('http://') ||
      uri.startsWith('https://') ||
      uri.startsWith('capacitor://') ||
      uri.startsWith('data:')
    ) {
      return uri;
    }
    try {
      return Capacitor.convertFileSrc(uri);
    } catch {
      return uri;
    }
  }

  private revokeEphemeralBlobUrl(key: string): void {
    const existing = this.ephemeralBlobUrls.get(key);
    if (existing && existing.startsWith('blob:')) {
      try {
        URL.revokeObjectURL(existing);
      } catch {
        // Ignore revocation errors
      }
    }
    this.ephemeralBlobUrls.delete(key);
  }

  private clearAllEphemeralBlobUrls(): void {
    this.ephemeralBlobUrls.forEach((url) => {
      if (url.startsWith('blob:')) {
        try {
          URL.revokeObjectURL(url);
        } catch {
          // Ignore revocation errors
        }
      }
    });
    this.ephemeralBlobUrls.clear();
  }

  private sanitizeTrackForPersistence(track: Track): NativeAwareTrack {
    const t = { ...track } as NativeAwareTrack;

    // Never persist ephemeral blob: URLs to IndexedDB
    if (t.audioUrl && t.audioUrl.startsWith('blob:')) {
      t.audioUrl = '';
    }
    if (t.coverUrl && t.coverUrl.startsWith('blob:')) {
      t.coverUrl = undefined;
    }

    // If nativeUri is attached, store canonical playback URL or empty so it re-converts deterministically
    if (t.nativeUri) {
      const converted = this.convertNativeUriToSrc(t.nativeUri);
      if (converted) {
        this.resolvedUrlCache.set(t.id, converted);
        if (t.blobId) this.resolvedUrlCache.set(t.blobId, converted);
        t.audioUrl = converted;
      }
    } else if (t.audioUrl && t.audioUrl.startsWith('/api/')) {
      // Strip legacy Express server API paths when no remote backend exists
      if (Capacitor.isNativePlatform()) {
        t.audioUrl = '';
      }
    }

    return t;
  }

  // --- Native File URI References (Zero Binary Duplication) ---
  public registerNativeUriSync(trackId: string, nativeUri: string): string {
    if (!trackId || !nativeUri) return '';
    const converted = this.convertNativeUriToSrc(nativeUri);
    if (converted) {
      this.resolvedUrlCache.set(trackId, converted);
    }
    return converted;
  }

  public async registerNativeUri(
    trackId: string,
    uri: string,
    meta?: { path?: string; directory?: string; mimeType?: string; size?: number }
  ): Promise<string> {
    if (!trackId || !uri) return '';
    const converted = this.registerNativeUriSync(trackId, uri);

    const record: NativeAudioRef = {
      trackId,
      uri,
      path: meta?.path,
      directory: meta?.directory,
      mimeType: getCanonicalAudioMimeType(meta?.path || uri, meta?.mimeType),
      size: meta?.size,
      updatedAt: Date.now(),
    };

    const db = await this.openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(['native_uris', 'audio_blobs'], 'readwrite');
      tx.objectStore('native_uris').put(record);
      // Purge any legacy duplicated binary blob for this track to reclaim device storage
      tx.objectStore('audio_blobs').delete(trackId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });

    this.revokeEphemeralBlobUrl(trackId);
    return converted;
  }

  public async getNativeUriRef(trackId: string): Promise<NativeAudioRef | null> {
    if (!trackId) return null;
    const db = await this.openDB();

    const readKey = (key: string): Promise<NativeAudioRef | null> =>
      new Promise((resolve) => {
        const tx = db.transaction('native_uris', 'readonly');
        const req = tx.objectStore('native_uris').get(key);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => resolve(null);
      });

    let ref = await readKey(trackId);
    if (!ref && trackId.startsWith('cloud-')) {
      ref = await readKey(trackId.replace(/^cloud-/, ''));
    }
    if (!ref && !trackId.startsWith('cloud-')) {
      ref = await readKey(`cloud-${trackId}`);
    }
    return ref;
  }

  public async getAllNativeUriRefs(): Promise<NativeAudioRef[]> {
    const db = await this.openDB();
    return new Promise((resolve) => {
      const tx = db.transaction('native_uris', 'readonly');
      const req = tx.objectStore('native_uris').getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => resolve([]);
    });
  }

  // --- Audio Storage (Native URI First, Legacy Web Blob Cleanup) ---
  async saveAudioBlob(
    trackId: string,
    blob: Blob,
    trackHint?: Partial<NativeAwareTrack>
  ): Promise<void> {
    if (!trackId || !blob) return;

    // If a native device URI is present, store ONLY the URI pointer instead of duplicating binary bytes
    const nativeUri = (blob as any)?.nativeUri || trackHint?.nativeUri;
    if (nativeUri) {
      await this.registerNativeUri(trackId, nativeUri, {
        path: (blob as any)?.nativePath || trackHint?.nativePath,
        directory: (blob as any)?.nativeDirectory || trackHint?.nativeDirectory,
        mimeType: getCanonicalAudioMimeType(
          `${trackHint?.format || ''} ${trackHint?.title || ''} ${(blob as any)?.name || ''}`,
          blob.type
        ),
        size: (blob as any)?.nativeSize ?? blob.size,
      });
      return;
    }

    // Never store empty 0-byte wrapper files or duplicate binaries on native Capacitor
    if (blob.size === 0 || Capacitor.isNativePlatform()) {
      return;
    }

    // Web-only fallback: normalize MIME type (M4A/AAC -> audio/mp4) and store WITHOUT leaking eager blob: URLs
    const pureBlob = this.normalizeAudioBlob(blob, trackHint);
    this.revokeEphemeralBlobUrl(trackId);

    const db = await this.openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('audio_blobs', 'readwrite');
      const store = tx.objectStore('audio_blobs');
      const req = store.put(pureBlob, trackId);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  }

  async getAudioBlob(trackId: string): Promise<Blob | null> {
    if (!trackId) return null;
    const db = await this.openDB();
    const tryKey = (key: string): Promise<Blob | null> => {
      return new Promise((resolve) => {
        const tx = db.transaction('audio_blobs', 'readonly');
        const store = tx.objectStore('audio_blobs');
        const req = store.get(key);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => resolve(null);
      });
    };

    let result = await tryKey(trackId);
    if (!result && trackId.startsWith('cloud-')) {
      result = await tryKey(trackId.replace(/^cloud-/, ''));
    }
    if (!result && !trackId.startsWith('cloud-')) {
      result = await tryKey(`cloud-${trackId}`);
    }
    return result;
  }

  async getAudioBlobForTrack(track: Partial<Track>): Promise<Blob | null> {
    if (!track) return null;

    // When a native device URI exists, playback streams from filesystem via convertFileSrc without blob duplication
    if ((track as NativeAwareTrack).nativeUri) {
      return null;
    }
    if (track.id) {
      const ref = await this.getNativeUriRef(track.blobId || track.id).catch(() => null);
      if (ref?.uri) {
        return null;
      }
    }

    let b: Blob | null = null;
    if (track.blobId) {
      b = await this.getAudioBlob(track.blobId).catch(() => null);
    }
    if (!b && track.id) {
      b = await this.getAudioBlob(track.id).catch(() => null);
    }
    if (b) {
      return this.normalizeAudioBlob(b, track);
    }
    return null;
  }

  /**
   * Synchronously retrieves a deterministic native playback URL or active session URL.
   * Never returns stale blob: URLs from previous sessions.
   */
  public getLiveAudioUrlSync(track: Track): string | null {
    if (!track) return null;

    const cached =
      this.resolvedUrlCache.get(track.id) ||
      (track.blobId ? this.resolvedUrlCache.get(track.blobId) : undefined);
    if (cached) return cached;

    const nativeUri = (track as NativeAwareTrack).nativeUri;
    if (nativeUri) {
      const converted = this.convertNativeUriToSrc(nativeUri);
      if (converted) {
        this.resolvedUrlCache.set(track.id, converted);
        if (track.blobId) this.resolvedUrlCache.set(track.blobId, converted);
        return converted;
      }
    }

    if (track.audioUrl && !track.audioUrl.startsWith('blob:') && !track.audioUrl.startsWith('/api/')) {
      return track.audioUrl;
    }

    const sessionBlobUrl =
      this.ephemeralBlobUrls.get(track.id) ||
      (track.blobId ? this.ephemeralBlobUrls.get(track.blobId) : undefined);
    if (sessionBlobUrl) return sessionBlobUrl;

    return null;
  }

  public async resolveLiveAudioUrl(track: Track): Promise<string> {
    if (!track) return '';

    const cached = this.getLiveAudioUrlSync(track);
    if (cached) return cached;

    // 1. Check native Capacitor URI reference store
    const nativeRef = await this.getNativeUriRef(track.blobId || track.id).catch(() => null);
    if (nativeRef?.uri) {
      const converted = this.convertNativeUriToSrc(nativeRef.uri);
      if (converted) {
        this.resolvedUrlCache.set(track.id, converted);
        if (track.blobId) this.resolvedUrlCache.set(track.blobId, converted);
        return converted;
      }
    }

    // 2. Keep valid non-blob, non-Express URLs (e.g. converted capacitor URLs or remote streams)
    if (track.audioUrl && !track.audioUrl.startsWith('blob:') && !track.audioUrl.startsWith('/api/')) {
      return track.audioUrl;
    }

    // 3. Web-only legacy blob fallback (never creates leaked unrevoked URLs)
    if (!Capacitor.isNativePlatform() && (track.blobId || track.isOfflineAvailable || track.isLocal)) {
      const blob = await this.getAudioBlobForTrack(track);
      if (blob) {
        this.revokeEphemeralBlobUrl(track.id);
        if (track.blobId) this.revokeEphemeralBlobUrl(track.blobId);

        const freshUrl = URL.createObjectURL(blob);
        this.ephemeralBlobUrls.set(track.id, freshUrl);
        if (track.blobId) this.ephemeralBlobUrls.set(track.blobId, freshUrl);
        return freshUrl;
      }
    }

    return '';
  }

  async deleteAudioBlob(trackId: string): Promise<void> {
    if (!trackId) return;
    this.resolvedUrlCache.delete(trackId);
    this.revokeEphemeralBlobUrl(trackId);

    const db = await this.openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(['audio_blobs', 'native_uris'], 'readwrite');
      const blobStore = tx.objectStore('audio_blobs');
      const uriStore = tx.objectStore('native_uris');

      blobStore.delete(trackId);
      uriStore.delete(trackId);
      if (trackId.startsWith('cloud-')) {
        const cleanId = trackId.replace(/^cloud-/, '');
        blobStore.delete(cleanId);
        uriStore.delete(cleanId);
      } else {
        blobStore.delete(`cloud-${trackId}`);
        uriStore.delete(`cloud-${trackId}`);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  // --- Track Metadata ---
  async saveTracks(tracks: Track[]): Promise<void> {
    if (!tracks || tracks.length === 0) return;
    const db = await this.openDB();
    const sanitized = tracks.map((t) => this.sanitizeTrackForPersistence(t));

    return new Promise((resolve, reject) => {
      const tx = db.transaction(['tracks', 'native_uris'], 'readwrite');
      const trackStore = tx.objectStore('tracks');
      const uriStore = tx.objectStore('native_uris');

      sanitized.forEach((track) => {
        trackStore.put(track);
        if (track.nativeUri) {
          uriStore.put({
            trackId: track.id,
            uri: track.nativeUri,
            path: track.nativePath,
            directory: track.nativeDirectory,
            mimeType: getCanonicalAudioMimeType(`${track.format || ''} ${track.title || ''}`),
            size: track.fileSize,
            updatedAt: Date.now(),
          } satisfies NativeAudioRef);
        }
      });

      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async replaceTracks(tracks: Track[]): Promise<void> {
    const db = await this.openDB();
    const sanitized = (tracks || []).map((t) => this.sanitizeTrackForPersistence(t));

    return new Promise((resolve, reject) => {
      const tx = db.transaction('tracks', 'readwrite');
      const store = tx.objectStore('tracks');
      store.clear();
      sanitized.forEach((track) => store.put(track));
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async saveTrack(track: Track): Promise<void> {
    const db = await this.openDB();
    const sanitized = this.sanitizeTrackForPersistence(track);

    return new Promise((resolve, reject) => {
      const tx = db.transaction('tracks', 'readwrite');
      const store = tx.objectStore('tracks');
      const req = store.put(sanitized);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  }

  async updateTrackSyncOffset(trackId: string, syncOffset: number): Promise<void> {
    const db = await this.openDB();
    // Also save in KV for guaranteed instant recall
    await this.setKV(`sync_offset_${trackId}`, syncOffset).catch(() => {});
    return new Promise((resolve) => {
      const tx = db.transaction('tracks', 'readwrite');
      const store = tx.objectStore('tracks');
      const getReq = store.get(trackId);
      getReq.onsuccess = () => {
        const track = getReq.result;
        if (track) {
          track.syncOffset = syncOffset;
          store.put(this.sanitizeTrackForPersistence(track));
        }
        resolve();
      };
      getReq.onerror = () => resolve();
    });
  }

  async deleteTrack(trackId: string): Promise<void> {
    if (!trackId) return;
    this.resolvedUrlCache.delete(trackId);
    this.revokeEphemeralBlobUrl(trackId);

    const db = await this.openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(['tracks', 'native_uris', 'audio_blobs'], 'readwrite');
      tx.objectStore('tracks').delete(trackId);
      tx.objectStore('native_uris').delete(trackId);
      tx.objectStore('audio_blobs').delete(trackId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async clearTracks(): Promise<void> {
    this.resolvedUrlCache.clear();
    this.clearAllEphemeralBlobUrls();

    const db = await this.openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(
        ['tracks', 'playlists', 'folders', 'audio_blobs', 'native_uris'],
        'readwrite'
      );
      tx.objectStore('tracks').clear();
      tx.objectStore('playlists').clear();
      tx.objectStore('folders').clear();
      tx.objectStore('audio_blobs').clear();
      tx.objectStore('native_uris').clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async getAllTracks(): Promise<Track[]> {
    const db = await this.openDB();
    const [rawTracks, nativeRefs] = await Promise.all([
      new Promise<NativeAwareTrack[]>((resolve, reject) => {
        const tx = db.transaction('tracks', 'readonly');
        const req = tx.objectStore('tracks').getAll();
        req.onsuccess = () => resolve(req.result || []);
        req.onerror = () => reject(req.error);
      }),
      this.getAllNativeUriRefs().catch(() => [] as NativeAudioRef[]),
    ]);

    const refMap = new Map<string, NativeAudioRef>();
    for (const ref of nativeRefs) {
      refMap.set(ref.trackId, ref);
      const converted = this.convertNativeUriToSrc(ref.uri);
      if (converted) {
        this.resolvedUrlCache.set(ref.trackId, converted);
      }
    }

    return rawTracks.map((t) => {
      const ref = refMap.get(t.id) || (t.blobId ? refMap.get(t.blobId) : undefined);
      const nativeUri = t.nativeUri || ref?.uri;
      const convertedSrc = nativeUri ? this.convertNativeUriToSrc(nativeUri) : '';

      if (convertedSrc) {
        this.resolvedUrlCache.set(t.id, convertedSrc);
        if (t.blobId) this.resolvedUrlCache.set(t.blobId, convertedSrc);
      }

      // Never trust stale blob: URLs or obsolete /api/audio/ paths from previous sessions
      let cleanAudioUrl = t.audioUrl || '';
      if (cleanAudioUrl.startsWith('blob:') || (Capacitor.isNativePlatform() && cleanAudioUrl.startsWith('/api/'))) {
        cleanAudioUrl = '';
      }
      if (convertedSrc) {
        cleanAudioUrl = convertedSrc;
      }

      const cleanCoverUrl = t.coverUrl && t.coverUrl.startsWith('blob:') ? undefined : t.coverUrl;

      return {
        ...t,
        nativeUri,
        nativePath: t.nativePath || ref?.path,
        nativeDirectory: t.nativeDirectory || ref?.directory,
        audioUrl: cleanAudioUrl,
        coverUrl: cleanCoverUrl,
      };
    });
  }

  // --- Playlists ---
  async savePlaylists(playlists: Playlist[]): Promise<void> {
    const db = await this.openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('playlists', 'readwrite');
      const store = tx.objectStore('playlists');
      store.clear();
      (playlists || []).forEach((p) => store.put(p));
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async clearPlaylists(): Promise<void> {
    const db = await this.openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('playlists', 'readwrite');
      tx.objectStore('playlists').clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async getAllPlaylists(): Promise<Playlist[]> {
    const db = await this.openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('playlists', 'readonly');
      const store = tx.objectStore('playlists');
      const req = store.getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  }

  // --- Folders ---
  async saveFolders(folders: SmartFolder[]): Promise<void> {
    const db = await this.openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('folders', 'readwrite');
      const store = tx.objectStore('folders');
      store.clear();
      (folders || []).forEach((f) => store.put(f));
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async clearFolders(): Promise<void> {
    const db = await this.openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('folders', 'readwrite');
      tx.objectStore('folders').clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async getAllFolders(): Promise<SmartFolder[]> {
    const db = await this.openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('folders', 'readonly');
      const store = tx.objectStore('folders');
      const req = store.getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  }

  // --- App State & Preferences ---
  async setKV<T>(key: string, value: T): Promise<void> {
    const db = await this.openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('app_state', 'readwrite');
      const store = tx.objectStore('app_state');
      const req = store.put(value, key);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  }

  async getKV<T>(key: string): Promise<T | null> {
    const db = await this.openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('app_state', 'readonly');
      const store = tx.objectStore('app_state');
      const req = store.get(key);
      req.onsuccess = () => resolve(req.result ?? null);
      req.onerror = () => reject(req.error);
    });
  }

  // --- Storage Quota & Stats ---
  async getStorageUsage(): Promise<{ usedBytes: number; quotaBytes: number; offlineTracksCount: number }> {
    let usedBytes = 0;
    let quotaBytes = 0;

    if (typeof navigator !== 'undefined' && navigator.storage && navigator.storage.estimate) {
      try {
        const estimate = await navigator.storage.estimate();
        usedBytes = estimate.usage || 0;
        quotaBytes = estimate.quota || 0;
      } catch (e) {
        console.warn('Storage estimate not supported', e);
      }
    }

    const [tracks, nativeRefs] = await Promise.all([
      this.getAllTracks().catch(() => [] as Track[]),
      this.getAllNativeUriRefs().catch(() => [] as NativeAudioRef[]),
    ]);

    const offlineCount = tracks.filter(
      (t) => t.isOfflineAvailable || t.isLocal || Boolean((t as NativeAwareTrack).nativeUri)
    ).length;

    // On native Capacitor, WebView storage estimate does not include external Music/Documents files
    const nativeBytes = nativeRefs.reduce((acc, ref) => acc + (ref.size || 0), 0);

    return {
      usedBytes: usedBytes + nativeBytes,
      quotaBytes,
      offlineTracksCount: offlineCount,
    };
  }

  async cleanupOrphanedBlobs(): Promise<number> {
    const db = await this.openDB();
    const tracks = await this.getAllTracks();
    const validIds = new Set<string>();
    const nativeMappedIds = new Set<string>();

    tracks.forEach((t) => {
      if (t.blobId) validIds.add(t.blobId);
      if (t.id) validIds.add(t.id);
      if ((t as NativeAwareTrack).nativeUri) {
        nativeMappedIds.add(t.id);
        if (t.blobId) nativeMappedIds.add(t.blobId);
      }
    });

    const nativeRefs = await this.getAllNativeUriRefs().catch(() => [] as NativeAudioRef[]);
    nativeRefs.forEach((ref) => nativeMappedIds.add(ref.trackId));

    return new Promise((resolve, reject) => {
      const tx = db.transaction(['audio_blobs', 'native_uris'], 'readwrite');
      const blobStore = tx.objectStore('audio_blobs');
      const uriStore = tx.objectStore('native_uris');
      let deletedCount = 0;

      const blobReq = blobStore.getAllKeys();
      blobReq.onsuccess = () => {
        const keys = blobReq.result || [];
        for (const key of keys) {
          const keyStr = String(key);
          const cleanKey = keyStr.replace(/^cloud-/, '');
          const isOrphan =
            !validIds.has(keyStr) &&
            !validIds.has(cleanKey) &&
            !validIds.has(`cloud-${keyStr}`);
          const isDuplicateOfNative =
            nativeMappedIds.has(keyStr) || nativeMappedIds.has(cleanKey);

          if (isOrphan || isDuplicateOfNative) {
            blobStore.delete(key);
            deletedCount++;
          }
        }
      };

      const uriReq = uriStore.getAllKeys();
      uriReq.onsuccess = () => {
        const keys = uriReq.result || [];
        for (const key of keys) {
          const keyStr = String(key);
          if (!validIds.has(keyStr) && !validIds.has(keyStr.replace(/^cloud-/, ''))) {
            uriStore.delete(key);
            this.resolvedUrlCache.delete(keyStr);
            deletedCount++;
          }
        }
      };

      tx.oncomplete = () => resolve(deletedCount);
      tx.onerror = () => reject(tx.error);
    });
  }
}

export const offlineStorage = new OfflineStorage();
