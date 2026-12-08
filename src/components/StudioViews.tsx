import React, { useState, useRef } from 'react';
import {
  Play,
  Heart,
  Download,
  Send,
  Search,
  Upload,
  Sparkles,
  Film,
  Compass,
  Clock,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Server,
  Cpu,
  ShieldCheck,
  X,
  ArrowRight,
  ExternalLink,
} from 'lucide-react';
import {
  ConnectedSocialAccount,
  GenerationHistoryEntry,
  MotionEngineStatusPayload,
  PublishJobRecord,
  SocialPlatform,
  VaultMediaItem,
} from '../types';
import { EXPLORE_TEMPLATES, ExploreTemplateItem } from '../data/choreographyCatalog';
import { apiFetch, fileToDataUrl } from '../utils/apiClient';

interface CreationsViewProps {
  media: VaultMediaItem[];
  favoriteIds: string[];
  onToggleFavorite: (id: string) => void;
  onOpenPublishModal: (item: VaultMediaItem, platforms?: SocialPlatform[]) => void;
  onRefreshDashboard: () => Promise<void> | void;
  onGoToStudio: () => void;
  onlyFavorites?: boolean;
}

export const CreationsGalleryView: React.FC<CreationsViewProps> = ({
  media,
  favoriteIds,
  onToggleFavorite,
  onOpenPublishModal,
  onRefreshDashboard,
  onGoToStudio,
  onlyFavorites = false,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [previewItem, setPreviewItem] = useState<VaultMediaItem | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const uploadInputRef = useRef<HTMLInputElement>(null);

  const visibleItems = media.filter((item) => {
    if (onlyFavorites && !favoriteIds.includes(item.id)) return false;
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      item.title.toLowerCase().includes(q) ||
      item.sourceEngine.toLowerCase().includes(q) ||
      item.aspectRatio.toLowerCase().includes(q)
    );
  });

  const handleUploadMp4 = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setUploadError(null);
    try {
      const dataUrl = await fileToDataUrl(file);
      const res = await apiFetch('/api/media/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          videoDataUrl: dataUrl,
          durationSec: 15,
          aspectRatio: '9:16',
          sourceEngine: 'wan-2.2-animate',
          title: file.name.replace(/\.[^.]+$/, ''),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to save video to server vault.');
      }
      await onRefreshDashboard();
    } catch (err: any) {
      setUploadError(err.message);
    } finally {
      setUploading(false);
      if (uploadInputRef.current) uploadInputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-5 animate-fadeIn">
      {/* Header Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-white/10">
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight">
            {onlyFavorites ? 'Favorite Dance Creations' : 'My Creations'}
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            {onlyFavorites
              ? 'Saved dance motion transfers you starred for quick playback or publishing.'
              : 'All generated dance videos saved in encrypted server media storage.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search creations..."
              className="pl-8 pr-3 py-2 text-xs bg-[#0d101a] border border-white/10 rounded-xl text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-500 min-h-[40px]"
            />
          </div>

          <input
            ref={uploadInputRef}
            type="file"
            accept="video/mp4,video/quicktime"
            onChange={handleUploadMp4}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => uploadInputRef.current?.click()}
            disabled={uploading}
            className="px-3.5 py-2 text-xs font-semibold text-slate-200 bg-[#121625] hover:bg-[#1a2035] border border-white/10 rounded-xl flex items-center gap-1.5 whitespace-nowrap shrink-0 min-h-[40px]"
          >
            <Upload className="w-3.5 h-3.5 text-indigo-400" />
            <span>{uploading ? 'Uploading...' : 'Import MP4'}</span>
          </button>

          <button
            type="button"
            onClick={onGoToStudio}
            className="px-4 py-2 text-xs font-bold text-white bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 rounded-xl flex items-center gap-1.5 whitespace-nowrap shrink-0 min-h-[40px]"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>New Transfer</span>
          </button>
        </div>
      </div>

      {uploadError && (
        <div className="p-3.5 rounded-xl bg-red-950/40 border border-red-500/40 text-xs text-red-200">
          {uploadError}
        </div>
      )}

      {visibleItems.length === 0 ? (
        <div className="studio-panel rounded-2xl p-10 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-400 mx-auto">
            {onlyFavorites ? <Heart className="w-6 h-6" /> : <Film className="w-6 h-6" />}
          </div>
          <div className="space-y-1 max-w-md mx-auto">
            <h3 className="text-base font-bold text-white">
              {onlyFavorites ? 'No Favorite Creations Yet' : 'No Dance Creations Saved Yet'}
            </h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              {onlyFavorites
                ? 'Click the heart icon on any generated video in My Creations to bookmark it here.'
                : 'Upload a person photo and reference dance video in AI Dance Transfer to generate and store your first video.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onGoToStudio}
            className="px-5 py-2.5 text-xs font-bold text-white bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 rounded-xl inline-flex items-center gap-2 min-h-[44px]"
          >
            <Sparkles className="w-4 h-4" />
            <span>Open AI Dance Transfer</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {visibleItems.map((item) => {
            const isFav = favoriteIds.includes(item.id);
            return (
              <div
                key={item.id}
                className="studio-card rounded-2xl overflow-hidden flex flex-col border border-white/10 hover:border-indigo-400/40 transition-colors"
              >
                <div className="relative aspect-[16/10] bg-black overflow-hidden group">
                  <video
                    src={item.localUrl}
                    muted
                    playsInline
                    preload="metadata"
                    className="w-full h-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => setPreviewItem(item)}
                    className="absolute inset-0 bg-black/35 opacity-90 group-hover:opacity-100 flex items-center justify-center transition-opacity"
                    aria-label={`Play ${item.title}`}
                  >
                    <span className="w-11 h-11 rounded-full bg-white/15 backdrop-blur-md border border-white/25 flex items-center justify-center text-white">
                      <Play className="w-4 h-4 ml-0.5" />
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onToggleFavorite(item.id)}
                    className={`absolute top-2.5 right-2.5 w-9 h-9 rounded-lg backdrop-blur-md border flex items-center justify-center transition-colors ${
                      isFav
                        ? 'bg-rose-600/80 border-rose-400 text-white'
                        : 'bg-black/70 border-white/15 text-slate-300 hover:text-white'
                    }`}
                    aria-label={isFav ? 'Remove from favorites' : 'Save to favorites'}
                  >
                    <Heart className={`w-4 h-4 ${isFav ? 'fill-current' : ''}`} />
                  </button>
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-white truncate">{item.title}</h3>
                    <div className="text-[11px] font-mono text-slate-400 mt-1">
                      {item.aspectRatio} · {item.durationSec.toFixed(1)}s · {(item.sizeBytes / (1024 * 1024)).toFixed(2)} MB
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {new Date(item.createdAt).toLocaleDateString()} · {item.sourceEngine}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-white/10">
                    <a
                      href={`${item.localUrl}?download=1`}
                      className="px-3 py-2 text-xs font-semibold text-slate-200 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl flex items-center gap-1.5 whitespace-nowrap shrink-0 min-h-[38px]"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => onOpenPublishModal(item)}
                      className="flex-1 px-3 py-2 text-xs font-bold text-white bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 rounded-xl flex items-center justify-center gap-1.5 whitespace-nowrap min-h-[38px]"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Publish</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Video Lightbox Preview */}
      {previewItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md">
          <div className="studio-panel w-full max-w-2xl rounded-2xl overflow-hidden border border-white/15">
            <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-white">{previewItem.title}</h3>
                <div className="text-[11px] font-mono text-slate-400">
                  {previewItem.aspectRatio} · {previewItem.durationSec.toFixed(1)}s · {previewItem.sourceEngine}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                className="w-9 h-9 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="bg-black flex items-center justify-center max-h-[68vh]">
              <video
                src={previewItem.localUrl}
                controls
                autoPlay
                playsInline
                className="max-h-[68vh] w-full object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

interface ExploreViewProps {
  favoriteTemplateIds: string[];
  onToggleFavoriteTemplate: (id: string) => void;
  onUseTemplate: (tpl: ExploreTemplateItem) => void;
  onlyFavorites?: boolean;
}

export const ExploreTemplatesView: React.FC<ExploreViewProps> = ({
  favoriteTemplateIds,
  onToggleFavoriteTemplate,
  onUseTemplate,
  onlyFavorites = false,
}) => {
  const [activeCategory, setActiveCategory] = useState<string>('All');
  const categories = ['All', 'K-Pop', 'Hip-Hop', 'Commercial Pop', 'EDM Shuffle', 'Performance'];

  const items = EXPLORE_TEMPLATES.filter((t) => {
    if (onlyFavorites && !favoriteTemplateIds.includes(t.id)) return false;
    if (activeCategory !== 'All' && t.category !== activeCategory) return false;
    return true;
  });

  return (
    <div className="space-y-5 animate-fadeIn">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-white/10">
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight flex items-center gap-2">
            <Compass className="w-5 h-5 text-indigo-400" />
            <span>{onlyFavorites ? 'Bookmarked Choreography Templates' : 'Explore Choreography Styles'}</span>
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Select a choreography benchmark and studio subject to configure the AI Dance Transfer workspace.
          </p>
        </div>

        {!onlyFavorites && (
          <div className="flex flex-wrap items-center gap-1.5">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCategory(cat)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 min-h-[36px] ${
                  activeCategory === cat
                    ? 'bg-indigo-600 text-white font-semibold'
                    : 'bg-[#10131e] text-slate-400 hover:text-white border border-white/10'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        )}
      </div>

      {items.length === 0 ? (
        <div className="studio-panel rounded-2xl p-8 text-center text-xs text-slate-400">
          No choreography templates match this filter yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((tpl) => {
            const isFav = favoriteTemplateIds.includes(tpl.id);
            return (
              <div
                key={tpl.id}
                className="studio-card rounded-2xl overflow-hidden flex flex-col border border-white/10 hover:border-indigo-400/40 transition-colors"
              >
                <div className="relative aspect-[4/3] bg-black overflow-hidden">
                  <img
                    src={tpl.imagePath}
                    alt={tpl.title}
                    className="w-full h-full object-cover object-top"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0b0d14] via-transparent to-black/30" />
                  <button
                    type="button"
                    onClick={() => onToggleFavoriteTemplate(tpl.id)}
                    className={`absolute top-2.5 right-2.5 w-9 h-9 rounded-lg backdrop-blur-md border flex items-center justify-center transition-colors ${
                      isFav
                        ? 'bg-rose-600/85 border-rose-400 text-white'
                        : 'bg-black/65 border-white/15 text-slate-300 hover:text-white'
                    }`}
                    aria-label="Bookmark choreography style"
                  >
                    <Heart className={`w-4 h-4 ${isFav ? 'fill-current' : ''}`} />
                  </button>
                  <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-[11px] font-mono text-slate-200">
                    <span>{tpl.category}</span>
                    <span>
                      {tpl.bpm} BPM · {tpl.duration}s
                    </span>
                  </div>
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-white">{tpl.title}</h3>
                    <p className="text-xs text-slate-400 mt-1 leading-relaxed">{tpl.description}</p>
                    <div className="text-[11px] font-mono text-slate-500 mt-2">
                      Subject: {tpl.characterName} · {tpl.aspectRatio}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onUseTemplate(tpl)}
                    className="w-full py-2.5 px-4 text-xs font-bold text-white bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 rounded-xl flex items-center justify-center gap-2 min-h-[42px]"
                  >
                    <span>Load Into Dance Studio</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

interface HistoryViewProps {
  generationHistory: GenerationHistoryEntry[];
  jobs: PublishJobRecord[];
  media: VaultMediaItem[];
  onGoToStudio: () => void;
}

export const HistoryActivityView: React.FC<HistoryViewProps> = ({
  generationHistory,
  jobs,
  media,
  onGoToStudio,
}) => {
  return (
    <div className="space-y-6 animate-fadeIn">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-white/10">
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight flex items-center gap-2">
            <Clock className="w-5 h-5 text-indigo-400" />
            <span>Generation &amp; Publishing History</span>
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Chronological log of motion transfer jobs and social platform dispatches.
          </p>
        </div>

        <button
          type="button"
          onClick={onGoToStudio}
          className="px-4 py-2 text-xs font-bold text-white bg-gradient-to-r from-violet-600 to-blue-600 rounded-xl flex items-center gap-1.5 whitespace-nowrap shrink-0 min-h-[40px]"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>New Transfer</span>
        </button>
      </div>

      {/* Motion Transfer Runs */}
      <div className="studio-panel rounded-2xl p-5 space-y-3">
        <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider font-mono">
          Motion Transfer Runs ({generationHistory.length})
        </h3>
        {generationHistory.length === 0 ? (
          <p className="text-xs text-slate-400 py-4">
            No dance motion generation runs recorded in this browser yet.
          </p>
        ) : (
          <div className="divide-y divide-white/10">
            {generationHistory.map((entry) => (
              <div
                key={entry.id}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
              >
                <div className="space-y-0.5 min-w-0">
                  <div className="font-semibold text-white flex items-center gap-2">
                    {entry.status === 'completed' ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    ) : entry.status === 'setup_required' ? (
                      <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                    ) : (
                      <XCircle className="w-4 h-4 text-red-400 shrink-0" />
                    )}
                    <span className="truncate">{entry.title}</span>
                  </div>
                  <div className="text-[11px] text-slate-400 pl-6 truncate">{entry.detail}</div>
                </div>
                <div className="text-[11px] font-mono text-slate-400 pl-6 sm:pl-0 whitespace-nowrap">
                  {entry.aspectRatio} · {entry.quality} · {Math.round(entry.duration)}s ·{' '}
                  {new Date(entry.createdAt).toLocaleTimeString()}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Social Publishing Jobs */}
      <div className="studio-panel rounded-2xl p-5 space-y-3">
        <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider font-mono">
          Social Publishing Jobs ({jobs.length})
        </h3>
        {jobs.length === 0 ? (
          <p className="text-xs text-slate-400 py-4">
            No TikTok, Instagram Reels, or Facebook Reels publishing jobs recorded yet.
          </p>
        ) : (
          <div className="divide-y divide-white/10">
            {jobs.map((job) => {
              const linked = media.find((m) => m.id === job.mediaId);
              return (
                <div
                  key={job.id}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <div className="font-semibold text-white">{linked?.title || job.mediaId}</div>
                    <div className="text-[11px] font-mono text-slate-400">
                      Status: {job.overallStatus.toUpperCase()} · Updated {new Date(job.updatedAt).toLocaleString()}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 text-[11px] font-mono">
                    {(['tiktok', 'instagram', 'facebook'] as SocialPlatform[]).map((p) => {
                      const res = job.results[p];
                      if (!res) return null;
                      return res.permalink ? (
                        <a
                          key={p}
                          href={res.permalink}
                          target="_blank"
                          rel="noreferrer"
                          className="text-indigo-400 hover:text-indigo-300 flex items-center gap-1 uppercase"
                        >
                          <span>{p}</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      ) : (
                        <span key={p} className="text-slate-400 uppercase">
                          {p}: {res.status}
                        </span>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

interface UpgradePlanViewProps {
  engineStatus: MotionEngineStatusPayload | null;
  connectedAccounts: ConnectedSocialAccount[];
  onGoToSettings: () => void;
  onGoToStudio: () => void;
}

export const UpgradePlanView: React.FC<UpgradePlanViewProps> = ({
  engineStatus,
  connectedAccounts,
  onGoToSettings,
  onGoToStudio,
}) => {
  const wanReady = Boolean(engineStatus?.engines?.wan22?.configured);
  const comfyReady = Boolean(engineStatus?.engines?.mimicMotionSelfHosted?.online);

  return (
    <div className="space-y-6 animate-fadeIn">
      <div className="pb-4 border-b border-white/10">
        <h2 className="text-xl font-bold text-white tracking-tight">
          Compute &amp; Studio Deployment Tiers
        </h2>
        <p className="text-xs text-slate-400 mt-0.5">
          DanceMotion AI is built for personal and creator control with zero mandatory platform subscriptions.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-stretch">
        {/* Tier 1: Self-Hosted GPU */}
        <div className="studio-card rounded-2xl p-5 flex flex-col justify-between gap-4 border border-white/10">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono text-indigo-300 uppercase">For Local GPU Owners</span>
              <Server className="w-4 h-4 text-indigo-400" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-white">Self-Hosted MimicMotion</h3>
              <div className="text-2xl font-extrabold font-mono text-white mt-1">$0 / software</div>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Run open-source MimicMotion + DWPose directly on your desktop NVIDIA GPU or private ComfyUI node with zero external video fees.
            </p>
            <ul className="text-xs text-slate-300 space-y-2 pt-2 border-t border-white/10">
              <li>12GB+ VRAM GPU for 720p, 24GB VRAM for 1080p</li>
              <li>Includes downloadable ComfyUI workflow JSON</li>
              <li>FastAPI bridge in backend/main.py</li>
              <li>Status: {comfyReady ? 'Online & Ready' : 'Configure COMFYUI_URL'}</li>
            </ul>
          </div>
          <button
            type="button"
            onClick={onGoToSettings}
            className="w-full py-2.5 px-4 text-xs font-bold text-white bg-white/10 hover:bg-white/15 border border-white/15 rounded-xl min-h-[44px]"
          >
            Configure Self-Hosted Node
          </button>
        </div>

        {/* Tier 2: Wan 2.2 Cloud GPU */}
        <div className="studio-panel rounded-2xl p-5 flex flex-col justify-between gap-4 border border-violet-500/40">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono text-violet-300 uppercase">For Android &amp; Thin Clients</span>
              <Cpu className="w-4 h-4 text-violet-400" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-white">Wan 2.2 Animate Cloud GPU</h3>
              <div className="text-2xl font-extrabold font-mono text-white mt-1">Direct Token</div>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              Offload heavy video synthesis from your Android phone to wan-video/wan-2.2-animate-animation using your server&apos;s REPLICATE_API_TOKEN.
            </p>
            <ul className="text-xs text-slate-300 space-y-2 pt-2 border-t border-white/10">
              <li>Zero phone GPU load (runs server-side)</li>
              <li>Full-body + facial expression transfer</li>
              <li>Up to 30s synced dance clips at 9:16 or 16:9</li>
              <li>Status: {wanReady ? 'REPLICATE_API_TOKEN Ready' : 'Set REPLICATE_API_TOKEN'}</li>
            </ul>
          </div>
          <button
            type="button"
            onClick={onGoToStudio}
            className="w-full py-2.5 px-4 text-xs font-bold text-white bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 rounded-xl min-h-[44px]"
          >
            Launch Dance Transfer
          </button>
        </div>

        {/* Tier 3: Creator Social Publishing */}
        <div className="studio-card rounded-2xl p-5 flex flex-col justify-between gap-4 border border-white/10">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono text-blue-300 uppercase">Included Built-In</span>
              <ShieldCheck className="w-4 h-4 text-blue-400" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-white">Multi-Platform Reels Suite</h3>
              <div className="text-2xl font-extrabold font-mono text-white mt-1">Included</div>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Encrypted AES-256-GCM OAuth token vault and direct publishing to TikTok, Instagram Reels, and Facebook Pages.
            </p>
            <ul className="text-xs text-slate-300 space-y-2 pt-2 border-t border-white/10">
              <li>Official TikTok, Meta &amp; Facebook OAuth 2.0</li>
              <li>Scheduled queue &amp; platform-native Meta scheduling</li>
              <li>Signed Media Vault URLs</li>
              <li>Linked Accounts: {connectedAccounts.length} / 3</li>
            </ul>
          </div>
          <button
            type="button"
            onClick={onGoToSettings}
            className="w-full py-2.5 px-4 text-xs font-bold text-white bg-white/10 hover:bg-white/15 border border-white/15 rounded-xl min-h-[44px]"
          >
            Manage Social Accounts
          </button>
        </div>
      </div>
    </div>
  );
};
