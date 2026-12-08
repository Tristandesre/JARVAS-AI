import React from 'react';
import { X, Cpu, Shield, Zap, Camera, Smile, Hand, Lock, Server } from 'lucide-react';

interface ArchitectureSpecsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ArchitectureSpecsModal: React.FC<ArchitectureSpecsModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fadeIn">
      <div className="glass-panel w-full max-w-3xl rounded-2xl p-6 border border-purple-500/30 bg-[#090b14] shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-4 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-purple-500/20 border border-purple-500/40 flex items-center justify-center text-purple-400">
              <Cpu className="w-5 h-5 text-cyan-400" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-white tracking-wide font-sans">
                  DanceMotion AI Open-Source Motion Transfer Stack
                </h3>
              </div>
              <p className="text-xs text-slate-400 font-mono">
                Wan 2.2 Animate + MimicMotion + DWPose + Multi-Platform Reels Publishing
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-5 space-y-6 text-sm text-slate-300">
          <div className="p-4 rounded-xl border border-emerald-500/30 bg-emerald-950/20 flex items-start gap-3">
            <Lock className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <h4 className="text-xs font-bold text-emerald-300 uppercase tracking-wider font-mono">
                Honest Open-Source Execution &amp; Encrypted OAuth Security
              </h4>
              <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                DanceMotion AI executes real human motion transfer without paid proprietary video APIs and never simulates fake generation outputs. OAuth tokens for TikTok, Instagram, and Facebook are encrypted at rest with AES-256-GCM and generated videos are served from controlled server storage via signed URLs.
              </p>
            </div>
          </div>

          <div>
            <h4 className="text-xs font-bold text-cyan-400 uppercase tracking-wider font-mono mb-2 flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5" />
              <span>Dance Movement Copying Architecture</span>
            </h4>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="p-3.5 rounded-xl border border-slate-800 bg-slate-900/60">
                <div className="text-xs font-bold text-white flex items-center gap-1.5 mb-1 font-mono">
                  <Camera className="w-4 h-4 text-cyan-400" />
                  <span>1. Wan 2.2 Animate</span>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Runs open-source <code className="text-cyan-300">wan-video/wan-2.2-animate-animation</code> using the target full-body person photo and reference dance video.
                </p>
              </div>

              <div className="p-3.5 rounded-xl border border-slate-800 bg-slate-900/60">
                <div className="text-xs font-bold text-white flex items-center gap-1.5 mb-1 font-mono">
                  <Smile className="w-4 h-4 text-purple-400" />
                  <span>2. Facial Identity &amp; Clothing Lock</span>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Preserves the person&apos;s face, hairstyle, skin tone, and outfit geometry while transferring rhythm, expressions, and head motion.
                </p>
              </div>

              <div className="p-3.5 rounded-xl border border-slate-800 bg-slate-900/60">
                <div className="text-xs font-bold text-white flex items-center gap-1.5 mb-1 font-mono">
                  <Hand className="w-4 h-4 text-pink-400" />
                  <span>3. DWPose Full-Body &amp; Hands</span>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Extracts 33-point full-body kinematics and 21-point hand joints for self-hosted ComfyUI + MimicMotion pipelines.
                </p>
              </div>

              <div className="p-3.5 rounded-xl border border-slate-800 bg-slate-900/60">
                <div className="text-xs font-bold text-white flex items-center gap-1.5 mb-1 font-mono">
                  <Shield className="w-4 h-4 text-emerald-400" />
                  <span>4. Vertical 9:16 Reels Pipeline</span>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Outputs vertical 9:16 MP4 files validated against TikTok Content Posting API, Instagram Reels, and Facebook Page Reels limits.
                </p>
              </div>
            </div>
          </div>

          <div className="p-4 rounded-xl border border-purple-500/30 bg-purple-950/20">
            <h4 className="text-xs font-bold text-purple-300 uppercase tracking-wider font-mono mb-1.5 flex items-center gap-1.5">
              <Server className="w-3.5 h-3.5" />
              <span>Self-Hosted GPU Hardware Requirements</span>
            </h4>
            <ul className="text-xs text-slate-400 space-y-1.5 list-disc list-inside">
              <li><strong>Wan 2.2 Animate (Replicate)</strong>: Requires <code className="text-cyan-300">REPLICATE_API_TOKEN</code> in backend environment.</li>
              <li><strong>Self-Hosted MimicMotion (ComfyUI)</strong>: Requires NVIDIA CUDA GPU (&ge; 12GB VRAM; 24GB recommended for 1080p), ComfyUI-MimicMotionWrapper, DWPose, and <code className="text-cyan-300">COMFYUI_URL</code>.</li>
            </ul>
          </div>
        </div>

        <div className="mt-6 pt-4 border-t border-slate-800 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-white bg-purple-600 hover:bg-purple-500 rounded-lg transition-colors"
          >
            Close Specs
          </button>
        </div>
      </div>
    </div>
  );
};
