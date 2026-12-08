import React, { useState, useRef } from 'react';
import {
  Clapperboard,
  Sparkles,
  Upload,
  FileText,
  Users,
  Volume2,
  ArrowUp,
  ArrowDown,
  RefreshCw,
  Film,
  Download,
  Send,
  AlertCircle,
  CheckCircle2,
  Image as ImageIcon,
  Save,
  BookOpen,
} from 'lucide-react';
import {
  ANIMATION_STYLES,
  CharacterProfile,
  STORY_GENRES,
  StoryEpisode,
  StoryProjectRecord,
  StoryScene,
  VaultMediaItem,
  VoiceOption,
} from '../types';
import { useFirebase } from '../contexts/FirebaseContext';
import { apiFetch, fileToDataUrl } from '../utils/apiClient';
import { composeStoryEpisodeVideo } from '../utils/episodeComposer';

interface StoryStudioViewProps {
  onRefreshVault: () => Promise<void> | void;
  onOpenPublishModal: (mediaItem: VaultMediaItem) => void;
}

const VOICES: Array<{ id: VoiceOption; label: string }> = [
  { id: 'Kore', label: 'Kore · Warm Narrative' },
  { id: 'Puck', label: 'Puck · Energetic Young' },
  { id: 'Charon', label: 'Charon · Deep Cinematic' },
  { id: 'Fenrir', label: 'Fenrir · Dramatic Gravitas' },
  { id: 'Zephyr', label: 'Zephyr · Clear Studio' },
];

const LANGUAGES = ['English', 'Spanish', 'French', 'Japanese', 'Korean', 'Swahili', 'Luganda', 'Hindi'];
const DURATIONS = [0.5, 1, 3, 5, 10, 15];

const SAMPLE_STORY = `In a rain-lashed neon metropolis suspended above storm clouds, courier Kael uncovers a quantum brass compass pointing toward submerged obsidian vaults. Joined by tactical engineer Lyra, Kael races through hovering transit canyons before the Iron Syndicate captures the city core.`;

export const StoryStudioView: React.FC<StoryStudioViewProps> = ({
  onRefreshVault,
  onOpenPublishModal,
}) => {
  const {
    user,
    characters: libraryCharacters,
    storyProjects,
    saveCharacter,
    saveStudioProject,
    createStoryWithEpisodes,
    loadStoryEpisodes,
    updateStoryEpisode,
    createRenderJob,
    updateRenderJob,
    logDownloadRecord,
    signInWithGoogle,
  } = useFirebase();

  // Config state
  const [title, setTitle] = useState('The Brass Compass of Aetheria');
  const [storyText, setStoryText] = useState(SAMPLE_STORY);
  const [genre, setGenre] = useState<string>('Science Fiction');
  const [animationStyle, setAnimationStyle] = useState<string>('Unreal Engine 5 Ultra-Realistic Cinema');
  const [episodeDurationMin, setEpisodeDurationMin] = useState<number>(1);
  const [episodeCount, setEpisodeCount] = useState<number>(3);
  const [language, setLanguage] = useState<string>('English');
  const [narrationVoice, setNarrationVoice] = useState<VoiceOption>('Kore');
  const [aspectRatio, setAspectRatio] = useState<'9:16' | '16:9' | '1:1'>('16:9');
  const [quality, setQuality] = useState<'720p' | '1080p'>('1080p');

  // Active series workspace state
  const [activeStoryId, setActiveStoryId] = useState<string | null>(null);
  const [synopsis, setSynopsis] = useState<string>('');
  const [locations, setLocations] = useState<string[]>([]);
  const [cast, setCast] = useState<CharacterProfile[]>([]);
  const [episodes, setEpisodes] = useState<StoryEpisode[]>([]);
  const [selectedEpisodeIdx, setSelectedEpisodeIdx] = useState<number>(0);

  // Loading & UI notices
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [busySceneKey, setBusySceneKey] = useState<string | null>(null);
  const [isComposing, setIsComposing] = useState(false);
  const [composeProgress, setComposeProgress] = useState({ percent: 0, label: '' });
  const [statusError, setStatusError] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [assembledVideo, setAssembledVideo] = useState<{
    objectUrl: string;
    title: string;
    durationSec: number;
    vaultItem?: VaultMediaItem;
  } | null>(null);

  const docUploadRef = useRef<HTMLInputElement>(null);
  const [selectedSceneNumber, setSelectedSceneNumber] = useState<number>(1);
  const sceneRefs = useRef<Record<number, HTMLDivElement | null>>({});

  const handleUploadStoryDoc = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      setStoryText(text.slice(0, 24000));
      if (!title.trim() || title === 'The Brass Compass of Aetheria') {
        setTitle(file.name.replace(/\.[^.]+$/, ''));
      }
      setStatusError(null);
      setStatusNotice(`Loaded "${file.name}" (${text.length} characters).`);
    } catch (err: any) {
      setStatusError(err?.message || 'Unable to read uploaded document.');
    } finally {
      if (docUploadRef.current) docUploadRef.current.value = '';
    }
  };

  const handleAnalyzeAndPlan = async () => {
    if (isAnalyzing) return;
    setStatusError(null);
    setStatusNotice(null);
    setIsAnalyzing(true);

    try {
      const res = await fetch('/api/story/analyze-plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          storyText,
          genre,
          animationStyle,
          episodeDurationMin,
          episodeCount,
          language,
          narrationVoice,
          existingCharacters: libraryCharacters,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Story breakdown failed.');
      }

      const plan = data.plan;
      const finalTitle = plan.storyTitle || title || 'Untitled Series';
      setTitle(finalTitle);
      setSynopsis(plan.synopsis || '');
      setLocations(Array.isArray(plan.locations) ? plan.locations : []);

      const mappedCast: CharacterProfile[] = (plan.characters || []).map((c: any, idx: number) => {
        const matchedLib = libraryCharacters.find(
          (lc) => lc.name.toLowerCase() === String(c.name || '').toLowerCase()
        );
        return {
          id: matchedLib?.id || `local_char_${idx}_${Date.now()}`,
          name: c.name,
          role: c.role || 'Main Character',
          appearancePrompt: c.appearancePrompt || '',
          hairStyle: c.hairStyle || '',
          outfit: c.outfit || '',
          voiceName: (c.voiceName as VoiceOption) || narrationVoice,
          referenceImageUrl: matchedLib?.referenceImageUrl,
        };
      });

      const mappedEpisodes: StoryEpisode[] = (plan.episodes || []).map((ep: any, idx: number) => ({
        id: `local_ep_${idx + 1}_${Date.now()}`,
        storyId: activeStoryId || 'draft',
        episodeNumber: ep.episodeNumber || idx + 1,
        title: ep.title || `Episode ${idx + 1}`,
        description: ep.description || '',
        openingNote: ep.openingNote || '',
        closingNote: ep.closingNote || '',
        cliffhanger: ep.cliffhanger || '',
        musicMood: ep.musicMood || genre,
        scenes: Array.isArray(ep.scenes) ? ep.scenes : [],
        status: 'scripted',
      }));

      setCast(mappedCast);
      setEpisodes(mappedEpisodes);
      setSelectedEpisodeIdx(0);

      // Persist into Firebase Firestore if authenticated
      if (user) {
        const savedCharIds: string[] = [];
        for (const ch of mappedCast) {
          const existing = libraryCharacters.find(
            (lc) => lc.name.toLowerCase() === ch.name.toLowerCase()
          );
          if (existing) {
            savedCharIds.push(existing.id);
          } else {
            const newId = await saveCharacter({
              name: ch.name,
              role: ch.role,
              appearancePrompt: ch.appearancePrompt,
              hairStyle: ch.hairStyle,
              outfit: ch.outfit,
              voiceName: ch.voiceName,
              referenceImageUrl: ch.referenceImageUrl,
            });
            if (newId) savedCharIds.push(newId);
          }
        }

        const saved = await createStoryWithEpisodes(
          {
            title: finalTitle,
            genre,
            animationStyle,
            episodeDurationMin,
            episodeCount: mappedEpisodes.length,
            language,
            narrationVoice,
            aspectRatio,
            quality,
            storyText,
            synopsis: plan.synopsis || '',
            locations: Array.isArray(plan.locations) ? plan.locations : [],
            characterIds: savedCharIds,
            status: 'planned',
          },
          mappedEpisodes.map(({ id: _id, storyId: _sid, ...rest }) => rest)
        );

        if (saved) {
          setActiveStoryId(saved.storyId);
          setEpisodes(saved.episodes);
          await saveStudioProject({
            type: 'story',
            title: finalTitle,
            status: 'active',
            configSummary: `${genre} · ${animationStyle} · ${mappedEpisodes.length} Episodes (${episodeDurationMin}m)`,
          });
          setStatusNotice(`Saved "${finalTitle}" with ${mappedEpisodes.length} episodes & ${mappedCast.length} characters to Firebase.`);
        }
      } else {
        setStatusNotice(`Generated ${mappedEpisodes.length} episodes & ${mappedCast.length} consistent characters. Sign in with Google anytime to save to cloud.`);
      }
    } catch (err: any) {
      setStatusError(err?.message || 'Unable to generate story breakdown.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleLoadSavedStory = async (story: StoryProjectRecord) => {
    setStatusError(null);
    setStatusNotice(null);
    try {
      const eps = await loadStoryEpisodes(story.id);
      setActiveStoryId(story.id);
      setTitle(story.title);
      setGenre(story.genre);
      setAnimationStyle(story.animationStyle);
      setEpisodeDurationMin(story.episodeDurationMin);
      setEpisodeCount(story.episodeCount);
      setLanguage(story.language);
      setNarrationVoice(story.narrationVoice);
      setAspectRatio(story.aspectRatio);
      setQuality(story.quality);
      setStoryText(story.storyText);
      setSynopsis(story.synopsis);
      setLocations(story.locations || []);
      setEpisodes(eps);
      setSelectedEpisodeIdx(0);
      const linkedChars = libraryCharacters.filter((c) => story.characterIds?.includes(c.id));
      setCast(linkedChars.length > 0 ? linkedChars : libraryCharacters.slice(0, 6));
      setStatusNotice(`Loaded "${story.title}" (${eps.length} episodes) from Firebase.`);
    } catch (err: any) {
      setStatusError(err?.message || 'Could not load story episodes.');
    }
  };

  const activeEpisode = episodes[selectedEpisodeIdx] || null;

  const updateActiveEpisodeLocal = async (updater: (ep: StoryEpisode) => StoryEpisode, persist = false) => {
    if (!activeEpisode) return;
    const updated = updater(activeEpisode);
    setEpisodes((prev) => prev.map((ep, idx) => (idx === selectedEpisodeIdx ? updated : ep)));
    if (persist && user && activeStoryId && !activeEpisode.id.startsWith('local_')) {
      await updateStoryEpisode(activeStoryId, activeEpisode.id, {
        title: updated.title,
        description: updated.description,
        openingNote: updated.openingNote,
        closingNote: updated.closingNote,
        cliffhanger: updated.cliffhanger,
        musicMood: updated.musicMood,
        scenes: updated.scenes,
        status: updated.status,
      });
    }
  };

  const handleMoveScene = (sceneIdx: number, direction: -1 | 1) => {
    if (!activeEpisode) return;
    const target = sceneIdx + direction;
    if (target < 0 || target >= activeEpisode.scenes.length) return;
    const nextScenes = [...activeEpisode.scenes];
    const [moved] = nextScenes.splice(sceneIdx, 1);
    nextScenes.splice(target, 0, moved);
    const renumbered = nextScenes.map((s, i) => ({ ...s, sceneNumber: i + 1 }));
    updateActiveEpisodeLocal((ep) => ({ ...ep, scenes: renumbered }), true);
  };

  const handleUpdateSceneField = (sceneIdx: number, patch: Partial<StoryScene>) => {
    updateActiveEpisodeLocal((ep) => ({
      ...ep,
      scenes: ep.scenes.map((s, idx) => (idx === sceneIdx ? { ...s, ...patch } : s)),
    }));
  };

  const handleRegenerateScene = async (sceneIdx: number) => {
    if (!activeEpisode) return;
    const scene = activeEpisode.scenes[sceneIdx];
    const key = `regen_${sceneIdx}`;
    setBusySceneKey(key);
    setStatusError(null);
    try {
      const res = await fetch('/api/story/regenerate-scene', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          storyTitle: title,
          genre,
          animationStyle,
          language,
          characters: cast,
          scene,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Scene rewrite failed.');
      await updateActiveEpisodeLocal(
        (ep) => ({
          ...ep,
          scenes: ep.scenes.map((s, i) => (i === sceneIdx ? { ...s, ...data.scene } : s)),
        }),
        true
      );
      setStatusNotice(`Regenerated Scene ${scene.sceneNumber} script & visual direction.`);
    } catch (err: any) {
      setStatusError(err?.message || 'Scene rewrite failed.');
    } finally {
      setBusySceneKey(null);
    }
  };

  const handleGenerateSceneVoice = async (sceneIdx: number) => {
    if (!activeEpisode) return;
    const scene = activeEpisode.scenes[sceneIdx];
    const key = `tts_${sceneIdx}`;
    setBusySceneKey(key);
    setStatusError(null);
    try {
      const combinedSpeech = scene.dialogueLine
        ? `${scene.narrationText} ${scene.dialogueSpeaker} says: ${scene.dialogueLine}`
        : scene.narrationText;

      const matchedChar = cast.find(
        (c) => c.name.toLowerCase() === (scene.dialogueSpeaker || '').toLowerCase()
      );
      const voice = matchedChar?.voiceName || narrationVoice;

      const res = await fetch('/api/story/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: combinedSpeech,
          voiceName: voice,
          style: `${genre} ${animationStyle} narrator`,
          mode: 'single',
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'TTS failed.');

      handleUpdateSceneField(sceneIdx, { audioDataUrl: data.dataUrl });
      setStatusNotice(`Synthesized real WAV voice audio for Scene ${scene.sceneNumber} (${voice}).`);
    } catch (err: any) {
      setStatusError(err?.message || 'Voice synthesis failed.');
    } finally {
      setBusySceneKey(null);
    }
  };

  const handleGenerateAllVoices = async () => {
    if (!activeEpisode) return;
    setStatusError(null);
    setBusySceneKey('all_voices');
    try {
      const nextScenes = [...activeEpisode.scenes];
      for (let i = 0; i < nextScenes.length; i++) {
        const sc = nextScenes[i];
        const text = sc.dialogueLine ? `${sc.narrationText} ${sc.dialogueLine}` : sc.narrationText;
        const matchedChar = cast.find(
          (c) => c.name.toLowerCase() === (sc.dialogueSpeaker || '').toLowerCase()
        );
        const res = await fetch('/api/story/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text,
            voiceName: matchedChar?.voiceName || narrationVoice,
            style: `${genre} cinematic narration`,
          }),
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error(data.error || `Failed on scene ${sc.sceneNumber}`);
        }
        nextScenes[i] = { ...sc, audioDataUrl: data.dataUrl };
      }
      await updateActiveEpisodeLocal((ep) => ({ ...ep, scenes: nextScenes, status: 'audio_ready' }), true);
      setStatusNotice(`Generated real Gemini WAV voice audio for all ${nextScenes.length} scenes!`);
    } catch (err: any) {
      setStatusError(err?.message || 'Batch TTS generation failed.');
    } finally {
      setBusySceneKey(null);
    }
  };

  const handleGenerateFullSeriesVoices = async () => {
    if (episodes.length === 0) return;
    setStatusError(null);
    setBusySceneKey('full_series');
    try {
      const updatedEpisodes: StoryEpisode[] = [];
      for (const ep of episodes) {
        const nextScenes = [...ep.scenes];
        for (let i = 0; i < nextScenes.length; i++) {
          const sc = nextScenes[i];
          if (sc.audioDataUrl) continue;
          const text = sc.dialogueLine ? `${sc.narrationText} ${sc.dialogueLine}` : sc.narrationText;
          const matchedChar = cast.find(
            (c) => c.name.toLowerCase() === (sc.dialogueSpeaker || '').toLowerCase()
          );
          const res = await fetch('/api/story/tts', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              text,
              voiceName: matchedChar?.voiceName || narrationVoice,
              style: `${genre} Unreal Engine 5 cinematic narration`,
            }),
          });
          const data = await res.json();
          if (!res.ok || !data.success) {
            throw new Error(data.error || `Series audio failed on Ep ${ep.episodeNumber} Scene ${sc.sceneNumber}`);
          }
          nextScenes[i] = { ...sc, audioDataUrl: data.dataUrl };
        }
        updatedEpisodes.push({ ...ep, scenes: nextScenes, status: 'audio_ready' });
      }
      setEpisodes(updatedEpisodes);
      setStatusNotice(`Generated full-series WAV narration across all ${updatedEpisodes.length} episodes!`);
    } catch (err: any) {
      setStatusError(err?.message || 'Full series voice synthesis failed.');
    } finally {
      setBusySceneKey(null);
    }
  };

  const handleGenerateVisual = async (prompt: string, target: { kind: 'character'; idx: number } | { kind: 'scene'; idx: number }) => {
    const key = `vis_${target.kind}_${target.idx}`;
    setBusySceneKey(key);
    setStatusError(null);
    try {
      const res = await fetch('/api/production/generate-visual', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, aspectRatio }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Visual rendering provider is not configured.');
      }
      if (target.kind === 'character') {
        setCast((prev) => prev.map((c, i) => (i === target.idx ? { ...c, referenceImageUrl: data.imageUrl } : c)));
      } else {
        handleUpdateSceneField(target.idx, { imageUrl: data.imageUrl });
      }
    } catch (err: any) {
      setStatusError(err?.message || 'Unable to generate image.');
    } finally {
      setBusySceneKey(null);
    }
  };

  const handleUploadCharacterImage = async (idx: number, file?: File) => {
    if (!file) return;
    const dataUrl = await fileToDataUrl(file);
    setCast((prev) => prev.map((c, i) => (i === idx ? { ...c, referenceImageUrl: dataUrl } : c)));
  };

  const handleUploadSceneImage = async (sceneIdx: number, file?: File) => {
    if (!file) return;
    const dataUrl = await fileToDataUrl(file);
    handleUpdateSceneField(sceneIdx, { imageUrl: dataUrl });
  };

  const handleAssembleEpisode = async () => {
    if (!activeEpisode || isComposing) return;
    setIsComposing(true);
    setStatusError(null);
    setStatusNotice(null);
    setComposeProgress({ percent: 4, label: 'Initializing Episode Composer...' });

    let jobId: string | null = null;
    if (user) {
      jobId = await createRenderJob({
        module: 'story',
        title: `${title} · Ep ${activeEpisode.episodeNumber}: ${activeEpisode.title}`,
        provider: 'MotionVerse Canvas + Gemini TTS Composer',
        status: 'processing',
        progress: 10,
      });
    }

    try {
      const composed = await composeStoryEpisodeVideo({
        episode: activeEpisode,
        characters: cast,
        animationStyle,
        aspectRatio,
        quality,
        onProgress: (percent, label) => setComposeProgress({ percent, label }),
      });

      // Persist assembled video into server media vault
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Failed to read assembled episode video.'));
        reader.readAsDataURL(composed.blob);
      });

      const epTitle = `${title} — Ep ${activeEpisode.episodeNumber}: ${activeEpisode.title}`;
      const saveRes = await apiFetch('/api/media/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          videoDataUrl: dataUrl,
          durationSec: composed.durationSec,
          aspectRatio,
          sourceEngine: 'story-episode-composer',
          title: epTitle,
        }),
      });
      const saveJson = await saveRes.json();
      const vaultItem: VaultMediaItem | undefined = saveJson?.item;

      if (jobId) {
        await updateRenderJob(jobId, {
          status: 'completed',
          progress: 100,
          ...(vaultItem?.id ? { outputMediaId: vaultItem.id } : {}),
        });
      }

      await updateActiveEpisodeLocal((ep) => ({ ...ep, status: 'assembled' }), true);
      await onRefreshVault();

      setAssembledVideo({
        objectUrl: composed.objectUrl,
        title: epTitle,
        durationSec: composed.durationSec,
        vaultItem,
      });
      setStatusNotice(`Episode ${activeEpisode.episodeNumber} assembled (${composed.durationSec}s) and saved to My Generated Videos.`);
    } catch (err: any) {
      if (jobId) {
        await updateRenderJob(jobId, {
          status: 'failed',
          progress: 0,
          errorMessage: err?.message || 'Episode assembly error',
        });
      }
      setStatusError(err?.message || 'Episode video assembly failed.');
    } finally {
      setIsComposing(false);
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Studio Banner */}
      <section className="studio-panel rounded-2xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5 max-w-3xl">
          <div className="text-[11px] font-mono text-blue-300 uppercase tracking-wider">
            AI Story Studio · Gemini Scriptwriter + Voice Narration + Episode Composer
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
            STORY-TO-VIDEO EPISODE GENERATOR
          </h1>
          <p className="text-xs sm:text-sm text-slate-400">
            Write, paste, or upload any story. AI extracts recurring characters, divides your narrative into full episodes, generates multi-voice narration WAV audio, and assembles downloadable episodes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {!user && (
            <button
              type="button"
              onClick={signInWithGoogle}
              className="px-3.5 py-2 text-xs font-bold text-white bg-white/10 hover:bg-white/15 border border-white/15 rounded-xl min-h-[40px]"
            >
              Sign In to Sync Series
            </button>
          )}
          <input
            ref={docUploadRef}
            type="file"
            accept=".txt,.md,text/plain"
            onChange={handleUploadStoryDoc}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => docUploadRef.current?.click()}
            className="px-3.5 py-2 text-xs font-semibold text-slate-200 bg-[#121625] hover:bg-[#1a2035] border border-white/10 rounded-xl flex items-center gap-1.5 min-h-[40px]"
          >
            <Upload className="w-3.5 h-3.5 text-blue-400" />
            <span>Upload Story (.txt / .md)</span>
          </button>
        </div>
      </section>

      {/* Saved Cloud Stories Quick Switcher */}
      {storyProjects.length > 0 && (
        <section className="studio-card rounded-2xl p-4 space-y-2.5">
          <div className="text-xs font-mono text-slate-400 uppercase flex items-center gap-2">
            <BookOpen className="w-3.5 h-3.5 text-indigo-400" />
            <span>Your Saved Story Series ({storyProjects.length})</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {storyProjects.map((sp) => (
              <button
                key={sp.id}
                type="button"
                onClick={() => handleLoadSavedStory(sp)}
                className={`px-3 py-2 rounded-xl text-xs font-medium border transition-colors min-h-[38px] ${
                  activeStoryId === sp.id
                    ? 'bg-indigo-600/30 border-indigo-400 text-white font-bold'
                    : 'bg-[#0b0d16] border-white/10 text-slate-300 hover:border-white/25'
                }`}
              >
                {sp.title} · {sp.episodeCount} eps
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Alerts */}
      {statusError && (
        <div className="p-4 rounded-xl bg-red-950/40 border border-red-500/40 text-xs text-red-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
            <span>{statusError}</span>
          </div>
          <button type="button" onClick={() => setStatusError(null)} className="underline">
            Dismiss
          </button>
        </div>
      )}

      {statusNotice && (
        <div className="p-4 rounded-xl bg-emerald-950/35 border border-emerald-500/35 text-xs text-emerald-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{statusNotice}</span>
          </div>
          <button type="button" onClick={() => setStatusNotice(null)} className="underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Step 1: Story Input & Creative Parameters */}
      <section className="studio-panel rounded-2xl p-5 space-y-4">
        <div className="flex items-center gap-2 pb-3 border-b border-white/10">
          <FileText className="w-4 h-4 text-blue-400" />
          <h2 className="text-sm font-bold text-white uppercase tracking-wide">
            1. Story Concept &amp; Production Settings
          </h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 space-y-3">
            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1">Series Title</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Enter story title..."
                className="w-full px-3.5 py-2.5 text-sm bg-[#090b12] border border-white/10 rounded-xl text-white focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1">
                Story Idea, Outline, or Full Manuscript
              </label>
              <textarea
                rows={7}
                value={storyText}
                onChange={(e) => setStoryText(e.target.value)}
                placeholder="Describe your story idea or paste chapters here..."
                className="w-full px-3.5 py-3 text-xs sm:text-sm bg-[#090b12] border border-white/10 rounded-xl text-slate-100 leading-relaxed focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="text-[11px] font-semibold text-slate-300 block mb-1">Genre</label>
                <select
                  value={genre}
                  onChange={(e) => setGenre(e.target.value)}
                  className="w-full px-2.5 py-2 text-xs bg-[#090b12] border border-white/10 rounded-xl text-white min-h-[40px]"
                >
                  {STORY_GENRES.map((g) => (
                    <option key={g} value={g}>{g}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[11px] font-semibold text-slate-300 block mb-1">Animation Style</label>
                <select
                  value={animationStyle}
                  onChange={(e) => setAnimationStyle(e.target.value)}
                  className="w-full px-2.5 py-2 text-xs bg-[#090b12] border border-white/10 rounded-xl text-white min-h-[40px]"
                >
                  {ANIMATION_STYLES.map((st) => (
                    <option key={st} value={st}>{st}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="text-[11px] font-semibold text-slate-300 block mb-1">Episodes</label>
                <select
                  value={episodeCount}
                  onChange={(e) => setEpisodeCount(Number(e.target.value))}
                  className="w-full px-2.5 py-2 text-xs font-mono bg-[#090b12] border border-white/10 rounded-xl text-white min-h-[40px]"
                >
                  {[1, 2, 3, 4, 5, 6, 8].map((n) => (
                    <option key={n} value={n}>{n} {n === 1 ? 'Episode' : 'Episodes'}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[11px] font-semibold text-slate-300 block mb-1">Episode Duration</label>
                <select
                  value={episodeDurationMin}
                  onChange={(e) => setEpisodeDurationMin(Number(e.target.value))}
                  className="w-full px-2.5 py-2 text-xs font-mono bg-[#090b12] border border-white/10 rounded-xl text-white min-h-[40px]"
                >
                  {DURATIONS.map((m) => (
                    <option key={m} value={m}>
                      {m === 0.5 ? '30 sec (Short)' : m === 1 ? '60 sec (1 min)' : `${m} min`}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="text-[11px] font-semibold text-slate-300 block mb-1">Language</label>
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="w-full px-2.5 py-2 text-xs bg-[#090b12] border border-white/10 rounded-xl text-white min-h-[40px]"
                >
                  {LANGUAGES.map((lang) => (
                    <option key={lang} value={lang}>{lang}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[11px] font-semibold text-slate-300 block mb-1">Narrator Voice</label>
                <select
                  value={narrationVoice}
                  onChange={(e) => setNarrationVoice(e.target.value as VoiceOption)}
                  className="w-full px-2.5 py-2 text-xs bg-[#090b12] border border-white/10 rounded-xl text-white min-h-[40px]"
                >
                  {VOICES.map((v) => (
                    <option key={v.id} value={v.id}>{v.label}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="text-[11px] font-semibold text-slate-300 block mb-1">Aspect Ratio</label>
                <select
                  value={aspectRatio}
                  onChange={(e) => setAspectRatio(e.target.value as any)}
                  className="w-full px-2.5 py-2 text-xs font-mono bg-[#090b12] border border-white/10 rounded-xl text-white min-h-[40px]"
                >
                  <option value="16:9">16:9 Widescreen</option>
                  <option value="9:16">9:16 Vertical</option>
                  <option value="1:1">1:1 Square</option>
                </select>
              </div>

              <div>
                <label className="text-[11px] font-semibold text-slate-300 block mb-1">Visual Quality</label>
                <select
                  value={quality}
                  onChange={(e) => setQuality(e.target.value as any)}
                  className="w-full px-2.5 py-2 text-xs font-mono bg-[#090b12] border border-white/10 rounded-xl text-white min-h-[40px]"
                >
                  <option value="720p">720p HD</option>
                  <option value="1080p">1080p Full HD</option>
                </select>
              </div>
            </div>
          </div>
        </div>

        <div className="pt-2 flex justify-end">
          <button
            type="button"
            onClick={handleAnalyzeAndPlan}
            disabled={isAnalyzing}
            className="px-6 py-3 text-sm font-bold text-white bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 hover:from-blue-500 hover:to-violet-500 rounded-xl flex items-center gap-2 min-h-[46px] disabled:opacity-60"
          >
            <Sparkles className="w-4 h-4" />
            <span>{isAnalyzing ? 'Analyzing Story & Writing Episodes...' : 'Analyze Story & Generate Episode Series'}</span>
          </button>
        </div>
      </section>

      {/* Series Synopsis & Consistent Cast */}
      {(synopsis || cast.length > 0) && (
        <section className="studio-panel rounded-2xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-white/10">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-violet-400" />
              <h2 className="text-sm font-bold text-white uppercase tracking-wide">
                2. Consistent Character Cast &amp; Locations
              </h2>
            </div>
            {locations.length > 0 && (
              <div className="text-xs font-mono text-slate-400 truncate">
                Locations: {locations.join(' · ')}
              </div>
            )}
          </div>

          {synopsis && (
            <p className="text-xs sm:text-sm text-slate-300 bg-[#090b12] border border-white/10 rounded-xl p-3.5 leading-relaxed">
              {synopsis}
            </p>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {cast.map((char, idx) => (
              <div key={char.id} className="studio-card rounded-xl p-4 space-y-3 border border-white/10">
                <div className="flex items-start gap-3">
                  <div className="w-16 h-16 rounded-xl bg-black border border-white/10 overflow-hidden shrink-0 flex items-center justify-center text-slate-500">
                    {char.referenceImageUrl ? (
                      <img src={char.referenceImageUrl} alt={char.name} className="w-full h-full object-cover" />
                    ) : (
                      <ImageIcon className="w-5 h-5" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <input
                      type="text"
                      value={char.name}
                      onChange={(e) =>
                        setCast((prev) => prev.map((c, i) => (i === idx ? { ...c, name: e.target.value } : c)))
                      }
                      className="w-full text-sm font-bold text-white bg-transparent border-b border-white/10 focus:border-indigo-400 focus:outline-none"
                    />
                    <div className="text-[11px] font-mono text-indigo-300">{char.role}</div>
                    <select
                      value={char.voiceName}
                      onChange={(e) =>
                        setCast((prev) =>
                          prev.map((c, i) => (i === idx ? { ...c, voiceName: e.target.value as VoiceOption } : c))
                        )
                      }
                      className="text-[11px] font-mono bg-[#090b12] border border-white/10 rounded-lg px-2 py-1 text-slate-200"
                    >
                      {VOICES.map((v) => (
                        <option key={v.id} value={v.id}>Voice: {v.id}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="space-y-1.5 text-xs">
                  <textarea
                    rows={2}
                    value={char.appearancePrompt}
                    onChange={(e) =>
                      setCast((prev) =>
                        prev.map((c, i) => (i === idx ? { ...c, appearancePrompt: e.target.value } : c))
                      )
                    }
                    className="w-full px-2.5 py-1.5 text-xs bg-[#090b12] border border-white/10 rounded-lg text-slate-300"
                    placeholder="Appearance & facial consistency..."
                  />
                  <div className="grid grid-cols-2 gap-1.5">
                    <input
                      type="text"
                      value={char.hairStyle}
                      onChange={(e) =>
                        setCast((prev) => prev.map((c, i) => (i === idx ? { ...c, hairStyle: e.target.value } : c)))
                      }
                      placeholder="Hairstyle"
                      className="px-2 py-1.5 text-[11px] bg-[#090b12] border border-white/10 rounded-lg text-slate-300"
                    />
                    <input
                      type="text"
                      value={char.outfit}
                      onChange={(e) =>
                        setCast((prev) => prev.map((c, i) => (i === idx ? { ...c, outfit: e.target.value } : c)))
                      }
                      placeholder="Consistent outfit"
                      className="px-2 py-1.5 text-[11px] bg-[#090b12] border border-white/10 rounded-lg text-slate-300"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <label className="flex-1 py-1.5 px-2.5 text-[11px] font-medium text-slate-200 bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg text-center cursor-pointer">
                    Upload Ref Photo
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => handleUploadCharacterImage(idx, e.target.files?.[0])}
                      className="hidden"
                    />
                  </label>
                  <button
                    type="button"
                    disabled={busySceneKey === `vis_character_${idx}`}
                    onClick={() =>
                      handleGenerateVisual(
                        `${animationStyle} character portrait of ${char.name}, ${char.appearancePrompt}, hair: ${char.hairStyle}, wearing ${char.outfit}`,
                        { kind: 'character', idx }
                      )
                    }
                    className="py-1.5 px-2.5 text-[11px] font-semibold text-indigo-200 bg-indigo-950/60 hover:bg-indigo-900/60 border border-indigo-500/35 rounded-lg"
                  >
                    {busySceneKey === `vis_character_${idx}` ? '...' : 'AI Portrait'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Step 3: Netflix-Style Episode Carousel & Scene Production Studio */}
      {activeEpisode && (
        <section className="studio-panel rounded-2xl p-5 space-y-5">
          {/* Netflix-style Series Header + Generate Full Series CTA */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/10">
            <div>
              <div className="text-[11px] font-mono text-emerald-400 uppercase tracking-wider">
                Series Episodes · {animationStyle}
              </div>
              <h2 className="text-base font-extrabold text-white">{title}</h2>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleGenerateFullSeriesVoices}
                disabled={busySceneKey === 'full_series'}
                className="px-4 py-2 text-xs font-extrabold text-[#04070a] bg-gradient-to-r from-[#4ade80] to-[#22c55e] hover:brightness-110 rounded-xl flex items-center gap-1.5 min-h-[40px] disabled:opacity-60"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{busySceneKey === 'full_series' ? 'Synthesizing Series...' : 'Generate Full Series Audio'}</span>
              </button>
              <button
                type="button"
                onClick={handleGenerateAllVoices}
                disabled={busySceneKey === 'all_voices'}
                className="px-3.5 py-2 text-xs font-semibold text-indigo-200 bg-indigo-950/60 hover:bg-indigo-900/60 border border-indigo-500/40 rounded-xl flex items-center gap-1.5 min-h-[40px]"
              >
                <Volume2 className="w-3.5 h-3.5" />
                <span>{busySceneKey === 'all_voices' ? 'Synthesizing...' : 'Ep Voices'}</span>
              </button>
              {user && activeStoryId && (
                <button
                  type="button"
                  onClick={() => updateActiveEpisodeLocal((ep) => ep, true)}
                  className="px-3.5 py-2 text-xs font-semibold text-slate-200 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl flex items-center gap-1.5 min-h-[40px]"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Save</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleAssembleEpisode}
                disabled={isComposing}
                className="px-4 py-2 text-xs font-bold text-white bg-white/10 hover:bg-white/15 border border-white/15 rounded-xl flex items-center gap-1.5 min-h-[40px]"
              >
                <Film className="w-3.5 h-3.5 text-emerald-400" />
                <span>{isComposing ? `Assembling ${composeProgress.percent}%` : 'Assemble Episode'}</span>
              </button>
            </div>
          </div>

          {/* Netflix Horizontal Episode Strip */}
          <div className="flex gap-3 overflow-x-auto pb-2 no-scrollbar">
            {episodes.map((ep, idx) => {
              const selected = selectedEpisodeIdx === idx;
              const epSec = ep.scenes.reduce((acc, s) => acc + (Number(s.durationSeconds) || 12), 0);
              return (
                <button
                  key={ep.id}
                  type="button"
                  onClick={() => setSelectedEpisodeIdx(idx)}
                  className={`w-[220px] shrink-0 rounded-xl p-3.5 text-left border transition-all flex flex-col justify-between gap-2 ${
                    selected
                      ? 'bg-[#121824] border-emerald-400 ring-1 ring-emerald-400/40'
                      : 'bg-[#080a0f] border-white/[0.08] hover:border-white/25'
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] font-mono">
                    <span className="text-emerald-400 font-bold">EPISODE {ep.episodeNumber}</span>
                    <span className="text-slate-400 tabular-nums">{epSec}s</span>
                  </div>
                  <div className="text-xs font-bold text-white line-clamp-1">{ep.title}</div>
                  <div className="text-[11px] text-slate-400 line-clamp-2 leading-snug">{ep.description}</div>
                  <div className="text-[10px] font-mono text-slate-500 uppercase pt-1 border-t border-white/[0.06]">
                    {ep.scenes.length} Scenes · {ep.status}
                  </div>
                </button>
              );
            })}
          </div>

          {isComposing && (
            <div className="p-4 rounded-xl bg-[#090b12] border border-indigo-500/35 space-y-2">
              <div className="flex justify-between text-xs font-mono text-indigo-300">
                <span>{composeProgress.label}</span>
                <span className="tabular-nums">{composeProgress.percent}%</span>
              </div>
              <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-violet-500 to-cyan-500 transition-all duration-200"
                  style={{ width: `${composeProgress.percent}%` }}
                />
              </div>
            </div>
          )}

          {/* Assembled Episode Video Preview Card */}
          {assembledVideo && (
            <div className="p-4 rounded-2xl bg-[#0a0f1c] border border-emerald-500/40 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-mono text-emerald-400 uppercase">Assembled Episode Ready</div>
                  <div className="text-sm font-bold text-white">{assembledVideo.title}</div>
                </div>
                <div className="flex items-center gap-2">
                  <a
                    href={assembledVideo.vaultItem ? `${assembledVideo.vaultItem.localUrl}?download=1` : assembledVideo.objectUrl}
                    download={`${assembledVideo.title.replace(/\s+/g, '_')}.webm`}
                    onClick={() => {
                      if (user) {
                        logDownloadRecord({
                          title: assembledVideo.title,
                          module: 'story',
                          format: 'WEBM',
                          aspectRatio,
                          quality,
                          mediaId: assembledVideo.vaultItem?.id,
                        });
                      }
                    }}
                    className="px-3.5 py-2 text-xs font-bold text-white bg-white/10 hover:bg-white/15 border border-white/15 rounded-xl flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download Episode</span>
                  </a>
                  {assembledVideo.vaultItem && (
                    <button
                      type="button"
                      onClick={() => onOpenPublishModal(assembledVideo.vaultItem!)}
                      className="px-3.5 py-2 text-xs font-bold text-white bg-gradient-to-r from-violet-600 to-blue-600 rounded-xl flex items-center gap-1.5"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Publish</span>
                    </button>
                  )}
                </div>
              </div>
              <video
                src={assembledVideo.objectUrl}
                controls
                playsInline
                className="w-full max-h-[420px] rounded-xl bg-black"
              />
            </div>
          )}

          {/* Episode Metadata Header */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 bg-[#090b12] border border-white/10 rounded-xl p-4">
            <div className="md:col-span-2 space-y-1.5">
              <input
                type="text"
                value={activeEpisode.title}
                onChange={(e) => updateActiveEpisodeLocal((ep) => ({ ...ep, title: e.target.value }))}
                className="w-full text-base font-bold text-white bg-transparent border-b border-white/10 focus:outline-none focus:border-indigo-400"
              />
              <p className="text-xs text-slate-300 leading-relaxed">{activeEpisode.description}</p>
              <div className="text-[11px] text-slate-400">
                <strong className="text-slate-200">Opening:</strong> {activeEpisode.openingNote}
              </div>
              <div className="text-[11px] text-slate-400">
                <strong className="text-slate-200">Closing:</strong> {activeEpisode.closingNote}
              </div>
            </div>
            <div className="space-y-1.5 text-xs bg-[#0d111e] rounded-lg p-3 border border-white/10">
              <div className="font-mono text-indigo-300">Score: {activeEpisode.musicMood}</div>
              {activeEpisode.cliffhanger && (
                <div className="text-slate-300">
                  <span className="text-amber-300 font-semibold">Cliffhanger:</span> {activeEpisode.cliffhanger}
                </div>
              )}
            </div>
          </div>

          {/* Interactive Scene Video Timeline Track */}
          {activeEpisode.scenes.length > 0 && (
            <div className="p-4 rounded-xl bg-[#090b12] border border-white/10 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-white">Interactive Scene Timeline</span>
                <span className="font-mono text-slate-400 tabular-nums">
                  {activeEpisode.scenes.length} Scenes ·{' '}
                  {activeEpisode.scenes.reduce((acc, s) => acc + (Number(s.durationSeconds) || 10), 0)}s Total ·{' '}
                  {activeEpisode.scenes.filter((s) => Boolean(s.audioDataUrl)).length}/{activeEpisode.scenes.length} Voiced
                </span>
              </div>
              <div className="flex items-stretch gap-1.5 overflow-x-auto pb-1">
                {activeEpisode.scenes.map((sc) => {
                  const totalSec = Math.max(
                    1,
                    activeEpisode.scenes.reduce((acc, x) => acc + (Number(x.durationSeconds) || 10), 0)
                  );
                  const pct = Math.max(12, Math.round(((Number(sc.durationSeconds) || 10) / totalSec) * 100));
                  const isSelected = selectedSceneNumber === sc.sceneNumber;
                  return (
                    <button
                      key={`tl_${sc.sceneNumber}`}
                      type="button"
                      style={{ flexBasis: `${pct}%`, minWidth: '110px' }}
                      onClick={() => {
                        setSelectedSceneNumber(sc.sceneNumber);
                        sceneRefs.current[sc.sceneNumber]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                      }}
                      className={`p-2.5 rounded-lg border text-left transition-all shrink-0 ${
                        isSelected
                          ? 'bg-indigo-950/60 border-indigo-400 text-white'
                          : 'bg-[#0e121e] border-white/10 text-slate-300 hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 text-[10px] font-mono">
                        <span className="text-cyan-300">S{sc.sceneNumber}</span>
                        <span className="tabular-nums text-slate-400">{sc.durationSeconds}s</span>
                      </div>
                      <div className="text-xs font-semibold truncate mt-0.5">{sc.title}</div>
                      <div className="text-[10px] font-mono text-slate-400 mt-0.5 truncate">
                        {sc.audioDataUrl ? 'Audio Ready' : 'Script Only'}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Scenes List */}
          <div className="space-y-4">
            {activeEpisode.scenes.map((scene, sIdx) => (
              <div
                key={`${activeEpisode.id}_sc_${sIdx}`}
                ref={(el) => {
                  sceneRefs.current[scene.sceneNumber] = el;
                }}
                className={`studio-card rounded-xl p-4 space-y-3 border transition-colors ${
                  selectedSceneNumber === scene.sceneNumber ? 'border-indigo-400/50' : 'border-white/10'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/10">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono font-bold text-indigo-300">
                      SCENE {scene.sceneNumber}
                    </span>
                    <input
                      type="text"
                      value={scene.title}
                      onChange={(e) => handleUpdateSceneField(sIdx, { title: e.target.value })}
                      className="text-sm font-bold text-white bg-transparent border-b border-transparent focus:border-indigo-400 focus:outline-none"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleMoveScene(sIdx, -1)}
                      disabled={sIdx === 0}
                      className="w-8 h-8 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 flex items-center justify-center disabled:opacity-40"
                      title="Move scene up"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMoveScene(sIdx, 1)}
                      disabled={sIdx === activeEpisode.scenes.length - 1}
                      className="w-8 h-8 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 flex items-center justify-center disabled:opacity-40"
                      title="Move scene down"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRegenerateScene(sIdx)}
                      disabled={busySceneKey === `regen_${sIdx}`}
                      className="px-2.5 py-1.5 text-[11px] font-medium text-slate-200 bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg flex items-center gap-1"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>{busySceneKey === `regen_${sIdx}` ? 'Rewriting...' : 'AI Rewrite'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleGenerateSceneVoice(sIdx)}
                      disabled={busySceneKey === `tts_${sIdx}`}
                      className="px-2.5 py-1.5 text-[11px] font-semibold text-indigo-200 bg-indigo-950/60 hover:bg-indigo-900/60 border border-indigo-500/40 rounded-lg flex items-center gap-1"
                    >
                      <Volume2 className="w-3 h-3" />
                      <span>{busySceneKey === `tts_${sIdx}` ? 'Generating...' : 'Voice Audio'}</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <div className="aspect-video rounded-xl bg-black border border-white/10 overflow-hidden flex items-center justify-center relative">
                      {scene.imageUrl ? (
                        <img src={scene.imageUrl} alt={scene.title} className="w-full h-full object-cover" />
                      ) : (
                        <div className="p-3 text-center text-[11px] text-slate-500 font-mono">
                          Scene {scene.sceneNumber} Visual Backdrop ({animationStyle})
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <label className="flex-1 py-1.5 px-2 text-[11px] font-medium text-slate-200 bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg text-center cursor-pointer">
                        Upload Art / BG
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          onChange={(e) => handleUploadSceneImage(sIdx, e.target.files?.[0])}
                          className="hidden"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => handleGenerateVisual(scene.visualPrompt, { kind: 'scene', idx: sIdx })}
                        disabled={busySceneKey === `vis_scene_${sIdx}`}
                        className="py-1.5 px-2.5 text-[11px] font-semibold text-indigo-200 bg-indigo-950/60 border border-indigo-500/35 rounded-lg"
                      >
                        {busySceneKey === `vis_scene_${sIdx}` ? '...' : 'AI Scene Art'}
                      </button>
                    </div>
                  </div>

                  <div className="lg:col-span-2 space-y-2.5 text-xs">
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      <div>
                        <label className="text-[10px] font-mono text-slate-400">Setting</label>
                        <input
                          type="text"
                          value={scene.setting}
                          onChange={(e) => handleUpdateSceneField(sIdx, { setting: e.target.value })}
                          className="w-full px-2.5 py-1.5 bg-[#090b12] border border-white/10 rounded-lg text-slate-200"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-mono text-slate-400">Duration (sec)</label>
                        <input
                          type="number"
                          min={3}
                          max={60}
                          value={scene.durationSeconds}
                          onChange={(e) => handleUpdateSceneField(sIdx, { durationSeconds: Number(e.target.value) || 10 })}
                          className="w-full px-2.5 py-1.5 font-mono bg-[#090b12] border border-white/10 rounded-lg text-slate-200"
                        />
                      </div>
                      <div className="col-span-2 sm:col-span-1">
                        <label className="text-[10px] font-mono text-slate-400">Speaker</label>
                        <input
                          type="text"
                          value={scene.dialogueSpeaker}
                          onChange={(e) => handleUpdateSceneField(sIdx, { dialogueSpeaker: e.target.value })}
                          className="w-full px-2.5 py-1.5 bg-[#090b12] border border-white/10 rounded-lg text-slate-200"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="text-[10px] font-mono text-slate-400">Narration Script</label>
                      <textarea
                        rows={2}
                        value={scene.narrationText}
                        onChange={(e) => handleUpdateSceneField(sIdx, { narrationText: e.target.value })}
                        className="w-full px-2.5 py-1.5 bg-[#090b12] border border-white/10 rounded-lg text-slate-200"
                      />
                    </div>

                    <div>
                      <label className="text-[10px] font-mono text-slate-400">Character Dialogue</label>
                      <input
                        type="text"
                        value={scene.dialogueLine}
                        onChange={(e) => handleUpdateSceneField(sIdx, { dialogueLine: e.target.value })}
                        className="w-full px-2.5 py-1.5 bg-[#090b12] border border-white/10 rounded-lg text-slate-200"
                      />
                    </div>

                    <div>
                      <label className="text-[10px] font-mono text-slate-400">Visual &amp; Background Prompt</label>
                      <textarea
                        rows={2}
                        value={scene.visualPrompt}
                        onChange={(e) => handleUpdateSceneField(sIdx, { visualPrompt: e.target.value })}
                        className="w-full px-2.5 py-1.5 bg-[#090b12] border border-white/10 rounded-lg text-slate-400"
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-400">
                      <span>Camera: {scene.cameraDirection} · SFX: {scene.sfxCue}</span>
                      <span>Music: {scene.musicCue}</span>
                    </div>

                    {scene.audioDataUrl && (
                      <audio controls src={scene.audioDataUrl} className="w-full h-9 pt-1" />
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
