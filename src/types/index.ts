export interface PoseKeypoint {
  x: number;
  y: number;
  z?: number;
  confidence?: number;
}

export interface HandKeypoints {
  wrist: PoseKeypoint;
  thumb: PoseKeypoint[];
  index: PoseKeypoint[];
  middle: PoseKeypoint[];
  ring: PoseKeypoint[];
  pinky: PoseKeypoint[];
}

export interface FacialExpressionFrame {
  timestamp: number;
  blinkLeft: number;
  blinkRight: number;
  smileScore: number;
  mouthOpen: number;
  eyebrowRaise: number;
  headPitch: number;
  headYaw: number;
  headRoll: number;
  gazeX: number;
  gazeY: number;
}

export interface CameraMotionFrame {
  timestamp: number;
  zoomFactor: number;
  panX: number;
  panY: number;
  tiltAngle: number;
  rotationAngle: number;
  cameraDistance: number;
  isMoving: boolean;
}

export interface SkeletonPose {
  timestamp: number;
  keypoints: { [jointName: string]: PoseKeypoint };
  leftHand?: HandKeypoints;
  rightHand?: HandKeypoints;
  faceExpression?: FacialExpressionFrame;
  cameraMotion?: CameraMotionFrame;
  chestAngle?: number;
  spineAngle?: number;
  hipTilt?: number;
  isBeatHit?: boolean;
}

export interface ChoreographySegment {
  time: string;
  action: string;
  energy: number;
  cameraAction?: string;
  expressionNote?: string;
}

export interface MotionAnalysisData {
  danceStyle: string;
  estimatedBpm: number;
  movementIntensity: string;
  choreographyTimeline: ChoreographySegment[];
  personIdentity: {
    detectedHair?: string;
    detectedWardrobe?: string;
    recommendedIKPreservation?: string;
    facePreservationScore?: number;
  };
  cameraDynamics?: {
    dominantMovement: string;
    zoomRange: string;
    panTracking: string;
  };
  expressionDynamics?: {
    smileFrequency: string;
    headTiltIntensity: string;
    eyeContactScore: number;
  };
  kinematicNotes: string;
}

export type EngineMode = 'wan_replicate' | 'fal_wan' | 'mimicmotion_comfyui' | 'local_browser';

export type SidebarTab =
  | 'home'
  | 'explore'
  | 'assets'
  | 'omni'
  | 'generate'
  | 'video_gen'
  | 'motion_control'
  | 'dance_clone'
  | 'story_studio'
  | 'image_gen'
  | 'ai_avatar'
  | 'canvas'
  | 'all_tools'
  | 'api'
  | 'my_space'
  | 'projects'
  | 'downloads'
  | 'published'
  | 'liked'
  | 'community'
  | 'notifications'
  | 'settings'
  | 'help'
  | 'plans';

export interface MotionLibraryPreset {
  id: string;
  title: string;
  category: string;
  hot?: boolean;
  durationSec: number;
  bpm: number;
  thumbnailUrl: string;
  presetRefId: string;
  description: string;
}

export interface FeedVideoItem {
  id: string;
  title: string;
  creator: string;
  likesDisplay: string;
  likesCount: number;
  durationLabel?: string;
  thumbnailUrl: string;
  category: 'For You' | 'Shorts' | '3.0 Model' | 'Motion Control' | 'Creatives';
  feedTab: 'Recommended' | 'Follows' | 'Events';
  prompt: string;
}

export interface TrendCarouselItem {
  id: string;
  title: string;
  subtitle: string;
  badge?: string;
  thumbnailUrl: string;
  presetRefId: string;
  prompt: string;
}

export interface MotionBrushStroke {
  points: Array<{ x: number; y: number }>;
  size: number;
  autoSegmented?: boolean;
}

export interface MotionBrushArrow {
  startX: number;
  startY: number;
  endX: number;
  endY: number;
}

export interface MotionBrushAreaTrack {
  areaIndex: number; // 1..6
  label: string;
  trackLabel: string;
  color: string;
  strokes: MotionBrushStroke[];
  arrow: MotionBrushArrow | null;
}

export interface MotionBrushConfig {
  imageSrc: string;
  fileName: string;
  autoSegmentation: boolean;
  areas: MotionBrushAreaTrack[];
  staticStrokes: MotionBrushStroke[];
  motionSummaryPrompt: string;
}

export type PlanTier = 'free' | 'creator' | 'pro' | 'studio';

export interface UserAccountDoc {
  ownerId: string;
  displayName: string;
  email: string;
  photoURL?: string;
  planTier: PlanTier;
  creditsRemaining: number;
  monthlyQuota: number;
  preferredEngine: string;
  createdAt?: any;
  updatedAt?: any;
}

export interface StudioProjectRecord {
  id: string;
  ownerId: string;
  type: 'dance' | 'story';
  title: string;
  status: 'draft' | 'active' | 'archived';
  thumbnailUrl?: string;
  configSummary: string;
  createdAt?: any;
  updatedAt?: any;
}

export type VoiceOption = 'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr';

export interface CharacterProfile {
  id: string;
  ownerId?: string;
  name: string;
  role: string;
  appearancePrompt: string;
  hairStyle: string;
  outfit: string;
  voiceName: VoiceOption;
  referenceImageUrl?: string;
  createdAt?: any;
  updatedAt?: any;
}

export const STORY_GENRES = [
  'Drama',
  'Action',
  'Science Fiction',
  'Mystery',
  'Adventure',
  'Romance',
  'Fantasy',
  'Horror',
  'Comedy',
  "Children's Stories",
] as const;

export type StoryGenre = (typeof STORY_GENRES)[number];

export const ANIMATION_STYLES = [
  'Unreal Engine 5 Ultra-Realistic Cinema',
  'Realistic live-action cinema',
  'Photorealistic IMAX film',
  '3D animation',
  'Anime',
  'Fantasy illustration',
  'Comic-book',
] as const;

export type AnimationStyle = (typeof ANIMATION_STYLES)[number];

export interface StoryScene {
  sceneNumber: number;
  title: string;
  setting: string;
  durationSeconds: number;
  visualPrompt: string;
  cameraDirection: string;
  narrationText: string;
  dialogueSpeaker: string;
  dialogueLine: string;
  sfxCue: string;
  musicCue: string;
  charactersInScene: string[];
  imageUrl?: string;
  audioDataUrl?: string;
}

export interface StoryEpisode {
  id: string;
  ownerId?: string;
  storyId: string;
  episodeNumber: number;
  title: string;
  description: string;
  openingNote: string;
  closingNote: string;
  cliffhanger?: string;
  musicMood: string;
  scenes: StoryScene[];
  status: 'scripted' | 'audio_ready' | 'assembled' | 'completed';
  createdAt?: any;
  updatedAt?: any;
}

export interface StoryProjectRecord {
  id: string;
  ownerId: string;
  title: string;
  genre: string;
  animationStyle: string;
  episodeDurationMin: number;
  episodeCount: number;
  language: string;
  narrationVoice: VoiceOption;
  aspectRatio: '9:16' | '16:9' | '1:1';
  quality: '720p' | '1080p';
  storyText: string;
  synopsis: string;
  locations: string[];
  characterIds: string[];
  status: 'draft' | 'planned' | 'rendering' | 'completed';
  createdAt?: any;
  updatedAt?: any;
}

export interface RenderJobRecord {
  id: string;
  ownerId: string;
  module: 'dance' | 'story';
  title: string;
  provider: string;
  status: 'queued' | 'processing' | 'completed' | 'failed' | 'setup_required';
  progress: number;
  outputMediaId?: string;
  errorMessage?: string;
  createdAt?: any;
  updatedAt?: any;
}

export interface DownloadRecord {
  id: string;
  ownerId: string;
  title: string;
  module: 'dance' | 'story';
  format: string;
  aspectRatio: '9:16' | '16:9' | '1:1';
  quality: '720p' | '1080p';
  mediaId?: string;
  createdAt?: any;
}

export interface GenerationHistoryEntry {
  id: string;
  createdAt: string;
  title: string;
  engine: EngineMode;
  aspectRatio: '9:16' | '16:9' | '1:1';
  quality: '720p' | '1080p';
  duration: number;
  status: 'completed' | 'failed' | 'setup_required';
  detail: string;
  mediaId?: string;
}

export interface GenerationSettings {
  aspectRatio: '9:16' | '16:9' | '1:1';
  quality: '720p' | '1080p';
  motionAccuracy: 'Standard' | 'High';
  motionStrength: number;
  danceSpeed: 0.75 | 1 | 1.25;
  duration: number;
  backgroundMode: 'preserve_subject' | 'cyber_stage' | 'reference_bg';
  identityWeight: number;
  preserveOriginalClothing: boolean;
  temporalSmoothing: boolean;
  enableCameraMotionTransfer: boolean;
  enableFacialExpressions: boolean;
  enableHandTracking: boolean;
  engineMode: EngineMode;
  localBackendUrl: string;
  characterOrientation: 'video' | 'image';
  keepAudio: boolean;
  bodyMotion: boolean;
  faceMotion: boolean;
  headMotion: boolean;
  cameraMotion: boolean;
  motionPrompt?: string;
  motionBrush?: MotionBrushConfig | null;
}

export interface PresetDance {
  id: string;
  title: string;
  genre: string;
  duration: number;
  bpm: number;
  difficulty: string;
  description: string;
  signatureMoves: string[];
  cameraStyle: string;
  expressionStyle: string;
  previewColor: string;
}

export interface CharacterPreset {
  id: string;
  name: string;
  tag: string;
  imagePath: string;
  clothing: string;
}

export type PipelineStage =
  | 'idle'
  | 'extracting_motion'
  | 'tracking_camera'
  | 'analyzing_identity'
  | 'retargeting_kinematics'
  | 'synthesizing_frames'
  | 'encoding_video'
  | 'completed'
  | 'error';

export interface PipelineProgress {
  stage: PipelineStage;
  percent: number;
  currentAction: string;
  framesProcessed?: number;
  totalFrames?: number;
  currentCameraState?: string;
  currentExpressionState?: string;
}

export type SocialPlatform = 'tiktok' | 'instagram' | 'facebook';

export interface SocialPageSummary {
  pageId: string;
  pageName: string;
  pictureUrl?: string;
}

export interface ConnectedSocialAccount {
  id: string;
  platform: SocialPlatform;
  accountId: string;
  displayName: string;
  username?: string;
  avatarUrl?: string;
  status: 'connected' | 'expired' | 'error';
  lastError?: string;
  expiresAt?: number;
  scopes: string[];
  igUserId?: string;
  selectedPageId?: string;
  pages?: SocialPageSummary[];
  creatorInfo?: {
    privacyLevelOptions?: string[];
    maxVideoDurationSec?: number;
    stitchDisabled?: boolean;
    duetDisabled?: boolean;
    commentDisabled?: boolean;
    isAuditedEstimate?: boolean;
  };
  connectedAt: string;
  updatedAt: string;
}

export interface PlatformSetupInfo {
  configured: boolean;
  callbackUrl: string;
  requiredEnvVars: string[];
  requiredScopes: string[];
  appReviewNote: string;
}

export interface VaultMediaItem {
  id: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  durationSec: number;
  aspectRatio: string;
  width?: number;
  height?: number;
  sourceEngine:
    | 'wan-2.2-animate'
    | 'mimicmotion-comfyui'
    | 'pose-preview'
    | 'story-episode-composer'
    | 'wan-2.1-t2v'
    | 'wan-2.1-i2v'
    | 'avatar-composer';
  title: string;
  createdAt: string;
  localUrl: string;
  instagramValidation?: {
    valid: boolean;
    warnings: string[];
    errors: string[];
  };
}

export interface PlatformPublishResult {
  platform: SocialPlatform;
  status: 'idle' | 'publishing' | 'published' | 'scheduled' | 'failed';
  scheduleMode?: 'platform_native' | 'app_queue';
  scheduledFor?: string;
  externalPostId?: string;
  publishId?: string;
  permalink?: string;
  error?: string;
  errorCode?: string;
  requiresAuditNotice?: boolean;
  attemptedAt?: string;
  completedAt?: string;
}

export interface PublishJobRecord {
  id: string;
  mediaId: string;
  overallStatus: 'draft' | 'ready' | 'publishing' | 'published' | 'partial' | 'failed' | 'scheduled' | 'canceled';
  scheduledFor?: string | null;
  configs: {
    tiktok?: {
      enabled: boolean;
      caption: string;
      hashtags: string;
      privacyLevel: 'PUBLIC_TO_EVERYONE' | 'MUTUAL_FOLLOW_FRIENDS' | 'FOLLOWER_OF_CREATOR' | 'SELF_ONLY';
      publishMode: 'direct' | 'inbox_draft';
      disableDuet: boolean;
      disableStitch: boolean;
      disableComment: boolean;
      isAigc: boolean;
    };
    instagram?: {
      enabled: boolean;
      caption: string;
      hashtags: string;
      shareToFeed: boolean;
    };
    facebook?: {
      enabled: boolean;
      pageId: string;
      caption: string;
      hashtags: string;
    };
  };
  results: {
    tiktok?: PlatformPublishResult;
    instagram?: PlatformPublishResult;
    facebook?: PlatformPublishResult;
  };
  createdAt: string;
  updatedAt: string;
}

export interface DashboardPayload {
  success: boolean;
  setup: {
    tiktok: PlatformSetupInfo;
    instagram: PlatformSetupInfo;
    facebook: PlatformSetupInfo;
  };
  accounts: ConnectedSocialAccount[];
  media: VaultMediaItem[];
  jobs: PublishJobRecord[];
}

export interface MotionEngineStatusPayload {
  purpose: string;
  engines: {
    wan22: {
      id: string;
      model: string;
      configured: boolean;
      missingRequirements: string[];
    };
    mimicMotionSelfHosted: {
      id: string;
      configured: boolean;
      online: boolean;
      hardware?: any;
      missingRequirements: string[];
    };
  };
}

export interface ProductionCapabilitiesPayload {
  success: boolean;
  platform: string;
  providers: {
    storyBrain: { configured: boolean; model: string; capabilities: string[] };
    voiceAudio: { configured: boolean; narrationModel: string; dialogueModel: string; voices: string[]; outputFormat: string };
    danceTransfer: { wan22Configured: boolean; comfyUiConfigured: boolean };
    sceneMedia: {
      replicateImageConfigured: boolean;
      replicateVideoConfigured: boolean;
      comfyUiConfigured: boolean;
      browserEpisodeAssemblerReady: boolean;
      paidGeminiMediaEnabled: boolean;
    };
  };
}

export interface UploadedReferenceAsset {
  id: string;
  kind: 'image' | 'video' | 'audio';
  name: string;
  dataUrl: string;
  mimeType: string;
  sizeBytes: number;
}

export interface LocalAssetItem {
  id: string;
  kind: 'image' | 'audio';
  name: string;
  folder: string;
  source: 'uploaded' | 'generated';
  url: string;
  createdAt: string;
}

export interface AppNotification {
  id: string;
  title: string;
  detail: string;
  category: 'render' | 'publish' | 'system';
  createdAt: string;
  read: boolean;
}

export interface CommunityShowcasePost {
  id: string;
  title: string;
  creatorName: string;
  creatorHandle: string;
  creatorAvatar: string;
  thumbnailUrl: string;
  category: 'Trending' | 'Cinema' | 'Motion Control' | 'Story Film';
  aspectRatio: '9:16' | '16:9' | '1:1';
  durationLabel: string;
  views: number;
  likes: number;
  comments: Array<{ id: string; author: string; text: string; createdAt: string }>;
  prompt: string;
  isNew?: boolean;
}
