import React, { useState, useEffect, useCallback } from 'react';
import {
  Cpu,
  Server,
  Zap,
  Home,
  Compass,
  FolderOpen,
  User as UserIcon,
  Plus,
  Video,
  Image as ImageIcon,
  Activity,
  Sparkles,
  Clapperboard,
  X,
} from 'lucide-react';
import { Sidebar, MobileTopMenuStrip } from './components/Sidebar';
import { TopNav } from './components/TopNav';
import { JarvasHomeView } from './components/JarvasHomeView';
import { PipelineModal } from './components/PipelineModal';
import { ArchitectureSpecsModal } from './components/ArchitectureSpecsModal';
import { SocialAccountsPanel } from './components/SocialAccountsPanel';
import { PublishingDashboard } from './components/PublishingDashboard';
import { PublishModal } from './components/PublishModal';
import { StoryStudioView } from './components/StoryStudioView';
import { VideoGenerationView } from './components/VideoGenerationView';
import { MotionControlView } from './components/MotionControlView';
import { ImageGenerationView, AIAvatarView } from './components/ImageAndAvatarViews';
import { CanvasWorkspaceView } from './components/CanvasWorkspaceView';
import { AssetsAndProjectsView } from './components/AssetsAndProjectsView';
import { JarvasChatDrawer } from './components/JarvasChatDrawer';
import {
  AllToolsDirectoryView,
  ApiDeveloperView,
  MySpaceView,
  OmniStudioView,
} from './components/AllToolsAndApiViews';
import {
  ExploreAndCommunityView,
  HelpSupportView,
  NotificationsView,
} from './components/CommunityAndSupportViews';
import {
  CharacterLibraryView,
  PricingPlansView,
  RenderQueueView,
} from './components/DashboardWorkspaceViews';
import { HistoryActivityView } from './components/StudioViews';
import { ExploreTemplateItem, PRESET_DANCES } from './data/choreographyCatalog';
import {
  AppNotification,
  DashboardPayload,
  GenerationHistoryEntry,
  GenerationSettings,
  LocalAssetItem,
  MotionAnalysisData,
  MotionEngineStatusPayload,
  PipelineProgress,
  PresetDance,
  ProductionCapabilitiesPayload,
  SidebarTab,
  SocialPlatform,
  TrendCarouselItem,
  VaultMediaItem,
} from './types';
import { SynthesizerResult } from './utils/motionSynthesizer';
import { apiFetch, ensureOwnerSession, fileToDataUrl } from './utils/apiClient';
import { useFirebase } from './contexts/FirebaseContext';

const DEFAULT_SETTINGS: GenerationSettings = {
  aspectRatio: '9:16',
  quality: '720p',
  motionAccuracy: 'Standard',
  motionStrength: 0.9,
  danceSpeed: 1,
  duration: 15,
  backgroundMode: 'preserve_subject',
  identityWeight: 0.96,
  preserveOriginalClothing: true,
  temporalSmoothing: true,
  enableCameraMotionTransfer: true,
  enableFacialExpressions: true,
  enableHandTracking: true,
  engineMode: 'wan_replicate',
  localBackendUrl: 'http://127.0.0.1:8000',
  characterOrientation: 'video',
  keepAudio: true,
  bodyMotion: true,
  faceMotion: true,
  headMotion: true,
  cameraMotion: true,
};

function readStorageArray<T>(key: string, fallback: T[]): T[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

export default function App() {
  const {
    user,
    account,
    projects,
    downloads,
    signInWithGoogle,
    signOutUser,
    saveStudioProject,
    createRenderJob,
    updateRenderJob,
    updateUserPreferences,
  } = useFirebase();

  const [activeTab, setActiveTab] = useState<SidebarTab>('home');
  const [feedTab, setFeedTab] = useState<'Recommended' | 'Follows' | 'Events'>('Recommended');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedModel, setSelectedModel] = useState('wan-2.1-t2v-480p');
  const [videoGenInitialMode, setVideoGenInitialMode] = useState<
    'text-to-video' | 'image-to-video' | 'reference-to-video'
  >('text-to-video');
  const [videoGenInitialPrompt, setVideoGenInitialPrompt] = useState<string | undefined>(undefined);
  const [isCreateMenuOpen, setIsCreateMenuOpen] = useState(false);

  // Motion Control State
  const [characterImageSrc, setCharacterImageSrc] = useState<string | null>(
    '/src/assets/images/demo_portrait_urban_1794171584540.jpg'
  );
  const [characterFile, setCharacterFile] = useState<File | undefined>();
  const [referenceVideoSrc, setReferenceVideoSrc] = useState<string | null>(null);
  const [referenceVideoFile, setReferenceVideoFile] = useState<File | undefined>();
  const [referenceVideoDuration, setReferenceVideoDuration] = useState<number>(15);
  const [selectedPreset, setSelectedPreset] = useState<PresetDance | null>(PRESET_DANCES[0]);

  const [settings, setSettings] = useState<GenerationSettings>(DEFAULT_SETTINGS);
  const [isGenerating, setIsGenerating] = useState(false);
  const [pipelineProgress, setPipelineProgress] = useState<PipelineProgress>({
    stage: 'idle',
    percent: 0,
    currentAction: '',
  });
  const [analysisData] = useState<MotionAnalysisData | null>(null);
  const [generationResult, setGenerationResult] = useState<SynthesizerResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [projectSavedNotice, setProjectSavedNotice] = useState<string | null>(null);
  const [engineNotice, setEngineNotice] = useState<{
    title: string;
    message: string;
    requirements?: string[];
  } | null>(null);
  const [isArchModalOpen, setIsArchModalOpen] = useState(false);

  const [favoriteMediaIds, setFavoriteMediaIds] = useState<string[]>(() =>
    readStorageArray<string>('jarvas_fav_media_v1', [])
  );
  const [generationHistory, setGenerationHistory] = useState<GenerationHistoryEntry[]>(() =>
    readStorageArray<GenerationHistoryEntry>('jarvas_history_v1', [])
  );
  const [localAssets, setLocalAssets] = useState<LocalAssetItem[]>(() =>
    readStorageArray<LocalAssetItem>('jarvas_assets_v1', [])
  );
  const [notifications, setNotifications] = useState<AppNotification[]>(() =>
    readStorageArray<AppNotification>('jarvas_notifs_v1', [
      {
        id: 'welcome_jarvas',
        title: 'JARVAS Motion Control 3.0 Ready',
        detail: 'Motion Control 3.0, Dance Clone, Story Mode, and Gemini 4 Hydrogen Assistant are ready.',
        category: 'system',
        createdAt: new Date().toISOString(),
        read: false,
      },
    ])
  );

  const [dashboard, setDashboard] = useState<DashboardPayload | null>(null);
  const [engineStatus, setEngineStatus] = useState<MotionEngineStatusPayload | null>(null);
  const [capabilities, setCapabilities] = useState<ProductionCapabilitiesPayload | null>(null);
  const [publishModalMedia, setPublishModalMedia] = useState<VaultMediaItem | null>(null);
  const [publishModalPlatforms, setPublishModalPlatforms] = useState<SocialPlatform[] | undefined>(undefined);
  const [isPublishModalOpen, setIsPublishModalOpen] = useState(false);

  const addNotification = useCallback(
    (title: string, detail: string, category: AppNotification['category'] = 'system') => {
      const entry: AppNotification = {
        id: `notif_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        title,
        detail,
        category,
        createdAt: new Date().toISOString(),
        read: false,
      };
      setNotifications((prev) => {
        const next = [entry, ...prev].slice(0, 40);
        try {
          localStorage.setItem('jarvas_notifs_v1', JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
    },
    []
  );

  const markAllNotificationsRead = () => {
    setNotifications((prev) => {
      const next = prev.map((n) => ({ ...n, read: true }));
      try {
        localStorage.setItem('jarvas_notifs_v1', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const addLocalAsset = useCallback((asset: Omit<LocalAssetItem, 'id' | 'createdAt'>) => {
    const full: LocalAssetItem = {
      ...asset,
      id: `asset_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      createdAt: new Date().toISOString(),
    };
    setLocalAssets((prev) => {
      const next = [full, ...prev].slice(0, 40);
      try {
        localStorage.setItem('jarvas_assets_v1', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const removeLocalAsset = useCallback((id: string) => {
    setLocalAssets((prev) => {
      const next = prev.filter((a) => a.id !== id);
      try {
        localStorage.setItem('jarvas_assets_v1', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const appendHistory = useCallback((entry: Omit<GenerationHistoryEntry, 'id' | 'createdAt'>) => {
    const fullEntry: GenerationHistoryEntry = {
      ...entry,
      id: `run_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      createdAt: new Date().toISOString(),
    };
    setGenerationHistory((prev) => {
      const next = [fullEntry, ...prev].slice(0, 30);
      try {
        localStorage.setItem('jarvas_history_v1', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const toggleFavoriteMedia = (id: string) => {
    setFavoriteMediaIds((prev) => {
      const next = prev.includes(id) ? prev.filter((item) => item !== id) : [id, ...prev];
      try {
        localStorage.setItem('jarvas_fav_media_v1', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const loadDashboard = useCallback(async () => {
    try {
      await ensureOwnerSession();
      const [dashRes, statusRes, capRes] = await Promise.all([
        apiFetch('/api/publishing/dashboard'),
        fetch('/api/motion/status'),
        fetch('/api/production/capabilities'),
      ]);
      if (dashRes.ok) {
        setDashboard(await dashRes.json());
      }
      if (statusRes.ok) {
        setEngineStatus(await statusRes.json());
      }
      if (capRes.ok) {
        setCapabilities(await capRes.json());
      }
    } catch {
      // non-blocking
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleImageSelected = (src: string, file?: File) => {
    setCharacterImageSrc(src || null);
    setCharacterFile(file);
    setErrorMessage(null);
    setEngineNotice(null);
  };

  const handleVideoSelected = (
    src: string,
    file?: File,
    meta?: { duration: number; styleId?: string; bpm?: number }
  ) => {
    setReferenceVideoSrc(src || null);
    setReferenceVideoFile(file);
    if (meta?.duration) {
      setReferenceVideoDuration(meta.duration);
      setSettings((prev) => ({ ...prev, duration: meta.duration }));
    }
    setErrorMessage(null);
    setEngineNotice(null);
  };

  const handleUseChoreographyTemplate = (tpl: ExploreTemplateItem) => {
    setCharacterImageSrc(tpl.imagePath);
    setCharacterFile(undefined);
    setSelectedPreset(tpl.preset);
    setReferenceVideoDuration(tpl.duration);
    setSettings((prev) => ({
      ...prev,
      aspectRatio: tpl.aspectRatio,
      duration: tpl.duration,
    }));
    setGenerationResult(null);
    setErrorMessage(null);
    setEngineNotice(null);
    setActiveTab('motion_control');
  };

  const handleSaveDanceProjectToCloud = async () => {
    if (!user) {
      await signInWithGoogle();
      return;
    }
    const projTitle = selectedPreset?.title ? `Motion · ${selectedPreset.title}` : 'Custom Motion Transfer';
    await saveStudioProject({
      type: 'dance',
      title: projTitle,
      status: 'active',
      thumbnailUrl: characterImageSrc || undefined,
      configSummary: `${settings.aspectRatio} · ${settings.quality} · Orientation ${settings.characterOrientation} · ${settings.duration}s`,
    });
    setProjectSavedNotice(`Saved "${projTitle}" to My Projects.`);
  };

  const handleOpenPublishModal = (mediaItem: VaultMediaItem, platforms?: SocialPlatform[]) => {
    setPublishModalMedia(mediaItem);
    setPublishModalPlatforms(platforms);
    setIsPublishModalOpen(true);
  };

  const handleOpenPublishHub = () => {
    const mediaList = dashboard?.media || [];
    if (mediaList.length > 0) {
      handleOpenPublishModal(mediaList[0]);
    } else {
      setActiveTab('published');
    }
  };

  const handlePublishCurrentResult = (platforms?: SocialPlatform[]) => {
    if (!generationResult?.mediaId || !dashboard) return;
    const found = dashboard.media.find((m) => m.id === generationResult.mediaId);
    if (found) handleOpenPublishModal(found, platforms);
  };

  const handleGenerateDance = async () => {
    if (isGenerating) return;
    if (!characterImageSrc) {
      setErrorMessage('Add a Character Image before generating.');
      return;
    }

    if (settings.engineMode === 'fal_wan') {
      setErrorMessage(null);
      setEngineNotice(null);
      setIsGenerating(true);
      setPipelineProgress({
        stage: 'synthesizing_frames',
        percent: 25,
        currentAction: 'Submitting motion job to Fal.ai Wan 2.1 / Veo engine...',
      });
      try {
        const res = await apiFetch('/api/motion/fal/generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            characterImage: characterFile ? await fileToDataUrl(characterFile) : characterImageSrc,
            prompt: [
              `${selectedPreset?.title || 'Dynamic choreography'} with orientation matching ${settings.characterOrientation}`,
              settings.motionPrompt,
              settings.motionBrush?.motionSummaryPrompt,
            ]
              .filter(Boolean)
              .join('. '),
            aspectRatio: settings.aspectRatio,
            duration: settings.duration,
          }),
        });
        const data = await res.json();
        setIsGenerating(false);
        if (!res.ok || !data.success) {
          setEngineNotice({
            title: 'FAL_KEY Required for Fal.ai Engine',
            message: data.error || 'FAL_KEY is not configured on the server.',
            requirements: data.requirements,
          });
          return;
        }
        addNotification('Fal.ai Motion Submitted', 'Job dispatched to Fal.ai queue.', 'render');
        await loadDashboard();
        return;
      } catch (err: any) {
        setIsGenerating(false);
        setErrorMessage(err?.message || 'Fal.ai request failed.');
        return;
      }
    }

    if (!referenceVideoFile) {
      setErrorMessage(
        'Add an MP4, MOV, or WebM reference dance video in "Add Motion Video" so Wan 2.2 / MimicMotion can transfer its exact choreography onto your character.'
      );
      return;
    }

    setErrorMessage(null);
    setEngineNotice(null);
    setIsGenerating(true);
    setGenerationResult(null);

    const runTitle = selectedPreset?.title ? `Motion Control · ${selectedPreset.title}` : 'JARVAS Motion Control';
    let jobId: string | null = null;
    if (user) {
      jobId = await createRenderJob({
        module: 'dance',
        title: runTitle,
        provider: settings.engineMode === 'mimicmotion_comfyui' ? 'MimicMotion ComfyUI' : 'Wan 2.2 Animate',
        status: 'processing',
        progress: 12,
      });
    }

    try {
      if (settings.engineMode === 'mimicmotion_comfyui') {
        setPipelineProgress({
          stage: 'extracting_motion',
          percent: 15,
          currentAction: 'Submitting DWPose + MimicMotion workflow to self-hosted ComfyUI GPU node...',
        });

        const res = await apiFetch('/api/motion/selfhosted/generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            aspectRatio: settings.aspectRatio,
            resolution: settings.quality,
            duration: settings.duration,
            motionStrength: settings.motionStrength,
            danceSpeed: settings.danceSpeed,
            backgroundMode: settings.backgroundMode,
            preserveFace: settings.enableFacialExpressions,
            preserveClothing: settings.preserveOriginalClothing,
          }),
        });
        const data = await res.json();
        setIsGenerating(false);

        if (!res.ok || !data.success) {
          const msg = data.error || 'No self-hosted MimicMotion GPU server is configured.';
          setEngineNotice({
            title: 'Self-Hosted GPU / ComfyUI Node Required',
            message: msg,
            requirements: data.requirements,
          });
          if (jobId) await updateRenderJob(jobId, { status: 'setup_required', progress: 0, errorMessage: msg });
          appendHistory({
            title: runTitle,
            engine: settings.engineMode,
            aspectRatio: settings.aspectRatio,
            quality: settings.quality,
            duration: settings.duration,
            status: 'setup_required',
            detail: msg,
          });
          return;
        }

        if (jobId) await updateRenderJob(jobId, { status: 'queued', progress: 40 });
        setEngineNotice({
          title: 'Submitted to Local ComfyUI MimicMotion Node',
          message: `Job ${data.taskId} queued on ${data.comfyUrl}.`,
        });
        return;
      }

      setPipelineProgress({
        stage: 'extracting_motion',
        percent: 16,
        currentAction: 'Preparing character image & reference dance video for Wan 2.2 Animate...',
      });

      const imageInput = characterFile ? await fileToDataUrl(characterFile) : characterImageSrc;
      const videoInput = await fileToDataUrl(referenceVideoFile);

      const submitRes = await apiFetch('/api/motion/wan/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          characterImage: imageInput,
          referenceVideo: videoInput,
          resolution: settings.quality,
          aspectRatio: settings.aspectRatio,
          duration: settings.duration,
          danceSpeed: settings.danceSpeed,
          backgroundMode: settings.backgroundMode,
          motionStrength: settings.motionStrength,
          preserveFace: settings.enableFacialExpressions,
          preserveClothing: settings.preserveOriginalClothing,
        }),
      });
      const submitData = await submitRes.json();

      if (!submitRes.ok || !submitData.success) {
        setIsGenerating(false);
        const msg = submitData.error || 'Unable to start Wan 2.2 Animate task.';
        setEngineNotice({
          title:
            submitData.code === 'MISSING_REPLICATE_TOKEN'
              ? 'REPLICATE_API_TOKEN Required for Wan 2.2 Animate'
              : 'Wan 2.2 Animate Execution Notice',
          message: msg,
          requirements: submitData.requirements,
        });
        if (jobId) await updateRenderJob(jobId, { status: 'setup_required', progress: 0, errorMessage: msg });
        appendHistory({
          title: runTitle,
          engine: settings.engineMode,
          aspectRatio: settings.aspectRatio,
          quality: settings.quality,
          duration: settings.duration,
          status: 'setup_required',
          detail: msg,
        });
        return;
      }

      const taskId: string = submitData.taskId;
      let pollCount = 0;
      const maxPolls = 120;

      const pollInterval = setInterval(async () => {
        pollCount++;
        try {
          const taskRes = await apiFetch(
            `/api/motion/wan/task/${encodeURIComponent(taskId)}?aspectRatio=${encodeURIComponent(
              settings.aspectRatio
            )}&duration=${Math.round(settings.duration)}&title=${encodeURIComponent(runTitle)}`
          );
          const taskData = await taskRes.json();
          if (!taskRes.ok) {
            clearInterval(pollInterval);
            setIsGenerating(false);
            const errMsg = taskData.error || 'Failed to check Wan 2.2 Animate task status.';
            setErrorMessage(errMsg);
            if (jobId) await updateRenderJob(jobId, { status: 'failed', progress: 0, errorMessage: errMsg });
            return;
          }

          if (taskData.status === 'succeed' && taskData.videoUrl) {
            clearInterval(pollInterval);
            const vidRes = await apiFetch(taskData.videoUrl);
            const videoBlob = await vidRes.blob();
            const localObjectUrl = URL.createObjectURL(videoBlob);
            setIsGenerating(false);
            setGenerationResult({
              mediaId: taskData.mediaId,
              sourceEngine: 'wan-2.2-animate',
              aspectRatio: settings.aspectRatio,
              videoBlob,
              videoUrl: localObjectUrl,
              duration: settings.duration,
              previewThumbnail: characterImageSrc || '',
              telemetry: {
                fps: 24,
                resolution: settings.aspectRatio === '9:16' ? '1080x1920 (9:16)' : '1920x1080',
                motionFidelity: Math.round(settings.motionStrength * 100),
                identityMatch: Math.round(settings.identityWeight * 100),
                totalFrames: Math.round(settings.duration * 24),
                cameraMotionTransferred: settings.cameraMotion,
                facialExpressionsTransferred: settings.faceMotion,
                handTrackingActive: settings.enableHandTracking,
              },
            });
            if (jobId) {
              await updateRenderJob(jobId, { status: 'completed', progress: 100, outputMediaId: taskData.mediaId });
            }
            addNotification('Motion Control Ready', `${runTitle} rendered and saved to vault.`, 'render');
            await loadDashboard();
          } else if (taskData.status === 'failed') {
            clearInterval(pollInterval);
            setIsGenerating(false);
            setErrorMessage(`Wan 2.2 Animate task failed: ${taskData.errorMessage || 'Unknown GPU error'}`);
          } else {
            const pct = Math.min(94, taskData.progress || 30 + Math.floor(pollCount * 1.2));
            setPipelineProgress({
              stage: 'synthesizing_frames',
              percent: pct,
              currentAction: `Wan 2.2 Animate transferring choreography [${taskData.status}]...`,
            });
          }
        } catch {
          // continue
        }
        if (pollCount >= maxPolls) {
          clearInterval(pollInterval);
          setIsGenerating(false);
          setErrorMessage('Wan 2.2 Animate generation timed out while waiting for GPU worker.');
        }
      }, 3000);
    } catch (err: any) {
      setIsGenerating(false);
      setErrorMessage(err?.message || 'Unexpected error submitting motion transfer job.');
    }
  };

  const wanReady = Boolean(engineStatus?.engines?.wan22?.configured);
  const comfyOnline = Boolean(engineStatus?.engines?.mimicMotionSelfHosted?.online);
  const mediaList = dashboard?.media || [];
  const connectedAccounts = dashboard?.accounts || [];
  const unreadCount = notifications.filter((n) => !n.read).length;

  const launchVideoGen = (mode: 'text-to-video' | 'image-to-video', customPrompt?: string) => {
    setVideoGenInitialMode(mode);
    setVideoGenInitialPrompt(customPrompt);
    setActiveTab('video_gen');
  };

  return (
    <div className="min-h-screen bg-[#050608] text-slate-100 flex font-sans selection:bg-emerald-500 selection:text-black">
      {/* Desktop Left Sidebar */}
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={() => setIsSidebarCollapsed((v) => !v)}
        user={user}
        account={account}
        onSignIn={signInWithGoogle}
        onSignOut={signOutUser}
      />

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col min-h-screen pb-20 lg:pb-0">
        <TopNav
          activeTab={activeTab}
          feedTab={feedTab}
          onSelectFeedTab={setFeedTab}
          onSelectTab={setActiveTab}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          unreadCount={unreadCount}
          user={user}
          account={account}
          onSignIn={signInWithGoogle}
          onSignOut={signOutUser}
          onOpenPublishHub={handleOpenPublishHub}
        />

        {/* Mobile / App Top Menu Strip */}
        <MobileTopMenuStrip
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          user={user}
          onSignIn={signInWithGoogle}
        />

        <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-5 space-y-6">
          {activeTab === 'home' && (
            <JarvasHomeView
              feedTab={feedTab}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              onNavigate={setActiveTab}
              onLaunchPromptInVideoGen={(p) => launchVideoGen('text-to-video', p)}
              onOpenMotionWithImage={(img) => {
                setCharacterImageSrc(img);
                setCharacterFile(undefined);
                setActiveTab('motion_control');
              }}
              onSelectTrend={(trend: TrendCarouselItem) => {
                setCharacterImageSrc(trend.thumbnailUrl);
                setCharacterFile(undefined);
                const matchedPreset = PRESET_DANCES.find((p) => p.id === trend.presetRefId) || PRESET_DANCES[0];
                setSelectedPreset(matchedPreset);
                setSettings((prev) => ({
                  ...prev,
                  motionPrompt: trend.prompt,
                }));
                setActiveTab('motion_control');
              }}
            />
          )}

          {(activeTab === 'explore' || activeTab === 'community') && (
            <ExploreAndCommunityView
              mode={activeTab === 'community' ? 'community' : 'explore'}
              searchQuery={searchQuery}
              onUseTemplate={handleUseChoreographyTemplate}
              onLaunchPromptInVideoGen={(p) => launchVideoGen('text-to-video', p)}
            />
          )}

          {activeTab === 'omni' && (
            <OmniStudioView
              onNavigate={setActiveTab}
              onLaunchInVideoGen={(p) => launchVideoGen('text-to-video', p)}
            />
          )}

          {activeTab === 'all_tools' && <AllToolsDirectoryView onNavigate={setActiveTab} />}

          {activeTab === 'api' && <ApiDeveloperView capabilities={capabilities} />}

          {activeTab === 'my_space' && (
            <MySpaceView
              user={user}
              account={account}
              onSignIn={signInWithGoogle}
              onNavigate={setActiveTab}
            />
          )}

          {(activeTab === 'video_gen' || activeTab === 'generate') && (
            <VideoGenerationView
              key={`${videoGenInitialMode}-${videoGenInitialPrompt?.slice(0, 12) || ''}`}
              initialMode={videoGenInitialMode}
              initialPrompt={videoGenInitialPrompt}
              media={mediaList}
              favoriteIds={favoriteMediaIds}
              searchQuery={searchQuery}
              capabilities={capabilities}
              selectedModel={selectedModel}
              onSelectModel={setSelectedModel}
              onToggleFavorite={toggleFavoriteMedia}
              onRefreshVault={loadDashboard}
              onOpenPublishModal={handleOpenPublishModal}
              onAddNotification={addNotification}
            />
          )}

          {(activeTab === 'motion_control' || activeTab === 'dance_clone') && (
            <MotionControlView
              isDanceCloneMode={activeTab === 'dance_clone'}
              characterImageSrc={characterImageSrc}
              onImageSelected={handleImageSelected}
              referenceVideoSrc={referenceVideoSrc}
              referenceVideoDuration={referenceVideoDuration}
              onVideoSelected={handleVideoSelected}
              selectedPreset={selectedPreset}
              onSelectPreset={(p) => {
                setSelectedPreset(p);
                setReferenceVideoDuration(p.duration);
                setSettings((prev) => ({ ...prev, duration: p.duration }));
              }}
              settings={settings}
              onChangeSettings={(updated) => setSettings((prev) => ({ ...prev, ...updated }))}
              engineStatus={engineStatus}
              generationHistory={generationHistory}
              isGenerating={isGenerating}
              onGenerate={handleGenerateDance}
              generationResult={generationResult}
              onResetResult={() => setGenerationResult(null)}
              analysisData={analysisData}
              errorMessage={errorMessage}
              onDismissError={() => setErrorMessage(null)}
              engineNotice={engineNotice}
              onDismissEngineNotice={() => setEngineNotice(null)}
              onSaveProject={handleSaveDanceProjectToCloud}
              projectSavedNotice={projectSavedNotice}
              onDismissSavedNotice={() => setProjectSavedNotice(null)}
              onPublishToSocial={handlePublishCurrentResult}
              onOpenArchSpecs={() => setIsArchModalOpen(true)}
              onNavigateTab={setActiveTab}
              onSelectVideoGenMode={(m) => launchVideoGen(m)}
            />
          )}

          {activeTab === 'story_studio' && (
            <StoryStudioView onRefreshVault={loadDashboard} onOpenPublishModal={handleOpenPublishModal} />
          )}

          {activeTab === 'image_gen' && (
            <ImageGenerationView
              localAssets={localAssets}
              onAddAsset={addLocalAsset}
              onAddNotification={addNotification}
            />
          )}

          {activeTab === 'ai_avatar' && (
            <AIAvatarView
              onRefreshVault={loadDashboard}
              onOpenPublishModal={handleOpenPublishModal}
              onAddNotification={addNotification}
            />
          )}

          {activeTab === 'canvas' && <CanvasWorkspaceView />}

          {(activeTab === 'assets' ||
            activeTab === 'projects' ||
            activeTab === 'downloads' ||
            activeTab === 'published' ||
            activeTab === 'liked') && (
            <AssetsAndProjectsView
              mode={activeTab}
              media={mediaList}
              localAssets={localAssets}
              onAddLocalAsset={addLocalAsset}
              onRemoveLocalAsset={removeLocalAsset}
              favoriteMediaIds={favoriteMediaIds}
              onToggleFavoriteMedia={toggleFavoriteMedia}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              onOpenPublishModal={handleOpenPublishModal}
              onRefreshVault={loadDashboard}
              onNavigate={setActiveTab}
            />
          )}

          {activeTab === 'notifications' && (
            <NotificationsView notifications={notifications} onMarkAllRead={markAllNotificationsRead} />
          )}

          {activeTab === 'help' && <HelpSupportView onNavigate={setActiveTab} />}

          {activeTab === 'plans' && <PricingPlansView onGoToSettings={() => setActiveTab('settings')} />}

          {activeTab === 'settings' && (
            <div className="space-y-6 animate-fadeIn">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-white/[0.08]">
                <div>
                  <h2 className="text-xl font-bold text-white tracking-tight">
                    JARVAS Account, AI Engines &amp; Social Channels
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Manage your Google creator profile, AI GPU tokens, character library, and OAuth social accounts.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setIsArchModalOpen(true)}
                  className="px-4 py-2 text-xs font-semibold text-emerald-300 bg-emerald-950/40 border border-emerald-500/35 rounded-xl flex items-center gap-1.5 min-h-[40px]"
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>Architecture Specs</span>
                </button>
              </div>

              <div className="rounded-2xl bg-[#0b0d12] border border-white/[0.08] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="text-xs font-mono text-emerald-400 uppercase">Creator Account (Firebase Auth)</div>
                  <div className="text-base font-bold text-white mt-0.5">
                    {user ? `${user.displayName || 'Creator'} (${user.email})` : 'Guest Creator'}
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5">
                    {user
                      ? '100% FREE · Unlimited access across all JARVAS studios'
                      : '100% FREE — Sign in with Google only if you want cloud project sync.'}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {user && (
                    <select
                      value={account?.preferredEngine || 'wan_replicate'}
                      onChange={(e) => updateUserPreferences({ preferredEngine: e.target.value })}
                      className="px-3 py-2 text-xs bg-[#050608] border border-white/10 rounded-xl text-white min-h-[40px]"
                    >
                      <option value="wan_replicate">Default: Wan 2.2 Cloud</option>
                      <option value="fal_wan">Default: Fal.ai Wan 2.1</option>
                      <option value="mimicmotion_comfyui">Default: MimicMotion GPU</option>
                    </select>
                  )}
                  {user ? (
                    <button
                      type="button"
                      onClick={signOutUser}
                      className="px-4 py-2 text-xs font-semibold text-slate-200 bg-white/10 hover:bg-white/15 border border-white/15 rounded-xl min-h-[40px]"
                    >
                      Sign Out
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={signInWithGoogle}
                      className="px-4 py-2 text-xs font-extrabold text-[#04070a] bg-gradient-to-r from-[#4ade80] to-[#22c55e] rounded-xl min-h-[40px]"
                    >
                      Sign In with Google
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-2xl bg-[#0b0d12] border border-white/[0.08] p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-white flex items-center gap-2">
                      <Cpu className="w-4 h-4 text-emerald-400" />
                      <span>Wan 2.1 / Wan 2.2 &amp; Fal.ai</span>
                    </span>
                    <span className={`text-xs font-mono ${wanReady ? 'text-emerald-400' : 'text-amber-300'}`}>
                      {wanReady ? 'Configured' : 'Token Required'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400">
                    Open-weights video &amp; motion transfer via <code className="text-emerald-300">REPLICATE_API_TOKEN</code> or <code className="text-emerald-300">FAL_KEY</code>.
                  </p>
                </div>

                <div className="rounded-2xl bg-[#0b0d12] border border-white/[0.08] p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-white flex items-center gap-2">
                      <Server className="w-4 h-4 text-indigo-400" />
                      <span>Self-Hosted MimicMotion (ComfyUI)</span>
                    </span>
                    <span className={`text-xs font-mono ${comfyOnline ? 'text-emerald-400' : 'text-slate-400'}`}>
                      {comfyOnline ? 'Online' : 'Offline / Unconfigured'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400">
                    Private CUDA workstation integration via <code className="text-emerald-300">COMFYUI_URL</code>.
                  </p>
                </div>
              </div>

              <CharacterLibraryView />
              <RenderQueueView />

              <SocialAccountsPanel
                accounts={connectedAccounts}
                setup={dashboard?.setup}
                onRefreshDashboard={loadDashboard}
              />

              <PublishingDashboard
                accounts={connectedAccounts}
                media={mediaList}
                jobs={dashboard?.jobs || []}
                onRefreshDashboard={loadDashboard}
                onOpenPublishModal={handleOpenPublishModal}
              />

              <HistoryActivityView
                generationHistory={generationHistory}
                jobs={dashboard?.jobs || []}
                media={mediaList}
                onGoToStudio={() => setActiveTab('motion_control')}
              />
            </div>
          )}
        </main>
      </div>

      {/* Persistent JARVAS AI Assistant */}
      <JarvasChatDrawer activeTab={activeTab} />

      {isGenerating && <PipelineModal progress={pipelineProgress} />}

      <PublishModal
        isOpen={isPublishModalOpen}
        onClose={() => setIsPublishModalOpen(false)}
        media={publishModalMedia}
        accounts={connectedAccounts}
        initialPlatforms={publishModalPlatforms}
        onCompleted={loadDashboard}
      />

      <ArchitectureSpecsModal isOpen={isArchModalOpen} onClose={() => setIsArchModalOpen(false)} />

      {/* Mobile Create Quick-Launch Drawer triggered by BIG GREEN + CENTER BUTTON */}
      {isCreateMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex items-end justify-center bg-black/75 backdrop-blur-sm p-3">
          <div className="w-full max-w-md rounded-2xl bg-[#0d1016] border border-white/15 p-4 space-y-3 mb-14 animate-fadeIn">
            <div className="flex items-center justify-between pb-2 border-b border-white/[0.08]">
              <span className="text-sm font-extrabold text-white">Create with JARVAS</span>
              <button
                type="button"
                onClick={() => setIsCreateMenuOpen(false)}
                className="w-8 h-8 rounded-lg bg-white/5 text-slate-300 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 gap-2">
              {[
                {
                  label: 'Text to Video',
                  desc: 'Generate cinema shots from text prompts',
                  icon: Video,
                  action: () => launchVideoGen('text-to-video'),
                },
                {
                  label: 'Image to Video',
                  desc: 'Animate any portrait or scene still',
                  icon: ImageIcon,
                  action: () => launchVideoGen('image-to-video'),
                },
                {
                  label: 'Motion Control',
                  desc: 'Motion Control 3.0 character & dance transfer',
                  icon: Activity,
                  action: () => setActiveTab('motion_control'),
                },
                {
                  label: 'Dance Clone',
                  desc: 'Side-by-side dance choreography cloning',
                  icon: Sparkles,
                  action: () => setActiveTab('dance_clone'),
                },
                {
                  label: 'Story Mode',
                  desc: 'Netflix-style Unreal Engine 5 episode series',
                  icon: Clapperboard,
                  action: () => setActiveTab('story_studio'),
                },
              ].map((opt) => {
                const Icon = opt.icon;
                return (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => {
                      opt.action();
                      setIsCreateMenuOpen(false);
                    }}
                    className="p-3 rounded-xl bg-[#050608] hover:bg-white/[0.06] border border-white/[0.08] flex items-center gap-3 text-left"
                  >
                    <span className="w-9 h-9 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4" />
                    </span>
                    <div>
                      <div className="text-xs font-bold text-white">{opt.label}</div>
                      <div className="text-[11px] text-slate-400">{opt.desc}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* MOBILE APP BOTTOM NAV BAR: Home | Explore | + BIG GREEN CENTER BUTTON | Assets | My Space */}
      <nav
        className="fixed bottom-0 inset-x-0 z-40 lg:hidden bg-[#07080c]/95 backdrop-blur-xl border-t border-white/[0.08] px-2 py-1.5 flex items-center justify-around"
        aria-label="Mobile Bottom Navigation"
      >
        <button
          type="button"
          onClick={() => setActiveTab('home')}
          className={`flex flex-col items-center gap-0.5 text-[11px] font-medium px-2 py-1 min-h-[44px] justify-center ${
            activeTab === 'home' ? 'text-white' : 'text-slate-400'
          }`}
        >
          <Home className={`w-4 h-4 ${activeTab === 'home' ? 'text-emerald-400' : 'text-slate-400'}`} />
          <span>Home</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('explore')}
          className={`flex flex-col items-center gap-0.5 text-[11px] font-medium px-2 py-1 min-h-[44px] justify-center ${
            activeTab === 'explore' ? 'text-white' : 'text-slate-400'
          }`}
        >
          <Compass className={`w-4 h-4 ${activeTab === 'explore' ? 'text-emerald-400' : 'text-slate-400'}`} />
          <span>Explore</span>
        </button>

        {/* + BIG GREEN CENTER BUTTON */}
        <button
          type="button"
          onClick={() => setIsCreateMenuOpen((v) => !v)}
          className="-mt-5 w-12 h-12 rounded-2xl bg-gradient-to-br from-[#4ade80] to-[#22c55e] text-[#04070a] shadow-lg shadow-emerald-500/35 flex items-center justify-center border-2 border-[#050608] active:scale-95 transition-transform"
          aria-label="Open Quick Create Menu"
        >
          <Plus className="w-6 h-6 stroke-[2.8]" />
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('assets')}
          className={`flex flex-col items-center gap-0.5 text-[11px] font-medium px-2 py-1 min-h-[44px] justify-center ${
            activeTab === 'assets' ? 'text-white' : 'text-slate-400'
          }`}
        >
          <FolderOpen className={`w-4 h-4 ${activeTab === 'assets' ? 'text-emerald-400' : 'text-slate-400'}`} />
          <span>Assets</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('my_space')}
          className={`flex flex-col items-center gap-0.5 text-[11px] font-medium px-2 py-1 min-h-[44px] justify-center ${
            activeTab === 'my_space' ? 'text-white' : 'text-slate-400'
          }`}
        >
          <UserIcon className={`w-4 h-4 ${activeTab === 'my_space' ? 'text-emerald-400' : 'text-slate-400'}`} />
          <span>My Space</span>
        </button>
      </nav>
    </div>
  );
}
