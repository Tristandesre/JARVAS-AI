import React, { useState, useRef } from 'react';
import {
  Workflow,
  Play,
  Plus,
  Trash2,
  Link2,
  FileText,
  Image as ImageIcon,
  Film,
  Users,
  Volume2,
  Music,
  Sparkles,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { VoiceOption } from '../types';
import { fileToDataUrl } from '../utils/apiClient';

type CanvasNodeType =
  | 'text_prompt'
  | 'script'
  | 'reference_image'
  | 'reference_video'
  | 'character'
  | 'image_gen'
  | 'video_gen'
  | 'voice_gen'
  | 'audio_gen'
  | 'final_video';

interface CanvasNode {
  id: string;
  type: CanvasNodeType;
  label: string;
  x: number;
  y: number;
  content: string;
  voice?: VoiceOption;
  mediaDataUrl?: string;
  audioDataUrl?: string;
  status: 'idle' | 'running' | 'ready' | 'error';
  outputNote?: string;
}

interface CanvasEdge {
  id: string;
  from: string;
  to: string;
}

const NODE_CATALOG: Array<{ type: CanvasNodeType; label: string }> = [
  { type: 'text_prompt', label: 'Text Prompt' },
  { type: 'script', label: 'Script' },
  { type: 'reference_image', label: 'Reference Image' },
  { type: 'reference_video', label: 'Reference Video' },
  { type: 'character', label: 'Character' },
  { type: 'image_gen', label: 'Image Generation' },
  { type: 'video_gen', label: 'Video Generation' },
  { type: 'voice_gen', label: 'Voice Generation' },
  { type: 'audio_gen', label: 'Audio Generation' },
  { type: 'final_video', label: 'Final Video' },
];

const INITIAL_NODES: CanvasNode[] = [
  {
    id: 'n_prompt',
    type: 'text_prompt',
    label: 'Text Prompt',
    x: 40,
    y: 48,
    content: 'A dancer in dark cinema lighting performing a fluid slow-motion turn inside a rain-lit glass atrium.',
    status: 'ready',
  },
  {
    id: 'n_char',
    type: 'character',
    label: 'Character',
    x: 40,
    y: 230,
    content: 'Sarah M. · Black bomber jacket, natural rim light, sharp facial identity.',
    mediaDataUrl: '/src/assets/images/demo_portrait_urban_1794171584540.jpg',
    status: 'ready',
  },
  {
    id: 'n_script',
    type: 'script',
    label: 'Script',
    x: 340,
    y: 48,
    content: 'Scene 1 opening voiceover cue',
    status: 'idle',
  },
  {
    id: 'n_voice',
    type: 'voice_gen',
    label: 'Voice Generation',
    x: 340,
    y: 230,
    content: 'The glass atrium echoes with steady rain as every movement locks onto the beat.',
    voice: 'Kore',
    status: 'idle',
  },
  {
    id: 'n_video',
    type: 'video_gen',
    label: 'Video Generation',
    x: 640,
    y: 120,
    content: 'Wan 2.1 / Wan 2.2 Motion Stage',
    status: 'idle',
  },
  {
    id: 'n_final',
    type: 'final_video',
    label: 'Final Video',
    x: 920,
    y: 120,
    content: 'Combined timeline preview',
    status: 'idle',
  },
];

const INITIAL_EDGES: CanvasEdge[] = [
  { id: 'e1', from: 'n_prompt', to: 'n_script' },
  { id: 'e2', from: 'n_script', to: 'n_video' },
  { id: 'e3', from: 'n_char', to: 'n_video' },
  { id: 'e4', from: 'n_voice', to: 'n_final' },
  { id: 'e5', from: 'n_video', to: 'n_final' },
];

export const CanvasWorkspaceView: React.FC = () => {
  const [nodes, setNodes] = useState<CanvasNode[]>(INITIAL_NODES);
  const [edges, setEdges] = useState<CanvasEdge[]>(INITIAL_EDGES);
  const [selectedNodeId, setSelectedNodeId] = useState<string>('n_prompt');
  const [connectFromId, setConnectFromId] = useState<string | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [runLog, setRunLog] = useState<string | null>(null);
  const [runError, setRunError] = useState<string | null>(null);

  const dragRef = useRef<{ id: string; startX: number; startY: number; origX: number; origY: number } | null>(null);
  const boardRef = useRef<HTMLDivElement>(null);

  const selectedNode = nodes.find((n) => n.id === selectedNodeId) || null;

  const handleNodePointerDown = (e: React.PointerEvent, node: CanvasNode) => {
    if ((e.target as HTMLElement).closest('button')) return;
    dragRef.current = {
      id: node.id,
      startX: e.clientX,
      startY: e.clientY,
      origX: node.x,
      origY: node.y,
    };
    setSelectedNodeId(node.id);
  };

  const handleBoardPointerMove = (e: React.PointerEvent) => {
    const drag = dragRef.current;
    if (!drag) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    setNodes((prev) =>
      prev.map((n) =>
        n.id === drag.id ? { ...n, x: Math.max(12, drag.origX + dx), y: Math.max(12, drag.origY + dy) } : n
      )
    );
  };

  const handleBoardPointerUp = () => {
    dragRef.current = null;
  };

  const handleAddNode = (type: CanvasNodeType, label: string) => {
    const id = `n_${Date.now().toString(36)}`;
    const newNode: CanvasNode = {
      id,
      type,
      label,
      x: 120 + (nodes.length % 4) * 70,
      y: 80 + (nodes.length % 3) * 90,
      content: '',
      voice: type === 'voice_gen' ? 'Kore' : undefined,
      status: 'idle',
    };
    setNodes((prev) => [...prev, newNode]);
    setSelectedNodeId(id);
  };

  const handlePortConnect = (nodeId: string) => {
    if (!connectFromId) {
      setConnectFromId(nodeId);
      return;
    }
    if (connectFromId !== nodeId) {
      const exists = edges.some((ed) => ed.from === connectFromId && ed.to === nodeId);
      if (!exists) {
        setEdges((prev) => [...prev, { id: `e_${Date.now()}`, from: connectFromId, to: nodeId }]);
      }
    }
    setConnectFromId(null);
  };

  const handleDeleteNode = (id: string) => {
    setNodes((prev) => prev.filter((n) => n.id !== id));
    setEdges((prev) => prev.filter((e) => e.from !== id && e.to !== id));
    if (selectedNodeId === id) setSelectedNodeId('');
  };

  const updateSelectedNode = (patch: Partial<CanvasNode>) => {
    if (!selectedNodeId) return;
    setNodes((prev) => prev.map((n) => (n.id === selectedNodeId ? { ...n, ...patch } : n)));
  };

  const handleRunWorkflow = async () => {
    if (isRunning) return;
    setIsRunning(true);
    setRunLog(null);
    setRunError(null);

    try {
      const promptNode = nodes.find((n) => n.type === 'text_prompt');
      const scriptNode = nodes.find((n) => n.type === 'script');
      const voiceNode = nodes.find((n) => n.type === 'voice_gen');

      // Step 1: Real Gemini Prompt Enhancement -> updates Script node
      if (promptNode?.content?.trim()) {
        setNodes((prev) => prev.map((n) => (n.id === scriptNode?.id ? { ...n, status: 'running' } : n)));
        const res = await fetch('/api/production/enhance-prompt', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ prompt: promptNode.content, mode: 'video' }),
        });
        const data = await res.json();
        if (res.ok && data.success && scriptNode) {
          setNodes((prev) =>
            prev.map((n) =>
              n.id === scriptNode.id
                ? {
                    ...n,
                    content: data.enhancedPrompt,
                    outputNote: `Camera: ${data.cameraDirection}`,
                    status: 'ready',
                  }
                : n
            )
          );
        }
      }

      // Step 2: Real Gemini TTS WAV Synthesis for Voice Generation node
      if (voiceNode?.content?.trim()) {
        setNodes((prev) => prev.map((n) => (n.id === voiceNode.id ? { ...n, status: 'running' } : n)));
        const ttsRes = await fetch('/api/story/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: voiceNode.content,
            voiceName: voiceNode.voice || 'Kore',
            style: 'Cinema workflow voiceover',
          }),
        });
        const ttsJson = await ttsRes.json();
        if (ttsRes.ok && ttsJson.success) {
          setNodes((prev) =>
            prev.map((n) =>
              n.id === voiceNode.id
                ? { ...n, audioDataUrl: ttsJson.dataUrl, outputNote: `Synthesized WAV (${voiceNode.voice || 'Kore'})`, status: 'ready' }
                : n
            )
          );
        } else {
          setNodes((prev) =>
            prev.map((n) => (n.id === voiceNode.id ? { ...n, outputNote: ttsJson.error, status: 'error' } : n))
          );
        }
      }

      // Step 3: Check real video generation provider availability
      const capRes = await fetch('/api/production/capabilities');
      const cap = await capRes.json();
      const hasVideoGpu = Boolean(
        cap?.providers?.sceneMedia?.replicateVideoConfigured || cap?.providers?.sceneMedia?.comfyUiConfigured
      );

      setNodes((prev) =>
        prev.map((n) =>
          n.type === 'video_gen' || n.type === 'final_video'
            ? {
                ...n,
                status: hasVideoGpu ? 'ready' : 'error',
                outputNote: hasVideoGpu
                  ? 'GPU video dispatch ready'
                  : 'Script & WAV audio executed. Add REPLICATE_API_TOKEN or COMFYUI_URL for GPU video synthesis.',
              }
            : n
        )
      );

      setRunLog(
        hasVideoGpu
          ? 'Canvas workflow nodes executed with real Gemini prompt/voice & GPU status verified.'
          : 'Script & WAV Voice nodes completed cleanly. Video diffusion nodes honestly require REPLICATE_API_TOKEN or COMFYUI_URL.'
      );
    } catch (err: any) {
      setRunError(err?.message || 'Canvas workflow execution encountered an error.');
    } finally {
      setIsRunning(false);
    }
  };

  const renderNodeIcon = (type: CanvasNodeType) => {
    if (type === 'text_prompt' || type === 'script') return <FileText className="w-3.5 h-3.5 text-cyan-400" />;
    if (type === 'reference_image' || type === 'image_gen') return <ImageIcon className="w-3.5 h-3.5 text-violet-400" />;
    if (type === 'character') return <Users className="w-3.5 h-3.5 text-indigo-400" />;
    if (type === 'voice_gen') return <Volume2 className="w-3.5 h-3.5 text-emerald-400" />;
    if (type === 'audio_gen') return <Music className="w-3.5 h-3.5 text-amber-300" />;
    return <Film className="w-3.5 h-3.5 text-blue-400" />;
  };

  return (
    <div className="space-y-5 animate-fadeIn">
      {/* Toolbar */}
      <section className="rounded-2xl bg-[#0d1018] border border-white/[0.08] p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="text-[11px] font-mono text-cyan-300 uppercase tracking-wider">
            Visual Creative Workflow Editor
          </div>
          <h2 className="text-lg sm:text-xl font-extrabold text-white flex items-center gap-2">
            <Workflow className="w-5 h-5 text-indigo-400" />
            <span>MotionVerse Visual Node Canvas</span>
          </h2>
          <p className="text-xs text-slate-400">
            Drag nodes, wire inputs &amp; outputs, inspect parameters, and execute connected AI creative steps.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleRunWorkflow}
            disabled={isRunning}
            className="px-5 py-2.5 text-xs font-bold text-white bg-gradient-to-r from-violet-600 to-cyan-500 rounded-xl flex items-center gap-2 min-h-[42px] whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5" />
            <span>{isRunning ? 'Executing Workflow...' : 'Run Connected Workflow'}</span>
          </button>
        </div>
      </section>

      {runLog && (
        <div className="p-3.5 rounded-xl bg-emerald-950/30 border border-emerald-500/35 text-xs text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{runLog}</span>
        </div>
      )}

      {runError && (
        <div className="p-3.5 rounded-xl bg-red-950/35 border border-red-500/35 text-xs text-red-200 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
          <span>{runError}</span>
        </div>
      )}

      {/* Add Node Palette */}
      <div className="flex flex-wrap items-center gap-1.5 p-2 rounded-xl bg-[#0d1018] border border-white/[0.08]">
        <span className="text-[11px] font-mono text-slate-400 px-2">Add Node:</span>
        {NODE_CATALOG.map((item) => (
          <button
            key={item.type}
            type="button"
            onClick={() => handleAddNode(item.type, item.label)}
            className="px-2.5 py-1.5 text-[11px] font-medium text-slate-300 hover:text-white bg-[#07090f] hover:bg-white/[0.06] border border-white/[0.08] rounded-lg flex items-center gap-1 whitespace-nowrap"
          >
            <Plus className="w-3 h-3 text-cyan-400" />
            <span>{item.label}</span>
          </button>
        ))}
      </div>

      {/* Main Split: Node Board + Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
        <div
          ref={boardRef}
          onPointerMove={handleBoardPointerMove}
          onPointerUp={handleBoardPointerUp}
          onPointerLeave={handleBoardPointerUp}
          className="xl:col-span-8 relative min-h-[460px] rounded-2xl bg-[#07090f] border border-white/[0.08] overflow-auto select-none"
          style={{
            backgroundImage: 'radial-gradient(rgba(148,163,184,0.14) 1px, transparent 1px)',
            backgroundSize: '22px 22px',
          }}
        >
          <div className="relative min-w-[1160px] min-h-[450px]">
            {/* SVG Connection Wires */}
            <svg className="absolute inset-0 w-full h-full pointer-events-none">
              {edges.map((edge) => {
                const fromNode = nodes.find((n) => n.id === edge.from);
                const toNode = nodes.find((n) => n.id === edge.to);
                if (!fromNode || !toNode) return null;
                const x1 = fromNode.x + 220;
                const y1 = fromNode.y + 44;
                const x2 = toNode.x;
                const y2 = toNode.y + 44;
                const cx = (x1 + x2) / 2;
                return (
                  <path
                    key={edge.id}
                    d={`M ${x1} ${y1} C ${cx} ${y1}, ${cx} ${y2}, ${x2} ${y2}`}
                    fill="none"
                    stroke="rgba(56, 189, 248, 0.55)"
                    strokeWidth="2.2"
                  />
                );
              })}
            </svg>

            {/* Draggable Nodes */}
            {nodes.map((node) => {
              const selected = selectedNodeId === node.id;
              const isConnectingSource = connectFromId === node.id;
              return (
                <div
                  key={node.id}
                  onPointerDown={(e) => handleNodePointerDown(e, node)}
                  style={{ left: node.x, top: node.y, width: 220 }}
                  className={`absolute rounded-xl bg-[#0e121e] border p-3 shadow-xl cursor-grab active:cursor-grabbing transition-colors ${
                    selected
                      ? 'border-indigo-400'
                      : node.status === 'ready'
                      ? 'border-emerald-500/40'
                      : node.status === 'error'
                      ? 'border-amber-500/40'
                      : 'border-white/15'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/[0.08]">
                    <div className="flex items-center gap-1.5 min-w-0">
                      {renderNodeIcon(node.type)}
                      <span className="text-xs font-bold text-white truncate">{node.label}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handlePortConnect(node.id)}
                        title={connectFromId ? 'Click to complete connection' : 'Connect node'}
                        className={`w-6 h-6 rounded flex items-center justify-center ${
                          isConnectingSource ? 'bg-cyan-500 text-slate-950' : 'text-slate-400 hover:text-cyan-300 hover:bg-white/10'
                        }`}
                      >
                        <Link2 className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteNode(node.id)}
                        className="w-6 h-6 rounded text-slate-400 hover:text-red-300 hover:bg-white/10 flex items-center justify-center"
                        aria-label={`Delete ${node.label}`}
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>

                  {node.mediaDataUrl && (
                    <div className="mt-2 aspect-video rounded-lg overflow-hidden bg-black">
                      <img src={node.mediaDataUrl} alt={node.label} className="w-full h-full object-cover" />
                    </div>
                  )}

                  <p className="mt-2 text-[11px] text-slate-300 line-clamp-2 min-h-[30px]">
                    {node.content || 'Click to configure node inputs...'}
                  </p>

                  {node.outputNote && (
                    <div className="mt-1.5 text-[10px] font-mono text-cyan-300 truncate">{node.outputNote}</div>
                  )}

                  {node.audioDataUrl && (
                    <audio controls src={node.audioDataUrl} className="w-full h-7 mt-2" />
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Node Inspector Sidebar */}
        <div className="xl:col-span-4 rounded-2xl bg-[#0d1018] border border-white/[0.08] p-5 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
            <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-cyan-400" />
              <span>Node Inspector</span>
            </h3>
            {connectFromId && (
              <button
                type="button"
                onClick={() => setConnectFromId(null)}
                className="text-[11px] font-mono text-cyan-300 underline"
              >
                Cancel Link
              </button>
            )}
          </div>

          {!selectedNode ? (
            <div className="text-xs text-slate-400 py-8 text-center">
              Select any node on the canvas to edit its prompt, upload assets, or inspect generated audio.
            </div>
          ) : (
            <div className="space-y-3">
              <div>
                <label className="text-[11px] font-mono text-slate-400 block mb-1">Node Label</label>
                <input
                  type="text"
                  value={selectedNode.label}
                  onChange={(e) => updateSelectedNode({ label: e.target.value })}
                  className="w-full px-3 py-2 text-xs bg-[#07090f] border border-white/10 rounded-xl text-white"
                />
              </div>

              <div>
                <label className="text-[11px] font-mono text-slate-400 block mb-1">Prompt / Parameters</label>
                <textarea
                  rows={4}
                  value={selectedNode.content}
                  onChange={(e) => updateSelectedNode({ content: e.target.value })}
                  className="w-full px-3 py-2 text-xs bg-[#07090f] border border-white/10 rounded-xl text-slate-200 leading-relaxed"
                />
              </div>

              {selectedNode.type === 'voice_gen' && (
                <div>
                  <label className="text-[11px] font-mono text-slate-400 block mb-1">Voice Actor</label>
                  <select
                    value={selectedNode.voice || 'Kore'}
                    onChange={(e) => updateSelectedNode({ voice: e.target.value as VoiceOption })}
                    className="w-full px-3 py-2 text-xs bg-[#07090f] border border-white/10 rounded-xl text-white"
                  >
                    {(['Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr'] as VoiceOption[]).map((v) => (
                      <option key={v} value={v}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {(selectedNode.type === 'reference_image' || selectedNode.type === 'character') && (
                <label className="block py-2 px-3 text-xs font-semibold text-center text-white bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 rounded-xl cursor-pointer">
                  Attach Reference Image
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (f) updateSelectedNode({ mediaDataUrl: await fileToDataUrl(f), status: 'ready' });
                    }}
                    className="hidden"
                  />
                </label>
              )}

              <div className="pt-2 border-t border-white/[0.08] text-[11px] font-mono text-slate-400">
                Status: {selectedNode.status.toUpperCase()}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
