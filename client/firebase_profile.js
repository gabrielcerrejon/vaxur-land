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
  getDocFromServer,
  getDocs,
  getFirestore,
  increment,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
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
  console.error("Firestore Error: ", JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, "test", "connection"));
  } catch (error) {
    if (error instanceof Error && error.message.includes("the client is offline")) {
      console.error("Please check your Firebase configuration.");
    }
  }
}
void testConnection();

function clampStr(val, maxLen, fallback = "") {
  const s = typeof val === "string" ? val.trim() : fallback;
  return s.slice(0, maxLen);
}

function sanitizeStrictAppearance(raw, fallbackName = "") {
  const clean = sanitizeAppearance(raw || {});
  const name = clampStr(clean.name || fallbackName, 24, "");
  return {
    name,
    skin: clampStr(clean.skin, 16, "#f1c29b"),
    hairStyle: clampStr(clean.hairStyle, 24, "short"),
    hairColor: clampStr(clean.hairColor, 16, "#3a2a20"),
    hatStyle: clampStr(clean.hatStyle, 24, "none"),
    hatColor: clampStr(clean.hatColor, 16, "#10b981"),
    eyeStyle: clampStr(clean.eyeStyle, 24, "classic"),
    topStyle: clampStr(clean.topStyle, 24, "hoodie"),
    topColor: clampStr(clean.topColor, 16, "#10b981"),
    bottomStyle: clampStr(clean.bottomStyle, 24, "pants"),
    bottomColor: clampStr(clean.bottomColor, 16, "#1f2937"),
    shoeColor: clampStr(clean.shoeColor, 16, "#111827"),
    accessory: clampStr(clean.accessory, 24, "none"),
    accessoryColor: clampStr(clean.accessoryColor, 16, "#00e599"),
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
  const shortHandle = clampStr(savedLocal.name || displayName.split(/\s+/)[0] || "VAXUR", 16, "VAXUR");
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
  const appearance = sanitizeStrictAppearance(data?.appearance || base.appearance, displayName.slice(0, 16));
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

  try {
    if (isCreate) {
      await setDoc(pubRef, {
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
      });
    } else {
      const snap = await getDoc(pubRef);
      if (snap.exists()) {
        await updateDoc(pubRef, {
          handle,
          division: profile.division,
          level: profile.level,
          topColor,
          ...presenceFields,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(pubRef, {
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
        });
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

  if (snap.exists()) {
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
    nextDisplayName.slice(0, 16),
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
    handleFirestoreError(error, OperationType.UPDATE, userPath);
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

export function subscribeOnlineDirectory(callback) {
  const q = query(collection(db, "publicProfiles"), limit(60));
  return onSnapshot(
    q,
    (snap) => {
      const now = Date.now();
      const rows = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data() || {};
        const lastSeenMs = Number(d.lastSeenMs) || 0;
        const isFreshOnline = Boolean(d.online) && (lastSeenMs === 0 || now - lastSeenMs < 180_000);
        rows.push({
          uid: String(d.uid || docSnap.id),
          handle: String(d.handle || "VAXUR"),
          division: String(d.division || "Explorer"),
          level: Number(d.level) || 1,
          topColor: String(d.topColor || "#00e599"),
          online: isFreshOnline,
          lastSeenMs,
          currentRoomId: String(d.currentRoomId || ""),
          currentDeskId: String(d.currentDeskId || ""),
          activeTaskId: String(d.activeTaskId || ""),
          activeTaskKey: String(d.activeTaskKey || ""),
          activeTaskTitle: String(d.activeTaskTitle || ""),
          activeTaskSource: String(d.activeTaskSource || ""),
          workingSinceMs: Number(d.workingSinceMs) || 0,
        });
      });
      rows.sort((a, b) => {
        if (a.online !== b.online) return a.online ? -1 : 1;
        if (Boolean(a.activeTaskTitle) !== Boolean(b.activeTaskTitle)) {
          return a.activeTaskTitle ? -1 : 1;
        }
        return b.lastSeenMs - a.lastSeenMs;
      });
      callback(rows);
    },
    (error) => {
      console.warn("Online directory subscription error:", error?.message || error);
    },
  );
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
  const reqId = `${user.uid}_${targetProfile.uid}`;
  const path = `friendRequests/${reqId}`;
  const ref = doc(db, "friendRequests", reqId);
  const fromHandle = clampStr(myProfile.appearance?.name || myProfile.displayName || "VAXUR", 24, "VAXUR") || "VAXUR";
  const toHandle = clampStr(targetProfile.handle || "Miembro", 24, "Miembro") || "Miembro";

  try {
    await setDoc(ref, {
      fromUid: user.uid,
      fromHandle,
      toUid: targetProfile.uid,
      toHandle,
      status: "pending",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { ok: true };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
    return { ok: false, error: "No se pudo enviar la solicitud." };
  }
}

export async function respondFriendRequest(req, accept) {
  const user = auth.currentUser;
  if (!user?.uid || !req?.id) return { ok: false };
  const reqRef = doc(db, "friendRequests", req.id);
  const nextStatus = accept ? "accepted" : "declined";
  try {
    await updateDoc(reqRef, {
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });
    if (accept) {
      const sorted = [
        { uid: req.fromUid, handle: clampStr(req.fromHandle || "Miembro", 24, "Miembro") },
        { uid: req.toUid, handle: clampStr(req.toHandle || "Miembro", 24, "Miembro") },
      ].sort((a, b) => a.uid.localeCompare(b.uid));
      const pairId = `${sorted[0].uid}_${sorted[1].uid}`;
      await setDoc(doc(db, "friendships", pairId), {
        uidA: sorted[0].uid,
        uidB: sorted[1].uid,
        users: [sorted[0].uid, sorted[1].uid],
        createdAt: serverTimestamp(),
      });
    }
    return { ok: true };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `friendRequests/${req.id}`);
    return { ok: false };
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

const VALID_MP_ANIMS = new Set(["idle", "walk", "run", "crouch", "jump", "ride", "sit", "wave"]);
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

export async function publishLiveMapPresence({
  profile,
  pose,
  appearance,
  voiceState,
  chatText = "",
  chatAtMs = 0,
  emoteKind = "",
  emoteAtMs = 0,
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
    vx: clampFinite(pose?.vx, -25, 25, 100, 0),
    vz: clampFinite(pose?.vz, -25, 25, 100, 0),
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
    updatedAtMs: Date.now(),
  };

  try {
    await setDoc(doc(db, "livePresence", user.uid), payload);
    return true;
  } catch (err) {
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

export function subscribeLiveMapPresence(myUid, onPeers, onError) {
  const q = query(collection(db, "livePresence"), limit(60));
  return onSnapshot(
    q,
    (snap) => {
      const now = Date.now();
      const peers = [];
      snap.forEach((d) => {
        const data = d.data();
        if (!data || !data.uid || data.uid === myUid) return;
        const updatedAtMs = Number(data.updatedAtMs) || 0;
        if (updatedAtMs <= 0 || now - updatedAtMs > 45_000) return;
        peers.push({
          ...data,
          id: String(data.uid),
          uid: String(data.uid),
          ride: data.ride || null,
          room: data.room || null,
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
