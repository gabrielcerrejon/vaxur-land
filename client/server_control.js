// VAXUR HUB — Real-Time Server Control, Capacity Gate & Firestore Quota Protection Store.
// Backed by Cloud Firestore (`systemConfig/server`) with instant localStorage cache fallback
// so admins can manage capacity limits, maintenance mode, adaptive sync cadence,
// zone-scoped presence, and 7-day general chat retention in real time.

import { doc, getDoc, onSnapshot, serverTimestamp, setDoc } from "firebase/firestore";
import { db } from "./firebase_profile.js";

const STORAGE_KEY = "vaxur_hq_server_config_v2";

export const DEFAULT_SERVER_CONFIG = Object.freeze({
  maxOnlineUsers: 20,
  maintenanceMode: false,
  maintenanceMessage:
    "VAXUR HUB está en mantenimiento programado para optimizar el servidor. Vuelve en unos minutos.",
  adaptiveTickEnabled: true,
  basePoseTickMs: 420,
  busyPoseTickMs: 760,
  busyThresholdUsers: 6,
  pauseWhenHidden: true,
  zoneScopedPresence: true,
  generalChatRetentionDays: 7,
  updatedAtMs: 0,
  updatedBy: "",
});

function clampInt(val, min, max, fallback) {
  const n = Math.round(Number(val));
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function clampText(val, maxLen, fallback) {
  if (typeof val !== "string") return fallback;
  const trimmed = val.trim().slice(0, maxLen);
  return trimmed || fallback;
}

export function normalizeServerConfig(raw = null) {
  if (!raw || typeof raw !== "object") {
    return { ...DEFAULT_SERVER_CONFIG };
  }
  const basePoseTickMs = clampInt(
    raw.basePoseTickMs,
    180,
    1200,
    DEFAULT_SERVER_CONFIG.basePoseTickMs,
  );
  const busyPoseTickMs = Math.max(
    basePoseTickMs,
    clampInt(raw.busyPoseTickMs, 300, 2500, DEFAULT_SERVER_CONFIG.busyPoseTickMs),
  );
  return {
    maxOnlineUsers: clampInt(raw.maxOnlineUsers, 1, 200, DEFAULT_SERVER_CONFIG.maxOnlineUsers),
    maintenanceMode: Boolean(raw.maintenanceMode),
    maintenanceMessage: clampText(
      raw.maintenanceMessage,
      240,
      DEFAULT_SERVER_CONFIG.maintenanceMessage,
    ),
    adaptiveTickEnabled:
      raw.adaptiveTickEnabled === undefined
        ? DEFAULT_SERVER_CONFIG.adaptiveTickEnabled
        : Boolean(raw.adaptiveTickEnabled),
    basePoseTickMs,
    busyPoseTickMs,
    busyThresholdUsers: clampInt(
      raw.busyThresholdUsers,
      2,
      100,
      DEFAULT_SERVER_CONFIG.busyThresholdUsers,
    ),
    pauseWhenHidden:
      raw.pauseWhenHidden === undefined
        ? DEFAULT_SERVER_CONFIG.pauseWhenHidden
        : Boolean(raw.pauseWhenHidden),
    zoneScopedPresence:
      raw.zoneScopedPresence === undefined
        ? DEFAULT_SERVER_CONFIG.zoneScopedPresence
        : Boolean(raw.zoneScopedPresence),
    generalChatRetentionDays: clampInt(
      raw.generalChatRetentionDays,
      1,
      30,
      DEFAULT_SERVER_CONFIG.generalChatRetentionDays,
    ),
    updatedAtMs: Math.max(0, Math.trunc(Number(raw.updatedAtMs) || 0)),
    updatedBy: typeof raw.updatedBy === "string" ? raw.updatedBy.trim().slice(0, 64) : "",
  };
}

let currentConfig = { ...DEFAULT_SERVER_CONFIG };
let cloudSynced = false;
let cloudSyncError = "";

function loadCachedConfig() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    currentConfig = normalizeServerConfig(JSON.parse(raw));
  } catch {
    // ignore storage errors
  }
}

function persistCachedConfig() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(currentConfig));
  } catch {
    // ignore storage errors
  }
}

loadCachedConfig();

const listeners = new Set();

function notifyListeners() {
  const snap = getServerConfig();
  for (const fn of listeners) {
    try {
      fn(snap);
    } catch {
      // ignore subscriber errors
    }
  }
}

export function getServerConfig() {
  return { ...currentConfig };
}

export function getServerConfigSyncMeta() {
  return {
    cloudSynced,
    cloudSyncError,
  };
}

let firestoreUnsub = null;

export function startServerConfigSync({ forceRestart = false } = {}) {
  if (firestoreUnsub) {
    if (!forceRestart) return firestoreUnsub;
    try {
      firestoreUnsub();
    } catch {
      // ignore
    }
    firestoreUnsub = null;
  }
  try {
    firestoreUnsub = onSnapshot(
      doc(db, "systemConfig", "server"),
      (docSnap) => {
        cloudSynced = true;
        cloudSyncError = "";
        if (docSnap.exists()) {
          currentConfig = normalizeServerConfig(docSnap.data());
          persistCachedConfig();
          notifyListeners();
        }
      },
      (err) => {
        firestoreUnsub = null;
        cloudSynced = false;
        cloudSyncError = err?.code || err?.message || "sync-error";
        console.warn("systemConfig/server listener fallback:", err?.message || err);
        notifyListeners();
      },
    );
  } catch (err) {
    firestoreUnsub = null;
    cloudSynced = false;
    cloudSyncError = err?.message || "init-error";
  }
  return () => {
    if (firestoreUnsub) {
      firestoreUnsub();
      firestoreUnsub = null;
    }
  };
}

export async function refreshServerConfigFromCloud() {
  try {
    const docSnap = await getDoc(doc(db, "systemConfig", "server"));
    cloudSynced = true;
    cloudSyncError = "";
    if (docSnap.exists()) {
      currentConfig = normalizeServerConfig(docSnap.data());
      persistCachedConfig();
      notifyListeners();
    }
  } catch (err) {
    cloudSynced = false;
    cloudSyncError = err?.code || err?.message || "fetch-error";
    console.warn("systemConfig/server refresh fallback:", err?.message || err);
  }
  return getServerConfig();
}

export function subscribeServerConfig(callback) {
  if (typeof callback !== "function") return () => {};
  listeners.add(callback);
  callback(getServerConfig());
  return () => {
    listeners.delete(callback);
  };
}

export async function saveServerConfig(patch = {}, updatedBy = "") {
  const next = normalizeServerConfig({
    ...currentConfig,
    ...patch,
    updatedAtMs: Date.now(),
    updatedBy: updatedBy || currentConfig.updatedBy || "",
  });

  currentConfig = next;
  persistCachedConfig();
  notifyListeners();

  try {
    await setDoc(
      doc(db, "systemConfig", "server"),
      {
        ...next,
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );
    cloudSynced = true;
    cloudSyncError = "";
    notifyListeners();
    return { ok: true, config: getServerConfig(), syncedCloud: true };
  } catch (err) {
    cloudSynced = false;
    cloudSyncError = err?.code || err?.message || "permission-denied";
    notifyListeners();
    return {
      ok: true,
      config: getServerConfig(),
      syncedCloud: false,
      error:
        err?.code === "permission-denied"
          ? "Guardado localmente. Publica el nuevo firestore.rules en Firebase para sincronizarlo a todos los usuarios."
          : err?.message || "Guardado localmente.",
    };
  }
}

export function computeEffectivePoseTickMs(config, onlineCount = 1) {
  const cfg = normalizeServerConfig(config || currentConfig);
  const count = Math.max(0, Math.trunc(Number(onlineCount) || 0));
  const saverActive = cfg.adaptiveTickEnabled && count >= cfg.busyThresholdUsers;
  return {
    tickMs: saverActive ? cfg.busyPoseTickMs : cfg.basePoseTickMs,
    saverActive,
  };
}

/**
 * Estimates Firestore daily quota load under typical campus activity (Spark free tier = 50k reads/day, 20k writes/day).
 * Assumes ~18% of connected users are actively moving in any given second; seated/idle users send 1 keepalive / 10–15s.
 */
export function estimateFirestoreLoad(onlineCount = 1, config = currentConfig) {
  const cfg = normalizeServerConfig(config);
  const n = Math.max(0, Math.trunc(Number(onlineCount) || 0));
  const { tickMs, saverActive } = computeEffectivePoseTickMs(cfg, n);

  const movingUsers = n * 0.18;
  const idleUsers = n - movingUsers;
  const idleHz = saverActive ? 1 / 40 : 1 / 28;
  const writesPerSec = movingUsers * (1000 / tickMs) + idleUsers * idleHz;
  const fanout = cfg.zoneScopedPresence ? Math.max(0, (n - 1) * 0.45) : Math.max(0, n - 1);
  const readsPerSec = writesPerSec * fanout;

  const writesPerMin = Math.round(writesPerSec * 60);
  const readsPerMin = Math.round(readsPerSec * 60);

  // Minutes until exhausting Spark free daily limits if current traffic stayed constant
  const minsToSparkReadLimit = readsPerMin > 0 ? Math.round(50_000 / readsPerMin) : Infinity;
  const minsToSparkWriteLimit = writesPerMin > 0 ? Math.round(20_000 / writesPerMin) : Infinity;
  const bottleneckMins = Math.min(minsToSparkReadLimit, minsToSparkWriteLimit);

  let level = "ok";
  let label = "Óptimo";
  if (n >= cfg.maxOnlineUsers || bottleneckMins < 45) {
    level = "danger";
    label = "Crítico (Riesgo Spark)";
  } else if (saverActive || bottleneckMins < 120) {
    level = "warn";
    label = "Moderado";
  }

  return {
    onlineCount: n,
    tickMs,
    saverActive,
    writesPerMin,
    readsPerMin,
    bottleneckMins,
    level,
    label,
  };
}
