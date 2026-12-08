import React, { useRef, useState, useEffect } from 'react';
import { Upload, Film, Play, Pause, AlertTriangle, Eye, Disc, RefreshCw } from 'lucide-react';
import { PresetDance } from '../types';
import { PRESET_DANCES } from '../data/choreographyCatalog';
import { generateChoreographyPose, renderPoseOnCanvas } from '../utils/poseTracker';

interface VideoUploadCardProps {
  videoSrc: string | null;
  videoDuration: number;
  onVideoSelected: (src: string, file?: File, meta?: { duration: number; styleId?: string; bpm?: number }) => void;
  selectedPreset: PresetDance | null;
  onSelectPreset: (preset: PresetDance) => void;
}

export const VideoUploadCard: React.FC<VideoUploadCardProps> = ({
  videoSrc,
  videoDuration,
  onVideoSelected,
  selectedPreset,
  onSelectPreset,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [showSkeletonOverlay, setShowSkeletonOverlay] = useState(true);
  const [isDragging, setIsDragging] = useState(false);
  const [warningDuration, setWarningDuration] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  useEffect(() => {
    let animId: number;

    const renderLoop = () => {
      if (canvasRef.current) {
        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const width = canvas.width;
          const height = canvas.height;
          ctx.clearRect(0, 0, width, height);

          const t = videoRef.current ? videoRef.current.currentTime : currentTime;

          if (!videoSrc) {
            ctx.fillStyle = '#080a12';
            ctx.fillRect(0, 0, width, height);

            const grad = ctx.createRadialGradient(width / 2, height * 0.4, 20, width / 2, height * 0.5, width * 0.5);
            grad.addColorStop(0, 'rgba(99, 102, 241, 0.18)');
            grad.addColorStop(1, 'transparent');
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, width, height);

            const styleId = selectedPreset?.id || 'cyber-kpop';
            const bpm = selectedPreset?.bpm || 120;
            const pose = generateChoreographyPose(t, styleId, bpm, videoDuration || 15);

            renderPoseOnCanvas(ctx, pose, width, height, { showGlow: true, showHands: true, opacity: 0.95 });
          } else if (showSkeletonOverlay) {
            const styleId = selectedPreset?.id || 'cyber-kpop';
            const bpm = selectedPreset?.bpm || 120;
            const pose = generateChoreographyPose(t, styleId, bpm, videoDuration || 15);
            renderPoseOnCanvas(ctx, pose, width, height, { showGlow: true, showHands: true, opacity: 0.9 });
          }
        }
      }

      if (isPlaying && !videoSrc) {
        setCurrentTime((prev) => {
          const dur = videoDuration || 15;
          const next = prev + 0.033;
          return next > dur ? 0 : next;
        });
      }

      animId = requestAnimationFrame(renderLoop);
    };

    animId = requestAnimationFrame(renderLoop);
    return () => cancelAnimationFrame(animId);
  }, [isPlaying, currentTime, videoSrc, showSkeletonOverlay, selectedPreset, videoDuration]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    processVideoFile(file);
  };

  const processVideoFile = (file: File) => {
    if (!file.type.match(/^video\//i) && !file.name.match(/\.(mp4|mov|webm)$/i)) {
      setUploadError('Please upload a valid MP4, MOV, or WebM reference dance video.');
      return;
    }

    setUploadError(null);
    const url = URL.createObjectURL(file);
    const tempVideo = document.createElement('video');
    tempVideo.preload = 'metadata';
    tempVideo.src = url;

    tempVideo.onloadedmetadata = () => {
      const duration = tempVideo.duration;
      if (duration > 30.5) {
        setWarningDuration(`Reference clip is ${duration.toFixed(1)}s. DanceMotion AI trims output to 30.0s.`);
      } else {
        setWarningDuration(null);
      }

      setIsPlaying(false);
      setCurrentTime(0);
      onVideoSelected(url, file, {
        duration: Math.min(duration, 30),
      });
    };
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      processVideoFile(file);
    }
  };

  const togglePlay = () => {
    if (videoRef.current) {
      if (isPlaying) {
        videoRef.current.pause();
      } else {
        videoRef.current.play().catch(() => {});
      }
    }
    setIsPlaying(!isPlaying);
  };

  const handleSelectPresetRoutine = (preset: PresetDance) => {
    onSelectPreset(preset);
    setCurrentTime(0);
    setIsPlaying(true);
    setWarningDuration(null);
    setUploadError(null);
    onVideoSelected('', undefined, {
      duration: preset.duration,
      styleId: preset.id,
      bpm: preset.bpm,
    });
  };

  return (
    <div className="studio-panel rounded-2xl p-4 sm:p-5 flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-white/10 gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-300 font-mono text-xs font-bold shrink-0">
            01
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-white tracking-wide uppercase truncate">
              Reference Dance Video
            </h3>
            <p className="text-xs text-slate-400 truncate">
              Upload MP4/MOV/WebM choreography to transfer onto your photo
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="text-[11px] font-mono text-slate-400">
            {Math.round(videoDuration || 15)}s / 30s
          </span>
          <button
            type="button"
            onClick={() => setShowSkeletonOverlay(!showSkeletonOverlay)}
            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-mono border transition-colors flex items-center gap-1 whitespace-nowrap min-h-[34px] ${
              showSkeletonOverlay
                ? 'bg-indigo-950/60 text-indigo-300 border-indigo-500/40'
                : 'bg-[#0b0d15] text-slate-400 border-white/10 hover:text-slate-200'
            }`}
            title="Toggle pose skeleton preview"
          >
            <Eye className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Pose Overlay</span>
          </button>
        </div>
      </div>

      {uploadError && (
        <div className="mt-3 p-2.5 rounded-xl bg-red-950/40 border border-red-500/40 text-xs text-red-200">
          {uploadError}
        </div>
      )}

      {warningDuration && (
        <div className="mt-3 p-2.5 rounded-xl bg-amber-950/40 border border-amber-500/40 text-xs text-amber-200 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
          <span>{warningDuration}</span>
        </div>
      )}

      {/* Main Video Viewport / Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className="mt-4 flex-1 flex flex-col"
      >
        <div
          className={`relative rounded-xl overflow-hidden bg-black/90 border min-h-[260px] sm:min-h-[300px] max-h-[360px] flex items-center justify-center transition-colors ${
            isDragging ? 'border-indigo-400 bg-indigo-950/20' : 'border-white/10'
          }`}
        >
          {videoSrc ? (
            <video
              ref={videoRef}
              src={videoSrc}
              loop
              playsInline
              onTimeUpdate={() => {
                if (videoRef.current) setCurrentTime(videoRef.current.currentTime);
              }}
              className="w-full h-full object-contain max-h-[360px]"
            />
          ) : null}

          <canvas
            ref={canvasRef}
            width={640}
            height={360}
            className={`absolute inset-0 w-full h-full object-contain pointer-events-none ${
              videoSrc && !showSkeletonOverlay ? 'hidden' : ''
            }`}
          />

          {/* Top Bar inside Viewport */}
          <div className="absolute top-3 inset-x-3 flex items-center justify-between gap-2 pointer-events-none">
            <div className="px-2.5 py-1 rounded-lg bg-black/80 backdrop-blur-md border border-white/10 text-[11px] font-mono text-slate-200 truncate">
              {videoSrc
                ? 'Uploaded Reference Clip'
                : `${selectedPreset?.title || 'Choreography'} · ${selectedPreset?.bpm || 128} BPM (Preview)`}
            </div>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="pointer-events-auto px-3 py-1.5 text-xs font-semibold text-white bg-indigo-600/90 hover:bg-indigo-500 rounded-lg border border-indigo-400/40 transition-colors min-h-[34px] flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              {videoSrc ? <RefreshCw className="w-3.5 h-3.5" /> : <Upload className="w-3.5 h-3.5" />}
              <span>{videoSrc ? 'Replace Video' : 'Upload Video'}</span>
            </button>
          </div>

          {!videoSrc && (
            <div className="absolute top-1/2 -translate-y-1/2 pointer-events-none text-center px-4">
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-black/75 border border-white/10 text-[11px] text-slate-300">
                <Film className="w-3.5 h-3.5 text-indigo-400" />
                <span>Drop MP4/MOV reference video or click Upload Video</span>
              </div>
            </div>
          )}

          {/* Bottom Video Playback Controls */}
          <div className="absolute bottom-3 inset-x-3 p-2.5 rounded-xl bg-black/85 backdrop-blur-md border border-white/10 flex items-center gap-3">
            <button
              type="button"
              onClick={togglePlay}
              className="w-10 h-10 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white flex items-center justify-center transition-colors shrink-0"
              aria-label={isPlaying ? 'Pause' : 'Play'}
            >
              {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
            </button>

            <div className="flex-1 flex flex-col gap-1">
              <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
                <span>00:{Math.floor(currentTime).toString().padStart(2, '0')}</span>
                <span className="text-slate-300 truncate hidden sm:inline">
                  {videoSrc ? 'Dance Reference Ready' : 'Skeleton Motion Preview'}
                </span>
                <span>00:{Math.floor(videoDuration || 15).toString().padStart(2, '0')}</span>
              </div>
              <div className="w-full bg-slate-800 rounded-full h-1.5 overflow-hidden">
                <div
                  className="bg-gradient-to-r from-violet-500 to-blue-400 h-full rounded-full transition-all duration-75"
                  style={{ width: `${Math.min(100, (currentTime / (videoDuration || 15)) * 100)}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="video/mp4,video/quicktime,video/webm,video/*"
          onChange={handleFileChange}
          className="hidden"
        />

        {/* Preset Choreography Motion Styles */}
        <div className="mt-4 pt-3 border-t border-white/10">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider font-mono flex items-center gap-1.5">
              <Disc className="w-3.5 h-3.5 text-indigo-400" />
              <span>Choreography Motion Profiles</span>
            </span>
            <span className="text-[11px] text-slate-500 font-mono">Upload MP4/MOV to generate</span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {PRESET_DANCES.map((preset) => {
              const isSelected = selectedPreset?.id === preset.id && !videoSrc;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleSelectPresetRoutine(preset)}
                  className={`p-2.5 rounded-xl border text-left transition-all min-h-[52px] ${
                    isSelected
                      ? 'border-indigo-400/60 bg-indigo-950/35'
                      : 'border-white/10 hover:border-white/20 bg-[#0c0f18]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-white truncate">{preset.title}</span>
                    <span className="text-[10px] font-mono text-indigo-300 shrink-0">{preset.bpm} BPM</span>
                  </div>
                  <div className="text-[10px] text-slate-400 mt-0.5 truncate">
                    {preset.genre} · {preset.duration}s
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
