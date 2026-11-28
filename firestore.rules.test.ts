/**
 * Phase 0 TDD Security Spec Verification Runner
 * Validates that all 12 Dirty Dozen adversarial payloads violate the Firestore
 * security invariants defined in security_spec.md and DRAFT_firestore.rules.
 */
export interface DirtyDozenCase {
  name: string;
  operation: 'create' | 'update' | 'delete' | 'get';
  path: string;
  auth: { uid: string; emailVerified: boolean } | null;
  payload?: Record<string, unknown>;
  expectedResult: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_TESTS: DirtyDozenCase[] = [
  {
    name: '1. Unauthenticated Room Create',
    operation: 'create',
    path: '/rooms/ABCD',
    auth: null,
    payload: { code: 'ABCD', visibility: 'public' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    name: '2. Unverified Email Write',
    operation: 'create',
    path: '/rooms/ABCD',
    auth: { uid: 'user_1', emailVerified: false },
    payload: { code: 'ABCD', hostUid: 'user_1' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    name: '3. Host Spoofing on Create',
    operation: 'create',
    path: '/rooms/ABCD',
    auth: { uid: 'attacker_1', emailVerified: true },
    payload: { code: 'ABCD', hostUid: 'victim_1', playerUids: ['victim_1'] },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    name: '4. Ghost / Shadow Field Injection',
    operation: 'create',
    path: '/rooms/ABCD',
    auth: { uid: 'user_1', emailVerified: true },
    payload: { code: 'ABCD', hostUid: 'user_1', isAdminRoom: true },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    name: '5. Oversized Room ID Poisoning',
    operation: 'create',
    path: `/rooms/${'A'.repeat(200)}`,
    auth: { uid: 'user_1', emailVerified: true },
    payload: { code: 'A'.repeat(200), hostUid: 'user_1' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    name: '6. Non-Host Match Score Tampering',
    operation: 'update',
    path: '/rooms/ABCD',
    auth: { uid: 'player_2', emailVerified: true },
    payload: { score: 9999 },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    name: '7. Capacity Overflow Join (> 4 players)',
    operation: 'update',
    path: '/rooms/ABCD',
    auth: { uid: 'player_5', emailVerified: true },
    payload: { playerUids: ['p1', 'p2', 'p3', 'p4', 'player_5'] },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    name: '8. Orphan Join Without Subdocument',
    operation: 'update',
    path: '/rooms/ABCD',
    auth: { uid: 'player_2', emailVerified: true },
    payload: { playerUids: ['p1', 'player_2'] },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    name: '9. Player Subdocument Impersonation',
    operation: 'update',
    path: '/rooms/ABCD/players/victim_1',
    auth: { uid: 'attacker_1', emailVerified: true },
    payload: { uid: 'victim_1', x: 100 },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    name: '10. Timestamp Spoofing',
    operation: 'create',
    path: '/rooms/ABCD',
    auth: { uid: 'user_1', emailVerified: true },
    payload: { code: 'ABCD', createdAt: '2020-01-01T00:00:00Z' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    name: '11. Terminal State Mutation After CLOSED',
    operation: 'update',
    path: '/rooms/ABCD',
    auth: { uid: 'user_1', emailVerified: true },
    payload: { status: 'PLAYING' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    name: '12. Unbounded String / Array DoS',
    operation: 'update',
    path: '/rooms/ABCD',
    auth: { uid: 'user_1', emailVerified: true },
    payload: { hostName: 'X'.repeat(500) },
    expectedResult: 'PERMISSION_DENIED',
  },
];
