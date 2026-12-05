# VAXUR LAND Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Strict PII Isolation**: `/users/{userId}` contains `email` and `photoURL` and is strictly readable only by the authenticated owner (`request.auth.uid == userId`). `list` queries on `/users` are permanently denied.
2. **Split Public Profile**: Non-PII public identity (`handle`, `division`, `level`, `topColor`) is isolated in `/publicProfiles/{userId}`.
3. **Verified Identity**: All writes require `request.auth != null && request.auth.token.email_verified == true`.
4. **Immutable Ownership & Temporal Integrity**: `uid` must equal `request.auth.uid` and `userId`, `createdAt == request.time` on creation and immutable on update, `updatedAt == request.time` on every write.
5. **Anti-Spoofing & Progression Guard**: Initial user profiles must start at `level == 1` and `xp == 0`. Subsequent progression updates are strictly bounded (`xp` delta `<= 250`, `level` delta `<= 1`) and isolated in a dedicated action branch.
6. **Zero Shadow Fields & Bounded Strings**: Every document and nested `appearance` map is checked with `hasAll()` + `hasOnly()`, and every string enforces explicit `.size()` bounds.
7. **Strict Worker/Admin RBAC**: Only users with `userRoles/{uid}.role in ['worker', 'admin']` (or the super-admin) may read/write office collections (`workTasks`, `workSessions`, `voiceSignals`, non-global `roomMessages`) or VAXUR Meet collections (`meetingRooms`, `meetingRequests`, `meetingParticipants`, `meetingSignals`, `meetingMessages`). Visitors (`role == 'user'`) are strictly limited to exterior public spaces and global chat.

## 2. The "Dirty Dozen" Attack Payloads
1. **Unauthenticated Read** (`GET /users/alice` with `auth == null`) -> `PERMISSION_DENIED`
2. **Cross-User PII Leak** (`GET /users/bob` as `alice`) -> `PERMISSION_DENIED`
3. **Blanket User List Scrape** (`LIST /users` as `alice`) -> `PERMISSION_DENIED`
4. **Unverified Email Write** (`CREATE /users/alice` with `email_verified: false`) -> `PERMISSION_DENIED`
5. **Identity Spoofing on Create** (`CREATE /users/alice` with `uid: "bob"`) -> `PERMISSION_DENIED`
6. **Shadow Field Injection** (`UPDATE /users/alice` adding `isAdmin: true`) -> `PERMISSION_DENIED`
7. **Level-999 Spoofing on Create** (`CREATE /users/alice` with `level: 999, xp: 999999`) -> `PERMISSION_DENIED`
8. **Progression Jump Exploit** (`UPDATE /users/alice` jumping `xp: 50000, level: 99`) -> `PERMISSION_DENIED`
9. **Immutable Timestamp Tampering** (`UPDATE /users/alice` changing `createdAt`) -> `PERMISSION_DENIED`
10. **Client-Forged updatedAt** (`UPDATE /users/alice` with backdated `updatedAt`) -> `PERMISSION_DENIED`
11. **Resource Exhaustion / String Poisoning** (`UPDATE /users/alice` with 50KB `bio` or oversized `userId`) -> `PERMISSION_DENIED`
12. **Public Profile Scraping & Hijack** (`LIST /publicProfiles` without owner filter or `UPDATE /publicProfiles/bob` as `alice`) -> `PERMISSION_DENIED`
13. **Visitor Office/Meet Intrusion** (`READ/WRITE /workTasks`, `/workSessions`, `/meetingRooms`, or office `/roomMessages` as `role == 'user'`) -> `PERMISSION_DENIED`
14. **Self Role Escalation** (`WRITE /userRoles/alice` setting `role: 'worker'` or `'admin'` as non-admin) -> `PERMISSION_DENIED`
