import React, { useState } from 'react';
import {
  Sparkles,
  LayoutGrid,
  Code2,
  Video,
  Activity,
  Clapperboard,
  Image as ImageIcon,
  UserCheck,
  Workflow,
  Copy,
  Check,
  ArrowRight,
  User as UserIcon,
  FolderOpen,
} from 'lucide-react';
import { ProductionCapabilitiesPayload, SidebarTab, UserAccountDoc } from '../types';
import type { User } from 'firebase/auth';

export const OmniStudioView: React.FC<{
  onNavigate: (tab: SidebarTab) => void;
  onLaunchInVideoGen: (prompt: string) => void;
}> = ({ onNavigate, onLaunchInVideoGen }) => {
  const [omniPrompt, setOmniPrompt] = useState(
    'Seamless one-take dolly shot following a cyber-street dancer through glowing neon mist, photorealistic reflections, 24fps cinema.'
  );

  return (
    <div className="space-y-6 animate-fadeIn">
      <section className="relative rounded-2xl overflow-hidden border border-white/[0.08] bg-[#0b0d12] p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <div className="text-[11px] font-mono uppercase tracking-wider text-emerald-400">
            JARVAS Omni 3.0 · Multi-Modal Generation
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Omni Does It All
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
            Combine text prompts, reference character portraits, motion clips, and voice audio into unified cinema, avatar, or episodic productions.
          </p>
        </div>

        <img
          src="/src/assets/images/tile_omni_colorful_1796672300838.jpg"
          alt="Omni prism"
          className="w-full lg:w-56 h-36 rounded-xl object-cover border border-white/10 shrink-0"
        />
      </section>

      <section className="rounded-2xl bg-[#0b0d12] border border-white/[0.08] p-5 space-y-4">
        <label className="text-xs font-bold text-white block">Unified Omni Creative Prompt</label>
        <textarea
          rows={4}
          value={omniPrompt}
          onChange={(e) => setOmniPrompt(e.target.value)}
          className="w-full px-4 py-3 text-sm bg-[#050608] border border-white/10 rounded-xl text-white focus:outline-none focus:border-emerald-500/60"
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate('motion_control')}
              className="px-3.5 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs font-semibold text-white"
            >
              Send to Motion Control 3.0
            </button>
            <button
              type="button"
              onClick={() => onNavigate('story_studio')}
              className="px-3.5 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs font-semibold text-white"
            >
              Send to Story Mode
            </button>
          </div>
          <button
            type="button"
            onClick={() => onLaunchInVideoGen(omniPrompt)}
            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#4ade80] to-[#22c55e] text-[#04070a] text-xs font-extrabold flex items-center gap-1.5"
          >
            <Sparkles className="w-4 h-4" />
            <span>Launch in Video Generation</span>
          </button>
        </div>
      </section>
    </div>
  );
};

export const AllToolsDirectoryView: React.FC<{ onNavigate: (tab: SidebarTab) => void }> = ({
  onNavigate,
}) => {
  const tools: Array<{
    tab: SidebarTab;
    title: string;
    desc: string;
    icon: React.ComponentType<{ className?: string }>;
    tag?: string;
  }> = [
    {
      tab: 'motion_control',
      title: 'Motion Control 3.0',
      desc: 'Transfer full-body dance & facial expressions onto any photo with MediaPipe & Wan 2.2.',
      icon: Activity,
      tag: '3.0 Launch',
    },
    {
      tab: 'dance_clone',
      title: 'Dance Clone Studio',
      desc: 'Upload up to 30s dance clips for side-by-side Original vs Clone motion transfer.',
      icon: Sparkles,
      tag: 'Hot',
    },
    {
      tab: 'story_studio',
      title: 'Story Mode Series Studio',
      desc: 'Convert manuscripts into Unreal Engine 5 style Netflix-grade multi-episode series.',
      icon: Clapperboard,
    },
    {
      tab: 'video_gen',
      title: 'Video Generation',
      desc: 'Text-to-Video & Image-to-Video powered by Wan 2.1 / Veo adapters & Gemini prompt enhancement.',
      icon: Video,
    },
    {
      tab: 'image_gen',
      title: 'Image Generation',
      desc: 'Create 35mm concept stills and consistent portrait references.',
      icon: ImageIcon,
    },
    {
      tab: 'ai_avatar',
      title: 'Avatar 2.0',
      desc: 'Turn portrait images + Gemini TTS WAV voices into talking cinema presenters.',
      icon: UserCheck,
    },
    {
      tab: 'canvas',
      title: 'JARVAS Canvas',
      desc: 'Visual agent node workspace chaining prompts, cast, narration, and renders.',
      icon: Workflow,
      tag: 'Agent',
    },
    {
      tab: 'omni',
      title: 'Omni Studio',
      desc: 'Unified multimodal control hub across image, video, audio, and motion.',
      icon: LayoutGrid,
    },
  ];

  return (
    <div className="space-y-5 animate-fadeIn">
      <div className="pb-4 border-b border-white/[0.08]">
        <h2 className="text-xl font-bold text-white flex items-center gap-2">
          <LayoutGrid className="w-5 h-5 text-emerald-400" />
          <span>All JARVAS Creative Tools</span>
        </h2>
        <p className="text-xs text-slate-400 mt-0.5">
          Every studio module inside JARVAS accessible in one click.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {tools.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.tab}
              type="button"
              onClick={() => onNavigate(t.tab)}
              className="p-5 rounded-2xl bg-[#0b0d12] hover:bg-[#11151e] border border-white/[0.08] hover:border-emerald-400/45 text-left transition-all flex flex-col justify-between gap-4"
            >
              <div className="flex items-center justify-between">
                <Icon className="w-5 h-5 text-emerald-400" />
                {t.tag ? (
                  <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 text-[10px] font-mono font-bold">
                    {t.tag}
                  </span>
                ) : (
                  <ArrowRight className="w-4 h-4 text-slate-500" />
                )}
              </div>
              <div>
                <div className="text-sm font-bold text-white">{t.title}</div>
                <p className="text-xs text-slate-400 mt-1 leading-relaxed">{t.desc}</p>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};

export const ApiDeveloperView: React.FC<{ capabilities: ProductionCapabilitiesPayload | null }> = ({
  capabilities,
}) => {
  const [copied, setCopied] = useState(false);

  const pythonSnippet = `import replicate

def generate_dance(image_url, dance_video_url):
    output = replicate.run(
        "wan-video/wan-2.2-animate-animation",
        input={
            "character_image": image_url,
            "video": dance_video_url
        }
    )
    return str(output)`;

  const copyCode = async () => {
    await navigator.clipboard?.writeText(pythonSnippet);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      <div className="pb-4 border-b border-white/[0.08]">
        <h2 className="text-xl font-bold text-white flex items-center gap-2">
          <Code2 className="w-5 h-5 text-emerald-400" />
          <span>JARVAS Developer &amp; Model API</span>
        </h2>
        <p className="text-xs text-slate-400 mt-0.5">
          Server-side endpoints connecting Replicate Wan 2.2 Animate, Fal.ai Wan 2.1, Gemini 4 Hydrogen, and self-hosted ComfyUI.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-4 rounded-xl bg-[#0b0d12] border border-white/[0.08]">
          <div className="text-xs font-mono text-slate-400">Story &amp; Voice Brain</div>
          <div className="text-sm font-bold text-white mt-1">
            {capabilities?.providers?.storyBrain?.configured ? 'Gemini Connected' : 'Check GEMINI_API_KEY'}
          </div>
        </div>
        <div className="p-4 rounded-xl bg-[#0b0d12] border border-white/[0.08]">
          <div className="text-xs font-mono text-slate-400">Replicate Wan 2.2 Animate</div>
          <div className="text-sm font-bold text-white mt-1">
            {capabilities?.providers?.danceTransfer?.wan22Configured ? 'Token Ready' : 'REPLICATE_API_TOKEN Needed'}
          </div>
        </div>
        <div className="p-4 rounded-xl bg-[#0b0d12] border border-white/[0.08]">
          <div className="text-xs font-mono text-slate-400">Fal.ai / Self-Hosted GPU</div>
          <div className="text-sm font-bold text-white mt-1">
            {capabilities?.providers?.danceTransfer?.comfyUiConfigured ? 'ComfyUI Ready' : 'FAL_KEY / COMFYUI_URL'}
          </div>
        </div>
      </div>

      <div className="rounded-2xl bg-[#0b0d12] border border-white/[0.08] overflow-hidden">
        <div className="px-4 py-3 border-b border-white/[0.08] flex items-center justify-between">
          <span className="text-xs font-mono text-emerald-400">wan-video/wan-2.2-animate-animation · Python SDK</span>
          <button
            type="button"
            onClick={copyCode}
            className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-xs text-white flex items-center gap-1"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>
        </div>
        <pre className="p-4 text-xs font-mono text-slate-300 overflow-x-auto">{pythonSnippet}</pre>
      </div>
    </div>
  );
};

export const MySpaceView: React.FC<{
  user: User | null;
  account: UserAccountDoc | null;
  onSignIn: () => void;
  onNavigate: (tab: SidebarTab) => void;
}> = ({ user, account: _account, onSignIn, onNavigate }) => (
  <div className="space-y-5 animate-fadeIn">
    <div className="rounded-2xl bg-[#0b0d12] border border-white/[0.08] p-5 flex items-center justify-between gap-4">
      <div className="flex items-center gap-3">
        {user?.photoURL ? (
          <img src={user.photoURL} alt="User" className="w-12 h-12 rounded-full object-cover border border-white/15" />
        ) : (
          <div className="w-12 h-12 rounded-full bg-white/10 flex items-center justify-center text-emerald-400">
            <UserIcon className="w-5 h-5" />
          </div>
        )}
        <div>
          <div className="text-base font-bold text-white">
            {user ? user.displayName || user.email : 'JARVAS My Space'}
          </div>
          <div className="text-xs font-mono text-emerald-400">
            100% FREE · Unlimited Studio Access
          </div>
        </div>
      </div>

      {!user && (
        <button
          type="button"
          onClick={onSignIn}
          className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#4ade80] to-[#22c55e] text-[#04070a] text-xs font-extrabold"
        >
          Sign In
        </button>
      )}
    </div>

    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
      <button
        type="button"
        onClick={() => onNavigate('assets')}
        className="p-4 rounded-xl bg-[#0b0d12] border border-white/[0.08] text-left space-y-1.5"
      >
        <FolderOpen className="w-4 h-4 text-emerald-400" />
        <div className="text-xs font-bold text-white">My Assets</div>
      </button>
      <button
        type="button"
        onClick={() => onNavigate('projects')}
        className="p-4 rounded-xl bg-[#0b0d12] border border-white/[0.08] text-left space-y-1.5"
      >
        <Clapperboard className="w-4 h-4 text-indigo-400" />
        <div className="text-xs font-bold text-white">My Projects</div>
      </button>
      <button
        type="button"
        onClick={() => onNavigate('motion_control')}
        className="p-4 rounded-xl bg-[#0b0d12] border border-white/[0.08] text-left space-y-1.5"
      >
        <Activity className="w-4 h-4 text-emerald-400" />
        <div className="text-xs font-bold text-white">Motion Control</div>
      </button>
    </div>
  </div>
);
