import React, { useState } from 'react';
import {
  Compass,
  Video,
  Activity,
  Clapperboard,
  Image as ImageIcon,
  UserCheck,
  Workflow,
  Heart,
  MessageSquare,
  Share2,
  UserPlus,
  Check,
  Bell,
  HelpCircle,
  ArrowRight,
  Play,
  X,
} from 'lucide-react';
import {
  AppNotification,
  CommunityShowcasePost,
  ProductionCapabilitiesPayload,
  SidebarTab,
  VaultMediaItem,
} from '../types';
import { EXPLORE_TEMPLATES, ExploreTemplateItem } from '../data/choreographyCatalog';

export const COMMUNITY_SHOWCASE_POSTS: CommunityShowcasePost[] = [
  {
    id: 'post_kpop_neon',
    title: 'Neon Stage Dance Motion Copy (128 BPM)',
    creatorName: 'Kenji Sato',
    creatorHandle: '@kenjimotion',
    creatorAvatar: '/src/assets/images/explore_kpop_stage_1795508629433.jpg',
    thumbnailUrl: '/src/assets/images/motion_stage_cyber_1794171584517.jpg',
    category: 'Motion Control',
    aspectRatio: '16:9',
    durationLabel: '15s',
    views: 18420,
    likes: 1240,
    prompt: 'Studio stage performance motion transfer preserving tailored jacket lighting and sharp wrist isolations.',
    comments: [
      { id: 'c1', author: 'Maya L.', text: 'Clothing folds stayed locked across every spin.', createdAt: '2h ago' },
    ],
    isNew: true,
  },
  {
    id: 'post_street_groove',
    title: 'Obsidian Alley Street Groove (9:16 Reels)',
    creatorName: 'Andre Rivera',
    creatorHandle: '@andrefilms',
    creatorAvatar: '/src/assets/images/demo_portrait_dancer_1794171585267.jpg',
    thumbnailUrl: '/src/assets/images/explore_street_groove_1795508630339.jpg',
    category: 'Trending',
    aspectRatio: '9:16',
    durationLabel: '18s',
    views: 31200,
    likes: 2890,
    prompt: 'High-contrast low-angle hip-hop bounce transferred onto technical shell portrait.',
    comments: [],
    isNew: true,
  },
  {
    id: 'post_urban_cinema',
    title: 'Midnight Portrait Choreography Study',
    creatorName: 'Sarah Mercer',
    creatorHandle: '@sarahcinematix',
    creatorAvatar: '/src/assets/images/demo_portrait_urban_1794171584540.jpg',
    thumbnailUrl: '/src/assets/images/demo_portrait_urban_1794171584540.jpg',
    category: 'Cinema',
    aspectRatio: '9:16',
    durationLabel: '15s',
    views: 9410,
    likes: 760,
    prompt: 'Realistic live-action 35mm shallow depth of field framing with smooth upper-body motion sync.',
    comments: [],
  },
  {
    id: 'post_silhouette_study',
    title: 'Precision DWPose Footwork Benchmark',
    creatorName: 'Marcus Vance',
    creatorHandle: '@mvance_rig',
    creatorAvatar: '/src/assets/images/demo_portrait_dancer_1794171585267.jpg',
    thumbnailUrl: '/src/assets/images/sample_dance_preview_1794171586385.jpg',
    category: 'Story Film',
    aspectRatio: '9:16',
    durationLabel: '14s',
    views: 14850,
    likes: 1105,
    prompt: 'Full-body silhouette alignment for crisp cutting-shapes footwork transfer.',
    comments: [],
  },
];

export const HomeDashboardView: React.FC<{
  onNavigate: (tab: SidebarTab) => void;
  onUseTemplate: (tpl: ExploreTemplateItem) => void;
  mediaList: VaultMediaItem[];
  projectsCount: number;
  charactersCount: number;
  capabilities: ProductionCapabilitiesPayload | null;
}> = ({ onNavigate, onUseTemplate, mediaList, projectsCount, charactersCount, capabilities }) => {
  const studioTools: Array<{
    tab: SidebarTab;
    title: string;
    subtitle: string;
    icon: React.ComponentType<{ className?: string }>;
    accent: string;
  }> = [
    {
      tab: 'video_gen',
      title: 'Video Generation',
      subtitle: 'Text-to-Video, Image-to-Video, Reference-to-Video with Prompt Enhancer',
      icon: Video,
      accent: 'text-cyan-400',
    },
    {
      tab: 'motion_control',
      title: 'Motion Control',
      subtitle: 'Transfer dance & body choreography from any video onto a target photo',
      icon: Activity,
      accent: 'text-violet-400',
    },
    {
      tab: 'story_studio',
      title: 'Story Studio',
      subtitle: 'Convert written stories into multi-episode live-action or animated films',
      icon: Clapperboard,
      accent: 'text-indigo-400',
    },
    {
      tab: 'image_gen',
      title: 'Image Generation',
      subtitle: 'Generate 35mm cinema stills and concept portraits',
      icon: ImageIcon,
      accent: 'text-blue-400',
    },
    {
      tab: 'ai_avatar',
      title: 'AI Avatar',
      subtitle: 'Create voiced presenter clips from portrait + Gemini TTS WAV',
      icon: UserCheck,
      accent: 'text-emerald-400',
    },
    {
      tab: 'canvas',
      title: 'Canvas Workflow',
      subtitle: 'Visual node pipeline linking prompts, cast, voices & final export',
      icon: Workflow,
      accent: 'text-cyan-300',
    },
  ];

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Executive Hero Banner */}
      <section className="rounded-2xl bg-gradient-to-br from-[#0e121f] via-[#0b0e18] to-[#080a10] border border-white/[0.08] p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-3 max-w-2xl">
          <div className="text-[11px] font-mono text-cyan-300 uppercase tracking-wider">
            MotionVerse AI Studio Workspace
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight text-balance">
            Direct Realistic Cinema, Dance Motion Transfers &amp; Episodic Stories
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
            Transfer full-body dance choreography onto uploaded portraits, script multi-episode films with voice narration, and publish to social channels from one unified dark studio.
          </p>
          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => onNavigate('video_gen')}
              className="px-5 py-2.5 text-xs font-bold text-white bg-gradient-to-r from-violet-600 via-indigo-600 to-cyan-500 rounded-xl flex items-center gap-2 min-h-[42px]"
            >
              <span>Open Video Generation</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('motion_control')}
              className="px-4 py-2.5 text-xs font-semibold text-slate-200 bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 rounded-xl min-h-[42px]"
            >
              Launch Motion Control
            </button>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3 shrink-0">
          <div className="p-4 rounded-xl bg-[#07090f] border border-white/[0.08]">
            <div className="text-xl font-extrabold font-mono text-white tabular-nums">{mediaList.length}</div>
            <div className="text-[11px] text-slate-400 mt-0.5">Vault Videos</div>
          </div>
          <div className="p-4 rounded-xl bg-[#07090f] border border-white/[0.08]">
            <div className="text-xl font-extrabold font-mono text-white tabular-nums">{projectsCount}</div>
            <div className="text-[11px] text-slate-400 mt-0.5">Projects</div>
          </div>
          <div className="p-4 rounded-xl bg-[#07090f] border border-white/[0.08]">
            <div className="text-xl font-extrabold font-mono text-white tabular-nums">{charactersCount}</div>
            <div className="text-[11px] text-slate-400 mt-0.5">Characters</div>
          </div>
        </div>
      </section>

      {/* Studio Suite Tools */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-white">Creative Production Suite</h3>
          <span className="text-xs font-mono text-slate-400">
            Story &amp; TTS: {capabilities?.providers?.storyBrain?.configured ? 'Ready' : 'Check Key'} · GPU Video:{' '}
            {capabilities?.providers?.sceneMedia?.replicateVideoConfigured ? 'Ready' : 'Token Needed'}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {studioTools.map((tool) => {
            const Icon = tool.icon;
            return (
              <button
                key={tool.tab}
                type="button"
                onClick={() => onNavigate(tool.tab)}
                className="p-5 rounded-2xl bg-[#0d1018] hover:bg-[#121622] border border-white/[0.08] hover:border-indigo-400/40 text-left transition-all flex flex-col justify-between gap-3"
              >
                <div className="flex items-center justify-between">
                  <Icon className={`w-5 h-5 ${tool.accent}`} />
                  <ArrowRight className="w-4 h-4 text-slate-500" />
                </div>
                <div>
                  <div className="text-sm font-bold text-white">{tool.title}</div>
                  <p className="text-xs text-slate-400 mt-1 leading-relaxed">{tool.subtitle}</p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Featured Reference Templates */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-white">Featured Motion Control Presets</h3>
          <button
            type="button"
            onClick={() => onNavigate('explore')}
            className="text-xs font-semibold text-cyan-300 hover:text-cyan-200"
          >
            Explore Showcase
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {EXPLORE_TEMPLATES.slice(0, 3).map((tpl) => (
            <div
              key={tpl.id}
              className="rounded-2xl bg-[#0d1018] border border-white/[0.08] overflow-hidden flex flex-col"
            >
              <div className="relative aspect-[4/3] bg-black">
                <img src={tpl.imagePath} alt={tpl.title} className="w-full h-full object-cover object-top" />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0d1018] via-transparent to-transparent" />
              </div>
              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                <div>
                  <div className="text-xs font-mono text-slate-400">
                    {tpl.category} · {tpl.bpm} BPM · {tpl.aspectRatio}
                  </div>
                  <div className="text-sm font-bold text-white mt-0.5">{tpl.title}</div>
                </div>
                <button
                  type="button"
                  onClick={() => onUseTemplate(tpl)}
                  className="w-full py-2 px-3 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-500 rounded-xl"
                >
                  Load in Motion Control
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};

export const ExploreAndCommunityView: React.FC<{
  mode: 'explore' | 'community';
  searchQuery: string;
  onUseTemplate: (tpl: ExploreTemplateItem) => void;
  onLaunchPromptInVideoGen: (prompt: string) => void;
}> = ({ mode, searchQuery, onUseTemplate, onLaunchPromptInVideoGen }) => {
  const [filterTab, setFilterTab] = useState<'Recommended' | 'Trending' | 'New' | 'Motion Control' | 'Cinema'>(
    'Recommended'
  );
  const [posts, setPosts] = useState<CommunityShowcasePost[]>(COMMUNITY_SHOWCASE_POSTS);
  const [likedPostIds, setLikedPostIds] = useState<string[]>([]);
  const [followedCreators, setFollowedCreators] = useState<string[]>([]);
  const [activePostModal, setActivePostModal] = useState<CommunityShowcasePost | null>(null);
  const [commentDraft, setCommentDraft] = useState('');
  const [shareToast, setShareToast] = useState<string | null>(null);

  const toggleLike = (id: string) => {
    setLikedPostIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
    setPosts((prev) =>
      prev.map((p) =>
        p.id === id ? { ...p, likes: likedPostIds.includes(id) ? p.likes - 1 : p.likes + 1 } : p
      )
    );
  };

  const toggleFollow = (handle: string) => {
    setFollowedCreators((prev) => (prev.includes(handle) ? prev.filter((h) => h !== handle) : [...prev, handle]));
  };

  const handleAddComment = (postId: string) => {
    if (!commentDraft.trim()) return;
    setPosts((prev) =>
      prev.map((p) =>
        p.id === postId
          ? {
              ...p,
              comments: [
                ...p.comments,
                { id: `cm_${Date.now()}`, author: 'You', text: commentDraft.trim(), createdAt: 'Just now' },
              ],
            }
          : p
      )
    );
    if (activePostModal?.id === postId) {
      setActivePostModal((prev) =>
        prev
          ? {
              ...prev,
              comments: [
                ...prev.comments,
                { id: `cm_${Date.now()}`, author: 'You', text: commentDraft.trim(), createdAt: 'Just now' },
              ],
            }
          : null
      );
    }
    setCommentDraft('');
  };

  const handleSharePost = async (post: CommunityShowcasePost) => {
    try {
      await navigator.clipboard?.writeText(post.prompt);
      setShareToast(`Copied prompt & showcase reference for "${post.title}".`);
      setTimeout(() => setShareToast(null), 2600);
    } catch {
      setShareToast(`Shared showcase "${post.title}".`);
    }
  };

  const filteredPosts = posts.filter((p) => {
    if (filterTab === 'Trending' && p.category !== 'Trending' && p.likes < 1200) return false;
    if (filterTab === 'New' && !p.isNew) return false;
    if (filterTab === 'Motion Control' && p.category !== 'Motion Control') return false;
    if (filterTab === 'Cinema' && p.category !== 'Cinema') return false;
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      p.title.toLowerCase().includes(q) ||
      p.creatorName.toLowerCase().includes(q) ||
      p.prompt.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6 animate-fadeIn">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-white/[0.08]">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <Compass className="w-5 h-5 text-cyan-400" />
            <span>{mode === 'community' ? 'Creator Community Showcase' : 'Explore MotionVerse Creations'}</span>
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Trending cinema studies, dance motion copies, and creator prompts ready to remix.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(['Recommended', 'Trending', 'New', 'Motion Control', 'Cinema'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilterTab(tab)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap ${
                filterTab === tab
                  ? 'bg-indigo-600 text-white font-semibold'
                  : 'bg-[#0d1018] text-slate-400 hover:text-white border border-white/[0.08]'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {shareToast && (
        <div className="p-3 rounded-xl bg-cyan-950/40 border border-cyan-500/35 text-xs text-cyan-200">{shareToast}</div>
      )}

      {/* Community / Explore Showcase Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {filteredPosts.map((post) => {
          const liked = likedPostIds.includes(post.id);
          const following = followedCreators.includes(post.creatorHandle);
          return (
            <div
              key={post.id}
              className="rounded-2xl bg-[#0d1018] border border-white/[0.08] overflow-hidden flex flex-col"
            >
              <div className="relative aspect-[3/4] bg-black group">
                <img
                  src={post.thumbnailUrl}
                  alt={post.title}
                  className="w-full h-full object-cover object-top"
                  referrerPolicy="no-referrer"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent" />
                <button
                  type="button"
                  onClick={() => setActivePostModal(post)}
                  className="absolute inset-0 flex items-center justify-center opacity-85 group-hover:opacity-100"
                  aria-label={`Inspect ${post.title}`}
                >
                  <span className="w-11 h-11 rounded-full bg-white/15 backdrop-blur-md border border-white/25 flex items-center justify-center text-white">
                    <Play className="w-4 h-4 ml-0.5" />
                  </span>
                </button>
                <div className="absolute bottom-3 left-3 right-3">
                  <div className="text-[11px] font-mono text-slate-300 tabular-nums">
                    {post.category} · {post.durationLabel} · {post.views.toLocaleString()} views
                  </div>
                  <div className="text-sm font-bold text-white truncate mt-0.5">{post.title}</div>
                </div>
              </div>

              <div className="p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <img
                      src={post.creatorAvatar}
                      alt={post.creatorName}
                      className="w-7 h-7 rounded-lg object-cover shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-white truncate">{post.creatorName}</div>
                      <div className="text-[10px] font-mono text-slate-400 truncate">{post.creatorHandle}</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleFollow(post.creatorHandle)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1 shrink-0 ${
                      following ? 'bg-indigo-600/30 text-indigo-200 border border-indigo-400/40' : 'bg-white/[0.06] text-slate-300'
                    }`}
                  >
                    {following ? <Check className="w-3 h-3" /> : <UserPlus className="w-3 h-3" />}
                    <span>{following ? 'Following' : 'Follow'}</span>
                  </button>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-white/[0.08] text-xs">
                  <button
                    type="button"
                    onClick={() => toggleLike(post.id)}
                    className={`flex items-center gap-1 font-mono tabular-nums ${
                      liked ? 'text-rose-400' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Heart className={`w-3.5 h-3.5 ${liked ? 'fill-current' : ''}`} />
                    <span>{post.likes}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActivePostModal(post)}
                    className="flex items-center gap-1 text-slate-400 hover:text-white font-mono tabular-nums"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>{post.comments.length}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleSharePost(post)}
                    className="text-slate-400 hover:text-white flex items-center gap-1"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span>Share</span>
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Motion Control Choreography Templates Grid */}
      <div className="space-y-3 pt-2">
        <h3 className="text-base font-bold text-white">Choreography &amp; Studio Templates</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {EXPLORE_TEMPLATES.map((tpl) => (
            <div key={tpl.id} className="rounded-2xl bg-[#0d1018] border border-white/[0.08] p-4 flex items-center gap-4">
              <img
                src={tpl.imagePath}
                alt={tpl.title}
                className="w-20 h-20 rounded-xl object-cover object-top shrink-0"
              />
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="text-sm font-bold text-white truncate">{tpl.title}</div>
                <div className="text-[11px] font-mono text-slate-400">
                  {tpl.category} · {tpl.bpm} BPM · {tpl.duration}s
                </div>
                <button
                  type="button"
                  onClick={() => onUseTemplate(tpl)}
                  className="px-3 py-1.5 text-[11px] font-bold text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg"
                >
                  Open in Motion Control
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Showcase Lightbox Modal */}
      {activePostModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md">
          <div className="w-full max-w-2xl rounded-2xl bg-[#0d1018] border border-white/15 overflow-hidden">
            <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
              <div className="text-sm font-bold text-white">{activePostModal.title}</div>
              <button
                type="button"
                onClick={() => setActivePostModal(null)}
                className="w-8 h-8 rounded-lg bg-white/5 text-slate-300 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2">
              <div className="aspect-[3/4] bg-black">
                <img
                  src={activePostModal.thumbnailUrl}
                  alt={activePostModal.title}
                  className="w-full h-full object-cover object-top"
                />
              </div>
              <div className="p-4 flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="text-xs font-mono text-cyan-300">
                    {activePostModal.creatorName} ({activePostModal.creatorHandle})
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">{activePostModal.prompt}</p>
                  <button
                    type="button"
                    onClick={() => {
                      onLaunchPromptInVideoGen(activePostModal.prompt);
                      setActivePostModal(null);
                    }}
                    className="w-full py-2 px-3 text-xs font-bold text-white bg-gradient-to-r from-violet-600 to-cyan-500 rounded-xl"
                  >
                    Remix Prompt in Video Generation
                  </button>

                  <div className="space-y-2 pt-2 border-t border-white/10 max-h-40 overflow-y-auto">
                    <div className="text-[11px] font-mono text-slate-400">
                      Comments ({activePostModal.comments.length})
                    </div>
                    {activePostModal.comments.map((cm) => (
                      <div key={cm.id} className="text-xs text-slate-300">
                        <strong className="text-white">{cm.author}:</strong> {cm.text}
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={commentDraft}
                    onChange={(e) => setCommentDraft(e.target.value)}
                    placeholder="Add a comment..."
                    className="flex-1 px-3 py-2 text-xs bg-[#07090f] border border-white/10 rounded-xl text-white"
                  />
                  <button
                    type="button"
                    onClick={() => handleAddComment(activePostModal.id)}
                    className="px-3 py-2 text-xs font-bold text-white bg-indigo-600 rounded-xl"
                  >
                    Post
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export const NotificationsView: React.FC<{
  notifications: AppNotification[];
  onMarkAllRead: () => void;
}> = ({ notifications, onMarkAllRead }) => (
  <div className="space-y-5 animate-fadeIn">
    <div className="flex items-center justify-between pb-4 border-b border-white/[0.08]">
      <div>
        <h2 className="text-xl font-bold text-white flex items-center gap-2">
          <Bell className="w-5 h-5 text-cyan-400" />
          <span>Notifications</span>
        </h2>
        <p className="text-xs text-slate-400 mt-0.5">Render queue updates, OAuth publishing status, and system alerts.</p>
      </div>
      <button
        type="button"
        onClick={onMarkAllRead}
        className="px-3.5 py-2 text-xs font-semibold text-white bg-white/[0.06] hover:bg-white/[0.12] rounded-xl"
      >
        Mark All Read
      </button>
    </div>

    {notifications.length === 0 ? (
      <div className="rounded-2xl bg-[#0d1018] border border-white/[0.08] p-10 text-center text-xs text-slate-400">
        No notifications yet.
      </div>
    ) : (
      <div className="rounded-2xl bg-[#0d1018] border border-white/[0.08] divide-y divide-white/[0.08]">
        {notifications.map((n) => (
          <div key={n.id} className="p-4 flex items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="text-sm font-bold text-white">{n.title}</div>
              <p className="text-xs text-slate-300">{n.detail}</p>
            </div>
            <div className="text-[11px] font-mono text-slate-400 whitespace-nowrap shrink-0">
              {n.read ? 'Read' : 'Unread'} · {new Date(n.createdAt).toLocaleTimeString()}
            </div>
          </div>
        ))}
      </div>
    )}
  </div>
);

export const HelpSupportView: React.FC<{ onNavigate: (tab: SidebarTab) => void }> = ({ onNavigate }) => (
  <div className="space-y-6 animate-fadeIn">
    <div className="pb-4 border-b border-white/[0.08]">
      <h2 className="text-xl font-bold text-white flex items-center gap-2">
        <HelpCircle className="w-5 h-5 text-cyan-400" />
        <span>Help &amp; Studio Documentation</span>
      </h2>
      <p className="text-xs text-slate-400 mt-0.5">
        Quick guides for Motion Control dance transfers, Story Studio production, and GPU engine configuration.
      </p>
    </div>

    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <div className="rounded-2xl bg-[#0d1018] border border-white/[0.08] p-5 space-y-2">
        <div className="text-sm font-bold text-white">1. Motion Control (Dance Transfer)</div>
        <p className="text-xs text-slate-400 leading-relaxed">
          Upload an MP4/MOV reference dance video (supplies choreography, poses, and timing) plus a clear target person photo (supplies facial identity, hair, and outfit). Requires <code className="text-cyan-300">REPLICATE_API_TOKEN</code> for Wan 2.2 Animate or <code className="text-cyan-300">COMFYUI_URL</code> for MimicMotion GPU.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('motion_control')}
          className="text-xs font-semibold text-cyan-300 hover:underline pt-1"
        >
          Open Motion Control
        </button>
      </div>

      <div className="rounded-2xl bg-[#0d1018] border border-white/[0.08] p-5 space-y-2">
        <div className="text-sm font-bold text-white">2. Story Studio &amp; AI Avatar</div>
        <p className="text-xs text-slate-400 leading-relaxed">
          Write or upload any story to generate consistent cast profiles, episode scripts, and real multi-voice WAV narration using Gemini TTS models, then assemble downloadable WebM videos in your browser.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('story_studio')}
          className="text-xs font-semibold text-cyan-300 hover:underline pt-1"
        >
          Open Story Studio
        </button>
      </div>
    </div>
  </div>
);
