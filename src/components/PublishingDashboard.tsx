import React, { useState, useRef } from 'react';
import {
  LayoutGrid,
  Send,
  RefreshCw,
  Clock,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  ExternalLink,
  Upload,
  Film,
  Download,
  Trash2,
} from 'lucide-react';
import {
  ConnectedSocialAccount,
  PublishJobRecord,
  SocialPlatform,
  VaultMediaItem,
} from '../types';
import { apiFetch, fileToDataUrl } from '../utils/apiClient';

interface PublishingDashboardProps {
  accounts: ConnectedSocialAccount[];
  media: VaultMediaItem[];
  jobs: PublishJobRecord[];
  onRefreshDashboard: () => Promise<void> | void;
  onOpenPublishModal: (mediaItem: VaultMediaItem, platforms?: SocialPlatform[]) => void;
}

type StatusFilter = 'all' | 'draft_ready' | 'publishing' | 'published' | 'scheduled' | 'failed';

export const PublishingDashboard: React.FC<PublishingDashboardProps> = ({
  accounts,
  media,
  jobs,
  onRefreshDashboard,
  onOpenPublishModal,
}) => {
  const [filter, setFilter] = useState<StatusFilter>('all');
  const [retryingJobId, setRetryingJobId] = useState<string | null>(null);
  const [cancelingJobId, setCancelingJobId] = useState<string | null>(null);
  const [uploadingToVault, setUploadingToVault] = useState(false);
  const [dashMsg, setDashMsg] = useState<string | null>(null);
  const uploadInputRef = useRef<HTMLInputElement>(null);

  const connectedPlatforms = accounts.filter((a) => a.status === 'connected').map((a) => a.platform);

  const handleRetryJob = async (job: PublishJobRecord) => {
    setRetryingJobId(job.id);
    setDashMsg(null);
    try {
      const res = await apiFetch('/api/publishing/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jobId: job.id,
          mediaId: job.mediaId,
          configs: job.configs,
          approved: true,
        }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        setDashMsg(d.error || 'Retry failed');
      }
      await onRefreshDashboard();
    } finally {
      setRetryingJobId(null);
    }
  };

  const handleCancelScheduled = async (jobId: string) => {
    setCancelingJobId(jobId);
    setDashMsg(null);
    try {
      const res = await apiFetch(`/api/publishing/schedule/${encodeURIComponent(jobId)}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        setDashMsg(d.error || 'Failed to cancel scheduled post');
      }
      await onRefreshDashboard();
    } finally {
      setCancelingJobId(null);
    }
  };

  const handleUploadMp4ToVault = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingToVault(true);
    setDashMsg(null);
    try {
      const dataUrl = await fileToDataUrl(file);
      const res = await apiFetch('/api/media/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          videoDataUrl: dataUrl,
          durationSec: 15,
          aspectRatio: '9:16',
          sourceEngine: 'wan-2.2-animate',
          title: file.name.replace(/\.[^.]+$/, ''),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to save MP4 to controlled vault.');
      }
      await onRefreshDashboard();
    } catch (err: any) {
      setDashMsg(err.message);
    } finally {
      setUploadingToVault(false);
      if (uploadInputRef.current) uploadInputRef.current.value = '';
    }
  };

  const filteredJobs = jobs.filter((job) => {
    if (filter === 'all') return true;
    if (filter === 'draft_ready') return job.overallStatus === 'draft' || job.overallStatus === 'ready';
    if (filter === 'publishing') return job.overallStatus === 'publishing';
    if (filter === 'published') return job.overallStatus === 'published' || job.overallStatus === 'partial';
    if (filter === 'scheduled') return job.overallStatus === 'scheduled';
    if (filter === 'failed') return job.overallStatus === 'failed' || job.overallStatus === 'partial';
    return true;
  });

  const counts = {
    draftReady: media.length + jobs.filter((j) => j.overallStatus === 'draft' || j.overallStatus === 'ready').length,
    publishing: jobs.filter((j) => j.overallStatus === 'publishing').length,
    published: jobs.filter((j) => j.overallStatus === 'published' || j.overallStatus === 'partial').length,
    scheduled: jobs.filter((j) => j.overallStatus === 'scheduled').length,
    failed: jobs.filter((j) => j.overallStatus === 'failed').length,
  };

  return (
    <section
      id="publishing-dashboard"
      className="glass-panel rounded-2xl p-5 sm:p-6 border border-purple-500/25 bg-gradient-to-b from-[#0e111d] to-[#080a12] space-y-5 shadow-xl"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-800">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-cyan-500/15 border border-cyan-500/40 flex items-center justify-center text-cyan-400">
            <LayoutGrid className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-bold text-white tracking-wide font-sans">
              Media Vault &amp; Multi-Platform Publishing Dashboard
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Generated dance videos stored on server with signed URLs · Track drafts, scheduled posts, and per-platform results.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <input
            ref={uploadInputRef}
            type="file"
            accept="video/mp4,video/quicktime"
            onChange={handleUploadMp4ToVault}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => uploadInputRef.current?.click()}
            disabled={uploadingToVault}
            className="px-3 py-2 text-xs font-semibold text-slate-200 bg-slate-900 hover:bg-slate-800 border border-slate-700 rounded-xl flex items-center gap-1.5 min-h-[40px]"
          >
            <Upload className="w-3.5 h-3.5 text-cyan-400" />
            <span>{uploadingToVault ? 'Saving...' : 'Add MP4 to Queue'}</span>
          </button>
          <button
            type="button"
            onClick={() => onRefreshDashboard()}
            className="px-3 py-2 text-xs font-mono text-cyan-300 bg-cyan-950/40 hover:bg-cyan-900/50 border border-cyan-500/30 rounded-xl flex items-center gap-1.5 min-h-[40px]"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Sync</span>
          </button>
        </div>
      </div>

      {dashMsg && (
        <div className="p-3 rounded-xl bg-amber-950/40 border border-amber-500/40 text-xs text-amber-200">
          {dashMsg}
        </div>
      )}

      {/* Status Summary Pills / Filter Tabs */}
      <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
        {[
          { key: 'all' as StatusFilter, label: 'All Activity', count: media.length + jobs.length },
          { key: 'draft_ready' as StatusFilter, label: 'Draft & Ready', count: counts.draftReady },
          { key: 'publishing' as StatusFilter, label: 'Publishing', count: counts.publishing },
          { key: 'published' as StatusFilter, label: 'Published', count: counts.published },
          { key: 'scheduled' as StatusFilter, label: 'Scheduled', count: counts.scheduled },
          { key: 'failed' as StatusFilter, label: 'Failed', count: counts.failed },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setFilter(tab.key)}
            className={`p-2.5 rounded-xl border text-left transition-all min-h-[48px] ${
              filter === tab.key
                ? 'bg-purple-600/25 border-purple-400 text-white'
                : 'bg-slate-900/50 border-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            <div className="text-[11px] font-semibold truncate">{tab.label}</div>
            <div className="text-sm font-mono font-bold text-cyan-300">{tab.count}</div>
          </button>
        ))}
      </div>

      {/* Stored Videos Ready to Publish */}
      {(filter === 'all' || filter === 'draft_ready') && (
        <div className="space-y-3">
          <h3 className="text-xs font-bold text-slate-300 uppercase font-mono flex items-center gap-2">
            <Film className="w-4 h-4 text-purple-400" />
            <span>Controlled Media Storage ({media.length} Saved Videos)</span>
          </h3>

          {media.length === 0 ? (
            <div className="p-6 rounded-xl border border-dashed border-slate-800 text-center text-xs text-slate-400">
              No saved dance videos in server storage yet. Generate a dance video above with Wan 2.2 Animate / MimicMotion or add an MP4 to queue it for publishing.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {media.map((item) => (
                <div
                  key={item.id}
                  className="p-3.5 rounded-xl bg-slate-900/60 border border-slate-800 flex flex-col sm:flex-row gap-3.5"
                >
                  <div className="w-full sm:w-28 aspect-[9/16] rounded-lg overflow-hidden bg-black border border-slate-800 shrink-0">
                    <video src={item.localUrl} controls playsInline muted className="w-full h-full object-cover" />
                  </div>

                  <div className="flex-1 flex flex-col justify-between gap-2 min-w-0">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-white truncate">{item.title}</span>
                        <span className="text-[10px] font-mono text-emerald-300 bg-emerald-950/50 border border-emerald-500/30 px-1.5 py-0.5 rounded shrink-0">
                          READY
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400 font-mono mt-1">
                        {item.aspectRatio} · {item.durationSec.toFixed(1)}s · {(item.sizeBytes / (1024 * 1024)).toFixed(2)} MB · {item.sourceEngine}
                      </div>
                      {item.instagramValidation && !item.instagramValidation.valid && (
                        <div className="text-[10px] text-amber-300 mt-1">
                          IG Check: {item.instagramValidation.errors[0]}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={() => onOpenPublishModal(item, ['tiktok'])}
                        className="px-2.5 py-1.5 text-[11px] font-semibold bg-cyan-950/50 hover:bg-cyan-900/60 text-cyan-200 border border-cyan-500/30 rounded-lg min-h-[34px]"
                      >
                        TikTok
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenPublishModal(item, ['instagram'])}
                        className="px-2.5 py-1.5 text-[11px] font-semibold bg-pink-950/50 hover:bg-pink-900/60 text-pink-200 border border-pink-500/30 rounded-lg min-h-[34px]"
                      >
                        Instagram Reels
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenPublishModal(item, ['facebook'])}
                        className="px-2.5 py-1.5 text-[11px] font-semibold bg-blue-950/50 hover:bg-blue-900/60 text-blue-200 border border-blue-500/30 rounded-lg min-h-[34px]"
                      >
                        Facebook Reels
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onOpenPublishModal(
                            item,
                            connectedPlatforms.length > 0 ? connectedPlatforms : ['tiktok', 'instagram', 'facebook']
                          )
                        }
                        className="px-3 py-1.5 text-[11px] font-bold bg-gradient-to-r from-purple-600 to-cyan-500 text-white rounded-lg flex items-center gap-1 min-h-[34px]"
                      >
                        <Send className="w-3 h-3" />
                        <span>Publish All</span>
                      </button>
                      <a
                        href={`${item.localUrl}?download=1`}
                        className="px-2.5 py-1.5 text-[11px] text-slate-300 bg-slate-800 hover:bg-slate-700 rounded-lg flex items-center gap-1 min-h-[34px]"
                      >
                        <Download className="w-3 h-3" />
                        <span>MP4</span>
                      </a>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Platform-Specific Publishing & Scheduled History */}
      <div className="space-y-3 pt-2 border-t border-slate-800/80">
        <h3 className="text-xs font-bold text-slate-300 uppercase font-mono">
          Publishing &amp; Scheduling History ({filteredJobs.length})
        </h3>

        {filteredJobs.length === 0 ? (
          <div className="p-4 rounded-xl bg-slate-900/40 border border-slate-800 text-xs text-slate-500 text-center">
            No publishing jobs in this view yet.
          </div>
        ) : (
          <div className="space-y-3">
            {filteredJobs.map((job) => {
              const linkedMedia = media.find((m) => m.id === job.mediaId);
              const hasFailure = Object.values(job.results).some((r) => r?.status === 'failed');

              return (
                <div
                  key={job.id}
                  className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-bold text-white">
                          {linkedMedia?.title || job.mediaId}
                        </span>
                        <span
                          className={`text-[10px] font-mono px-2 py-0.5 rounded border uppercase ${
                            job.overallStatus === 'published'
                              ? 'bg-emerald-950/60 text-emerald-300 border-emerald-500/40'
                              : job.overallStatus === 'scheduled'
                              ? 'bg-cyan-950/60 text-cyan-300 border-cyan-500/40'
                              : job.overallStatus === 'failed'
                              ? 'bg-red-950/60 text-red-300 border-red-500/40'
                              : job.overallStatus === 'canceled'
                              ? 'bg-slate-800 text-slate-400 border-slate-700'
                              : 'bg-purple-950/60 text-purple-300 border-purple-500/40'
                          }`}
                        >
                          {job.overallStatus}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400 font-mono mt-0.5">
                        Updated {new Date(job.updatedAt).toLocaleString()}
                        {job.scheduledFor && ` · Scheduled for ${new Date(job.scheduledFor).toLocaleString()}`}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {job.overallStatus === 'scheduled' && (
                        <button
                          type="button"
                          onClick={() => handleCancelScheduled(job.id)}
                          disabled={cancelingJobId === job.id}
                          className="px-3 py-1.5 text-xs font-semibold text-red-300 bg-red-950/40 hover:bg-red-900/50 border border-red-500/30 rounded-lg flex items-center gap-1.5 min-h-[36px]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>{cancelingJobId === job.id ? 'Canceling...' : 'Cancel Scheduled'}</span>
                        </button>
                      )}
                      {hasFailure && job.overallStatus !== 'canceled' && (
                        <button
                          type="button"
                          onClick={() => handleRetryJob(job)}
                          disabled={retryingJobId === job.id}
                          className="px-3 py-1.5 text-xs font-semibold text-amber-200 bg-amber-950/50 hover:bg-amber-900/60 border border-amber-500/40 rounded-lg flex items-center gap-1.5 min-h-[36px]"
                        >
                          <RefreshCw className={`w-3.5 h-3.5 ${retryingJobId === job.id ? 'animate-spin' : ''}`} />
                          <span>{retryingJobId === job.id ? 'Retrying...' : 'Retry Failed'}</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Per-Platform Individual Status Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                    {(['tiktok', 'instagram', 'facebook'] as SocialPlatform[]).map((plat) => {
                      const res = job.results[plat];
                      const enabled = job.configs[plat]?.enabled;
                      if (!res && !enabled) return null;

                      const status = res?.status || 'idle';
                      return (
                        <div
                          key={plat}
                          className="p-2.5 rounded-lg bg-slate-950/80 border border-slate-800 space-y-1"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-bold uppercase text-white">{plat}</span>
                            <span className="flex items-center gap-1 text-[10px] font-mono">
                              {status === 'published' ? (
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                              ) : status === 'scheduled' ? (
                                <Clock className="w-3.5 h-3.5 text-cyan-400" />
                              ) : status === 'failed' ? (
                                <XCircle className="w-3.5 h-3.5 text-red-400" />
                              ) : (
                                <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
                              )}
                              <span className="uppercase">{status}</span>
                            </span>
                          </div>

                          {res?.scheduleMode && (
                            <div className="text-[10px] text-cyan-300 font-mono">
                              {res.scheduleMode === 'platform_native' ? 'Meta Native Schedule' : 'App Queue Schedule'}
                            </div>
                          )}

                          {res?.permalink && (
                            <a
                              href={res.permalink}
                              target="_blank"
                              rel="noreferrer"
                              className="text-[11px] text-cyan-400 hover:text-cyan-300 flex items-center gap-1 truncate"
                            >
                              <span>Open Post</span>
                              <ExternalLink className="w-3 h-3 shrink-0" />
                            </a>
                          )}

                          {res?.error && <p className="text-[11px] text-red-300 leading-snug">{res.error}</p>}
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
    </section>
  );
};
