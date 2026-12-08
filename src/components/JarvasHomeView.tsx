import React, { useState } from 'react';
import {
  Play,
  Heart,
  Search,
  Sparkles,
  Image as ImageIcon,
  Video,
  Activity,
  Workflow,
  UserCheck,
  ArrowRight,
  X,
  Clapperboard,
} from 'lucide-react';
import { HOME_FEED_VIDEOS, TREND_CAROUSEL_ITEMS } from '../data/choreographyCatalog';
import { FeedVideoItem, SidebarTab, TrendCarouselItem } from '../types';

interface JarvasHomeViewProps {
  feedTab: 'Recommended' | 'Follows' | 'Events';
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onNavigate: (tab: SidebarTab) => void;
  onLaunchPromptInVideoGen: (prompt: string) => void;
  onOpenMotionWithImage: (imageUrl: string) => void;
  onSelectTrend?: (trend: TrendCarouselItem) => void;
}

const FEED_FILTER_TABS = ['For You', 'Shorts', '3.0 Model', 'Motion Control', 'Creatives'] as const;
type FeedFilter = (typeof FEED_FILTER_TABS)[number];

export const JarvasHomeView: React.FC<JarvasHomeViewProps> = ({
  feedTab,
  searchQuery,
  onSearchChange,
  onNavigate,
  onLaunchPromptInVideoGen,
  onOpenMotionWithImage,
  onSelectTrend,
}) => {
  const [selectedFilter, setSelectedFilter] = useState<FeedFilter>('For You');
  const [showAllFeed, setShowAllFeed] = useState(true);
  const [likedIds, setLikedIds] = useState<string[]>([]);
  const [activePreview, setActivePreview] = useState<FeedVideoItem | null>(null);

  const [followedCreators, setFollowedCreators] = useState<string[]>(['Aslon', 'KLING5855']);

  const toggleLike = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setLikedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleFollow = (creator: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setFollowedCreators((prev) =>
      prev.includes(creator) ? prev.filter((c) => c !== creator) : [...prev, creator]
    );
  };

  const visibleVideos = HOME_FEED_VIDEOS.filter((vid) => {
    if (feedTab === 'Follows' && !followedCreators.includes(vid.creator)) {
      return false;
    }
    if (feedTab === 'Events' && vid.category !== 'Motion Control' && vid.category !== '3.0 Model') {
      return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      if (
        !vid.title.toLowerCase().includes(q) &&
        !vid.creator.toLowerCase().includes(q) &&
        !vid.prompt.toLowerCase().includes(q)
      ) {
        return false;
      }
    }
    if (!showAllFeed && selectedFilter !== 'For You') {
      return vid.category === selectedFilter;
    }
    return true;
  });

  const featureTiles: Array<{
    id: string;
    title: string;
    subtitle?: string;
    badge?: string;
    tab: SidebarTab;
    image?: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    {
      id: 'omni',
      title: 'Omni Does It All',
      subtitle: 'Experience Now',
      tab: 'omni',
      image: '/src/assets/images/tile_omni_colorful_1796672300838.jpg',
      icon: Sparkles,
    },
    {
      id: 'image_gen',
      title: 'Image Generation',
      tab: 'image_gen',
      image: '/src/assets/images/feed_fairy_apple_1796672302117.jpg',
      icon: ImageIcon,
    },
    {
      id: 'video_gen',
      title: 'Video Generation',
      tab: 'video_gen',
      image: '/src/assets/images/feed_rome_colosseum_1796672302835.jpg',
      icon: Video,
    },
    {
      id: 'motion_control',
      title: 'Motion Control',
      tab: 'motion_control',
      image: '/src/assets/images/explore_kpop_stage_1795508629433.jpg',
      icon: Activity,
    },
    {
      id: 'canvas',
      title: 'JARVAS Canvas',
      badge: 'Agent',
      tab: 'canvas',
      image: '/src/assets/images/motion_stage_cyber_1794171584517.jpg',
      icon: Workflow,
    },
    {
      id: 'avatar_2',
      title: 'Avatar 2.0',
      tab: 'ai_avatar',
      image: '/src/assets/images/demo_portrait_urban_1794171584540.jpg',
      icon: UserCheck,
    },
  ];

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* 100% FREE - No Subscription Needed Banner */}
      <div className="px-4 py-2.5 rounded-xl bg-emerald-950/35 border border-emerald-500/35 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-bold text-white">
          <Sparkles className="w-4 h-4 text-emerald-400 shrink-0" />
          <span className="text-emerald-300">100% FREE - No Subscription Needed</span>
          <span className="text-slate-400 font-normal hidden sm:inline">
            · Unlimited Motion Control, Motion Brush, Story Mode &amp; Video Creation
          </span>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('motion_control')}
          className="text-xs font-bold text-emerald-300 hover:text-emerald-200 flex items-center gap-1 whitespace-nowrap"
        >
          <span>Start Creating Free</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* HOME BANNERS: 2 Large Banners Side by Side at Top */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Left Banner: JARVAS Elite Creators Program */}
        <button
          type="button"
          onClick={() => onNavigate('all_tools')}
          className="group relative h-[185px] sm:h-[215px] rounded-2xl overflow-hidden border border-indigo-500/25 hover:border-indigo-400/55 shadow-[0_0_32px_-12px_rgba(99,102,241,0.45)] text-left transition-all"
        >
          <img
            src="/src/assets/images/banner_elite_creators_1796672300468.jpg"
            alt="JARVAS Elite Creators Program"
            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-black/90 via-black/55 to-transparent" />
          <div className="absolute inset-0 p-5 sm:p-7 flex flex-col justify-between">
            <span className="text-[11px] font-mono uppercase tracking-widest text-indigo-300">
              Creator Fellowship
            </span>
            <div className="space-y-1 max-w-md">
              <h2 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
                JARVAS Elite Creators Program
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 flex items-center gap-1.5">
                <span>Applications Now Open</span>
                <ArrowRight className="w-3.5 h-3.5 text-emerald-400 group-hover:translate-x-0.5 transition-transform" />
              </p>
            </div>
          </div>
        </button>

        {/* Right Banner: Motion Control 3.0 Major Launch */}
        <button
          type="button"
          onClick={() => onNavigate('motion_control')}
          className="group relative h-[185px] sm:h-[215px] rounded-2xl overflow-hidden border border-purple-500/30 hover:border-purple-400/65 shadow-[0_0_36px_-12px_rgba(168,85,247,0.5)] text-left transition-all"
        >
          <img
            src="/src/assets/images/banner_motion_trails_1796672301429.jpg"
            alt="Motion Control 3.0 Major Launch"
            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-black/88 via-black/45 to-transparent" />
          <div className="absolute inset-0 p-5 sm:p-7 flex flex-col justify-between">
            <span className="text-[11px] font-mono uppercase tracking-widest text-purple-300">
              3.0 Major Launch
            </span>
            <div className="space-y-1 max-w-md">
              <h2 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
                Motion Control 3.0 Major Launch
              </h2>
              <p className="text-xs sm:text-sm text-slate-200 flex items-center gap-1.5">
                <span>Copy Any Action, Recreate Every Expression</span>
                <ArrowRight className="w-3.5 h-3.5 text-emerald-400 group-hover:translate-x-0.5 transition-transform" />
              </p>
            </div>
          </div>
        </button>
      </section>

      {/* 3 MAIN ACTION BUTTONS: JARVAS 01, AI Image, AI Video (with Motion Control tag) */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <button
          type="button"
          onClick={() => onNavigate('omni')}
          className="rounded-xl bg-[#0b0e15] hover:bg-[#111622] border border-white/[0.08] hover:border-indigo-400/45 p-3.5 flex items-center justify-between gap-3 text-left transition-all min-h-[60px]"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-9 h-9 rounded-lg bg-indigo-500/15 border border-indigo-400/30 text-indigo-300 flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <div className="text-sm font-extrabold text-white truncate">JARVAS 01</div>
              <div className="text-[11px] text-slate-400 truncate">Unified Omni Model</div>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('image_gen')}
          className="rounded-xl bg-[#0b0e15] hover:bg-[#111622] border border-white/[0.08] hover:border-cyan-400/45 p-3.5 flex items-center justify-between gap-3 text-left transition-all min-h-[60px]"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-9 h-9 rounded-lg bg-cyan-500/15 border border-cyan-400/30 text-cyan-300 flex items-center justify-center shrink-0">
              <ImageIcon className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <div className="text-sm font-extrabold text-white truncate">AI Image</div>
              <div className="text-[11px] text-slate-400 truncate">Photoreal Portrait &amp; Scene</div>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('motion_control')}
          className="rounded-xl bg-[#0b0e15] hover:bg-[#111622] border border-emerald-500/25 hover:border-emerald-400/60 p-3.5 flex items-center justify-between gap-3 text-left transition-all min-h-[60px]"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-9 h-9 rounded-lg bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 flex items-center justify-center shrink-0">
              <Video className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <div className="text-sm font-extrabold text-white flex items-center gap-2 truncate">
                <span>AI Video</span>
                <span className="text-[11px] font-mono text-emerald-400">· Motion Control</span>
              </div>
              <div className="text-[11px] text-slate-400 truncate">Motion Control &amp; Motion Brush</div>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-emerald-400 shrink-0" />
        </button>
      </section>

      {/* TRENDS CAROUSEL: Rapper Vibes, Freeze Now, Annual Mem */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-white tracking-tight">Trends</h3>
          <button
            type="button"
            onClick={() => onNavigate('motion_control')}
            className="text-xs font-medium text-emerald-400 hover:text-emerald-300 flex items-center gap-1"
          >
            <span>Try Motion Control</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {TREND_CAROUSEL_ITEMS.map((trend) => (
            <button
              key={trend.id}
              type="button"
              onClick={() => {
                if (onSelectTrend) {
                  onSelectTrend(trend);
                } else {
                  onOpenMotionWithImage(trend.thumbnailUrl);
                }
              }}
              className="group relative h-[142px] rounded-xl overflow-hidden bg-[#0b0e15] border border-white/[0.08] hover:border-emerald-400/50 text-left transition-all"
            >
              <img
                src={trend.thumbnailUrl}
                alt={trend.title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/45 to-black/15" />
              <div className="absolute inset-x-3.5 bottom-3 flex items-end justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-sm font-extrabold text-white truncate">{trend.title}</div>
                  <div className="text-[11px] text-slate-300 truncate">{trend.subtitle}</div>
                </div>
                {trend.badge && (
                  <span className="text-[10px] font-mono font-bold text-orange-400 shrink-0">
                    {trend.badge}
                  </span>
                )}
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* FEATURE TILES ROW BELOW BANNERS */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {featureTiles.map((tile) => {
          const Icon = tile.icon;
          return (
            <button
              key={tile.id}
              type="button"
              onClick={() => onNavigate(tile.tab)}
              className="group relative h-[96px] rounded-xl overflow-hidden bg-[#0d1016] border border-white/[0.08] hover:border-violet-400/50 hover:shadow-[0_0_24px_-8px_rgba(139,92,246,0.45)] p-3.5 text-left flex flex-col justify-between transition-all"
            >
              {tile.image && (
                <>
                  <img
                    src={tile.image}
                    alt={tile.title}
                    className="absolute inset-0 w-full h-full object-cover opacity-35 group-hover:opacity-50 group-hover:scale-105 transition-all duration-300"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#07080d] via-[#07080d]/75 to-black/35" />
                </>
              )}

              <div className="relative z-10 flex items-start justify-between gap-1">
                <Icon className="w-4 h-4 text-emerald-400 shrink-0" />
                {tile.badge && (
                  <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold uppercase tracking-wider bg-emerald-500/20 border border-emerald-400/40 text-emerald-300">
                    {tile.badge}
                  </span>
                )}
              </div>

              <div className="relative z-10 min-w-0">
                <div className="text-xs sm:text-[13px] font-bold text-white truncate">{tile.title}</div>
                {tile.subtitle && (
                  <div className="text-[10px] font-medium text-emerald-300 truncate">{tile.subtitle}</div>
                )}
              </div>
            </button>
          );
        })}
      </section>

      {/* Quick Bar for Dance Clone & Story Mode */}
      <section className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-xl bg-[#0b0e14] border border-white/[0.07]">
        <div className="flex items-center gap-2 text-xs text-slate-300">
          <Clapperboard className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>
            <strong className="text-white">JARVAS Studios:</strong> Dance Clone choreography mirror &amp; Netflix-style Unreal Engine 5 Story Mode ready.
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('dance_clone')}
            className="px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-semibold text-white whitespace-nowrap"
          >
            Open Dance Clone
          </button>
          <button
            type="button"
            onClick={() => onNavigate('story_studio')}
            className="px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-xs font-semibold text-emerald-300 whitespace-nowrap"
          >
            Open Story Mode
          </button>
        </div>
      </section>

      {/* FEED FILTERS ROW */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {FEED_FILTER_TABS.map((tab) => {
              const active = selectedFilter === tab;
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => {
                    setSelectedFilter(tab);
                    setShowAllFeed(tab === 'For You');
                  }}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors min-h-[34px] ${
                    active
                      ? 'bg-white text-[#050608] font-bold'
                      : 'bg-[#0d1016] text-slate-400 hover:text-white border border-white/[0.08]'
                  }`}
                >
                  {tab}
                </button>
              );
            })}
            <span className="text-[11px] font-mono text-emerald-400 ml-2 hidden sm:inline">
              {feedTab}
            </span>
          </div>

          <div className="relative w-full sm:w-56">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Filter feed..."
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#0d1016] border border-white/[0.08] rounded-lg text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500/60 min-h-[34px]"
            />
          </div>
        </div>

        {/* FEED GRID: 5 Video Thumbnails in a Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3.5">
          {visibleVideos.map((vid) => {
            const isLiked = likedIds.includes(vid.id);
            return (
              <div
                key={vid.id}
                onClick={() => setActivePreview(vid)}
                className="group cursor-pointer space-y-2"
              >
                <div className="relative aspect-[3/4] rounded-xl overflow-hidden bg-[#0b0d13] border border-white/[0.08] group-hover:border-emerald-400/50 transition-all">
                  <img
                    src={vid.thumbnailUrl}
                    alt={vid.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/15" />

                  {/* Play Button on Hover */}
                  <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                    <span className="w-11 h-11 rounded-full bg-black/70 backdrop-blur-md border border-white/25 flex items-center justify-center text-white">
                      <Play className="w-4 h-4 ml-0.5 fill-current" />
                    </span>
                  </div>

                  {/* Bottom Left Duration + Bottom Right Likes */}
                  <div className="absolute bottom-2.5 inset-x-2.5 flex items-center justify-between text-[11px] font-mono text-white">
                    <span>
                      {vid.durationLabel && (
                        <span className="px-1.5 py-0.5 rounded bg-black/65 backdrop-blur-sm tabular-nums">
                          {vid.durationLabel}
                        </span>
                      )}
                    </span>

                    <button
                      type="button"
                      onClick={(e) => toggleLike(vid.id, e)}
                      className={`px-2 py-0.5 rounded bg-black/65 backdrop-blur-sm flex items-center gap-1 tabular-nums transition-colors ${
                        isLiked ? 'text-rose-400' : 'text-slate-200 hover:text-white'
                      }`}
                    >
                      <Heart className={`w-3 h-3 ${isLiked ? 'fill-current' : ''}`} />
                      <span>
                        {isLiked && !vid.likesDisplay.includes('k')
                          ? String(vid.likesCount + 1)
                          : vid.likesDisplay}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Username + Follow toggle below card */}
                <div className="px-0.5 flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-300 group-hover:text-white truncate">
                    by <strong className="text-white">{vid.creator}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={(e) => toggleFollow(vid.creator, e)}
                    className={`text-[10px] font-mono px-1.5 py-0.5 rounded border transition-colors ${
                      followedCreators.includes(vid.creator)
                        ? 'text-emerald-300 border-emerald-500/35 bg-emerald-500/10'
                        : 'text-slate-400 border-white/10 hover:text-white'
                    }`}
                  >
                    {followedCreators.includes(vid.creator) ? 'Following' : 'Follow'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Feed Lightbox Preview Modal */}
      {activePreview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md">
          <div className="w-full max-w-2xl rounded-2xl bg-[#0d1016] border border-white/15 overflow-hidden">
            <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
              <div className="min-w-0">
                <div className="text-sm font-bold text-white truncate">{activePreview.title}</div>
                <div className="text-[11px] font-mono text-slate-400">
                  by {activePreview.creator} · {activePreview.category} · {activePreview.likesDisplay} likes
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActivePreview(null)}
                className="w-8 h-8 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2">
              <div className="aspect-[3/4] bg-black">
                <img
                  src={activePreview.thumbnailUrl}
                  alt={activePreview.title}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-5 flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="text-[11px] font-mono uppercase tracking-wider text-emerald-400">
                    Generation Prompt
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed bg-[#07090d] p-3 rounded-xl border border-white/[0.07]">
                    {activePreview.prompt}
                  </p>
                </div>

                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => {
                      onOpenMotionWithImage(activePreview.thumbnailUrl);
                      setActivePreview(null);
                    }}
                    className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#4ade80] to-[#22c55e] text-[#04070a] text-xs font-extrabold"
                  >
                    Use Subject in Motion Control 3.0
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onLaunchPromptInVideoGen(activePreview.prompt);
                      setActivePreview(null);
                    }}
                    className="w-full py-2.5 px-4 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-white text-xs font-semibold"
                  >
                    Remix Prompt in Video Generation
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
