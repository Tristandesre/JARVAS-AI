import crypto from 'crypto';
import fs from 'fs';
import net from 'net';
import path from 'path';
import express from 'express';
import {
  MEDIA_DIR,
  MediaVaultItem,
  addMediaItem,
  deleteMediaItem,
  getMediaItemById,
  getOwnerMediaItems,
  signMediaAccessToken,
  verifyMediaAccessToken,
} from './vault';

export function resolveSafeMediaPath(filename: string): string {
  const safeBase = path.basename(filename);
  const resolved = path.resolve(MEDIA_DIR, safeBase);
  if (!resolved.startsWith(MEDIA_DIR + path.sep)) {
    throw new Error('Invalid media file path');
  }
  return resolved;
}

function isBlockedHostnameOrIp(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (
    lower === 'localhost' ||
    lower === '127.0.0.1' ||
    lower === '::1' ||
    lower === '0.0.0.0' ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal')
  ) {
    return true;
  }
  if (net.isIPv4(lower)) {
    const parts = lower.split('.').map(Number);
    if (parts[0] === 10) return true;
    if (parts[0] === 127) return true;
    if (parts[0] === 169 && parts[1] === 254) return true;
    if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
    if (parts[0] === 192 && parts[1] === 168) return true;
    if (parts[0] === 0) return true;
  }
  if (net.isIPv6(lower)) {
    if (lower === '::1' || lower.startsWith('fe80:') || lower.startsWith('fc') || lower.startsWith('fd')) {
      return true;
    }
  }
  return false;
}

export function validatePublicHttpsUrl(rawUrl: string): URL {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== 'https:') {
    throw new Error('Only HTTPS remote media URLs are allowed');
  }
  if (isBlockedHostnameOrIp(parsed.hostname)) {
    throw new Error('Private or internal network addresses are blocked');
  }
  return parsed;
}

export function getPublicAppBaseUrl(req?: express.Request): string {
  const envUrl = process.env.APP_URL?.trim();
  if (envUrl && envUrl !== 'MY_APP_URL') {
    return envUrl.replace(/\/+$/, '');
  }
  if (req) {
    const host = req.get('x-forwarded-host') || req.get('host');
    const proto = req.get('x-forwarded-proto') || req.protocol || 'https';
    if (host) return `${proto}://${host}`.replace(/\/+$/, '');
  }
  return 'http://localhost:3000';
}

export function buildSignedMediaUrl(mediaId: string, req?: express.Request, ttlSeconds = 3600): string {
  const baseUrl = getPublicAppBaseUrl(req);
  const token = signMediaAccessToken(mediaId, ttlSeconds);
  return `${baseUrl}/api/media/file/${encodeURIComponent(mediaId)}?token=${encodeURIComponent(token)}`;
}

export async function saveVideoBufferToVault(params: {
  ownerId: string;
  buffer: Buffer;
  mimeType?: string;
  durationSec: number;
  aspectRatio: string;
  width?: number;
  height?: number;
  sourceEngine: MediaVaultItem['sourceEngine'];
  title: string;
}): Promise<MediaVaultItem> {
  const id = `vid_${Date.now()}_${crypto.randomBytes(6).toString('hex')}`;
  const isWebm = params.mimeType?.includes('webm');
  const ext = isWebm ? 'webm' : 'mp4';
  const filename = `${id}.${ext}`;
  const filePath = resolveSafeMediaPath(filename);

  await fs.promises.writeFile(filePath, params.buffer, { mode: 0o600 });

  const item: MediaVaultItem = {
    id,
    ownerId: params.ownerId,
    filename,
    mimeType: params.mimeType || (isWebm ? 'video/webm' : 'video/mp4'),
    sizeBytes: params.buffer.length,
    durationSec: params.durationSec,
    aspectRatio: params.aspectRatio || '9:16',
    width: params.width,
    height: params.height,
    sourceEngine: params.sourceEngine,
    title: params.title,
    createdAt: new Date().toISOString(),
  };

  return addMediaItem(item);
}

export async function saveRemoteVideoToVault(params: {
  ownerId: string;
  remoteUrl: string;
  durationSec: number;
  aspectRatio: string;
  sourceEngine: MediaVaultItem['sourceEngine'];
  title: string;
}): Promise<MediaVaultItem> {
  const safeUrl = validatePublicHttpsUrl(params.remoteUrl);
  const response = await fetch(safeUrl.toString());
  if (!response.ok) {
    throw new Error(`Failed to persist generated video (${response.status} ${response.statusText})`);
  }
  const contentType = response.headers.get('content-type') || 'video/mp4';
  const arrayBuffer = await response.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  return saveVideoBufferToVault({
    ownerId: params.ownerId,
    buffer,
    mimeType: contentType.includes('webm') ? 'video/webm' : 'video/mp4',
    durationSec: params.durationSec,
    aspectRatio: params.aspectRatio,
    sourceEngine: params.sourceEngine,
    title: params.title,
  });
}

export function registerMediaVaultRoutes(
  app: express.Application,
  getOwnerId: (req: express.Request) => string
) {
  // List saved media in vault for current owner
  app.get('/api/media/list', (req, res) => {
    const ownerId = getOwnerId(req);
    const items = getOwnerMediaItems(ownerId).map((item) => ({
      ...item,
      localUrl: `/api/media/file/${encodeURIComponent(item.id)}`,
      signedUrl: buildSignedMediaUrl(item.id, req),
    }));
    res.json({ success: true, items });
  });

  // Save a generated video (base64 data URI) into controlled server vault
  app.post('/api/media/save', async (req, res) => {
    try {
      const ownerId = getOwnerId(req);
      const { videoDataUrl, durationSec, aspectRatio, width, height, sourceEngine, title } = req.body || {};

      if (!videoDataUrl || typeof videoDataUrl !== 'string' || !videoDataUrl.startsWith('data:video/')) {
        return res.status(400).json({ success: false, error: 'Valid base64 video data URI is required.' });
      }

      const match = videoDataUrl.match(/^data:(video\/[a-zA-Z0-9.+-]+)(?:;codecs=[^;]+)?;base64,(.+)$/);
      if (!match) {
        return res.status(400).json({ success: false, error: 'Malformed video data URI.' });
      }

      const mimeType = match[1];
      const buffer = Buffer.from(match[2], 'base64');
      if (buffer.length === 0 || buffer.length > 150 * 1024 * 1024) {
        return res.status(400).json({ success: false, error: 'Video exceeds 150MB vault limit or is empty.' });
      }

      const item = await saveVideoBufferToVault({
        ownerId,
        buffer,
        mimeType,
        durationSec: Number(durationSec) || 15,
        aspectRatio: typeof aspectRatio === 'string' ? aspectRatio : '9:16',
        width: width ? Number(width) : undefined,
        height: height ? Number(height) : undefined,
        sourceEngine: (
          [
            'wan-2.2-animate',
            'mimicmotion-comfyui',
            'pose-preview',
            'story-episode-composer',
            'wan-2.1-t2v',
            'wan-2.1-i2v',
            'avatar-composer',
          ] as const
        ).includes(sourceEngine)
          ? sourceEngine
          : 'pose-preview',
        title: typeof title === 'string' && title.trim() ? title.trim().slice(0, 120) : 'MotionVerse AI Video',
      });

      res.json({
        success: true,
        item: {
          ...item,
          localUrl: `/api/media/file/${encodeURIComponent(item.id)}`,
          signedUrl: buildSignedMediaUrl(item.id, req),
        },
      });
    } catch (error: any) {
      res.status(500).json({ success: false, error: error.message || 'Failed to save video to vault' });
    }
  });

  // Stream or download saved video (requires owner session OR valid signed platform delivery token)
  app.get('/api/media/file/:mediaId', (req, res) => {
    try {
      const { mediaId } = req.params;
      const token = typeof req.query.token === 'string' ? req.query.token : '';
      const item = getMediaItemById(mediaId);
      if (!item) {
        return res.status(404).json({ success: false, error: 'Media item not found' });
      }

      const ownerId = getOwnerId(req);
      const authorizedByOwner = item.ownerId === ownerId;
      const authorizedByToken = token ? verifyMediaAccessToken(mediaId, token) : false;

      if (!authorizedByOwner && !authorizedByToken) {
        return res.status(403).json({ success: false, error: 'Unauthorized media access' });
      }

      const filePath = resolveSafeMediaPath(item.filename);
      if (!fs.existsSync(filePath)) {
        return res.status(404).json({ success: false, error: 'Media file missing on disk' });
      }

      const stat = fs.statSync(filePath);
      const total = stat.size;
      const range = req.headers.range;

      res.setHeader('Content-Type', item.mimeType || 'video/mp4');
      res.setHeader('Accept-Ranges', 'bytes');
      if (req.query.download === '1') {
        res.setHeader('Content-Disposition', `attachment; filename="${item.filename}"`);
      }

      if (range) {
        const parts = range.replace(/bytes=/, '').split('-');
        const start = parseInt(parts[0], 10);
        const end = parts[1] ? parseInt(parts[1], 10) : total - 1;
        if (isNaN(start) || isNaN(end) || start >= total || end >= total || start > end) {
          return res.status(416).setHeader('Content-Range', `bytes */${total}`).end();
        }
        res.status(206);
        res.setHeader('Content-Range', `bytes ${start}-${end}/${total}`);
        res.setHeader('Content-Length', String(end - start + 1));
        fs.createReadStream(filePath, { start, end }).pipe(res);
      } else {
        res.setHeader('Content-Length', String(total));
        fs.createReadStream(filePath).pipe(res);
      }
    } catch (error: any) {
      res.status(500).json({ success: false, error: error.message || 'Media delivery error' });
    }
  });

  // Delete an owner-owned media item from vault and disk
  app.delete('/api/media/:mediaId', async (req, res) => {
    try {
      const ownerId = getOwnerId(req);
      const { mediaId } = req.params;
      const removed = deleteMediaItem(ownerId, mediaId);
      if (!removed) {
        return res.status(404).json({ success: false, error: 'Media item not found or unauthorized' });
      }
      const filePath = resolveSafeMediaPath(removed.filename);
      if (fs.existsSync(filePath)) {
        await fs.promises.unlink(filePath).catch(() => {});
      }
      return res.json({ success: true, deletedId: mediaId });
    } catch (error: any) {
      return res.status(500).json({ success: false, error: error.message || 'Failed to delete media item' });
    }
  });
}
