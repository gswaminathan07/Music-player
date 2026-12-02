import { Capacitor } from '@capacitor/core';
import { MediaSession } from '@capacitor-community/media-session';
import { Track, EqualizerSettings, TrackMood } from '../types/music';

export const EQ_FREQUENCIES = [32, 64, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];

export interface EqPresetDef {
  name: string;
  bands: number[];
  bassBoost: number;
  spatialSurround: number;
  bass: number;
  spatial: number;
}

export const EQ_PRESETS: Record<string, EqPresetDef> = {
  flat: {
    name: 'Flat / Studio Reference',
    bands: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    bassBoost: 0,
    spatialSurround: 0,
    bass: 0,
    spatial: 0,
  },
  bass: {
    name: 'Bass Boost / Sub Club',
    bands: [7, 6, 4, 2, 0, 0, 1, 2, 3, 4],
    bassBoost: 60,
    spatialSurround: 15,
    bass: 60,
    spatial: 15,
  },
  vocal: {
    name: 'Vocal Clarity / Spoken',
    bands: [-3, -2, 0, 3, 5, 5, 4, 2, 0, -1],
    bassBoost: 0,
    spatialSurround: 5,
    bass: 0,
    spatial: 5,
  },
  electronic: {
    name: 'Electronic / Synthwave',
    bands: [5, 4, 1, 0, -2, 2, 3, 4, 5, 6],
    bassBoost: 40,
    spatialSurround: 25,
    bass: 40,
    spatial: 25,
  },
  acoustic: {
    name: 'Acoustic / Warm Analog',
    bands: [3, 3, 2, 1, 0, 0, 1, 2, 3, 2],
    bassBoost: 20,
    spatialSurround: 30,
    bass: 20,
    spatial: 30,
  },
  bright: {
    name: 'Treble Crisp / Audiophile',
    bands: [-2, -2, -1, 0, 1, 3, 4, 6, 7, 8],
    bassBoost: 10,
    spatialSurround: 20,
    bass: 10,
    spatial: 20,
  },
};

export const MOOD_CONFIG: Record<
  TrackMood,
  { label: string; color: string; description: string; icon: string }
> = {
  Chill: {
    label: 'Chill',
    color: 'from-teal-500 to-emerald-600',
    description: 'Laid back, lo-fi, relaxing acoustics',
    icon: 'Coffee',
  },
  Focus: {
    label: 'Focus',
    color: 'from-blue-500 to-indigo-600',
    description: 'Repetitive rhythms, ambient textures for deep work',
    icon: 'Brain',
  },
  Energetic: {
    label: 'Energetic',
    color: 'from-amber-500 to-orange-600',
    description: 'High BPM, driving beats, workout cadence',
    icon: 'Zap',
  },
  Melancholic: {
    label: 'Melancholic',
    color: 'from-purple-500 to-pink-600',
    description: 'Introspective, emotional chords and slow melodies',
    icon: 'CloudRain',
  },
  Uplifting: {
    label: 'Uplifting',
    color: 'from-amber-400 to-yellow-500',
    description: 'Bright melodies, high energy optimism',
    icon: 'Sun',
  },
  Groovy: {
    label: 'Groovy',
    color: 'from-orange-500 to-rose-600',
    description: 'Syncopated beats, head-nodding rhythm',
    icon: 'Disc',
  },
  Ambient: {
    label: 'Ambient',
    color: 'from-indigo-600 to-slate-800',
    description: 'Spatial atmospheric soundscapes, deep resonance',
    icon: 'Moon',
  },
};

type AudioEventCallback = (state: {
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  progress: number;
}) => void;

class AudioEngine {
  private audioCtx: AudioContext | null = null;
  private audioElement: HTMLAudioElement;
  private preloadAudio: HTMLAudioElement | null = null;
  private sourceNode: MediaElementAudioSourceNode | null = null;
  private filters: BiquadFilterNode[] = [];
  private bassFilter: BiquadFilterNode | null = null;
  private spatialDelay: DelayNode | null = null;
  private spatialGain: GainNode | null = null;
  private preampGain: GainNode | null = null;
  private masterGain: GainNode | null = null;
  private limiterNode: DynamicsCompressorNode | null = null;
  private analyser: AnalyserNode | null = null;

  private isLimiterEnabled = true;
  // Equalizer disabled by default so playback streams through native Android hardware pipeline without WebAudio suspension
  private currentEqualizerSettings: EqualizerSettings = {
    enabled: false,
    preset: 'flat',
    bands: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    bassBoost: 0,
    spatialSurround: 0,
    preamp: 0,
  };

  private isInitialized = false;
  private isSwitchingTrack = false;
  private hasTriggeredEndForCurrentTrack = false;
  private listeners: Set<AudioEventCallback> = new Set();
  private blobCache: Map<string, string> = new Map();
  private lastMediaPositionUpdate = 0;

  // Pre-allocated typed arrays to prevent per-frame heap allocations & GC stutter on mobile CPUs
  private analyserFrequencyBuffer = new Uint8Array(128);
  private analyserWaveformBuffer = new Uint8Array(128).fill(128);
  private fallbackFrequencyBuffer = new Uint8Array(64);
  private fallbackWaveformBuffer = new Uint8Array(64).fill(128);
  private readonly analyserVisualizerResult: { frequencyData: Uint8Array; waveformData: Uint8Array } = {
    frequencyData: this.analyserFrequencyBuffer,
    waveformData: this.analyserWaveformBuffer,
  };
  private readonly fallbackVisualizerResult: { frequencyData: Uint8Array; waveformData: Uint8Array } = {
    frequencyData: this.fallbackFrequencyBuffer,
    waveformData: this.fallbackWaveformBuffer,
  };

  constructor() {
    this.audioElement = new Audio();
    this.audioElement.preload = 'auto';
    this.audioElement.volume = 1.0;
    this.audioElement.setAttribute('playsinline', 'true');
    this.audioElement.setAttribute('webkit-playsinline', 'true');

    this.ensureAudioElementInDOM();
    this.setupAudioListeners();
    this.setupMediaSession();
    this.setupVisibilityListener();
  }

  private ensureAudioElementInDOM() {
    if (typeof document === 'undefined') return;
    try {
      if (!this.audioElement.parentNode && document.body) {
        this.audioElement.style.position = 'fixed';
        this.audioElement.style.top = '-9999px';
        this.audioElement.style.left = '-9999px';
        this.audioElement.style.width = '1px';
        this.audioElement.style.height = '1px';
        this.audioElement.style.opacity = '0';
        this.audioElement.style.pointerEvents = 'none';
        document.body.appendChild(this.audioElement);
      }
    } catch {
      // Ignore DOM attachment errors
    }
  }

  private setupVisibilityListener() {
    if (typeof document === 'undefined') return;

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && this.getState().isPlaying) {
        if (this.currentEqualizerSettings?.enabled) {
          this.unlockAudioContext();
        }
        if (this.audioElement && this.audioElement.paused && this.audioElement.src) {
          this.audioElement.play().catch(() => {});
        }
        this.updateMediaPlaybackState('playing');
      }
    });
  }

  public preloadNextTrack(url: string) {
    if (!url || url.startsWith('/api/')) return;
    try {
      if (!this.preloadAudio) {
        this.preloadAudio = new Audio();
        this.preloadAudio.preload = 'auto';
        this.preloadAudio.setAttribute('playsinline', 'true');
        this.preloadAudio.setAttribute('webkit-playsinline', 'true');
      }
      if (this.preloadAudio.src !== url) {
        this.preloadAudio.src = url;
        this.preloadAudio.load();
      }
    } catch {
      // Ignore preload errors
    }
  }

  private setupAudioListeners() {
    this.audioElement.addEventListener('play', () => {
      this.updateMediaPlaybackState('playing');
      this.updateMediaPosition(true);
      this.emitState();
    });
    this.audioElement.addEventListener('playing', () => {
      this.isSwitchingTrack = false;
      this.updateMediaPlaybackState('playing');
      this.updateMediaPosition(true);
      this.emitState();
    });
    this.audioElement.addEventListener('pause', () => {
      // Suppress transient pause event triggered during track transitions so Android retains foreground media focus
      if (this.isSwitchingTrack) {
        return;
      }
      this.updateMediaPlaybackState('paused');
      this.updateMediaPosition(true);
      this.emitState();
    });
    this.audioElement.addEventListener('timeupdate', () => {
      this.emitState();
      this.updateMediaPosition(false);

      // Resume WebAudio context only when Equalizer DSP is explicitly enabled
      if (
        this.currentEqualizerSettings?.enabled &&
        this.audioCtx &&
        this.audioCtx.state === 'suspended'
      ) {
        this.audioCtx.resume().catch(() => {});
      }
    });
    this.audioElement.addEventListener('ended', () => {
      this.hasTriggeredEndForCurrentTrack = true;
      this.isSwitchingTrack = true;
      this.updateMediaPlaybackState('playing');
      this.emitState();
      if (this.onEndedCallback) {
        this.onEndedCallback();
      }
    });
    this.audioElement.addEventListener('loadedmetadata', () => {
      this.emitState();
      this.updateMediaPosition(true);
    });
    this.audioElement.addEventListener('error', (e) => {
      console.warn('Audio element error notice:', e);
      this.isSwitchingTrack = false;
      if (this.onErrorCallback) {
        this.onErrorCallback(this.audioElement.src);
      }
      this.emitState();
    });
  }

  // --- Native Capacitor Media Session & Android Foreground Service ---
  public onNextCallback: (() => void) | null = null;
  public onPrevCallback: (() => void) | null = null;
  public onSeekCallback: ((seconds: number) => void) | null = null;
  public onEndedCallback: (() => void) | null = null;
  public onErrorCallback: ((src: string) => void) | null = null;

  private setupMediaSession() {
    try {
      MediaSession.setActionHandler({ action: 'play' }, () => {
        this.resume();
      }).catch(() => {});

      MediaSession.setActionHandler({ action: 'pause' }, () => {
        this.pause();
      }).catch(() => {});

      MediaSession.setActionHandler({ action: 'stop' }, () => {
        this.pause();
        this.seek(0);
        this.updateMediaPlaybackState('none');
      }).catch(() => {});

      MediaSession.setActionHandler({ action: 'previoustrack' }, () => {
        if (this.onPrevCallback) this.onPrevCallback();
        else this.seek(0);
      }).catch(() => {});

      MediaSession.setActionHandler({ action: 'nexttrack' }, () => {
        if (this.onNextCallback) this.onNextCallback();
      }).catch(() => {});

      MediaSession.setActionHandler({ action: 'seekto' }, (details) => {
        if (typeof details?.seekTime === 'number') {
          this.seek(details.seekTime);
          if (this.onSeekCallback) this.onSeekCallback(details.seekTime);
        }
      }).catch(() => {});

      MediaSession.setActionHandler({ action: 'seekbackward' }, (details) => {
        const seekOffset = (details as { seekOffset?: number } | undefined)?.seekOffset;
        const offset = typeof seekOffset === 'number' ? seekOffset : 10;
        this.seek(Math.max(0, this.audioElement.currentTime - offset));
      }).catch(() => {});

      MediaSession.setActionHandler({ action: 'seekforward' }, (details) => {
        const seekOffset = (details as { seekOffset?: number } | undefined)?.seekOffset;
        const offset = typeof seekOffset === 'number' ? seekOffset : 10;
        this.seek(Math.min(this.audioElement.duration || 0, this.audioElement.currentTime + offset));
      }).catch(() => {});
    } catch (e) {
      console.warn('Error configuring Capacitor MediaSession handlers:', e);
    }

    // Also attach browser navigator.mediaSession fallback when running in standard browser
    if (!Capacitor.isNativePlatform() && typeof navigator !== 'undefined' && 'mediaSession' in navigator) {
      try {
        navigator.mediaSession.setActionHandler('play', () => this.resume());
        navigator.mediaSession.setActionHandler('pause', () => this.pause());
        navigator.mediaSession.setActionHandler('previoustrack', () => {
          if (this.onPrevCallback) this.onPrevCallback();
          else this.seek(0);
        });
        navigator.mediaSession.setActionHandler('nexttrack', () => {
          if (this.onNextCallback) this.onNextCallback();
        });
        navigator.mediaSession.setActionHandler('seekto', (details) => {
          if (typeof details?.seekTime === 'number') {
            this.seek(details.seekTime);
            if (this.onSeekCallback) this.onSeekCallback(details.seekTime);
          }
        });
      } catch {
        // Ignore browser mediaSession errors
      }
    }
  }

  public updateMediaMetadata(track: Track) {
    if (!track) return;

    try {
      const artworkUrl = track.coverUrl || this.generateCoverArtworkDataUrl(track);
      const mimeType =
        artworkUrl.startsWith('data:image/jpeg') ||
        artworkUrl.endsWith('.jpg') ||
        artworkUrl.endsWith('.jpeg')
          ? 'image/jpeg'
          : 'image/png';

      const artworkList = artworkUrl
        ? [
            { src: artworkUrl, sizes: '96x96', type: mimeType },
            { src: artworkUrl, sizes: '128x128', type: mimeType },
            { src: artworkUrl, sizes: '192x192', type: mimeType },
            { src: artworkUrl, sizes: '256x256', type: mimeType },
            { src: artworkUrl, sizes: '512x512', type: mimeType },
          ]
        : [];

      MediaSession.setMetadata({
        title: track.title || 'Untitled Track',
        artist: track.artist || 'Unknown Artist',
        album: track.album || 'Vettify',
        artwork: artworkList,
      }).catch((err) => {
        console.warn('Capacitor MediaSession metadata notice:', err);
      });

      if (!Capacitor.isNativePlatform() && typeof navigator !== 'undefined' && 'mediaSession' in navigator) {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: track.title,
          artist: track.artist,
          album: track.album || 'Vettify',
          artwork: artworkList,
        });
      }
    } catch (e) {
      console.warn('Error setting media metadata:', e);
    }
  }

  private generateCoverArtworkDataUrl(track: Track): string {
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = 512;
      const ctx = canvas.getContext('2d');
      if (!ctx) return '';

      ctx.fillStyle = '#121216';
      ctx.fillRect(0, 0, 512, 512);

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
      ctx.lineWidth = 3;
      for (let r = 80; r < 240; r += 24) {
        ctx.beginPath();
        ctx.arc(256, 256, r, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.fillStyle = '#f97316';
      ctx.font = 'bold 36px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText((track.title || 'Vettify').slice(0, 20), 256, 250);

      ctx.fillStyle = '#a1a1aa';
      ctx.font = '22px sans-serif';
      ctx.fillText((track.artist || 'Studio Player').slice(0, 24), 256, 290);

      return canvas.toDataURL('image/png');
    } catch {
      return '';
    }
  }

  private updateMediaPlaybackState(state: 'playing' | 'paused' | 'none') {
    MediaSession.setPlaybackState({ playbackState: state }).catch(() => {});

    if (!Capacitor.isNativePlatform() && typeof navigator !== 'undefined' && 'mediaSession' in navigator) {
      try {
        navigator.mediaSession.playbackState = state;
      } catch {
        // Ignore browser mediaSession errors
      }
    }
  }

  private updateMediaPosition(force: boolean = false) {
    const now = Date.now();
    if (!force && now - this.lastMediaPositionUpdate < 1000) {
      return;
    }

    const dur = this.audioElement.duration;
    if (!Number.isFinite(dur) || dur <= 0) {
      return;
    }

    this.lastMediaPositionUpdate = now;
    const position = Math.min(dur, Math.max(0, this.audioElement.currentTime || 0));
    const playbackRate = this.audioElement.playbackRate || 1.0;

    MediaSession.setPositionState({
      duration: dur,
      playbackRate,
      position,
    }).catch(() => {});

    if (
      !Capacitor.isNativePlatform() &&
      typeof navigator !== 'undefined' &&
      'mediaSession' in navigator &&
      'setPositionState' in navigator.mediaSession
    ) {
      try {
        navigator.mediaSession.setPositionState({
          duration: dur,
          playbackRate,
          position,
        });
      } catch {
        // Ignore rapid position state errors
      }
    }
  }

  public async initWebAudio() {
    if (!this.currentEqualizerSettings?.enabled) {
      return;
    }

    if (this.isInitialized) {
      if (this.audioCtx && this.audioCtx.state === 'suspended') {
        this.audioCtx.resume().catch(() => {});
      }
      return;
    }

    try {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioContextClass) return;

      if (!this.audioCtx) {
        this.audioCtx = new AudioContextClass();
      }

      if (this.audioCtx.state === 'suspended') {
        this.audioCtx.resume().catch(() => {});
      }

      try {
        if (!this.sourceNode) {
          this.sourceNode = this.audioCtx.createMediaElementSource(this.audioElement);
        }
      } catch (nodeErr) {
        console.warn('Media element source notice:', nodeErr);
      }

      if (!this.sourceNode) {
        return;
      }

      this.preampGain = this.audioCtx.createGain();
      this.analyser = this.audioCtx.createAnalyser();
      this.analyser.fftSize = 256;
      this.analyser.smoothingTimeConstant = 0.55;

      const binCount = this.analyser.frequencyBinCount;
      if (this.analyserFrequencyBuffer.length !== binCount) {
        this.analyserFrequencyBuffer = new Uint8Array(binCount);
        this.analyserWaveformBuffer = new Uint8Array(binCount).fill(128);
        this.analyserVisualizerResult.frequencyData = this.analyserFrequencyBuffer;
        this.analyserVisualizerResult.waveformData = this.analyserWaveformBuffer;
      }

      this.filters = EQ_FREQUENCIES.map((freq, index) => {
        const filter = this.audioCtx!.createBiquadFilter();
        if (index === 0) {
          filter.type = 'lowshelf';
        } else if (index === EQ_FREQUENCIES.length - 1) {
          filter.type = 'highshelf';
        } else {
          filter.type = 'peaking';
          filter.Q.value = 1.4;
        }
        filter.frequency.value = freq;
        filter.gain.value = 0;
        return filter;
      });

      this.bassFilter = this.audioCtx.createBiquadFilter();
      this.bassFilter.type = 'lowshelf';
      this.bassFilter.frequency.value = 80;
      this.bassFilter.gain.value = 0;

      this.spatialDelay = this.audioCtx.createDelay();
      this.spatialDelay.delayTime.value = 0.025;
      this.spatialGain = this.audioCtx.createGain();
      this.spatialGain.gain.value = 0;

      this.masterGain = this.audioCtx.createGain();
      this.masterGain.gain.value = 1.0;

      this.limiterNode = this.audioCtx.createDynamicsCompressor();
      this.limiterNode.threshold.value = this.isLimiterEnabled ? -1.0 : 0.0;
      this.limiterNode.knee.value = this.isLimiterEnabled ? 6.0 : 0.0;
      this.limiterNode.ratio.value = this.isLimiterEnabled ? 20.0 : 1.0;
      this.limiterNode.attack.value = 0.002;
      this.limiterNode.release.value = 0.12;

      let lastNode: AudioNode = this.sourceNode;
      lastNode.connect(this.preampGain);
      lastNode = this.preampGain;

      for (const filter of this.filters) {
        lastNode.connect(filter);
        lastNode = filter;
      }

      lastNode.connect(this.bassFilter);
      lastNode = this.bassFilter;

      lastNode.connect(this.spatialDelay);
      this.spatialDelay.connect(this.spatialGain);
      this.spatialGain.connect(this.masterGain);

      lastNode.connect(this.masterGain);

      this.masterGain.connect(this.limiterNode);
      this.limiterNode.connect(this.analyser);
      this.analyser.connect(this.audioCtx.destination);

      this.isInitialized = true;
    } catch (e) {
      console.warn('Web Audio initialization notice:', e);
    }
  }

  public unlockAudioContext() {
    if (!this.currentEqualizerSettings?.enabled) return;
    try {
      if (!this.audioCtx) {
        const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
        if (AudioContextClass) {
          this.audioCtx = new AudioContextClass();
        }
      }
      if (this.audioCtx && this.audioCtx.state === 'suspended') {
        this.audioCtx.resume().catch(() => {});
      }
    } catch {
      // Ignore background unlock warnings
    }
  }

  /**
   * Primary play method: Must execute strictly synchronously within the user touch/click turn!
   * Streams directly through Android's native hardware media pipeline unless EQ DSP is explicitly enabled.
   */
  public playTrack(url: string, startTime: number = 0) {
    if (!url) return;

    this.hasTriggeredEndForCurrentTrack = false;
    this.isSwitchingTrack = true;
    this.ensureAudioElementInDOM();

    // Only engage WebAudio graph if user explicitly enabled the Equalizer
    if (this.currentEqualizerSettings?.enabled) {
      this.unlockAudioContext();
      this.initWebAudio().catch(() => {});
      if (this.audioCtx && this.audioCtx.state === 'suspended') {
        this.audioCtx.resume().catch(() => {});
      }
    }

    const targetUrl =
      url.startsWith('blob:') ||
      url.startsWith('data:') ||
      url.startsWith('http:') ||
      url.startsWith('https:') ||
      url.startsWith('capacitor:')
        ? url
        : typeof window !== 'undefined'
        ? new URL(url, window.location.href).href
        : url;

    const isLocalOrInline =
      targetUrl.startsWith('blob:') ||
      targetUrl.startsWith('data:') ||
      targetUrl.startsWith('capacitor:') ||
      targetUrl.includes('/_capacitor_file_/');

    if (isLocalOrInline) {
      this.audioElement.removeAttribute('crossorigin');
    } else {
      this.audioElement.crossOrigin = 'anonymous';
    }

    if (this.audioElement.volume <= 0.01) {
      this.audioElement.volume = 1.0;
    }

    const isDifferent = this.audioElement.src !== targetUrl;
    if (isDifferent) {
      this.audioElement.src = targetUrl;
    }

    if (
      startTime > 0.05 &&
      (isDifferent || Math.abs((this.audioElement.currentTime || 0) - startTime) > 0.25)
    ) {
      try {
        this.audioElement.currentTime = startTime;
      } catch {
        const onLoaded = () => {
          try {
            this.audioElement.currentTime = startTime;
          } catch {}
          this.audioElement.removeEventListener('loadedmetadata', onLoaded);
        };
        this.audioElement.addEventListener('loadedmetadata', onLoaded);
      }
    }

    const playPromise = this.audioElement.play();
    if (playPromise !== undefined) {
      playPromise
        .then(() => {
          this.isSwitchingTrack = false;
          this.updateMediaPlaybackState('playing');
          this.updateMediaPosition(true);
          this.emitState();
          if (this.currentEqualizerSettings?.enabled && this.audioCtx && this.audioCtx.state === 'suspended') {
            this.audioCtx.resume().catch(() => {});
          }
        })
        .catch((err) => {
          this.isSwitchingTrack = false;
          console.warn('Audio playback notice:', err);
          this.updateMediaPlaybackState('paused');
          this.emitState();
        });
    }

    this.updateMediaPlaybackState('playing');
    this.emitState();
  }

  public pause() {
    this.isSwitchingTrack = false;
    this.audioElement.pause();
    this.updateMediaPlaybackState('paused');
    this.updateMediaPosition(true);
    this.emitState();
  }

  public resume() {
    this.isSwitchingTrack = false;
    this.ensureAudioElementInDOM();

    if (this.currentEqualizerSettings?.enabled) {
      this.unlockAudioContext();
      this.initWebAudio().catch(() => {});
      if (this.audioCtx && this.audioCtx.state === 'suspended') {
        this.audioCtx.resume().catch(() => {});
      }
    }

    const playPromise = this.audioElement.play();
    if (playPromise !== undefined) {
      playPromise
        .then(() => {
          this.updateMediaPlaybackState('playing');
          this.updateMediaPosition(true);
          this.emitState();
          if (this.currentEqualizerSettings?.enabled && this.audioCtx && this.audioCtx.state === 'suspended') {
            this.audioCtx.resume().catch(() => {});
          }
        })
        .catch((err) => {
          console.warn('Resume notice:', err);
          this.updateMediaPlaybackState('paused');
          this.emitState();
        });
    }

    this.updateMediaPlaybackState('playing');
    this.emitState();
  }

  public seek(seconds: number) {
    if (Number.isFinite(seconds)) {
      this.audioElement.currentTime = Math.max(0, Math.min(seconds, this.audioElement.duration || 0));
      this.updateMediaPosition(true);
      this.emitState();
    }
  }

  public setVolume(volume: number) {
    const val = Math.max(0, Math.min(1, volume));
    this.audioElement.volume = val;
    if (this.masterGain && this.audioCtx) {
      try {
        const now = this.audioCtx.currentTime;
        this.masterGain.gain.setTargetAtTime(val, now, 0.03);
      } catch {}
    }
  }

  public applyEqualizer(eq: EqualizerSettings) {
    this.currentEqualizerSettings = eq;

    if (eq.enabled) {
      this.initWebAudio().catch(() => {});
    }

    if (!this.isInitialized || !this.audioCtx) return;

    try {
      const now = this.audioCtx.currentTime;

      if (!eq.enabled) {
        this.filters.forEach((f) => f.gain.setTargetAtTime(0, now, 0.04));
        if (this.bassFilter) this.bassFilter.gain.setTargetAtTime(0, now, 0.04);
        if (this.spatialGain) this.spatialGain.gain.setTargetAtTime(0, now, 0.04);
        if (this.preampGain) this.preampGain.gain.setTargetAtTime(1.0, now, 0.04);
        if (this.limiterNode) {
          this.limiterNode.threshold.setTargetAtTime(0.0, now, 0.04);
          this.limiterNode.ratio.setTargetAtTime(1.0, now, 0.04);
          this.limiterNode.knee.setTargetAtTime(0.0, now, 0.04);
        }
        return;
      }

      this.filters.forEach((filter, index) => {
        const gainVal = eq.bands[index] ?? 0;
        filter.gain.setTargetAtTime(gainVal, now, 0.04);
      });

      if (this.bassFilter) {
        const bassGain = (eq.bassBoost / 100) * 12;
        this.bassFilter.gain.setTargetAtTime(bassGain, now, 0.04);
      }

      if (this.spatialGain) {
        const spatialVal = (eq.spatialSurround / 100) * 0.45;
        this.spatialGain.gain.setTargetAtTime(spatialVal, now, 0.04);
      }

      if (this.preampGain) {
        let maxPositiveBoost = 0;
        eq.bands.forEach((b) => {
          if (b > maxPositiveBoost) maxPositiveBoost = b;
        });
        const bassBoostGain = (eq.bassBoost / 100) * 12;
        if (bassBoostGain > maxPositiveBoost) maxPositiveBoost = bassBoostGain;

        const dynamicHeadroomDb =
          this.isLimiterEnabled && maxPositiveBoost > 0
            ? -Math.min(9, maxPositiveBoost * 0.65)
            : 0;

        const effectivePreampDb = (eq.preamp || 0) + dynamicHeadroomDb;
        const preampLinear = Math.pow(10, effectivePreampDb / 20);
        this.preampGain.gain.setTargetAtTime(preampLinear, now, 0.04);
      }

      if (this.limiterNode) {
        if (this.isLimiterEnabled) {
          this.limiterNode.threshold.setTargetAtTime(-1.0, now, 0.04);
          this.limiterNode.knee.setTargetAtTime(6.0, now, 0.04);
          this.limiterNode.ratio.setTargetAtTime(20.0, now, 0.04);
        } else {
          this.limiterNode.threshold.setTargetAtTime(0.0, now, 0.04);
          this.limiterNode.knee.setTargetAtTime(0.0, now, 0.04);
          this.limiterNode.ratio.setTargetAtTime(1.0, now, 0.04);
        }
      }
    } catch (e) {
      console.warn('Error applying EQ:', e);
    }
  }

  public setLimiterEnabled(enabled: boolean) {
    this.isLimiterEnabled = enabled;
    if (this.limiterNode && this.audioCtx) {
      const now = this.audioCtx.currentTime;
      if (enabled) {
        this.limiterNode.threshold.setTargetAtTime(-1.0, now, 0.04);
        this.limiterNode.knee.setTargetAtTime(6.0, now, 0.04);
        this.limiterNode.ratio.setTargetAtTime(20.0, now, 0.04);
      } else {
        this.limiterNode.threshold.setTargetAtTime(0.0, now, 0.04);
        this.limiterNode.knee.setTargetAtTime(0.0, now, 0.04);
        this.limiterNode.ratio.setTargetAtTime(1.0, now, 0.04);
      }
    }
    if (this.currentEqualizerSettings) {
      this.applyEqualizer(this.currentEqualizerSettings);
    }
  }

  public getLimiterEnabled(): boolean {
    return this.isLimiterEnabled;
  }

  public isLimiterActive(): boolean {
    if (!this.limiterNode || !this.isLimiterEnabled) return false;
    return typeof this.limiterNode.reduction === 'number' && this.limiterNode.reduction < -0.1;
  }

  public setPreset(presetName: string): EqualizerSettings | null {
    const preset = EQ_PRESETS[presetName];
    if (!preset) return null;

    const newSettings: EqualizerSettings = {
      enabled: true,
      preset: presetName,
      bands: [...preset.bands],
      bassBoost: preset.bassBoost,
      spatialSurround: preset.spatialSurround,
      preamp: 0,
    };
    this.applyEqualizer(newSettings);
    return newSettings;
  }

  public getFrequencyData(): Uint8Array {
    if (!this.analyser) {
      this.fallbackFrequencyBuffer.fill(0);
      return this.fallbackFrequencyBuffer;
    }
    this.analyser.getByteFrequencyData(this.analyserFrequencyBuffer);
    return this.analyserFrequencyBuffer;
  }

  public getVisualizerData(): { frequencyData: Uint8Array; waveformData: Uint8Array } {
    const isPlaying = this.getState().isPlaying;

    if (this.analyser) {
      this.analyser.getByteFrequencyData(this.analyserFrequencyBuffer);
      this.analyser.getByteTimeDomainData(this.analyserWaveformBuffer);

      let activeSum = 0;
      for (let i = 0; i < 16; i++) activeSum += this.analyserFrequencyBuffer[i];

      if (activeSum > 0 || !isPlaying) {
        return this.analyserVisualizerResult;
      }
    }

    const count = this.fallbackFrequencyBuffer.length;

    if (!isPlaying) {
      this.fallbackFrequencyBuffer.fill(0);
      this.fallbackWaveformBuffer.fill(128);
      return this.fallbackVisualizerResult;
    }

    const baseTime = this.audioElement.currentTime || 0;
    const nowSecs = performance.now() / 1000;
    const currTime = baseTime + (nowSecs % 0.25);
    const beatPhase = (currTime * 2.2) % 1;
    const beatPulse = Math.pow(1 - beatPhase, 2) * 45;

    for (let i = 0; i < count; i++) {
      const rollOff = Math.max(0.12, 1 - Math.pow(i / count, 0.65));
      const wobble = Math.sin(currTime * 8 + i * 0.4) * 18 + Math.cos(currTime * 3.5 + i * 0.2) * 12;
      const energy = Math.max(0, Math.min(255, 60 + beatPulse * (i < 12 ? 1.8 : 0.6) + wobble));

      this.fallbackFrequencyBuffer[i] = Math.floor(energy * rollOff);

      const waveVal =
        Math.sin(currTime * 25 + i * 0.3) * 35 +
        Math.sin(currTime * 50 + i * 0.6) * 15 * (1 - beatPhase);
      this.fallbackWaveformBuffer[i] = Math.max(0, Math.min(255, Math.floor(128 + waveVal)));
    }

    return this.fallbackVisualizerResult;
  }

  public getPreciseTime(): number {
    return this.audioElement.currentTime || 0;
  }

  public getPeakLevelDb(): {
    peakDb: number;
    formattedDb: string;
    leftLevel: number;
    rightLevel: number;
    isLimiting: boolean;
  } {
    const isPlaying = this.getState().isPlaying;
    if (!isPlaying) {
      return { peakDb: -Infinity, formattedDb: '-∞ dB', leftLevel: 0, rightLevel: 0, isLimiting: false };
    }

    const { waveformData, frequencyData } = this.getVisualizerData();
    let maxAmp = 0;
    let sumSquares = 0;
    for (let i = 0; i < waveformData.length; i++) {
      const dev = Math.abs(waveformData[i] - 128);
      if (dev > maxAmp) maxAmp = dev;
      sumSquares += dev * dev;
    }

    let maxFreq = 0;
    for (let i = 0; i < frequencyData.length; i++) {
      if (frequencyData[i] > maxFreq) maxFreq = frequencyData[i];
    }

    const rms = Math.sqrt(sumSquares / (waveformData.length || 1)) / 128;
    const peakRatio = Math.max(maxAmp / 128, maxFreq / 255, rms * 1.3);

    if (peakRatio <= 0.02) {
      return { peakDb: -Infinity, formattedDb: '-∞ dB', leftLevel: 0, rightLevel: 0, isLimiting: false };
    }

    const db = Math.max(-42, Math.min(0, 20 * Math.log10(peakRatio)));
    const balance = Math.sin(Date.now() / 240) * 0.05;
    const leftLevel = Math.max(0, Math.min(1, peakRatio * (1 + balance)));
    const rightLevel = Math.max(0, Math.min(1, peakRatio * (1 - balance)));

    return {
      peakDb: db,
      formattedDb: `${db.toFixed(1)} dB`,
      leftLevel,
      rightLevel,
      isLimiting: this.isLimiterActive(),
    };
  }

  public subscribe(callback: AudioEventCallback): () => void {
    this.listeners.add(callback);
    return () => {
      this.listeners.delete(callback);
    };
  }

  private emitState() {
    const state = this.getState();
    this.listeners.forEach((cb) => cb(state));
  }

  public getState() {
    const isPlaying =
      this.isSwitchingTrack || (!this.audioElement.paused && !this.audioElement.ended);
    return {
      isPlaying,
      currentTime: this.audioElement.currentTime || 0,
      duration: this.audioElement.duration || 0,
      progress:
        this.audioElement.duration > 0
          ? (this.audioElement.currentTime / this.audioElement.duration) * 100
          : 0,
    };
  }

  public getProceduralTrackUrl(
    vibe: 'lofi' | 'synthwave' | 'ambient' | 'energetic' | 'groove' = 'lofi'
  ): string {
    if (this.blobCache.has(vibe)) {
      return this.blobCache.get(vibe)!;
    }
    const blob = this.generateProceduralTrackBlob(vibe);
    const url = URL.createObjectURL(blob);
    this.blobCache.set(vibe, url);
    return url;
  }

  public generateProceduralTrackBlob(
    vibe: 'lofi' | 'synthwave' | 'ambient' | 'energetic' | 'groove'
  ): Blob {
    const sampleRate = 22050;
    const durationSec = 16;
    const totalSamples = sampleRate * durationSec;
    const numChannels = 2;

    const buffer = new Float32Array(totalSamples * numChannels);

    let bpm = 80;
    let rootFreq = 220;
    let scaleNotes = [0, 3, 5, 7, 10];

    if (vibe === 'synthwave') {
      bpm = 118;
      rootFreq = 130.81;
      scaleNotes = [0, 2, 3, 5, 7, 8, 10];
    } else if (vibe === 'ambient') {
      bpm = 60;
      rootFreq = 174.61;
      scaleNotes = [0, 4, 7, 9, 11];
    } else if (vibe === 'energetic') {
      bpm = 128;
      rootFreq = 146.83;
      scaleNotes = [0, 3, 5, 6, 7, 10];
    } else if (vibe === 'groove') {
      bpm = 98;
      rootFreq = 196.0;
      scaleNotes = [0, 2, 4, 7, 9];
    }

    const secPerBeat = 60 / bpm;

    for (let i = 0; i < totalSamples; i++) {
      const t = i / sampleRate;
      const beat = (t / secPerBeat) % 16;
      const bar = Math.floor(t / (secPerBeat * 4));

      let left = 0;
      let right = 0;

      const bassNoteIndex = Math.floor(beat * 2) % 4 === 0 ? 0 : Math.floor(beat) % 3;
      const bassSemitone = scaleNotes[bassNoteIndex % scaleNotes.length] - 12;
      const bassFreq = rootFreq * Math.pow(2, bassSemitone / 12);
      const bassEnv = Math.exp(-((t % (secPerBeat / 2)) * 3));
      const bassSample = Math.sin(2 * Math.PI * bassFreq * t) * 0.28 * bassEnv;
      left += bassSample;
      right += bassSample;

      const chordIndex = Math.floor(bar % 4);
      const chordRoots = [0, 3, -2, 5];
      const chordOffset = chordRoots[chordIndex % chordRoots.length];
      [0, 4, 7, 11].forEach((interval, idx) => {
        const padFreq = rootFreq * Math.pow(2, (chordOffset + interval) / 12);
        const lfo = 0.8 + 0.2 * Math.sin(2 * Math.PI * 0.2 * t + idx);
        const padSample =
          (Math.sin(2 * Math.PI * padFreq * t) + 0.2 * Math.sin(4 * Math.PI * padFreq * t)) *
          0.08 *
          lfo;
        left += padSample * (idx % 2 === 0 ? 1 : 0.6);
        right += padSample * (idx % 2 === 1 ? 1 : 0.6);
      });

      const arpBeat = Math.floor(beat * 4) % 8;
      const arpNote = scaleNotes[arpBeat % scaleNotes.length] + 12;
      const arpFreq = rootFreq * Math.pow(2, arpNote / 12);
      const arpEnv = Math.exp(-((t % (secPerBeat / 4)) * 12));
      const arpSample =
        (Math.sin(2 * Math.PI * arpFreq * t) + 0.3 * Math.sin(6 * Math.PI * arpFreq * t)) *
        0.12 *
        arpEnv;
      left += arpSample * 0.7;
      right += arpSample * 1.1;

      const kickTime = t % secPerBeat;
      if (kickTime < 0.12 && (vibe === 'synthwave' || vibe === 'energetic' || vibe === 'lofi')) {
        const kickFreq = 120 * Math.exp(-kickTime * 35) + 40;
        const kickSample =
          Math.sin(2 * Math.PI * kickFreq * kickTime) * 0.35 * Math.exp(-kickTime * 18);
        left += kickSample;
        right += kickSample;
      }

      const snareBeat = Math.floor(beat) % 2 === 1;
      const snareTime = t % secPerBeat;
      if (snareBeat && snareTime < 0.15 && vibe !== 'ambient') {
        const noise = (Math.random() * 2 - 1) * 0.18 * Math.exp(-snareTime * 22);
        left += noise * 0.9;
        right += noise * 0.9;
      }

      if (vibe === 'lofi') {
        const vinylCrackle =
          Math.random() < 0.003
            ? (Math.random() * 2 - 1) * 0.08
            : (Math.random() * 2 - 1) * 0.006;
        left += vinylCrackle;
        right += vinylCrackle;
      }

      buffer[i * 2] = Math.max(-0.95, Math.min(0.95, left));
      buffer[i * 2 + 1] = Math.max(-0.95, Math.min(0.95, right));
    }

    return this.encodeWAV(buffer, sampleRate, numChannels);
  }

  private encodeWAV(samples: Float32Array, sampleRate: number, numChannels: number): Blob {
    const bytesPerSample = 2;
    const blockAlign = numChannels * bytesPerSample;
    const byteRate = sampleRate * blockAlign;
    const dataSize = (samples.length / numChannels) * blockAlign;
    const buffer = new ArrayBuffer(44 + dataSize);
    const view = new DataView(buffer);

    this.writeString(view, 0, 'RIFF');
    view.setUint32(4, 36 + dataSize, true);
    this.writeString(view, 8, 'WAVE');

    this.writeString(view, 12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, numChannels, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, byteRate, true);
    view.setUint16(32, blockAlign, true);
    view.setUint16(34, 16, true);

    this.writeString(view, 36, 'data');
    view.setUint32(40, dataSize, true);

    let offset = 44;
    for (let i = 0; i < samples.length; i++, offset += 2) {
      const s = Math.max(-1, Math.min(1, samples[i]));
      view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    }

    return new Blob([buffer], { type: 'audio/wav' });
  }

  private writeString(view: DataView, offset: number, string: string) {
    for (let i = 0; i < string.length; i++) {
      view.setUint8(offset + i, string.charCodeAt(i));
    }
  }
}

export const audioEngine = new AudioEngine();
