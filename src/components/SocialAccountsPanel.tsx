import React, { useState, useEffect } from 'react';
import {
  Link2,
  Unlink,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  ExternalLink,
  UserCheck,
  ChevronDown,
  Lock,
  Info,
  RefreshCw,
} from 'lucide-react';
import { ConnectedSocialAccount, PlatformSetupInfo, SocialPlatform } from '../types';
import { apiFetch } from '../utils/apiClient';

interface SocialAccountsPanelProps {
  accounts: ConnectedSocialAccount[];
  setup?: {
    tiktok: PlatformSetupInfo;
    instagram: PlatformSetupInfo;
    facebook: PlatformSetupInfo;
  };
  onRefreshDashboard: () => Promise<void> | void;
}

export const SocialAccountsPanel: React.FC<SocialAccountsPanelProps> = ({
  accounts,
  setup,
  onRefreshDashboard,
}) => {
  const [connectingPlatform, setConnectingPlatform] = useState<SocialPlatform | null>(null);
  const [disconnectingPlatform, setDisconnectingPlatform] = useState<SocialPlatform | null>(null);
  const [oauthFeedback, setOauthFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [showDeveloperSetup, setShowDeveloperSetup] = useState(false);

  // Listen for OAuth popup completion via window.postMessage
  useEffect(() => {
    const handleMessage = async (event: MessageEvent) => {
      const origin = event.origin || '';
      const isTrustedOrigin =
        origin === window.location.origin ||
        origin.endsWith('.run.app') ||
        origin.startsWith('http://localhost') ||
        origin.startsWith('http://127.0.0.1');

      if (!isTrustedOrigin) return;
      const data = event.data;
      if (!data || (data.type !== 'OAUTH_AUTH_SUCCESS' && data.type !== 'OAUTH_AUTH_ERROR')) return;

      setConnectingPlatform(null);
      if (data.type === 'OAUTH_AUTH_SUCCESS') {
        setOauthFeedback({
          type: 'success',
          message: `${String(data.platform || 'Social').toUpperCase()} account connected securely via official OAuth.`,
        });
        await onRefreshDashboard();
      } else {
        setOauthFeedback({
          type: 'error',
          message: data.error || `Failed to authorize ${data.platform || 'social'} account.`,
        });
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [onRefreshDashboard]);

  const getAccount = (platform: SocialPlatform) => accounts.find((a) => a.platform === platform);

  const handleConnect = async (platform: SocialPlatform) => {
    setOauthFeedback(null);
    setConnectingPlatform(platform);
    try {
      const res = await apiFetch(`/api/social/oauth/${platform}/url`);
      const data = await res.json();
      if (!res.ok || !data.url) {
        setConnectingPlatform(null);
        setShowDeveloperSetup(true);
        setOauthFeedback({
          type: 'error',
          message: data.error || `OAuth credentials for ${platform} are not configured on the server.`,
        });
        return;
      }

      const popup = window.open(
        data.url,
        `jarvas_oauth_${platform}`,
        'width=580,height=720,menubar=no,toolbar=no,location=yes,resizable=yes,scrollbars=yes'
      );

      if (!popup) {
        setConnectingPlatform(null);
        setOauthFeedback({
          type: 'error',
          message: 'OAuth popup was blocked by your browser. Please allow popups for this site and try again.',
        });
        return;
      }

      // Clear spinner if user closes popup manually
      const closeWatcher = setInterval(() => {
        if (popup.closed) {
          clearInterval(closeWatcher);
          setConnectingPlatform((curr) => (curr === platform ? null : curr));
        }
      }, 600);
    } catch (err: any) {
      setConnectingPlatform(null);
      setOauthFeedback({
        type: 'error',
        message: err?.message || `Failed to initiate ${platform} OAuth flow.`,
      });
    }
  };

  const handleDisconnect = async (platform: SocialPlatform) => {
    setOauthFeedback(null);
    setDisconnectingPlatform(platform);
    try {
      const res = await apiFetch(`/api/social/accounts/${platform}`, { method: 'DELETE' });
      if (res.ok) {
        setOauthFeedback({
          type: 'success',
          message: `Disconnected ${platform} and revoked stored OAuth tokens.`,
        });
        await onRefreshDashboard();
      } else {
        const d = await res.json().catch(() => ({}));
        setOauthFeedback({ type: 'error', message: d.error || `Failed to disconnect ${platform}.` });
      }
    } catch (err: any) {
      setOauthFeedback({ type: 'error', message: err?.message || 'Disconnect error' });
    } finally {
      setDisconnectingPlatform(null);
    }
  };

  const handleSelectFacebookPage = async (pageId: string) => {
    try {
      const res = await apiFetch('/api/social/facebook/select-page', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pageId }),
      });
      if (res.ok) {
        await onRefreshDashboard();
      }
    } catch {
      // ignore
    }
  };

  const platforms: Array<{
    key: SocialPlatform;
    label: string;
    subtitle: string;
    accent: string;
    btnGradient: string;
  }> = [
    {
      key: 'tiktok',
      label: 'TikTok',
      subtitle: 'Content Posting API (video.publish)',
      accent: 'border-cyan-500/30',
      btnGradient: 'from-cyan-600 to-teal-500 hover:from-cyan-500 hover:to-teal-400',
    },
    {
      key: 'instagram',
      label: 'Instagram Reels',
      subtitle: 'Business / Creator Account via Meta',
      accent: 'border-pink-500/30',
      btnGradient: 'from-pink-600 to-purple-600 hover:from-pink-500 hover:to-purple-500',
    },
    {
      key: 'facebook',
      label: 'Facebook Page Reels',
      subtitle: 'Administered Pages Only (Graph API)',
      accent: 'border-blue-500/30',
      btnGradient: 'from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500',
    },
  ];

  return (
    <section
      id="social-accounts"
      className="glass-panel rounded-2xl p-5 sm:p-6 border border-purple-500/25 bg-gradient-to-b from-[#0e111d] to-[#080a12] space-y-5 shadow-xl"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-800">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-purple-500/20 border border-purple-500/40 flex items-center justify-center text-cyan-400">
            <UserCheck className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base sm:text-lg font-bold text-white tracking-wide font-sans">
                Connected Social Media Accounts
              </h2>
              <span className="text-[10px] font-mono text-emerald-400 bg-emerald-950/50 border border-emerald-500/30 px-2 py-0.5 rounded flex items-center gap-1">
                <Lock className="w-3 h-3" />
                <span>AES-256-GCM ENCRYPTED OAUTH</span>
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Official OAuth 2.0 connections for TikTok, Instagram Reels, and Facebook Pages. Passwords are never requested or stored.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowDeveloperSetup(!showDeveloperSetup)}
          className="px-3 py-2 text-xs font-mono text-cyan-300 bg-slate-900/80 hover:bg-slate-800 border border-slate-700 rounded-xl flex items-center gap-1.5 self-start sm:self-auto min-h-[40px]"
        >
          <Info className="w-3.5 h-3.5" />
          <span>{showDeveloperSetup ? 'Hide OAuth Setup' : 'OAuth Callback URLs & Audit Info'}</span>
          <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showDeveloperSetup ? 'rotate-180' : ''}`} />
        </button>
      </div>

      {/* Feedback alert */}
      {oauthFeedback && (
        <div
          className={`p-3.5 rounded-xl border text-xs flex items-center justify-between gap-3 ${
            oauthFeedback.type === 'success'
              ? 'bg-emerald-950/30 border-emerald-500/40 text-emerald-200'
              : 'bg-amber-950/30 border-amber-500/40 text-amber-200'
          }`}
        >
          <div className="flex items-center gap-2">
            {oauthFeedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
            )}
            <span>{oauthFeedback.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setOauthFeedback(null)}
            className="text-xs underline opacity-80 hover:opacity-100 shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* 3 Social Platform Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {platforms.map((p) => {
          const acc = getAccount(p.key);
          const diag = setup?.[p.key];
          const isConnecting = connectingPlatform === p.key;
          const isDisconnecting = disconnectingPlatform === p.key;

          return (
            <div
              key={p.key}
              className={`rounded-xl p-4 bg-slate-900/60 border ${p.accent} flex flex-col justify-between gap-3`}
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-white">{p.label}</h3>
                    <p className="text-[11px] text-slate-400">{p.subtitle}</p>
                  </div>
                  <span
                    className={`text-[10px] font-mono px-2 py-0.5 rounded border shrink-0 ${
                      acc?.status === 'connected'
                        ? 'bg-emerald-950/60 text-emerald-300 border-emerald-500/40'
                        : acc?.status === 'expired'
                        ? 'bg-amber-950/60 text-amber-300 border-amber-500/40'
                        : diag?.configured
                        ? 'bg-slate-800 text-cyan-300 border-slate-700'
                        : 'bg-slate-950 text-slate-400 border-slate-800'
                    }`}
                  >
                    {acc?.status === 'connected'
                      ? 'CONNECTED'
                      : acc?.status === 'expired'
                      ? 'TOKEN EXPIRED'
                      : diag?.configured
                      ? 'READY TO LINK'
                      : 'ENV REQUIRED'}
                  </span>
                </div>

                {/* Connected Profile Preview */}
                {acc ? (
                  <div className="p-2.5 rounded-lg bg-slate-950/80 border border-slate-800 flex items-center gap-3">
                    {acc.avatarUrl ? (
                      <img
                        src={acc.avatarUrl}
                        alt={acc.displayName}
                        className="w-10 h-10 rounded-full object-cover border border-purple-500/40 shrink-0"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-full bg-purple-600/30 border border-purple-500/40 flex items-center justify-center text-xs font-bold text-white shrink-0">
                        {acc.displayName.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-white truncate">{acc.displayName}</div>
                      {acc.username && (
                        <div className="text-[11px] text-cyan-400 font-mono truncate">@{acc.username}</div>
                      )}
                      <div className="text-[10px] text-slate-500 font-mono truncate">
                        ID: {acc.accountId}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="p-2.5 rounded-lg bg-slate-950/50 border border-slate-800/80 text-[11px] text-slate-400 leading-relaxed">
                    {diag?.configured
                      ? `OAuth credentials detected. Click below to authorize your ${p.label} account.`
                      : `Missing ${diag?.requiredEnvVars.join(' & ') || 'OAuth credentials'} in server environment.`}
                  </div>
                )}

                {/* Facebook Page Selector when multiple administered pages exist */}
                {p.key === 'facebook' && acc?.pages && acc.pages.length > 0 && (
                  <div className="space-y-1">
                    <label className="text-[10px] font-mono text-slate-400 uppercase">
                      Target Facebook Page ({acc.pages.length})
                    </label>
                    <select
                      value={acc.selectedPageId || acc.pages[0].pageId}
                      onChange={(e) => handleSelectFacebookPage(e.target.value)}
                      className="w-full p-2 text-xs bg-slate-950 border border-slate-700 rounded-lg text-slate-200 focus:outline-none focus:border-blue-500 min-h-[38px]"
                    >
                      {acc.pages.map((pg) => (
                        <option key={pg.pageId} value={pg.pageId}>
                          {pg.pageName}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {/* TikTok App Audit Status Notice */}
                {p.key === 'tiktok' && acc?.creatorInfo && !acc.creatorInfo.isAuditedEstimate && (
                  <div className="p-2 rounded-lg bg-amber-950/30 border border-amber-500/30 text-[10px] text-amber-200 leading-relaxed">
                    TikTok Audit Pending: Public posting is restricted by TikTok until App Audit approval. Private (SELF_ONLY) &amp; Inbox Draft uploads work now.
                  </div>
                )}

                {acc?.lastError && (
                  <div className="text-[11px] text-red-300 bg-red-950/40 border border-red-500/30 p-2 rounded-lg">
                    {acc.lastError}
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div className="pt-1 flex items-center gap-2">
                {acc ? (
                  <>
                    <button
                      type="button"
                      onClick={() => handleConnect(p.key)}
                      disabled={isConnecting}
                      className="flex-1 py-2 px-3 text-xs font-semibold text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-xl border border-slate-700 transition-colors flex items-center justify-center gap-1.5 min-h-[42px]"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${isConnecting ? 'animate-spin' : ''}`} />
                      <span>Reconnect</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDisconnect(p.key)}
                      disabled={isDisconnecting}
                      className="py-2 px-3 text-xs font-semibold text-red-300 hover:text-white bg-red-950/40 hover:bg-red-900/60 rounded-xl border border-red-500/30 transition-colors flex items-center justify-center gap-1.5 min-h-[42px]"
                    >
                      <Unlink className="w-3.5 h-3.5" />
                      <span>{isDisconnecting ? '...' : 'Disconnect'}</span>
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleConnect(p.key)}
                    disabled={isConnecting}
                    className={`w-full py-2.5 px-4 text-xs font-bold text-white bg-gradient-to-r ${p.btnGradient} rounded-xl shadow-md transition-all flex items-center justify-center gap-2 min-h-[44px] active:scale-[0.99]`}
                  >
                    <Link2 className="w-4 h-4" />
                    <span>{isConnecting ? `Authorizing ${p.label}...` : `Connect ${p.label}`}</span>
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Expandable OAuth Redirect URLs & App Review Details */}
      {showDeveloperSetup && setup && (
        <div className="p-4 rounded-xl bg-slate-950/90 border border-slate-800 space-y-3 text-xs animate-fadeIn">
          <div className="flex items-center gap-2 text-cyan-300 font-bold font-mono uppercase">
            <ShieldCheck className="w-4 h-4" />
            <span>Official OAuth Redirect URIs &amp; App Review Requirements</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {(['tiktok', 'instagram', 'facebook'] as SocialPlatform[]).map((k) => {
              const info = setup[k];
              return (
                <div key={k} className="p-3 rounded-lg bg-slate-900/70 border border-slate-800 space-y-1.5">
                  <div className="font-bold text-white uppercase font-mono">{k}</div>
                  <div className="text-[10px] text-slate-400">
                    Env Vars: <code className="text-cyan-300">{info.requiredEnvVars.join(', ')}</code>
                  </div>
                  <div className="text-[10px] text-slate-400 break-all">
                    Callback URI:{' '}
                    <code className="text-purple-300 select-all">{info.callbackUrl}</code>
                  </div>
                  <div className="text-[10px] text-slate-400">
                    Scopes: <code className="text-slate-300">{info.requiredScopes.join(', ')}</code>
                  </div>
                  <p className="text-[10px] text-amber-200/90 leading-relaxed pt-1 border-t border-slate-800/80">
                    {info.appReviewNote}
                  </p>
                </div>
              );
            })}
          </div>
          <div className="text-[11px] text-slate-400 flex flex-wrap items-center gap-4 pt-1">
            <a
              href="https://developers.tiktok.com/doc/content-posting-api-get-started"
              target="_blank"
              rel="noreferrer"
              className="text-cyan-400 hover:text-cyan-300 flex items-center gap-1"
            >
              <span>TikTok Content Posting Docs</span>
              <ExternalLink className="w-3 h-3" />
            </a>
            <a
              href="https://developers.facebook.com/docs/instagram-platform/instagram-api-with-facebook-login/content-publishing"
              target="_blank"
              rel="noreferrer"
              className="text-pink-400 hover:text-pink-300 flex items-center gap-1"
            >
              <span>Instagram Reels Publishing Docs</span>
              <ExternalLink className="w-3 h-3" />
            </a>
            <a
              href="https://developers.facebook.com/docs/video-api/guides/reels-publishing"
              target="_blank"
              rel="noreferrer"
              className="text-blue-400 hover:text-blue-300 flex items-center gap-1"
            >
              <span>Facebook Page Reels API Docs</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>
      )}
    </section>
  );
};
