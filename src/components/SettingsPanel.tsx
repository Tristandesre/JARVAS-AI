import React, { useState, useEffect } from 'react';
import {
  Sliders,
  Monitor,
  Clock,
  Camera,
  Smile,
  Hand,
  Cpu,
  Server,
  Download,
  CheckCircle2,
  AlertCircle,
  Ratio,
  Volume2,
  VolumeX,
  ShieldCheck,
  Sparkles,
  Shirt,
  Activity,
} from 'lucide-react';
import { EngineMode, GenerationSettings, MotionEngineStatusPayload } from '../types';

interface SettingsPanelProps {
  settings: GenerationSettings;
  onChange: (updated: Partial<GenerationSettings>) => void;
  referenceDuration: number;
  engineStatus?: MotionEngineStatusPayload | null;
}

export const SettingsPanel: React.FC<SettingsPanelProps> = ({
  settings,
  onChange,
  referenceDuration,
  engineStatus: externalStatus,
}) => {
  const [showGpuSetup, setShowGpuSetup] = useState(false);
  const [localStatus, setLocalStatus] = useState<MotionEngineStatusPayload | null>(null);

  useEffect(() => {
    if (externalStatus) return;
    fetch('/api/motion/status')
      .then((res) => res.json())
      .then((data) => setLocalStatus(data))
      .catch(() => setLocalStatus(null));
  }, [externalStatus]);

  const statusData = externalStatus || localStatus;
  const wanReady = Boolean(statusData?.engines?.wan22?.configured);
  const comfyOnline = Boolean(statusData?.engines?.mimicMotionSelfHosted?.online);

  const handleEngineSelect = (mode: EngineMode) => {
    onChange({ engineMode: mode });
  };

  const durationChoices = [5, 10, 15, Math.min(Math.round(referenceDuration || 15), 30)] as const;

  return (
    <div className="studio-panel rounded-2xl p-4 sm:p-5 space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-white/10 gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-violet-500/20 to-blue-500/20 border border-violet-500/35 flex items-center justify-center text-indigo-300 shrink-0">
            <Sliders className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm font-bold text-white tracking-wide uppercase">
                Motion Transfer Controls
              </h3>
              <span className="text-[11px] font-mono text-slate-400">
                Wan 2.2 Animate · MimicMotion + DWPose
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Tune dance motion strength, duration, resolution, facial identity, and clothing preservation
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 self-start sm:self-auto">
          {wanReady ? (
            <span className="flex items-center gap-1.5 text-xs text-emerald-400 font-mono">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Wan 2.2 Ready</span>
            </span>
          ) : comfyOnline ? (
            <span className="flex items-center gap-1.5 text-xs text-emerald-400 font-mono">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>ComfyUI GPU Online</span>
            </span>
          ) : (
            <span className="flex items-center gap-1.5 text-xs text-amber-300 font-mono">
              <AlertCircle className="w-3.5 h-3.5" />
              <span>GPU / Token Required</span>
            </span>
          )}

          <button
            type="button"
            onClick={() => setShowGpuSetup(!showGpuSetup)}
            className="text-xs text-indigo-400 hover:text-indigo-300 font-mono underline min-h-[34px] whitespace-nowrap"
          >
            {showGpuSetup ? 'Hide Backend Info' : 'Backend & ComfyUI Setup'}
          </button>
        </div>
      </div>

      {/* Engine Mode Selector */}
      <div className="space-y-1.5">
        <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
          <Cpu className="w-3.5 h-3.5 text-indigo-400" />
          <span>AI Motion Synthesis Engine</span>
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-1 rounded-xl bg-[#090b12] border border-white/10">
          <button
            type="button"
            onClick={() => handleEngineSelect('wan_replicate')}
            className={`py-2.5 px-3 text-xs font-medium rounded-lg transition-all flex items-center justify-between gap-2 min-h-[48px] ${
              settings.engineMode !== 'mimicmotion_comfyui'
                ? 'bg-gradient-to-r from-violet-600 to-indigo-600 text-white font-bold shadow-md'
                : 'text-slate-400 hover:text-white hover:bg-white/5'
            }`}
          >
            <span className="flex items-center gap-2 text-left">
              <Sparkles className="w-4 h-4 text-blue-200 shrink-0" />
              <span>
                <span className="block leading-tight">Wan 2.2 Animate</span>
                <span className="block text-[10px] opacity-80 font-normal">
                  wan-video/wan-2.2-animate-animation
                </span>
              </span>
            </span>
            <span className="text-[10px] font-mono shrink-0">
              {wanReady ? 'ONLINE' : 'TOKEN NEEDED'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleEngineSelect('mimicmotion_comfyui')}
            className={`py-2.5 px-3 text-xs font-medium rounded-lg transition-all flex items-center justify-between gap-2 min-h-[48px] ${
              settings.engineMode === 'mimicmotion_comfyui'
                ? 'bg-gradient-to-r from-indigo-600 to-blue-600 text-white font-bold shadow-md'
                : 'text-slate-400 hover:text-white hover:bg-white/5'
            }`}
          >
            <span className="flex items-center gap-2 text-left">
              <Server className="w-4 h-4 text-blue-200 shrink-0" />
              <span>
                <span className="block leading-tight">Self-Hosted MimicMotion</span>
                <span className="block text-[10px] opacity-80 font-normal">
                  Local NVIDIA GPU / ComfyUI + DWPose
                </span>
              </span>
            </span>
            <span className="text-[10px] font-mono shrink-0">
              {comfyOnline ? 'ONLINE' : 'GPU NODE'}
            </span>
          </button>
        </div>
      </div>

      {/* Primary Studio Parameters Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {/* 1. Motion Strength */}
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-semibold text-slate-300 flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-indigo-400" />
              <span>Motion Strength</span>
            </span>
            <span className="text-xs font-mono text-indigo-300 font-bold">
              {Math.round(settings.motionStrength * 100)}%
            </span>
          </label>
          <div className="p-2.5 rounded-xl bg-[#090b12] border border-white/10 min-h-[46px] flex items-center">
            <input
              type="range"
              min="0.4"
              max="1.0"
              step="0.05"
              value={settings.motionStrength}
              onChange={(e) => onChange({ motionStrength: parseFloat(e.target.value) })}
              className="w-full accent-indigo-500 cursor-pointer"
            />
          </div>
          <span className="text-[10px] text-slate-500 font-mono">
            Choreography transfer intensity
          </span>
        </div>

        {/* 2. Video Duration Selector */}
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-semibold text-slate-300 flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-violet-400" />
              <span>Video Duration</span>
            </span>
            <button
              type="button"
              onClick={() => onChange({ keepAudio: !settings.keepAudio })}
              className="text-[10px] font-mono text-indigo-300 hover:text-indigo-200 flex items-center gap-1"
            >
              {settings.keepAudio ? <Volume2 className="w-3 h-3" /> : <VolumeX className="w-3 h-3" />}
              <span>{settings.keepAudio ? 'Audio On' : 'Muted'}</span>
            </button>
          </label>
          <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[#090b12] border border-white/10 min-h-[46px]">
            {[
              { label: '5s', val: 5 },
              { label: '10s', val: 10 },
              { label: '15s', val: 15 },
              { label: 'Sync', val: durationChoices[3] },
            ].map((opt, idx) => {
              const active =
                idx === 3
                  ? Math.round(settings.duration) === opt.val && ![5, 10, 15].includes(opt.val)
                  : Math.round(settings.duration) === opt.val;
              return (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => onChange({ duration: opt.val })}
                  className={`text-xs font-mono rounded-lg transition-all min-h-[36px] ${
                    active ? 'bg-indigo-600 text-white font-bold' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
          <span className="text-[10px] text-slate-500 font-mono">
            Active output: {Math.min(Math.round(settings.duration), 30)}s (max 30s)
          </span>
        </div>

        {/* 3. Output Quality */}
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
            <Monitor className="w-3.5 h-3.5 text-blue-400" />
            <span>Output Quality</span>
          </label>
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#090b12] border border-white/10 min-h-[46px]">
            <button
              type="button"
              onClick={() => onChange({ quality: '720p' })}
              className={`py-1.5 text-xs font-medium rounded-lg transition-all min-h-[36px] ${
                settings.quality === '720p' ? 'bg-indigo-600 text-white font-bold' : 'text-slate-400 hover:text-white'
              }`}
            >
              720p HD
            </button>
            <button
              type="button"
              onClick={() => onChange({ quality: '1080p' })}
              className={`py-1.5 text-xs font-medium rounded-lg transition-all min-h-[36px] ${
                settings.quality === '1080p' ? 'bg-indigo-600 text-white font-bold' : 'text-slate-400 hover:text-white'
              }`}
            >
              1080p FHD
            </button>
          </div>
          <span className="text-[10px] text-slate-500 font-mono">
            {settings.aspectRatio === '9:16'
              ? settings.quality === '1080p'
                ? '1080x1920 Portrait'
                : '720x1280 Portrait'
              : settings.quality === '1080p'
              ? '1920x1080 Widescreen'
              : '1280x720 HD'}
          </span>
        </div>

        {/* 4. Aspect Ratio */}
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
            <Ratio className="w-3.5 h-3.5 text-violet-400" />
            <span>Aspect Ratio</span>
          </label>
          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#090b12] border border-white/10 min-h-[46px]">
            {(['9:16', '16:9', '1:1'] as const).map((ratio) => (
              <button
                key={ratio}
                type="button"
                onClick={() => onChange({ aspectRatio: ratio })}
                className={`py-1.5 text-xs font-mono rounded-lg transition-all min-h-[36px] ${
                  settings.aspectRatio === ratio ? 'bg-indigo-600 text-white font-bold' : 'text-slate-400 hover:text-white'
                }`}
              >
                {ratio}
              </button>
            ))}
          </div>
          <span className="text-[10px] text-slate-500 font-mono">
            {settings.aspectRatio === '9:16'
              ? 'TikTok / IG & FB Reels'
              : settings.aspectRatio === '1:1'
              ? 'Square Social Feed'
              : 'Landscape Cinema'}
          </span>
        </div>
      </div>

      {/* Dance Speed & Background Mode Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-semibold text-slate-300 flex items-center justify-between">
            <span>Dance Speed</span>
            <span className="text-xs font-mono text-indigo-300">{settings.danceSpeed}x</span>
          </label>
          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#090b12] border border-white/10 min-h-[44px]">
            {([0.75, 1, 1.25] as const).map((spd) => (
              <button
                key={spd}
                type="button"
                onClick={() => onChange({ danceSpeed: spd })}
                className={`py-1.5 text-xs font-mono rounded-lg transition-all min-h-[34px] ${
                  settings.danceSpeed === spd ? 'bg-indigo-600 text-white font-bold' : 'text-slate-400 hover:text-white'
                }`}
              >
                {spd}x
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-semibold text-slate-300">
            Background Preservation / Replacement
          </label>
          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#090b12] border border-white/10 min-h-[44px]">
            {[
              { id: 'preserve_subject', label: 'Keep Photo' },
              { id: 'cyber_stage', label: 'Dark Stage' },
              { id: 'reference_bg', label: 'Ref Video' },
            ].map((bg) => (
              <button
                key={bg.id}
                type="button"
                onClick={() => onChange({ backgroundMode: bg.id as any })}
                className={`py-1.5 px-2 text-xs font-medium rounded-lg transition-all min-h-[34px] whitespace-nowrap truncate ${
                  settings.backgroundMode === bg.id
                    ? 'bg-indigo-600 text-white font-bold'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {bg.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Identity, Clothing & Motion Feature Toggles */}
      <div className="pt-1 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <button
          type="button"
          onClick={() =>
            onChange({
              enableFacialExpressions: !settings.enableFacialExpressions,
              faceMotion: !settings.faceMotion,
            })
          }
          className={`p-3 rounded-xl border text-left transition-all min-h-[54px] ${
            settings.enableFacialExpressions
              ? 'border-indigo-400/50 bg-indigo-950/30'
              : 'border-white/10 bg-[#0b0e17] opacity-75'
          }`}
        >
          <div className="text-xs font-bold text-white flex items-center justify-between gap-1">
            <span className="flex items-center gap-1.5 truncate">
              <Smile className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
              <span className="truncate">Preserve Face Identity</span>
            </span>
            <span className={`text-[10px] font-mono ${settings.enableFacialExpressions ? 'text-indigo-300' : 'text-slate-500'}`}>
              {settings.enableFacialExpressions ? 'ON' : 'OFF'}
            </span>
          </div>
          <p className="text-[10px] text-slate-400 mt-0.5 truncate">
            Keep likeness, hair &amp; expressions
          </p>
        </button>

        <button
          type="button"
          onClick={() => onChange({ preserveOriginalClothing: !settings.preserveOriginalClothing })}
          className={`p-3 rounded-xl border text-left transition-all min-h-[54px] ${
            settings.preserveOriginalClothing
              ? 'border-violet-400/50 bg-violet-950/30'
              : 'border-white/10 bg-[#0b0e17] opacity-75'
          }`}
        >
          <div className="text-xs font-bold text-white flex items-center justify-between gap-1">
            <span className="flex items-center gap-1.5 truncate">
              <Shirt className="w-3.5 h-3.5 text-violet-400 shrink-0" />
              <span className="truncate">Preserve Original Clothing</span>
            </span>
            <span className={`text-[10px] font-mono ${settings.preserveOriginalClothing ? 'text-violet-300' : 'text-slate-500'}`}>
              {settings.preserveOriginalClothing ? 'ON' : 'OFF'}
            </span>
          </div>
          <p className="text-[10px] text-slate-400 mt-0.5 truncate">
            Retain outfit texture &amp; silhouette
          </p>
        </button>

        <button
          type="button"
          onClick={() => onChange({ enableHandTracking: !settings.enableHandTracking })}
          className={`p-3 rounded-xl border text-left transition-all min-h-[54px] ${
            settings.enableHandTracking
              ? 'border-blue-400/50 bg-blue-950/30'
              : 'border-white/10 bg-[#0b0e17] opacity-75'
          }`}
        >
          <div className="text-xs font-bold text-white flex items-center justify-between gap-1">
            <span className="flex items-center gap-1.5 truncate">
              <Hand className="w-3.5 h-3.5 text-blue-400 shrink-0" />
              <span className="truncate">Gesture &amp; Hand Lock</span>
            </span>
            <span className={`text-[10px] font-mono ${settings.enableHandTracking ? 'text-blue-300' : 'text-slate-500'}`}>
              {settings.enableHandTracking ? 'ON' : 'OFF'}
            </span>
          </div>
          <p className="text-[10px] text-slate-400 mt-0.5 truncate">
            Finger &amp; wrist choreography
          </p>
        </button>

        <button
          type="button"
          onClick={() =>
            onChange({
              enableCameraMotionTransfer: !settings.enableCameraMotionTransfer,
              cameraMotion: !settings.cameraMotion,
            })
          }
          className={`p-3 rounded-xl border text-left transition-all min-h-[54px] ${
            settings.enableCameraMotionTransfer
              ? 'border-emerald-400/45 bg-emerald-950/25'
              : 'border-white/10 bg-[#0b0e17] opacity-75'
          }`}
        >
          <div className="text-xs font-bold text-white flex items-center justify-between gap-1">
            <span className="flex items-center gap-1.5 truncate">
              <Camera className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span className="truncate">Camera Framing Sync</span>
            </span>
            <span className={`text-[10px] font-mono ${settings.enableCameraMotionTransfer ? 'text-emerald-300' : 'text-slate-500'}`}>
              {settings.enableCameraMotionTransfer ? 'ON' : 'OFF'}
            </span>
          </div>
          <p className="text-[10px] text-slate-400 mt-0.5 truncate">
            Track zooms, pans &amp; subject framing
          </p>
        </button>
      </div>

      {/* Self-Hosted MimicMotion & ComfyUI Setup Drawer */}
      {showGpuSetup && (
        <div id="selfhosted-gpu" className="mt-3 p-4 rounded-xl border border-indigo-500/30 bg-[#080a12] space-y-3 animate-fadeIn">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-indigo-400" />
              <span className="text-xs font-bold text-white font-mono uppercase tracking-wider">
                Backend AI Engine Configuration
              </span>
            </div>
            <a
              href={`/api/motion/comfyui-workflow?aspectRatio=${encodeURIComponent(settings.aspectRatio)}`}
              className="px-3 py-2 text-xs font-semibold text-indigo-200 bg-indigo-950/60 hover:bg-indigo-900/60 border border-indigo-500/40 rounded-lg flex items-center gap-1.5 w-fit min-h-[38px]"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download ComfyUI MimicMotion JSON</span>
            </a>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-lg bg-[#0d101a] border border-white/10 space-y-1.5">
              <div className="font-bold text-violet-300">Option A: Wan 2.2 Animate (Replicate Cloud GPU)</div>
              <p className="text-slate-400 leading-relaxed">
                Runs open-weights <code className="text-indigo-300 font-mono">wan-video/wan-2.2-animate-animation</code> server-side. Configure <code className="text-indigo-300 font-mono">REPLICATE_API_TOKEN</code> in your server environment.
              </p>
            </div>

            <div className="p-3 rounded-lg bg-[#0d101a] border border-white/10 space-y-1.5">
              <div className="font-bold text-blue-300">Option B: Self-Hosted MimicMotion + DWPose</div>
              <p className="text-slate-400 leading-relaxed">
                Connect an NVIDIA CUDA GPU (&ge; 12GB VRAM) running ComfyUI (<code className="text-indigo-300 font-mono">COMFYUI_URL</code>) with <code className="text-slate-200">ComfyUI-MimicMotionWrapper</code> or <code className="text-slate-200">backend/main.py</code>.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
