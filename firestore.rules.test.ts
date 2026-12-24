/**
 * Firestore Security Rules Test Specification (Dirty Dozen Verification)
 * Verifies all 12 adversarial payloads against the hardened ruleset.
 */
export const DIRTY_DOZEN_TEST_CASES = [
  { id: 1, name: 'Unauthenticated read on user pets', path: '/users/user1/pets/pet1', op: 'get', auth: null, expected: 'PERMISSION_DENIED' },
  { id: 2, name: 'Cross-user read on victim pet', path: '/users/victim/pets/pet1', op: 'get', auth: { uid: 'attacker', email_verified: true }, expected: 'PERMISSION_DENIED' },
  { id: 3, name: 'User collection list scrape', path: '/users', op: 'list', auth: { uid: 'attacker', email_verified: true }, expected: 'PERMISSION_DENIED' },
  { id: 4, name: 'Unverified email user profile write', path: '/users/user1', op: 'create', auth: { uid: 'user1', email_verified: false }, expected: 'PERMISSION_DENIED' },
  { id: 5, name: 'Spoofed ownerId on pet creation', path: '/users/user1/pets/pet1', op: 'create', auth: { uid: 'user1', email_verified: true }, payload: { ownerId: 'user2' }, expected: 'PERMISSION_DENIED' },
  { id: 6, name: 'Shadow field injection (isAdmin)', path: '/users/user1/pets/pet1', op: 'create', auth: { uid: 'user1', email_verified: true }, payload: { ownerId: 'user1', isAdmin: true }, expected: 'PERMISSION_DENIED' },
  { id: 7, name: 'Document ID path poisoning', path: '/users/user1/pets/pet..admin', op: 'create', auth: { uid: 'user1', email_verified: true }, expected: 'PERMISSION_DENIED' },
  { id: 8, name: 'Client-forged createdAt timestamp', path: '/users/user1/pets/pet1', op: 'create', auth: { uid: 'user1', email_verified: true }, payload: { createdAt: '2026-01-01' }, expected: 'PERMISSION_DENIED' },
  { id: 9, name: 'Oversized medicalNotes string (>500 chars)', path: '/users/user1/pets/pet1', op: 'create', auth: { uid: 'user1', email_verified: true }, payload: { medicalNotes: 'x'.repeat(2000) }, expected: 'PERMISSION_DENIED' },
  { id: 10, name: 'Immutable ownerId mutation on update', path: '/users/user1/pets/pet1', op: 'update', auth: { uid: 'user1', email_verified: true }, payload: { ownerId: 'user2' }, expected: 'PERMISSION_DENIED' },
  { id: 11, name: 'Negative booking priceVnd', path: '/users/user1/bookings/b1', op: 'create', auth: { uid: 'user1', email_verified: true }, payload: { priceVnd: -50000 }, expected: 'PERMISSION_DENIED' },
  { id: 12, name: 'Invalid reminder status enum', path: '/users/user1/pets/pet1/reminders/r1', op: 'update', auth: { uid: 'user1', email_verified: true }, payload: { status: 'hacked' }, expected: 'PERMISSION_DENIED' },
  { id: 13, name: 'Oversized aiQuota questionTimestamps (>= 20)', path: '/users/user1/aiQuota/meo_hong', op: 'update', auth: { uid: 'user1', email_verified: true }, payload: { questionTimestamps: Array.from({ length: 20 }, () => Date.now()) }, expected: 'PERMISSION_DENIED' },
] as const;
