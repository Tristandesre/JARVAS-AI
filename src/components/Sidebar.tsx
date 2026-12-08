import React from 'react';
import {
  Compass,
  FolderOpen,
  Sparkles,
  Wand2,
  Workflow,
  LayoutGrid,
  Code2,
  LogIn,
  LogOut,
  Sparkles as FreeSparkle,
  PanelLeftClose,
  PanelLeftOpen,
  User as UserIcon,
} from 'lucide-react';
import { SidebarTab, UserAccountDoc } from '../types';
import type { User } from 'firebase/auth';

interface SidebarProps {
  activeTab: SidebarTab;
  onSelectTab: (tab: SidebarTab) => void;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  user: User | null;
  account: UserAccountDoc | null;
  onSignIn: () => void;
  onSignOut: () => void;
}

interface SidebarNavItem {
  id: SidebarTab | 'signin';
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const SIDEBAR_ITEMS: SidebarNavItem[] = [
  { id: 'explore', label: 'Explore', icon: Compass },
  { id: 'assets', label: 'Assets', icon: FolderOpen },
  { id: 'omni', label: 'Omni', icon: Sparkles },
  { id: 'generate', label: 'Generate', icon: Wand2 },
  { id: 'canvas', label: 'Canvas', icon: Workflow },
  { id: 'all_tools', label: 'All Tools', icon: LayoutGrid },
  { id: 'api', label: 'API', icon: Code2 },
  { id: 'signin', label: 'Sign In', icon: LogIn },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  isCollapsed,
  onToggleCollapse,
  user,
  account: _account,
  onSignIn,
  onSignOut,
}) => {
  const isItemActive = (id: SidebarNavItem['id']) => {
    if (id === 'explore') return activeTab === 'explore' || activeTab === 'home';
    if (id === 'generate') {
      return (
        activeTab === 'generate' ||
        activeTab === 'video_gen' ||
        activeTab === 'motion_control' ||
        activeTab === 'dance_clone' ||
        activeTab === 'story_studio' ||
        activeTab === 'image_gen' ||
        activeTab === 'ai_avatar'
      );
    }
    return activeTab === id;
  };

  const handleItemClick = (id: SidebarNavItem['id']) => {
    if (id === 'signin') {
      if (user) {
        onSelectTab('settings');
      } else {
        onSignIn();
      }
      return;
    }
    if (id === 'generate') {
      onSelectTab('motion_control');
      return;
    }
    onSelectTab(id);
  };

  return (
    <>
      {/* Desktop Vertical Sidebar */}
      <aside
        className={`hidden lg:flex flex-col shrink-0 sticky top-0 h-screen bg-[#07080c] border-r border-white/[0.08] select-none transition-all duration-200 z-30 ${
          isCollapsed ? 'w-[74px]' : 'w-[208px]'
        }`}
        aria-label="JARVAS Primary Navigation"
      >
        {/* Top collapse toggle + home link */}
        <div className="h-14 px-3 flex items-center justify-between border-b border-white/[0.06] shrink-0">
          {!isCollapsed && (
            <button
              type="button"
              onClick={() => onSelectTab('home')}
              className="text-left text-xs font-semibold text-slate-300 hover:text-white tracking-wide uppercase font-mono"
            >
              Workspace
            </button>
          )}
          <button
            type="button"
            onClick={onToggleCollapse}
            className={`w-8 h-8 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.06] flex items-center justify-center transition-colors ${
              isCollapsed ? 'mx-auto' : ''
            }`}
            aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {isCollapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
          </button>
        </div>

        {/* Vertical Icon + Label List */}
        <nav className="flex-1 px-2.5 py-3 space-y-1 overflow-y-auto">
          {SIDEBAR_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isItemActive(item.id);
            const displayLabel =
              item.id === 'signin' && user ? user.displayName?.split(' ')[0] || 'Account' : item.label;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleItemClick(item.id)}
                title={isCollapsed ? displayLabel : undefined}
                className={`w-full rounded-xl text-[13px] font-medium flex items-center transition-all min-h-[42px] ${
                  isCollapsed ? 'justify-center px-0' : 'px-3 gap-3'
                } ${
                  active
                    ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-semibold'
                    : 'text-slate-400 hover:text-white hover:bg-white/[0.05] border border-transparent'
                }`}
              >
                {item.id === 'signin' && user ? (
                  user.photoURL ? (
                    <img
                      src={user.photoURL}
                      alt="Profile"
                      className="w-4 h-4 rounded-full object-cover shrink-0"
                    />
                  ) : (
                    <UserIcon className="w-4 h-4 text-emerald-400 shrink-0" />
                  )
                ) : (
                  <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-emerald-400' : 'text-slate-400'}`} />
                )}
                {!isCollapsed && <span className="truncate whitespace-nowrap">{displayLabel}</span>}
              </button>
            );
          })}

          {user && !isCollapsed && (
            <button
              type="button"
              onClick={onSignOut}
              className="w-full rounded-xl text-[12px] font-medium flex items-center px-3 gap-3 min-h-[38px] text-slate-500 hover:text-red-300 hover:bg-red-950/20"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              <span>Sign Out</span>
            </button>
          )}
        </nav>

        {/* Bottom 100% Free Access Footer */}
        <div className="p-2.5 border-t border-white/[0.08] shrink-0 bg-[#050608]">
          <button
            type="button"
            onClick={() => onSelectTab('all_tools')}
            title="100% FREE - No Subscription Needed"
            className={`w-full rounded-xl bg-[#0b1310] hover:bg-[#101c17] border border-emerald-500/25 transition-all flex items-center ${
              isCollapsed ? 'justify-center p-2.5' : 'justify-between px-3 py-2.5 gap-2'
            }`}
          >
            <span className="flex items-center gap-2 min-w-0">
              <FreeSparkle className="w-4 h-4 text-emerald-400 shrink-0" />
              {!isCollapsed && (
                <span className="text-left min-w-0">
                  <span className="block text-[11px] font-bold text-white leading-tight truncate">
                    100% FREE Forever
                  </span>
                  <span className="block text-[10px] font-mono text-emerald-300/85 truncate">
                    No Subscription Needed
                  </span>
                </span>
              )}
            </span>
          </button>
        </div>
      </aside>
    </>
  );
};

/* Mobile / App Top Horizontal Menu Strip */
export const MobileTopMenuStrip: React.FC<{
  activeTab: SidebarTab;
  onSelectTab: (tab: SidebarTab) => void;
  user: User | null;
  onSignIn: () => void;
}> = ({ activeTab, onSelectTab, user, onSignIn }) => (
  <div className="lg:hidden border-b border-white/[0.06] bg-[#07080c] px-3 py-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
    {SIDEBAR_ITEMS.map((item) => {
      const Icon = item.icon;
      const active =
        (item.id === 'explore' && (activeTab === 'explore' || activeTab === 'home')) ||
        (item.id === 'generate' &&
          (activeTab === 'motion_control' || activeTab === 'video_gen' || activeTab === 'story_studio')) ||
        activeTab === item.id;
      const label = item.id === 'signin' && user ? 'Account' : item.label;

      return (
        <button
          key={item.id}
          type="button"
          onClick={() => {
            if (item.id === 'signin') {
              if (user) onSelectTab('settings');
              else onSignIn();
            } else if (item.id === 'generate') {
              onSelectTab('motion_control');
            } else {
              onSelectTab(item.id);
            }
          }}
          className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 min-h-[34px] ${
            active
              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/35 font-semibold'
              : 'text-slate-400 hover:text-white bg-white/[0.03] border border-white/[0.06]'
          }`}
        >
          <Icon className="w-3.5 h-3.5 shrink-0" />
          <span>{label}</span>
        </button>
      );
    })}
  </div>
);
