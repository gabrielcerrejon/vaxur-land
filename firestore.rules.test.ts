// Phase 0 Security TDD Specification for VAXUR LAND Firestore Rules
// Verifies all 12 "Dirty Dozen" adversarial payloads are rejected with PERMISSION_DENIED.

export interface DirtyDozenCase {
  id: number;
  name: string;
  operation: "get" | "list" | "create" | "update" | "delete";
  path: string;
  auth: { uid: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expected: "PERMISSION_DENIED";
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: "Unauthenticated PII read",
    operation: "get",
    path: "/users/alice",
    auth: null,
    expected: "PERMISSION_DENIED",
  },
  {
    id: 2,
    name: "Cross-user PII read",
    operation: "get",
    path: "/users/bob",
    auth: { uid: "alice", email_verified: true },
    expected: "PERMISSION_DENIED",
  },
  {
    id: 3,
    name: "Blanket user collection list scrape",
    operation: "list",
    path: "/users",
    auth: { uid: "alice", email_verified: true },
    expected: "PERMISSION_DENIED",
  },
  {
    id: 4,
    name: "Unverified email profile create",
    operation: "create",
    path: "/users/alice",
    auth: { uid: "alice", email_verified: false },
    payload: { uid: "alice", level: 1, xp: 0 },
    expected: "PERMISSION_DENIED",
  },
  {
    id: 5,
    name: "Identity spoofing on create",
    operation: "create",
    path: "/users/alice",
    auth: { uid: "alice", email_verified: true },
    payload: { uid: "bob", level: 1, xp: 0 },
    expected: "PERMISSION_DENIED",
  },
  {
    id: 6,
    name: "Shadow field injection (isAdmin)",
    operation: "update",
    path: "/users/alice",
    auth: { uid: "alice", email_verified: true },
    payload: { isAdmin: true },
    expected: "PERMISSION_DENIED",
  },
  {
    id: 7,
    name: "Level 999 spoofing on create",
    operation: "create",
    path: "/users/alice",
    auth: { uid: "alice", email_verified: true },
    payload: { uid: "alice", level: 999, xp: 999999 },
    expected: "PERMISSION_DENIED",
  },
  {
    id: 8,
    name: "Unbounded XP/level jump on update",
    operation: "update",
    path: "/users/alice",
    auth: { uid: "alice", email_verified: true },
    payload: { xp: 50000, level: 99 },
    expected: "PERMISSION_DENIED",
  },
  {
    id: 9,
    name: "Immutable createdAt modification",
    operation: "update",
    path: "/users/alice",
    auth: { uid: "alice", email_verified: true },
    payload: { createdAt: "2020-01-01T00:00:00Z" },
    expected: "PERMISSION_DENIED",
  },
  {
    id: 10,
    name: "Client-forged updatedAt timestamp",
    operation: "update",
    path: "/users/alice",
    auth: { uid: "alice", email_verified: true },
    payload: { bio: "hacked", updatedAt: "2020-01-01T00:00:00Z" },
    expected: "PERMISSION_DENIED",
  },
  {
    id: 11,
    name: "Oversized bio string poisoning",
    operation: "update",
    path: "/users/alice",
    auth: { uid: "alice", email_verified: true },
    payload: { bio: "A".repeat(2048) },
    expected: "PERMISSION_DENIED",
  },
  {
    id: 12,
    name: "Cross-user public profile hijack",
    operation: "update",
    path: "/publicProfiles/bob",
    auth: { uid: "alice", email_verified: true },
    payload: { handle: "pwned" },
    expected: "PERMISSION_DENIED",
  },
];
