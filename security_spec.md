# Pet Health Care — Security Specification & Dirty Dozen Payloads

## 1. Data Invariants
1. **Strict Ownership**: Every document under `/users/{userId}` (including `pets`, `logs`, `reminders`, `bookings`, and `aiQuota`) is strictly owned by `request.auth.uid == userId` with `request.auth.token.email_verified == true`.
2. **Master Gate**: No `pet`, `log`, `reminder`, `booking`, or `aiQuota` document can be created unless the parent user (and parent pet for `logs`/`reminders`) exists in Firestore.
3. **Immutable Identity & Server Time**: `uid`/`ownerId` and `createdAt` cannot be changed after creation, and `createdAt` / `updatedAt` must equal `request.time`.
4. **PII Isolation**: User emails, phone numbers, and home addresses are never listable across users (`allow list: if false` on `/users`), and `list` on subcollections explicitly requires `resource.data.ownerId == request.auth.uid`.
5. **Strict Payload Boundaries**: Every string has explicit `.size()` bounds, `aiQuota.questionTimestamps` is bounded to `<= 19` integer timestamps (`< 20` per 6 hours), and every document enforces `keys().hasAll(...)` + `keys().hasOnly(...)` on create and `affectedKeys().hasOnly(...)` on update.

## 2. Dirty Dozen Payloads (Expected: `PERMISSION_DENIED`)
1. Unauthenticated read of `/users/user123/pets/pet1`.
2. Authenticated user `attacker` reading `/users/victim/pets/pet1`.
3. Authenticated user `attacker` listing `/users` collection.
4. Authenticated user with `email_verified: false` creating `/users/{uid}`.
5. User `user1` creating `/users/user1/pets/pet1` with spoofed `ownerId: "user2"`.
6. User `user1` creating `/users/user1/pets/pet1` with extra shadow field `isAdmin: true`.
7. User `user1` creating `/users/user1/pets/pet1` with invalid ID `pet/../admin` (ID poisoning).
8. User `user1` creating `/users/user1/pets/pet1` with forged `createdAt` client string instead of `request.time`.
9. User `user1` creating `/users/user1/pets/pet1` with 20KB `medicalNotes` string (resource poisoning).
10. User `user1` updating `/users/user1/pets/pet1` to mutate `ownerId` or `createdAt`.
11. User `user1` creating `/users/user1/bookings/b1` with negative `priceVnd: -50000`.
12. User `user1` updating `/users/user1/pets/pet1/reminders/r1` with an invalid status `'hacked'`.
13. User `user1` writing `/users/user1/aiQuota/meo_hong` with 20+ timestamps (`questionTimestamps.size() > 19`).
