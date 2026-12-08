import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  X,
  Paintbrush,
  ArrowUpRight,
  Snowflake,
  Undo2,
  Redo2,
  RotateCcw,
  BookOpen,
  Trash2,
  Sparkles,
  Check,
  Image as ImageIcon,
} from 'lucide-react';
import {
  MotionBrushAreaTrack,
  MotionBrushConfig,
  MotionBrushStroke,
} from '../types';

const WATERFALL_SAMPLE_SRC = '/src/assets/images/sample_waterfall_brush_1796735751386.jpg';

const AREA_DEFINITIONS: Array<{ areaIndex: number; label: string; trackLabel: string; color: string }> = [
  { areaIndex: 1, label: 'Area 1', trackLabel: 'Track 1', color: '#22c55e' },
  { areaIndex: 2, label: 'Area 2', trackLabel: 'Track 2', color: '#a855f7' },
  { areaIndex: 3, label: 'Area 3', trackLabel: 'Track 3', color: '#06b6d4' },
  { areaIndex: 4, label: 'Area 4', trackLabel: 'Track 4', color: '#f59e0b' },
  { areaIndex: 5, label: 'Area 5', trackLabel: 'Track 5', color: '#ec4899' },
  { areaIndex: 6, label: 'Area 6', trackLabel: 'Track 6', color: '#ef4444' },
];

type BrushToolMode = 'brush' | 'arrow' | 'static';

interface BrushHistoryState {
  areas: MotionBrushAreaTrack[];
  staticStrokes: MotionBrushStroke[];
}

function createInitialAreas(): MotionBrushAreaTrack[] {
  return AREA_DEFINITIONS.map((d) => ({
    ...d,
    strokes: [],
    arrow: null,
  }));
}

function cloneState(s: BrushHistoryState): BrushHistoryState {
  return JSON.parse(JSON.stringify(s));
}

function describeArrowDirection(dx: number, dy: number): string {
  const absX = Math.abs(dx);
  const absY = Math.abs(dy);
  if (absY > absX * 1.6) {
    return dy > 0 ? 'top to bottom downward' : 'bottom to top upward';
  }
  if (absX > absY * 1.6) {
    return dx > 0 ? 'left to right' : 'right to left';
  }
  if (dx > 0 && dy > 0) return 'diagonally down-right';
  if (dx < 0 && dy > 0) return 'diagonally down-left';
  if (dx > 0 && dy < 0) return 'diagonally up-right';
  return 'diagonally up-left';
}

export function buildMotionBrushSummary(
  areas: MotionBrushAreaTrack[],
  staticStrokes: MotionBrushStroke[]
): string {
  const parts: string[] = [];
  areas.forEach((a) => {
    if (a.arrow) {
      const dir = describeArrowDirection(a.arrow.endX - a.arrow.startX, a.arrow.endY - a.arrow.startY);
      parts.push(`${a.label} (${a.trackLabel}) moves ${dir}`);
    } else if (a.strokes.length > 0) {
      parts.push(`${a.label} (${a.trackLabel}) animated smoothly`);
    }
  });
  if (staticStrokes.length > 0) {
    parts.push('Static masked subject remains completely still');
  }
  return parts.join('; ');
}

interface MotionBrushModalProps {
  isOpen: boolean;
  onClose: () => void;
  imageSrc: string | null;
  fileName?: string;
  initialConfig?: MotionBrushConfig | null;
  onConfirm: (config: MotionBrushConfig) => void;
}

export const MotionBrushModal: React.FC<MotionBrushModalProps> = ({
  isOpen,
  onClose,
  imageSrc,
  fileName = 'character_scene.jpg',
  initialConfig,
  onConfirm,
}) => {
  const activeDefaultSrc = imageSrc || WATERFALL_SAMPLE_SRC;
  const [canvasImageSrc, setCanvasImageSrc] = useState<string>(
    initialConfig?.imageSrc || activeDefaultSrc
  );
  const [activeFileName, setActiveFileName] = useState<string>(
    initialConfig?.fileName || (imageSrc ? fileName : 'waterfall_cinema_demo.jpg')
  );

  const [brushSize, setBrushSize] = useState<number>(28);
  const [autoSegmentation, setAutoSegmentation] = useState<boolean>(
    initialConfig?.autoSegmentation ?? true
  );
  const [toolMode, setToolMode] = useState<BrushToolMode>('brush');
  const [activeAreaIndex, setActiveAreaIndex] = useState<number>(1);
  const [showGuide, setShowGuide] = useState<boolean>(false);

  const [areas, setAreas] = useState<MotionBrushAreaTrack[]>(() =>
    initialConfig?.areas?.length === 6 ? cloneState({ areas: initialConfig.areas, staticStrokes: [] }).areas : createInitialAreas()
  );
  const [staticStrokes, setStaticStrokes] = useState<MotionBrushStroke[]>(
    () => initialConfig?.staticStrokes || []
  );

  const [history, setHistory] = useState<BrushHistoryState[]>(() => [
    cloneState({
      areas: initialConfig?.areas?.length === 6 ? initialConfig.areas : createInitialAreas(),
      staticStrokes: initialConfig?.staticStrokes || [],
    }),
  ]);
  const [historyIndex, setHistoryIndex] = useState<number>(0);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imgObjRef = useRef<HTMLImageElement | null>(null);
  const [imageLoadedTick, setImageLoadedTick] = useState(0);

  const isDrawingRef = useRef(false);
  const currentStrokeRef = useRef<MotionBrushStroke | null>(null);
  const currentArrowRef = useRef<{ startX: number; startY: number; endX: number; endY: number } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (!initialConfig) {
      setCanvasImageSrc(imageSrc || WATERFALL_SAMPLE_SRC);
      setActiveFileName(imageSrc ? fileName : 'waterfall_cinema_demo.jpg');
    }
  }, [isOpen, imageSrc, fileName, initialConfig]);

  useEffect(() => {
    if (!isOpen) return;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      imgObjRef.current = img;
      setImageLoadedTick((t) => t + 1);
    };
    img.onerror = () => {
      imgObjRef.current = null;
      setImageLoadedTick((t) => t + 1);
    };
    img.src = canvasImageSrc;
  }, [canvasImageSrc, isOpen]);

  const pushHistory = useCallback(
    (nextAreas: MotionBrushAreaTrack[], nextStatic: MotionBrushStroke[]) => {
      const snapshot = cloneState({ areas: nextAreas, staticStrokes: nextStatic });
      setHistory((prev) => {
        const sliced = prev.slice(0, historyIndex + 1);
        const updated = [...sliced, snapshot].slice(-30);
        setHistoryIndex(updated.length - 1);
        return updated;
      });
    },
    [historyIndex]
  );

  const handleUndo = () => {
    if (historyIndex <= 0) return;
    const prevState = cloneState(history[historyIndex - 1]);
    setAreas(prevState.areas);
    setStaticStrokes(prevState.staticStrokes);
    setHistoryIndex(historyIndex - 1);
  };

  const handleRedo = () => {
    if (historyIndex >= history.length - 1) return;
    const nextState = cloneState(history[historyIndex + 1]);
    setAreas(nextState.areas);
    setStaticStrokes(nextState.staticStrokes);
    setHistoryIndex(historyIndex + 1);
  };

  const handleResetAll = () => {
    const freshAreas = createInitialAreas();
    setAreas(freshAreas);
    setStaticStrokes([]);
    pushHistory(freshAreas, []);
  };

  const drawCanvasFrame = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Dark matte canvas backdrop
    ctx.fillStyle = '#07090e';
    ctx.fillRect(0, 0, w, h);

    const img = imgObjRef.current;
    if (img && img.naturalWidth > 0) {
      const scale = Math.min(w / img.naturalWidth, h / img.naturalHeight);
      const dw = img.naturalWidth * scale;
      const dh = img.naturalHeight * scale;
      const dx = (w - dw) / 2;
      const dy = (h - dh) / 2;
      ctx.drawImage(img, dx, dy, dw, dh);
    }

    const renderStrokeList = (strokes: MotionBrushStroke[], color: string, alpha: number) => {
      if (strokes.length === 0) return;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      strokes.forEach((st) => {
        if (st.points.length === 0) return;
        const effectiveSize = st.autoSegmented ? st.size * 1.35 : st.size;
        ctx.lineWidth = effectiveSize;
        if (st.points.length === 1) {
          ctx.beginPath();
          ctx.arc(st.points[0].x, st.points[0].y, effectiveSize / 2, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.moveTo(st.points[0].x, st.points[0].y);
          for (let i = 1; i < st.points.length; i++) {
            ctx.lineTo(st.points[i].x, st.points[i].y);
          }
          ctx.stroke();
        }
      });
      ctx.restore();
    };

    // Draw Static Area first (frosted slate blue tint)
    const activeStatic =
      toolMode === 'static' && currentStrokeRef.current
        ? [...staticStrokes, currentStrokeRef.current]
        : staticStrokes;
    renderStrokeList(activeStatic, '#94a3b8', 0.48);

    // Draw Areas 1..6 masks
    areas.forEach((area) => {
      const activeStrokes =
        toolMode === 'brush' &&
        area.areaIndex === activeAreaIndex &&
        currentStrokeRef.current
          ? [...area.strokes, currentStrokeRef.current]
          : area.strokes;
      renderStrokeList(activeStrokes, area.color, 0.42);
    });

    // Draw Movement Arrows (Track 1..6)
    const drawArrow = (
      sx: number,
      sy: number,
      ex: number,
      ey: number,
      color: string,
      trackLabel: string
    ) => {
      const dx = ex - sx;
      const dy = ey - sy;
      const len = Math.hypot(dx, dy);
      if (len < 6) return;

      const angle = Math.atan2(dy, dx);
      const headLen = Math.min(20, Math.max(12, len * 0.18));

      ctx.save();
      ctx.shadowColor = color;
      ctx.shadowBlur = 10;
      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';

      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(ex, ey);
      ctx.stroke();

      // Origin circle
      ctx.beginPath();
      ctx.arc(sx, sy, 5, 0, Math.PI * 2);
      ctx.fill();

      // Arrowhead
      ctx.beginPath();
      ctx.moveTo(ex, ey);
      ctx.lineTo(ex - headLen * Math.cos(angle - Math.PI / 6), ey - headLen * Math.sin(angle - Math.PI / 6));
      ctx.lineTo(ex - headLen * Math.cos(angle + Math.PI / 6), ey - headLen * Math.sin(angle + Math.PI / 6));
      ctx.closePath();
      ctx.fill();

      // Track pill tag on start point
      ctx.shadowBlur = 0;
      ctx.font = 'bold 11px ui-monospace, SFMono-Regular, monospace';
      const padX = 6;
      const textW = ctx.measureText(trackLabel).width;
      ctx.fillStyle = 'rgba(5,6,8,0.85)';
      ctx.fillRect(sx + 8, sy - 10, textW + padX * 2, 18);
      ctx.strokeStyle = color;
      ctx.lineWidth = 1;
      ctx.strokeRect(sx + 8, sy - 10, textW + padX * 2, 18);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(trackLabel, sx + 8 + padX, sy + 3);
      ctx.restore();
    };

    areas.forEach((area) => {
      const arrow =
        toolMode === 'arrow' &&
        area.areaIndex === activeAreaIndex &&
        currentArrowRef.current
          ? currentArrowRef.current
          : area.arrow;
      if (arrow) {
        drawArrow(arrow.startX, arrow.startY, arrow.endX, arrow.endY, area.color, area.trackLabel);
      }
    });
  }, [areas, staticStrokes, toolMode, activeAreaIndex, imageLoadedTick]);

  useEffect(() => {
    if (isOpen) {
      drawCanvasFrame();
    }
  }, [isOpen, drawCanvasFrame]);

  if (!isOpen) return null;

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getCanvasPoint(e);
    isDrawingRef.current = true;

    if (toolMode === 'arrow') {
      currentArrowRef.current = { startX: pt.x, startY: pt.y, endX: pt.x, endY: pt.y };
    } else {
      currentStrokeRef.current = {
        points: [pt],
        size: brushSize,
        autoSegmented: autoSegmentation,
      };
    }
    drawCanvasFrame();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    const pt = getCanvasPoint(e);
    if (toolMode === 'arrow' && currentArrowRef.current) {
      currentArrowRef.current = { ...currentArrowRef.current, endX: pt.x, endY: pt.y };
    } else if (currentStrokeRef.current) {
      currentStrokeRef.current = {
        ...currentStrokeRef.current,
        points: [...currentStrokeRef.current.points, pt],
      };
    }
    drawCanvasFrame();
  };

  const finishStroke = () => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;

    if (toolMode === 'arrow' && currentArrowRef.current) {
      const arr = currentArrowRef.current;
      currentArrowRef.current = null;
      if (Math.hypot(arr.endX - arr.startX, arr.endY - arr.startY) >= 8) {
        const nextAreas = areas.map((a) =>
          a.areaIndex === activeAreaIndex ? { ...a, arrow: arr } : a
        );
        setAreas(nextAreas);
        pushHistory(nextAreas, staticStrokes);
      }
      return;
    }

    if (currentStrokeRef.current) {
      const stroke = currentStrokeRef.current;
      currentStrokeRef.current = null;
      if (toolMode === 'static') {
        const nextStatic = [...staticStrokes, stroke];
        setStaticStrokes(nextStatic);
        pushHistory(areas, nextStatic);
      } else {
        const nextAreas = areas.map((a) =>
          a.areaIndex === activeAreaIndex
            ? { ...a, strokes: [...a.strokes, stroke] }
            : a
        );
        setAreas(nextAreas);
        pushHistory(nextAreas, staticStrokes);
      }
    }
  };

  const handleConfirm = () => {
    const summary = buildMotionBrushSummary(areas, staticStrokes);
    onConfirm({
      imageSrc: canvasImageSrc,
      fileName: activeFileName,
      autoSegmentation,
      areas,
      staticStrokes,
      motionSummaryPrompt: summary,
    });
    onClose();
  };

  const clearSingleArea = (idx: number) => {
    const nextAreas = areas.map((a) =>
      a.areaIndex === idx ? { ...a, strokes: [], arrow: null } : a
    );
    setAreas(nextAreas);
    pushHistory(nextAreas, staticStrokes);
  };

  const activeArea = areas.find((a) => a.areaIndex === activeAreaIndex) || areas[0];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/85 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label="Motion Brush"
    >
      <div className="w-full max-w-6xl max-h-[94vh] rounded-2xl bg-[#0b0d13] border border-white/15 shadow-2xl flex flex-col overflow-hidden">
        {/* TOP HEADER & CONTROLS BAR */}
        <div className="px-4 sm:px-5 py-3 border-b border-white/[0.08] bg-[#080a0f] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <span className="w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-500/35 text-emerald-400 flex items-center justify-center shrink-0">
              <Paintbrush className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-sm sm:text-base font-extrabold text-white tracking-tight">
                Motion Brush
              </h2>
              <p className="text-[11px] text-slate-400 hidden sm:block">
                Highlight moving regions, draw directional track arrows, or freeze static areas
              </p>
            </div>
          </div>

          {/* Controls at Top: Brush Size slider, Auto-Segmentation ON/OFF, Mode Switcher */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#0e1118] border border-white/[0.08]">
              <span className="text-[11px] font-semibold text-slate-300 whitespace-nowrap">
                Brush Size
              </span>
              <input
                type="range"
                min={8}
                max={72}
                value={brushSize}
                onChange={(e) => setBrushSize(Number(e.target.value))}
                className="w-20 sm:w-28 accent-emerald-400 cursor-pointer"
                aria-label="Brush Size"
              />
              <span className="text-[11px] font-mono text-emerald-300 w-8 text-right tabular-nums">
                {brushSize}px
              </span>
            </div>

            <button
              type="button"
              onClick={() => setAutoSegmentation((v) => !v)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border flex items-center gap-1.5 transition-colors min-h-[36px] whitespace-nowrap ${
                autoSegmentation
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                  : 'bg-[#0e1118] border-white/[0.08] text-slate-400 hover:text-white'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Auto-Segmentation: {autoSegmentation ? 'ON' : 'OFF'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (canvasImageSrc === WATERFALL_SAMPLE_SRC && imageSrc) {
                  setCanvasImageSrc(imageSrc);
                  setActiveFileName(fileName);
                } else {
                  setCanvasImageSrc(WATERFALL_SAMPLE_SRC);
                  setActiveFileName('waterfall_cinema_demo.jpg');
                }
              }}
              className="px-3 py-1.5 rounded-xl text-xs font-medium bg-[#0e1118] hover:bg-white/[0.08] border border-white/[0.08] text-slate-300 flex items-center gap-1.5 min-h-[36px] whitespace-nowrap"
              title="Load Waterfall & Standing Person Motion Brush example"
            >
              <ImageIcon className="w-3.5 h-3.5 text-indigo-400" />
              <span>{canvasImageSrc === WATERFALL_SAMPLE_SRC && imageSrc ? 'Use Subject' : 'Waterfall Demo'}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-lg bg-white/[0.05] hover:bg-white/[0.12] text-slate-300 flex items-center justify-center"
              aria-label="Close Motion Brush"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* MAIN BODY: Canvas left + Movement Paths & Static Area right */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-y-auto">
          {/* LEFT / CENTER: Interactive Preview Canvas */}
          <div className="lg:col-span-8 p-4 flex flex-col gap-3 bg-[#050609] border-b lg:border-b-0 lg:border-r border-white/[0.08]">
            {/* Quick Tool Mode Strip */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1 p-1 rounded-xl bg-[#0d1016] border border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setToolMode('brush')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                    toolMode === 'brush'
                      ? 'bg-emerald-500 text-[#04070a] font-bold'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Paintbrush className="w-3.5 h-3.5" />
                  <span>Paint {activeArea.label}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setToolMode('arrow')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                    toolMode === 'arrow'
                      ? 'bg-emerald-500 text-[#04070a] font-bold'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <ArrowUpRight className="w-3.5 h-3.5" />
                  <span>Draw {activeArea.trackLabel} Arrow</span>
                </button>
                <button
                  type="button"
                  onClick={() => setToolMode('static')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                    toolMode === 'static'
                      ? 'bg-slate-200 text-[#04070a] font-bold'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Snowflake className="w-3.5 h-3.5" />
                  <span>Static Brush</span>
                </button>
              </div>

              <div className="text-[11px] font-mono text-slate-400">
                Active:{' '}
                <span
                  className="font-bold"
                  style={{ color: toolMode === 'static' ? '#cbd5e1' : activeArea.color }}
                >
                  {toolMode === 'static'
                    ? 'Static Freeze Mask'
                    : `${activeArea.label} → ${activeArea.trackLabel}`}
                </span>
              </div>
            </div>

            {/* Canvas Viewport */}
            <div className="relative flex-1 min-h-[280px] sm:min-h-[380px] rounded-xl overflow-hidden border border-white/10 bg-[#07090e] flex items-center justify-center">
              <canvas
                ref={canvasRef}
                width={800}
                height={450}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={finishStroke}
                onPointerCancel={finishStroke}
                className="w-full h-full max-h-[54vh] object-contain cursor-crosshair touch-none"
              />
            </div>

            {showGuide && (
              <div className="p-3.5 rounded-xl bg-emerald-950/30 border border-emerald-500/35 text-xs text-slate-200 flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="font-bold text-emerald-300 flex items-center gap-1.5">
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>Motion Brush User Guide</span>
                  </div>
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    1. Pick <strong>Area 1 (Green)</strong> and paint over the region you want to animate (such as a waterfall).
                    <br />
                    2. Switch to <strong>Draw Track 1 Arrow</strong> and drag a bright green arrow from top to bottom to set flow direction.
                    <br />
                    3. Click <strong>Add Static Area</strong> and brush over any person or landmark to keep them completely still.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  className="text-[11px] text-slate-400 hover:text-white underline shrink-0"
                >
                  Hide
                </button>
              </div>
            )}
          </div>

          {/* RIGHT PANEL: Add Movement Paths (Area 1..6 -> Track 1..6) + Add Static Area */}
          <div className="lg:col-span-4 p-4 space-y-4 bg-[#0b0d13]">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-white">
                  Add Movement Paths
                </h3>
                <span className="text-[11px] font-mono text-slate-400">6 Independent Tracks</span>
              </div>

              <div className="space-y-2">
                {areas.map((area) => {
                  const isSelected = activeAreaIndex === area.areaIndex && toolMode !== 'static';
                  const hasBrush = area.strokes.length > 0;
                  const hasArrow = Boolean(area.arrow);

                  return (
                    <div
                      key={area.areaIndex}
                      className={`p-2.5 rounded-xl border transition-all flex items-center justify-between gap-2 ${
                        isSelected
                          ? 'bg-[#121622] border-white/25'
                          : 'bg-[#07090e] border-white/[0.07] hover:border-white/15'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setActiveAreaIndex(area.areaIndex);
                          if (toolMode === 'static') setToolMode('brush');
                        }}
                        className="flex items-center gap-2.5 text-left flex-1 min-w-0"
                      >
                        <span
                          className="w-3.5 h-3.5 rounded-full shrink-0 border border-white/20"
                          style={{ backgroundColor: area.color }}
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white flex items-center gap-1.5">
                            <span>{area.label}</span>
                            <span className="text-slate-500">→</span>
                            <span style={{ color: area.color }}>{area.trackLabel}</span>
                          </div>
                          <div className="text-[10px] font-mono text-slate-400 truncate">
                            {hasBrush || hasArrow
                              ? `${area.strokes.length} strokes${hasArrow ? ' · Arrow set' : ''}`
                              : 'Click to brush region'}
                          </div>
                        </div>
                      </button>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setActiveAreaIndex(area.areaIndex);
                            setToolMode('arrow');
                          }}
                          className={`px-2 py-1 rounded-lg text-[10px] font-semibold border transition-colors ${
                            isSelected && toolMode === 'arrow'
                              ? 'bg-white text-black border-white font-bold'
                              : 'bg-white/[0.05] text-slate-300 border-white/10 hover:text-white'
                          }`}
                          title={`Draw ${area.trackLabel} arrow`}
                        >
                          Arrow
                        </button>
                        {(hasBrush || hasArrow) && (
                          <button
                            type="button"
                            onClick={() => clearSingleArea(area.areaIndex)}
                            className="w-7 h-7 rounded-lg text-slate-400 hover:text-red-300 hover:bg-white/[0.06] flex items-center justify-center"
                            aria-label={`Clear ${area.label}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Add Static Area Section */}
            <div className="pt-3 border-t border-white/[0.08] space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-white">
                  Add Static Area
                </h3>
                {staticStrokes.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setStaticStrokes([]);
                      pushHistory(areas, []);
                    }}
                    className="text-[11px] text-slate-400 hover:text-red-300"
                  >
                    Clear Static
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => setToolMode('static')}
                className={`w-full p-3 rounded-xl border text-left flex items-center justify-between transition-all ${
                  toolMode === 'static'
                    ? 'bg-slate-200/15 border-slate-300/60'
                    : 'bg-[#07090e] border-white/[0.08] hover:border-white/20'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span className="w-8 h-8 rounded-lg bg-slate-500/20 border border-slate-400/35 text-slate-200 flex items-center justify-center shrink-0">
                    <Snowflake className="w-4 h-4" />
                  </span>
                  <div>
                    <div className="text-xs font-bold text-white">Static Freeze Brush</div>
                    <div className="text-[10px] text-slate-400">
                      Prevent brushed subjects (e.g. standing person) from moving
                    </div>
                  </div>
                </div>
                <span className="text-[10px] font-mono text-slate-300 tabular-nums shrink-0">
                  {staticStrokes.length} {staticStrokes.length === 1 ? 'stroke' : 'strokes'}
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* BOTTOM BAR: Filename, Guide Link, Undo / Redo / Reset, Cancel and Confirm */}
        <div className="px-4 sm:px-5 py-3 border-t border-white/[0.08] bg-[#080a0f] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <span className="text-xs font-mono text-slate-300 truncate max-w-[180px]">
              {activeFileName}
            </span>
            <button
              type="button"
              onClick={() => setShowGuide((v) => !v)}
              className="text-xs font-semibold text-emerald-400 hover:text-emerald-300 flex items-center gap-1 whitespace-nowrap"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Motion Brush User Guide</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleUndo}
              disabled={historyIndex <= 0}
              className="w-9 h-9 rounded-lg bg-white/[0.05] hover:bg-white/[0.12] border border-white/[0.08] text-slate-200 flex items-center justify-center disabled:opacity-35"
              title="Undo"
              aria-label="Undo"
            >
              <Undo2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={historyIndex >= history.length - 1}
              className="w-9 h-9 rounded-lg bg-white/[0.05] hover:bg-white/[0.12] border border-white/[0.08] text-slate-200 flex items-center justify-center disabled:opacity-35"
              title="Redo"
              aria-label="Redo"
            >
              <Redo2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleResetAll}
              className="w-9 h-9 rounded-lg bg-white/[0.05] hover:bg-white/[0.12] border border-white/[0.08] text-slate-200 flex items-center justify-center"
              title="Reset All Masks"
              aria-label="Reset"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-2 ml-auto sm:ml-0">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-semibold text-slate-200 min-h-[38px]"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              className="px-5 py-2 rounded-xl bg-gradient-to-r from-[#4ade80] to-[#22c55e] hover:brightness-110 text-[#04070a] text-xs font-extrabold flex items-center gap-1.5 min-h-[38px]"
            >
              <Check className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>Confirm</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
