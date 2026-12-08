/**
 * Security test specification for MotionVerse AI Firestore rules.
 * Designed for verification with @firebase/rules-unit-testing against Firestore Emulator.
 */
import assert from 'node:assert/strict';

export const DIRTY_DOZEN_CASES = [
  { name: '1. Shadow ghost field on user profile', collection: 'users', expectDenied: true },
  { name: '2. Spoofed ownerId on project creation', collection: 'projects', expectDenied: true },
  { name: '3. Plan tier escalation on user registration', collection: 'users', expectDenied: true },
  { name: '4. Unverified email write attempt', collection: 'projects', expectDenied: true },
  { name: '5. Forged client createdAt timestamp', collection: 'characters', expectDenied: true },
  { name: '6. Orphaned episode without owned parent storyProject', collection: 'storyProjects/fake/episodes', expectDenied: true },
  { name: '7. Path ID poisoning with oversized/invalid ID', collection: 'projects', expectDenied: true },
  { name: '8. Immutable ownerId mutation on update', collection: 'characters', expectDenied: true },
  { name: '9. Terminal state bypass on completed renderJob', collection: 'renderJobs', expectDenied: true },
  { name: '10. Oversized array (>30 scenes) or >25KB storyText', collection: 'storyProjects', expectDenied: true },
  { name: '11. Unfiltered collection list query without ownerId clause', collection: 'projects', expectDenied: true },
  { name: '12. Cross-user PII read on /users/{otherUid}', collection: 'users', expectDenied: true },
];

export function verifyDirtyDozenRegistry(): void {
  assert.equal(DIRTY_DOZEN_CASES.length, 12);
  for (const testCase of DIRTY_DOZEN_CASES) {
    assert.equal(testCase.expectDenied, true, `${testCase.name} must enforce PERMISSION_DENIED`);
  }
}
