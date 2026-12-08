import React, { useState } from 'react';
import {
  FolderKanban,
  Users,
  Layers,
  Download,
  Crown,
  Trash2,
  Plus,
  Sparkles,
  Clapperboard,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Clock,
  Image as ImageIcon,
  LogIn,
} from 'lucide-react';
import {
  PlanTier,
  SidebarTab,
  VoiceOption,
} from '../types';
import { useFirebase } from '../contexts/FirebaseContext';
import { fileToDataUrl } from '../utils/apiClient';

export const MyProjectsView: React.FC<{
  onNavigate: (tab: SidebarTab) => void;
}> = ({ onNavigate }) => {
  const { user, projects, deleteStudioProject, signInWithGoogle } = useFirebase();
  const [filterType, setFilterType] = useState<'all' | 'dance' | 'story'>('all');

  const filtered = projects.filter((p) => (filterType === 'all' ? true : p.type === filterType));

  if (!user) {
    return (
      <div className="studio-panel rounded-2xl p-10 text-center space-y-4">
        <FolderKanban className="w-10 h-10 text-indigo-400 mx-auto" />
        <h2 className="text-lg font-bold text-white">Sign In to Access Your Cloud Projects</h2>
        <p className="text-xs text-slate-400 max-w-md mx-auto">
          Sign in with Google to save and sync your AI Dance Studio projects and Story-to-Video series across sessions.
        </p>
        <button
          type="button"
          onClick={signInWithGoogle}
          className="px-5 py-2.5 text-xs font-bold text-white bg-gradient-to-r from-violet-600 to-blue-600 rounded-xl inline-flex items-center gap-2 min-h-[44px]"
        >
          <LogIn className="w-4 h-4" />
          <span>Sign In with Google</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5 animate-fadeIn">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-white/10">
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight">My Projects</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Synced cloud workspace for your Dance Transfer and Story-to-Video projects
          </p>
        </div>

        <div className="flex items-center gap-2">
          {(['all', 'dance', 'story'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setFilterType(t)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg capitalize min-h-[36px] ${
                filterType === t ? 'bg-indigo-600 text-white font-bold' : 'bg-[#10131e] text-slate-400 border border-white/10'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="studio-panel rounded-2xl p-10 text-center space-y-4">
          <FolderKanban className="w-10 h-10 text-indigo-400 mx-auto" />
          <div className="space-y-1">
            <h3 className="text-base font-bold text-white">No Projects Saved Yet</h3>
            <p className="text-xs text-slate-400">
              Generate a story series in AI Story Studio or save a dance setup in AI Dance Studio.
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate('motion_control')}
              className="px-4 py-2 text-xs font-bold text-white bg-violet-600 rounded-xl flex items-center gap-1.5 min-h-[40px]"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Motion Control</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('story_studio')}
              className="px-4 py-2 text-xs font-bold text-white bg-blue-600 rounded-xl flex items-center gap-1.5 min-h-[40px]"
            >
              <Clapperboard className="w-3.5 h-3.5" />
              <span>Story Studio</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((proj) => (
            <div key={proj.id} className="studio-card rounded-2xl p-4 flex flex-col justify-between gap-3 border border-white/10">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-[11px] font-mono text-indigo-300 uppercase">
                  <span>{proj.type === 'dance' ? 'Motion Control' : 'Story Series'}</span>
                  <span className="text-slate-400">{proj.status}</span>
                </div>
                <h3 className="text-sm font-bold text-white">{proj.title}</h3>
                <p className="text-xs text-slate-400 line-clamp-2">{proj.configSummary}</p>
              </div>
              <div className="flex items-center gap-2 pt-2 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => onNavigate(proj.type === 'dance' ? 'motion_control' : 'story_studio')}
                  className="flex-1 py-2 px-3 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-500 rounded-xl"
                >
                  Open in Studio
                </button>
                <button
                  type="button"
                  onClick={() => deleteStudioProject(proj.id)}
                  className="w-9 h-9 rounded-xl bg-white/5 hover:bg-red-950/60 text-slate-400 hover:text-red-300 border border-white/10 flex items-center justify-center"
                  aria-label="Delete project"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const CharacterLibraryView: React.FC = () => {
  const { user, characters, saveCharacter, deleteCharacter, signInWithGoogle } = useFirebase();
  const [name, setName] = useState('');
  const [role, setRole] = useState('Lead Hero');
  const [appearancePrompt, setAppearancePrompt] = useState('');
  const [hairStyle, setHairStyle] = useState('');
  const [outfit, setOutfit] = useState('');
  const [voiceName, setVoiceName] = useState<VoiceOption>('Kore');
  const [referenceImageUrl, setReferenceImageUrl] = useState<string | undefined>();
  const [saving, setSaving] = useState(false);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !appearancePrompt.trim()) return;
    setSaving(true);
    try {
      await saveCharacter({
        name: name.trim(),
        role: role.trim() || 'Character',
        appearancePrompt: appearancePrompt.trim(),
        hairStyle: hairStyle.trim(),
        outfit: outfit.trim(),
        voiceName,
        referenceImageUrl,
      });
      setName('');
      setAppearancePrompt('');
      setHairStyle('');
      setOutfit('');
      setReferenceImageUrl(undefined);
    } finally {
      setSaving(false);
    }
  };

  if (!user) {
    return (
      <div className="studio-panel rounded-2xl p-10 text-center space-y-4">
        <Users className="w-10 h-10 text-violet-400 mx-auto" />
        <h2 className="text-lg font-bold text-white">Sign In to Manage Consistent Character Casts</h2>
        <p className="text-xs text-slate-400 max-w-md mx-auto">
          Store recurring faces, hairstyles, outfits, and assigned voice actors so every episode of your story keeps visual continuity.
        </p>
        <button
          type="button"
          onClick={signInWithGoogle}
          className="px-5 py-2.5 text-xs font-bold text-white bg-gradient-to-r from-violet-600 to-blue-600 rounded-xl inline-flex items-center gap-2 min-h-[44px]"
        >
          <LogIn className="w-4 h-4" />
          <span>Sign In with Google</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fadeIn">
      <div className="pb-4 border-b border-white/10">
        <h2 className="text-xl font-bold text-white tracking-tight">Character Library</h2>
        <p className="text-xs text-slate-400 mt-0.5">
          Consistent faces, hairstyles, outfits, and voice profiles reused automatically across AI Story Studio episodes.
        </p>
      </div>

      {/* Add Character Form */}
      <form onSubmit={handleCreate} className="studio-panel rounded-2xl p-5 space-y-4">
        <div className="text-xs font-mono text-indigo-300 uppercase flex items-center gap-1.5">
          <Plus className="w-3.5 h-3.5" />
          <span>Create Reusable Character Profile</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Character name (e.g. Kael)"
            className="px-3 py-2 text-xs bg-[#090b12] border border-white/10 rounded-xl text-white"
          />
          <input
            type="text"
            value={role}
            onChange={(e) => setRole(e.target.value)}
            placeholder="Role (e.g. Protagonist)"
            className="px-3 py-2 text-xs bg-[#090b12] border border-white/10 rounded-xl text-white"
          />
          <select
            value={voiceName}
            onChange={(e) => setVoiceName(e.target.value as VoiceOption)}
            className="px-3 py-2 text-xs bg-[#090b12] border border-white/10 rounded-xl text-white"
          >
            {(['Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr'] as VoiceOption[]).map((v) => (
              <option key={v} value={v}>Voice: {v}</option>
            ))}
          </select>
        </div>

        <textarea
          required
          rows={2}
          value={appearancePrompt}
          onChange={(e) => setAppearancePrompt(e.target.value)}
          placeholder="Facial appearance, age, build, skin tone, and defining visual traits..."
          className="w-full px-3 py-2 text-xs bg-[#090b12] border border-white/10 rounded-xl text-white"
        />

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
          <input
            type="text"
            value={hairStyle}
            onChange={(e) => setHairStyle(e.target.value)}
            placeholder="Hairstyle (e.g. Short silver undercut)"
            className="px-3 py-2 text-xs bg-[#090b12] border border-white/10 rounded-xl text-white"
          />
          <input
            type="text"
            value={outfit}
            onChange={(e) => setOutfit(e.target.value)}
            placeholder="Signature outfit (e.g. Navy pilot jacket)"
            className="px-3 py-2 text-xs bg-[#090b12] border border-white/10 rounded-xl text-white"
          />
          <label className="px-3 py-2 text-xs font-medium text-slate-200 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-center cursor-pointer">
            {referenceImageUrl ? 'Portrait Selected ✓' : 'Upload Reference Photo'}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (file) setReferenceImageUrl(await fileToDataUrl(file));
              }}
              className="hidden"
            />
          </label>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="px-5 py-2.5 text-xs font-bold text-white bg-gradient-to-r from-violet-600 to-blue-600 rounded-xl min-h-[42px]"
        >
          {saving ? 'Saving...' : 'Save Character to Library'}
        </button>
      </form>

      {/* Saved Characters Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {characters.map((ch) => (
          <div key={ch.id} className="studio-card rounded-2xl p-4 space-y-3 border border-white/10">
            <div className="flex items-start gap-3">
              <div className="w-14 h-14 rounded-xl bg-black border border-white/10 overflow-hidden shrink-0 flex items-center justify-center text-slate-500">
                {ch.referenceImageUrl ? (
                  <img src={ch.referenceImageUrl} alt={ch.name} className="w-full h-full object-cover" />
                ) : (
                  <ImageIcon className="w-5 h-5" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-bold text-white truncate">{ch.name}</div>
                <div className="text-[11px] font-mono text-indigo-300">{ch.role} · Voice: {ch.voiceName}</div>
              </div>
              <button
                type="button"
                onClick={() => deleteCharacter(ch.id)}
                className="w-8 h-8 rounded-lg bg-white/5 hover:bg-red-950/60 text-slate-400 hover:text-red-300 flex items-center justify-center"
                aria-label="Delete character"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">{ch.appearancePrompt}</p>
            <div className="text-[11px] font-mono text-slate-400">
              {ch.hairStyle && <div>Hair: {ch.hairStyle}</div>}
              {ch.outfit && <div>Outfit: {ch.outfit}</div>}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export const RenderQueueView: React.FC = () => {
  const { user, renderJobs, signInWithGoogle } = useFirebase();

  return (
    <div className="space-y-5 animate-fadeIn">
      <div className="pb-4 border-b border-white/10">
        <h2 className="text-xl font-bold text-white tracking-tight flex items-center gap-2">
          <Layers className="w-5 h-5 text-indigo-400" />
          <span>Video Rendering Queue</span>
        </h2>
        <p className="text-xs text-slate-400 mt-0.5">
          Real-time status tracking for Dance Motion Transfer and Story Episode Assembly jobs
        </p>
      </div>

      {!user ? (
        <div className="studio-panel rounded-2xl p-8 text-center space-y-3">
          <p className="text-xs text-slate-400">Sign in with Google to persist and inspect cloud render queue telemetry.</p>
          <button
            type="button"
            onClick={signInWithGoogle}
            className="px-4 py-2 text-xs font-bold text-white bg-indigo-600 rounded-xl"
          >
            Sign In with Google
          </button>
        </div>
      ) : renderJobs.length === 0 ? (
        <div className="studio-panel rounded-2xl p-8 text-center text-xs text-slate-400">
          No active or past rendering jobs in queue yet.
        </div>
      ) : (
        <div className="studio-panel rounded-2xl divide-y divide-white/10">
          {renderJobs.map((job) => (
            <div key={job.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="space-y-1 min-w-0">
                <div className="font-bold text-white flex items-center gap-2">
                  {job.status === 'completed' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  ) : job.status === 'setup_required' ? (
                    <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                  ) : job.status === 'failed' ? (
                    <XCircle className="w-4 h-4 text-red-400 shrink-0" />
                  ) : (
                    <Clock className="w-4 h-4 text-indigo-400 shrink-0" />
                  )}
                  <span className="truncate">{job.title}</span>
                </div>
                <div className="text-[11px] font-mono text-slate-400">
                  {job.module.toUpperCase()} · {job.provider}
                </div>
                {job.errorMessage && (
                  <div className="text-[11px] text-amber-300">{job.errorMessage}</div>
                )}
              </div>
              <div className="text-[11px] font-mono text-indigo-300 tabular-nums whitespace-nowrap">
                {job.status.toUpperCase()} · {job.progress}%
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const DownloadHistoryView: React.FC = () => {
  const { user, downloads } = useFirebase();

  return (
    <div className="space-y-5 animate-fadeIn">
      <div className="pb-4 border-b border-white/10">
        <h2 className="text-xl font-bold text-white tracking-tight flex items-center gap-2">
          <Download className="w-5 h-5 text-indigo-400" />
          <span>Download History</span>
        </h2>
        <p className="text-xs text-slate-400 mt-0.5">
          Audit log of exported dance videos and assembled story episodes
        </p>
      </div>

      {!user ? (
        <div className="studio-panel rounded-2xl p-8 text-center text-xs text-slate-400">
          Sign in with Google to record and view your cloud download history.
        </div>
      ) : downloads.length === 0 ? (
        <div className="studio-panel rounded-2xl p-8 text-center text-xs text-slate-400">
          No downloads logged yet.
        </div>
      ) : (
        <div className="studio-panel rounded-2xl divide-y divide-white/10">
          {downloads.map((dl) => (
            <div key={dl.id} className="p-4 flex items-center justify-between gap-3 text-xs">
              <div>
                <div className="font-bold text-white">{dl.title}</div>
                <div className="text-[11px] font-mono text-slate-400">
                  {dl.module.toUpperCase()} · {dl.format} · {dl.aspectRatio} · {dl.quality}
                </div>
              </div>
              {dl.mediaId && (
                <a
                  href={`/api/media/file/${encodeURIComponent(dl.mediaId)}?download=1`}
                  className="px-3 py-1.5 text-[11px] font-semibold text-indigo-200 bg-indigo-950/60 border border-indigo-500/40 rounded-lg"
                >
                  Re-Download
                </a>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const PricingPlansView: React.FC<{
  onGoToSettings: () => void;
}> = ({ onGoToSettings }) => {
  return (
    <div className="space-y-6 animate-fadeIn">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-white/10">
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight">
            100% FREE — No Subscription Needed
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Every studio tool, Motion Control preset, Motion Brush track, and Story Mode workflow is completely unlocked with zero paywalls, coins, or subscriptions.
          </p>
        </div>
        <button
          type="button"
          onClick={onGoToSettings}
          className="px-4 py-2 text-xs font-semibold text-emerald-200 bg-emerald-950/50 border border-emerald-500/40 rounded-xl"
        >
          Configure Own AI Tokens
        </button>
      </div>

      <div className="rounded-2xl p-6 studio-panel border border-emerald-500/35 space-y-3">
        <div className="text-xs font-mono text-emerald-300 uppercase">Open Access Studio</div>
        <h3 className="text-lg font-bold text-white">Unlimited Free Features Included</h3>
        <ul className="text-xs text-slate-300 grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-white/10">
          <li>All 12 Motion Library Presets Unlocked</li>
          <li>Interactive 6-Track Motion Brush &amp; Static Area Freeze</li>
          <li>Text to Video, Image to Video &amp; Motion Control</li>
          <li>Story Mode Script Breakdown &amp; Multi-Voice Audio</li>
        </ul>
      </div>
    </div>
  );
};
