import React, { useState, useMemo } from 'react';
import {
  Track,
  Playlist,
  SmartFolder,
  UserPreferences,
  OnlineRecommendation,
  TrackMood,
} from '../types/music';
import { aiService } from '../services/aiService';
import {
  Calendar,
  FolderPlus,
  Compass,
  X,
  Check,
  Loader2,
  Play,
  Copy,
  Sparkles,
  Music2,
} from 'lucide-react';

interface AiCuratorModalProps {
  isOpen: boolean;
  onClose: () => void;
  libraryTracks: Track[];
  preferences: UserPreferences;
  onAddPlaylists: (playlists: Playlist[]) => void;
  onAddFolders: (folders: SmartFolder[]) => void;
  onPlayTrackById?: (id: string) => void;
  onPlayPlaylist?: (trackIds: string[], playlistTitle?: string) => void;
}

const MOOD_PRESETS: { label: string; value: string; emoji: string }[] = [
  { label: 'Chill', value: 'Chill', emoji: '☕' },
  { label: 'Focus', value: 'Focus', emoji: '🧠' },
  { label: 'Energetic', value: 'Energetic', emoji: '⚡' },
  { label: 'Melancholic', value: 'Melancholic', emoji: '🌧️' },
  { label: 'Uplifting', value: 'Uplifting', emoji: '☀️' },
  { label: 'Groovy', value: 'Groovy', emoji: '🪩' },
  { label: 'Ambient', value: 'Ambient', emoji: '🌌' },
  { label: 'Workout', value: 'Workout', emoji: '🔥' },
  { label: 'Late Night', value: 'Late Night', emoji: '🌙' },
];

export const AiCuratorModal: React.FC<AiCuratorModalProps> = ({
  isOpen,
  onClose,
  libraryTracks,
  preferences,
  onAddPlaylists,
  onAddFolders,
  onPlayPlaylist,
}) => {
  const [activeTab, setActiveTab] = useState<'daily' | 'sort' | 'recommend'>('daily');
  const [isLoading, setIsLoading] = useState(false);
  const [selectedMood, setSelectedMood] = useState<string>('');
  const [customPrompt, setCustomPrompt] = useState('');
  const [dailyResults, setDailyResults] = useState<Playlist[]>([]);
  const [folderResults, setFolderResults] = useState<SmartFolder[]>([]);
  const [recommendations, setRecommendations] = useState<OnlineRecommendation[]>([]);
  const [discoverySource, setDiscoverySource] = useState<'online' | 'offline' | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState('');

  const tasteProfile = useMemo(
    () => aiService.buildTasteProfile(libraryTracks, preferences),
    [libraryTracks, preferences]
  );

  if (!isOpen) return null;

  // 1. Generate Custom Mood & Vibe Playlists from uploaded M4A & local library
  const handleGenerateDailyMixes = async (vibeOverride?: string) => {
    const moodInput = (vibeOverride ?? (customPrompt.trim() || selectedMood || preferences.dailyVibe)).trim();
    setIsLoading(true);
    setStatusMessage(`Sorting your ${libraryTracks.length} tracks for "${moodInput}" playlists...`);
    try {
      const res = await aiService.curateDailyPlaylists(libraryTracks, preferences, moodInput);

      const generatedPlaylists: Playlist[] = res.playlists.map((p, idx) => ({
        id: `playlist-daily-${Date.now()}-${idx}`,
        title: p.title,
        description: p.description,
        trackIds: p.selectedTrackIds,
        coverGradient: p.coverGradient || 'from-zinc-800 to-zinc-950',
        coverEmoji: p.coverEmoji || '🎵',
        isDailyMix: true,
        isAiGenerated: true,
        moodCategory: p.moodCategory,
        createdAt: new Date().toISOString(),
        curator: 'Vettify Mood Curator',
      }));

      setDailyResults(generatedPlaylists);
      setStatusMessage('');
    } catch (err) {
      console.error(err);
      setStatusMessage('Error creating mood playlists. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  // 2. Auto-Sort uploaded M4A & local library by Genre and Mood/Vibe
  const handleAutoSortLibrary = async () => {
    setIsLoading(true);
    setStatusMessage('Classifying uploaded M4A & audio tracks by genre, mood, and vibe...');
    try {
      const res = await aiService.organizeLibrary(libraryTracks, customPrompt);

      const folders: SmartFolder[] = res.folders.map((f, idx) => ({
        id: `folder-${Date.now()}-${idx}`,
        name: f.folderName,
        description: f.description,
        genreOrMood: f.genreOrMood,
        coverGradient: f.coverGradient || 'from-zinc-800 to-zinc-950',
        coverEmoji: f.coverEmoji || '🎧',
        playlistIds: [],
        trackCount: f.trackIds.length,
      }));

      const playlists: Playlist[] = res.folders.map((f, idx) => ({
        id: `playlist-folder-${Date.now()}-${idx}`,
        title: f.folderName,
        description: f.description,
        trackIds: f.trackIds,
        coverGradient: f.coverGradient || 'from-zinc-800 to-zinc-950',
        coverEmoji: f.coverEmoji || '🎧',
        isAiGenerated: true,
        isSmartPlaylist: true,
        moodCategory: f.genreOrMood,
        genreCategory: f.genreOrMood,
        createdAt: new Date().toISOString(),
        curator: 'Vettify Library Sorter',
      }));

      setFolderResults(folders);
      onAddFolders(folders);
      onAddPlaylists(playlists);
      setStatusMessage(
        `Sorted ${libraryTracks.length} tracks (${tasteProfile.m4aCount} M4A) into ${folders.length} genre & vibe collections!`
      );
    } catch (err) {
      console.error(err);
      setStatusMessage('Error organizing library.');
    } finally {
      setIsLoading(false);
    }
  };

  // 3. Recommend Songs NOT on the User's Device (Names & Artists only, no downloading)
  const handleFetchRecommendations = async (vibeOverride?: string) => {
    const vibe = (vibeOverride ?? (customPrompt.trim() || selectedMood || '')).trim();
    setIsLoading(true);
    setStatusMessage('Analyzing your taste profile to recommend songs not on your device...');
    try {
      const res = await aiService.fetchOnlineRecommendations(libraryTracks, preferences, vibe);
      setRecommendations(res.recommendations);
      setDiscoverySource(res.source);
      setStatusMessage('');
    } catch (err) {
      console.error(err);
      setStatusMessage('Error generating song recommendations.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopySongName = (rec: OnlineRecommendation, key: string) => {
    const text = `${rec.title} - ${rec.artist}`;
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        navigator.clipboard.writeText(text).catch(() => {});
      }
    } catch {
      // Ignore clipboard errors in restricted webviews
    }
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const applyDailyPlaylists = () => {
    if (dailyResults.length > 0) {
      onAddPlaylists(dailyResults);
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md select-none animate-fade-in">
      <div className="relative w-full max-w-2xl bg-[#141418]/95 backdrop-blur-2xl border border-white/10 rounded-2xl shadow-2xl p-5 sm:p-6 max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-800 pb-4 mb-4">
          <div>
            <h2 className="text-base font-bold text-zinc-100 tracking-tight flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-orange-400" />
              <span>Mood Playlists, M4A Sorter & Song Discovery</span>
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Sort uploaded M4A tracks by genre &amp; vibe, build mood mixes, and discover songs not on your device
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Detected Taste Summary Bar */}
        <div className="mb-4 p-3 rounded-xl bg-[#0c0c0e] border border-zinc-800/90 flex flex-wrap items-center gap-2 text-[11px]">
          <span className="font-mono uppercase text-zinc-500">Your Taste:</span>
          {tasteProfile.m4aCount > 0 && (
            <span className="px-2 py-0.5 rounded-md bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 font-mono">
              {tasteProfile.m4aCount} M4A
            </span>
          )}
          {tasteProfile.topGenres.slice(0, 3).map((g) => (
            <span
              key={g}
              className="px-2 py-0.5 rounded-md bg-zinc-800 border border-zinc-700 text-zinc-200 font-mono"
            >
              {g}
            </span>
          ))}
          {tasteProfile.topMoods.slice(0, 2).map((m: TrackMood) => (
            <span
              key={m}
              className="px-2 py-0.5 rounded-md bg-orange-500/15 border border-orange-500/30 text-orange-300 font-mono"
            >
              {m}
            </span>
          ))}
        </div>

        {/* Tab Switcher */}
        <div className="flex items-center gap-1.5 p-1 bg-[#0c0c0e] rounded-xl border border-zinc-800 mb-5">
          <button
            onClick={() => setActiveTab('daily')}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg text-xs font-medium transition ${
              activeTab === 'daily'
                ? 'bg-zinc-800 text-white shadow-sm'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>Mood Playlists</span>
          </button>
          <button
            onClick={() => setActiveTab('sort')}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg text-xs font-medium transition ${
              activeTab === 'sort'
                ? 'bg-zinc-800 text-white shadow-sm'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <FolderPlus className="w-3.5 h-3.5" />
            <span>Sort M4A &amp; Vibes</span>
          </button>
          <button
            onClick={() => setActiveTab('recommend')}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg text-xs font-medium transition ${
              activeTab === 'recommend'
                ? 'bg-zinc-800 text-white shadow-sm'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Compass className="w-3.5 h-3.5" />
            <span>Discover New Songs</span>
          </button>
        </div>

        {/* Tab 1: Mood Playlists */}
        {activeTab === 'daily' && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-[#0c0c0e] border border-zinc-800 space-y-3">
              <div>
                <span className="text-xs font-semibold text-zinc-200 block mb-1">
                  Pick Your Current Mood or Vibe
                </span>
                <p className="text-[11px] text-zinc-400">
                  Instantly builds custom playlists from your uploaded audio sorted by genre, tempo, and mood.
                </p>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {MOOD_PRESETS.map((preset) => (
                  <button
                    key={preset.value}
                    onClick={() => {
                      setSelectedMood(preset.value);
                      setCustomPrompt('');
                      handleGenerateDailyMixes(preset.value);
                    }}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium transition flex items-center gap-1 ${
                      selectedMood === preset.value
                        ? 'bg-orange-600 text-white shadow-sm'
                        : 'bg-zinc-900 border border-zinc-800 text-zinc-300 hover:border-zinc-700 hover:text-white'
                    }`}
                  >
                    <span>{preset.emoji}</span>
                    <span>{preset.label}</span>
                  </button>
                ))}
              </div>

              <div className="flex gap-2 pt-1">
                <input
                  type="text"
                  value={customPrompt}
                  onChange={(e) => setCustomPrompt(e.target.value)}
                  placeholder="Or type any mood/vibe (e.g., Rainy Night, Gym Hype, Tamil Chill)..."
                  className="flex-1 bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-orange-500"
                />
                <button
                  onClick={() => handleGenerateDailyMixes()}
                  disabled={isLoading || libraryTracks.length === 0}
                  className="px-4 py-2 rounded-lg bg-orange-600 hover:bg-orange-500 disabled:opacity-50 text-white font-medium text-xs transition shrink-0"
                >
                  {isLoading ? 'Building...' : 'Build Mixes'}
                </button>
              </div>
            </div>

            {dailyResults.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-zinc-300">
                    Recommended Mood Playlists ({dailyResults.length})
                  </span>
                  <button
                    onClick={applyDailyPlaylists}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Save All to Collections
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {dailyResults.map((pl) => (
                    <div
                      key={pl.id}
                      className="p-3.5 rounded-xl bg-zinc-900 border border-zinc-800 text-left flex flex-col justify-between gap-2"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="text-[10px] font-mono text-orange-400 uppercase">
                            {pl.coverEmoji} {pl.moodCategory || 'MIX'}
                          </span>
                          <span className="text-[10px] font-mono text-zinc-500">
                            {pl.trackIds.length} tracks
                          </span>
                        </div>
                        <h4 className="text-xs font-bold text-zinc-100 truncate">{pl.title}</h4>
                        <p className="text-[11px] text-zinc-400 line-clamp-2 mt-1 leading-relaxed">
                          {pl.description}
                        </p>
                      </div>
                      {onPlayPlaylist && pl.trackIds.length > 0 && (
                        <button
                          onClick={() => {
                            onPlayPlaylist(pl.trackIds, pl.title);
                            onClose();
                          }}
                          className="self-start mt-1 px-2.5 py-1 rounded-lg bg-orange-600/20 hover:bg-orange-600 border border-orange-500/40 text-orange-300 hover:text-white text-[11px] font-semibold transition flex items-center gap-1"
                        >
                          <Play className="w-3 h-3 fill-current" />
                          <span>Play Now</span>
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Tab 2: Sort Uploaded M4A & Library by Genre & Vibes */}
        {activeTab === 'sort' && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-[#0c0c0e] border border-zinc-800 space-y-3">
              <div>
                <span className="text-xs font-semibold text-zinc-200 block mb-1">
                  Auto-Sort Uploaded M4A &amp; Audio by Genre &amp; Vibes
                </span>
                <p className="text-xs text-zinc-400">
                  Classifies all {libraryTracks.length} library tracks ({tasteProfile.m4aCount} M4A files) into playable Genre and Mood/Vibe collections and saves them to Collections.
                </p>
              </div>
              <input
                type="text"
                value={customPrompt}
                onChange={(e) => setCustomPrompt(e.target.value)}
                placeholder="Optional custom bucket (e.g., Late Night R&B, High Energy Workout)..."
                className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-orange-500"
              />
              <button
                onClick={handleAutoSortLibrary}
                disabled={isLoading || libraryTracks.length === 0}
                className="w-full py-2.5 rounded-lg bg-orange-600 hover:bg-orange-500 disabled:opacity-50 text-white font-semibold text-xs transition"
              >
                {isLoading ? 'Sorting Library...' : `Sort ${libraryTracks.length} Tracks by Genre & Vibes`}
              </button>
            </div>

            {folderResults.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {folderResults.map((f) => (
                  <div key={f.id} className="p-3 rounded-xl bg-zinc-900 border border-zinc-800">
                    <div className="flex items-center gap-1.5">
                      <span>{f.coverEmoji || '🎧'}</span>
                      <h5 className="text-xs font-semibold text-zinc-100 truncate">{f.name}</h5>
                    </div>
                    <p className="text-[10px] text-zinc-400 mt-1 line-clamp-1">{f.description}</p>
                    <span className="text-[10px] font-mono text-orange-400 mt-1.5 block">
                      {f.trackCount} track{f.trackCount === 1 ? '' : 's'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Tab 3: Recommend Real Songs NOT on Your Device */}
        {activeTab === 'recommend' && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-[#0c0c0e] border border-zinc-800 space-y-3">
              <div>
                <span className="text-xs font-semibold text-zinc-200 block mb-1">
                  Discover Songs Not on Your Device
                </span>
                <p className="text-xs text-zinc-400">
                  Recommends real song titles &amp; artists matched to your uploaded M4A/library taste — strictly excluding songs you already have. No downloading required.
                </p>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {MOOD_PRESETS.slice(0, 7).map((preset) => (
                  <button
                    key={preset.value}
                    onClick={() => {
                      setSelectedMood(preset.value);
                      handleFetchRecommendations(preset.value);
                    }}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium transition flex items-center gap-1 ${
                      selectedMood === preset.value
                        ? 'bg-orange-600 text-white'
                        : 'bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-white'
                    }`}
                  >
                    <span>{preset.emoji}</span>
                    <span>{preset.label}</span>
                  </button>
                ))}
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={customPrompt}
                  onChange={(e) => setCustomPrompt(e.target.value)}
                  placeholder="Optional mood/artist hint (leave blank to use full library taste)..."
                  className="flex-1 bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-orange-500"
                />
                <button
                  onClick={() => handleFetchRecommendations()}
                  disabled={isLoading}
                  className="px-4 py-2 rounded-lg bg-orange-600 hover:bg-orange-500 disabled:opacity-50 text-white font-semibold text-xs transition shrink-0"
                >
                  {isLoading ? 'Finding...' : 'Recommend Songs'}
                </button>
              </div>
            </div>

            {recommendations.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-[11px] text-zinc-400 px-1">
                  <span className="font-semibold text-zinc-200 flex items-center gap-1.5">
                    <Music2 className="w-3.5 h-3.5 text-orange-400" />
                    Recommended For Your Taste ({recommendations.length} songs not on device)
                  </span>
                  {discoverySource && (
                    <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-zinc-800 text-zinc-300">
                      {discoverySource === 'online' ? 'Live Catalog' : 'Offline Taste Catalog'}
                    </span>
                  )}
                </div>

                {recommendations.map((rec, i) => {
                  const key = `${rec.title}-${rec.artist}-${i}`;
                  const isCopied = copiedKey === key;
                  return (
                    <div
                      key={key}
                      className="p-3 rounded-xl bg-zinc-900 border border-zinc-800 flex items-start justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="font-bold text-zinc-100">{rec.title}</p>
                          <span className="text-orange-400 font-medium">by {rec.artist}</span>
                        </div>
                        <div className="flex items-center gap-1.5 flex-wrap mt-1">
                          <span className="px-1.5 py-0.5 rounded bg-zinc-800 border border-zinc-700 text-[10px] font-mono text-zinc-300">
                            {rec.genre}
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-orange-500/15 border border-orange-500/30 text-[10px] font-mono text-orange-300">
                            {rec.mood}
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-cyan-500/10 border border-cyan-500/30 text-[10px] font-mono text-cyan-300">
                            Not on device
                          </span>
                          {rec.album && rec.album !== 'Single' && (
                            <span className="text-[10px] text-zinc-500 truncate">· {rec.album}</span>
                          )}
                        </div>
                        <p className="text-[11px] text-zinc-400 mt-1.5 leading-snug">
                          {rec.matchReason}
                        </p>
                      </div>

                      <div className="flex flex-col items-end gap-1.5 shrink-0">
                        <span className="text-xs font-mono font-semibold text-orange-400">
                          {rec.similarityScore}% match
                        </span>
                        <button
                          onClick={() => handleCopySongName(rec, key)}
                          className="px-2 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white text-[10px] font-medium flex items-center gap-1 transition"
                          title="Copy song name and artist"
                        >
                          {isCopied ? (
                            <>
                              <Check className="w-3 h-3 text-emerald-400" />
                              <span className="text-emerald-400">Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" />
                              <span>Copy Name</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Loading Spinner / Status */}
        {statusMessage && (
          <div className="mt-4 p-3 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-300 flex items-center gap-2">
            {isLoading && <Loader2 className="w-4 h-4 text-orange-400 animate-spin shrink-0" />}
            <span>{statusMessage}</span>
          </div>
        )}
      </div>
    </div>
  );
};
