import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

export type SocialPlatform = 'tiktok' | 'instagram' | 'facebook';

export interface FacebookPageInfo {
  pageId: string;
  pageName: string;
  pictureUrl?: string;
  encryptedPageToken: string;
}

export interface SocialAccountRecord {
  id: string;
  ownerId: string;
  platform: SocialPlatform;
  accountId: string;
  displayName: string;
  username?: string;
  avatarUrl?: string;
  encryptedAccessToken: string;
  encryptedRefreshToken?: string;
  expiresAt?: number; // epoch ms
  scopes: string[];
  status: 'connected' | 'expired' | 'error';
  lastError?: string;
  pages?: FacebookPageInfo[];
  selectedPageId?: string;
  igUserId?: string;
  creatorInfo?: {
    privacyLevelOptions?: string[];
    maxVideoDurationSec?: number;
    stitchDisabled?: boolean;
    duetDisabled?: boolean;
    commentDisabled?: boolean;
    isAuditedEstimate?: boolean;
  };
  connectedAt: string;
  updatedAt: string;
}

export interface MediaVaultItem {
  id: string;
  ownerId: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  durationSec: number;
  aspectRatio: '9:16' | '16:9' | '1:1' | string;
  width?: number;
  height?: number;
  sourceEngine:
    | 'wan-2.2-animate'
    | 'mimicmotion-comfyui'
    | 'pose-preview'
    | 'story-episode-composer'
    | 'wan-2.1-t2v'
    | 'wan-2.1-i2v'
    | 'avatar-composer';
  title: string;
  createdAt: string;
}

export interface PlatformPublishResult {
  platform: SocialPlatform;
  status: 'idle' | 'publishing' | 'published' | 'scheduled' | 'failed';
  scheduleMode?: 'platform_native' | 'app_queue';
  scheduledFor?: string;
  externalPostId?: string;
  publishId?: string;
  permalink?: string;
  error?: string;
  errorCode?: string;
  requiresAuditNotice?: boolean;
  attemptedAt?: string;
  completedAt?: string;
}

export interface PublishJobRecord {
  id: string;
  ownerId: string;
  mediaId: string;
  overallStatus: 'draft' | 'ready' | 'publishing' | 'published' | 'partial' | 'failed' | 'scheduled' | 'canceled';
  scheduledFor?: string | null;
  configs: {
    tiktok?: {
      enabled: boolean;
      caption: string;
      hashtags: string;
      privacyLevel: 'PUBLIC_TO_EVERYONE' | 'MUTUAL_FOLLOW_FRIENDS' | 'FOLLOWER_OF_CREATOR' | 'SELF_ONLY';
      publishMode: 'direct' | 'inbox_draft';
      disableDuet: boolean;
      disableStitch: boolean;
      disableComment: boolean;
      isAigc: boolean;
    };
    instagram?: {
      enabled: boolean;
      caption: string;
      hashtags: string;
      shareToFeed: boolean;
    };
    facebook?: {
      enabled: boolean;
      pageId: string;
      caption: string;
      hashtags: string;
    };
  };
  results: {
    tiktok?: PlatformPublishResult;
    instagram?: PlatformPublishResult;
    facebook?: PlatformPublishResult;
  };
  createdAt: string;
  updatedAt: string;
}

interface VaultData {
  socialAccounts: SocialAccountRecord[];
  mediaItems: MediaVaultItem[];
  publishJobs: PublishJobRecord[];
}

export const DATA_DIR = path.resolve(process.cwd(), 'data');
export const MEDIA_DIR = path.resolve(DATA_DIR, 'media');
const VAULT_FILE = path.resolve(DATA_DIR, 'vault.json');

// Ensure data directories exist
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
}
if (!fs.existsSync(MEDIA_DIR)) {
  fs.mkdirSync(MEDIA_DIR, { recursive: true, mode: 0o700 });
}

// Runtime cryptographic keys (from process.env or secure random in-memory fallback)
const ENV_ENC_KEY = process.env.TOKEN_ENCRYPTION_KEY?.trim();
const ENCRYPTION_KEY: Buffer = ENV_ENC_KEY
  ? crypto.createHash('sha256').update(ENV_ENC_KEY).digest()
  : crypto.randomBytes(32);

const SESSION_HMAC_KEY: Buffer = process.env.SESSION_SECRET?.trim()
  ? crypto.createHash('sha256').update(process.env.SESSION_SECRET.trim()).digest()
  : crypto.randomBytes(32);

export function hasPersistentEncryptionKey(): boolean {
  return Boolean(ENV_ENC_KEY);
}

export function encryptSecret(plaintext: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', ENCRYPTION_KEY, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('base64url')}.${tag.toString('base64url')}.${encrypted.toString('base64url')}`;
}

export function decryptSecret(ciphertext: string): string | null {
  try {
    const parts = ciphertext.split('.');
    if (parts.length !== 3) return null;
    const [ivB64, tagB64, dataB64] = parts;
    const iv = Buffer.from(ivB64, 'base64url');
    const tag = Buffer.from(tagB64, 'base64url');
    const encrypted = Buffer.from(dataB64, 'base64url');
    const decipher = crypto.createDecipheriv('aes-256-gcm', ENCRYPTION_KEY, iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
    return decrypted.toString('utf8');
  } catch {
    return null;
  }
}

export function signValue(value: string): string {
  const sig = crypto.createHmac('sha256', SESSION_HMAC_KEY).update(value).digest('base64url');
  return `${value}.${sig}`;
}

export function verifySignedValue(signed: string): string | null {
  const dotIdx = signed.lastIndexOf('.');
  if (dotIdx <= 0) return null;
  const val = signed.slice(0, dotIdx);
  const expected = signValue(val);
  const a = Buffer.from(signed);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return null;
  return crypto.timingSafeEqual(a, b) ? val : null;
}

export function signMediaAccessToken(mediaId: string, ttlSeconds = 1800): string {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  return signValue(`${mediaId}:${exp}`);
}

export function verifyMediaAccessToken(mediaId: string, token: string): boolean {
  const val = verifySignedValue(token);
  if (!val) return false;
  const [id, expStr] = val.split(':');
  if (id !== mediaId) return false;
  const exp = Number(expStr);
  return Number.isFinite(exp) && exp >= Math.floor(Date.now() / 1000);
}

// In-memory OAuth CSRF state map (10-minute expiry)
export interface PendingOAuthState {
  ownerId: string;
  platform: SocialPlatform;
  redirectUri: string;
  codeVerifier?: string;
  createdAt: number;
}

const pendingStates = new Map<string, PendingOAuthState>();

export function createOAuthState(data: Omit<PendingOAuthState, 'createdAt'>): string {
  const state = crypto.randomBytes(24).toString('base64url');
  pendingStates.set(state, { ...data, createdAt: Date.now() });
  // Prune expired states
  const cutoff = Date.now() - 10 * 60 * 1000;
  for (const [k, v] of pendingStates.entries()) {
    if (v.createdAt < cutoff) pendingStates.delete(k);
  }
  return state;
}

export function consumeOAuthState(state: string, platform: SocialPlatform): PendingOAuthState | null {
  const entry = pendingStates.get(state);
  if (!entry) return null;
  pendingStates.delete(state);
  if (entry.platform !== platform) return null;
  if (Date.now() - entry.createdAt > 10 * 60 * 1000) return null;
  return entry;
}

function readVault(): VaultData {
  try {
    if (!fs.existsSync(VAULT_FILE)) {
      return { socialAccounts: [], mediaItems: [], publishJobs: [] };
    }
    const raw = fs.readFileSync(VAULT_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return {
      socialAccounts: Array.isArray(parsed.socialAccounts) ? parsed.socialAccounts : [],
      mediaItems: Array.isArray(parsed.mediaItems) ? parsed.mediaItems : [],
      publishJobs: Array.isArray(parsed.publishJobs) ? parsed.publishJobs : [],
    };
  } catch {
    return { socialAccounts: [], mediaItems: [], publishJobs: [] };
  }
}

function writeVault(data: VaultData): void {
  const tmpFile = `${VAULT_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tmpFile, VAULT_FILE);
}

export function getOwnerSocialAccounts(ownerId: string): SocialAccountRecord[] {
  return readVault().socialAccounts.filter((a) => a.ownerId === ownerId);
}

export function getSocialAccountByPlatform(ownerId: string, platform: SocialPlatform): SocialAccountRecord | undefined {
  return readVault().socialAccounts.find((a) => a.ownerId === ownerId && a.platform === platform);
}

export function upsertSocialAccount(record: SocialAccountRecord): SocialAccountRecord {
  const vault = readVault();
  const idx = vault.socialAccounts.findIndex(
    (a) => a.ownerId === record.ownerId && a.platform === record.platform
  );
  if (idx >= 0) {
    vault.socialAccounts[idx] = record;
  } else {
    vault.socialAccounts.push(record);
  }
  writeVault(vault);
  return record;
}

export function removeSocialAccount(ownerId: string, platform: SocialPlatform): SocialAccountRecord | null {
  const vault = readVault();
  const idx = vault.socialAccounts.findIndex((a) => a.ownerId === ownerId && a.platform === platform);
  if (idx < 0) return null;
  const [removed] = vault.socialAccounts.splice(idx, 1);
  writeVault(vault);
  return removed;
}

export function getOwnerMediaItems(ownerId: string): MediaVaultItem[] {
  return readVault()
    .mediaItems.filter((m) => m.ownerId === ownerId)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export function getMediaItemById(mediaId: string): MediaVaultItem | undefined {
  return readVault().mediaItems.find((m) => m.id === mediaId);
}

export function addMediaItem(item: MediaVaultItem): MediaVaultItem {
  const vault = readVault();
  vault.mediaItems.unshift(item);
  writeVault(vault);
  return item;
}

export function deleteMediaItem(ownerId: string, mediaId: string): MediaVaultItem | null {
  const vault = readVault();
  const idx = vault.mediaItems.findIndex((m) => m.id === mediaId && m.ownerId === ownerId);
  if (idx < 0) return null;
  const [removed] = vault.mediaItems.splice(idx, 1);
  writeVault(vault);
  return removed;
}

export function getOwnerPublishJobs(ownerId: string): PublishJobRecord[] {
  return readVault()
    .publishJobs.filter((j) => j.ownerId === ownerId)
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
}

export function getAllScheduledPublishJobs(): PublishJobRecord[] {
  return readVault().publishJobs.filter((j) => j.overallStatus === 'scheduled');
}

export function getPublishJobById(jobId: string): PublishJobRecord | undefined {
  return readVault().publishJobs.find((j) => j.id === jobId);
}

export function upsertPublishJob(job: PublishJobRecord): PublishJobRecord {
  const vault = readVault();
  const idx = vault.publishJobs.findIndex((j) => j.id === job.id);
  if (idx >= 0) {
    vault.publishJobs[idx] = job;
  } else {
    vault.publishJobs.unshift(job);
  }
  writeVault(vault);
  return job;
}
