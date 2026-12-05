// Firebase Authentication (Google) & Cloud Firestore Service for VAXUR LAND:
//   - User profiles & zero-PII publicProfiles with live presence & active task status
//   - Friend requests & accepted friendships
//   - GitHub / Linear / Firestore coordinated office tasks (`workTasks`)
//   - Seated work session time tracking (`workSessions`)

import { initializeApp } from "firebase/app";
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from "firebase/auth";
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  increment,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from "firebase/firestore";
import firebaseConfig from "../firebase-applet-config.json";
import { loadSavedAppearance, sanitizeAppearance, saveAppearance } from "./voxel/character_system.js";

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

export const VAXUR_DIVISIONS = ["Explorer", "Studio", "AI", "Innova", "Numbers"];
export const CAMERA_VIEW_PREFS = ["third", "first"];
export const SOLAR_PREFS = ["auto", "dawn", "day", "sunset", "night"];

export const OFFICE_LABELS = Object.freeze({
  "c-vaxur-studio": "VAXUR Studio",
  "c-vaxur-ai": "VAXUR AI",
  "c-vaxur-innova": "VAXUR Innova",
  "c-vaxur-numbers": "VAXUR Numbers",
});

export const OperationType = Object.freeze({
  CREATE: "create",
  UPDATE: "update",
  DELETE: "delete",
  LIST: "list",
  GET: "get",
  WRITE: "write",
});

export function handleFirestoreError(error, operationType, path) {
  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid ?? null,
      email: auth.currentUser?.email ?? null,
      emailVerified: auth.currentUser?.emailVerified ?? null,
      isAnonymous: auth.currentUser?.isAnonymous ?? null,
      tenantId: auth.currentUser?.tenantId ?? null,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.warn("Firestore Error:", JSON.stringify(errInfo));
  return errInfo;
}

// Avoid unnecessary Firestore read on every page load; SDK handles offline detection natively.

function clampStr(val, maxLen, fallback = "") {
  const s = typeof val === "string" ? val.trim() : fallback;
  return s.slice(0, maxLen);
}

function sanitizeStrictAppearance(raw, fallbackName = "") {
  const clean = sanitizeAppearance(raw || {});
  const name = clampStr(clean.name || fallbackName, 24, "");
  const bodyGender =
    clean.bodyGender === "masculine" || clean.bodyGender === "feminine"
      ? clean.bodyGender
      : "neutral";
  const bodyHeight = Math.max(0.85, Math.min(1.18, Number(clean.bodyHeight) || 1.0));
  const bodyBuild = Math.max(0.8, Math.min(1.25, Number(clean.bodyBuild) || 1.0));
  return {
    name,
    skin: clampStr(clean.skin, 16, "#f4f5f7"),
    hairStyle: clampStr(clean.hairStyle, 24, "none"),
    hairColor: clampStr(clean.hairColor, 16, "#181a20"),
    hatStyle: clampStr(clean.hatStyle, 24, "none"),
    hatColor: clampStr(clean.hatColor, 16, "#c99a3b"),
    eyeStyle: clampStr(clean.eyeStyle, 24, "none"),
    topStyle: clampStr(clean.topStyle, 24, "none"),
    topColor: clampStr(clean.topColor, 16, "#1e2633"),
    bottomStyle: clampStr(clean.bottomStyle, 24, "none"),
    bottomColor: clampStr(clean.bottomColor, 16, "#1e2633"),
    shoeColor: clampStr(clean.shoeColor, 16, "none"),
    accessory: clampStr(clean.accessory, 24, "tie"),
    accessoryColor: clampStr(clean.accessoryColor, 16, "#00a8e8"),
    bodyGender,
    bodyHeight: Number(bodyHeight.toFixed(2)),
    bodyBuild: Number(bodyBuild.toFixed(2)),
  };
}

function normalizeDivision(val) {
  return VAXUR_DIVISIONS.includes(val) ? val : "Explorer";
}

function normalizeCameraView(val) {
  return CAMERA_VIEW_PREFS.includes(val) ? val : "third";
}

function normalizeSolarPref(val) {
  return SOLAR_PREFS.includes(val) ? val : "auto";
}

function buildDefaultProfile(user) {
  const savedLocal = loadSavedAppearance();
  const displayName = clampStr(
    user.displayName || user.email?.split("@")[0] || "VAXUR Member",
    64,
    "VAXUR Member",
  );
  const shortHandle = clampStr(savedLocal.name || displayName || "VAXUR", 24, "VAXUR");
  const appearance = sanitizeStrictAppearance({ ...savedLocal, name: shortHandle }, shortHandle);
  return {
    uid: user.uid,
    email: clampStr(user.email || "", 254, ""),
    displayName,
    photoURL: clampStr(user.photoURL || "", 512, ""),
    division: "Explorer",
    bio: "",
    level: 1,
    xp: 0,
    cameraViewPref: "third",
    solarPref: "auto",
    appearance,
  };
}

function normalizeLoadedProfile(user, data) {
  const base = buildDefaultProfile(user);
  const level =
    typeof data?.level === "number" && Number.isInteger(data.level)
      ? Math.max(1, Math.min(999, data.level))
      : 1;
  const xp =
    typeof data?.xp === "number" && Number.isInteger(data.xp)
      ? Math.max(0, Math.min(1000000, data.xp))
      : 0;
  const displayName = clampStr(data?.displayName || base.displayName, 64, base.displayName) || "VAXUR Member";
  const appearance = sanitizeStrictAppearance(data?.appearance || base.appearance, displayName.slice(0, 24));
  return {
    uid: user.uid,
    email: clampStr(data?.email || base.email, 254, base.email),
    displayName,
    photoURL: clampStr(data?.photoURL ?? base.photoURL, 512, ""),
    division: normalizeDivision(data?.division),
    bio: clampStr(data?.bio ?? "", 160, ""),
    level,
    xp,
    cameraViewPref: normalizeCameraView(data?.cameraViewPref),
    solarPref: normalizeSolarPref(data?.solarPref),
    appearance,
  };
}

async function syncPublicProfileDoc(profile, isCreate = false, extraPresence = null) {
  const pubPath = `publicProfiles/${profile.uid}`;
  const pubRef = doc(db, "publicProfiles", profile.uid);
  const handle = clampStr(profile.appearance?.name || profile.displayName || "VAXUR", 24, "VAXUR") || "VAXUR";
  const topColor = clampStr(profile.appearance?.topColor || "#10b981", 16, "#10b981") || "#10b981";
  const presenceFields = extraPresence
    ? {
        ...(typeof extraPresence.online === "boolean" ? { online: extraPresence.online } : {}),
        ...(typeof extraPresence.lastSeenMs === "number"
          ? { lastSeenMs: Math.trunc(extraPresence.lastSeenMs) }
          : {}),
        ...(extraPresence.currentRoomId !== undefined
          ? { currentRoomId: clampStr(extraPresence.currentRoomId || "", 48, "") }
          : {}),
        ...(extraPresence.currentDeskId !== undefined
          ? { currentDeskId: clampStr(extraPresence.currentDeskId || "", 48, "") }
          : {}),
        ...(extraPresence.activeTaskId !== undefined
          ? { activeTaskId: clampStr(extraPresence.activeTaskId || "", 80, "") }
          : {}),
        ...(extraPresence.activeTaskKey !== undefined
          ? { activeTaskKey: clampStr(extraPresence.activeTaskKey || "", 40, "") }
          : {}),
        ...(extraPresence.activeTaskTitle !== undefined
          ? { activeTaskTitle: clampStr(extraPresence.activeTaskTitle || "", 120, "") }
          : {}),
        ...(extraPresence.activeTaskSource !== undefined
          ? { activeTaskSource: clampStr(extraPresence.activeTaskSource || "", 24, "") }
          : {}),
        ...(typeof extraPresence.workingSinceMs === "number"
          ? { workingSinceMs: Math.max(0, Math.trunc(extraPresence.workingSinceMs)) }
          : {}),
      }
    : {};

  const fullCreateDoc = {
    uid: profile.uid,
    handle,
    division: profile.division,
    level: profile.level,
    topColor,
    online: true,
    lastSeenMs: Date.now(),
    currentRoomId: "",
    currentDeskId: "",
    activeTaskId: "",
    activeTaskKey: "",
    activeTaskTitle: "",
    activeTaskSource: "",
    workingSinceMs: 0,
    ...presenceFields,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    if (isCreate) {
      await setDoc(pubRef, fullCreateDoc);
    } else {
      try {
        await updateDoc(pubRef, {
          handle,
          division: profile.division,
          level: profile.level,
          topColor,
          ...presenceFields,
          updatedAt: serverTimestamp(),
        });
      } catch (updErr) {
        if (updErr?.code === "not-found") {
          await setDoc(pubRef, fullCreateDoc);
        } else {
          throw updErr;
        }
      }
    }
  } catch (error) {
    handleFirestoreError(error, isCreate ? OperationType.CREATE : OperationType.UPDATE, pubPath);
  }
}

export async function ensureUserProfile(user) {
  if (!user?.uid) return null;
  const userPath = `users/${user.uid}`;
  const userRef = doc(db, "users", user.uid);

  let snap;
  try {
    snap = await getDoc(userRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  if (snap?.exists()) {
    const profile = normalizeLoadedProfile(user, snap.data());
    saveAppearance(profile.appearance);
    void syncPublicProfileDoc(profile, false, { online: true, lastSeenMs: Date.now() }).catch(() => {});
    return profile;
  }

  const fresh = buildDefaultProfile(user);
  try {
    await setDoc(userRef, {
      ...fresh,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, userPath);
  }

  await syncPublicProfileDoc(fresh, true, { online: true, lastSeenMs: Date.now() });
  saveAppearance(fresh.appearance);
  return fresh;
}

export async function saveUserProfile(currentProfile, patch = {}) {
  const user = auth.currentUser;
  if (!user?.uid || !currentProfile) return currentProfile;
  const userPath = `users/${user.uid}`;
  const userRef = doc(db, "users", user.uid);

  const nextDisplayName =
    clampStr(patch.displayName ?? currentProfile.displayName, 64, currentProfile.displayName) || "VAXUR Member";
  const nextPhotoURL = clampStr(patch.photoURL ?? currentProfile.photoURL ?? user.photoURL ?? "", 512, "");
  const nextDivision = normalizeDivision(patch.division ?? currentProfile.division);
  const nextBio = clampStr(patch.bio ?? currentProfile.bio ?? "", 160, "");
  const nextCameraViewPref = normalizeCameraView(patch.cameraViewPref ?? currentProfile.cameraViewPref);
  const nextSolarPref = normalizeSolarPref(patch.solarPref ?? currentProfile.solarPref);
  const nextAppearance = sanitizeStrictAppearance(
    patch.appearance ?? currentProfile.appearance,
    nextDisplayName.slice(0, 24),
  );

  const updatePayload = {
    displayName: nextDisplayName,
    photoURL: nextPhotoURL,
    division: nextDivision,
    bio: nextBio,
    cameraViewPref: nextCameraViewPref,
    solarPref: nextSolarPref,
    appearance: nextAppearance,
    updatedAt: serverTimestamp(),
  };

  try {
    await updateDoc(userRef, updatePayload);
  } catch (error) {
    if (error?.code === "not-found") {
      try {
        await setDoc(userRef, {
          uid: user.uid,
          email: clampStr(currentProfile.email || user.email || "", 254, ""),
          level: Math.max(1, Number(currentProfile.level) || 1),
          xp: Math.max(0, Number(currentProfile.xp) || 0),
          ...updatePayload,
          createdAt: serverTimestamp(),
        });
      } catch (createErr) {
        handleFirestoreError(createErr, OperationType.CREATE, userPath);
      }
    } else {
      handleFirestoreError(error, OperationType.UPDATE, userPath);
    }
  }

  const updatedProfile = {
    ...currentProfile,
    displayName: nextDisplayName,
    photoURL: nextPhotoURL,
    division: nextDivision,
    bio: nextBio,
    cameraViewPref: nextCameraViewPref,
    solarPref: nextSolarPref,
    appearance: nextAppearance,
  };

  saveAppearance(nextAppearance);
  await syncPublicProfileDoc(updatedProfile, false);
  return updatedProfile;
}

export async function grantExplorerXp(currentProfile, deltaXp = 25) {
  const user = auth.currentUser;
  if (!user?.uid || !currentProfile) return currentProfile;
  const delta = Math.max(1, Math.min(250, Math.round(Number(deltaXp) || 0)));
  const nextXp = Math.min(1000000, (currentProfile.xp || 0) + delta);
  const computedLevel = Math.floor(nextXp / 100) + 1;
  const nextLevel = Math.min(999, Math.max(currentProfile.level || 1, Math.min((currentProfile.level || 1) + 1, computedLevel)));

  const userPath = `users/${user.uid}`;
  const userRef = doc(db, "users", user.uid);
  try {
    await updateDoc(userRef, {
      xp: nextXp,
      level: nextLevel,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }

  const updated = {
    ...currentProfile,
    xp: nextXp,
    level: nextLevel,
  };

  if (nextLevel !== currentProfile.level) {
    await syncPublicProfileDoc(updated, false);
  }
  return updated;
}

// ─── Live Presence & Online Directory ────────────────────────────────────────

export async function updateLivePresence(profile, presencePatch = {}) {
  const user = auth.currentUser;
  if (!user?.uid || !profile) return;
  try {
    await syncPublicProfileDoc(profile, false, {
      lastSeenMs: Date.now(),
      ...presencePatch,
    });
  } catch {
    // Presence updates are best-effort; never interrupt user interaction
  }
}

const ONLINE_DIRECTORY_STALE_MS = 135_000;

export const SUPER_ADMIN_EMAILS = new Set(["gabriel.cerrejon06@gmail.com"]);

export function isSuperAdminEmail(email) {
  return SUPER_ADMIN_EMAILS.has(String(email || "").trim().toLowerCase());
}

export async function getAuthIdToken(forceRefresh = false) {
  const user = auth.currentUser;
  if (!user || typeof user.getIdToken !== "function") return null;
  try {
    return await user.getIdToken(Boolean(forceRefresh));
  } catch {
    return null;
  }
}

export function getUserRole(user, profile, rolesMap = null) {
  const email = user?.email || profile?.email || "";
  if (isSuperAdminEmail(email)) return "admin";
  const uid = user?.uid || profile?.uid || "";
  if (uid && rolesMap) {
    const mapped = typeof rolesMap.get === "function" ? rolesMap.get(uid) : rolesMap[uid];
    if (mapped === "admin" || mapped === "worker") return mapped;
    if (mapped === "user") return "user";
  }
  if (profile?.role === "admin" || profile?.role === "worker") return profile.role;
  return "user";
}

export function isAdminUser(user, profile, rolesMap = null) {
  return getUserRole(user, profile, rolesMap) === "admin";
}

export function isWorkerOrAdminUser(user, profile, rolesMap = null) {
  const role = getUserRole(user, profile, rolesMap);
  return role === "admin" || role === "worker";
}

export function subscribeUserRoles(callback) {
  const q = query(collection(db, "userRoles"), limit(120));
  return onSnapshot(
    q,
    (snap) => {
      const rolesMap = new Map();
      const moderationMap = new Map();
      snap.forEach((docSnap) => {
        const d = docSnap.data() || {};
        const uid = String(d.uid || docSnap.id);
        const role =
          d.role === "admin" ? "admin" : d.role === "worker" ? "worker" : "user";
        rolesMap.set(uid, role);
        const kickedAtMs = Number(d.kickedAtMs) || 0;
        const kickUntilMs = Number(d.kickUntilMs) || 0;
        if (kickedAtMs > 0 || kickUntilMs > 0) {
          moderationMap.set(uid, {
            uid,
            kickedAtMs,
            kickUntilMs,
            kickReason: typeof d.kickReason === "string" ? d.kickReason.trim().slice(0, 160) : "",
            kickedBy: typeof d.kickedBy === "string" ? d.kickedBy.trim().slice(0, 64) : "",
          });
        }
      });
      callback(rolesMap, moderationMap);
    },
    () => {
      callback(new Map(), new Map());
    },
  );
}

export async function setUserRoleAsAdmin(targetUid, nextRole = "user") {
  const user = auth.currentUser;
  if (!user?.uid || !targetUid) return { ok: false, error: "Sesión no válida." };
  const role =
    nextRole === "admin" ? "admin" : nextRole === "worker" ? "worker" : "user";
  try {
    await setDoc(
      doc(db, "userRoles", String(targetUid)),
      {
        uid: String(targetUid),
        role,
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );
    return { ok: true, role };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `userRoles/${targetUid}`);
    return { ok: false, error: "Sin permisos en Firestore para modificar roles." };
  }
}

export async function kickUserAsAdmin(
  targetUid,
  { reason = "", durationMinutes = 15, adminName = "" } = {},
) {
  const user = auth.currentUser;
  if (!user?.uid || !targetUid) return { ok: false, error: "Sesión no válida." };
  const cleanUid = String(targetUid).trim();
  if (cleanUid === user.uid) return { ok: false, error: "No puedes expulsarte a ti mismo." };
  const mins = Math.max(1, Math.min(1440, Math.round(Number(durationMinutes) || 15)));
  const now = Date.now();
  const kickUntilMs = now + mins * 60_000;
  const cleanReason =
    clampStr(reason, 160, "") || "Expulsado temporalmente por un administrador.";
  const cleanBy = clampStr(adminName || user.displayName || user.email || "Admin", 64, "Admin");
  try {
    await setDoc(
      doc(db, "userRoles", cleanUid),
      {
        uid: cleanUid,
        role: "user",
        kickedAtMs: now,
        kickUntilMs,
        kickReason: cleanReason,
        kickedBy: cleanBy,
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );
    // Remove their active livePresence document immediately so their avatar vanishes for all users
    try {
      await deleteDoc(doc(db, "livePresence", cleanUid));
    } catch {
      // Non-fatal if already offline
    }
    return {
      ok: true,
      kickedAtMs: now,
      kickUntilMs,
      kickReason: cleanReason,
      kickedBy: cleanBy,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `userRoles/${cleanUid}`);
    return {
      ok: false,
      error: "Sin permisos en Firestore para expulsar usuarios. Publica firestore.rules.",
    };
  }
}

export async function unkickUserAsAdmin(targetUid) {
  const user = auth.currentUser;
  if (!user?.uid || !targetUid) return { ok: false, error: "Sesión no válida." };
  const cleanUid = String(targetUid).trim();
  try {
    await setDoc(
      doc(db, "userRoles", cleanUid),
      {
        uid: cleanUid,
        role: "user",
        kickedAtMs: 0,
        kickUntilMs: 0,
        kickReason: "",
        kickedBy: "",
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );
    return { ok: true };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `userRoles/${cleanUid}`);
    return { ok: false, error: "No se pudo readmitir al usuario." };
  }
}

export function subscribeOnlineDirectory(callback) {
  const q = query(collection(db, "publicProfiles"), limit(60));
  let rawDocs = [];

  const emit = () => {
    const now = Date.now();
    const rows = rawDocs.map(({ id, data: d }) => {
      const lastSeenMs = Number(d.lastSeenMs) || 0;
      const isFreshOnline = Boolean(d.online) && lastSeenMs > 0 && now - lastSeenMs < ONLINE_DIRECTORY_STALE_MS;
      const rawRoomId = String(d.currentRoomId || "");
      const rawDeskId = String(d.currentDeskId || "");
      const rawTaskTitle = String(d.activeTaskTitle || "");
      return {
        uid: String(d.uid || id),
        handle: String(d.handle || "VAXUR"),
        division: String(d.division || "Explorer"),
        level: Number(d.level) || 1,
        topColor: String(d.topColor || "#00e599"),
        online: isFreshOnline,
        lastSeenMs,
        currentRoomId: isFreshOnline ? rawRoomId : "",
        currentDeskId: isFreshOnline ? rawDeskId : "",
        lastRoomId: rawRoomId,
        lastDeskId: rawDeskId,
        activeTaskId: isFreshOnline ? String(d.activeTaskId || "") : "",
        activeTaskKey: isFreshOnline ? String(d.activeTaskKey || "") : "",
        activeTaskTitle: isFreshOnline ? rawTaskTitle : "",
        lastTaskTitle: rawTaskTitle,
        activeTaskSource: isFreshOnline ? String(d.activeTaskSource || "") : "",
        workingSinceMs: isFreshOnline ? Number(d.workingSinceMs) || 0 : 0,
      };
    });
    rows.sort((a, b) => {
      if (a.online !== b.online) return a.online ? -1 : 1;
      if (Boolean(a.activeTaskTitle) !== Boolean(b.activeTaskTitle)) {
        return a.activeTaskTitle ? -1 : 1;
      }
      return b.lastSeenMs - a.lastSeenMs;
    });
    callback(rows);
  };

  const unsub = onSnapshot(
    q,
    (snap) => {
      rawDocs = [];
      snap.forEach((docSnap) => {
        rawDocs.push({ id: docSnap.id, data: docSnap.data() || {} });
      });
      emit();
    },
    (error) => {
      console.warn("Online directory subscription error:", error?.message || error);
    },
  );

  const sweepTimer = setInterval(() => {
    if (rawDocs.length > 0) emit();
  }, 12_000);

  return () => {
    clearInterval(sweepTimer);
    unsub();
  };
}

// ─── Friends & Friend Requests ───────────────────────────────────────────────

export function buildPairId(uidA, uidB) {
  return [String(uidA), String(uidB)].sort().join("_");
}

export function subscribeFriendsAndRequests(uid, callback) {
  if (!uid) return () => {};
  let friendships = [];
  let incoming = [];
  let outgoing = [];

  const emit = () => {
    callback({
      friendships: [...friendships],
      incoming: incoming.filter((r) => r.status === "pending"),
      outgoing: outgoing.filter((r) => r.status === "pending"),
    });
  };

  const unsubFriends = onSnapshot(
    query(collection(db, "friendships"), where("users", "array-contains", uid), limit(60)),
    (snap) => {
      friendships = [];
      snap.forEach((d) => {
        const data = d.data() || {};
        const users = Array.isArray(data.users) ? data.users : [];
        const friendUid = users.find((u) => u !== uid) || "";
        if (!friendUid) return;
        const handles = Array.isArray(data.handles) ? data.handles : [];
        const friendIdx = users.indexOf(friendUid);
        friendships.push({
          pairId: d.id,
          friendUid,
          friendHandle: String(handles[friendIdx] || "Miembro VAXUR"),
        });
      });
      emit();
    },
    (err) => console.warn("Friendships listener error:", err?.message || err),
  );

  const unsubIncoming = onSnapshot(
    query(collection(db, "friendRequests"), where("toUid", "==", uid), limit(50)),
    (snap) => {
      incoming = [];
      snap.forEach((d) => {
        incoming.push({ id: d.id, ...(d.data() || {}) });
      });
      emit();
    },
    (err) => console.warn("Incoming requests listener error:", err?.message || err),
  );

  const unsubOutgoing = onSnapshot(
    query(collection(db, "friendRequests"), where("fromUid", "==", uid), limit(50)),
    (snap) => {
      outgoing = [];
      snap.forEach((d) => {
        outgoing.push({ id: d.id, ...(d.data() || {}) });
      });
      emit();
    },
    (err) => console.warn("Outgoing requests listener error:", err?.message || err),
  );

  return () => {
    unsubFriends();
    unsubIncoming();
    unsubOutgoing();
  };
}

export async function sendFriendRequest(myProfile, targetProfile) {
  const user = auth.currentUser;
  if (!user?.uid || !myProfile || !targetProfile?.uid || targetProfile.uid === user.uid) {
    return { ok: false, error: "Usuario no válido." };
  }
  const targetUid = String(targetProfile.uid);
  const reqId = `${user.uid}_${targetUid}`;
  const reverseId = `${targetUid}_${user.uid}`;
  const pairId = buildPairId(user.uid, targetUid);
  const path = `friendRequests/${reqId}`;
  const ref = doc(db, "friendRequests", reqId);
  const fromHandle = clampStr(myProfile.appearance?.name || myProfile.displayName || "VAXUR", 24, "VAXUR") || "VAXUR";
  const toHandle = clampStr(targetProfile.handle || "Miembro", 24, "Miembro") || "Miembro";

  try {
    // 1. Already friends?
    try {
      const existingFriend = await getDoc(doc(db, "friendships", pairId));
      if (existingFriend.exists()) {
        return { ok: true, alreadyFriends: true };
      }
    } catch {
      // ignore existence probe errors if rules are older
    }

    // 2. If target already sent us a pending request, accept it automatically!
    try {
      const revSnap = await getDoc(doc(db, "friendRequests", reverseId));
      if (revSnap.exists() && revSnap.data()?.status === "pending") {
        const acceptRes = await respondFriendRequest({ id: revSnap.id, ...(revSnap.data() || {}) }, true);
        if (acceptRes?.ok) {
          return { ok: true, autoAccepted: true };
        }
      }
    } catch {
      // ignore reverse probe errors
    }

    // 3. Check if our outgoing request doc already exists (e.g. previously declined or unfriended)
    let existingOut = null;
    try {
      const outSnap = await getDoc(ref);
      if (outSnap.exists()) existingOut = outSnap.data() || {};
    } catch {
      // ignore probe error
    }

    if (existingOut) {
      if (existingOut.status === "pending") {
        return { ok: true, alreadyPending: true };
      }
      // Remove stale declined/accepted request so create rule applies cleanly
      try {
        await deleteDoc(ref);
      } catch {
        // fallback: try updating declined -> pending
        if (existingOut.status === "declined") {
          await updateDoc(ref, {
            status: "pending",
            updatedAt: serverTimestamp(),
          });
          return { ok: true };
        }
      }
    }

    await setDoc(ref, {
      fromUid: user.uid,
      fromHandle,
      toUid: targetUid,
      toHandle,
      status: "pending",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { ok: true };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
    const msg =
      error?.code === "permission-denied"
        ? "Permiso denegado en Firestore. Publica las reglas actualizadas."
        : "No se pudo enviar la solicitud.";
    return { ok: false, error: msg };
  }
}

export async function respondFriendRequest(req, accept) {
  const user = auth.currentUser;
  if (!user?.uid || !req?.id) return { ok: false, error: "Solicitud no válida." };
  const reqRef = doc(db, "friendRequests", req.id);
  const nextStatus = accept ? "accepted" : "declined";
  try {
    if (accept) {
      const sortedUids = [String(req.fromUid), String(req.toUid)].sort();
      const pairId = `${sortedUids[0]}_${sortedUids[1]}`;
      const friendRef = doc(db, "friendships", pairId);
      let alreadyFriend = false;
      try {
        const fSnap = await getDoc(friendRef);
        alreadyFriend = fSnap.exists();
      } catch {
        // proceed to create
      }
      if (!alreadyFriend) {
        await setDoc(friendRef, {
          uidA: sortedUids[0],
          uidB: sortedUids[1],
          users: [sortedUids[0], sortedUids[1]],
          createdAt: serverTimestamp(),
        });
      }
    }

    try {
      await updateDoc(reqRef, {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
    } catch (updErr) {
      // If friendship was created or request was already handled, clean up the request doc
      if (accept) {
        try {
          await deleteDoc(reqRef);
        } catch {
          throw updErr;
        }
      } else {
        throw updErr;
      }
    }

    if (accept && req.fromUid) {
      const reverseRef = doc(db, "friendRequests", `${user.uid}_${req.fromUid}`);
      void deleteDoc(reverseRef).catch(() => {});
    }

    return { ok: true };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `friendRequests/${req.id}`);
    const msg =
      error?.code === "permission-denied"
        ? "Permiso denegado en Firestore. Publica firestore.rules en Firebase."
        : "No se pudo procesar la solicitud.";
    return { ok: false, error: msg };
  }
}

export async function cancelFriendRequest(requestId) {
  if (!requestId) return;
  try {
    await deleteDoc(doc(db, "friendRequests", requestId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `friendRequests/${requestId}`);
  }
}

export async function removeFriendship(pairId) {
  if (!pairId) return;
  try {
    await deleteDoc(doc(db, "friendships", pairId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `friendships/${pairId}`);
  }
}

// ─── Work Tasks (GitHub + Linear + Firestore Desk Coordination) ──────────────

export function subscribeOfficeTasks(officeId, callback) {
  if (!officeId) return () => {};
  const q = query(
    collection(db, "workTasks"),
    where("officeId", "==", officeId),
    limit(80),
  );
  return onSnapshot(
    q,
    (snap) => {
      const tasks = [];
      snap.forEach((d) => {
        tasks.push({ id: d.id, ...(d.data() || {}) });
      });
      tasks.sort((a, b) => (Number(b.totalSeconds) || 0) - (Number(a.totalSeconds) || 0));
      callback(tasks);
    },
    (err) => console.warn("Office tasks listener error:", err?.message || err),
  );
}

export async function upsertWorkTask({
  taskId,
  officeId,
  deskId = "",
  source = "firestore",
  externalKey = "",
  title,
  repo = "",
  githubUrl = "",
  linearId = "",
  linearUrl = "",
  status = "in_progress",
}) {
  const user = auth.currentUser;
  if (!user?.uid || !officeId || !title) return null;

  const cleanSource = ["github", "linear", "firestore"].includes(source) ? source : "firestore";
  const cleanStatus = ["todo", "in_progress", "done"].includes(status) ? status : "in_progress";
  const safeId =
    clampStr(taskId || "", 80, "") ||
    `t-${officeId.replace(/[^a-z0-9]/gi, "").slice(-6)}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const ref = doc(db, "workTasks", safeId);
  const path = `workTasks/${safeId}`;

  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        officeId: clampStr(officeId, 48, "c-vaxur-studio"),
        deskId: clampStr(deskId, 64, ""),
        status: cleanStatus,
        title: clampStr(title, 140, "Tarea"),
        externalKey: clampStr(externalKey || existing.data()?.externalKey || "VXR", 48, "VXR"),
        source: cleanSource,
        githubRepo: clampStr(repo, 120, ""),
        githubUrl: clampStr(githubUrl, 320, ""),
        linearId: clampStr(linearId, 48, ""),
        linearUrl: clampStr(linearUrl, 320, ""),
        assignedByUid: user.uid,
        updatedAt: serverTimestamp(),
      });
      return { id: safeId, ...existing.data(), deskId: clampStr(deskId, 64, ""), status: cleanStatus };
    }
    const payload = {
      officeId: clampStr(officeId, 48, "c-vaxur-studio"),
      deskId: clampStr(deskId, 64, ""),
      source: cleanSource,
      externalKey: clampStr(externalKey || safeId.slice(0, 12).toUpperCase(), 48, "VXR"),
      title: clampStr(title, 140, "Tarea VAXUR"),
      githubRepo: clampStr(repo, 120, ""),
      githubUrl: clampStr(githubUrl, 320, ""),
      linearId: clampStr(linearId, 48, ""),
      linearUrl: clampStr(linearUrl, 320, ""),
      status: cleanStatus,
      totalSeconds: 0,
      assignedByUid: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, payload);
    return { id: safeId, ...payload };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
    return null;
  }
}

export async function addTaskTrackedSeconds(taskId, deltaSeconds) {
  const delta = Math.max(0, Math.min(86400, Math.round(Number(deltaSeconds) || 0)));
  if (!taskId || delta <= 0) return;
  try {
    await updateDoc(doc(db, "workTasks", taskId), {
      totalSeconds: increment(delta),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Best effort if task was external-only
  }
}

// ─── Work Sessions (Seated Time Tracking persisted to Profile Activity) ──────

export async function startWorkSession({
  officeId,
  deskId,
  taskId,
  taskKey,
  taskTitle,
  source = "firestore",
}) {
  const user = auth.currentUser;
  if (!user?.uid || !officeId || !deskId || !taskId || !taskTitle) return null;
  const sessionId = `ws-${user.uid.slice(0, 8)}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const now = Date.now();
  const cleanSource = ["github", "linear", "firestore"].includes(source) ? source : "firestore";
  const payload = {
    uid: user.uid,
    officeId: clampStr(officeId, 48, "c-vaxur-studio"),
    deskId: clampStr(deskId, 64, "desk"),
    taskId: clampStr(taskId, 128, "task"),
    taskKey: clampStr(taskKey || "VXR", 48, "VXR"),
    taskTitle: clampStr(taskTitle, 140, "Tarea VAXUR"),
    source: cleanSource,
    startedAtMs: now,
    endedAtMs: now,
    durationSec: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, "workSessions", sessionId), payload);
    return { id: sessionId, ...payload };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `workSessions/${sessionId}`);
    return null;
  }
}

export async function updateWorkSessionProgress(sessionId, durationSec, endedAtMs = Date.now()) {
  if (!sessionId) return;
  const safeDur = Math.max(0, Math.min(86400, Math.round(Number(durationSec) || 0)));
  try {
    await updateDoc(doc(db, "workSessions", sessionId), {
      durationSec: safeDur,
      endedAtMs: Math.max(0, Math.trunc(endedAtMs)),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Best-effort heartbeat
  }
}

export async function fetchMyWorkSessions(uid) {
  if (!uid) return [];
  const q = query(collection(db, "workSessions"), where("uid", "==", uid), limit(60));
  try {
    const snap = await getDocs(q);
    const rows = [];
    snap.forEach((d) => {
      rows.push({ id: d.id, ...(d.data() || {}) });
    });
    rows.sort((a, b) => (Number(b.startedAtMs) || 0) - (Number(a.startedAtMs) || 0));
    return rows;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, "workSessions");
    return [];
  }
}

// ─── Real-Time Map Presence & Office Voice Signaling (Firestore Transport) ───

export const LIVE_ONLINE_STALE_MS = 70_000;
export const GENERAL_CHAT_DEFAULT_RETENTION_DAYS = 7;
const MS_PER_DAY = 24 * 60 * 60 * 1000;
const OFFLINE_GHOST_MAX_AGE_MS = 7 * MS_PER_DAY;

const VALID_MP_ANIMS = new Set(["idle", "walk", "run", "crouch", "jump", "ride", "sit", "wave", "grabbed"]);
const VALID_MP_EMOTES = new Set(["", "wave", "jump", "cheer"]);
const VALID_OFFICE_IDS = new Set([
  "c-vaxur-studio",
  "c-vaxur-ai",
  "c-vaxur-innova",
  "c-vaxur-numbers",
]);

function clampFinite(val, min, max, scale, fallback = 0) {
  if (typeof val !== "number" || !Number.isFinite(val)) return fallback;
  const c = Math.max(min, Math.min(max, val));
  return Math.round(c * scale) / scale;
}

function detectClientDeviceLabel() {
  try {
    const coarse = typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)")?.matches;
    const ua = typeof navigator !== "undefined" ? navigator.userAgent || "" : "";
    if (coarse || /Android|iPhone|iPad|iPod|Mobile/i.test(ua)) return "Móvil";
  } catch {
    // ignore
  }
  return "Escritorio";
}

export async function publishLiveMapPresence({
  profile,
  pose,
  appearance,
  voiceState,
  chatText = "",
  chatAtMs = 0,
  emoteKind = "",
  emoteAtMs = 0,
  overrideUpdatedAtMs = null,
}) {
  const user = auth.currentUser;
  if (!user?.uid) return false;

  const cleanApp = sanitizeStrictAppearance(
    appearance || profile?.appearance || {},
    profile?.displayName || "VAXUR",
  );
  const name = clampStr(cleanApp.name || profile?.displayName || "VAXUR", 24, "VAXUR");
  const division = normalizeDivision(profile?.division);
  const level = Math.max(1, Math.min(999, Math.trunc(Number(profile?.level) || 1)));
  const anim = VALID_MP_ANIMS.has(pose?.anim) ? pose.anim : "idle";
  const emote = VALID_MP_EMOTES.has(emoteKind) ? emoteKind : "";
  const updatedAtMs =
    typeof overrideUpdatedAtMs === "number" && Number.isFinite(overrideUpdatedAtMs) && overrideUpdatedAtMs > 0
      ? Math.trunc(overrideUpdatedAtMs)
      : Date.now();

  const payload = {
    uid: user.uid,
    name,
    division,
    level,
    appearance: cleanApp,
    mode: pose?.mode === "aerial" ? "aerial" : "walk",
    x: clampFinite(pose?.x, -260, 260, 1000, 0),
    y: clampFinite(pose?.y, -20, 600, 1000, 0),
    z: clampFinite(pose?.z, -260, 260, 1000, 0),
    yaw: clampFinite(pose?.yaw, -6.3, 6.3, 1000, 0),
    pitch: clampFinite(pose?.pitch, -1.6, 1.6, 1000, 0),
    vx: clampFinite(pose?.vx, -45, 45, 100, 0),
    vz: clampFinite(pose?.vz, -45, 45, 100, 0),
    anim,
    ride: typeof pose?.ride === "string" ? clampStr(pose.ride, 48, "") : "",
    seat: Math.max(0, Math.min(3, Math.trunc(Number(pose?.seat) || 0))),
    room: typeof pose?.room === "string" ? clampStr(pose.room, 48, "") : "",
    voiceMuted: Boolean(voiceState?.muted),
    voiceDeafened: Boolean(voiceState?.deafened),
    voiceSpeaking: Boolean(voiceState?.speaking),
    chatText: clampStr(chatText, 140, ""),
    chatAtMs: Math.max(0, Math.trunc(Number(chatAtMs) || 0)),
    emoteKind: emote,
    emoteAtMs: Math.max(0, Math.trunc(Number(emoteAtMs) || 0)),
    updatedAtMs,
  };

  try {
    await setDoc(doc(db, "livePresence", user.uid), payload);
    return true;
  } catch (err) {
    // Graceful compatibility if older firestore.rules are still active before deploy
    if (err?.code === "permission-denied" && (payload.anim === "grabbed" || Math.abs(payload.vx) > 28 || Math.abs(payload.vz) > 28)) {
      try {
        await setDoc(doc(db, "livePresence", user.uid), {
          ...payload,
          anim: payload.anim === "grabbed" ? "jump" : payload.anim,
          vx: clampFinite(payload.vx, -25, 25, 100, 0),
          vz: clampFinite(payload.vz, -25, 25, 100, 0),
        });
        return true;
      } catch {
        // fall through
      }
    }
    console.warn("livePresence publish skipped:", err?.message || err);
    return false;
  }
}

export async function clearLiveMapPresence(uid) {
  const targetUid = uid || auth.currentUser?.uid;
  if (!targetUid) return;
  try {
    await deleteDoc(doc(db, "livePresence", targetUid));
  } catch {
    // Non-fatal on unload
  }
}

export function subscribeLiveMapPresence(myUid, onPeers, onError, options = {}) {
  const scopeRoom =
    typeof options?.scopeRoom === "string" ? clampStr(options.scopeRoom, 48, "") : null;
  const q =
    scopeRoom !== null
      ? query(collection(db, "livePresence"), where("room", "==", scopeRoom), limit(60))
      : query(collection(db, "livePresence"), limit(60));
  return onSnapshot(
    q,
    (snap) => {
      const now = Date.now();
      const peers = [];
      snap.forEach((d) => {
        const data = d.data();
        if (!data || !data.uid || data.uid === myUid) return;
        const updatedAtMs = Number(data.updatedAtMs) || 0;
        if (updatedAtMs <= 0 || now - updatedAtMs > OFFLINE_GHOST_MAX_AGE_MS) return;
        peers.push({
          ...data,
          id: String(data.uid),
          uid: String(data.uid),
          ride: data.ride || null,
          room: data.room || null,
          isOffline: now - updatedAtMs > LIVE_ONLINE_STALE_MS,
        });
      });
      onPeers?.(peers);
    },
    (err) => {
      console.warn("livePresence subscription error:", err?.message || err);
      onError?.(err);
    },
  );
}

/**
 * Subscribes to ALL livePresence documents (including self) with a periodic
 * staleness sweep so the Admin Server Panel & Online Registry always show the
 * exact real-time list of active users and their locations/states.
 */
export function subscribeLivePresenceMonitor(callback, onError) {
  const q = query(collection(db, "livePresence"), limit(60));
  let rawEntries = [];

  const emit = () => {
    const now = Date.now();
    const list = [];
    for (const d of rawEntries) {
      const updatedAtMs = Number(d.updatedAtMs) || 0;
      const ageMs = updatedAtMs > 0 ? Math.max(0, now - updatedAtMs) : Infinity;
      const isOnline = updatedAtMs > 0 && ageMs <= LIVE_ONLINE_STALE_MS;
      list.push({
        uid: String(d.uid),
        name: String(d.name || "Miembro HQ"),
        division: String(d.division || "Explorer"),
        room: String(d.room || ""),
        anim: String(d.anim || "idle"),
        mode: String(d.mode || "walk"),
        x: Number(d.x) || 0,
        y: Number(d.y) || 0,
        z: Number(d.z) || 0,
        voiceSpeaking: Boolean(d.voiceSpeaking),
        voiceMuted: Boolean(d.voiceMuted),
        updatedAtMs,
        ageMs,
        isOnline,
      });
    }
    list.sort((a, b) => {
      if (a.isOnline !== b.isOnline) return a.isOnline ? -1 : 1;
      return b.updatedAtMs - a.updatedAtMs;
    });
    callback?.(list);
  };

  const unsub = onSnapshot(
    q,
    (snap) => {
      rawEntries = [];
      snap.forEach((docSnap) => {
        const data = docSnap.data();
        if (data && data.uid) rawEntries.push(data);
      });
      emit();
    },
    (err) => {
      console.warn("livePresence monitor error:", err?.message || err);
      onError?.(err);
    },
  );

  const sweepTimer = setInterval(() => {
    if (rawEntries.length > 0) emit();
  }, 8_000);

  return () => {
    clearInterval(sweepTimer);
    unsub();
  };
}

// ─── Real-Time Connection Audit Log (`connectionLogs`) ───────────────────────

const VALID_CONN_EVENTS = new Set([
  "join",
  "leave",
  "room_change",
  "blocked_capacity",
  "blocked_maintenance",
]);

export async function recordConnectionEvent({
  profile,
  event = "join",
  room = "",
  onlineCount = 1,
} = {}) {
  const user = auth.currentUser;
  if (!user?.uid || !VALID_CONN_EVENTS.has(event)) return false;
  const now = Date.now();
  const logId = `cl_${now}_${user.uid.slice(0, 6)}_${Math.random().toString(36).slice(2, 6)}`;
  const handle =
    clampStr(profile?.appearance?.name || profile?.displayName || user.displayName || "VAXUR", 24, "VAXUR") ||
    "VAXUR";
  const division = normalizeDivision(profile?.division);
  try {
    await setDoc(doc(db, "connectionLogs", logId), {
      uid: user.uid,
      handle,
      division,
      event,
      room: clampStr(room || "", 48, ""),
      device: detectClientDeviceLabel(),
      onlineCount: Math.max(0, Math.min(1000, Math.trunc(Number(onlineCount) || 0))),
      createdAtMs: now,
      createdAt: serverTimestamp(),
    });
    return true;
  } catch {
    // Non-fatal if rules are pending deploy
    return false;
  }
}

export function subscribeConnectionLogs(callback, onError) {
  const q = query(collection(db, "connectionLogs"), limit(80));
  return onSnapshot(
    q,
    (snap) => {
      const logs = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data() || {};
        logs.push({
          id: docSnap.id,
          uid: String(d.uid || ""),
          handle: String(d.handle || "Miembro HQ"),
          division: String(d.division || "Explorer"),
          event: String(d.event || "join"),
          room: String(d.room || ""),
          device: String(d.device || "Escritorio"),
          onlineCount: Number(d.onlineCount) || 0,
          createdAtMs: Number(d.createdAtMs) || 0,
        });
      });
      logs.sort((a, b) => b.createdAtMs - a.createdAtMs);
      callback?.(logs.slice(0, 60));
    },
    (err) => {
      onError?.(err);
    },
  );
}

export async function pruneOldConnectionLogs(maxAgeDays = 14) {
  const cutoff = Date.now() - Math.max(1, Number(maxAgeDays) || 14) * MS_PER_DAY;
  let deleted = 0;
  try {
    const snap = await getDocs(query(collection(db, "connectionLogs"), limit(80)));
    const targets = [];
    snap.forEach((docSnap) => {
      const ts = Number(docSnap.data()?.createdAtMs) || 0;
      if (ts > 0 && ts < cutoff) targets.push(docSnap.id);
    });
    for (const id of targets) {
      try {
        await deleteDoc(doc(db, "connectionLogs", id));
        deleted += 1;
      } catch {
        // skip
      }
    }
    return { ok: true, deleted };
  } catch {
    return { ok: false, deleted: 0 };
  }
}

export async function sendFirestoreVoiceSignal({
  fromName = "",
  toUid = "",
  room,
  kind,
  payload,
}) {
  const user = auth.currentUser;
  if (!user?.uid || !VALID_OFFICE_IDS.has(room)) return false;
  const sigId = `vs-${user.uid.slice(0, 8)}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  const payloadJson = payload !== undefined ? JSON.stringify(payload).slice(0, 12000) : "";
  try {
    await setDoc(doc(db, "voiceSignals", sigId), {
      fromUid: user.uid,
      fromName: clampStr(fromName || "VAXUR", 24, "VAXUR"),
      toUid: clampStr(toUid || "", 128, ""),
      room,
      kind,
      payloadJson,
      createdAtMs: Date.now(),
    });
    return true;
  } catch (err) {
    console.warn("voiceSignal send error:", err?.message || err);
    return false;
  }
}

export function subscribeFirestoreVoiceSignals(room, myUid, sinceMs, onSignal, onError) {
  if (!room || !myUid || !VALID_OFFICE_IDS.has(room)) return () => {};
  const q = query(
    collection(db, "voiceSignals"),
    where("room", "==", room),
    limit(60),
  );
  const seenIds = new Set();
  return onSnapshot(
    q,
    (snap) => {
      snap.docChanges().forEach((change) => {
        if (change.type !== "added") return;
        const docSnap = change.doc;
        if (seenIds.has(docSnap.id)) return;
        seenIds.add(docSnap.id);

        const data = docSnap.data();
        if (!data || data.fromUid === myUid) return;
        if (Number(data.createdAtMs || 0) < sinceMs) return;
        if (data.toUid && data.toUid !== myUid) return;

        let parsedPayload;
        if (data.payloadJson) {
          try {
            parsedPayload = JSON.parse(data.payloadJson);
          } catch {
            parsedPayload = undefined;
          }
        }
        onSignal?.({
          type: "mp_voice_signal",
          from: String(data.fromUid),
          fromName: String(data.fromName || ""),
          room: String(data.room),
          kind: String(data.kind),
          ...(parsedPayload !== undefined ? { payload: parsedPayload } : {}),
        });

        if (data.toUid === myUid) {
          void deleteDoc(doc(db, "voiceSignals", docSnap.id)).catch(() => {});
        }
      });
    },
    (err) => {
      console.warn("voiceSignals subscription error:", err?.message || err);
      onError?.(err);
    },
  );
}

// ─── Internal Map/Office Chat & Direct Friend Messaging ──────────────────────

const VALID_CHAT_ROOMS = new Set([
  "global",
  "c-vaxur-studio",
  "c-vaxur-ai",
  "c-vaxur-innova",
  "c-vaxur-numbers",
]);

function normalizeChatRoom(roomId) {
  const key = String(roomId || "global");
  return VALID_CHAT_ROOMS.has(key) ? key : "global";
}

function clampRetentionDays(days) {
  const n = Math.round(Number(days));
  if (!Number.isFinite(n)) return GENERAL_CHAT_DEFAULT_RETENTION_DAYS;
  return Math.max(1, Math.min(30, n));
}

const attemptedExpiredMsgDeletes = new Set();

export async function sendRoomChatMessage(
  profile,
  roomId,
  text,
  retentionDays = GENERAL_CHAT_DEFAULT_RETENTION_DAYS,
  originPos = null,
) {
  const user = auth.currentUser;
  const cleanText = clampStr(text, 240, "");
  if (!user?.uid || !cleanText) return { ok: false, error: "Mensaje vacío." };
  const room = normalizeChatRoom(roomId);
  const fromHandle =
    clampStr(profile?.appearance?.name || profile?.displayName || user.displayName || "VAXUR", 24, "VAXUR") ||
    "VAXUR";
  const now = Date.now();
  const msgId = `rm_${now}_${Math.random().toString(36).slice(2, 8)}`;
  const baseDoc = {
    room,
    fromUid: user.uid,
    fromHandle,
    text: cleanText,
    createdAtMs: now,
    createdAt: serverTimestamp(),
  };
  const hasOrigin =
    room === "global" &&
    originPos &&
    typeof originPos.x === "number" &&
    Number.isFinite(originPos.x) &&
    typeof originPos.z === "number" &&
    Number.isFinite(originPos.z);
  const payloadWithTtl =
    room === "global"
      ? {
          ...baseDoc,
          expiresAt: Timestamp.fromMillis(now + clampRetentionDays(retentionDays) * MS_PER_DAY),
          ...(hasOrigin
            ? {
                originX: clampFinite(originPos.x, -260, 260, 100, 0),
                originZ: clampFinite(originPos.z, -260, 260, 100, 0),
              }
            : {}),
        }
      : baseDoc;

  try {
    await setDoc(doc(db, "roomMessages", msgId), payloadWithTtl);
    return { ok: true, id: msgId, createdAtMs: now };
  } catch (error) {
    // Graceful fallback if older firestore.rules (without expiresAt/originX/originZ) are still active
    if (error?.code === "permission-denied" && room === "global") {
      try {
        await setDoc(doc(db, "roomMessages", msgId), baseDoc);
        return { ok: true, id: msgId, createdAtMs: now };
      } catch (retryErr) {
        handleFirestoreError(retryErr, OperationType.CREATE, `roomMessages/${msgId}`);
        return { ok: false, error: "No se pudo enviar el mensaje." };
      }
    }
    handleFirestoreError(error, OperationType.CREATE, `roomMessages/${msgId}`);
    return { ok: false, error: "No se pudo enviar el mensaje." };
  }
}

export async function purgeExpiredGeneralChatMessages(
  retentionDays = GENERAL_CHAT_DEFAULT_RETENTION_DAYS,
) {
  const days = clampRetentionDays(retentionDays);
  const cutoffMs = Date.now() - days * MS_PER_DAY;
  try {
    const snap = await getDocs(
      query(collection(db, "roomMessages"), where("room", "==", "global"), limit(60)),
    );
    let scanned = 0;
    let activeCount = 0;
    let oldestActiveMs = 0;
    const expiredIds = [];

    snap.forEach((docSnap) => {
      scanned += 1;
      const d = docSnap.data() || {};
      const createdAtMs =
        Number(d.createdAtMs) ||
        (typeof d.createdAt?.toMillis === "function" ? d.createdAt.toMillis() : 0);
      if (createdAtMs > 0 && createdAtMs < cutoffMs) {
        expiredIds.push(docSnap.id);
      } else {
        activeCount += 1;
        if (createdAtMs > 0 && (oldestActiveMs === 0 || createdAtMs < oldestActiveMs)) {
          oldestActiveMs = createdAtMs;
        }
      }
    });

    let deletedCount = 0;
    let failedCount = 0;
    for (const id of expiredIds) {
      try {
        await deleteDoc(doc(db, "roomMessages", id));
        deletedCount += 1;
      } catch {
        failedCount += 1;
      }
    }

    return {
      ok: true,
      retentionDays: days,
      scanned,
      activeCount,
      expiredFound: expiredIds.length,
      deletedCount,
      failedCount,
      oldestActiveMs,
    };
  } catch (err) {
    return {
      ok: false,
      retentionDays: days,
      scanned: 0,
      activeCount: 0,
      expiredFound: 0,
      deletedCount: 0,
      failedCount: 0,
      oldestActiveMs: 0,
      error: err?.message || "No se pudo analizar el chat general.",
    };
  }
}

export async function inspectGeneralChatStats(retentionDays = GENERAL_CHAT_DEFAULT_RETENTION_DAYS) {
  const days = clampRetentionDays(retentionDays);
  const cutoffMs = Date.now() - days * MS_PER_DAY;
  try {
    const snap = await getDocs(
      query(collection(db, "roomMessages"), where("room", "==", "global"), limit(60)),
    );
    let activeCount = 0;
    let expiredFound = 0;
    let oldestActiveMs = 0;
    snap.forEach((docSnap) => {
      const d = docSnap.data() || {};
      const createdAtMs =
        Number(d.createdAtMs) ||
        (typeof d.createdAt?.toMillis === "function" ? d.createdAt.toMillis() : 0);
      if (createdAtMs > 0 && createdAtMs < cutoffMs) {
        expiredFound += 1;
      } else {
        activeCount += 1;
        if (createdAtMs > 0 && (oldestActiveMs === 0 || createdAtMs < oldestActiveMs)) {
          oldestActiveMs = createdAtMs;
        }
      }
    });
    return { ok: true, retentionDays: days, activeCount, expiredFound, oldestActiveMs };
  } catch {
    return { ok: false, retentionDays: days, activeCount: 0, expiredFound: 0, oldestActiveMs: 0 };
  }
}

export function subscribeRoomChatMessages(roomId, callback, options = {}) {
  const room = normalizeChatRoom(roomId);
  const retentionDays = clampRetentionDays(options?.retentionDays);
  const q = query(collection(db, "roomMessages"), where("room", "==", room), limit(60));
  return onSnapshot(
    q,
    (snap) => {
      const now = Date.now();
      const cutoffMs = room === "global" ? now - retentionDays * MS_PER_DAY : 0;
      const msgs = [];
      const expiredToDelete = [];

      snap.forEach((docSnap) => {
        const d = docSnap.data() || {};
        const createdAtMs =
          Number(d.createdAtMs) ||
          (typeof d.createdAt?.toMillis === "function" ? d.createdAt.toMillis() : 0);

        if (room === "global" && createdAtMs > 0 && createdAtMs < cutoffMs) {
          if (!attemptedExpiredMsgDeletes.has(docSnap.id)) {
            attemptedExpiredMsgDeletes.add(docSnap.id);
            expiredToDelete.push(docSnap.id);
          }
          return;
        }

        msgs.push({
          id: docSnap.id,
          room: String(d.room || room),
          fromUid: String(d.fromUid || ""),
          fromHandle: String(d.fromHandle || "VAXUR"),
          text: String(d.text || ""),
          originX: typeof d.originX === "number" && Number.isFinite(d.originX) ? d.originX : null,
          originZ: typeof d.originZ === "number" && Number.isFinite(d.originZ) ? d.originZ : null,
          createdAtMs,
        });
      });

      // Automatically clean up expired >7d general chat messages in the background
      if (expiredToDelete.length > 0) {
        for (const msgId of expiredToDelete.slice(0, 12)) {
          void deleteDoc(doc(db, "roomMessages", msgId)).catch(() => {});
        }
      }

      msgs.sort((a, b) => a.createdAtMs - b.createdAtMs);
      callback(msgs.slice(-45));
    },
    (err) => {
      console.warn("roomMessages subscription error:", err?.message || err);
    },
  );
}

export async function sendDirectChatMessage(profile, targetUid, text) {
  const user = auth.currentUser;
  const cleanText = clampStr(text, 280, "");
  const cleanTarget = String(targetUid || "");
  if (!user?.uid || !cleanTarget || cleanTarget === user.uid || !cleanText) {
    return { ok: false, error: "Mensaje no válido." };
  }
  const pairId = buildPairId(user.uid, cleanTarget);
  const users = [user.uid, cleanTarget].sort();
  const fromHandle =
    clampStr(profile?.appearance?.name || profile?.displayName || user.displayName || "VAXUR", 24, "VAXUR") ||
    "VAXUR";
  const now = Date.now();
  const msgId = `dm_${now}_${Math.random().toString(36).slice(2, 8)}`;
  try {
    await setDoc(doc(db, "directMessages", msgId), {
      pairId,
      users,
      fromUid: user.uid,
      toUid: cleanTarget,
      fromHandle,
      text: cleanText,
      createdAtMs: now,
      createdAt: serverTimestamp(),
    });
    return { ok: true, id: msgId, createdAtMs: now };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `directMessages/${msgId}`);
    return { ok: false, error: "No se pudo enviar el mensaje privado." };
  }
}

export function subscribeDirectChatMessages(myUid, callback) {
  if (!myUid) return () => {};
  const q = query(collection(db, "directMessages"), where("users", "array-contains", myUid), limit(60));
  return onSnapshot(
    q,
    (snap) => {
      const msgs = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data() || {};
        msgs.push({
          id: docSnap.id,
          pairId: String(d.pairId || ""),
          fromUid: String(d.fromUid || ""),
          toUid: String(d.toUid || ""),
          fromHandle: String(d.fromHandle || "VAXUR"),
          text: String(d.text || ""),
          createdAtMs: Number(d.createdAtMs) || 0,
        });
      });
      msgs.sort((a, b) => a.createdAtMs - b.createdAtMs);
      callback(msgs);
    },
    (err) => {
      console.warn("directMessages subscription error:", err?.message || err);
    },
  );
}

// ─── Auth Helpers ────────────────────────────────────────────────────────────

export async function signInWithGoogle() {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutUser() {
  await signOut(auth);
}

export function subscribeAuthState(callback) {
  return onAuthStateChanged(auth, async (user) => {
    if (!user) {
      callback({ ready: true, user: null, profile: null, error: null });
      return;
    }
    try {
      const profile = await ensureUserProfile(user);
      callback({ ready: true, user, profile, error: null });
    } catch (error) {
      callback({ ready: true, user, profile: buildDefaultProfile(user), error });
    }
  });
}
