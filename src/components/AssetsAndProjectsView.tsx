import React, { useState, useRef } from 'react';
import {
  FolderOpen,
  LayoutGrid,
  List,
  Search,
  Upload,
  Download,
  Send,
  Heart,
  Trash2,
  Play,
  X,
  HardDrive,
  Cloud,
  Users,
  Film,
  Image as ImageIcon,
  Music,
} from 'lucide-react';
import { LocalAssetItem, SocialPlatform, VaultMediaItem } from '../types';
import { useFirebase } from '../contexts/FirebaseContext';
import { apiFetch, fileToDataUrl } from '../utils/apiClient';
import { MyProjectsView, DownloadHistoryView } from './DashboardWorkspaceViews';

type AssetTabMode = 'assets' | 'projects' | 'downloads' | 'published' | 'liked';

interface AssetsAndProjectsViewProps {
  mode: AssetTabMode;
  media: VaultMediaItem[];
  localAssets: LocalAssetItem[];
  onAddLocalAsset: (asset: Omit<LocalAssetItem, 'id' | 'createdAt'>) => void;
  onRemoveLocalAsset: (id: string) => void;
  favoriteMediaIds: string[];
  onToggleFavoriteMedia: (id: string) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onOpenPublishModal: (item: VaultMediaItem, platforms?: SocialPlatform[]) => void;
  onRefreshVault: () => Promise<void> | void;
  onNavigate: (tab: any) => void;
}

export const AssetsAndProjectsView: React.FC<AssetsAndProjectsViewProps> = ({
  mode,
  media,
  localAssets,
  onAddLocalAsset,
  onRemoveLocalAsset,
  favoriteMediaIds,
  onToggleFavoriteMedia,
  searchQuery,
  onSearchChange,
  onOpenPublishModal,
  onRefreshVault,
  onNavigate,
}) => {
  const { user, characters, downloads, logDownloadRecord } = useFirebase();
  const [viewLayout, setViewLayout] = useState<'grid' | 'list'>('grid');
  const [categoryFilter, setCategoryFilter] = useState<
    'All' | 'Images' | 'Videos' | 'Audio' | 'Characters' | 'Reference Files' | 'Generated Assets'
  >('All');
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest' | 'title'>('newest');
  const [previewVideo, setPreviewVideo] = useState<VaultMediaItem | null>(null);
  const uploadRef = useRef<HTMLInputElement>(null);

  if (mode === 'projects') {
    return <MyProjectsView onNavigate={onNavigate} />;
  }

  if (mode === 'downloads') {
    return (
      <div className="space-y-6 animate-fadeIn">
        <div className="rounded-2xl bg-[#0d1018] border border-white/[0.08] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="text-[11px] font-mono text-cyan-300 uppercase">Device Exports vs Cloud Vault</div>
            <h2 className="text-xl font-bold text-white mt-0.5">My Downloads ({downloads.length})</h2>
            <p className="text-xs text-slate-400">
              Clearly separates files exported to your local device from clips stored inside your cloud media vault ({media.length} cloud items).
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('assets')}
            className="px-4 py-2 text-xs font-semibold text-white bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 rounded-xl flex items-center gap-1.5 self-start"
          >
            <Cloud className="w-3.5 h-3.5 text-indigo-400" />
            <span>View Cloud-Stored Assets</span>
          </button>
        </div>

        <DownloadHistoryView />
      </div>
    );
  }

  const handleUploadAsset = async (file?: File) => {
    if (!file) return;
    const dataUrl = await fileToDataUrl(file);
    if (file.type.startsWith('video/')) {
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
      if (res.ok) await onRefreshVault();
    } else {
      onAddLocalAsset({
        kind: file.type.startsWith('audio/') ? 'audio' : 'image',
        name: file.name,
        folder: 'Reference Files',
        source: 'uploaded',
        url: dataUrl,
      });
    }
  };

  const handleDeleteVaultVideo = async (id: string) => {
    const res = await apiFetch(`/api/media/${encodeURIComponent(id)}`, { method: 'DELETE' });
    if (res.ok) await onRefreshVault();
  };

  // Build unified records list for Assets / Published / Liked
  interface UnifiedEntry {
    id: string;
    title: string;
    category: 'Images' | 'Videos' | 'Audio' | 'Characters';
    folder: 'Reference Files' | 'Generated Assets' | 'Cloud Vault' | 'Cast Library';
    subtitle: string;
    createdAt: string;
    videoItem?: VaultMediaItem;
    imageUrl?: string;
    localAssetId?: string;
  }

  const entries: UnifiedEntry[] = [];

  if (mode === 'liked') {
    media
      .filter((m) => favoriteMediaIds.includes(m.id))
      .forEach((m) =>
        entries.push({
          id: `v_${m.id}`,
          title: m.title,
          category: 'Videos',
          folder: 'Generated Assets',
          subtitle: `${m.aspectRatio} · ${m.durationSec.toFixed(1)}s · ${m.sourceEngine}`,
          createdAt: m.createdAt,
          videoItem: m,
        })
      );
  } else if (mode === 'published') {
    media.forEach((m) =>
      entries.push({
        id: `v_${m.id}`,
        title: m.title,
        category: 'Videos',
        folder: 'Cloud Vault',
        subtitle: `Ready for TikTok / IG / FB · ${m.aspectRatio} · ${m.durationSec.toFixed(1)}s`,
        createdAt: m.createdAt,
        videoItem: m,
      })
    );
  } else {
    media.forEach((m) =>
      entries.push({
        id: `v_${m.id}`,
        title: m.title,
        category: 'Videos',
        folder: 'Generated Assets',
        subtitle: `${m.aspectRatio} · ${m.durationSec.toFixed(1)}s · ${m.sourceEngine}`,
        createdAt: m.createdAt,
        videoItem: m,
      })
    );
    localAssets.forEach((a) =>
      entries.push({
        id: `la_${a.id}`,
        title: a.name,
        category: a.kind === 'audio' ? 'Audio' : 'Images',
        folder: a.source === 'generated' ? 'Generated Assets' : 'Reference Files',
        subtitle: `${a.folder} · ${a.source}`,
        createdAt: a.createdAt,
        imageUrl: a.kind === 'image' ? a.url : undefined,
        localAssetId: a.id,
      })
    );
    characters.forEach((c) =>
      entries.push({
        id: `ch_${c.id}`,
        title: c.name,
        category: 'Characters',
        folder: 'Cast Library',
        subtitle: `${c.role} · Voice: ${c.voiceName}`,
        createdAt: new Date().toISOString(),
        imageUrl: c.referenceImageUrl,
      })
    );
  }

  const filtered = entries
    .filter((entry) => {
      if (categoryFilter === 'Images' && entry.category !== 'Images') return false;
      if (categoryFilter === 'Videos' && entry.category !== 'Videos') return false;
      if (categoryFilter === 'Audio' && entry.category !== 'Audio') return false;
      if (categoryFilter === 'Characters' && entry.category !== 'Characters') return false;
      if (categoryFilter === 'Reference Files' && entry.folder !== 'Reference Files') return false;
      if (categoryFilter === 'Generated Assets' && entry.folder !== 'Generated Assets') return false;
      if (!searchQuery.trim()) return true;
      return (
        entry.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        entry.subtitle.toLowerCase().includes(searchQuery.toLowerCase())
      );
    })
    .sort((a, b) => {
      if (sortOrder === 'title') return a.title.localeCompare(b.title);
      const ta = new Date(a.createdAt).getTime() || 0;
      const tb = new Date(b.createdAt).getTime() || 0;
      return sortOrder === 'oldest' ? ta - tb : tb - ta;
    });

  const heading =
    mode === 'liked' ? 'Liked Videos' : mode === 'published' ? 'Published & Ready Videos' : 'My Assets';

  return (
    <div className="space-y-5 animate-fadeIn">
      {/* Header Toolbar */}
      <div className="rounded-2xl bg-[#0d1018] border border-white/[0.08] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <FolderOpen className="w-5 h-5 text-indigo-400" />
            <span>{heading} ({filtered.length})</span>
          </h2>
          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400 mt-1">
            <span className="flex items-center gap-1.5">
              <Cloud className="w-3.5 h-3.5 text-cyan-400" />
              <span>Cloud Vault: {media.length}</span>
            </span>
            <span className="flex items-center gap-1.5">
              <HardDrive className="w-3.5 h-3.5 text-violet-400" />
              <span>Downloaded to Device: {downloads.length}</span>
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Filter assets..."
              className="pl-8 pr-3 py-2 text-xs bg-[#07090f] border border-white/10 rounded-xl text-white min-h-[38px]"
            />
          </div>

          <select
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value as any)}
            className="px-3 py-2 text-xs bg-[#07090f] border border-white/10 rounded-xl text-slate-200 min-h-[38px]"
          >
            <option value="newest">Sort: Newest</option>
            <option value="oldest">Sort: Oldest</option>
            <option value="title">Sort: A–Z</option>
          </select>

          <div className="flex items-center p-1 bg-[#07090f] border border-white/10 rounded-xl">
            <button
              type="button"
              onClick={() => setViewLayout('grid')}
              className={`p-1.5 rounded-lg ${viewLayout === 'grid' ? 'bg-indigo-600 text-white' : 'text-slate-400'}`}
              aria-label="Grid view"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewLayout('list')}
              className={`p-1.5 rounded-lg ${viewLayout === 'list' ? 'bg-indigo-600 text-white' : 'text-slate-400'}`}
              aria-label="List view"
            >
              <List className="w-3.5 h-3.5" />
            </button>
          </div>

          <input
            ref={uploadRef}
            type="file"
            accept="image/*,video/mp4,video/quicktime,audio/*"
            onChange={(e) => handleUploadAsset(e.target.files?.[0])}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => uploadRef.current?.click()}
            className="px-3.5 py-2 text-xs font-bold text-white bg-gradient-to-r from-violet-600 to-indigo-600 rounded-xl flex items-center gap-1.5 min-h-[38px]"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Upload Asset</span>
          </button>
        </div>
      </div>

      {/* Folder & Type Filters */}
      {mode === 'assets' && (
        <div className="flex flex-wrap items-center gap-1.5">
          {(['All', 'Videos', 'Images', 'Audio', 'Characters', 'Reference Files', 'Generated Assets'] as const).map(
            (cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  categoryFilter === cat
                    ? 'bg-indigo-600 text-white font-semibold'
                    : 'bg-[#0d1018] text-slate-400 hover:text-white border border-white/[0.08]'
                }`}
              >
                {cat}
              </button>
            )
          )}
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-[#0d1018] border border-white/[0.08] p-10 text-center space-y-3">
          <FolderOpen className="w-9 h-9 text-indigo-400 mx-auto" />
          <div className="text-sm font-bold text-white">No Matching Items</div>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            {mode === 'liked'
              ? 'Click the heart icon on any video in Video Generation or My Assets to save it here.'
              : 'Upload reference media or generate videos in Motion Control, Video Generation, or Story Studio.'}
          </p>
          <button
            type="button"
            onClick={() => onNavigate('video_gen')}
            className="px-4 py-2 text-xs font-bold text-white bg-indigo-600 rounded-xl"
          >
            Open Video Generation
          </button>
        </div>
      ) : viewLayout === 'grid' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((item) => {
            const vid = item.videoItem;
            const isFav = vid ? favoriteMediaIds.includes(vid.id) : false;
            return (
              <div
                key={item.id}
                className="rounded-2xl bg-[#0d1018] border border-white/[0.08] overflow-hidden flex flex-col"
              >
                <div className="relative aspect-video bg-black flex items-center justify-center">
                  {vid ? (
                    <>
                      <video src={vid.localUrl} muted preload="metadata" className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => setPreviewVideo(vid)}
                        className="absolute inset-0 bg-black/35 flex items-center justify-center"
                        aria-label={`Play ${item.title}`}
                      >
                        <span className="w-10 h-10 rounded-full bg-white/15 border border-white/25 flex items-center justify-center text-white">
                          <Play className="w-4 h-4 ml-0.5" />
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleFavoriteMedia(vid.id)}
                        className={`absolute top-2.5 right-2.5 w-8 h-8 rounded-lg border flex items-center justify-center ${
                          isFav ? 'bg-rose-600 border-rose-400 text-white' : 'bg-black/70 border-white/15 text-slate-300'
                        }`}
                        aria-label="Like video"
                      >
                        <Heart className={`w-3.5 h-3.5 ${isFav ? 'fill-current' : ''}`} />
                      </button>
                    </>
                  ) : item.imageUrl ? (
                    <img src={item.imageUrl} alt={item.title} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                  ) : item.category === 'Characters' ? (
                    <Users className="w-8 h-8 text-indigo-400" />
                  ) : item.category === 'Audio' ? (
                    <Music className="w-8 h-8 text-emerald-400" />
                  ) : (
                    <ImageIcon className="w-8 h-8 text-slate-500" />
                  )}
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    <div className="text-sm font-bold text-white truncate">{item.title}</div>
                    <div className="text-[11px] font-mono text-slate-400 mt-0.5 truncate">{item.subtitle}</div>
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-white/[0.08]">
                    {vid && (
                      <>
                        <a
                          href={`${vid.localUrl}?download=1`}
                          onClick={() => {
                            if (user) {
                              logDownloadRecord({
                                title: vid.title,
                                module: vid.sourceEngine === 'story-episode-composer' ? 'story' : 'dance',
                                format: vid.mimeType.includes('webm') ? 'WEBM' : 'MP4',
                                aspectRatio: (vid.aspectRatio as any) || '16:9',
                                quality: '1080p',
                                mediaId: vid.id,
                              });
                            }
                          }}
                          className="px-3 py-1.5 text-xs font-medium text-slate-200 bg-white/[0.06] rounded-lg flex items-center gap-1"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Download</span>
                        </a>
                        <button
                          type="button"
                          onClick={() => onOpenPublishModal(vid)}
                          className="flex-1 px-3 py-1.5 text-xs font-bold text-white bg-indigo-600 rounded-lg flex items-center justify-center gap-1"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>Publish</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteVaultVideo(vid.id)}
                          className="w-8 h-8 rounded-lg bg-red-950/40 text-red-300 flex items-center justify-center"
                          aria-label="Delete asset"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                    {item.localAssetId && (
                      <button
                        type="button"
                        onClick={() => onRemoveLocalAsset(item.localAssetId!)}
                        className="px-3 py-1.5 text-xs text-red-300 bg-red-950/30 rounded-lg"
                      >
                        Remove Asset
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="rounded-2xl bg-[#0d1018] border border-white/[0.08] divide-y divide-white/[0.08]">
          {filtered.map((item) => (
            <div key={item.id} className="p-4 flex items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-3 min-w-0">
                <Film className="w-4 h-4 text-cyan-400 shrink-0" />
                <div className="min-w-0">
                  <div className="font-bold text-white truncate">{item.title}</div>
                  <div className="text-[11px] font-mono text-slate-400 truncate">
                    {item.category} · {item.folder} · {item.subtitle}
                  </div>
                </div>
              </div>
              {item.videoItem && (
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setPreviewVideo(item.videoItem!)}
                    className="px-3 py-1.5 bg-white/[0.06] rounded-lg text-white"
                  >
                    Play
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenPublishModal(item.videoItem!)}
                    className="px-3 py-1.5 bg-indigo-600 rounded-lg text-white font-bold"
                  >
                    Publish
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {previewVideo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md">
          <div className="w-full max-w-2xl rounded-2xl bg-[#0d1018] border border-white/15 overflow-hidden">
            <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
              <div className="text-sm font-bold text-white truncate">{previewVideo.title}</div>
              <button
                type="button"
                onClick={() => setPreviewVideo(null)}
                className="w-8 h-8 rounded-lg bg-white/5 text-slate-300 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <video src={previewVideo.localUrl} controls autoPlay playsInline className="w-full max-h-[68vh] bg-black" />
          </div>
        </div>
      )}
    </div>
  );
};
