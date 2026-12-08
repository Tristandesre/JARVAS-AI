import React, { useState, useRef } from 'react';
import {
  Sparkles,
  Upload,
  Wand2,
  Film,
  Image as ImageIcon,
  Music,
  Play,
  Download,
  RefreshCw,
  Trash2,
  BookmarkPlus,
  Send,
  LayoutGrid,
  List,
  Edit3,
  AlertCircle,
  CheckCircle2,
  X,
  Heart,
  Cpu,
  Paintbrush,
} from 'lucide-react';
import {
  MotionBrushConfig,
  UploadedReferenceAsset,
  VaultMediaItem,
  SocialPlatform,
  ProductionCapabilitiesPayload,
} from '../types';
import { MotionBrushModal } from './MotionBrushModal';
import { apiFetch, fileToDataUrl } from '../utils/apiClient';
import { useFirebase } from '../contexts/FirebaseContext';

interface VideoGenerationViewProps {
  initialMode?: 'text-to-video' | 'image-to-video' | 'reference-to-video';
  initialPrompt?: string;
  media: VaultMediaItem[];
  favoriteIds: string[];
  searchQuery: string;
  capabilities: ProductionCapabilitiesPayload | null;
  selectedModel: string;
  onSelectModel: (model: string) => void;
  onToggleFavorite: (id: string) => void;
  onRefreshVault: () => Promise<void> | void;
  onOpenPublishModal: (item: VaultMediaItem, platforms?: SocialPlatform[]) => void;
  onAddNotification: (title: string, detail: string, category?: 'render' | 'publish' | 'system') => void;
}

export const VideoGenerationView: React.FC<VideoGenerationViewProps> = ({
  initialMode = 'text-to-video',
  initialPrompt,
  media,
  favoriteIds,
  searchQuery,
  capabilities,
  selectedModel,
  onSelectModel,
  onToggleFavorite,
  onRefreshVault,
  onOpenPublishModal,
  onAddNotification,
}) => {
  const { user, saveStudioProject, logDownloadRecord, signInWithGoogle } = useFirebase();

  const [mode, setMode] = useState<'text-to-video' | 'image-to-video' | 'reference-to-video'>(initialMode);
  const [prompt, setPrompt] = useState(
    initialPrompt ||
      'A lone filmmaker walks through a rain-slicked neon alleyway at midnight while reflections shimmer across wet cobblestones, 35mm anamorphic cinema lens, slow dolly forward.'
  );
  const [negativePrompt, setNegativePrompt] = useState('blurry, distorted limbs, jittery camera, watermark');
  const [duration, setDuration] = useState<number>(5);
  const [aspectRatio, setAspectRatio] = useState<'16:9' | '9:16' | '1:1'>('16:9');
  const [resolution, setResolution] = useState<'720p' | '1080p'>('1080p');
  const [outputsCount, setOutputsCount] = useState<number>(1);
  const [qualityMode, setQualityMode] = useState<'Standard' | 'Cinema High'>('Cinema High');
  const [uploadedAssets, setUploadedAssets] = useState<UploadedReferenceAsset[]>([]);

  const [isEnhancing, setIsEnhancing] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [pollStatus, setPollStatus] = useState<string>('');
  const [providerNotice, setProviderNotice] = useState<{ title: string; message: string; requirements?: string[] } | null>(
    null
  );
  const [statusError, setStatusError] = useState<string | null>(null);
  const [statusSuccess, setStatusSuccess] = useState<string | null>(null);

  const [galleryView, setGalleryView] = useState<'grid' | 'list'>('grid');
  const [previewItem, setPreviewItem] = useState<VaultMediaItem | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [isBrushOpen, setIsBrushOpen] = useState(false);
  const [motionBrushConfig, setMotionBrushConfig] = useState<MotionBrushConfig | null>(null);

  const assetInputRef = useRef<HTMLInputElement>(null);

  const handleAssetUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const added: UploadedReferenceAsset[] = [];
    for (const file of Array.from(files).slice(0, 4)) {
      const dataUrl = await fileToDataUrl(file);
      const kind: UploadedReferenceAsset['kind'] = file.type.startsWith('video/')
        ? 'video'
        : file.type.startsWith('audio/')
        ? 'audio'
        : 'image';
      added.push({
        id: `ref_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        kind,
        name: file.name,
        dataUrl,
        mimeType: file.type,
        sizeBytes: file.size,
      });
    }
    setUploadedAssets((prev) => [...prev, ...added].slice(0, 6));
    if (added.some((a) => a.kind === 'video')) {
      setMode('reference-to-video');
    } else if (added.some((a) => a.kind === 'image') && mode === 'text-to-video') {
      setMode('image-to-video');
    }
  };

  const handleReplaceAsset = async (assetId: string, file?: File) => {
    if (!file) return;
    const dataUrl = await fileToDataUrl(file);
    const kind: UploadedReferenceAsset['kind'] = file.type.startsWith('video/')
      ? 'video'
      : file.type.startsWith('audio/')
      ? 'audio'
      : 'image';
    setUploadedAssets((prev) =>
      prev.map((a) =>
        a.id === assetId
          ? { ...a, kind, name: file.name, dataUrl, mimeType: file.type, sizeBytes: file.size }
          : a
      )
    );
  };

  const handleRemoveAsset = (assetId: string) => {
    setUploadedAssets((prev) => prev.filter((a) => a.id !== assetId));
  };

  const handleEnhancePrompt = async () => {
    if (isEnhancing || !prompt.trim()) return;
    setIsEnhancing(true);
    setStatusError(null);
    try {
      const res = await fetch('/api/production/enhance-prompt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt,
          mode,
          style: 'Realistic live-action cinema',
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Unable to enhance prompt.');
      }
      setPrompt(data.enhancedPrompt || prompt);
      if (data.negativePrompt) setNegativePrompt(data.negativePrompt);
      setStatusSuccess(`Prompt expanded with camera direction: ${data.cameraDirection || 'cinematic framing'}`);
    } catch (err: any) {
      setStatusError(err?.message || 'Prompt enhancer failed.');
    } finally {
      setIsEnhancing(false);
    }
  };

  const runVideoGeneration = async (overridePrompt?: string) => {
    if (isGenerating) return;
    const activePrompt = (overridePrompt ?? prompt).trim();
    const refImage = uploadedAssets.find((a) => a.kind === 'image')?.dataUrl;
    const refVideo = uploadedAssets.find((a) => a.kind === 'video')?.dataUrl;

    if (mode === 'text-to-video' && !activePrompt) {
      setStatusError('Enter a visual prompt to generate video.');
      return;
    }
    if (mode === 'image-to-video' && !refImage) {
      setStatusError('Upload at least one reference image for Image-to-Video generation.');
      return;
    }
    if (mode === 'reference-to-video' && (!refImage || !refVideo)) {
      setStatusError('Reference-to-Video requires both a reference image and a reference motion video.');
      return;
    }

    setIsGenerating(true);
    setStatusError(null);
    setStatusSuccess(null);
    setProviderNotice(null);
    setPollStatus('Dispatching job to video synthesis engine...');

    try {
      const res = await apiFetch('/api/production/video/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode,
          model: selectedModel,
          prompt: activePrompt,
          negativePrompt,
          aspectRatio,
          duration,
          resolution,
          outputsCount,
          quality: qualityMode,
          referenceImage: refImage,
          referenceVideo: refVideo,
        }),
      });
      const data = await res.json();

      if (!res.ok || !data.success) {
        setIsGenerating(false);
        setPollStatus('');
        if (res.status === 402 || data.code === 'VIDEO_PROVIDER_NOT_CONFIGURED') {
          setProviderNotice({
            title: 'Cloud Video Provider Setup Required',
            message: data.error,
            requirements: data.requirements,
          });
          onAddNotification(
            'Video Generation Provider Required',
            'Configure REPLICATE_API_TOKEN or COMFYUI_URL to run cloud diffusion video generation.',
            'system'
          );
        } else {
          setStatusError(data.error || 'Video generation failed.');
        }
        return;
      }

      const taskId = data.taskId;
      let attempts = 0;
      const timer = setInterval(async () => {
        attempts++;
        try {
          const titleParam = encodeURIComponent(activePrompt.slice(0, 60) || 'MotionVerse AI Video');
          const taskRes = await apiFetch(
            `/api/production/video/task/${encodeURIComponent(taskId)}?aspectRatio=${encodeURIComponent(
              aspectRatio
            )}&duration=${duration}&mode=${encodeURIComponent(mode)}&title=${titleParam}`
          );
          const taskJson = await taskRes.json();

          if (!taskRes.ok) {
            clearInterval(timer);
            setIsGenerating(false);
            setPollStatus('');
            setStatusError(taskJson.error || 'Failed to poll generation task.');
            return;
          }

          if (taskJson.status === 'succeed') {
            clearInterval(timer);
            setIsGenerating(false);
            setPollStatus('');
            setStatusSuccess('Video rendered and saved to your vault.');
            onAddNotification('Video Render Complete', `"${activePrompt.slice(0, 48)}" is ready in your gallery.`, 'render');
            await onRefreshVault();
          } else if (taskJson.status === 'failed') {
            clearInterval(timer);
            setIsGenerating(false);
            setPollStatus('');
            setStatusError(taskJson.errorMessage || 'Generation failed on worker.');
          } else {
            setPollStatus(`Rendering frames on GPU (${taskJson.progress || 40}%)...`);
          }
        } catch {
          // continue polling
        }
        if (attempts >= 90) {
          clearInterval(timer);
          setIsGenerating(false);
          setPollStatus('');
          setStatusError('Generation timed out while waiting for GPU worker.');
        }
      }, 3000);
    } catch (err: any) {
      setIsGenerating(false);
      setPollStatus('');
      setStatusError(err?.message || 'Unexpected error during video generation.');
    }
  };

  const handleDeleteMedia = async (item: VaultMediaItem) => {
    setDeletingId(item.id);
    try {
      const res = await apiFetch(`/api/media/${encodeURIComponent(item.id)}`, { method: 'DELETE' });
      if (res.ok) {
        await onRefreshVault();
        setStatusSuccess(`Deleted "${item.title}" from vault.`);
      }
    } finally {
      setDeletingId(null);
    }
  };

  const handleSaveToProject = async (item: VaultMediaItem) => {
    if (!user) {
      await signInWithGoogle();
      return;
    }
    await saveStudioProject({
      type: item.sourceEngine === 'story-episode-composer' ? 'story' : 'dance',
      title: item.title,
      status: 'active',
      configSummary: `${item.aspectRatio} · ${item.durationSec.toFixed(1)}s · ${item.sourceEngine}`,
    });
    setStatusSuccess(`Saved "${item.title}" to My Projects.`);
  };

  const filteredMedia = media.filter((item) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      item.title.toLowerCase().includes(q) ||
      item.sourceEngine.toLowerCase().includes(q) ||
      item.aspectRatio.toLowerCase().includes(q)
    );
  });

  const providerConfigured = Boolean(
    capabilities?.providers?.sceneMedia?.replicateVideoConfigured ||
      capabilities?.providers?.sceneMedia?.comfyUiConfigured
  );

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Studio Hero Header */}
      <section className="rounded-2xl bg-[#0d1018] border border-white/[0.08] p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5 max-w-3xl">
          <div className="text-[11px] font-mono text-cyan-300 uppercase tracking-wider">
            MotionVerse AI · Cinema Studio
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Turn Your Ideas Into Motion
          </h2>
          <p className="text-xs sm:text-sm text-slate-400">
            Generate cinematic video from text, reference images, motion clips, or audio in one unified creative workspace.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0 text-xs font-mono">
          <span className="px-3 py-2 rounded-xl bg-emerald-950/30 border border-emerald-500/30 text-emerald-300">
            100% FREE · Unlimited Access
          </span>
          <span
            className={`px-3 py-2 rounded-xl border ${
              providerConfigured
                ? 'bg-emerald-950/30 border-emerald-500/30 text-emerald-300'
                : 'bg-amber-950/30 border-amber-500/30 text-amber-300'
            }`}
          >
            {providerConfigured ? 'Diffusion GPU Ready' : 'Diffusion Token Needed'}
          </span>
        </div>
      </section>

      {/* Alerts */}
      {providerNotice && (
        <div className="p-4 sm:p-5 rounded-2xl bg-amber-950/25 border border-amber-500/40 space-y-2.5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <Cpu className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="text-sm font-bold text-white">{providerNotice.title}</div>
                <p className="text-xs text-slate-300 leading-relaxed">{providerNotice.message}</p>
                {providerNotice.requirements && (
                  <ul className="text-[11px] text-amber-200/90 list-disc list-inside font-mono space-y-0.5 pt-1">
                    {providerNotice.requirements.map((r, i) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setProviderNotice(null)}
              className="text-xs text-slate-400 hover:text-white underline shrink-0"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {statusError && (
        <div className="p-4 rounded-xl bg-red-950/40 border border-red-500/40 text-xs text-red-200 flex items-center justify-between gap-3">
          <span className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
            <span>{statusError}</span>
          </span>
          <button type="button" onClick={() => setStatusError(null)} className="underline">
            Dismiss
          </button>
        </div>
      )}

      {statusSuccess && (
        <div className="p-4 rounded-xl bg-emerald-950/35 border border-emerald-500/35 text-xs text-emerald-200 flex items-center justify-between gap-3">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{statusSuccess}</span>
          </span>
          <button type="button" onClick={() => setStatusSuccess(null)} className="underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Unified Creation Panel */}
      <section className="rounded-2xl bg-[#0d1018] border border-white/[0.08] p-5 space-y-5">
        {/* Generation Mode Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/[0.08]">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#07090f] border border-white/[0.08]">
            {[
              { id: 'text-to-video', label: 'Text-to-Video' },
              { id: 'image-to-video', label: 'Image-to-Video' },
              { id: 'reference-to-video', label: 'Reference-to-Video' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMode(tab.id as any)}
                className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap min-h-[36px] ${
                  mode === tab.id
                    ? 'bg-gradient-to-r from-violet-600 to-indigo-600 text-white font-bold'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsBrushOpen(true)}
              className={`px-3.5 py-2 text-xs font-semibold rounded-xl flex items-center gap-1.5 min-h-[38px] whitespace-nowrap border transition-colors ${
                motionBrushConfig?.motionSummaryPrompt
                  ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
                  : 'bg-[#07090f] hover:bg-white/[0.06] border-white/10 text-slate-200'
              }`}
            >
              <Paintbrush className="w-3.5 h-3.5 text-emerald-400" />
              <span>Motion Brush</span>
            </button>
            <button
              type="button"
              onClick={handleEnhancePrompt}
              disabled={isEnhancing || !prompt.trim()}
              className="px-3.5 py-2 text-xs font-semibold text-cyan-200 bg-cyan-950/40 hover:bg-cyan-900/50 border border-cyan-500/35 rounded-xl flex items-center gap-1.5 min-h-[38px] disabled:opacity-50 whitespace-nowrap"
            >
              <Wand2 className="w-3.5 h-3.5" />
              <span>{isEnhancing ? 'Enhancing...' : 'AI Prompt Enhancer'}</span>
            </button>
          </div>
        </div>

        {/* Prompt & Unified Asset Upload Strip */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 space-y-3">
            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                Director Prompt &amp; Camera Action
              </label>
              <textarea
                rows={4}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Describe subject, movement, lighting, camera angle, lens, and realistic motion..."
                className="w-full px-4 py-3 text-sm bg-[#07090f] border border-white/10 rounded-xl text-white leading-relaxed focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="text-[11px] font-mono text-slate-400 block mb-1">
                Negative Prompt (optional exclusions)
              </label>
              <input
                type="text"
                value={negativePrompt}
                onChange={(e) => setNegativePrompt(e.target.value)}
                placeholder="blurry, distorted, static..."
                className="w-full px-3.5 py-2 text-xs bg-[#07090f] border border-white/10 rounded-xl text-slate-300 focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          {/* Multi-Asset Upload Area */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-300">Reference Media</span>
              <button
                type="button"
                onClick={() => assetInputRef.current?.click()}
                className="text-xs font-semibold text-indigo-300 hover:text-indigo-200 flex items-center gap-1"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Add Image / Video / Audio</span>
              </button>
              <input
                ref={assetInputRef}
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp,video/mp4,video/quicktime,video/webm,audio/mpeg,audio/wav"
                onChange={(e) => handleAssetUpload(e.target.files)}
                className="hidden"
              />
            </div>

            {uploadedAssets.length === 0 ? (
              <button
                type="button"
                onClick={() => assetInputRef.current?.click()}
                className="w-full h-[140px] rounded-xl border border-dashed border-white/15 hover:border-indigo-400/50 bg-[#07090f] flex flex-col items-center justify-center gap-2 text-slate-400 hover:text-slate-200 transition-colors p-4"
              >
                <Upload className="w-5 h-5 text-indigo-400" />
                <span className="text-xs font-medium">Upload Reference Image, Video or Audio</span>
                <span className="text-[11px] text-slate-500">JPG, PNG, WEBP, MP4, MOV, WAV</span>
              </button>
            ) : (
              <div className="space-y-2 max-h-[168px] overflow-y-auto pr-1">
                {uploadedAssets.map((asset) => (
                  <div
                    key={asset.id}
                    className="p-2 rounded-xl bg-[#07090f] border border-white/10 flex items-center gap-2.5"
                  >
                    <div className="w-11 h-11 rounded-lg bg-black overflow-hidden flex items-center justify-center shrink-0">
                      {asset.kind === 'image' ? (
                        <img src={asset.dataUrl} alt={asset.name} className="w-full h-full object-cover" />
                      ) : asset.kind === 'video' ? (
                        <Film className="w-4 h-4 text-cyan-400" />
                      ) : (
                        <Music className="w-4 h-4 text-violet-400" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-medium text-white truncate">{asset.name}</div>
                      <div className="text-[10px] font-mono text-slate-400 uppercase">
                        {asset.kind} · {(asset.sizeBytes / (1024 * 1024)).toFixed(2)} MB
                      </div>
                    </div>
                    <label className="px-2 py-1 text-[10px] font-semibold text-indigo-300 bg-white/5 hover:bg-white/10 rounded-lg cursor-pointer shrink-0">
                      Replace
                      <input
                        type="file"
                        accept="image/*,video/*,audio/*"
                        onChange={(e) => handleReplaceAsset(asset.id, e.target.files?.[0])}
                        className="hidden"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => handleRemoveAsset(asset.id)}
                      className="w-7 h-7 rounded-lg text-slate-400 hover:text-red-300 hover:bg-white/5 flex items-center justify-center shrink-0"
                      aria-label={`Remove ${asset.name}`}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Video Generation Parameter Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 pt-2 border-t border-white/[0.08]">
          <div>
            <label className="text-[11px] font-semibold text-slate-300 block mb-1">AI Model</label>
            <select
              value={selectedModel}
              onChange={(e) => onSelectModel(e.target.value)}
              className="w-full px-2.5 py-2 text-xs font-mono bg-[#07090f] border border-white/10 rounded-xl text-white min-h-[40px]"
            >
              <option value="veo-3">Veo 3 Cinema</option>
              <option value="wan-2.1-t2v-480p">Wan 2.1 Cinema</option>
              <option value="wan-2.2-animate">Wan 2.2 Motion</option>
              <option value="mimicmotion-comfyui">MimicMotion GPU</option>
            </select>
          </div>

          <div>
            <label className="text-[11px] font-semibold text-slate-300 block mb-1">Duration</label>
            <select
              value={duration}
              onChange={(e) => setDuration(Number(e.target.value))}
              className="w-full px-2.5 py-2 text-xs font-mono bg-[#07090f] border border-white/10 rounded-xl text-white min-h-[40px]"
            >
              <option value={5}>5 sec</option>
              <option value={10}>10 sec</option>
              <option value={15}>15 sec</option>
              <option value={30}>30 sec</option>
            </select>
          </div>

          <div>
            <label className="text-[11px] font-semibold text-slate-300 block mb-1">Aspect Ratio</label>
            <select
              value={aspectRatio}
              onChange={(e) => setAspectRatio(e.target.value as any)}
              className="w-full px-2.5 py-2 text-xs font-mono bg-[#07090f] border border-white/10 rounded-xl text-white min-h-[40px]"
            >
              <option value="16:9">16:9 Cinema</option>
              <option value="9:16">9:16 Vertical</option>
              <option value="1:1">1:1 Square</option>
            </select>
          </div>

          <div>
            <label className="text-[11px] font-semibold text-slate-300 block mb-1">Resolution</label>
            <select
              value={resolution}
              onChange={(e) => setResolution(e.target.value as any)}
              className="w-full px-2.5 py-2 text-xs font-mono bg-[#07090f] border border-white/10 rounded-xl text-white min-h-[40px]"
            >
              <option value="720p">720p HD</option>
              <option value="1080p">1080p Full HD</option>
            </select>
          </div>

          <div>
            <label className="text-[11px] font-semibold text-slate-300 block mb-1">Outputs</label>
            <select
              value={outputsCount}
              onChange={(e) => setOutputsCount(Number(e.target.value))}
              className="w-full px-2.5 py-2 text-xs font-mono bg-[#07090f] border border-white/10 rounded-xl text-white min-h-[40px]"
            >
              {[1, 2, 3, 4].map((n) => (
                <option key={n} value={n}>
                  {n} {n === 1 ? 'Clip' : 'Clips'}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[11px] font-semibold text-slate-300 block mb-1">Quality</label>
            <select
              value={qualityMode}
              onChange={(e) => setQualityMode(e.target.value as any)}
              className="w-full px-2.5 py-2 text-xs bg-[#07090f] border border-white/10 rounded-xl text-white min-h-[40px]"
            >
              <option value="Standard">Standard</option>
              <option value="Cinema High">Cinema High</option>
            </select>
          </div>
        </div>

        {/* Generate Action Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          <div className="text-xs text-slate-400">
            {pollStatus ? (
              <span className="font-mono text-cyan-300">{pollStatus}</span>
            ) : (
              <span>
                Mode: <strong className="text-slate-200">{mode}</strong> · {resolution} · {aspectRatio} · {duration}s
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => runVideoGeneration()}
            disabled={isGenerating}
            className="px-6 py-3 rounded-xl font-extrabold text-sm text-[#04070a] bg-gradient-to-r from-[#4ade80] to-[#22c55e] hover:brightness-110 transition-all flex items-center justify-center gap-2 min-h-[46px] disabled:opacity-60 whitespace-nowrap shrink-0 shadow-md shadow-emerald-500/20"
          >
            <Sparkles className="w-4 h-4 stroke-[2.2]" />
            <span>{isGenerating ? 'Generating Video...' : 'Generate Video - FREE'}</span>
          </button>
        </div>
      </section>

      {/* Generated Videos Gallery */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/[0.08]">
          <div>
            <h3 className="text-base font-bold text-white">Generated Videos ({filteredMedia.length})</h3>
            <p className="text-xs text-slate-400">Play, download, edit prompt, regenerate, save to projects, or publish.</p>
          </div>

          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#0d1018] border border-white/[0.08] self-start">
            <button
              type="button"
              onClick={() => setGalleryView('grid')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 min-h-[34px] ${
                galleryView === 'grid' ? 'bg-indigo-600 text-white font-bold' : 'text-slate-400 hover:text-white'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Grid</span>
            </button>
            <button
              type="button"
              onClick={() => setGalleryView('list')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 min-h-[34px] ${
                galleryView === 'list' ? 'bg-indigo-600 text-white font-bold' : 'text-slate-400 hover:text-white'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              <span>List</span>
            </button>
          </div>
        </div>

        {filteredMedia.length === 0 ? (
          <div className="rounded-2xl bg-[#0d1018] border border-white/[0.08] p-10 text-center space-y-2">
            <Film className="w-8 h-8 text-indigo-400 mx-auto" />
            <div className="text-sm font-bold text-white">No Generated Videos Yet</div>
            <p className="text-xs text-slate-400 max-w-md mx-auto">
              Generate a clip above, render a dance motion copy in Motion Control, or assemble an episode in Story Studio.
            </p>
          </div>
        ) : galleryView === 'grid' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredMedia.map((item) => {
              const isFav = favoriteIds.includes(item.id);
              return (
                <div
                  key={item.id}
                  className="rounded-2xl bg-[#0d1018] border border-white/[0.08] overflow-hidden flex flex-col hover:border-indigo-400/40 transition-colors"
                >
                  <div className="relative aspect-video bg-black group">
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
                      className="absolute inset-0 bg-black/35 opacity-85 group-hover:opacity-100 flex items-center justify-center transition-opacity"
                      aria-label={`Play ${item.title}`}
                    >
                      <span className="w-11 h-11 rounded-full bg-white/15 backdrop-blur-md border border-white/25 flex items-center justify-center text-white">
                        <Play className="w-4 h-4 ml-0.5" />
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleFavorite(item.id)}
                      className={`absolute top-2.5 right-2.5 w-8 h-8 rounded-lg border flex items-center justify-center ${
                        isFav
                          ? 'bg-rose-600/85 border-rose-400 text-white'
                          : 'bg-black/70 border-white/15 text-slate-300 hover:text-white'
                      }`}
                      aria-label="Toggle favorite"
                    >
                      <Heart className={`w-3.5 h-3.5 ${isFav ? 'fill-current' : ''}`} />
                    </button>
                  </div>

                  <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                    <div>
                      <h4 className="text-sm font-bold text-white truncate">{item.title}</h4>
                      <div className="text-[11px] font-mono text-slate-400 mt-1 tabular-nums">
                        {item.aspectRatio} · {item.durationSec.toFixed(1)}s · {item.sourceEngine}
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-1.5 pt-2 border-t border-white/[0.08]">
                      <a
                        href={`${item.localUrl}?download=1`}
                        onClick={() => {
                          if (user) {
                            logDownloadRecord({
                              title: item.title,
                              module: item.sourceEngine === 'story-episode-composer' ? 'story' : 'dance',
                              format: item.mimeType.includes('webm') ? 'WEBM' : 'MP4',
                              aspectRatio: (item.aspectRatio as any) || '16:9',
                              quality: resolution,
                              mediaId: item.id,
                            });
                          }
                        }}
                        className="px-2 py-1.5 text-[11px] font-medium text-slate-200 bg-white/[0.05] hover:bg-white/[0.1] rounded-lg flex items-center justify-center gap-1"
                      >
                        <Download className="w-3 h-3" />
                        <span>Download</span>
                      </a>

                      <button
                        type="button"
                        onClick={() => {
                          setPrompt(item.title);
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="px-2 py-1.5 text-[11px] font-medium text-slate-200 bg-white/[0.05] hover:bg-white/[0.1] rounded-lg flex items-center justify-center gap-1"
                      >
                        <Edit3 className="w-3 h-3" />
                        <span>Edit</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => runVideoGeneration(item.title)}
                        className="px-2 py-1.5 text-[11px] font-medium text-cyan-200 bg-cyan-950/40 hover:bg-cyan-900/50 rounded-lg flex items-center justify-center gap-1"
                      >
                        <RefreshCw className="w-3 h-3" />
                        <span>Regenerate</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleSaveToProject(item)}
                        className="px-2 py-1.5 text-[11px] font-medium text-slate-200 bg-white/[0.05] hover:bg-white/[0.1] rounded-lg flex items-center justify-center gap-1"
                      >
                        <BookmarkPlus className="w-3 h-3" />
                        <span>Save</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onOpenPublishModal(item)}
                        className="px-2 py-1.5 text-[11px] font-bold text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg flex items-center justify-center gap-1"
                      >
                        <Send className="w-3 h-3" />
                        <span>Publish</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDeleteMedia(item)}
                        disabled={deletingId === item.id}
                        className="px-2 py-1.5 text-[11px] font-medium text-red-300 bg-red-950/30 hover:bg-red-950/60 rounded-lg flex items-center justify-center gap-1"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>{deletingId === item.id ? '...' : 'Delete'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="rounded-2xl bg-[#0d1018] border border-white/[0.08] divide-y divide-white/[0.08]">
            {filteredMedia.map((item) => (
              <div key={item.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => setPreviewItem(item)}
                    className="w-20 h-12 rounded-lg bg-black border border-white/10 overflow-hidden shrink-0 flex items-center justify-center relative"
                  >
                    <video src={item.localUrl} muted preload="metadata" className="w-full h-full object-cover" />
                    <Play className="w-4 h-4 text-white absolute" />
                  </button>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-white truncate">{item.title}</div>
                    <div className="text-[11px] font-mono text-slate-400 tabular-nums">
                      {item.aspectRatio} · {item.durationSec.toFixed(1)}s · {(item.sizeBytes / (1024 * 1024)).toFixed(2)} MB · {item.sourceEngine}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setPreviewItem(item)}
                    className="px-3 py-1.5 text-xs bg-white/[0.06] hover:bg-white/[0.12] rounded-lg text-white"
                  >
                    Play
                  </button>
                  <a
                    href={`${item.localUrl}?download=1`}
                    className="px-3 py-1.5 text-xs bg-white/[0.06] hover:bg-white/[0.12] rounded-lg text-slate-200"
                  >
                    Download
                  </a>
                  <button
                    type="button"
                    onClick={() => handleSaveToProject(item)}
                    className="px-3 py-1.5 text-xs bg-white/[0.06] hover:bg-white/[0.12] rounded-lg text-slate-200"
                  >
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenPublishModal(item)}
                    className="px-3 py-1.5 text-xs font-bold bg-indigo-600 hover:bg-indigo-500 rounded-lg text-white"
                  >
                    Publish
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteMedia(item)}
                    className="px-2.5 py-1.5 text-xs bg-red-950/40 hover:bg-red-950/70 rounded-lg text-red-300"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Video Lightbox Preview */}
      {previewItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md">
          <div className="w-full max-w-3xl rounded-2xl bg-[#0d1018] border border-white/15 overflow-hidden">
            <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
              <div className="min-w-0">
                <div className="text-sm font-bold text-white truncate">{previewItem.title}</div>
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
            <div className="bg-black flex items-center justify-center max-h-[70vh]">
              <video src={previewItem.localUrl} controls autoPlay playsInline className="max-h-[70vh] w-full object-contain" />
            </div>
          </div>
        </div>
      )}

      {/* Motion Brush Modal */}
      <MotionBrushModal
        isOpen={isBrushOpen}
        onClose={() => setIsBrushOpen(false)}
        imageSrc={uploadedAssets.find((a) => a.kind === 'image')?.dataUrl || null}
        fileName={uploadedAssets.find((a) => a.kind === 'image')?.name || 'waterfall_cinema_demo.jpg'}
        initialConfig={motionBrushConfig}
        onConfirm={(cfg) => {
          setMotionBrushConfig(cfg);
          if (cfg.motionSummaryPrompt) {
            setPrompt((prev) =>
              prev.includes(cfg.motionSummaryPrompt)
                ? prev
                : `${prev.trim()} Motion paths: ${cfg.motionSummaryPrompt}.`
            );
            setStatusSuccess('Motion Brush directional tracks & static areas applied to prompt.');
          }
        }}
      />
    </div>
  );
};
