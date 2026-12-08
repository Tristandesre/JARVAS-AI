import React, { useState, useRef } from 'react';
import {
  Search,
  Bell,
  User as UserIcon,
  LogIn,
  LogOut,
  Settings,
  Upload,
} from 'lucide-react';
import { SidebarTab, UserAccountDoc } from '../types';
import type { User } from 'firebase/auth';
import { PWAInstallButton } from './PWAInstallButton';

interface TopNavProps {
  activeTab: SidebarTab;
  feedTab: 'Recommended' | 'Follows' | 'Events';
  onSelectFeedTab: (tab: 'Recommended' | 'Follows' | 'Events') => void;
  onSelectTab: (tab: SidebarTab) => void;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  unreadCount: number;
  user: User | null;
  account: UserAccountDoc | null;
  onSignIn: () => void;
  onSignOut: () => void;
  onOpenPublishHub: () => void;
}

export const TopNav: React.FC<TopNavProps> = ({
  activeTab,
  feedTab,
  onSelectFeedTab,
  onSelectTab,
  searchQuery,
  onSearchChange,
  unreadCount,
  user,
  account: _account,
  onSignIn,
  onSignOut,
  onOpenPublishHub,
}) => {
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  return (
    <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#050608]/95 backdrop-blur-xl">
      {/* Row 1: Primary Top Bar (JARVAS Logo left | Search, Bell, Free Notice, Green Publish, Profile Avatar right) */}
      <div className="h-14 px-4 sm:px-6 flex items-center justify-between gap-3">
        {/* Left: Bold White JARVAS Logo */}
        <button
          type="button"
          onClick={() => onSelectTab('home')}
          className="flex items-center gap-2.5 text-left focus:outline-none shrink-0"
          aria-label="JARVAS Home"
        >
          <span className="w-7 h-7 rounded-lg bg-gradient-to-br from-emerald-400 via-teal-400 to-indigo-500 flex items-center justify-center text-[#050608] font-black text-xs tracking-tighter shrink-0">
            J
          </span>
          <span className="text-lg sm:text-xl font-black tracking-tight text-white">
            JARVAS
          </span>
        </button>

        {/* Right: Search icon, Bell icon, Green Publish button, Profile avatar circle */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          <PWAInstallButton />

          <button
            type="button"
            onClick={() => searchInputRef.current?.focus()}
            className="w-9 h-9 rounded-lg bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] flex items-center justify-center text-slate-300 hover:text-white transition-colors"
            aria-label="Search"
          >
            <Search className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => onSelectTab('notifications')}
            className="relative w-9 h-9 rounded-lg bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] flex items-center justify-center text-slate-300 hover:text-white transition-colors"
            aria-label="Notifications"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-emerald-500 text-[10px] font-mono font-bold text-[#050608] flex items-center justify-center tabular-nums">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenPublishHub}
            className="px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-[#4ade80] to-[#22c55e] hover:brightness-110 text-[#04070a] text-xs font-extrabold flex items-center gap-1.5 min-h-[36px] whitespace-nowrap shrink-0 transition-all shadow-sm shadow-emerald-500/20"
          >
            <Upload className="w-3.5 h-3.5 stroke-[2.5]" />
            <span>Publish</span>
          </button>

          {/* Profile Avatar Circle */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setProfileMenuOpen((v) => !v)}
              className="w-9 h-9 rounded-full bg-[#131722] hover:bg-[#1a2030] border border-white/15 flex items-center justify-center overflow-hidden text-white shrink-0"
              aria-label="User Profile"
            >
              {user?.photoURL ? (
                <img src={user.photoURL} alt="User avatar" className="w-full h-full object-cover" />
              ) : (
                <UserIcon className="w-4 h-4 text-slate-200" />
              )}
            </button>

            {profileMenuOpen && (
              <div
                className="absolute right-0 mt-2 w-56 rounded-xl bg-[#0e1118] border border-white/10 shadow-2xl p-2 space-y-1 z-50"
                onMouseLeave={() => setProfileMenuOpen(false)}
              >
                <div className="px-3 py-2 border-b border-white/[0.08]">
                  <div className="text-xs font-bold text-white truncate">
                    {user ? user.displayName || user.email : 'JARVAS Creator'}
                  </div>
                  <div className="text-[11px] font-mono text-emerald-400">
                    100% FREE · Unlimited Access
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onSelectTab('settings');
                    setProfileMenuOpen(false);
                  }}
                  className="w-full px-3 py-2 text-xs text-left text-slate-200 hover:bg-white/[0.06] rounded-lg flex items-center gap-2"
                >
                  <Settings className="w-3.5 h-3.5 text-slate-400" />
                  <span>Settings &amp; API Keys</span>
                </button>
                {user ? (
                  <button
                    type="button"
                    onClick={() => {
                      onSignOut();
                      setProfileMenuOpen(false);
                    }}
                    className="w-full px-3 py-2 text-xs text-left text-red-300 hover:bg-red-950/40 rounded-lg flex items-center gap-2"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sign Out</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      onSignIn();
                      setProfileMenuOpen(false);
                    }}
                    className="w-full px-3 py-2 text-xs text-left font-bold text-emerald-400 hover:bg-white/[0.06] rounded-lg flex items-center gap-2"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    <span>Sign In with Google</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Row 2: Below Top Bar — Tabs (Recommended, Follows, Events) + Search bar on right */}
      <div className="px-4 sm:px-6 py-2 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-3 bg-[#06080b]">
        <div className="flex items-center gap-1.5">
          {(['Recommended', 'Follows', 'Events'] as const).map((tab) => {
            const active = feedTab === tab && (activeTab === 'home' || activeTab === 'explore');
            return (
              <button
                key={tab}
                type="button"
                onClick={() => {
                  onSelectFeedTab(tab);
                  if (activeTab !== 'home' && activeTab !== 'explore') {
                    onSelectTab('home');
                  }
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-white/[0.1] text-white'
                    : 'text-slate-400 hover:text-white hover:bg-white/[0.04]'
                }`}
              >
                {tab}
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-64 md:w-72">
          <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search prompts, creators, tools..."
            className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#0d1016] border border-white/[0.08] rounded-lg text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500/60 min-h-[34px]"
          />
        </div>
      </div>
    </header>
  );
};
