import React, { useState, useRef, useEffect } from 'react';
import {
  Activity,
  Upload,
  Download,
  Cpu,
  AlertCircle,
  BookmarkPlus,
  Film,
  Image as ImageIcon,
  X,
  History,
  Flame,
  SlidersHorizontal,
  ScanLine,
  Sparkles,
  Paintbrush,
} from 'lucide-react';
import { MotionBrushModal } from './MotionBrushModal';
import {
  GenerationHistoryEntry,
  GenerationSettings,
  MotionAnalysisData,
  MotionEngineStatusPayload,
  MotionLibraryPreset,
  PresetDance,
  SidebarTab,
  SkeletonPose,
  SocialPlatform,
} from '../types';
import { ResultWorkspace } from './ResultWorkspace';
import { SynthesizerResult } from '../utils/motionSynthesizer';
import {
  MOTION_LIBRARY_PRESETS,
  PRESET_DANCES,
  STUDIO_CHARACTERS,
} from '../data/choreographyCatalog';
import {
  generateChoreographyPose,
  renderPoseOnCanvas,
  trackVideoElementPose,
} from '../utils/poseTracker';

interface MotionControlViewProps {
  isDanceCloneMode?: boolean;
  characterImageSrc: string | null;
  onImageSelected: (src: string, file?: File) => void;
  referenceVideoSrc: string | null;
  referenceVideoDuration: number;
  onVideoSelected: (src: string, file?: File, meta?: { duration: number; styleId?: string; bpm?: number }) => void;
  selectedPreset: PresetDance | null;
  onSelectPreset: (preset: PresetDance) => void;
  settings: GenerationSettings;
  onChangeSettings: (patch: Partial<GenerationSettings>) => void;
  engineStatus: MotionEngineStatusPayload | null;
  generationHistory: GenerationHistoryEntry[];
  isGenerating: boolean;
  onGenerate: () => void;
  generationResult: SynthesizerResult | null;
  onResetResult: () => void;
  analysisData: MotionAnalysisData | null;
  errorMessage: string | null;
  onDismissError: () => void;
  engineNotice: { title: string; message: string; requirements?: string[] } | null;
  onDismissEngineNotice: () => void;
  onSaveProject: () => void;
  projectSavedNotice: string | null;
  onDismissSavedNotice: () => void;
  onPublishToSocial: (platforms?: SocialPlatform[]) => void;
  onOpenArchSpecs: () => void;
  onNavigateTab: (tab: SidebarTab) => void;
  onSelectVideoGenMode: (mode: 'text-to-video' | 'image-to-video') => void;
}

export const MotionControlView: React.FC<MotionControlViewProps> = ({
  isDanceCloneMode = false,
  characterImageSrc,
  onImageSelected,
  referenceVideoSrc,
  referenceVideoDuration,
  onVideoSelected,
  selectedPreset,
  onSelectPreset,
  settings,
  onChangeSettings,
  engineStatus,
  generationHistory,
  isGenerating,
  onGenerate,
  generationResult,
  onResetResult,
  analysisData,
  errorMessage,
  onDismissError,
  engineNotice,
  onDismissEngineNotice,
  onSaveProject,
  projectSavedNotice,
  onDismissSavedNotice,
  onPublishToSocial,
  onOpenArchSpecs,
  onSelectVideoGenMode,
}) => {
  const [libraryTab, setLibraryTab] = useState<'Presets' | 'My Motions'>('Presets');
  const [selectedLibraryPreset, setSelectedLibraryPreset] = useState<MotionLibraryPreset>(
    MOTION_LIBRARY_PRESETS[0]
  );
  const [qualityTier, setQualityTier] = useState<'Standard' | 'High'>('Standard');
  const [outputCount, setOutputCount] = useState<number>(1);
  const [showAdvancedSettings, setShowAdvancedSettings] = useState<boolean>(false);
  const [isMotionBrushOpen, setIsMotionBrushOpen] = useState<boolean>(false);
  const [imageSizeWarning, setImageSizeWarning] = useState<string | null>(null);

  const [trackedPoses, setTrackedPoses] = useState<SkeletonPose[]>([]);
  const [poseEngineLabel, setPoseEngineLabel] = useState<string>('');
  const [isTrackingPose, setIsTrackingPose] = useState(false);

  const videoInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const motionVideoElRef = useRef<HTMLVideoElement>(null);
  const poseCanvasRef = useRef<HTMLCanvasElement>(null);

  const handleVideoFile = (file?: File) => {
    if (!file) return;
    const objUrl = URL.createObjectURL(file);
    const tempVid = document.createElement('video');
    tempVid.preload = 'metadata';
    tempVid.onloadedmetadata = () => {
      const dur = Math.min(30, Math.max(3, Math.round(tempVid.duration || 15)));
      onVideoSelected(objUrl, file, { duration: dur });
    };
    tempVid.onerror = () => {
      onVideoSelected(objUrl, file, { duration: 15 });
    };
    tempVid.src = objUrl;
  };

  const handleImageFile = (file?: File) => {
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setImageSizeWarning('Character image must be JPG, PNG, or WEBP under 10MB.');
      return;
    }
    setImageSizeWarning(null);
    const reader = new FileReader();
    reader.onload = () => {
      onImageSelected(String(reader.result), file);
    };
    reader.readAsDataURL(file);
  };

  const handleSelectMotionLibraryPreset = (presetItem: MotionLibraryPreset) => {
    setSelectedLibraryPreset(presetItem);
    const matched = PRESET_DANCES.find((p) => p.id === presetItem.presetRefId) || PRESET_DANCES[0];
    onSelectPreset({
      ...matched,
      title: presetItem.title,
      duration: presetItem.durationSec,
      bpm: presetItem.bpm,
      description: presetItem.description,
    });
  };

  const handleRunMediaPipePoseScan = async () => {
    if (!motionVideoElRef.current) return;
    setIsTrackingPose(true);
    try {
      const tracked = await trackVideoElementPose(
        motionVideoElRef.current,
        selectedPreset?.id || 'cyber-kpop',
        selectedPreset?.bpm || 120
      );
      setTrackedPoses(tracked.poses);
      setPoseEngineLabel(
        tracked.engine === 'mediapipe-tasks-vision'
          ? `MediaPipe Pose · ${tracked.framesTracked} frames tracked`
          : `Kinematic Pose Mesh · ${tracked.framesTracked} frames`
      );
    } finally {
      setIsTrackingPose(false);
    }
  };

  // Render live skeletal preview on canvas for selected motion video or preset
  useEffect(() => {
    const canvas = poseCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const start = performance.now();

    const drawFrame = (now: number) => {
      const t = (now - start) / 1000;
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      let pose: SkeletonPose;
      if (trackedPoses.length > 0 && motionVideoElRef.current) {
        const curTime = motionVideoElRef.current.currentTime || (t % Math.max(3, referenceVideoDuration));
        const idx = Math.min(
          trackedPoses.length - 1,
          Math.max(0, Math.floor((curTime / Math.max(1, referenceVideoDuration)) * trackedPoses.length))
        );
        pose = trackedPoses[idx];
      } else {
        pose = generateChoreographyPose(
          t % Math.max(5, selectedLibraryPreset.durationSec),
          selectedPreset?.id || 'cyber-kpop',
          selectedLibraryPreset.bpm,
          selectedLibraryPreset.durationSec
        );
      }

      renderPoseOnCanvas(ctx, pose, w, h, {
        showJoints: true,
        showGlow: true,
        showHands: settings.enableHandTracking,
        showCameraBadge: true,
        opacity: 0.92,
      });

      rafId = requestAnimationFrame(drawFrame);
    };

    rafId = requestAnimationFrame(drawFrame);
    return () => cancelAnimationFrame(rafId);
  }, [trackedPoses, selectedLibraryPreset, selectedPreset, referenceVideoDuration, settings.enableHandTracking]);

  return (
    <div className="space-y-5 animate-fadeIn">
      {/* Alerts */}
      {projectSavedNotice && (
        <div className="p-3.5 rounded-xl bg-emerald-950/40 border border-emerald-500/35 text-xs text-emerald-200 flex items-center justify-between">
          <span>{projectSavedNotice}</span>
          <button type="button" onClick={onDismissSavedNotice} className="underline">
            Dismiss
          </button>
        </div>
      )}

      {engineNotice && (
        <div className="p-4 sm:p-5 rounded-2xl bg-amber-950/30 border border-amber-500/40 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <Cpu className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h4 className="text-sm font-bold text-white">{engineNotice.title}</h4>
                <p className="text-xs text-slate-300 leading-relaxed">{engineNotice.message}</p>
                {engineNotice.requirements && engineNotice.requirements.length > 0 && (
                  <ul className="text-[11px] text-amber-200/90 list-disc list-inside pt-1 space-y-0.5 font-mono">
                    {engineNotice.requirements.map((req, idx) => (
                      <li key={idx}>{req}</li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={onDismissEngineNotice}
              className="text-xs text-slate-400 hover:text-white underline shrink-0"
            >
              Dismiss
            </button>
          </div>
          <div className="pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-slate-400">
              MediaPipe Pose tracking runs live in-browser. Connect REPLICATE_API_TOKEN, FAL_KEY, or COMFYUI_URL for neural video synthesis.
            </span>
            <a
              href={`/api/motion/comfyui-workflow?aspectRatio=${encodeURIComponent(settings.aspectRatio)}`}
              className="px-3.5 py-2 text-xs font-bold text-emerald-300 bg-emerald-950/50 hover:bg-emerald-900/60 border border-emerald-500/35 rounded-xl flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download ComfyUI Workflow</span>
            </a>
          </div>
        </div>
      )}

      {errorMessage && (
        <div className="p-3.5 rounded-xl bg-red-950/40 border border-red-500/40 text-red-200 text-xs flex items-center justify-between gap-3">
          <span className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
            <span>{errorMessage}</span>
          </span>
          <button type="button" onClick={onDismissError} className="underline">
            Dismiss
          </button>
        </div>
      )}

      {imageSizeWarning && (
        <div className="p-3.5 rounded-xl bg-red-950/40 border border-red-500/40 text-red-200 text-xs flex items-center justify-between gap-3">
          <span className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
            <span>{imageSizeWarning}</span>
          </span>
          <button type="button" onClick={() => setImageSizeWarning(null)} className="underline">
            Dismiss
          </button>
        </div>
      )}

      {/* KLING MOTION CONTROL TWO-PANEL WORKSPACE */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* LEFT PANEL: Tabs + Add Character Image + Add Motion Video + Orientation Matching + Bottom Controls */}
        <div className="xl:col-span-5 rounded-2xl bg-[#0b0d12] border border-white/[0.08] p-4 sm:p-5 space-y-4">
          {/* Top Mode Tabs: Text to Video | Image to Video | Motion Control (selected) */}
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/[0.08]">
            <div className="flex items-center gap-1 p-1 rounded-xl bg-[#050608] border border-white/[0.08] overflow-x-auto no-scrollbar">
              <button
                type="button"
                onClick={() => onSelectVideoGenMode('text-to-video')}
                className="px-3 py-1.5 rounded-lg text-xs font-medium text-slate-400 hover:text-white whitespace-nowrap"
              >
                Text to Video
              </button>
              <button
                type="button"
                onClick={() => onSelectVideoGenMode('image-to-video')}
                className="px-3 py-1.5 rounded-lg text-xs font-medium text-slate-400 hover:text-white whitespace-nowrap"
              >
                Image to Video
              </button>
              <button
                type="button"
                className="px-3 py-1.5 rounded-lg text-xs font-bold bg-white/[0.12] text-white whitespace-nowrap"
              >
                {isDanceCloneMode ? 'Dance Clone' : 'Motion Control'}
              </button>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setShowAdvancedSettings((v) => !v)}
                className="w-8 h-8 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] flex items-center justify-center text-slate-300"
                title="Advanced Motion & Engine Settings"
                aria-label="Toggle advanced settings"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={onSaveProject}
                className="w-8 h-8 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] flex items-center justify-center text-slate-300"
                title="Save Motion Project"
                aria-label="Save project"
              >
                <BookmarkPlus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {isDanceCloneMode && (
            <div className="p-3 rounded-xl bg-gradient-to-r from-violet-950/35 via-indigo-950/25 to-emerald-950/25 border border-violet-500/30 space-y-2">
              <div className="flex items-center justify-between text-[11px] font-mono">
                <span className="text-violet-300 font-bold uppercase">Dance Clone · Up to 30s Sync</span>
                <span className="text-emerald-300">Original vs Clone Ready</span>
              </div>
              <div className="flex flex-wrap gap-x-3 gap-y-1.5 text-[11px] text-slate-200">
                <label className="flex items-center gap-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.bodyMotion}
                    onChange={(e) => onChangeSettings({ bodyMotion: e.target.checked })}
                    className="accent-emerald-400"
                  />
                  <span>Pose</span>
                </label>
                <label className="flex items-center gap-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.faceMotion}
                    onChange={(e) => onChangeSettings({ faceMotion: e.target.checked })}
                    className="accent-emerald-400"
                  />
                  <span>Face</span>
                </label>
                <label className="flex items-center gap-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.enableHandTracking}
                    onChange={(e) => onChangeSettings({ enableHandTracking: e.target.checked })}
                    className="accent-emerald-400"
                  />
                  <span>Hands</span>
                </label>
                <label className="flex items-center gap-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.cameraMotion}
                    onChange={(e) => onChangeSettings({ cameraMotion: e.target.checked })}
                    className="accent-emerald-400"
                  />
                  <span>Camera Zoom/Pan/Shake</span>
                </label>
                <label className="flex items-center gap-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.preserveOriginalClothing}
                    onChange={(e) => onChangeSettings({ preserveOriginalClothing: e.target.checked })}
                    className="accent-violet-400"
                  />
                  <span>{settings.preserveOriginalClothing ? 'Keep Outfit' : 'Replace Outfit'}</span>
                </label>
              </div>
            </div>
          )}

          {/* Field 1: Add Character Image */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-white flex items-center gap-1.5">
                <ImageIcon className="w-3.5 h-3.5 text-emerald-400" />
                <span>Add Character Image</span>
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsMotionBrushOpen(true)}
                  className={`px-2 py-1 rounded-lg border text-[11px] font-semibold flex items-center gap-1 transition-colors ${
                    settings.motionBrush &&
                    (settings.motionBrush.areas.some((a) => a.strokes.length > 0 || a.arrow) ||
                      settings.motionBrush.staticStrokes.length > 0)
                      ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
                      : 'bg-white/[0.05] border-white/10 text-slate-200 hover:border-emerald-400/40'
                  }`}
                >
                  <Paintbrush className="w-3 h-3 text-emerald-400" />
                  <span>Motion Brush</span>
                </button>
                {characterImageSrc && (
                  <button
                    type="button"
                    onClick={() => onImageSelected('', undefined)}
                    className="text-[11px] text-slate-400 hover:text-white"
                  >
                    Clear
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => imageInputRef.current?.click()}
                  className="text-[11px] font-semibold text-emerald-400 hover:text-emerald-300"
                >
                  Upload JPG/PNG
                </button>
              </div>
            </div>

            <div className="relative h-[168px] rounded-xl bg-[#050608] border border-dashed border-white/15 hover:border-emerald-400/50 overflow-hidden flex items-center justify-center">
              {characterImageSrc ? (
                <>
                  <img
                    src={characterImageSrc}
                    alt="Character reference"
                    className="w-full h-full object-contain"
                  />
                  <button
                    type="button"
                    onClick={() => onImageSelected('', undefined)}
                    className="absolute top-2 right-2 w-7 h-7 rounded-lg bg-black/75 text-slate-200 hover:text-white flex items-center justify-center border border-white/10"
                    aria-label="Remove character image"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => imageInputRef.current?.click()}
                  className="w-full h-full flex flex-col items-center justify-center gap-2 text-slate-400 hover:text-white p-4"
                >
                  <Upload className="w-5 h-5 text-emerald-400" />
                  <span className="text-xs font-semibold">Add Character Image</span>
                  <span className="text-[11px] text-slate-500">Upload JPG / PNG / WEBP under 10MB</span>
                </button>
              )}
            </div>

            <input
              ref={imageInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => handleImageFile(e.target.files?.[0])}
              className="hidden"
            />

            {/* Quick Character Portrait Strip */}
            <div className="flex items-center gap-1.5 overflow-x-auto pt-0.5">
              {STUDIO_CHARACTERS.map((char) => (
                <button
                  key={char.id}
                  type="button"
                  onClick={() => onImageSelected(char.imagePath, undefined)}
                  className={`w-9 h-9 rounded-lg overflow-hidden border shrink-0 transition-all ${
                    characterImageSrc === char.imagePath
                      ? 'border-emerald-400 ring-1 ring-emerald-400/50'
                      : 'border-white/10 opacity-70 hover:opacity-100'
                  }`}
                  title={char.name}
                >
                  <img src={char.imagePath} alt={char.name} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          </div>

          {/* Field 2: Add Motion Video (with History and Motion Library quick links) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-white flex items-center gap-1.5">
                <Film className="w-3.5 h-3.5 text-indigo-400" />
                <span>Add Motion Video</span>
              </span>
              <div className="flex items-center gap-2.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setLibraryTab('My Motions')}
                  className="text-slate-300 hover:text-white flex items-center gap-1 font-medium"
                >
                  <History className="w-3 h-3 text-slate-400" />
                  <span>History</span>
                </button>
                <button
                  type="button"
                  onClick={() => setLibraryTab('Presets')}
                  className="text-emerald-400 hover:text-emerald-300 font-semibold"
                >
                  Motion Library
                </button>
              </div>
            </div>

            <div className="relative h-[168px] rounded-xl bg-[#050608] border border-dashed border-white/15 hover:border-indigo-400/50 overflow-hidden flex items-center justify-center">
              {referenceVideoSrc ? (
                <>
                  <video
                    ref={motionVideoElRef}
                    src={referenceVideoSrc}
                    controls
                    playsInline
                    loop
                    className="w-full h-full object-contain"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      onVideoSelected('', undefined);
                      setTrackedPoses([]);
                      setPoseEngineLabel('');
                    }}
                    className="absolute top-2 right-2 w-7 h-7 rounded-lg bg-black/75 text-slate-200 hover:text-white flex items-center justify-center border border-white/10"
                    aria-label="Remove motion video"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => videoInputRef.current?.click()}
                  className="w-full h-full flex flex-col items-center justify-center gap-2 text-slate-400 hover:text-white p-4 text-center"
                >
                  <Upload className="w-5 h-5 text-indigo-400" />
                  <span className="text-xs font-semibold">Add Motion Video</span>
                  <span className="text-[11px] text-slate-500">
                    Choose a video of a person doing an action to copy · Preset:{' '}
                    <strong className="text-slate-300">{selectedLibraryPreset.title}</strong> ({selectedLibraryPreset.durationSec}s)
                  </span>
                </button>
              )}
            </div>

            <input
              ref={videoInputRef}
              type="file"
              accept="video/mp4,video/quicktime,video/webm"
              onChange={(e) => handleVideoFile(e.target.files?.[0])}
              className="hidden"
            />

            {referenceVideoSrc && (
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="font-mono text-slate-400 tabular-nums">
                  Clip Duration: {Math.round(referenceVideoDuration)}s
                  {poseEngineLabel && <span className="text-emerald-400"> · {poseEngineLabel}</span>}
                </span>
                <button
                  type="button"
                  onClick={handleRunMediaPipePoseScan}
                  disabled={isTrackingPose}
                  className="px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-300 font-semibold flex items-center gap-1"
                >
                  <ScanLine className="w-3 h-3" />
                  <span>{isTrackingPose ? 'Tracking Pose...' : 'Track MediaPipe Pose'}</span>
                </button>
              </div>
            )}
          </div>

          {/* Setting: Character orientation matching */}
          <div className="p-3 rounded-xl bg-[#050608] border border-white/[0.08] flex items-center justify-between gap-3">
            <div>
              <div className="text-xs font-semibold text-white">Character orientation matching</div>
              <div className="text-[11px] text-slate-400">
                Align character facing &amp; camera angle
              </div>
            </div>
            <select
              value={settings.characterOrientation}
              onChange={(e) =>
                onChangeSettings({ characterOrientation: e.target.value as 'video' | 'image' })
              }
              aria-label="Character orientation matching"
              className="px-2.5 py-1.5 rounded-lg bg-[#0e1118] border border-white/10 text-xs font-semibold text-emerald-300 focus:outline-none focus:border-emerald-500 min-h-[34px]"
            >
              <option value="video">Matches Video</option>
              <option value="image">Matches Image</option>
            </select>
          </div>

          {/* Optional Prompt to describe how the motion should be performed */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="motion-prompt-input" className="text-xs font-semibold text-slate-200">
                Motion Direction Prompt (Optional)
              </label>
              {settings.motionBrush?.motionSummaryPrompt && (
                <span className="text-[10px] font-mono text-emerald-400 truncate max-w-[200px]">
                  Motion Brush linked
                </span>
              )}
            </div>
            <textarea
              id="motion-prompt-input"
              rows={2}
              value={settings.motionPrompt || ''}
              onChange={(e) => onChangeSettings({ motionPrompt: e.target.value })}
              placeholder="Describe how the motion should be performed (e.g., energetic arm gestures, crisp head turns, waterfall flows down while subject stands still)..."
              className="w-full px-3 py-2 text-xs bg-[#050608] border border-white/[0.08] rounded-xl text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500/60"
            />
          </div>

          {/* Collapsible Advanced Engine & Motion Controls */}
          {showAdvancedSettings && (
            <div className="p-3.5 rounded-xl bg-[#050608] border border-white/[0.08] space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">Synthesis Engine</label>
                  <select
                    value={settings.engineMode}
                    onChange={(e) => onChangeSettings({ engineMode: e.target.value as any })}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-[#0d1016] border border-white/10 text-xs text-white"
                  >
                    <option value="wan_replicate">Wan 2.2 Animate (Replicate)</option>
                    <option value="fal_wan">Wan 2.1 / Veo (Fal.ai)</option>
                    <option value="mimicmotion_comfyui">MimicMotion (ComfyUI GPU)</option>
                  </select>
                </div>
                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">Aspect Ratio</label>
                  <select
                    value={settings.aspectRatio}
                    onChange={(e) => onChangeSettings({ aspectRatio: e.target.value as any })}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-[#0d1016] border border-white/10 text-xs font-mono text-white"
                  >
                    <option value="9:16">9:16 Vertical</option>
                    <option value="16:9">16:9 Widescreen</option>
                    <option value="1:1">1:1 Square</option>
                  </select>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-300">
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.enableHandTracking}
                    onChange={(e) => onChangeSettings({ enableHandTracking: e.target.checked })}
                    className="accent-emerald-400"
                  />
                  <span>21-pt Hand Tracking</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.faceMotion}
                    onChange={(e) => onChangeSettings({ faceMotion: e.target.checked })}
                    className="accent-emerald-400"
                  />
                  <span>Facial Expressions</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.keepAudio}
                    onChange={(e) => onChangeSettings({ keepAudio: e.target.checked })}
                    className="accent-emerald-400"
                  />
                  <span>Keep Audio</span>
                </label>
                <button
                  type="button"
                  onClick={onOpenArchSpecs}
                  className="text-emerald-400 hover:underline ml-auto font-mono"
                >
                  Pipeline Specs
                </button>
              </div>
            </div>
          )}

          {/* Bottom Controls: Standard quality | 1 Output | Green Generate button */}
          <div className="pt-2 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2">
              <select
                value={qualityTier}
                onChange={(e) => {
                  const val = e.target.value as 'Standard' | 'High';
                  setQualityTier(val);
                  onChangeSettings({
                    quality: val === 'High' ? '1080p' : '720p',
                    motionAccuracy: val,
                  });
                }}
                aria-label="Output quality"
                className="px-2.5 py-2 rounded-lg bg-[#050608] border border-white/10 text-xs font-medium text-white min-h-[40px]"
              >
                <option value="Standard">Standard</option>
                <option value="High">High 1080p</option>
              </select>

              <select
                value={outputCount}
                onChange={(e) => setOutputCount(Number(e.target.value))}
                aria-label="Number of outputs"
                className="px-2.5 py-2 rounded-lg bg-[#050608] border border-white/10 text-xs font-medium text-white min-h-[40px]"
              >
                <option value={1}>1 Output</option>
                <option value={2}>2 Outputs</option>
              </select>
            </div>

            <button
              type="button"
              onClick={onGenerate}
              disabled={isGenerating || !characterImageSrc}
              className="flex-1 sm:flex-initial px-6 py-2.5 rounded-xl font-extrabold text-sm text-[#04070a] bg-gradient-to-r from-[#4ade80] to-[#22c55e] hover:brightness-110 transition-all flex items-center justify-center gap-2 min-h-[42px] disabled:opacity-50 whitespace-nowrap shadow-md shadow-emerald-500/20"
            >
              <Sparkles className="w-4 h-4 stroke-[2.2]" />
              <span>{isGenerating ? 'Generating...' : 'Generate - FREE'}</span>
            </button>
          </div>
        </div>

        {/* RIGHT PANEL: Motion Library (Presets / My Motions) + 12 Preset Grid + Live MediaPipe Preview */}
        <div className="xl:col-span-7 space-y-4">
          <div className="rounded-2xl bg-[#0b0d12] border border-white/[0.08] p-4 sm:p-5 space-y-4">
            {/* Motion Library Header + History + Presets / My Motions Tabs */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/[0.08]">
              <div>
                <h2 className="text-base font-bold text-white">Motion Library</h2>
                <p className="text-[11px] text-slate-400">
                  Select a preset choreography or switch to My Motions
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setLibraryTab('My Motions')}
                  className="px-2.5 py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-xs font-medium text-slate-300 flex items-center gap-1"
                >
                  <History className="w-3.5 h-3.5 text-slate-400" />
                  <span>History</span>
                </button>

                <div className="flex items-center gap-1 p-1 rounded-xl bg-[#050608] border border-white/[0.08]">
                  {(['Presets', 'My Motions'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setLibraryTab(t)}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                        libraryTab === t
                          ? 'bg-white/[0.12] text-white'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {libraryTab === 'Presets' ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                {MOTION_LIBRARY_PRESETS.map((item) => {
                  const selected = selectedLibraryPreset.id === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectMotionLibraryPreset(item)}
                      className={`group text-left rounded-xl overflow-hidden bg-[#050608] border transition-all ${
                        selected
                          ? 'border-emerald-400 ring-1 ring-emerald-400/50'
                          : 'border-white/[0.08] hover:border-white/25'
                      }`}
                    >
                      <div className="relative aspect-[4/3] bg-black overflow-hidden">
                        <img
                          src={item.thumbnailUrl}
                          alt={item.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/20" />

                        {item.hot && (
                          <span className="absolute top-2 left-2 px-1.5 py-0.5 rounded bg-orange-500 text-white text-[10px] font-bold flex items-center gap-0.5 shadow-sm">
                            <Flame className="w-2.5 h-2.5 fill-current" />
                            <span>Hot</span>
                          </span>
                        )}

                        <span className="absolute bottom-1.5 right-2 text-[10px] font-mono text-slate-200 bg-black/60 px-1.5 py-0.5 rounded tabular-nums">
                          {item.durationSec}s
                        </span>
                      </div>

                      <div className="p-2.5">
                        <div className="text-xs font-bold text-white truncate">{item.title}</div>
                        <div className="text-[10px] font-mono text-slate-400 mt-0.5">
                          {item.category} · {item.bpm} BPM
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-2.5">
                {referenceVideoSrc && (
                  <div className="p-3 rounded-xl bg-[#050608] border border-emerald-500/35 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-bold text-white">Active Uploaded Dance Clip</div>
                      <div className="text-[11px] font-mono text-emerald-400 tabular-nums">
                        Duration: {Math.round(referenceVideoDuration)}s · Ready for transfer
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleRunMediaPipePoseScan}
                      className="px-3 py-1.5 rounded-lg bg-emerald-500/20 text-emerald-300 text-xs font-semibold"
                    >
                      Scan Pose
                    </button>
                  </div>
                )}

                {generationHistory.length === 0 ? (
                  <div className="p-8 rounded-xl bg-[#050608] border border-white/[0.06] text-center space-y-2">
                    <Activity className="w-6 h-6 text-slate-500 mx-auto" />
                    <div className="text-xs font-semibold text-slate-300">No Saved Motions Yet</div>
                    <p className="text-[11px] text-slate-500">
                      Upload a reference video on the left or run a Motion Control generation to populate My Motions.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2 max-h-[340px] overflow-y-auto">
                    {generationHistory.map((h) => (
                      <div
                        key={h.id}
                        className="p-3 rounded-xl bg-[#050608] border border-white/[0.08] flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white truncate">{h.title}</div>
                          <div className="text-[10px] font-mono text-slate-400">
                            {h.aspectRatio} · {h.duration}s · {h.status}
                          </div>
                        </div>
                        <span className="text-[10px] font-mono text-slate-500 shrink-0">
                          {new Date(h.createdAt).toLocaleTimeString()}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Live MediaPipe Skeletal Pose Preview Card */}
          <div className="rounded-2xl bg-[#0b0d12] border border-white/[0.08] p-4 flex flex-col sm:flex-row items-center gap-4">
            <div className="w-full sm:w-[220px] h-[160px] rounded-xl bg-[#050608] border border-white/10 overflow-hidden shrink-0">
              <canvas ref={poseCanvasRef} width={220} height={160} className="w-full h-full" />
            </div>
            <div className="space-y-1.5 flex-1 min-w-0">
              <div className="text-[11px] font-mono uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                <ScanLine className="w-3.5 h-3.5" />
                <span>MediaPipe 33-Joint + Hand Pose Visualizer</span>
              </div>
              <div className="text-sm font-bold text-white truncate">
                {referenceVideoSrc ? 'Uploaded Reference Choreography' : selectedLibraryPreset.title}
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                {selectedLibraryPreset.description} Orientation set to{' '}
                <strong className="text-slate-200">
                  {settings.characterOrientation === 'video' ? 'Matches Video' : 'Matches Image'}
                </strong>
                .
              </p>
              <div className="text-[11px] font-mono text-slate-500">
                Engine: {engineStatus?.engines?.wan22?.configured ? 'Wan 2.2 Ready' : 'Wan 2.2 / Fal.ai / ComfyUI Ready on Token'}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Side-by-Side Original vs Clone Result Workspace */}
      {generationResult && (
        <ResultWorkspace
          result={generationResult}
          referenceVideoSrc={referenceVideoSrc}
          characterImgSrc={characterImageSrc || ''}
          selectedPreset={selectedPreset}
          analysisData={analysisData}
          onRegenerate={onResetResult}
          onPublishToSocial={onPublishToSocial}
        />
      )}

      {/* Interactive Motion Brush Popup Modal */}
      <MotionBrushModal
        isOpen={isMotionBrushOpen}
        onClose={() => setIsMotionBrushOpen(false)}
        imageSrc={characterImageSrc}
        fileName="character_scene.jpg"
        initialConfig={settings.motionBrush || null}
        onConfirm={(brushConfig) => {
          onChangeSettings({
            motionBrush: brushConfig,
            motionPrompt: brushConfig.motionSummaryPrompt
              ? settings.motionPrompt
                ? `${settings.motionPrompt}. ${brushConfig.motionSummaryPrompt}`
                : brushConfig.motionSummaryPrompt
              : settings.motionPrompt,
          });
        }}
      />
    </div>
  );
};
