import React, { useState, useEffect } from 'react';
import {
  X,
  Send,
  Calendar,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  Save,
  Sparkles,
  Clock,
} from 'lucide-react';
import {
  ConnectedSocialAccount,
  PublishJobRecord,
  SocialPlatform,
  VaultMediaItem,
} from '../types';
import { apiFetch } from '../utils/apiClient';

interface PublishModalProps {
  isOpen: boolean;
  onClose: () => void;
  media: VaultMediaItem | null;
  accounts: ConnectedSocialAccount[];
  initialPlatforms?: SocialPlatform[];
  onCompleted: () => Promise<void> | void;
}

export const PublishModal: React.FC<PublishModalProps> = ({
  isOpen,
  onClose,
  media,
  accounts,
  initialPlatforms,
  onCompleted,
}) => {
  const tiktokAcc = accounts.find((a) => a.platform === 'tiktok');
  const igAcc = accounts.find((a) => a.platform === 'instagram');
  const fbAcc = accounts.find((a) => a.platform === 'facebook');

  const [selectedPlatforms, setSelectedPlatforms] = useState<Record<SocialPlatform, boolean>>({
    tiktok: false,
    instagram: false,
    facebook: false,
  });

  // Separate captions & hashtags per platform
  const [tiktokCaption, setTiktokCaption] = useState('AI Dance Motion Transfer via DanceMotion AI');
  const [tiktokHashtags, setTiktokHashtags] = useState('#aidance #motiontransfer #dance');
  const [tiktokPrivacy, setTiktokPrivacy] = useState<
    'PUBLIC_TO_EVERYONE' | 'MUTUAL_FOLLOW_FRIENDS' | 'FOLLOWER_OF_CREATOR' | 'SELF_ONLY'
  >('SELF_ONLY');
  const [tiktokMode, setTiktokMode] = useState<'direct' | 'inbox_draft'>('direct');
  const [tiktokAigc, setTiktokAigc] = useState(true);

  const [igCaption, setIgCaption] = useState('AI Dance Motion Copy — generated from reference choreography');
  const [igHashtags, setIgHashtags] = useState('#reels #dancechallenge #aidance');
  const [igShareToFeed, setIgShareToFeed] = useState(true);

  const [fbCaption, setFbCaption] = useState('Dance Choreography Motion Transfer Reel');
  const [fbHashtags, setFbHashtags] = useState('#Reels #Dance #AIDance');
  const [fbPageId, setFbPageId] = useState('');

  const [scheduleEnabled, setScheduleEnabled] = useState(false);
  const [scheduleDate, setScheduleDate] = useState('');
  const [scheduleTime, setScheduleTime] = useState('');

  const [userApproved, setUserApproved] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [resultJob, setResultJob] = useState<PublishJobRecord | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg(null);
    setResultJob(null);
    setUserApproved(false);

    if (initialPlatforms && initialPlatforms.length > 0) {
      setSelectedPlatforms({
        tiktok: initialPlatforms.includes('tiktok') && Boolean(tiktokAcc),
        instagram: initialPlatforms.includes('instagram') && Boolean(igAcc),
        facebook: initialPlatforms.includes('facebook') && Boolean(fbAcc),
      });
    } else {
      setSelectedPlatforms({
        tiktok: Boolean(tiktokAcc),
        instagram: Boolean(igAcc),
        facebook: Boolean(fbAcc),
      });
    }

    if (tiktokAcc?.creatorInfo?.privacyLevelOptions?.includes('PUBLIC_TO_EVERYONE')) {
      setTiktokPrivacy('PUBLIC_TO_EVERYONE');
    } else {
      setTiktokPrivacy('SELF_ONLY');
    }

    if (fbAcc?.selectedPageId) {
      setFbPageId(fbAcc.selectedPageId);
    } else if (fbAcc?.pages?.[0]?.pageId) {
      setFbPageId(fbAcc.pages[0].pageId);
    }

    // Default schedule date/time +20 minutes
    const future = new Date(Date.now() + 20 * 60 * 1000);
    setScheduleDate(future.toISOString().slice(0, 10));
    setScheduleTime(future.toTimeString().slice(0, 5));
  }, [isOpen, initialPlatforms, tiktokAcc, igAcc, fbAcc]);

  if (!isOpen || !media) return null;

  const anySelected = selectedPlatforms.tiktok || selectedPlatforms.instagram || selectedPlatforms.facebook;

  const buildConfigs = (): PublishJobRecord['configs'] => ({
    tiktok: {
      enabled: selectedPlatforms.tiktok,
      caption: tiktokCaption,
      hashtags: tiktokHashtags,
      privacyLevel: tiktokPrivacy,
      publishMode: tiktokMode,
      disableDuet: false,
      disableStitch: false,
      disableComment: false,
      isAigc: tiktokAigc,
    },
    instagram: {
      enabled: selectedPlatforms.instagram,
      caption: igCaption,
      hashtags: igHashtags,
      shareToFeed: igShareToFeed,
    },
    facebook: {
      enabled: selectedPlatforms.facebook,
      pageId: fbPageId,
      caption: fbCaption,
      hashtags: fbHashtags,
    },
  });

  const handleSaveDraft = async () => {
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const res = await apiFetch('/api/publishing/draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mediaId: media.id,
          configs: buildConfigs(),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to save publishing draft.');
      }
      await onCompleted();
      onClose();
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmPublish = async () => {
    if (!anySelected) {
      setErrorMsg('Select at least one connected social platform.');
      return;
    }
    if (!userApproved) {
      setErrorMsg('Please confirm the preview checkbox before publishing.');
      return;
    }

    setErrorMsg(null);
    setSubmitting(true);
    try {
      if (scheduleEnabled) {
        if (!scheduleDate || !scheduleTime) {
          throw new Error('Select a valid scheduling date and time.');
        }
        const isoTarget = new Date(`${scheduleDate}T${scheduleTime}`).toISOString();
        const res = await apiFetch('/api/publishing/schedule', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            mediaId: media.id,
            configs: buildConfigs(),
            scheduledFor: isoTarget,
            approved: true,
          }),
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error(data.error || 'Failed to schedule post.');
        }
        setResultJob(data.job);
      } else {
        const res = await apiFetch('/api/publishing/execute', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            mediaId: media.id,
            configs: buildConfigs(),
            approved: true,
          }),
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error(data.error || 'Failed to publish post.');
        }
        setResultJob(data.job);
      }
      await onCompleted();
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md animate-fadeIn">
      <div className="glass-panel w-full max-w-4xl rounded-2xl border border-purple-500/35 bg-[#090b14] shadow-2xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-purple-600 to-cyan-500 flex items-center justify-center text-white">
              <Send className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold text-white font-sans">
                Review &amp; Publish Dance Video
              </h3>
              <p className="text-[11px] text-slate-400">
                Customize captions &amp; hashtags per platform. Nothing posts without your explicit confirmation.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-5 flex-1">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-red-950/40 border border-red-500/40 text-xs text-red-200 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Post-publish result summary */}
          {resultJob && (
            <div className="p-4 rounded-xl bg-slate-900/90 border border-cyan-500/40 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-white uppercase font-mono">
                  Publishing Status: {resultJob.overallStatus.toUpperCase()}
                </span>
                <button
                  type="button"
                  onClick={onClose}
                  className="text-xs px-3 py-1 rounded-lg bg-purple-600 text-white font-semibold"
                >
                  Done
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                {(['tiktok', 'instagram', 'facebook'] as SocialPlatform[]).map((plat) => {
                  const r = resultJob.results[plat];
                  if (!r) return null;
                  return (
                    <div key={plat} className="p-3 rounded-lg bg-slate-950 border border-slate-800 space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-bold uppercase text-white">{plat}</span>
                        <span
                          className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${
                            r.status === 'published'
                              ? 'bg-emerald-950 text-emerald-300'
                              : r.status === 'scheduled'
                              ? 'bg-cyan-950 text-cyan-300'
                              : 'bg-red-950 text-red-300'
                          }`}
                        >
                          {r.status.toUpperCase()}
                        </span>
                      </div>
                      {r.scheduleMode && (
                        <div className="text-[10px] text-cyan-300 font-mono">
                          Mode: {r.scheduleMode === 'platform_native' ? 'Platform Native Schedule' : 'App Scheduled Queue'}
                        </div>
                      )}
                      {r.permalink && (
                        <a
                          href={r.permalink}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[11px] text-cyan-400 underline block truncate"
                        >
                          View Published Post
                        </a>
                      )}
                      {r.error && <p className="text-[11px] text-red-300">{r.error}</p>}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Top Grid: Video Preview + Media Check */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <div className="md:col-span-5 space-y-2">
              <div className="rounded-xl overflow-hidden bg-black border border-slate-800 aspect-[9/16] max-h-[300px] mx-auto flex items-center justify-center">
                <video src={media.localUrl} controls playsInline loop className="w-full h-full object-contain" />
              </div>
              <div className="text-[11px] font-mono text-slate-400 text-center">
                {media.aspectRatio} · {media.durationSec.toFixed(1)}s · {(media.sizeBytes / (1024 * 1024)).toFixed(2)} MB
              </div>
            </div>

            <div className="md:col-span-7 space-y-3">
              {/* Instagram & Reels Media Check */}
              {media.instagramValidation && (
                <div
                  className={`p-3 rounded-xl border text-xs space-y-1 ${
                    media.instagramValidation.valid
                      ? 'bg-emerald-950/20 border-emerald-500/30 text-emerald-200'
                      : 'bg-red-950/30 border-red-500/40 text-red-200'
                  }`}
                >
                  <div className="font-bold flex items-center gap-1.5">
                    {media.instagramValidation.valid ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-red-400" />
                    )}
                    <span>Instagram &amp; Reels Media Requirement Check</span>
                  </div>
                  {media.instagramValidation.errors.map((e, i) => (
                    <p key={i} className="text-[11px] text-red-300">• {e}</p>
                  ))}
                  {media.instagramValidation.warnings.map((w, i) => (
                    <p key={i} className="text-[11px] text-amber-300">• {w}</p>
                  ))}
                  {media.instagramValidation.valid && media.instagramValidation.warnings.length === 0 && (
                    <p className="text-[11px] text-emerald-300">Meets duration, container, and aspect requirements.</p>
                  )}
                </div>
              )}

              {/* Platform Selection Checkboxes */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-300 uppercase font-mono">
                  Select Target Platforms
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {[
                    { key: 'tiktok' as SocialPlatform, label: 'TikTok', acc: tiktokAcc },
                    { key: 'instagram' as SocialPlatform, label: 'Instagram Reels', acc: igAcc },
                    { key: 'facebook' as SocialPlatform, label: 'Facebook Reels', acc: fbAcc },
                  ].map((item) => {
                    const connected = Boolean(item.acc);
                    const checked = selectedPlatforms[item.key];
                    return (
                      <button
                        key={item.key}
                        type="button"
                        disabled={!connected}
                        onClick={() =>
                          setSelectedPlatforms((prev) => ({ ...prev, [item.key]: !prev[item.key] }))
                        }
                        className={`p-2.5 rounded-xl border text-left transition-all min-h-[52px] ${
                          !connected
                            ? 'bg-slate-950 border-slate-800 opacity-50 cursor-not-allowed'
                            : checked
                            ? 'bg-purple-950/40 border-purple-400 text-white'
                            : 'bg-slate-900/60 border-slate-800 text-slate-300'
                        }`}
                      >
                        <div className="text-xs font-bold flex items-center justify-between">
                          <span>{item.label}</span>
                          <span className="text-[10px] font-mono">
                            {!connected ? 'NOT LINKED' : checked ? 'SELECTED' : 'OFF'}
                          </span>
                        </div>
                        <div className="text-[10px] text-slate-400 truncate mt-0.5">
                          {item.acc ? item.acc.displayName : 'Connect in Social Accounts'}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Scheduling Option */}
              <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-800 space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-white flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={scheduleEnabled}
                      onChange={(e) => setScheduleEnabled(e.target.checked)}
                      className="accent-cyan-500 w-4 h-4"
                    />
                    <Calendar className="w-4 h-4 text-cyan-400" />
                    <span>Schedule Publishing Date &amp; Time</span>
                  </label>
                  <span className="text-[10px] font-mono text-slate-400">
                    {scheduleEnabled ? 'Scheduled Mode' : 'Immediate Publish'}
                  </span>
                </div>

                {scheduleEnabled && (
                  <div className="space-y-2">
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="date"
                        value={scheduleDate}
                        onChange={(e) => setScheduleDate(e.target.value)}
                        className="p-2 text-xs bg-slate-950 border border-slate-700 rounded-lg text-white"
                      />
                      <input
                        type="time"
                        value={scheduleTime}
                        onChange={(e) => setScheduleTime(e.target.value)}
                        className="p-2 text-xs bg-slate-950 border border-slate-700 rounded-lg text-white"
                      />
                    </div>
                    <p className="text-[10px] text-cyan-300/90 flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        Facebook Pages schedule natively on Meta Graph API (&ge;10m ahead). TikTok &amp; Instagram queue inside DanceMotion AI Server Scheduler because their public APIs do not support native scheduling parameters.
                      </span>
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Per-Platform Caption & Hashtag Customization */}
          <div className="space-y-3">
            {selectedPlatforms.tiktok && (
              <div className="p-4 rounded-xl bg-slate-900/60 border border-cyan-500/30 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-cyan-300 uppercase font-mono">TikTok Publishing Settings</h4>
                  {!tiktokAcc?.creatorInfo?.isAuditedEstimate && (
                    <span className="text-[10px] text-amber-300 font-mono">
                      Unaudited App: Use SELF_ONLY or Inbox Draft
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <textarea
                    rows={2}
                    value={tiktokCaption}
                    onChange={(e) => setTiktokCaption(e.target.value)}
                    placeholder="TikTok caption..."
                    className="p-2 text-xs bg-slate-950 border border-slate-800 rounded-lg text-white resize-none"
                  />
                  <input
                    type="text"
                    value={tiktokHashtags}
                    onChange={(e) => setTiktokHashtags(e.target.value)}
                    placeholder="#aidance #fyp"
                    className="p-2 text-xs bg-slate-950 border border-slate-800 rounded-lg text-white self-start"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                  <select
                    value={tiktokPrivacy}
                    onChange={(e) => setTiktokPrivacy(e.target.value as any)}
                    className="p-2 bg-slate-950 border border-slate-800 rounded-lg text-white"
                  >
                    <option value="SELF_ONLY">Private (SELF_ONLY)</option>
                    <option value="MUTUAL_FOLLOW_FRIENDS">Friends (Mutual Follow)</option>
                    <option value="FOLLOWER_OF_CREATOR">Followers Only</option>
                    <option value="PUBLIC_TO_EVERYONE">Public (Requires TikTok Audit)</option>
                  </select>
                  <select
                    value={tiktokMode}
                    onChange={(e) => setTiktokMode(e.target.value as any)}
                    className="p-2 bg-slate-950 border border-slate-800 rounded-lg text-white"
                  >
                    <option value="direct">Direct Publish (video.publish)</option>
                    <option value="inbox_draft">Upload to TikTok Inbox Drafts (video.upload)</option>
                  </select>
                  <label className="flex items-center gap-2 p-2 bg-slate-950 border border-slate-800 rounded-lg text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={tiktokAigc}
                      onChange={(e) => setTiktokAigc(e.target.checked)}
                      className="accent-cyan-500"
                    />
                    <span className="text-[11px] flex items-center gap-1">
                      <Sparkles className="w-3 h-3 text-cyan-400" />
                      AI-Generated Disclosure
                    </span>
                  </label>
                </div>
              </div>
            )}

            {selectedPlatforms.instagram && (
              <div className="p-4 rounded-xl bg-slate-900/60 border border-pink-500/30 space-y-3">
                <h4 className="text-xs font-bold text-pink-300 uppercase font-mono">
                  Instagram Reels Settings (@{igAcc?.username || igAcc?.displayName})
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <textarea
                    rows={2}
                    value={igCaption}
                    onChange={(e) => setIgCaption(e.target.value)}
                    placeholder="Instagram Reels caption..."
                    className="p-2 text-xs bg-slate-950 border border-slate-800 rounded-lg text-white resize-none"
                  />
                  <div className="space-y-2">
                    <input
                      type="text"
                      value={igHashtags}
                      onChange={(e) => setIgHashtags(e.target.value)}
                      placeholder="#reels #dance"
                      className="w-full p-2 text-xs bg-slate-950 border border-slate-800 rounded-lg text-white"
                    />
                    <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={igShareToFeed}
                        onChange={(e) => setIgShareToFeed(e.target.checked)}
                        className="accent-pink-500"
                      />
                      <span>Also share Reel to Instagram profile feed</span>
                    </label>
                  </div>
                </div>
              </div>
            )}

            {selectedPlatforms.facebook && (
              <div className="p-4 rounded-xl bg-slate-900/60 border border-blue-500/30 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <h4 className="text-xs font-bold text-blue-300 uppercase font-mono">
                    Facebook Page Reels Settings
                  </h4>
                  {fbAcc?.pages && fbAcc.pages.length > 0 && (
                    <select
                      value={fbPageId}
                      onChange={(e) => setFbPageId(e.target.value)}
                      className="p-1.5 text-xs bg-slate-950 border border-slate-700 rounded-lg text-white"
                    >
                      {fbAcc.pages.map((pg) => (
                        <option key={pg.pageId} value={pg.pageId}>
                          Page: {pg.pageName}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <textarea
                    rows={2}
                    value={fbCaption}
                    onChange={(e) => setFbCaption(e.target.value)}
                    placeholder="Facebook Page Reel description..."
                    className="p-2 text-xs bg-slate-950 border border-slate-800 rounded-lg text-white resize-none"
                  />
                  <input
                    type="text"
                    value={fbHashtags}
                    onChange={(e) => setFbHashtags(e.target.value)}
                    placeholder="#Reels #FacebookReels"
                    className="p-2 text-xs bg-slate-950 border border-slate-800 rounded-lg text-white self-start"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Explicit Approval Checkbox */}
          {!resultJob && (
            <label className="p-3.5 rounded-xl bg-purple-950/30 border border-purple-500/40 flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={userApproved}
                onChange={(e) => setUserApproved(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-purple-500"
              />
              <div className="text-xs text-slate-200 leading-relaxed">
                <strong className="text-white flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                  Confirm Before Publishing
                </strong>
                I have previewed this dance video and approve submitting it to the selected official platform API(s).
              </div>
            </label>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-4 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3 shrink-0 bg-[#070911]">
          <button
            type="button"
            onClick={handleSaveDraft}
            disabled={submitting}
            className="px-4 py-2.5 text-xs font-semibold text-slate-200 bg-slate-900 hover:bg-slate-800 border border-slate-700 rounded-xl flex items-center gap-1.5 min-h-[44px]"
          >
            <Save className="w-4 h-4" />
            <span>Save to Drafts</span>
          </button>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-xs font-semibold text-slate-400 hover:text-white rounded-xl min-h-[44px]"
            >
              Close
            </button>
            {!resultJob && (
              <button
                type="button"
                onClick={handleConfirmPublish}
                disabled={submitting || !anySelected || !userApproved}
                className={`px-5 py-2.5 text-xs font-bold rounded-xl flex items-center gap-2 min-h-[44px] transition-all ${
                  submitting || !anySelected || !userApproved
                    ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    : 'bg-gradient-to-r from-purple-600 via-indigo-600 to-cyan-500 hover:from-purple-500 hover:to-cyan-400 text-white shadow-lg shadow-purple-600/25'
                }`}
              >
                {submitting ? (
                  <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : scheduleEnabled ? (
                  <Calendar className="w-4 h-4" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
                <span>
                  {submitting
                    ? 'Submitting to Platform APIs...'
                    : scheduleEnabled
                    ? 'Confirm & Schedule Post'
                    : 'Confirm & Publish Now'}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
