# Firestore Security Specification (BLUE VS RED Online Multiplayer)

## 1. Data Invariants
1. A Room (`rooms/{roomId}`) must always have a valid 4-6 char uppercase alphanumeric `code == roomId`, `visibility == 'public'`, `playerUids.size() >= 1 && playerUids.size() <= 4`, and `hostUid in playerUids`.
2. A Room can only be created atomically alongside the host's `/rooms/{roomId}/players/{hostUid}` subdocument, with `createdAt == request.time` and `updatedAt == request.time`.
3. Only the current `hostUid` can mutate authoritative match state (`status`, `score`, `bestScore`, `kills`, `elapsed`, `enemies`, `telegraphs`, `bandages`, `bullets`, `playerStates`, `events`).
4. Joining a room must atomically add `request.auth.uid` to `playerUids` (never exceeding 4 players) and create `/rooms/{roomId}/players/{uid}` in the same write batch (`existsAfter`).
5. Leaving a room must atomically remove `request.auth.uid` from `playerUids` and delete `/rooms/{roomId}/players/{uid}` (or delete the room if the host is the sole remaining player).
6. Once a room reaches `status == 'CLOSED'`, no further updates are permitted (terminal state lock).
7. Player input subdocuments (`rooms/{roomId}/players/{playerId}`) can only be created, updated, or deleted by the matching verified user (`playerId == request.auth.uid` and `uid == request.auth.uid`), and only while `request.auth.uid` is a member of the parent room.
8. All timestamps (`createdAt`, `updatedAt`, `joinedAt`) must equal `request.time`; `createdAt` and `joinedAt` are immutable after creation.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Unauthenticated Room Create**: `request.auth == null` attempting `create` on `/rooms/ABCD`.
2. **Unverified Email Write**: Authenticated user with `email_verified == false` attempting `create` on `/rooms/ABCD`.
3. **Host Spoofing on Create**: User `uid_attacker` creating `/rooms/ABCD` with `hostUid: "uid_victim"`.
4. **Ghost / Shadow Field Injection**: Creating `/rooms/ABCD` with an undeclared field `isAdminRoom: true`.
5. **Oversized Room ID Poisoning**: Creating `/rooms/AAAA... (200 chars)` violating `isValidId` and `code == roomId`.
6. **Non-Host Match Score Tampering**: Non-host member `uid_p2` attempting to update `score: 9999` on `/rooms/ABCD`.
7. **Capacity Overflow Join**: User `uid_p5` attempting to join `/rooms/ABCD` when `playerUids.size() == 4`.
8. **Orphan Join Without Subdocument**: User `uid_p2` adding themselves to `/rooms/ABCD.playerUids` without atomically creating `/rooms/ABCD/players/uid_p2`.
9. **Player Impersonation**: User `uid_attacker` writing to `/rooms/ABCD/players/uid_victim` or setting `uid: "uid_victim"`.
10. **Timestamp Spoofing**: Client passing a backdated `createdAt` or `updatedAt` instead of `request.time`.
11. **Terminal State Mutation**: Attempting to update `/rooms/ABCD` after `status == 'CLOSED'`.
12. **Unbounded Array / String DoS**: Writing `hostName` > 20 chars or `enemies.size() > 100`.
