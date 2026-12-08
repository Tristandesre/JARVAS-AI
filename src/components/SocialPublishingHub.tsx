import React, { useState, useEffect, useCallback } from 'react';
import {
  Share2,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  ExternalLink,
  RefreshCw,
  Calendar,
  Clock,
  Send,
  Trash2,
  ShieldCheck,
  Film,
  Info,
  X,
  Lock,
  Save,
  RotateCcw
} from 'lucide-react';
import {
  ConnectedSocialAccount,
  PlatformSetupInfo,
  PublishJobRecord,
  SocialPlatform,
  VaultMediaItem
} from '../types';

interface SocialPublishingHubProps {
  sessionToken: string | null;
  activeMediaId?: string | null;
  quickPublishRequest?: { target: SocialPlatform | 'all'; nonce: number } | null;
  vaultRefreshTrigger?: number;
}

interface DashboardResponse {
  success: boolean;
  setup: Record<SocialPlatform, PlatformSetupInfo>;
  accounts: ConnectedSocialAccount[];
  media: VaultMediaItem[];
  jobs: PublishJobRecord[];
}

export const SocialPublishingHub: React.FC<SocialPublishingHubProps> = ({
  sessionToken,
  activeMediaId,
  quickPublishRequest,
  vaultRefreshTrigger = 0,
}) => {
  const [dashboard, setDashboard] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [oauthError, setOauthError] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [showSetupDrawer, setShowSetupDrawer] = useState(false);

  // Selected Media & Composer State
  const [selectedMediaId, setSelectedMediaId] = useState<string>('');
  const [enabledPlatforms, setEnabledPlatforms] = useState<Record<SocialPlatform, boolean>>({
    tiktok: false,
    instagram: false,
    facebook: false,
  });

  // Per-platform customization
  const [tiktokConfig, setTiktokConfig] = useState({
    caption: 'Copied choreography with JARVAS AI Dance Motion Transfer',
    hashtags: '#aidance #motiontransfer #dancechallenge #jarvasai',
    privacyLevel: 'SELF_ONLY' as 'PUBLIC_TO_EVERYONE' | 'MUTUAL_FOLLOW_FRIENDS' | 'FOLLOWER_OF_CREATOR' | 'SELF_ONLY',
    publishMode: 'direct' as 'direct' | 'inbox_draft',
    disableDuet: false,
    disableStitch: false,
    disableComment: false,
    isAigc: true,
  });

  const [instagramConfig, setInstagramConfig] = useState({
    caption: 'AI Dance Motion Copy · Watch the moves come alive',
    hashtags: '#reels #aidance #choreography #dancevideo',
    shareToFeed: true,
  });

  const [facebookConfig, setFacebookConfig] = useState({
    pageId: '',
    caption: 'Copied dance choreography generated in JARVAS AI',
    hashtags: '#FacebookReels #AIDance #Choreography',
  });

  // Scheduling & Confirmation Modal
  const [scheduleEnabled, setScheduleEnabled] = useState(false);
  const [scheduledDateTime, setScheduledDateTime] = useState('');
  const [confirmModalOpen, setConfirmModalOpen] = useState(false);
  const [confirmMode, setConfirmMode] = useState<'execute' | 'schedule' | 'retry'>('execute');
  const [retryJobTarget, setRetryJobTarget] = useState<PublishJobRecord | null>(null);
  const [isSubmittingPublish, setIsSubmittingPublish] = useState(false);

  // Dashboard Filters
  const [jobFilter, setJobFilter] = useState<
    'all' | 'draft' | 'publishing' | 'published' | 'scheduled' | 'failed'
  >('all');

  const authHeaders = useCallback(
    (extra?: Record<string, string>) => {
      const headers: Record<string, string> = { ...(extra || {}) };
      if (sessionToken) {
        headers['X-Jarvas-Session'] = sessionToken;
      }
      return headers;
    },
    [sessionToken]
  );

  const loadDashboard = useCallback(async () => {
    try {
      const res = await fetch('/api/publishing/dashboard', {
        headers: authHeaders(),
      });
      const data: DashboardResponse = await res.json();
      if (data.success) {
        setDashboard(data);

        // Auto-select latest media if none selected yet
        if (data.media.length > 0 && !selectedMediaId) {
          setSelectedMediaId(data.media[0].id);
        }

        // Sync Facebook page selection
        const fbAcc = data.accounts.find((a) => a.platform === 'facebook');
        if (fbAcc?.selectedPageId && !facebookConfig.pageId) {
          setFacebookConfig((prev) => ({ ...prev, pageId: fbAcc.selectedPageId || '' }));
        }
      }
    } catch {
      // silent network retry
    } finally {
      setLoading(false);
    }
  }, [authHeaders, selectedMediaId, facebookConfig.pageId]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard, vaultRefreshTrigger]);

  // Sync activeMediaId from latest generation
  useEffect(() => {
    if (activeMediaId) {
      setSelectedMediaId(activeMediaId);
      loadDashboard();
    }
  }, [activeMediaId, loadDashboard]);

  // Handle quick-publish requests from ResultWorkspace
  useEffect(() => {
    if (!quickPublishRequest || !dashboard) return;
    const connectedSet = new Set(dashboard.accounts.map((a) => a.platform));
    if (quickPublishRequest.target === 'all') {
      setEnabledPlatforms({
        tiktok: connectedSet.has('tiktok'),
        instagram: connectedSet.has('instagram'),
        facebook: connectedSet.has('facebook'),
      });
    } else {
      setEnabledPlatforms({
        tiktok: quickPublishRequest.target === 'tiktok',
        instagram: quickPublishRequest.target === 'instagram',
        facebook: quickPublishRequest.target === 'facebook',
      });
    }
    setScheduleEnabled(false);
    const el = document.getElementById('publishing-hub');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  }, [quickPublishRequest, dashboard]);

  // Listen for OAuth popup postMessage completion
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      const origin = event.origin || '';
      const isTrusted =
        origin === window.location.origin ||
        origin.endsWith('.run.app') ||
        origin.startsWith('http://localhost') ||
        origin.startsWith('http://127.0.0.1');
      if (!isTrusted) return;

      const data = event.data;
      if (!data || typeof data !== 'object') return;

      if (data.type === 'OAUTH_AUTH_SUCCESS') {
        setOauthError(null);
        setActionMessage(`Connected ${String(data.platform).toUpperCase()} account via official OAuth.`);
        loadDashboard();
      } else if (data.type === 'OAUTH_AUTH_ERROR') {
        setOauthError(data.error || `Failed to connect ${data.platform}.`);
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [loadDashboard]);

  const handleConnectPlatform = async (platform: SocialPlatform) => {
    setOauthError(null);
    setActionMessage(null);
    try {
      const res = await fetch(`/api/social/oauth/${platform}/url`, {
        headers: authHeaders(),
      });
      const data = await res.json();
      if (!res.ok || !data.url) {
        setOauthError(data.error || `Unable to initiate ${platform} OAuth flow.`);
        setShowSetupDrawer(true);
        return;
      }

      const popup = window.open(
        data.url,
        `jarvas_oauth_${platform}`,
        'width=620,height=740,menubar=no,toolbar=no,status=no'
      );
      if (!popup) {
        setOauthError('Popup blocked by browser. Please allow popups for OAuth sign-in.');
      }
    } catch (err: any) {
      setOauthError(err.message || `Failed to start ${platform} OAuth.`);
    }
  };

  const handleDisconnectPlatform = async (platform: SocialPlatform) => {
    setOauthError(null);
    try {
      const res = await fetch(`/api/social/accounts/${platform}`, {
        method: 'DELETE',
        headers: authHeaders(),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setActionMessage(`Disconnected ${platform.toUpperCase()} account and revoked stored session.`);
        loadDashboard();
      } else {
        setOauthError(data.error || 'Failed to disconnect account');
      }
    } catch (err: any) {
      setOauthError(err.message || 'Disconnect failed');
    }
  };

  const handleSelectFacebookPage = async (pageId: string) => {
    setFacebookConfig((prev) => ({ ...prev, pageId }));
    try {
      await fetch('/api/social/facebook/select-page', {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ pageId }),
      });
      loadDashboard();
    } catch {
      // handled cleanly on next refresh
    }
  };

  const buildConfigsPayload = () => ({
    tiktok: {
      enabled: enabledPlatforms.tiktok,
      ...tiktokConfig,
    },
    instagram: {
      enabled: enabledPlatforms.instagram,
      ...instagramConfig,
    },
    facebook: {
      enabled: enabledPlatforms.facebook,
      ...facebookConfig,
    },
  });

  const handleSaveDraft = async () => {
    if (!selectedMediaId) {
      setOauthError('Select or generate a dance video in the Media Vault first.');
      return;
    }
    setOauthError(null);
    try {
      const res = await fetch('/api/publishing/draft', {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          mediaId: selectedMediaId,
          configs: buildConfigsPayload(),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setOauthError(data.error || 'Could not save draft.');
        return;
      }
      setActionMessage('Saved publishing draft to dashboard.');
      loadDashboard();
    } catch (err: any) {
      setOauthError(err.message || 'Failed to save draft');
    }
  };

  const openConfirmationModal = (mode: 'execute' | 'schedule', jobToRetry?: PublishJobRecord) => {
    setOauthError(null);
    if (!jobToRetry) {
      if (!selectedMediaId) {
        setOauthError('Generate or select a dance video from the Media Vault first.');
        return;
      }
      if (!enabledPlatforms.tiktok && !enabledPlatforms.instagram && !enabledPlatforms.facebook) {
        setOauthError('Select at least one social platform (TikTok, Instagram, or Facebook) to publish.');
        return;
      }
      if (mode === 'schedule' && !scheduledDateTime) {
        setOauthError('Pick a future date and time to schedule publishing.');
        return;
      }
    }

    setRetryJobTarget(jobToRetry || null);
    setConfirmMode(jobToRetry ? 'retry' : mode);
    setConfirmModalOpen(true);
  };

  const handleConfirmedPublish = async () => {
    setIsSubmittingPublish(true);
    setOauthError(null);

    try {
      if (confirmMode === 'retry' && retryJobTarget) {
        const res = await fetch('/api/publishing/execute', {
          method: 'POST',
          headers: authHeaders({ 'Content-Type': 'application/json' }),
          body: JSON.stringify({
            jobId: retryJobTarget.id,
            mediaId: retryJobTarget.mediaId,
            configs: retryJobTarget.configs,
            approved: true,
          }),
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
          setOauthError(data.error || 'Retry failed.');
        } else {
          setActionMessage('Publish retry finished. Check per-platform results below.');
        }
      } else if (confirmMode === 'schedule') {
        const isoTarget = new Date(scheduledDateTime).toISOString();
        const res = await fetch('/api/publishing/schedule', {
          method: 'POST',
          headers: authHeaders({ 'Content-Type': 'application/json' }),
          body: JSON.stringify({
            mediaId: selectedMediaId,
            configs: buildConfigsPayload(),
            scheduledFor: isoTarget,
            approved: true,
          }),
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
          setOauthError(data.error || 'Scheduling failed.');
        } else {
          setActionMessage('Scheduled publishing job created.');
        }
      } else {
        const res = await fetch('/api/publishing/execute', {
          method: 'POST',
          headers: authHeaders({ 'Content-Type': 'application/json' }),
          body: JSON.stringify({
            mediaId: selectedMediaId,
            configs: buildConfigsPayload(),
            approved: true,
          }),
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
          setOauthError(data.error || 'Publishing execution failed.');
        } else {
          setActionMessage('Publishing request completed. Review real platform confirmations below.');
        }
      }

      setConfirmModalOpen(false);
      setRetryJobTarget(null);
      await loadDashboard();
    } catch (err: any) {
      setOauthError(err.message || 'Failed to execute publishing request');
    } finally {
      setIsSubmittingPublish(false);
    }
  };

  const handleCancelScheduledJob = async (jobId: string) => {
    try {
      const res = await fetch(`/api/publishing/schedule/${encodeURIComponent(jobId)}`, {
        method: 'DELETE',
        headers: authHeaders(),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setOauthError(data.error || 'Unable to cancel scheduled post');
        return;
      }
      setActionMessage('Canceled scheduled publish job.');
      loadDashboard();
    } catch (err: any) {
      setOauthError(err.message || 'Cancel failed');
    }
  };

  const accountsMap: Partial<Record<SocialPlatform, ConnectedSocialAccount>> = {};
  (dashboard?.accounts || []).forEach((acc) => {
    accountsMap[acc.platform] = acc;
  });

  const selectedMedia = dashboard?.media.find((m) => m.id === selectedMediaId) || null;
  const filteredJobs = (dashboard?.jobs || []).filter((job) => {
    if (jobFilter === 'all') return true;
    if (jobFilter === 'draft') return job.overallStatus === 'draft' || job.overallStatus === 'ready';
    if (jobFilter === 'failed') return job.overallStatus === 'failed' || job.overallStatus === 'partial';
    return job.overallStatus === jobFilter;
  });

  const selectedPlatformList: SocialPlatform[] = (['tiktok', 'instagram', 'facebook'] as const).filter(
    (p) => enabledPlatforms[p]
  );

  return (
    <section id="publishing-hub" className="pt-8 border-t border-slate-800/80 space-y-6">
      {/* Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono text-cyan-400 uppercase tracking-wider mb-1">
            <Share2 className="w-4 h-4" />
            <span>Multi-Platform Social Auto-Publishing</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight font-sans">
            Publish Dance Videos to TikTok, Instagram &amp; Facebook
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Official OAuth authentication · Encrypted server token vault · Explicit preview &amp; confirmation before posting
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowSetupDrawer(!showSetupDrawer)}
            className="px-3.5 py-2 text-xs font-semibold text-cyan-300 bg-cyan-950/40 hover:bg-cyan-900/40 border border-cyan-500/30 rounded-xl flex items-center gap-1.5 min-h-[42px]"
          >
            <Info className="w-4 h-4" />
            <span>{showSetupDrawer ? 'Hide OAuth Setup' : 'OAuth Setup & Audit Rules'}</span>
          </button>
          <button
            type="button"
            onClick={loadDashboard}
            className="p-2.5 text-slate-300 hover:text-white bg-slate-900 hover:bg-slate-800 border border-slate-800 rounded-xl min-h-[42px]"
            title="Refresh dashboard"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Alerts */}
      {oauthError && (
        <div className="p-4 rounded-xl bg-red-950/40 border border-red-500/40 text-red-200 text-xs flex items-start justify-between gap-3">
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
            <span>{oauthError}</span>
          </div>
          <button type="button" onClick={() => setOauthError(null)} className="underline text-red-300">
            Dismiss
          </button>
        </div>
      )}

      {actionMessage && (
        <div className="p-3.5 rounded-xl bg-emerald-950/40 border border-emerald-500/40 text-emerald-200 text-xs flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{actionMessage}</span>
          </div>
          <button type="button" onClick={() => setActionMessage(null)} className="underline text-emerald-300">
            Dismiss
          </button>
        </div>
      )}

      {/* Expandable OAuth Setup & App Review Drawer */}
      {showSetupDrawer && dashboard?.setup && (
        <div className="glass-panel rounded-2xl p-4 sm:p-5 border border-cyan-500/30 bg-[#0b101d] space-y-3 animate-fadeIn">
          <div className="flex items-center gap-2 text-xs font-bold text-white uppercase tracking-wider font-mono">
            <Lock className="w-4 h-4 text-cyan-400" />
            <span>Official OAuth Developer Credentials &amp; Redirect Callbacks</span>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 text-xs">
            {(['tiktok', 'instagram', 'facebook'] as const).map((plat) => {
              const info = dashboard.setup[plat];
              return (
                <div key={plat} className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-white uppercase">{plat}</span>
                    <span
                      className={`text-[10px] font-mono px-2 py-0.5 rounded ${
                        info.configured
                          ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-500/30'
                          : 'bg-amber-950/60 text-amber-300 border border-amber-500/30'
                      }`}
                    >
                      {info.configured ? 'CREDENTIALS SET' : 'ENV VARS MISSING'}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-400">
                    <div>
                      <strong>Callback URL:</strong>{' '}
                      <code className="text-cyan-300 break-all">{info.callbackUrl}</code>
                    </div>
                    <div className="mt-1">
                      <strong>Env Vars:</strong>{' '}
                      <code className="text-slate-200">{info.requiredEnvVars.join(', ')}</code>
                    </div>
                    <div className="mt-1">
                      <strong>Scopes:</strong>{' '}
                      <span className="text-slate-300">{info.requiredScopes.join(', ')}</span>
                    </div>
                  </div>
                  <p className="text-[11px] text-amber-200/90 bg-amber-950/30 border border-amber-500/20 rounded-lg p-2 leading-relaxed">
                    {info.appReviewNote}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* A. Connect Social Media Accounts */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {(['tiktok', 'instagram', 'facebook'] as const).map((platform) => {
          const acc = accountsMap[platform];
          const setup = dashboard?.setup?.[platform];
          const label =
            platform === 'tiktok'
              ? 'TikTok Creator'
              : platform === 'instagram'
              ? 'Instagram Professional'
              : 'Facebook Page Reels';

          return (
            <div
              key={platform}
              className="glass-panel rounded-2xl p-4 border border-slate-800 bg-[#0b0e18] flex flex-col justify-between gap-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  {acc?.avatarUrl ? (
                    <img
                      src={acc.avatarUrl}
                      alt={acc.displayName}
                      className="w-11 h-11 rounded-full object-cover border border-purple-500/40 shrink-0"
                    />
                  ) : (
                    <div className="w-11 h-11 rounded-full bg-slate-900 border border-slate-700 flex items-center justify-center text-xs font-bold text-slate-300 uppercase shrink-0">
                      {platform.slice(0, 2)}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white truncate">{acc ? acc.displayName : label}</div>
                    <div className="text-[11px] text-slate-400 truncate">
                      {acc
                        ? acc.username
                          ? `@${acc.username}`
                          : `ID: ${acc.accountId}`
                        : setup?.configured
                        ? 'Not connected'
                        : 'OAuth keys not configured'}
                    </div>
                  </div>
                </div>

                <span
                  className={`text-[10px] font-mono px-2 py-0.5 rounded shrink-0 ${
                    acc?.status === 'connected'
                      ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-500/30'
                      : acc?.status === 'expired'
                      ? 'bg-amber-950/60 text-amber-300 border border-amber-500/30'
                      : 'bg-slate-900 text-slate-400 border border-slate-800'
                  }`}
                >
                  {acc ? acc.status.toUpperCase() : 'DISCONNECTED'}
                </span>
              </div>

              {/* Facebook Page Selector */}
              {platform === 'facebook' && acc?.pages && acc.pages.length > 0 && (
                <div className="space-y-1">
                  <label className="text-[10px] font-mono text-slate-400 uppercase">Administered Facebook Page</label>
                  <select
                    value={acc.selectedPageId || acc.pages[0].pageId}
                    onChange={(e) => handleSelectFacebookPage(e.target.value)}
                    className="w-full px-2.5 py-2 text-xs bg-slate-900 border border-slate-700 rounded-lg text-slate-200 min-h-[38px]"
                  >
                    {acc.pages.map((p) => (
                      <option key={p.pageId} value={p.pageId}>
                        {p.pageName}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* TikTok Audit / Creator Info Notice */}
              {platform === 'tiktok' && acc?.creatorInfo && acc.creatorInfo.isAuditedEstimate === false && (
                <div className="text-[11px] text-amber-200 bg-amber-950/30 border border-amber-500/30 rounded-lg p-2">
                  Unaudited TikTok app: public posting restricted. Use <strong>Private (SELF_ONLY)</strong> or{' '}
                  <strong>Inbox Draft</strong> upload.
                </div>
              )}

              <div className="flex items-center gap-2 pt-1">
                {acc ? (
                  <button
                    type="button"
                    onClick={() => handleDisconnectPlatform(platform)}
                    className="w-full py-2 px-3 text-xs font-semibold text-red-300 bg-red-950/30 hover:bg-red-900/40 border border-red-500/30 rounded-xl transition-colors min-h-[42px]"
                  >
                    Disconnect {platform === 'tiktok' ? 'TikTok' : platform === 'instagram' ? 'Instagram' : 'Facebook'}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleConnectPlatform(platform)}
                    className="w-full py-2 px-3 text-xs font-bold text-white bg-gradient-to-r from-purple-600 to-cyan-600 hover:from-purple-500 hover:to-cyan-500 rounded-xl transition-all min-h-[42px]"
                  >
                    Connect {platform === 'tiktok' ? 'TikTok' : platform === 'instagram' ? 'Instagram' : 'Facebook Page'}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* B–F. Media Vault Selector & Multi-Platform Composer */}
      <div className="glass-panel rounded-2xl p-4 sm:p-5 border border-purple-500/25 bg-[#0b0e18] space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <Film className="w-5 h-5 text-purple-400" />
            <div>
              <h3 className="text-sm font-bold text-white uppercase tracking-wide">
                Controlled Media Vault &amp; Multi-Platform Composer
              </h3>
              <p className="text-xs text-slate-400">
                Videos are stored on server disk and served via time-limited signed URLs for Meta &amp; TikTok ingestion.
              </p>
            </div>
          </div>

          {/* Select Video from Vault */}
          <div className="flex items-center gap-2">
            <label className="text-xs text-slate-400 font-mono shrink-0">Vault Video:</label>
            <select
              value={selectedMediaId}
              onChange={(e) => setSelectedMediaId(e.target.value)}
              className="px-3 py-2 text-xs bg-slate-900 border border-slate-700 rounded-xl text-slate-200 min-h-[40px] max-w-[260px]"
            >
              {!dashboard?.media?.length && <option value="">No generated videos in vault yet</option>}
              {(dashboard?.media || []).map((m) => (
                <option key={m.id} value={m.id}>
                  {m.title} ({m.aspectRatio} · {m.durationSec}s · {(m.sizeBytes / (1024 * 1024)).toFixed(1)}MB)
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Instagram Reels Pre-flight Check */}
        {selectedMedia?.instagramValidation &&
          (selectedMedia.instagramValidation.errors.length > 0 ||
            selectedMedia.instagramValidation.warnings.length > 0) && (
            <div className="p-3 rounded-xl bg-amber-950/30 border border-amber-500/30 text-xs text-amber-200 space-y-1">
              <div className="font-bold flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-amber-400" />
                <span>Instagram Reels Media Requirements Check</span>
              </div>
              {selectedMedia.instagramValidation.errors.map((err, i) => (
                <div key={i} className="text-red-300">
                  • Error: {err}
                </div>
              ))}
              {selectedMedia.instagramValidation.warnings.map((w, i) => (
                <div key={i}>• Note: {w}</div>
              ))}
            </div>
          )}

        {/* Target Platform Toggles */}
        <div className="flex flex-wrap items-center gap-2.5">
          {(['tiktok', 'instagram', 'facebook'] as const).map((plat) => (
            <button
              key={plat}
              type="button"
              onClick={() => setEnabledPlatforms((prev) => ({ ...prev, [plat]: !prev[plat] }))}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all min-h-[42px] flex items-center gap-2 ${
                enabledPlatforms[plat]
                  ? 'bg-purple-600/25 border-purple-500 text-white shadow-sm'
                  : 'bg-slate-900/60 border-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              <span
                className={`w-2.5 h-2.5 rounded-full ${
                  enabledPlatforms[plat] ? 'bg-cyan-400' : 'bg-slate-600'
                }`}
              />
              <span className="capitalize">
                {plat === 'tiktok' ? 'TikTok' : plat === 'instagram' ? 'Instagram Reels' : 'Facebook Reels'}
              </span>
            </button>
          ))}

          <button
            type="button"
            onClick={() =>
              setEnabledPlatforms({
                tiktok: Boolean(accountsMap.tiktok),
                instagram: Boolean(accountsMap.instagram),
                facebook: Boolean(accountsMap.facebook),
              })
            }
            className="px-3.5 py-2 rounded-xl text-xs font-semibold text-cyan-300 bg-cyan-950/30 hover:bg-cyan-900/40 border border-cyan-500/30 min-h-[42px]"
          >
            Select All Connected
          </button>
        </div>

        {/* Separate Platform Customization Forms */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* TikTok Form */}
          {enabledPlatforms.tiktok && (
            <div className="p-4 rounded-xl bg-slate-950/70 border border-pink-500/30 space-y-3">
              <div className="text-xs font-bold text-pink-300 uppercase font-mono">TikTok Post Settings</div>
              <textarea
                rows={2}
                value={tiktokConfig.caption}
                onChange={(e) => setTiktokConfig((p) => ({ ...p, caption: e.target.value }))}
                placeholder="TikTok caption..."
                className="w-full p-2.5 text-xs bg-slate-900 border border-slate-800 rounded-lg text-slate-200"
              />
              <input
                type="text"
                value={tiktokConfig.hashtags}
                onChange={(e) => setTiktokConfig((p) => ({ ...p, hashtags: e.target.value }))}
                placeholder="#aidance #tiktokdance"
                className="w-full p-2 text-xs bg-slate-900 border border-slate-800 rounded-lg text-slate-200"
              />
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] text-slate-400 block mb-1">Privacy</label>
                  <select
                    value={tiktokConfig.privacyLevel}
                    onChange={(e) => setTiktokConfig((p) => ({ ...p, privacyLevel: e.target.value as any }))}
                    className="w-full p-2 text-xs bg-slate-900 border border-slate-800 rounded-lg text-slate-200 min-h-[38px]"
                  >
                    <option value="SELF_ONLY">Private (SELF_ONLY)</option>
                    <option value="PUBLIC_TO_EVERYONE">Public (Audit Required)</option>
                    <option value="FOLLOWER_OF_CREATOR">Followers Only</option>
                    <option value="MUTUAL_FOLLOW_FRIENDS">Friends</option>
                  </select>
                </div>
                <div>
                  <label className="text-[10px] text-slate-400 block mb-1">Workflow</label>
                  <select
                    value={tiktokConfig.publishMode}
                    onChange={(e) => setTiktokConfig((p) => ({ ...p, publishMode: e.target.value as any }))}
                    className="w-full p-2 text-xs bg-slate-900 border border-slate-800 rounded-lg text-slate-200 min-h-[38px]"
                  >
                    <option value="direct">Direct Publish</option>
                    <option value="inbox_draft">Upload as Inbox Draft</option>
                  </select>
                </div>
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={tiktokConfig.isAigc}
                  onChange={(e) => setTiktokConfig((p) => ({ ...p, isAigc: e.target.checked }))}
                  className="accent-purple-500"
                />
                <span>Disclose AI-Generated Content (is_aigc)</span>
              </label>
            </div>
          )}

          {/* Instagram Form */}
          {enabledPlatforms.instagram && (
            <div className="p-4 rounded-xl bg-slate-950/70 border border-purple-500/30 space-y-3">
              <div className="text-xs font-bold text-purple-300 uppercase font-mono">Instagram Reels Settings</div>
              <textarea
                rows={2}
                value={instagramConfig.caption}
                onChange={(e) => setInstagramConfig((p) => ({ ...p, caption: e.target.value }))}
                placeholder="Instagram Reels caption..."
                className="w-full p-2.5 text-xs bg-slate-900 border border-slate-800 rounded-lg text-slate-200"
              />
              <input
                type="text"
                value={instagramConfig.hashtags}
                onChange={(e) => setInstagramConfig((p) => ({ ...p, hashtags: e.target.value }))}
                placeholder="#reels #dance"
                className="w-full p-2 text-xs bg-slate-900 border border-slate-800 rounded-lg text-slate-200"
              />
              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={instagramConfig.shareToFeed}
                  onChange={(e) => setInstagramConfig((p) => ({ ...p, shareToFeed: e.target.checked }))}
                  className="accent-purple-500"
                />
                <span>Share Reel to Main Instagram Feed</span>
              </label>
              <p className="text-[11px] text-slate-400">
                Requires an Instagram Professional Business/Creator account linked to your Facebook Page.
              </p>
            </div>
          )}

          {/* Facebook Page Form */}
          {enabledPlatforms.facebook && (
            <div className="p-4 rounded-xl bg-slate-950/70 border border-blue-500/30 space-y-3">
              <div className="text-xs font-bold text-blue-300 uppercase font-mono">Facebook Page Reels Settings</div>
              <textarea
                rows={2}
                value={facebookConfig.caption}
                onChange={(e) => setFacebookConfig((p) => ({ ...p, caption: e.target.value }))}
                placeholder="Facebook Reel description..."
                className="w-full p-2.5 text-xs bg-slate-900 border border-slate-800 rounded-lg text-slate-200"
              />
              <input
                type="text"
                value={facebookConfig.hashtags}
                onChange={(e) => setFacebookConfig((p) => ({ ...p, hashtags: e.target.value }))}
                placeholder="#FacebookReels #AIDance"
                className="w-full p-2 text-xs bg-slate-900 border border-slate-800 rounded-lg text-slate-200"
              />
              <p className="text-[11px] text-slate-400">
                Publishes only to administered Facebook Pages (never personal profiles). Native Page scheduling supported (&ge;10 min ahead).
              </p>
            </div>
          )}
        </div>

        {/* Scheduling & Submit Controls */}
        <div className="pt-3 border-t border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={scheduleEnabled}
                onChange={(e) => setScheduleEnabled(e.target.checked)}
                className="accent-cyan-500"
              />
              <Calendar className="w-4 h-4 text-cyan-400" />
              <span>Schedule for Later</span>
            </label>

            {scheduleEnabled && (
              <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                <input
                  type="datetime-local"
                  value={scheduledDateTime}
                  onChange={(e) => setScheduledDateTime(e.target.value)}
                  className="px-3 py-2 text-xs bg-slate-900 border border-slate-700 rounded-xl text-slate-200 min-h-[40px]"
                />
                <span className="text-[11px] text-slate-400">
                  Facebook uses native Meta scheduling (&ge;10m); TikTok/Instagram use App Queue timer.
                </span>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleSaveDraft}
              className="px-4 py-2.5 text-xs font-semibold text-slate-200 bg-slate-900 hover:bg-slate-800 border border-slate-700 rounded-xl flex items-center gap-1.5 min-h-[44px]"
            >
              <Save className="w-4 h-4" />
              <span>Save Draft</span>
            </button>

            {scheduleEnabled ? (
              <button
                type="button"
                onClick={() => openConfirmationModal('schedule')}
                className="px-5 py-2.5 text-xs font-bold text-white bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 rounded-xl shadow-lg flex items-center gap-2 min-h-[44px]"
              >
                <Clock className="w-4 h-4" />
                <span>Review &amp; Schedule Post</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => openConfirmationModal('execute')}
                className="px-5 py-2.5 text-xs font-bold text-white bg-gradient-to-r from-purple-600 to-cyan-500 hover:from-purple-500 hover:to-cyan-400 rounded-xl shadow-lg flex items-center gap-2 min-h-[44px]"
              >
                <Send className="w-4 h-4" />
                <span>Preview &amp; Publish Now</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* G. Publishing Dashboard */}
      <div className="glass-panel rounded-2xl p-4 sm:p-5 border border-slate-800 bg-[#0a0d16] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800">
          <div>
            <h3 className="text-sm font-bold text-white uppercase tracking-wide">Publishing Dashboard</h3>
            <p className="text-xs text-slate-400">Real API publish statuses, scheduled jobs, external post links, and retry controls</p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(['all', 'draft', 'publishing', 'published', 'scheduled', 'failed'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setJobFilter(tab)}
                className={`px-3 py-1.5 text-xs rounded-lg font-medium capitalize min-h-[36px] ${
                  jobFilter === tab
                    ? 'bg-purple-600 text-white font-bold'
                    : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="text-xs text-slate-400 py-6 text-center">Loading publishing dashboard...</div>
        ) : filteredJobs.length === 0 ? (
          <div className="text-xs text-slate-500 py-8 text-center border border-dashed border-slate-800 rounded-xl">
            No publishing jobs match this filter yet. Generate a dance video and select platforms above to publish or schedule.
          </div>
        ) : (
          <div className="space-y-3">
            {filteredJobs.map((job) => {
              const jobMedia = dashboard?.media.find((m) => m.id === job.mediaId);
              return (
                <div
                  key={job.id}
                  className="p-4 rounded-xl bg-slate-950/70 border border-slate-800 space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-white">
                          {jobMedia?.title || job.mediaId}
                        </span>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-cyan-300 uppercase">
                          {job.overallStatus}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400 font-mono mt-0.5">
                        Created {new Date(job.createdAt).toLocaleString()}
                        {job.scheduledFor ? ` · Scheduled for ${new Date(job.scheduledFor).toLocaleString()}` : ''}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {job.overallStatus === 'scheduled' && (
                        <button
                          type="button"
                          onClick={() => handleCancelScheduledJob(job.id)}
                          className="px-3 py-1.5 text-xs font-semibold text-red-300 bg-red-950/40 hover:bg-red-900/40 border border-red-500/30 rounded-lg flex items-center gap-1 min-h-[36px]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Cancel</span>
                        </button>
                      )}
                      {(job.overallStatus === 'failed' || job.overallStatus === 'partial' || job.overallStatus === 'ready') && (
                        <button
                          type="button"
                          onClick={() => openConfirmationModal('execute', job)}
                          className="px-3 py-1.5 text-xs font-semibold text-cyan-300 bg-cyan-950/40 hover:bg-cyan-900/40 border border-cyan-500/30 rounded-lg flex items-center gap-1 min-h-[36px]"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Retry Publish</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Per-Platform Outcomes */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                    {(['tiktok', 'instagram', 'facebook'] as const).map((plat) => {
                      const res = job.results[plat];
                      const cfg = job.configs[plat];
                      if (!cfg?.enabled && !res) return null;
                      return (
                        <div
                          key={plat}
                          className="p-3 rounded-lg bg-slate-900/80 border border-slate-800 text-xs space-y-1"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-white uppercase">{plat}</span>
                            <span
                              className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${
                                res?.status === 'published'
                                  ? 'bg-emerald-950/60 text-emerald-300'
                                  : res?.status === 'scheduled'
                                  ? 'bg-cyan-950/60 text-cyan-300'
                                  : res?.status === 'failed'
                                  ? 'bg-red-950/60 text-red-300'
                                  : 'bg-slate-800 text-slate-300'
                              }`}
                            >
                              {res?.status || 'pending'}
                            </span>
                          </div>
                          {res?.scheduleMode && (
                            <div className="text-[10px] text-cyan-300 font-mono">
                              Mode: {res.scheduleMode === 'platform_native' ? 'Platform-Native Schedule' : 'App Queue Timer'}
                            </div>
                          )}
                          {res?.error && (
                            <p className="text-[11px] text-red-300 leading-relaxed">{res.error}</p>
                          )}
                          {res?.permalink && (
                            <a
                              href={res.permalink}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-[11px] text-cyan-400 hover:underline pt-1"
                            >
                              <span>View Live Post</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Explicit Preview & Confirmation Modal */}
      {confirmModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fadeIn">
          <div className="glass-panel w-full max-w-xl rounded-2xl p-5 sm:p-6 border border-cyan-500/40 bg-[#090c16] shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-cyan-400" />
                <h3 className="text-base font-bold text-white">
                  {confirmMode === 'schedule'
                    ? 'Confirm Scheduled Social Publishing'
                    : confirmMode === 'retry'
                    ? 'Confirm Retry Social Publishing'
                    : 'Confirm Live Social Publishing'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setConfirmModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-white rounded-lg bg-slate-900"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {selectedMedia && (
              <div className="rounded-xl overflow-hidden bg-black border border-slate-800">
                <video
                  src={selectedMedia.localUrl}
                  controls
                  playsInline
                  className="w-full max-h-[240px] object-contain mx-auto"
                />
              </div>
            )}

            <div className="p-3 rounded-xl bg-slate-900/70 border border-slate-800 text-xs space-y-2">
              <div className="font-semibold text-white">
                Target Platforms:{' '}
                <span className="text-cyan-300 uppercase">
                  {retryJobTarget
                    ? (['tiktok', 'instagram', 'facebook'] as const)
                        .filter((p) => retryJobTarget.configs[p]?.enabled)
                        .join(', ')
                    : selectedPlatformList.join(', ')}
                </span>
              </div>
              {confirmMode === 'schedule' && scheduledDateTime && (
                <div className="text-amber-200">
                  Scheduled Time: <strong>{new Date(scheduledDateTime).toLocaleString()}</strong>
                </div>
              )}
              <p className="text-slate-400 leading-relaxed">
                Publishing executes real API uploads to your connected accounts. Nothing is posted without your explicit confirmation below.
              </p>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setConfirmModalOpen(false)}
                disabled={isSubmittingPublish}
                className="px-4 py-2.5 text-xs font-semibold text-slate-300 bg-slate-900 hover:bg-slate-800 rounded-xl border border-slate-700 min-h-[42px]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmedPublish}
                disabled={isSubmittingPublish}
                className="px-5 py-2.5 text-xs font-bold text-white bg-gradient-to-r from-purple-600 to-cyan-500 hover:from-purple-500 hover:to-cyan-400 rounded-xl shadow-lg flex items-center gap-2 min-h-[42px]"
              >
                {isSubmittingPublish ? (
                  <>
                    <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span>Submitting to Platform APIs...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    <span>
                      {confirmMode === 'schedule' ? 'Approve & Schedule' : 'Approve & Publish'}
                    </span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
