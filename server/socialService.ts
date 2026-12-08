import crypto from 'crypto';
import express from 'express';
import fs from 'fs';
import {
  FacebookPageInfo,
  MediaVaultItem,
  PlatformPublishResult,
  PublishJobRecord,
  SocialAccountRecord,
  SocialPlatform,
  consumeOAuthState,
  createOAuthState,
  decryptSecret,
  encryptSecret,
  getAllScheduledPublishJobs,
  getMediaItemById,
  getOwnerMediaItems,
  getOwnerPublishJobs,
  getOwnerSocialAccounts,
  getPublishJobById,
  getSocialAccountByPlatform,
  removeSocialAccount,
  upsertPublishJob,
  upsertSocialAccount,
} from './vault';
import { buildSignedMediaUrl, getPublicAppBaseUrl, resolveSafeMediaPath } from './mediaVault';

const META_GRAPH_VERSION = 'v21.0';
const META_GRAPH_BASE = `https://graph.facebook.com/${META_GRAPH_VERSION}`;

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderOAuthPopupResult(params: {
  success: boolean;
  platform: SocialPlatform;
  error?: string;
}) {
  const payload = JSON.stringify({
    type: params.success ? 'OAUTH_AUTH_SUCCESS' : 'OAUTH_AUTH_ERROR',
    platform: params.platform,
    error: params.error || null,
  });

  return `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>JARVAS AI - ${escapeHtml(params.platform.toUpperCase())} Connection</title>
    <style>
      body { background:#07080d; color:#e2e8f0; font-family:system-ui,sans-serif; display:flex; align-items:center; justify-content:center; min-height:100vh; margin:0; text-align:center; padding:24px; }
      .card { max-width:420px; background:#0f172a; border:1px solid rgba(139,92,246,0.35); border-radius:16px; padding:24px; }
      h2 { margin:0 0 8px; font-size:18px; color:#fff; }
      p { margin:0; font-size:13px; color:#94a3b8; line-height:1.5; }
    </style>
  </head>
  <body>
    <div class="card">
      <h2>${params.success ? 'Account Connected' : 'Connection Failed'}</h2>
      <p>${params.success ? 'You may close this window and return to JARVAS AI.' : escapeHtml(params.error || 'OAuth authorization could not be completed.')}</p>
    </div>
    <script>
      (function() {
        var msg = ${payload};
        if (window.opener) {
          window.opener.postMessage(msg, '*');
          setTimeout(function() { window.close(); }, ${params.success ? 400 : 2500});
        }
      })();
    </script>
  </body>
</html>`;
}

function getPlatformSetupDiagnostics(req?: express.Request) {
  const baseUrl = getPublicAppBaseUrl(req);
  const tiktokConfigured = Boolean(process.env.TIKTOK_CLIENT_KEY?.trim() && process.env.TIKTOK_CLIENT_SECRET?.trim());
  const metaConfigured = Boolean(process.env.META_APP_ID?.trim() && process.env.META_APP_SECRET?.trim());

  return {
    tiktok: {
      configured: tiktokConfigured,
      callbackUrl: `${baseUrl}/api/social/oauth/tiktok/callback`,
      requiredEnvVars: ['TIKTOK_CLIENT_KEY', 'TIKTOK_CLIENT_SECRET'],
      requiredScopes: ['user.info.basic', 'video.publish', 'video.upload'],
      appReviewNote:
        'Public posting requires passing TikTok Content Posting API App Audit. Unaudited apps are restricted by TikTok to SELF_ONLY (private) or Draft/Inbox uploads.',
    },
    instagram: {
      configured: metaConfigured,
      callbackUrl: `${baseUrl}/api/social/oauth/instagram/callback`,
      requiredEnvVars: ['META_APP_ID', 'META_APP_SECRET'],
      requiredScopes: ['instagram_basic', 'instagram_content_publish', 'pages_show_list', 'pages_read_engagement'],
      appReviewNote:
        'Requires an Instagram Professional (Business or Creator) account linked to a Facebook Page, plus Meta App Review for instagram_content_publish in Live mode.',
    },
    facebook: {
      configured: metaConfigured,
      callbackUrl: `${baseUrl}/api/social/oauth/facebook/callback`,
      requiredEnvVars: ['META_APP_ID', 'META_APP_SECRET'],
      requiredScopes: ['pages_show_list', 'pages_read_engagement', 'pages_manage_posts', 'publish_video'],
      appReviewNote:
        'Supports publishing Reels only to Facebook Pages you administer (never personal profiles). Requires Meta App Review for Live mode.',
    },
  };
}

function sanitizeAccountForClient(acc: SocialAccountRecord) {
  return {
    id: acc.id,
    platform: acc.platform,
    accountId: acc.accountId,
    displayName: acc.displayName,
    username: acc.username,
    avatarUrl: acc.avatarUrl,
    status: acc.status,
    lastError: acc.lastError,
    expiresAt: acc.expiresAt,
    scopes: acc.scopes,
    igUserId: acc.igUserId,
    selectedPageId: acc.selectedPageId,
    pages: acc.pages?.map((p) => ({
      pageId: p.pageId,
      pageName: p.pageName,
      pictureUrl: p.pictureUrl,
    })),
    creatorInfo: acc.creatorInfo,
    connectedAt: acc.connectedAt,
    updatedAt: acc.updatedAt,
  };
}

// Refresh TikTok access token if expired or near expiry
async function ensureValidTikTokToken(account: SocialAccountRecord): Promise<string> {
  const accessToken = decryptSecret(account.encryptedAccessToken);
  if (!accessToken) {
    throw new Error('Stored TikTok token could not be decrypted. Please reconnect TikTok.');
  }

  const nearExpiry = account.expiresAt ? Date.now() > account.expiresAt - 120_000 : false;
  if (!nearExpiry) return accessToken;

  const refreshToken = account.encryptedRefreshToken ? decryptSecret(account.encryptedRefreshToken) : null;
  const clientKey = process.env.TIKTOK_CLIENT_KEY?.trim();
  const clientSecret = process.env.TIKTOK_CLIENT_SECRET?.trim();
  if (!refreshToken || !clientKey || !clientSecret) {
    return accessToken;
  }

  const body = new URLSearchParams({
    client_key: clientKey,
    client_secret: clientSecret,
    grant_type: 'refresh_token',
    refresh_token: refreshToken,
  });

  const resp = await fetch('https://open.tiktokapis.com/v2/oauth/token/', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });
  const data: any = await resp.json().catch(() => ({}));
  if (!resp.ok || !data.access_token) {
    upsertSocialAccount({
      ...account,
      status: 'expired',
      lastError: data.error_description || 'TikTok token refresh failed. Reconnect account.',
      updatedAt: new Date().toISOString(),
    });
    throw new Error(data.error_description || 'TikTok OAuth session expired. Please reconnect TikTok.');
  }

  upsertSocialAccount({
    ...account,
    encryptedAccessToken: encryptSecret(data.access_token),
    encryptedRefreshToken: data.refresh_token ? encryptSecret(data.refresh_token) : account.encryptedRefreshToken,
    expiresAt: data.expires_in ? Date.now() + Number(data.expires_in) * 1000 : account.expiresAt,
    status: 'connected',
    lastError: undefined,
    updatedAt: new Date().toISOString(),
  });

  return data.access_token;
}

async function fetchTikTokCreatorInfo(accessToken: string) {
  const resp = await fetch('https://open.tiktokapis.com/v2/post/publish/creator_info/query/', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json; charset=UTF-8',
    },
    body: JSON.stringify({}),
  });
  const data: any = await resp.json().catch(() => ({}));
  if (!resp.ok || (data.error && data.error.code !== 'ok')) {
    return null;
  }
  const info = data.data || {};
  const privacyOptions: string[] = Array.isArray(info.privacy_level_options) ? info.privacy_level_options : ['SELF_ONLY'];
  return {
    privacyLevelOptions: privacyOptions,
    maxVideoDurationSec: info.max_video_post_duration_sec || 600,
    stitchDisabled: Boolean(info.stitch_disabled),
    duetDisabled: Boolean(info.duet_disabled),
    commentDisabled: Boolean(info.comment_disabled),
    isAuditedEstimate: privacyOptions.includes('PUBLIC_TO_EVERYONE'),
  };
}

// Validate Instagram Reels requirements before upload
export function validateInstagramReelsMedia(item: MediaVaultItem): { valid: boolean; warnings: string[]; errors: string[] } {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!item.mimeType.includes('mp4') && !item.mimeType.includes('quicktime')) {
    warnings.push(`Source container is ${item.mimeType}; Instagram Reels expects MP4 or MOV (H.264/HEVC).`);
  }
  if (item.durationSec < 3) {
    errors.push(`Video duration (${item.durationSec}s) is below Instagram Reels minimum of 3 seconds.`);
  }
  if (item.durationSec > 90) {
    errors.push(`Video duration (${item.durationSec}s) exceeds Instagram Reels API 90-second limit.`);
  }
  if (item.sizeBytes > 1024 * 1024 * 1024) {
    errors.push('Video file exceeds Instagram Reels 1GB maximum size.');
  }
  if (item.aspectRatio !== '9:16') {
    warnings.push(`Video aspect ratio is ${item.aspectRatio}; 9:16 vertical is recommended for Reels.`);
  }

  return { valid: errors.length === 0, warnings, errors };
}

async function publishToTikTokReal(params: {
  account: SocialAccountRecord;
  media: MediaVaultItem;
  config: NonNullable<PublishJobRecord['configs']['tiktok']>;
}): Promise<PlatformPublishResult> {
  const attemptedAt = new Date().toISOString();
  try {
    const accessToken = await ensureValidTikTokToken(params.account);
    const filePath = resolveSafeMediaPath(params.media.filename);
    const videoBuffer = await fs.promises.readFile(filePath);
    const totalSize = videoBuffer.length;

    const fullCaption = [params.config.caption.trim(), params.config.hashtags.trim()]
      .filter(Boolean)
      .join(' ')
      .slice(0, 2200);

    const isInboxDraft = params.config.publishMode === 'inbox_draft';
    const initEndpoint = isInboxDraft
      ? 'https://open.tiktokapis.com/v2/post/publish/inbox/video/init/'
      : 'https://open.tiktokapis.com/v2/post/publish/video/init/';

    // Single-chunk upload for files <= 64MB; multi-chunk otherwise
    const chunkSize = totalSize <= 64 * 1024 * 1024 ? totalSize : 10 * 1024 * 1024;
    const totalChunks = Math.ceil(totalSize / chunkSize);

    const initBody: any = {
      source_info: {
        source: 'FILE_UPLOAD',
        video_size: totalSize,
        chunk_size: chunkSize,
        total_chunk_count: totalChunks,
      },
    };

    if (!isInboxDraft) {
      initBody.post_info = {
        title: fullCaption,
        privacy_level: params.config.privacyLevel || 'SELF_ONLY',
        disable_duet: Boolean(params.config.disableDuet),
        disable_comment: Boolean(params.config.disableComment),
        disable_stitch: Boolean(params.config.disableStitch),
        is_aigc: params.config.isAigc !== undefined ? Boolean(params.config.isAigc) : true,
      };
    }

    const initResp = await fetch(initEndpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json; charset=UTF-8',
      },
      body: JSON.stringify(initBody),
    });

    const initData: any = await initResp.json().catch(() => ({}));
    if (!initResp.ok || (initData.error && initData.error.code !== 'ok')) {
      const code = initData?.error?.code || String(initResp.status);
      const msg = initData?.error?.message || 'TikTok publish initialization failed';
      const needsAudit = code === 'unaudited_client_can_only_post_to_private_accounts' || /unaudited/i.test(msg);
      return {
        platform: 'tiktok',
        status: 'failed',
        errorCode: code,
        requiresAuditNotice: needsAudit,
        error: needsAudit
          ? 'TikTok rejected public posting because this app has not completed TikTok Content Posting API Audit. Switch TikTok Privacy to Private (SELF_ONLY) or use Inbox Draft Upload.'
          : `TikTok API error [${code}]: ${msg}`,
        attemptedAt,
      };
    }

    const publishId = initData.data?.publish_id;
    const uploadUrl = initData.data?.upload_url;
    if (!publishId || !uploadUrl) {
      return {
        platform: 'tiktok',
        status: 'failed',
        error: 'TikTok did not return upload_url or publish_id.',
        attemptedAt,
      };
    }

    // Upload binary video chunks directly to TikTok upload URL
    for (let i = 0; i < totalChunks; i++) {
      const start = i * chunkSize;
      const end = Math.min(start + chunkSize, totalSize);
      const chunk = videoBuffer.subarray(start, end);
      const putResp = await fetch(uploadUrl, {
        method: 'PUT',
        headers: {
          'Content-Type': 'video/mp4',
          'Content-Length': String(chunk.length),
          'Content-Range': `bytes ${start}-${end - 1}/${totalSize}`,
        },
        body: chunk,
      });
      if (!putResp.ok && putResp.status !== 201 && putResp.status !== 206) {
        return {
          platform: 'tiktok',
          status: 'failed',
          publishId,
          error: `TikTok video chunk upload failed (${putResp.status}).`,
          attemptedAt,
        };
      }
    }

    // Poll TikTok publish status (up to ~30s)
    let finalStatus = 'PROCESSING_UPLOAD';
    let failReason = '';
    for (let attempt = 0; attempt < 10; attempt++) {
      await new Promise((r) => setTimeout(r, 3000));
      const statusResp = await fetch('https://open.tiktokapis.com/v2/post/publish/status/fetch/', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json; charset=UTF-8',
        },
        body: JSON.stringify({ publish_id: publishId }),
      });
      const statusData: any = await statusResp.json().catch(() => ({}));
      finalStatus = statusData?.data?.status || finalStatus;
      if (finalStatus === 'PUBLISH_COMPLETE' || finalStatus === 'SEND_TO_USER_INBOX') {
        return {
          platform: 'tiktok',
          status: 'published',
          publishId,
          externalPostId: statusData?.data?.publicaly_available_post_id?.[0] || publishId,
          attemptedAt,
          completedAt: new Date().toISOString(),
        };
      }
      if (finalStatus === 'FAILED') {
        failReason = statusData?.data?.fail_reason || 'TikTok processing failed';
        break;
      }
    }

    return {
      platform: 'tiktok',
      status: 'failed',
      publishId,
      error: failReason || `TikTok publish did not finish in polling window (status: ${finalStatus}).`,
      attemptedAt,
    };
  } catch (err: any) {
    return {
      platform: 'tiktok',
      status: 'failed',
      error: err?.message || 'Unexpected TikTok publishing error',
      attemptedAt,
    };
  }
}

async function publishToInstagramReal(params: {
  account: SocialAccountRecord;
  media: MediaVaultItem;
  config: NonNullable<PublishJobRecord['configs']['instagram']>;
  req?: express.Request;
}): Promise<PlatformPublishResult> {
  const attemptedAt = new Date().toISOString();
  try {
    const check = validateInstagramReelsMedia(params.media);
    if (!check.valid) {
      return {
        platform: 'instagram',
        status: 'failed',
        error: check.errors.join(' '),
        attemptedAt,
      };
    }

    const accessToken = decryptSecret(params.account.encryptedAccessToken);
    if (!accessToken || !params.account.igUserId) {
      return {
        platform: 'instagram',
        status: 'failed',
        error: 'No connected Instagram Professional Business/Creator account found.',
        attemptedAt,
      };
    }

    const signedVideoUrl = buildSignedMediaUrl(params.media.id, params.req, 3600);
    const fullCaption = [params.config.caption.trim(), params.config.hashtags.trim()]
      .filter(Boolean)
      .join('\n\n')
      .slice(0, 2200);

    // Step 1: Create IG Reels media container
    const createParams = new URLSearchParams({
      media_type: 'REELS',
      video_url: signedVideoUrl,
      caption: fullCaption,
      share_to_feed: params.config.shareToFeed ? 'true' : 'false',
      access_token: accessToken,
    });

    const createResp = await fetch(`${META_GRAPH_BASE}/${params.account.igUserId}/media?${createParams.toString()}`, {
      method: 'POST',
    });
    const createData: any = await createResp.json().catch(() => ({}));
    if (!createResp.ok || !createData.id) {
      return {
        platform: 'instagram',
        status: 'failed',
        error: createData?.error?.message || 'Instagram Reels media container creation failed.',
        errorCode: String(createData?.error?.code || createResp.status),
        attemptedAt,
      };
    }

    const creationId = createData.id;

    // Step 2: Poll container status until FINISHED
    let containerReady = false;
    for (let i = 0; i < 20; i++) {
      await new Promise((r) => setTimeout(r, 3000));
      const statusResp = await fetch(
        `${META_GRAPH_BASE}/${creationId}?fields=status_code,status&access_token=${encodeURIComponent(accessToken)}`
      );
      const statusData: any = await statusResp.json().catch(() => ({}));
      if (statusData.status_code === 'FINISHED') {
        containerReady = true;
        break;
      }
      if (statusData.status_code === 'ERROR' || statusData.status_code === 'EXPIRED') {
        return {
          platform: 'instagram',
          status: 'failed',
          error: `Instagram media processing failed (${statusData.status_code}): ${statusData.status || ''}`,
          attemptedAt,
        };
      }
    }

    if (!containerReady) {
      return {
        platform: 'instagram',
        status: 'failed',
        error: 'Instagram Reels processing timed out while fetching video URL.',
        attemptedAt,
      };
    }

    // Step 3: Publish container
    const pubParams = new URLSearchParams({
      creation_id: creationId,
      access_token: accessToken,
    });
    const pubResp = await fetch(`${META_GRAPH_BASE}/${params.account.igUserId}/media_publish?${pubParams.toString()}`, {
      method: 'POST',
    });
    const pubData: any = await pubResp.json().catch(() => ({}));
    if (!pubResp.ok || !pubData.id) {
      return {
        platform: 'instagram',
        status: 'failed',
        error: pubData?.error?.message || 'Instagram media_publish failed.',
        attemptedAt,
      };
    }

    // Step 4: Fetch permalink
    const mediaMetaResp = await fetch(
      `${META_GRAPH_BASE}/${pubData.id}?fields=id,permalink&access_token=${encodeURIComponent(accessToken)}`
    );
    const mediaMeta: any = await mediaMetaResp.json().catch(() => ({}));

    return {
      platform: 'instagram',
      status: 'published',
      externalPostId: pubData.id,
      permalink: mediaMeta.permalink,
      attemptedAt,
      completedAt: new Date().toISOString(),
    };
  } catch (err: any) {
    return {
      platform: 'instagram',
      status: 'failed',
      error: err?.message || 'Unexpected Instagram publishing error',
      attemptedAt,
    };
  }
}

async function publishToFacebookPageReal(params: {
  account: SocialAccountRecord;
  media: MediaVaultItem;
  config: NonNullable<PublishJobRecord['configs']['facebook']>;
  scheduledUnixTime?: number;
}): Promise<PlatformPublishResult> {
  const attemptedAt = new Date().toISOString();
  try {
    const pages = params.account.pages || [];
    const targetPage =
      pages.find((p) => p.pageId === params.config.pageId) ||
      pages.find((p) => p.pageId === params.account.selectedPageId) ||
      pages[0];

    if (!targetPage) {
      return {
        platform: 'facebook',
        status: 'failed',
        error: 'No administered Facebook Page selected. Only Facebook Pages (not personal profiles) are supported.',
        attemptedAt,
      };
    }

    const pageToken = decryptSecret(targetPage.encryptedPageToken);
    if (!pageToken) {
      return {
        platform: 'facebook',
        status: 'failed',
        error: 'Stored Facebook Page token could not be decrypted. Please reconnect Facebook.',
        attemptedAt,
      };
    }

    const filePath = resolveSafeMediaPath(params.media.filename);
    const videoBuffer = await fs.promises.readFile(filePath);
    const fullDescription = [params.config.caption.trim(), params.config.hashtags.trim()]
      .filter(Boolean)
      .join('\n\n')
      .slice(0, 2200);

    // Phase 1: Start Facebook Reels upload session
    const startParams = new URLSearchParams({
      upload_phase: 'start',
      access_token: pageToken,
    });
    const startResp = await fetch(`${META_GRAPH_BASE}/${targetPage.pageId}/video_reels?${startParams.toString()}`, {
      method: 'POST',
    });
    const startData: any = await startResp.json().catch(() => ({}));
    if (!startResp.ok || !startData.video_id) {
      return {
        platform: 'facebook',
        status: 'failed',
        error: startData?.error?.message || 'Failed to initiate Facebook Page Reels upload.',
        errorCode: String(startData?.error?.code || startResp.status),
        attemptedAt,
      };
    }

    const videoId = startData.video_id;

    // Phase 2: Binary upload to rupload.facebook.com
    const uploadResp = await fetch(`https://rupload.facebook.com/video-upload/${META_GRAPH_VERSION}/${videoId}`, {
      method: 'POST',
      headers: {
        Authorization: `OAuth ${pageToken}`,
        offset: '0',
        file_size: String(videoBuffer.length),
      },
      body: videoBuffer,
    });
    const uploadData: any = await uploadResp.json().catch(() => ({}));
    if (!uploadResp.ok || !uploadData.success) {
      return {
        platform: 'facebook',
        status: 'failed',
        externalPostId: videoId,
        error: uploadData?.error?.message || 'Facebook Reel video binary upload failed.',
        attemptedAt,
      };
    }

    // Phase 3: Finish (Publish immediately or native Facebook Schedule)
    const isScheduled = Boolean(params.scheduledUnixTime);
    const finishParams = new URLSearchParams({
      upload_phase: 'finish',
      video_id: videoId,
      video_state: isScheduled ? 'SCHEDULED' : 'PUBLISHED',
      description: fullDescription,
      access_token: pageToken,
    });
    if (isScheduled && params.scheduledUnixTime) {
      finishParams.set('scheduled_publish_time', String(params.scheduledUnixTime));
    }

    const finishResp = await fetch(`${META_GRAPH_BASE}/${targetPage.pageId}/video_reels?${finishParams.toString()}`, {
      method: 'POST',
    });
    const finishData: any = await finishResp.json().catch(() => ({}));
    if (!finishResp.ok || !finishData.success) {
      return {
        platform: 'facebook',
        status: 'failed',
        externalPostId: videoId,
        error: finishData?.error?.message || 'Facebook Reels publish finish step failed.',
        attemptedAt,
      };
    }

    return {
      platform: 'facebook',
      status: isScheduled ? 'scheduled' : 'published',
      scheduleMode: isScheduled ? 'platform_native' : undefined,
      scheduledFor: params.scheduledUnixTime ? new Date(params.scheduledUnixTime * 1000).toISOString() : undefined,
      externalPostId: videoId,
      permalink: `https://www.facebook.com/reel/${videoId}`,
      attemptedAt,
      completedAt: new Date().toISOString(),
    };
  } catch (err: any) {
    return {
      platform: 'facebook',
      status: 'failed',
      error: err?.message || 'Unexpected Facebook Graph API error',
      attemptedAt,
    };
  }
}

export async function executePublishJob(
  job: PublishJobRecord,
  req?: express.Request
): Promise<PublishJobRecord> {
  const media = getMediaItemById(job.mediaId);
  if (!media || media.ownerId !== job.ownerId) {
    return upsertPublishJob({
      ...job,
      overallStatus: 'failed',
      updatedAt: new Date().toISOString(),
    });
  }

  let workingJob = upsertPublishJob({
    ...job,
    overallStatus: 'publishing',
    updatedAt: new Date().toISOString(),
  });

  const results: PublishJobRecord['results'] = { ...workingJob.results };

  if (workingJob.configs.tiktok?.enabled) {
    const acc = getSocialAccountByPlatform(workingJob.ownerId, 'tiktok');
    if (!acc) {
      results.tiktok = {
        platform: 'tiktok',
        status: 'failed',
        error: 'TikTok account is not connected.',
        attemptedAt: new Date().toISOString(),
      };
    } else {
      results.tiktok = await publishToTikTokReal({
        account: acc,
        media,
        config: workingJob.configs.tiktok,
      });
    }
  }

  if (workingJob.configs.instagram?.enabled) {
    const acc = getSocialAccountByPlatform(workingJob.ownerId, 'instagram');
    if (!acc) {
      results.instagram = {
        platform: 'instagram',
        status: 'failed',
        error: 'Instagram account is not connected.',
        attemptedAt: new Date().toISOString(),
      };
    } else {
      results.instagram = await publishToInstagramReal({
        account: acc,
        media,
        config: workingJob.configs.instagram,
        req,
      });
    }
  }

  if (workingJob.configs.facebook?.enabled) {
    const acc = getSocialAccountByPlatform(workingJob.ownerId, 'facebook');
    if (!acc) {
      results.facebook = {
        platform: 'facebook',
        status: 'failed',
        error: 'Facebook Page is not connected.',
        attemptedAt: new Date().toISOString(),
      };
    } else {
      results.facebook = await publishToFacebookPageReal({
        account: acc,
        media,
        config: workingJob.configs.facebook,
      });
    }
  }

  const statuses = Object.values(results).map((r) => r?.status).filter(Boolean);
  const allPublished = statuses.length > 0 && statuses.every((s) => s === 'published');
  const anyPublished = statuses.some((s) => s === 'published' || s === 'scheduled');
  const overallStatus: PublishJobRecord['overallStatus'] = allPublished
    ? 'published'
    : anyPublished
    ? 'partial'
    : 'failed';

  workingJob = upsertPublishJob({
    ...workingJob,
    overallStatus,
    results,
    updatedAt: new Date().toISOString(),
  });

  return workingJob;
}

export function registerSocialPublishingRoutes(
  app: express.Application,
  getOwnerId: (req: express.Request) => string
) {
  // Dashboard & setup status
  app.get('/api/publishing/dashboard', (req, res) => {
    const ownerId = getOwnerId(req);
    const accounts = getOwnerSocialAccounts(ownerId).map(sanitizeAccountForClient);
    const media = getOwnerMediaItems(ownerId).map((m) => ({
      ...m,
      localUrl: `/api/media/file/${encodeURIComponent(m.id)}`,
      instagramValidation: validateInstagramReelsMedia(m),
    }));
    const jobs = getOwnerPublishJobs(ownerId);

    res.json({
      success: true,
      setup: getPlatformSetupDiagnostics(req),
      accounts,
      media,
      jobs,
    });
  });

  // 1. TikTok OAuth URL & Callback
  app.get('/api/social/oauth/tiktok/url', (req, res) => {
    const clientKey = process.env.TIKTOK_CLIENT_KEY?.trim();
    if (!clientKey || !process.env.TIKTOK_CLIENT_SECRET?.trim()) {
      return res.status(400).json({
        success: false,
        code: 'OAUTH_NOT_CONFIGURED',
        error: 'TIKTOK_CLIENT_KEY and TIKTOK_CLIENT_SECRET must be set in backend environment.',
        setup: getPlatformSetupDiagnostics(req).tiktok,
      });
    }

    const ownerId = getOwnerId(req);
    const redirectUri = `${getPublicAppBaseUrl(req)}/api/social/oauth/tiktok/callback`;
    const codeVerifier = crypto.randomBytes(32).toString('base64url');
    const codeChallenge = crypto.createHash('sha256').update(codeVerifier).digest('base64url');
    const state = createOAuthState({ ownerId, platform: 'tiktok', redirectUri, codeVerifier });

    const params = new URLSearchParams({
      client_key: clientKey,
      scope: 'user.info.basic,video.publish,video.upload',
      response_type: 'code',
      redirect_uri: redirectUri,
      state,
      code_challenge: codeChallenge,
      code_challenge_method: 'S256',
    });

    res.json({ url: `https://www.tiktok.com/v2/auth/authorize/?${params.toString()}` });
  });

  app.get(['/api/social/oauth/tiktok/callback', '/api/social/oauth/tiktok/callback/'], async (req, res) => {
    try {
      const { code, state, error, error_description } = req.query;
      if (error) {
        return res.send(renderOAuthPopupResult({ success: false, platform: 'tiktok', error: String(error_description || error) }));
      }
      if (!code || !state) {
        return res.send(renderOAuthPopupResult({ success: false, platform: 'tiktok', error: 'Missing OAuth code or state.' }));
      }
      const pending = consumeOAuthState(String(state), 'tiktok');
      if (!pending) {
        return res.send(renderOAuthPopupResult({ success: false, platform: 'tiktok', error: 'Invalid or expired OAuth state.' }));
      }

      const clientKey = process.env.TIKTOK_CLIENT_KEY!.trim();
      const clientSecret = process.env.TIKTOK_CLIENT_SECRET!.trim();

      const tokenParams = new URLSearchParams({
        client_key: clientKey,
        client_secret: clientSecret,
        code: String(code),
        grant_type: 'authorization_code',
        redirect_uri: pending.redirectUri,
      });
      if (pending.codeVerifier) tokenParams.set('code_verifier', pending.codeVerifier);

      const tokenResp = await fetch('https://open.tiktokapis.com/v2/oauth/token/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: tokenParams,
      });
      const tokenData: any = await tokenResp.json().catch(() => ({}));
      if (!tokenResp.ok || !tokenData.access_token) {
        return res.send(
          renderOAuthPopupResult({
            success: false,
            platform: 'tiktok',
            error: tokenData.error_description || 'Failed to exchange TikTok authorization code.',
          })
        );
      }

      // Fetch user info & creator posting capabilities
      const userResp = await fetch(
        'https://open.tiktokapis.com/v2/user/info/?fields=open_id,union_id,avatar_url,display_name',
        { headers: { Authorization: `Bearer ${tokenData.access_token}` } }
      );
      const userData: any = await userResp.json().catch(() => ({}));
      const user = userData?.data?.user || {};
      const creatorInfo = await fetchTikTokCreatorInfo(tokenData.access_token);

      upsertSocialAccount({
        id: `acc_tiktok_${pending.ownerId}`,
        ownerId: pending.ownerId,
        platform: 'tiktok',
        accountId: user.open_id || tokenData.open_id || 'tiktok_creator',
        displayName: user.display_name || 'TikTok Creator',
        username: user.display_name || undefined,
        avatarUrl: user.avatar_url || undefined,
        encryptedAccessToken: encryptSecret(tokenData.access_token),
        encryptedRefreshToken: tokenData.refresh_token ? encryptSecret(tokenData.refresh_token) : undefined,
        expiresAt: tokenData.expires_in ? Date.now() + Number(tokenData.expires_in) * 1000 : undefined,
        scopes: String(tokenData.scope || 'user.info.basic,video.publish,video.upload').split(','),
        status: 'connected',
        creatorInfo: creatorInfo || { privacyLevelOptions: ['SELF_ONLY'], isAuditedEstimate: false },
        connectedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });

      return res.send(renderOAuthPopupResult({ success: true, platform: 'tiktok' }));
    } catch (err: any) {
      return res.send(renderOAuthPopupResult({ success: false, platform: 'tiktok', error: err.message }));
    }
  });

  // 2. Meta OAuth URL & Callbacks (Instagram & Facebook)
  const buildMetaAuthHandler = (platform: 'instagram' | 'facebook') => (req: express.Request, res: express.Response) => {
    const appId = process.env.META_APP_ID?.trim();
    if (!appId || !process.env.META_APP_SECRET?.trim()) {
      return res.status(400).json({
        success: false,
        code: 'OAUTH_NOT_CONFIGURED',
        error: 'META_APP_ID and META_APP_SECRET must be set in backend environment.',
        setup: getPlatformSetupDiagnostics(req)[platform],
      });
    }

    const ownerId = getOwnerId(req);
    const redirectUri = `${getPublicAppBaseUrl(req)}/api/social/oauth/${platform}/callback`;
    const state = createOAuthState({ ownerId, platform, redirectUri });

    const scope =
      platform === 'instagram'
        ? 'instagram_basic,instagram_content_publish,pages_show_list,pages_read_engagement'
        : 'pages_show_list,pages_read_engagement,pages_manage_posts,publish_video';

    const params = new URLSearchParams({
      client_id: appId,
      redirect_uri: redirectUri,
      state,
      scope,
      response_type: 'code',
    });

    res.json({ url: `https://www.facebook.com/${META_GRAPH_VERSION}/dialog/oauth?${params.toString()}` });
  };

  app.get('/api/social/oauth/instagram/url', buildMetaAuthHandler('instagram'));
  app.get('/api/social/oauth/facebook/url', buildMetaAuthHandler('facebook'));

  const buildMetaCallbackHandler = (platform: 'instagram' | 'facebook') => async (req: express.Request, res: express.Response) => {
    try {
      const { code, state, error, error_description } = req.query;
      if (error) {
        return res.send(renderOAuthPopupResult({ success: false, platform, error: String(error_description || error) }));
      }
      if (!code || !state) {
        return res.send(renderOAuthPopupResult({ success: false, platform, error: 'Missing OAuth code or state.' }));
      }
      const pending = consumeOAuthState(String(state), platform);
      if (!pending) {
        return res.send(renderOAuthPopupResult({ success: false, platform, error: 'Invalid or expired OAuth state.' }));
      }

      const appId = process.env.META_APP_ID!.trim();
      const appSecret = process.env.META_APP_SECRET!.trim();

      // Exchange code for short-lived token
      const tokenParams = new URLSearchParams({
        client_id: appId,
        client_secret: appSecret,
        redirect_uri: pending.redirectUri,
        code: String(code),
      });
      const shortResp = await fetch(`${META_GRAPH_BASE}/oauth/access_token?${tokenParams.toString()}`);
      const shortData: any = await shortResp.json().catch(() => ({}));
      if (!shortResp.ok || !shortData.access_token) {
        return res.send(
          renderOAuthPopupResult({
            success: false,
            platform,
            error: shortData?.error?.message || 'Meta authorization code exchange failed.',
          })
        );
      }

      // Exchange for 60-day long-lived user access token
      const longParams = new URLSearchParams({
        grant_type: 'fb_exchange_token',
        client_id: appId,
        client_secret: appSecret,
        fb_exchange_token: shortData.access_token,
      });
      const longResp = await fetch(`${META_GRAPH_BASE}/oauth/access_token?${longParams.toString()}`);
      const longData: any = await longResp.json().catch(() => ({}));
      const userAccessToken = longData.access_token || shortData.access_token;
      const expiresAt = longData.expires_in ? Date.now() + Number(longData.expires_in) * 1000 : undefined;

      // Query administered Facebook Pages (+ linked Instagram Professional accounts)
      const pagesResp = await fetch(
        `${META_GRAPH_BASE}/me/accounts?fields=id,name,access_token,picture{url},instagram_business_account{id,username,name,profile_picture_url}&access_token=${encodeURIComponent(userAccessToken)}`
      );
      const pagesData: any = await pagesResp.json().catch(() => ({}));
      const rawPages: any[] = Array.isArray(pagesData.data) ? pagesData.data : [];

      if (platform === 'instagram') {
        const pageWithIg = rawPages.find((p) => p.instagram_business_account?.id);
        if (!pageWithIg) {
          return res.send(
            renderOAuthPopupResult({
              success: false,
              platform: 'instagram',
              error:
                'No eligible Instagram Professional (Business or Creator) account linked to your Facebook Pages was found.',
            })
          );
        }

        const ig = pageWithIg.instagram_business_account;
        upsertSocialAccount({
          id: `acc_ig_${pending.ownerId}`,
          ownerId: pending.ownerId,
          platform: 'instagram',
          accountId: ig.id,
          igUserId: ig.id,
          displayName: ig.name || ig.username || 'Instagram Creator',
          username: ig.username,
          avatarUrl: ig.profile_picture_url,
          encryptedAccessToken: encryptSecret(userAccessToken),
          expiresAt,
          scopes: ['instagram_basic', 'instagram_content_publish', 'pages_show_list'],
          status: 'connected',
          connectedAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        });
      } else {
        if (rawPages.length === 0) {
          return res.send(
            renderOAuthPopupResult({
              success: false,
              platform: 'facebook',
              error: 'No administered Facebook Pages found. Facebook Reels API only supports Pages you manage.',
            })
          );
        }

        const pages: FacebookPageInfo[] = rawPages.map((p) => ({
          pageId: p.id,
          pageName: p.name,
          pictureUrl: p.picture?.data?.url,
          encryptedPageToken: encryptSecret(p.access_token),
        }));

        upsertSocialAccount({
          id: `acc_fb_${pending.ownerId}`,
          ownerId: pending.ownerId,
          platform: 'facebook',
          accountId: pages[0].pageId,
          displayName: pages[0].pageName,
          avatarUrl: pages[0].pictureUrl,
          encryptedAccessToken: encryptSecret(userAccessToken),
          expiresAt,
          scopes: ['pages_show_list', 'pages_read_engagement', 'pages_manage_posts', 'publish_video'],
          status: 'connected',
          pages,
          selectedPageId: pages[0].pageId,
          connectedAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        });
      }

      return res.send(renderOAuthPopupResult({ success: true, platform }));
    } catch (err: any) {
      return res.send(renderOAuthPopupResult({ success: false, platform, error: err.message }));
    }
  };

  app.get(['/api/social/oauth/instagram/callback', '/api/social/oauth/instagram/callback/'], buildMetaCallbackHandler('instagram'));
  app.get(['/api/social/oauth/facebook/callback', '/api/social/oauth/facebook/callback/'], buildMetaCallbackHandler('facebook'));

  // Select Facebook Page
  app.post('/api/social/facebook/select-page', (req, res) => {
    const ownerId = getOwnerId(req);
    const { pageId } = req.body || {};
    const acc = getSocialAccountByPlatform(ownerId, 'facebook');
    if (!acc) return res.status(404).json({ success: false, error: 'Facebook account not connected.' });
    const page = acc.pages?.find((p) => p.pageId === pageId);
    if (!page) return res.status(404).json({ success: false, error: 'Selected Facebook Page not found.' });

    const updated = upsertSocialAccount({
      ...acc,
      selectedPageId: page.pageId,
      accountId: page.pageId,
      displayName: page.pageName,
      avatarUrl: page.pictureUrl,
      updatedAt: new Date().toISOString(),
    });
    res.json({ success: true, account: sanitizeAccountForClient(updated) });
  });

  // Disconnect & Revoke Social Account
  app.delete('/api/social/accounts/:platform', async (req, res) => {
    const ownerId = getOwnerId(req);
    const platform = req.params.platform as SocialPlatform;
    if (!['tiktok', 'instagram', 'facebook'].includes(platform)) {
      return res.status(400).json({ success: false, error: 'Unsupported platform' });
    }

    const removed = removeSocialAccount(ownerId, platform);
    if (!removed) {
      return res.status(404).json({ success: false, error: 'Account not found' });
    }

    // Attempt upstream token revocation cleanly
    const token = decryptSecret(removed.encryptedAccessToken);
    if (token && platform === 'tiktok') {
      const clientKey = process.env.TIKTOK_CLIENT_KEY?.trim();
      const clientSecret = process.env.TIKTOK_CLIENT_SECRET?.trim();
      if (clientKey && clientSecret) {
        await fetch('https://open.tiktokapis.com/v2/oauth/revoke/', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({ client_key: clientKey, client_secret: clientSecret, token }),
        }).catch(() => {});
      }
    } else if (token && (platform === 'instagram' || platform === 'facebook')) {
      await fetch(`${META_GRAPH_BASE}/me/permissions?access_token=${encodeURIComponent(token)}`, {
        method: 'DELETE',
      }).catch(() => {});
    }

    res.json({ success: true, disconnected: platform });
  });

  // Save or update Draft Job
  app.post('/api/publishing/draft', (req, res) => {
    const ownerId = getOwnerId(req);
    const { jobId, mediaId, configs } = req.body || {};
    const media = getMediaItemById(String(mediaId || ''));
    if (!media || media.ownerId !== ownerId) {
      return res.status(404).json({ success: false, error: 'Video not found in your Media Vault.' });
    }

    const existing = jobId ? getPublishJobById(String(jobId)) : undefined;
    if (existing && existing.ownerId !== ownerId) {
      return res.status(403).json({ success: false, error: 'Forbidden' });
    }

    const now = new Date().toISOString();
    const record: PublishJobRecord = upsertPublishJob({
      id: existing?.id || `pub_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`,
      ownerId,
      mediaId: media.id,
      overallStatus: existing?.overallStatus || 'ready',
      configs: configs || existing?.configs || {},
      results: existing?.results || {},
      scheduledFor: existing?.scheduledFor || null,
      createdAt: existing?.createdAt || now,
      updatedAt: now,
    });

    res.json({ success: true, job: record });
  });

  // Execute Immediate Publishing (requires explicit approved: true confirmation)
  app.post('/api/publishing/execute', async (req, res) => {
    try {
      const ownerId = getOwnerId(req);
      const { mediaId, configs, approved, jobId } = req.body || {};

      if (approved !== true) {
        return res.status(400).json({
          success: false,
          error: 'Explicit user confirmation (approved: true) is required before publishing to social media.',
        });
      }

      const media = getMediaItemById(String(mediaId || ''));
      if (!media || media.ownerId !== ownerId) {
        return res.status(404).json({ success: false, error: 'Video not found in your Media Vault.' });
      }

      const existing = jobId ? getPublishJobById(String(jobId)) : undefined;
      if (existing && existing.ownerId !== ownerId) {
        return res.status(403).json({ success: false, error: 'Forbidden' });
      }
      if (existing && existing.overallStatus === 'publishing') {
        return res.status(409).json({ success: false, error: 'Publishing already in progress for this job.' });
      }

      const now = new Date().toISOString();
      const job: PublishJobRecord = {
        id: existing?.id || `pub_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`,
        ownerId,
        mediaId: media.id,
        overallStatus: 'ready',
        configs: configs || existing?.configs || {},
        results: existing?.results || {},
        createdAt: existing?.createdAt || now,
        updatedAt: now,
      };

      const completed = await executePublishJob(job, req);
      res.json({ success: true, job: completed });
    } catch (error: any) {
      res.status(500).json({ success: false, error: error.message || 'Publishing execution failed' });
    }
  });

  // Schedule Publishing (Native Graph API for Facebook; App Queue for TikTok/Instagram)
  app.post('/api/publishing/schedule', async (req, res) => {
    try {
      const ownerId = getOwnerId(req);
      const { mediaId, configs, scheduledFor, approved } = req.body || {};

      if (approved !== true) {
        return res.status(400).json({
          success: false,
          error: 'Explicit user approval is required to schedule publishing.',
        });
      }

      const media = getMediaItemById(String(mediaId || ''));
      if (!media || media.ownerId !== ownerId) {
        return res.status(404).json({ success: false, error: 'Video not found in your Media Vault.' });
      }

      const targetDate = new Date(String(scheduledFor || ''));
      if (isNaN(targetDate.getTime()) || targetDate.getTime() <= Date.now() + 60_000) {
        return res.status(400).json({
          success: false,
          error: 'Scheduled publishing time must be at least 1 minute in the future.',
        });
      }

      const unixSec = Math.floor(targetDate.getTime() / 1000);
      const results: PublishJobRecord['results'] = {};
      const updatedConfigs = { ...(configs || {}) };

      // Facebook supports native platform-side scheduling (10 mins to 75 days)
      if (configs?.facebook?.enabled) {
        const acc = getSocialAccountByPlatform(ownerId, 'facebook');
        if (!acc) {
          results.facebook = { platform: 'facebook', status: 'failed', error: 'Facebook Page not connected.' };
        } else if (unixSec < Math.floor(Date.now() / 1000) + 600) {
          results.facebook = {
            platform: 'facebook',
            status: 'failed',
            error: 'Facebook native scheduling requires the scheduled time to be at least 10 minutes in the future.',
          };
        } else {
          results.facebook = await publishToFacebookPageReal({
            account: acc,
            media,
            config: configs.facebook,
            scheduledUnixTime: unixSec,
          });
        }
      }

      // TikTok & Instagram official APIs do not support native future scheduling parameters;
      // queue them explicitly as app_queue jobs (never claiming platform-native scheduling).
      if (configs?.tiktok?.enabled) {
        results.tiktok = {
          platform: 'tiktok',
          status: 'scheduled',
          scheduleMode: 'app_queue',
          scheduledFor: targetDate.toISOString(),
        };
      }
      if (configs?.instagram?.enabled) {
        results.instagram = {
          platform: 'instagram',
          status: 'scheduled',
          scheduleMode: 'app_queue',
          scheduledFor: targetDate.toISOString(),
        };
      }

      const now = new Date().toISOString();
      const job = upsertPublishJob({
        id: `pub_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`,
        ownerId,
        mediaId: media.id,
        overallStatus: 'scheduled',
        scheduledFor: targetDate.toISOString(),
        configs: updatedConfigs,
        results,
        createdAt: now,
        updatedAt: now,
      });

      res.json({ success: true, job });
    } catch (error: any) {
      res.status(500).json({ success: false, error: error.message || 'Scheduling failed' });
    }
  });

  // Cancel Scheduled Publishing Job
  app.delete('/api/publishing/schedule/:jobId', async (req, res) => {
    const ownerId = getOwnerId(req);
    const job = getPublishJobById(req.params.jobId);
    if (!job || job.ownerId !== ownerId) {
      return res.status(404).json({ success: false, error: 'Scheduled job not found' });
    }
    if (job.overallStatus !== 'scheduled') {
      return res.status(400).json({ success: false, error: 'Only scheduled jobs can be canceled' });
    }

    // If Facebook confirmed a native scheduled video ID, cancel it on Meta Graph API
    const fbResult = job.results.facebook;
    if (fbResult?.scheduleMode === 'platform_native' && fbResult.externalPostId) {
      const fbAcc = getSocialAccountByPlatform(ownerId, 'facebook');
      const targetPage = fbAcc?.pages?.find((p) => p.pageId === job.configs.facebook?.pageId) || fbAcc?.pages?.[0];
      const pageToken = targetPage ? decryptSecret(targetPage.encryptedPageToken) : null;
      if (pageToken) {
        await fetch(
          `${META_GRAPH_BASE}/${fbResult.externalPostId}?access_token=${encodeURIComponent(pageToken)}`,
          { method: 'DELETE' }
        ).catch(() => {});
      }
    }

    const canceled = upsertPublishJob({
      ...job,
      overallStatus: 'canceled',
      updatedAt: new Date().toISOString(),
    });
    res.json({ success: true, job: canceled });
  });
}

// App-managed scheduler tick for app_queue jobs (TikTok & Instagram)
export function startAppQueueScheduler() {
  setInterval(async () => {
    const scheduledJobs = getAllScheduledPublishJobs();
    const now = Date.now();
    for (const job of scheduledJobs) {
      if (!job.scheduledFor) continue;
      if (new Date(job.scheduledFor).getTime() <= now) {
        // Only execute platforms that are queued via app_queue (Facebook native already lives on Meta servers)
        const queueJob: PublishJobRecord = {
          ...job,
          configs: {
            ...job.configs,
            facebook:
              job.results.facebook?.scheduleMode === 'platform_native'
                ? { ...(job.configs.facebook as any), enabled: false }
                : job.configs.facebook,
          },
        };
        await executePublishJob(queueJob).catch(() => {});
      }
    }
  }, 30_000);
}
