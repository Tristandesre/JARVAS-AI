# MotionVerse AI — Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Identity Binding**: Every document in `/users/{userId}`, `/projects/{projectId}`, `/characters/{characterId}`, `/storyProjects/{storyId}`, `/renderJobs/{jobId}`, and `/downloads/{downloadId}` MUST store `ownerId == request.auth.uid`. Verified email (`request.auth.token.email_verified == true`) is required for all writes.
2. **PII Isolation**: `/users/{userId}` contains user email and profile data; both `get` and `write` are strictly limited to `request.auth.uid == userId`. Collection-level `list` on `/users` is denied.
3. **Master Gate Relational Sync**: `/storyProjects/{storyId}/episodes/{episodeId}` cannot exist without an existing parent `/storyProjects/$(storyId)` owned by `request.auth.uid`, checked via `get()` on single-doc operations and `resource.data.ownerId == request.auth.uid` on `list`.
4. **Immutable Fields**: `ownerId`, `createdAt`, and `storyId` (on episodes) are immutable after creation.
5. **Privilege Escalation Guard**: Users creating `/users/{userId}` can only initialize `planTier == 'free'`, `creditsRemaining == 25`, `monthlyQuota == 25`, and cannot mutate `planTier`, `creditsRemaining`, or `monthlyQuota` from the client.
6. **Terminal State Locking**: Once a `StudioProject` reaches `status == 'archived'`, or a `StoryProject` / `StoryEpisode` / `RenderJob` reaches terminal `status == 'completed'` or `'failed'`, client mutations are blocked.
7. **Server Timestamps & Path Hardening**: `createdAt == request.time` on create; `updatedAt == request.time` on update; all document IDs validated by `^[a-zA-Z0-9_\-]+$` and bounded `<= 128` chars; all strings and arrays strictly size-bounded.

## 2. The "Dirty Dozen" Attack Payloads
1. **Shadow Ghost Field on User Profile**: `{ ..., isAdmin: true, role: 'superadmin' }` -> Rejected by `hasOnly(...)`.
2. **Spoofed Owner ID on Project**: `{ ownerId: 'victim_uid', ... }` -> Rejected by `data.ownerId == request.auth.uid`.
3. **Privilege Plan Escalation on User Create/Update**: `{ planTier: 'studio', creditsRemaining: 999999 }` -> Rejected by create literal check & update `affectedKeys().hasOnly(...)`.
4. **Unverified Email Write**: Auth token with `email_verified: false` -> Rejected by `isVerifiedUser()`.
5. **Client-Forged Timestamp**: `{ createdAt: '2020-01-01T00:00:00Z' }` -> Rejected by `incoming().createdAt == request.time`.
6. **Orphaned Episode Without Parent Story**: Create `/storyProjects/fake_story/episodes/ep1` -> Rejected by `get(/databases/.../storyProjects/fake_story).data.ownerId == request.auth.uid`.
7. **ID Poisoning Attack**: Create doc with ID `../../admin` or 1.5KB junk string -> Rejected by `isValidId()`.
8. **Mutating Immutable Owner on Update**: Update `projects/{id}` changing `ownerId` -> Rejected by `incoming().ownerId == existing().ownerId`.
9. **Terminal State Bypass on RenderJob**: Update `renderJobs/{id}` when `existing().status == 'completed'` -> Rejected by terminal lock.
10. **Denial-of-Wallet Oversized Array/String**: `storyText` with > 25,000 chars or `scenes` array with > 30 items -> Rejected by `.size()` checks.
11. **Blanket Collection List Without Owner Filter**: Query `db.collection('projects')` without `where('ownerId', '==', uid)` -> Rejected by `allow list: if isSignedIn() && resource.data.ownerId == request.auth.uid`.
12. **PII Leak Attempt**: Signed-in User B reading `/users/userA` or listing `/users` -> Rejected by `request.auth.uid == userId` and `allow list: if false`.
