import React, { useState, useRef, useEffect } from 'react';
import {
  Download,
  Play,
  Pause,
  RotateCcw,
  Sliders,
  CheckCircle2,
  Maximize2,
  Columns,
  Grid3X3,
  Camera,
  Smile,
  Hand,
  Share2,
  Send,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { SynthesizerResult } from '../utils/motionSynthesizer';
import { MotionAnalysisData, PresetDance, SocialPlatform } from '../types';
import { generateChoreographyPose, renderPoseOnCanvas } from '../utils/poseTracker';

interface ResultWorkspaceProps {
  result: SynthesizerResult;
  referenceVideoSrc: string | null;
  characterImgSrc: string;
  selectedPreset: PresetDance | null;
  analysisData: MotionAnalysisData | null;
  onRegenerate: () => void;
  onPublishToSocial?: (platforms?: SocialPlatform[]) => void;
}

export const ResultWorkspace: React.FC<ResultWorkspaceProps> = ({
  result,
  referenceVideoSrc,
  selectedPreset,
  onRegenerate,
  onPublishToSocial,
}) => {
  const [viewMode, setViewMode] = useState<'split' | 'triple' | 'solo'>('split');
  const [isPlaying, setIsPlaying] = useState(true);
  const [currentTime, setCurrentTime] = useState(0);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1);
  const [sliderPosition, setSliderPosition] = useState(50);
  const [isScrubbingSlider, setIsScrubbingSlider] = useState(false);

  const genVideoRef = useRef<HTMLVideoElement>(null);
  const refVideoRef = useRef<HTMLVideoElement>(null);
  const skeletonCanvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    confetti({
      particleCount: 70,
      spread: 60,
      origin: { y: 0.6 },
      colors: ['#a855f7', '#38bdf8', '#c084fc', '#f43f5e'],
    });
  }, []);

  useEffect(() => {
    if (genVideoRef.current) {
      genVideoRef.current.playbackRate = playbackSpeed;
      if (isPlaying) {
        genVideoRef.current.play().catch(() => {});
      } else {
        genVideoRef.current.pause();
      }
    }

    if (refVideoRef.current) {
      refVideoRef.current.playbackRate = playbackSpeed;
      if (isPlaying) {
        refVideoRef.current.play().catch(() => {});
      } else {
        refVideoRef.current.pause();
      }
    }
  }, [isPlaying, playbackSpeed]);

  const handleTimeUpdate = () => {
    if (genVideoRef.current) {
      const t = genVideoRef.current.currentTime;
      setCurrentTime(t);

      if (refVideoRef.current && Math.abs(refVideoRef.current.currentTime - t) > 0.25) {
        refVideoRef.current.currentTime = t;
      }

      if (skeletonCanvasRef.current) {
        const canvas = skeletonCanvasRef.current;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          ctx.fillStyle = '#06070a';
          ctx.fillRect(0, 0, canvas.width, canvas.height);

          const styleId = selectedPreset?.id || 'cyber-kpop';
          const bpm = selectedPreset?.bpm || 120;
          const pose = generateChoreographyPose(t, styleId, bpm, result.duration);
          renderPoseOnCanvas(ctx, pose, canvas.width, canvas.height, { showGlow: true, showHands: true });
        }
      }
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const targetTime = parseFloat(e.target.value);
    setCurrentTime(targetTime);
    if (genVideoRef.current) genVideoRef.current.currentTime = targetTime;
    if (refVideoRef.current) refVideoRef.current.currentTime = targetTime;
  };

  const togglePlay = () => {
    setIsPlaying(!isPlaying);
  };

  const handleDownload = () => {
    const a = document.createElement('a');
    a.href = result.videoUrl;
    a.download = `DanceMotion_AI_${Date.now()}.mp4`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleAndroidShare = async () => {
    if (!navigator.share) {
      handleDownload();
      return;
    }

    try {
      const file = new File([result.videoBlob], `DanceMotion_AI_${Date.now()}.mp4`, { type: 'video/mp4' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: 'DanceMotion AI Video',
          text: 'Dance Motion Transfer generated with DanceMotion AI',
          files: [file],
        });
      } else {
        await navigator.share({
          title: 'DanceMotion AI Video',
          url: result.videoUrl,
        });
      }
    } catch (err: any) {
      if (err.name !== 'AbortError') {
        handleDownload();
      }
    }
  };

  const handleMouseDown = () => setIsScrubbingSlider(true);
  const handleMouseUp = () => setIsScrubbingSlider(false);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isScrubbingSlider || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const x = Math.max(0, Math.min(e.clientX - rect.left, rect.width));
    setSliderPosition((x / rect.width) * 100);
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const touch = e.touches[0];
    const x = Math.max(0, Math.min(touch.clientX - rect.left, rect.width));
    setSliderPosition((x / rect.width) * 100);
  };

  const isVertical = result.aspectRatio === '9:16';

  return (
    <div className="space-y-5 animate-fadeIn">
      {/* Top Banner */}
      <div className="glass-panel rounded-2xl p-5 border border-purple-500/30 bg-gradient-to-r from-purple-950/30 via-slate-900/60 to-cyan-950/30 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-emerald-400 text-xs font-mono font-semibold uppercase tracking-wider mb-1">
            <CheckCircle2 className="w-4 h-4" />
            <span>
              Dance Motion Copy Complete ({result.sourceEngine === 'mimicmotion-comfyui' ? 'MimicMotion ComfyUI' : 'Wan 2.2 Animate'})
            </span>
          </div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-white font-sans tracking-tight">
            Choreography Copied to Your Photo
          </h2>
          <p className="text-xs text-slate-300 mt-1 max-w-xl">
            Saved safely in controlled server media storage · Ready for MP4 download or 1-click multi-platform Reels publishing.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onRegenerate}
            className="px-3.5 py-2.5 text-xs font-semibold text-slate-300 hover:text-white bg-slate-900/80 hover:bg-slate-800 rounded-xl border border-slate-700 transition-colors flex items-center gap-1.5 min-h-[44px] whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Create Another</span>
          </button>

          <button
            type="button"
            onClick={handleAndroidShare}
            className="px-3.5 py-2.5 text-xs font-semibold text-indigo-300 hover:text-white bg-indigo-950/40 hover:bg-indigo-900/50 rounded-xl border border-indigo-500/30 transition-colors flex items-center gap-1.5 min-h-[44px] whitespace-nowrap shrink-0"
          >
            <Share2 className="w-4 h-4" />
            <span>Share</span>
          </button>

          <button
            type="button"
            onClick={handleDownload}
            className="px-4 py-2.5 text-xs font-bold text-white bg-slate-800 hover:bg-slate-700 rounded-xl border border-slate-600 transition-all flex items-center gap-2 min-h-[44px] whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4" />
            <span>Download MP4</span>
          </button>

          {onPublishToSocial && (
            <button
              type="button"
              onClick={() => onPublishToSocial()}
              className="px-5 py-2.5 text-xs font-bold text-white bg-gradient-to-r from-violet-600 via-indigo-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 rounded-xl shadow-lg shadow-indigo-600/25 transition-all flex items-center gap-2 active:scale-95 min-h-[44px] whitespace-nowrap shrink-0"
            >
              <Send className="w-4 h-4" />
              <span>Publish to TikTok / Reels</span>
            </button>
          )}
        </div>
      </div>

      {/* Capabilities + Quick 1-Click Social Buttons */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
        <div className="flex flex-wrap items-center gap-3 text-slate-300">
          <span className="flex items-center gap-1.5">
            <Camera className="w-3.5 h-3.5 text-indigo-400" />
            <span>Motion Transferred</span>
          </span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span className="flex items-center gap-1.5">
            <Smile className="w-3.5 h-3.5 text-violet-400" />
            <span>Face &amp; Clothing Preserved</span>
          </span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span className="flex items-center gap-1.5">
            <Hand className="w-3.5 h-3.5 text-blue-400" />
            <span>{result.aspectRatio || '9:16'} Format</span>
          </span>
        </div>

        {onPublishToSocial && (
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => onPublishToSocial(['tiktok'])}
              className="px-2.5 py-1 rounded-lg bg-cyan-950/50 hover:bg-cyan-900/60 border border-cyan-500/30 text-cyan-200 text-[11px]"
            >
              + TikTok
            </button>
            <button
              type="button"
              onClick={() => onPublishToSocial(['instagram'])}
              className="px-2.5 py-1 rounded-lg bg-pink-950/50 hover:bg-pink-900/60 border border-pink-500/30 text-pink-200 text-[11px]"
            >
              + IG Reels
            </button>
            <button
              type="button"
              onClick={() => onPublishToSocial(['facebook'])}
              className="px-2.5 py-1 rounded-lg bg-blue-950/50 hover:bg-blue-900/60 border border-blue-500/30 text-blue-200 text-[11px]"
            >
              + FB Reels
            </button>
          </div>
        )}
      </div>

      {/* View Mode Switcher */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1 p-1 bg-slate-900/90 rounded-xl border border-slate-800">
          <button
            type="button"
            onClick={() => setViewMode('split')}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-all flex items-center gap-1.5 min-h-[36px] ${
              viewMode === 'split' ? 'bg-purple-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Columns className="w-3.5 h-3.5" />
            <span>Split Slider</span>
          </button>

          <button
            type="button"
            onClick={() => setViewMode('triple')}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-all flex items-center gap-1.5 min-h-[36px] ${
              viewMode === 'triple' ? 'bg-purple-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Grid3X3 className="w-3.5 h-3.5" />
            <span>Triple View</span>
          </button>

          <button
            type="button"
            onClick={() => setViewMode('solo')}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-all flex items-center gap-1.5 min-h-[36px] ${
              viewMode === 'solo' ? 'bg-purple-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Maximize2 className="w-3.5 h-3.5" />
            <span>Solo</span>
          </button>
        </div>

        <div className="hidden sm:flex items-center gap-2 text-xs font-mono text-slate-400">
          <span>{result.telemetry.resolution}</span>
          <span>·</span>
          <span>{result.telemetry.fps} fps</span>
        </div>
      </div>

      {/* Main Viewport Container */}
      <div className="glass-panel rounded-2xl p-3 sm:p-4 border border-purple-500/25 bg-black/90 shadow-2xl">
        {viewMode === 'split' && (
          <div
            ref={containerRef}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onTouchMove={handleTouchMove}
            className={`relative w-full ${
              isVertical ? 'max-w-md mx-auto aspect-[9/16] max-h-[600px]' : 'aspect-video max-h-[560px]'
            } rounded-xl overflow-hidden bg-black select-none cursor-ew-resize min-h-[300px]`}
          >
            <video
              ref={genVideoRef}
              src={result.videoUrl}
              loop
              playsInline
              onTimeUpdate={handleTimeUpdate}
              className="absolute inset-0 w-full h-full object-contain pointer-events-none"
            />

            <div
              className="absolute inset-y-0 left-0 overflow-hidden bg-slate-950 pointer-events-none border-r-2 border-cyan-400 shadow-[0_0_20px_rgba(6,182,212,0.5)]"
              style={{ width: `${sliderPosition}%` }}
            >
              {referenceVideoSrc ? (
                <video
                  ref={refVideoRef}
                  src={referenceVideoSrc}
                  loop
                  playsInline
                  muted
                  className="absolute inset-0 w-full h-full object-contain pointer-events-none"
                  style={{ width: containerRef.current?.clientWidth || '100%', height: '100%' }}
                />
              ) : (
                <canvas
                  ref={skeletonCanvasRef}
                  width={720}
                  height={1280}
                  className="absolute inset-0 w-full h-full object-contain"
                  style={{ width: containerRef.current?.clientWidth || '100%', height: '100%' }}
                />
              )}

              <div className="absolute top-3 left-3 px-2 py-0.5 rounded bg-black/80 backdrop-blur-md border border-cyan-500/40 text-[10px] font-mono text-cyan-300">
                REFERENCE DANCE
              </div>
            </div>

            <div className="absolute top-3 right-3 px-2 py-0.5 rounded bg-black/80 backdrop-blur-md border border-purple-500/40 text-[10px] font-mono text-purple-300">
              YOUR PHOTO DANCING
            </div>

            <div
              onMouseDown={handleMouseDown}
              onTouchStart={handleMouseDown}
              onTouchEnd={handleMouseUp}
              className="absolute inset-y-0 flex items-center justify-center pointer-events-auto cursor-ew-resize"
              style={{ left: `calc(${sliderPosition}% - 20px)` }}
            >
              <div className="w-10 h-10 rounded-full bg-cyan-400 text-slate-950 flex items-center justify-center shadow-lg shadow-cyan-400/50 ring-4 ring-black/70">
                <Sliders className="w-4 h-4 rotate-90" />
              </div>
            </div>
          </div>
        )}

        {viewMode === 'triple' && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="flex flex-col gap-1.5">
              <div className="text-xs text-slate-400 font-mono px-1">01. Reference Dance</div>
              <div className="relative aspect-[9/16] max-h-[420px] rounded-xl overflow-hidden bg-slate-950 border border-slate-800">
                {referenceVideoSrc ? (
                  <video src={referenceVideoSrc} loop playsInline muted className="w-full h-full object-contain" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-xs text-slate-500">
                    No Reference Clip
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="text-xs text-slate-400 font-mono px-1">02. Pose &amp; Motion Map</div>
              <div className="relative aspect-[9/16] max-h-[420px] rounded-xl overflow-hidden bg-black border border-purple-500/30">
                <canvas ref={skeletonCanvasRef} width={540} height={960} className="w-full h-full object-contain" />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="text-xs text-slate-400 font-mono px-1">03. Motion Copied Video</div>
              <div className="relative aspect-[9/16] max-h-[420px] rounded-xl overflow-hidden bg-black border border-cyan-500/40">
                <video
                  ref={genVideoRef}
                  src={result.videoUrl}
                  loop
                  playsInline
                  onTimeUpdate={handleTimeUpdate}
                  className="w-full h-full object-contain"
                />
              </div>
            </div>
          </div>
        )}

        {viewMode === 'solo' && (
          <div
            className={`relative w-full ${
              isVertical ? 'max-w-md mx-auto aspect-[9/16] max-h-[600px]' : 'aspect-video max-h-[560px]'
            } rounded-xl overflow-hidden bg-black`}
          >
            <video
              ref={genVideoRef}
              src={result.videoUrl}
              loop
              playsInline
              controls
              onTimeUpdate={handleTimeUpdate}
              className="w-full h-full object-contain"
            />
          </div>
        )}

        {/* Playback Controls */}
        <div className="mt-3 pt-3 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center justify-between w-full sm:w-auto gap-3">
            <button
              type="button"
              onClick={togglePlay}
              className="w-11 h-11 rounded-xl bg-purple-600 hover:bg-purple-500 text-white flex items-center justify-center transition-transform active:scale-95 shrink-0"
              aria-label={isPlaying ? 'Pause' : 'Play'}
            >
              {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 ml-0.5" />}
            </button>

            <div className="text-xs font-mono text-slate-300 whitespace-nowrap">
              <span>00:{Math.floor(currentTime).toString().padStart(2, '0')}</span>
              <span className="text-slate-600 mx-1">/</span>
              <span className="text-slate-400">00:{Math.floor(result.duration).toString().padStart(2, '0')}</span>
            </div>

            <div className="flex items-center gap-1 bg-slate-900 rounded-lg p-0.5 border border-slate-800 text-[11px] font-mono">
              {[0.5, 1, 1.5].map((speed) => (
                <button
                  key={speed}
                  type="button"
                  onClick={() => setPlaybackSpeed(speed)}
                  className={`px-2 py-1 rounded transition-colors min-h-[32px] ${
                    playbackSpeed === speed ? 'bg-purple-600 text-white font-bold' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {speed}x
                </button>
              ))}
            </div>
          </div>

          <div className="w-full flex-1 flex items-center gap-2">
            <input
              type="range"
              min="0"
              max={result.duration || 15}
              step="0.05"
              value={currentTime}
              onChange={handleSeek}
              className="w-full h-2.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-purple-500"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
