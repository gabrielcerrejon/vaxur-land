// Real-time WebSocket + HTTP iframe-fallback + Cloud Firestore serverless multiplayer & voice sync client for VAXUR LAND.

import {
  clearLiveMapPresence,
  getAuthIdToken,
  LIVE_ONLINE_STALE_MS,
  publishLiveMapPresence,
  sendFirestoreVoiceSignal,
  subscribeFirestoreVoiceSignals,
  subscribeLiveMapPresence,
} from "./firebase_profile.js";
import { computeEffectivePoseTickMs, normalizeServerConfig } from "./server_control.js";

const PING_INTERVAL_MS = 25_000;
const POSE_TICK_MS = 95;
const FIRESTORE_POSE_TICK_MS = 420;
const FIRESTORE_KEEPALIVE_MS = 28_000;
const FIRESTORE_STALE_PEER_MS = LIVE_ONLINE_STALE_MS;
const HTTP_POLL_INTERVAL_MS = 220;
const WS_OPEN_TIMEOUT_MS = 2_400;
const WS_UPGRADE_RETRY_MS = 28_000;
const POSE_KEEPALIVE_MS = 4_500;
const POS_DELTA_THRESHOLD = 0.015;
const ANGLE_DELTA_THRESHOLD = 0.025;
const FIRESTORE_POS_DELTA_THRESHOLD = 0.08;
const FIRESTORE_ANGLE_DELTA_THRESHOLD = 0.08;
const RECONNECT_MIN_MS = 1_500;
const RECONNECT_MAX_MS = 12_000;
const RECONNECT_BACKOFF_FACTOR = 1.8;
const PROFILE_MIN_INTERVAL_MS = 210;
const EMOTE_MIN_INTERVAL_MS = 260;
const CHAT_MIN_INTERVAL_MS = 500;

const APPEARANCE_KEYS = [
  "skin",
  "hairStyle",
  "hairColor",
  "hatStyle",
  "hatColor",
  "eyeStyle",
  "accessory",
  "accessoryColor",
  "topStyle",
  "topColor",
  "bottomStyle",
  "bottomColor",
  "shoeColor",
];

const VALID_ANIMS = new Set(["idle", "walk", "run", "crouch", "jump", "ride", "sit", "wave", "grabbed"]);
const VALID_EMOTES = new Set(["wave", "jump", "cheer"]);
const VALID_VOICE_SIGNALS = new Set(["offer", "answer", "ice", "voice_join", "voice_leave"]);
const RIDE_ID_RE = /^[a-zA-Z0-9_#-]+$/;
const ROOM_ID_RE = /^[a-zA-Z0-9_-]+$/;
const CONTROL_CHARS_RE = /[\u0000-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E\u2066-\u2069]/g;

function stripControlChars(str) {
  return typeof str === "string" ? str.replace(CONTROL_CHARS_RE, "") : "";
}

function clampRound(val, min, max, scale, fallback = 0) {
  if (typeof val !== "number" || !Number.isFinite(val)) return fallback;
  const clamped = Math.max(min, Math.min(max, val));
  const rounded = Math.round(clamped * scale) / scale;
  return rounded === 0 ? 0 : rounded;
}

function wrapYaw(val, fallback = 0) {
  if (typeof val !== "number" || !Number.isFinite(val)) return fallback;
  const twoPi = Math.PI * 2;
  let wrapped = ((((val + Math.PI) % twoPi) + twoPi) % twoPi) - Math.PI;
  wrapped = Math.max(-twoPi, Math.min(twoPi, wrapped));
  const rounded = Math.round(wrapped * 1000) / 1000;
  return rounded === 0 ? 0 : rounded;
}

function shortestAngleDelta(a, b) {
  const twoPi = Math.PI * 2;
  let d = (a - b) % twoPi;
  if (d > Math.PI) d -= twoPi;
  if (d < -Math.PI) d += twoPi;
  return d;
}

function sanitizeOptionalId(val, re) {
  if (val === null || val === undefined || val === "") return null;
  if (typeof val !== "string") return null;
  const cleaned = stripControlChars(val).trim().slice(0, 48);
  return cleaned && re.test(cleaned) ? cleaned : null;
}

function normalizeClientPose(raw) {
  const src = raw && typeof raw === "object" ? raw : {};
  const mode = src.mode === "aerial" ? "aerial" : "walk";
  const anim = typeof src.anim === "string" && VALID_ANIMS.has(src.anim) ? src.anim : "idle";
  const seat =
    typeof src.seat === "number" && Number.isFinite(src.seat)
      ? Math.max(0, Math.min(3, Math.trunc(src.seat)))
      : 0;

  return {
    mode,
    x: clampRound(src.x, -260, 260, 1000, 0),
    y: clampRound(src.y, -20, 600, 1000, 0),
    z: clampRound(src.z, -260, 260, 1000, 0),
    yaw: wrapYaw(src.yaw, 0),
    pitch: clampRound(src.pitch, -1.6, 1.6, 1000, 0),
    vx: clampRound(src.vx, -42, 42, 100, 0),
    vz: clampRound(src.vz, -42, 42, 100, 0),
    anim,
    ride: sanitizeOptionalId(src.ride, RIDE_ID_RE),
    seat,
    room: sanitizeOptionalId(src.room, ROOM_ID_RE),
  };
}

function normalizeClientProfile(raw) {
  if (!raw || typeof raw !== "object") {
    return { name: "", appearance: {} };
  }
  const srcAppearance =
    raw.appearance && typeof raw.appearance === "object" && !Array.isArray(raw.appearance)
      ? raw.appearance
      : raw;
  const rawName =
    typeof raw.name === "string"
      ? raw.name
      : typeof srcAppearance.name === "string"
        ? srcAppearance.name
        : "";
  const name = stripControlChars(rawName).replace(/\s+/g, " ").trim().slice(0, 16);

  const appearance = {};
  for (const key of APPEARANCE_KEYS) {
    if (typeof srcAppearance[key] === "string") {
      const cleaned = stripControlChars(srcAppearance[key]).trim().slice(0, 24);
      if (cleaned) appearance[key] = cleaned;
    }
  }
  return { name, appearance };
}

function shouldSendPoseUpdate(
  nextPose,
  prevPose,
  nowMs,
  lastSentMs,
  keepaliveMs = POSE_KEEPALIVE_MS,
  posDeltaThreshold = POS_DELTA_THRESHOLD,
  angleDeltaThreshold = ANGLE_DELTA_THRESHOLD,
) {
  if (!prevPose) return true;
  if (nowMs - lastSentMs >= keepaliveMs) return true;

  if (
    nextPose.mode !== prevPose.mode ||
    nextPose.anim !== prevPose.anim ||
    nextPose.ride !== prevPose.ride ||
    nextPose.seat !== prevPose.seat ||
    nextPose.room !== prevPose.room
  ) {
    return true;
  }

  const posDelta = Math.hypot(
    nextPose.x - prevPose.x,
    nextPose.y - prevPose.y,
    nextPose.z - prevPose.z,
  );
  if (posDelta > posDeltaThreshold) return true;

  const yawDelta = Math.abs(shortestAngleDelta(nextPose.yaw, prevPose.yaw));
  const pitchDelta = Math.abs(nextPose.pitch - prevPose.pitch);
  if (yawDelta > angleDeltaThreshold || pitchDelta > angleDeltaThreshold) {
    return true;
  }

  const prevSpeed = Math.hypot(prevPose.vx, prevPose.vz);
  const nextSpeed = Math.hypot(nextPose.vx, nextPose.vz);
  if (prevSpeed > 0.05 && nextSpeed <= 0.01) {
    return true;
  }

  if (nextPose.anim === "grabbed") {
    const velDelta = Math.hypot(nextPose.vx - prevPose.vx, nextPose.vz - prevPose.vz);
    if (velDelta > 0.6) return true;
  }

  return false;
}

export function createMultiplayerClient(options = {}) {
  const {
    multiplayerEnabled = true,
    getLocalPose,
    getLocalProfile,
    getAuthToken,
    getExtraHeaders,
    onWorldMessage,
    onWelcome,
    onPeerJoin,
    onPeerPose,
    onPeerProfile,
    onPeerEmote,
    onPeerChat,
    onPeerLeave,
    onVoiceSignal,
    onVoiceState,
    onOnlineCountChange,
  } = options;

  let ws = null;
  let wsConnectInFlight = false;
  let forceTokenRefreshOnNextConnect = false;
  let authRefreshInterval = null;
  let disposed = false;
  let selfId = null;
  let onlineCount = 0;

  // Auth identity for friend-linking, Node WS/HTTP auth & Firestore serverless multiplayer
  let authUid = "";
  let authProfile = null;
  let cachedBearerToken = "";

  // HTTP `/api/mp` fallback state when WebSocket upgrade is blocked by an iframe proxy
  let httpModeActive = false;
  let httpSessionId = null;
  let httpOutbox = [];
  let httpPollTimer = null;
  let httpPollInFlight = false;
  let wsRetryTimer = null;
  let backendUnavailable = false;

  // Cloud Firestore serverless realtime transport (when static hosting has no /ws or /api/mp)
  let firestoreModeActive = false;
  let firestoreWelcomeSent = false;
  let firestorePresenceUnsub = null;
  let firestoreSubscribedScope = null;
  let firestoreVoiceUnsub = null;
  let firestoreVoiceRoom = null;
  let activeVoiceRoomOverride = null;
  let firestorePoseTimer = null;
  let firestoreReaperTimer = null;
  let firestorePublishInFlight = false;
  let firestorePublishQueued = false;
  let firestoreLastVoiceState = { muted: false, deafened: false, speaking: false };
  let firestoreLastChat = { text: "", atMs: 0 };
  let firestoreLastEmote = { kind: "", atMs: 0 };
  let firestoreWritesThisSession = 0;
  let serverPolicy = normalizeServerConfig();
  let effectiveFirestoreTickMs = FIRESTORE_POSE_TICK_MS;
  let firestoreSaverActive = false;
  let trafficGateBlocked = false;
  const firestorePeers = new Map();
  const wsPeers = new Map();

  let reconnectTimer = null;
  let reconnectAttempts = 0;
  let pingInterval = null;
  let poseInterval = null;
  let profileFlushTimer = null;

  let lastSentPose = null;
  let lastPoseSentAt = 0;
  let lastProfileSentAt = 0;
  let lastEmoteSentAt = 0;
  let lastChatSentAt = 0;
  let latestProfileCache = null;

  async function resolveAuthToken(forceRefresh = false) {
    if (!authUid || disposed) return null;
    try {
      const fn = typeof getAuthToken === "function" ? getAuthToken : getAuthIdToken;
      const tok = await fn(Boolean(forceRefresh));
      if (typeof tok === "string" && tok.trim()) {
        cachedBearerToken = tok.trim();
        return cachedBearerToken;
      }
    } catch {
      // ignore
    }
    return null;
  }

  function upsertWsPeerSnapshot(peerObj) {
    if (!peerObj || !peerObj.id || peerObj.id === selfId) return;
    const prev = wsPeers.get(peerObj.id) || {};
    if (peerObj.uid) {
      for (const [k, existing] of wsPeers.entries()) {
        if (k !== peerObj.id && existing.uid === peerObj.uid && existing.isOffline) {
          wsPeers.delete(k);
        }
      }
    }
    wsPeers.set(peerObj.id, {
      ...prev,
      ...peerObj,
      appearance: peerObj.appearance ? { ...(prev.appearance || {}), ...peerObj.appearance } : prev.appearance,
    });
    if (wsPeers.size > 120) {
      for (const [k, existing] of wsPeers.entries()) {
        if (existing.isOffline) {
          wsPeers.delete(k);
          if (wsPeers.size <= 96) break;
        }
      }
      while (wsPeers.size > 120) {
        const oldest = wsPeers.keys().next().value;
        if (!oldest) break;
        wsPeers.delete(oldest);
      }
    }
  }

  function setOnlineCount(nextCount) {
    const clean =
      typeof nextCount === "number" && Number.isFinite(nextCount) && nextCount >= 0
        ? Math.trunc(nextCount)
        : 0;
    if (clean !== onlineCount) {
      onlineCount = clean;
      syncFirestorePoseTimerInterval();
      onOnlineCountChange?.(onlineCount);
    }
  }

  function isWsOpen() {
    return Boolean(ws && typeof WebSocket !== "undefined" && ws.readyState === WebSocket.OPEN);
  }

  function isConnected() {
    return isWsOpen() || httpModeActive || firestoreModeActive;
  }

  function queueHttpEvent(payload) {
    if (!payload || typeof payload !== "object") return false;
    if (payload.t === "pose") {
      const idx = httpOutbox.findIndex((e) => e.t === "pose");
      if (idx >= 0) {
        httpOutbox[idx] = payload;
        return true;
      }
    } else if (payload.t === "hello") {
      httpOutbox = httpOutbox.filter((e) => e.t !== "hello" && e.t !== "pose");
    }
    if (httpOutbox.length < 24) {
      httpOutbox.push(payload);
    }
    return true;
  }

  function safeSendJson(payload) {
    if (isWsOpen()) {
      try {
        ws.send(JSON.stringify(payload));
        return true;
      } catch {
        return false;
      }
    }
    if (httpModeActive) {
      return queueHttpEvent(payload);
    }
    return false;
  }

  function resolveCurrentProfile() {
    const fromCallback = getLocalProfile?.();
    if (fromCallback && typeof fromCallback === "object") {
      return normalizeClientProfile(fromCallback);
    }
    if (latestProfileCache) {
      return latestProfileCache;
    }
    return { name: "", appearance: {} };
  }

  function resolveCurrentPose() {
    return normalizeClientPose(getLocalPose?.());
  }

  function buildAuthMeta() {
    return {
      ...(authUid ? { uid: authUid } : {}),
      ...(authProfile?.division ? { division: authProfile.division } : {}),
      ...(typeof authProfile?.level === "number" ? { level: authProfile.level } : {}),
    };
  }

  // ── Firestore Serverless Realtime Transport ────────────────────────────────

  function syncFirestoreVoiceRoomSubscription(roomId) {
    const targetRoom = roomId && ROOM_ID_RE.test(roomId) ? roomId : null;
    if (targetRoom === firestoreVoiceRoom) return;
    if (firestoreVoiceUnsub) {
      firestoreVoiceUnsub();
      firestoreVoiceUnsub = null;
    }
    firestoreVoiceRoom = targetRoom;
    if (!targetRoom || !firestoreModeActive || !authUid || disposed) return;

    const sinceMs = Date.now() - 4_000;
    firestoreVoiceUnsub = subscribeFirestoreVoiceSignals(
      targetRoom,
      authUid,
      sinceMs,
      (sigMsg) => {
        if (disposed || !firestoreModeActive) return;
        onVoiceSignal?.(sigMsg);
      },
    );
  }

  function isTabHiddenAndPaused() {
    return (
      Boolean(serverPolicy.pauseWhenHidden) &&
      typeof document !== "undefined" &&
      document.visibilityState !== "visible"
    );
  }

  function syncFirestorePoseTimerInterval() {
    const { tickMs, saverActive } = computeEffectivePoseTickMs(serverPolicy, Math.max(1, onlineCount));
    firestoreSaverActive = saverActive;
    if (tickMs === effectiveFirestoreTickMs && firestorePoseTimer !== null) return;
    effectiveFirestoreTickMs = tickMs;
    if (firestoreModeActive && !disposed) {
      if (firestorePoseTimer !== null) {
        clearInterval(firestorePoseTimer);
      }
      firestorePoseTimer = setInterval(() => {
        void publishFirestoreStateNow(false);
      }, effectiveFirestoreTickMs);
    }
  }

  function desiredPresenceScopeForRoom(roomId) {
    if (!serverPolicy.zoneScopedPresence) return null;
    return typeof roomId === "string" && ROOM_ID_RE.test(roomId) ? roomId : "";
  }

  function ensureFirestorePresenceSubscription(roomId = null) {
    if (!firestoreModeActive || !authUid || disposed) return;
    const nextScope = desiredPresenceScopeForRoom(roomId);
    if (firestorePresenceUnsub && nextScope === firestoreSubscribedScope) return;
    if (firestorePresenceUnsub) {
      firestorePresenceUnsub();
      firestorePresenceUnsub = null;
    }
    firestoreSubscribedScope = nextScope;
    firestorePresenceUnsub = subscribeLiveMapPresence(
      authUid,
      (peers) => {
        applyFirestorePeersSnapshot(peers);
      },
      () => {
        // Non-fatal; Firestore SDK retries automatically
      },
      nextScope !== null ? { scopeRoom: nextScope } : {},
    );
  }

  async function markOfflineGracefully() {
    if (!authUid || !authProfile) return false;
    const pose = resolveCurrentPose();
    const profile = resolveCurrentProfile();
    try {
      await publishLiveMapPresence({
        profile: authProfile,
        pose: { ...pose, vx: 0, vz: 0, anim: pose.anim === "sit" ? "sit" : "idle" },
        appearance: { ...profile.appearance, name: profile.name },
        voiceState: { muted: true, deafened: false, speaking: false },
        chatText: "",
        chatAtMs: 0,
        emoteKind: "",
        emoteAtMs: 0,
        overrideUpdatedAtMs: Math.max(1, Date.now() - (FIRESTORE_STALE_PEER_MS + 15_000)),
      });
      return true;
    } catch {
      return false;
    }
  }

  function setActiveVoiceRoom(roomId) {
    const clean = sanitizeOptionalId(roomId, ROOM_ID_RE);
    if (clean === activeVoiceRoomOverride) return;
    activeVoiceRoomOverride = clean;
    if (firestoreModeActive && !disposed) {
      const pose = resolveCurrentPose();
      const effectiveVoiceRoom = activeVoiceRoomOverride || pose.room;
      syncFirestoreVoiceRoomSubscription(effectiveVoiceRoom);
      ensureFirestorePresenceSubscription(effectiveVoiceRoom);
      void publishFirestoreStateNow(true);
    }
  }

  async function publishFirestoreStateNow(force = false) {
    if (disposed || !firestoreModeActive || !authUid || !multiplayerEnabled || trafficGateBlocked) {
      return false;
    }
    if (!force && isTabHiddenAndPaused()) {
      return false;
    }
    const rawPose = resolveCurrentPose();
    const effectiveVoiceRoom = activeVoiceRoomOverride || rawPose.room;
    const pose =
      effectiveVoiceRoom && !rawPose.room
        ? { ...rawPose, room: effectiveVoiceRoom }
        : rawPose;
    const now = Date.now();
    const keepaliveMs = firestoreSaverActive ? Math.max(FIRESTORE_KEEPALIVE_MS, 40_000) : FIRESTORE_KEEPALIVE_MS;
    if (
      !force &&
      !shouldSendPoseUpdate(
        pose,
        lastSentPose,
        now,
        lastPoseSentAt,
        keepaliveMs,
        FIRESTORE_POS_DELTA_THRESHOLD,
        FIRESTORE_ANGLE_DELTA_THRESHOLD,
      )
    ) {
      return false;
    }

    syncFirestoreVoiceRoomSubscription(effectiveVoiceRoom);
    ensureFirestorePresenceSubscription(effectiveVoiceRoom);

    if (firestorePublishInFlight) {
      firestorePublishQueued = true;
      return true;
    }

    firestorePublishInFlight = true;
    lastSentPose = pose;
    lastPoseSentAt = now;

    const profile = resolveCurrentProfile();
    try {
      const ok = await publishLiveMapPresence({
        profile: authProfile,
        pose,
        appearance: { ...profile.appearance, name: profile.name },
        voiceState: firestoreLastVoiceState,
        chatText: firestoreLastChat.text,
        chatAtMs: firestoreLastChat.atMs,
        emoteKind: firestoreLastEmote.kind,
        emoteAtMs: firestoreLastEmote.atMs,
      });
      if (ok) firestoreWritesThisSession += 1;
    } finally {
      firestorePublishInFlight = false;
      if (firestorePublishQueued && firestoreModeActive && !disposed) {
        firestorePublishQueued = false;
        void publishFirestoreStateNow(false);
      }
    }
    return true;
  }

  function applyFirestorePeersSnapshot(peers) {
    if (disposed || !firestoreModeActive) return;
    const now = Date.now();
    const seenIds = new Set();
    const allPeers = [];
    let onlineCountNum = 1; // local user

    for (const raw of peers) {
      if (!raw || !raw.id || raw.id === authUid) continue;
      const isOffline = now - Number(raw.updatedAtMs || 0) > FIRESTORE_STALE_PEER_MS;
      const normalized = { ...raw, isOffline };
      seenIds.add(raw.id);
      allPeers.push(normalized);
      if (!isOffline) onlineCountNum += 1;
    }

    if (!firestoreWelcomeSent) {
      firestoreWelcomeSent = true;
      selfId = authUid;
      firestorePeers.clear();
      for (const p of allPeers) {
        firestorePeers.set(p.id, {
          ...p,
          _lastChatAtMs: Number(p.chatAtMs) || 0,
          _lastEmoteAtMs: Number(p.emoteAtMs) || 0,
          _appSig: JSON.stringify(p.appearance || {}) + "|" + (p.name || ""),
        });
      }
      setOnlineCount(onlineCountNum);
      onWelcome?.({
        type: "mp_welcome",
        selfId,
        onlineCount: onlineCountNum,
        players: allPeers,
      });
      return;
    }

    setOnlineCount(onlineCountNum);

    // If a doc was explicitly deleted from Firestore, mark offline rather than vanishing
    for (const [prevId, prevPeer] of firestorePeers.entries()) {
      if (!seenIds.has(prevId) && !prevPeer.isOffline) {
        prevPeer.isOffline = true;
        onPeerPose?.({
          type: "mp_pose",
          id: prevId,
          isOffline: true,
          mode: prevPeer.mode,
          x: prevPeer.x,
          y: prevPeer.y,
          z: prevPeer.z,
          yaw: prevPeer.yaw,
          pitch: prevPeer.pitch,
          vx: 0,
          vz: 0,
          anim: prevPeer.anim === "sit" ? "sit" : "idle",
          ride: null,
          seat: 0,
          room: prevPeer.room,
        });
      }
    }

    for (const p of allPeers) {
      const prev = firestorePeers.get(p.id);
      const appSig = JSON.stringify(p.appearance || {}) + "|" + (p.name || "");
      const chatAtMs = Number(p.chatAtMs) || 0;
      const emoteAtMs = Number(p.emoteAtMs) || 0;

      if (!prev) {
        firestorePeers.set(p.id, {
          ...p,
          _lastChatAtMs: chatAtMs,
          _lastEmoteAtMs: emoteAtMs,
          _appSig: appSig,
        });
        onPeerJoin?.(p, { type: "mp_join", onlineCount: onlineCountNum, player: p });
        if (!p.isOffline && chatAtMs > 0 && now - chatAtMs < 6_500 && p.chatText) {
          onPeerChat?.({
            id: p.id,
            uid: p.uid,
            name: p.name,
            text: p.chatText,
            room: p.room,
            x: p.x,
            z: p.z,
            ts: chatAtMs,
          });
        }
        continue;
      }

      if (
        appSig !== prev._appSig ||
        p.division !== prev.division ||
        p.level !== prev.level ||
        p.isOffline !== prev.isOffline
      ) {
        onPeerProfile?.({
          id: p.id,
          uid: p.uid,
          name: p.name,
          division: p.division,
          level: p.level,
          isOffline: p.isOffline,
          appearance: p.appearance,
        });
      }

      if (
        p.x !== prev.x ||
        p.y !== prev.y ||
        p.z !== prev.z ||
        p.yaw !== prev.yaw ||
        p.pitch !== prev.pitch ||
        p.anim !== prev.anim ||
        p.mode !== prev.mode ||
        p.room !== prev.room ||
        p.ride !== prev.ride ||
        p.seat !== prev.seat ||
        p.isOffline !== prev.isOffline
      ) {
        onPeerPose?.({
          type: "mp_pose",
          id: p.id,
          isOffline: p.isOffline,
          mode: p.mode,
          x: p.x,
          y: p.y,
          z: p.z,
          yaw: p.yaw,
          pitch: p.pitch,
          vx: p.isOffline ? 0 : p.vx,
          vz: p.isOffline ? 0 : p.vz,
          anim: p.isOffline ? (p.anim === "sit" ? "sit" : "idle") : p.anim,
          ride: p.isOffline ? null : p.ride,
          seat: p.seat,
          room: p.room,
        });
      }

      if (!p.isOffline && emoteAtMs > prev._lastEmoteAtMs && p.emoteKind) {
        onPeerEmote?.({ id: p.id, kind: p.emoteKind });
      }

      if (!p.isOffline && chatAtMs > prev._lastChatAtMs && p.chatText) {
        onPeerChat?.({
          id: p.id,
          uid: p.uid,
          name: p.name,
          text: p.chatText,
          room: p.room,
          x: p.x,
          z: p.z,
          ts: chatAtMs,
        });
      }

      if (
        !p.isOffline &&
        p.room &&
        p.room === firestoreVoiceRoom &&
        (p.voiceMuted !== prev.voiceMuted ||
          p.voiceDeafened !== prev.voiceDeafened ||
          p.voiceSpeaking !== prev.voiceSpeaking)
      ) {
        onVoiceState?.({
          id: p.id,
          name: p.name,
          room: p.room,
          muted: Boolean(p.voiceMuted),
          deafened: Boolean(p.voiceDeafened),
          speaking: Boolean(p.voiceSpeaking),
        });
      }

      firestorePeers.set(p.id, {
        ...p,
        _lastChatAtMs: Math.max(prev._lastChatAtMs, chatAtMs),
        _lastEmoteAtMs: Math.max(prev._lastEmoteAtMs, emoteAtMs),
        _appSig: appSig,
      });
    }
  }

  function stopFirestoreTransport(markOffline = false) {
    // Preserve last livePresence document in Firestore so offline users remain visible as translucent ghosts,
    // while immediately marking updatedAtMs stale so the online counter drops right away!
    if (markOffline && firestoreModeActive && authUid) {
      void markOfflineGracefully();
    }
    firestoreModeActive = false;
    firestoreWelcomeSent = false;
    firestoreSubscribedScope = null;
    if (firestorePresenceUnsub) {
      firestorePresenceUnsub();
      firestorePresenceUnsub = null;
    }
    if (firestoreVoiceUnsub) {
      firestoreVoiceUnsub();
      firestoreVoiceUnsub = null;
    }
    firestoreVoiceRoom = null;
    if (firestorePoseTimer !== null) {
      clearInterval(firestorePoseTimer);
      firestorePoseTimer = null;
    }
    if (firestoreReaperTimer !== null) {
      clearInterval(firestoreReaperTimer);
      firestoreReaperTimer = null;
    }
    firestorePeers.clear();
  }

  function startFirestoreTransport() {
    if (disposed || !multiplayerEnabled || isWsOpen() || httpModeActive || trafficGateBlocked) return;
    if (firestoreModeActive) return;
    if (!authUid) {
      // Wait for Google Sign-In before opening Firestore listeners
      return;
    }

    firestoreModeActive = true;
    firestoreWelcomeSent = false;
    firestoreSubscribedScope = null;
    selfId = authUid;
    lastSentPose = null;
    lastPoseSentAt = 0;
    setOnlineCount(1);

    const initPose = resolveCurrentPose();
    const initRoom = activeVoiceRoomOverride || initPose.room;
    ensureFirestorePresenceSubscription(initRoom);
    syncFirestoreVoiceRoomSubscription(initRoom);

    void publishFirestoreStateNow(true);
    syncFirestorePoseTimerInterval();

    firestoreReaperTimer = setInterval(() => {
      if (!firestoreModeActive || disposed) return;
      const now = Date.now();
      let changed = false;
      let onlineNum = 1;
      for (const [id, peer] of firestorePeers.entries()) {
        const shouldBeOffline = now - Number(peer.updatedAtMs || 0) > FIRESTORE_STALE_PEER_MS;
        if (!shouldBeOffline) onlineNum += 1;
        if (shouldBeOffline && !peer.isOffline) {
          peer.isOffline = true;
          changed = true;
          onPeerPose?.({
            type: "mp_pose",
            id,
            isOffline: true,
            mode: peer.mode,
            x: peer.x,
            y: peer.y,
            z: peer.z,
            yaw: peer.yaw,
            pitch: peer.pitch,
            vx: 0,
            vz: 0,
            anim: peer.anim === "sit" ? "sit" : "idle",
            ride: null,
            seat: 0,
            room: peer.room,
          });
        }
      }
      if (changed) {
        setOnlineCount(onlineNum);
      }
    }, 5_000);
  }

  // ── WS / HTTP Protocol Actions ─────────────────────────────────────────────

  function sendHello() {
    if (!multiplayerEnabled || !isConnected()) return false;
    if (firestoreModeActive) {
      void publishFirestoreStateNow(true);
      return true;
    }
    const profile = resolveCurrentProfile();
    const pose = resolveCurrentPose();
    const ok = safeSendJson({
      t: "hello",
      ...buildAuthMeta(),
      name: profile.name,
      appearance: profile.appearance,
      ...pose,
    });
    if (ok) {
      lastSentPose = pose;
      lastPoseSentAt = Date.now();
      lastProfileSentAt = lastPoseSentAt;
    }
    return ok;
  }

  function syncPoseTick(force = false) {
    if (!multiplayerEnabled || !isConnected()) return false;
    if (firestoreModeActive) {
      return publishFirestoreStateNow(force);
    }
    const rawPose = getLocalPose?.();
    if (!rawPose && !force) return false;

    const now = Date.now();
    const nextPose = normalizeClientPose(rawPose);
    if (!force && !shouldSendPoseUpdate(nextPose, lastSentPose, now, lastPoseSentAt)) {
      return false;
    }

    const ok = safeSendJson({
      t: "pose",
      ...nextPose,
    });
    if (ok) {
      lastSentPose = nextPose;
      lastPoseSentAt = now;
    }
    return ok;
  }

  function flushCachedProfile() {
    profileFlushTimer = null;
    if (!multiplayerEnabled || !isConnected() || !latestProfileCache) return false;
    if (firestoreModeActive) {
      lastProfileSentAt = Date.now();
      void publishFirestoreStateNow(true);
      return true;
    }
    const now = Date.now();
    const ok = safeSendJson({
      t: "profile",
      ...buildAuthMeta(),
      name: latestProfileCache.name,
      appearance: latestProfileCache.appearance,
    });
    if (ok) {
      lastProfileSentAt = now;
    }
    return ok;
  }

  function sendProfile(profile) {
    const normalized = normalizeClientProfile(profile ?? getLocalProfile?.());
    latestProfileCache = normalized;
    if (!multiplayerEnabled || !isConnected()) return false;
    if (firestoreModeActive) {
      void publishFirestoreStateNow(true);
      return true;
    }

    const now = Date.now();
    const elapsed = now - lastProfileSentAt;
    if (elapsed >= PROFILE_MIN_INTERVAL_MS) {
      if (profileFlushTimer !== null) {
        clearTimeout(profileFlushTimer);
        profileFlushTimer = null;
      }
      return flushCachedProfile();
    }

    if (profileFlushTimer === null) {
      profileFlushTimer = setTimeout(
        flushCachedProfile,
        Math.max(16, PROFILE_MIN_INTERVAL_MS - elapsed),
      );
    }
    return true;
  }

  function sendEmote(kind) {
    if (!multiplayerEnabled || !isConnected()) return false;
    if (typeof kind !== "string" || !VALID_EMOTES.has(kind)) return false;
    const now = Date.now();
    if (now - lastEmoteSentAt < EMOTE_MIN_INTERVAL_MS) return false;
    lastEmoteSentAt = now;
    if (firestoreModeActive) {
      firestoreLastEmote = { kind, atMs: now };
      void publishFirestoreStateNow(true);
      return true;
    }
    return safeSendJson({ t: "emote", kind });
  }

  function sendChat(rawText) {
    if (!multiplayerEnabled || !isConnected()) return false;
    const text = stripControlChars(rawText).replace(/\s+/g, " ").trim().slice(0, 140);
    if (!text) return false;
    const now = Date.now();
    if (now - lastChatSentAt < CHAT_MIN_INTERVAL_MS) return false;
    lastChatSentAt = now;
    if (firestoreModeActive) {
      firestoreLastChat = { text, atMs: now };
      void publishFirestoreStateNow(true);
      return true;
    }
    return safeSendJson({ t: "chat", text });
  }

  function sendVoiceSignal({ room, to, kind, payload } = {}) {
    if (!multiplayerEnabled || !isConnected()) return false;
    const cleanRoom = sanitizeOptionalId(room, ROOM_ID_RE);
    if (!cleanRoom || typeof kind !== "string" || !VALID_VOICE_SIGNALS.has(kind)) return false;
    if (firestoreModeActive) {
      const profile = resolveCurrentProfile();
      void sendFirestoreVoiceSignal({
        fromName: profile.name || authProfile?.displayName || "VAXUR",
        toUid: typeof to === "string" ? to.trim().slice(0, 128) : "",
        room: cleanRoom,
        kind,
        payload,
      });
      return true;
    }
    const msg = {
      t: "voice_signal",
      room: cleanRoom,
      kind,
      ...(typeof to === "string" && to.trim() ? { to: to.trim().slice(0, 32) } : {}),
      ...(payload !== undefined ? { payload } : {}),
    };
    return safeSendJson(msg);
  }

  function sendVoiceState({
    room,
    muted = false,
    deafened = false,
    speaking = false,
    screenSharing = false,
  } = {}) {
    if (!multiplayerEnabled || !isConnected()) return false;
    const cleanRoom = sanitizeOptionalId(room, ROOM_ID_RE);
    if (!cleanRoom) return false;
    const nextMuted = Boolean(muted);
    const nextDeafened = Boolean(deafened);
    const nextSpeaking = Boolean(speaking);
    const nextScreenSharing = Boolean(screenSharing);
    if (firestoreModeActive) {
      if (
        firestoreLastVoiceState.muted === nextMuted &&
        firestoreLastVoiceState.deafened === nextDeafened &&
        firestoreLastVoiceState.speaking === nextSpeaking
      ) {
        return false;
      }
      firestoreLastVoiceState = {
        muted: nextMuted,
        deafened: nextDeafened,
        speaking: nextSpeaking,
      };
      void publishFirestoreStateNow(true);
      return true;
    }
    return safeSendJson({
      t: "voice_state",
      room: cleanRoom,
      muted: nextMuted,
      deafened: nextDeafened,
      speaking: nextSpeaking,
      screenSharing: nextScreenSharing,
    });
  }

  function closeActiveWebSocket(reason = "Session closed") {
    const activeSocket = ws;
    ws = null;
    clearSocketTimers();
    if (activeSocket) {
      try {
        activeSocket.close(1000, reason);
      } catch {
        // ignore
      }
    }
  }

  function disconnectAllTransports(notifyRemote = true) {
    if (reconnectTimer !== null) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
    reconnectAttempts = 0;
    stopHttpFallback(notifyRemote);
    stopFirestoreTransport(notifyRemote);
    closeActiveWebSocket("Disconnected");
    wsPeers.clear();
    selfId = null;
    lastSentPose = null;
    setOnlineCount(0);
  }

  function setAuthUser(user, profile) {
    const nextUid = user?.uid ? String(user.uid) : "";
    const prevUid = authUid;
    authUid = nextUid;
    authProfile = profile || null;

    if (!nextUid) {
      cachedBearerToken = "";
      disconnectAllTransports(true);
      return;
    }

    if (prevUid && prevUid !== nextUid) {
      cachedBearerToken = "";
      disconnectAllTransports(false);
    }

    if (trafficGateBlocked) {
      return;
    }

    if (backendUnavailable && !isWsOpen() && !httpModeActive) {
      startFirestoreTransport();
      return;
    }

    if (isConnected()) {
      sendProfile(profile?.appearance || getLocalProfile?.());
      return;
    }

    connect();
  }

  function forcePoseSync() {
    return syncPoseTick(true);
  }

  function clearSocketTimers() {
    if (pingInterval !== null) {
      clearInterval(pingInterval);
      pingInterval = null;
    }
    if (poseInterval !== null) {
      clearInterval(poseInterval);
      poseInterval = null;
    }
    if (authRefreshInterval !== null) {
      clearInterval(authRefreshInterval);
      authRefreshInterval = null;
    }
    if (profileFlushTimer !== null) {
      clearTimeout(profileFlushTimer);
      profileFlushTimer = null;
    }
  }

  function stopHttpFallback(notifyDisconnect = false) {
    const prevSid = httpSessionId;
    const prevToken = cachedBearerToken;
    httpModeActive = false;
    httpSessionId = null;
    httpOutbox = [];
    if (httpPollTimer !== null) {
      clearInterval(httpPollTimer);
      httpPollTimer = null;
    }
    if (wsRetryTimer !== null) {
      clearInterval(wsRetryTimer);
      wsRetryTimer = null;
    }
    if (notifyDisconnect && prevSid && prevToken && typeof fetch === "function") {
      try {
        fetch("/api/mp", {
          method: "POST",
          keepalive: true,
          headers: {
            "content-type": "application/json",
            "x-meadow-client": "1",
            Authorization: `Bearer ${prevToken}`,
            ...(getExtraHeaders?.() || {}),
          },
          body: JSON.stringify({ sessionId: prevSid, disconnect: true }),
        }).catch(() => {});
      } catch {
        // ignore
      }
    }
  }

  function switchToFirestoreBecauseBackendUnavailable() {
    backendUnavailable = true;
    stopHttpFallback(false);
    startFirestoreTransport();
  }

  async function pumpHttpSync() {
    if (
      disposed ||
      !authUid ||
      trafficGateBlocked ||
      !httpModeActive ||
      httpPollInFlight ||
      typeof fetch !== "function"
    ) {
      return;
    }
    if (multiplayerEnabled) {
      syncPoseTick(false);
    }
    httpPollInFlight = true;
    try {
      const token = await resolveAuthToken(forceTokenRefreshOnNextConnect);
      forceTokenRefreshOnNextConnect = false;
      if (!token || !authUid || trafficGateBlocked || !httpModeActive || disposed) {
        return;
      }
      const batch = httpOutbox.splice(0, httpOutbox.length);
      const res = await fetch("/api/mp", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-meadow-client": "1",
          Authorization: `Bearer ${token}`,
          ...(getExtraHeaders?.() || {}),
        },
        body: JSON.stringify({
          ...(httpSessionId ? { sessionId: httpSessionId } : {}),
          events: batch,
        }),
      });
      if (res.status === 404 || res.status === 405) {
        // Static host (e.g. Firebase Hosting / Vercel dist/) -> switch to Firestore Realtime!
        switchToFirestoreBecauseBackendUnavailable();
        return;
      }
      if (res.status === 401 || res.status === 403) {
        httpSessionId = null;
        forceTokenRefreshOnNextConnect = true;
        return;
      }
      if (!res.ok) return;
      const contentType = res.headers?.get?.("content-type") || "";
      if (!contentType.toLowerCase().includes("application/json")) {
        switchToFirestoreBecauseBackendUnavailable();
        return;
      }
      const data = await res.json();
      if (!data?.ok || !httpModeActive || disposed) return;

      const isNewSession = data.sessionId && data.sessionId !== httpSessionId;
      if (typeof data.sessionId === "string") {
        httpSessionId = data.sessionId;
      }
      if (isNewSession && multiplayerEnabled && !batch.some((e) => e.t === "hello")) {
        sendHello();
      }
      if (Array.isArray(data.messages)) {
        for (const msg of data.messages) {
          handleParsedMessage(msg);
        }
      }
    } catch {
      // Transient network hiccup; next poll will retry seamlessly
    } finally {
      httpPollInFlight = false;
    }
  }

  function startHttpFallback() {
    if (
      disposed ||
      !authUid ||
      trafficGateBlocked ||
      httpModeActive ||
      firestoreModeActive ||
      isWsOpen()
    ) {
      return;
    }
    if (backendUnavailable) {
      startFirestoreTransport();
      return;
    }
    httpModeActive = true;
    httpSessionId = null;
    httpOutbox = [];
    lastSentPose = null;
    lastPoseSentAt = 0;

    if (multiplayerEnabled) {
      sendHello();
    }
    void pumpHttpSync();

    httpPollTimer = setInterval(() => {
      void pumpHttpSync();
    }, HTTP_POLL_INTERVAL_MS);

    wsRetryTimer = setInterval(() => {
      if (!disposed && authUid && !trafficGateBlocked && httpModeActive && !backendUnavailable && !ws) {
        connect(true);
      }
    }, WS_UPGRADE_RETRY_MS);
  }

  function scheduleReconnect() {
    if (
      disposed ||
      !authUid ||
      trafficGateBlocked ||
      reconnectTimer !== null ||
      httpModeActive ||
      firestoreModeActive
    ) {
      return;
    }
    const delay = Math.min(
      RECONNECT_MAX_MS,
      Math.round(RECONNECT_MIN_MS * Math.pow(RECONNECT_BACKOFF_FACTOR, reconnectAttempts)),
    );
    reconnectAttempts += 1;
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null;
      connect();
    }, delay);
  }

  function handleParsedMessage(msg) {
    if (!msg || typeof msg !== "object" || typeof msg.type !== "string") {
      return;
    }

    if (
      msg.type === "world_updated" ||
      msg.type === "creation_placed" ||
      msg.type === "queue_tick" ||
      msg.type === "pong" ||
      !msg.type.startsWith("mp_")
    ) {
      onWorldMessage?.(msg);
      return;
    }

    if (!multiplayerEnabled) {
      return;
    }

    switch (msg.type) {
      case "mp_welcome": {
        selfId = typeof msg.selfId === "string" ? msg.selfId : null;
        wsPeers.clear();
        if (Array.isArray(msg.players)) {
          for (const p of msg.players) {
            upsertWsPeerSnapshot({ ...p, isOffline: false });
          }
        }
        if (typeof msg.onlineCount === "number") {
          onlineCount = Math.max(1, Math.trunc(msg.onlineCount));
          onOnlineCountChange?.(onlineCount);
        }
        onWelcome?.(msg);
        break;
      }
      case "mp_join": {
        if (typeof msg.onlineCount === "number") {
          setOnlineCount(msg.onlineCount);
        }
        if (msg.player && msg.player.id && msg.player.id !== selfId) {
          upsertWsPeerSnapshot({ ...msg.player, isOffline: false });
          onPeerJoin?.(msg.player, msg);
        }
        break;
      }
      case "mp_pose": {
        if (msg.id && msg.id !== selfId) {
          upsertWsPeerSnapshot({ ...msg, isOffline: false });
          onPeerPose?.(msg);
        }
        break;
      }
      case "mp_profile": {
        if (msg.id && msg.id !== selfId) {
          upsertWsPeerSnapshot({ ...msg, isOffline: false });
          onPeerProfile?.(msg);
        }
        break;
      }
      case "mp_emote": {
        if (msg.id && msg.id !== selfId) {
          onPeerEmote?.(msg);
        }
        break;
      }
      case "mp_chat": {
        if (msg.id && msg.id !== selfId) {
          onPeerChat?.(msg);
        }
        break;
      }
      case "mp_leave": {
        if (typeof msg.onlineCount === "number") {
          setOnlineCount(msg.onlineCount);
        }
        if (msg.id && msg.id !== selfId) {
          const prev = wsPeers.get(msg.id);
          if (prev) {
            wsPeers.set(msg.id, { ...prev, isOffline: true, voiceRoom: null, voiceSpeaking: false });
          }
          onPeerLeave?.(msg.id, msg);
        }
        break;
      }
      case "mp_voice_signal": {
        if (msg.from && msg.from !== selfId) {
          if (msg.kind === "voice_join" && msg.room) {
            upsertWsPeerSnapshot({ id: msg.from, name: msg.fromName, voiceRoom: msg.room });
          } else if (msg.kind === "voice_leave") {
            const prev = wsPeers.get(msg.from);
            if (prev) wsPeers.set(msg.from, { ...prev, voiceRoom: null, voiceSpeaking: false });
          }
          onVoiceSignal?.(msg);
        }
        break;
      }
      case "mp_voice_state": {
        if (msg.id && msg.id !== selfId) {
          upsertWsPeerSnapshot({
            id: msg.id,
            name: msg.name,
            voiceRoom: msg.room,
            voiceMuted: Boolean(msg.muted),
            voiceDeafened: Boolean(msg.deafened),
            voiceSpeaking: Boolean(msg.speaking),
            voiceScreenSharing: Boolean(msg.screenSharing),
          });
          onVoiceState?.(msg);
        }
        break;
      }
      default:
        break;
    }
  }

  function handleServerMessage(rawData) {
    let msg;
    try {
      msg = typeof rawData === "string" ? JSON.parse(rawData) : rawData;
    } catch {
      return;
    }
    handleParsedMessage(msg);
  }

  async function connectAsync(isBackgroundProbe = false) {
    if (disposed || !authUid || trafficGateBlocked || typeof location === "undefined") {
      return;
    }
    if (backendUnavailable) {
      if (!firestoreModeActive) {
        startFirestoreTransport();
      }
      return;
    }
    if (typeof WebSocket === "undefined") {
      startHttpFallback();
      return;
    }
    if (
      wsConnectInFlight ||
      (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING))
    ) {
      return;
    }

    wsConnectInFlight = true;
    let token = null;
    try {
      token = await resolveAuthToken(forceTokenRefreshOnNextConnect);
      forceTokenRefreshOnNextConnect = false;
    } finally {
      wsConnectInFlight = false;
    }

    if (
      disposed ||
      !authUid ||
      trafficGateBlocked ||
      !token ||
      (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING))
    ) {
      return;
    }

    const proto = location.protocol === "https:" ? "wss:" : "ws:";
    let socket;
    try {
      socket = new WebSocket(`${proto}//${location.host}/ws`, ["vaxur-mp", `firebase.${token}`]);
    } catch {
      if (!isBackgroundProbe) startHttpFallback();
      return;
    }
    ws = socket;
    let openedOnce = false;

    const openWatchdog = setTimeout(() => {
      if (ws === socket && socket.readyState !== WebSocket.OPEN) {
        try {
          socket.close();
        } catch {
          // ignore
        }
        ws = null;
        startHttpFallback();
      }
    }, WS_OPEN_TIMEOUT_MS);

    socket.addEventListener("open", () => {
      clearTimeout(openWatchdog);
      if (disposed || !authUid || trafficGateBlocked || ws !== socket) {
        try {
          socket.close(1000, "Disposed");
        } catch {
          // ignore
        }
        return;
      }

      openedOnce = true;
      backendUnavailable = false;
      if (httpModeActive) {
        stopHttpFallback(true);
      }
      if (firestoreModeActive) {
        stopFirestoreTransport(true);
      }

      reconnectAttempts = 0;
      lastSentPose = null;
      lastPoseSentAt = 0;
      clearSocketTimers();

      pingInterval = setInterval(() => {
        if (ws === socket && socket.readyState === WebSocket.OPEN) {
          try {
            socket.send("ping");
          } catch {
            // close handler will reconnect
          }
        }
      }, PING_INTERVAL_MS);

      // Refresh verified Firebase ID token in-band before 60-minute JWT expiration
      authRefreshInterval = setInterval(async () => {
        if (ws !== socket || socket.readyState !== WebSocket.OPEN || !authUid) return;
        const freshToken = await resolveAuthToken(true);
        if (freshToken && ws === socket && socket.readyState === WebSocket.OPEN) {
          try {
            socket.send(JSON.stringify({ t: "auth", idToken: freshToken }));
          } catch {
            // ignore
          }
        }
      }, 40 * 60_000);

      if (multiplayerEnabled) {
        sendHello();
        poseInterval = setInterval(() => {
          syncPoseTick(false);
        }, POSE_TICK_MS);
      }
    });

    socket.addEventListener("message", (ev) => {
      if (disposed || ws !== socket) return;
      handleServerMessage(String(ev.data));
    });

    socket.addEventListener("close", (ev) => {
      clearTimeout(openWatchdog);
      if (ws !== socket) return;
      ws = null;
      clearSocketTimers();

      if (ev?.code === 4401 || ev?.code === 4403) {
        forceTokenRefreshOnNextConnect = true;
      }

      if (!authUid || trafficGateBlocked || disposed) {
        return;
      }

      if (!openedOnce) {
        // WebSocket upgrade was rejected by proxy or static host -> switch to authenticated HTTP sync (or Firestore if 404)!
        startHttpFallback();
        return;
      }

      selfId = null;
      lastSentPose = null;
      if (multiplayerEnabled) {
        setOnlineCount(0);
      }
      scheduleReconnect();
    });

    socket.addEventListener("error", () => {
      // Browser fires "close" right after "error"
    });
  }

  function connect(isBackgroundProbe = false) {
    void connectAsync(isBackgroundProbe);
  }

  function handleVisibilityChange() {
    if (disposed || !authUid || trafficGateBlocked || typeof document === "undefined") return;
    if (document.visibilityState !== "visible") return;

    if (isConnected()) {
      if (multiplayerEnabled) {
        forcePoseSync();
      }
    } else if (!ws || (typeof WebSocket !== "undefined" && ws.readyState === WebSocket.CLOSED)) {
      if (reconnectTimer !== null) {
        clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
      reconnectAttempts = 0;
      connect();
    }
  }

  function handleWindowOnline() {
    if (disposed || !authUid || trafficGateBlocked) return;
    if (!isConnected()) {
      if (reconnectTimer !== null) {
        clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
      reconnectAttempts = 0;
      connect();
    }
  }

  function handlePageUnload() {
    if (reconnectTimer !== null) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
    clearSocketTimers();
    stopHttpFallback(true);
    stopFirestoreTransport(true);
    const activeSocket = ws;
    ws = null;
    selfId = null;
    lastSentPose = null;
    if (activeSocket) {
      try {
        activeSocket.close(1000, "unload");
      } catch {
        // ignore
      }
    }
  }

  function handlePageShow(ev) {
    if (disposed || !authUid || trafficGateBlocked) return;
    if (ev && ev.persisted && !isConnected()) {
      reconnectAttempts = 0;
      connect();
    }
  }

  if (typeof document !== "undefined" && typeof document.addEventListener === "function") {
    document.addEventListener("visibilitychange", handleVisibilityChange);
  }
  if (typeof window !== "undefined" && typeof window.addEventListener === "function") {
    window.addEventListener("online", handleWindowOnline);
    window.addEventListener("pagehide", handlePageUnload);
    window.addEventListener("beforeunload", handlePageUnload);
    window.addEventListener("pageshow", handlePageShow);
  }

  function dispose() {
    if (disposed) return;
    disposed = true;

    if (reconnectTimer !== null) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
    clearSocketTimers();
    stopHttpFallback(true);
    stopFirestoreTransport(true);
    wsPeers.clear();

    if (typeof document !== "undefined" && typeof document.removeEventListener === "function") {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    }
    if (typeof window !== "undefined" && typeof window.removeEventListener === "function") {
      window.removeEventListener("online", handleWindowOnline);
      window.removeEventListener("pagehide", handlePageUnload);
      window.removeEventListener("beforeunload", handlePageUnload);
      window.removeEventListener("pageshow", handlePageShow);
    }

    const activeSocket = ws;
    ws = null;
    selfId = null;
    onlineCount = 0;
    lastSentPose = null;

    if (activeSocket) {
      try {
        activeSocket.close(1000, "Client disposed");
      } catch {
        // ignore
      }
    }
  }

  function setServerControlPolicy(nextConfig) {
    serverPolicy = normalizeServerConfig(nextConfig);
    syncFirestorePoseTimerInterval();
    if (firestoreModeActive && !disposed) {
      const pose = resolveCurrentPose();
      ensureFirestorePresenceSubscription(pose.room);
    }
  }

  function setTrafficGateBlocked(blocked) {
    const nextBlocked = Boolean(blocked);
    if (nextBlocked === trafficGateBlocked) return;
    trafficGateBlocked = nextBlocked;
    if (trafficGateBlocked) {
      disconnectAllTransports(true);
    } else if (authUid) {
      if (backendUnavailable && !isWsOpen() && !httpModeActive) {
        startFirestoreTransport();
      } else if (!isConnected()) {
        connect();
      }
    }
  }

  function getTransportTelemetry() {
    const transport = isWsOpen()
      ? "ws"
      : httpModeActive
        ? "http"
        : firestoreModeActive
          ? "firestore"
          : trafficGateBlocked
            ? "paused_gate"
            : !authUid
              ? "unauthenticated"
              : "connecting";
    return {
      transport,
      effectiveTickMs: effectiveFirestoreTickMs,
      saverActive: firestoreSaverActive,
      writesThisSession: firestoreWritesThisSession,
      onlineCount,
      zoneScoped: Boolean(serverPolicy.zoneScopedPresence),
      pausedHidden: isTabHiddenAndPaused(),
      gateBlocked: trafficGateBlocked,
    };
  }

  function getKnownPeers() {
    if (firestoreModeActive) {
      return Array.from(firestorePeers.values());
    }
    return Array.from(wsPeers.values());
  }

  function getVoiceRoomPeers(roomId) {
    if (!roomId) return [];
    const out = [];
    const sourceMap = firestoreModeActive ? firestorePeers : wsPeers;
    for (const peer of sourceMap.values()) {
      if (!peer || peer.isOffline) continue;
      const inRoom = firestoreModeActive
        ? peer.room === roomId
        : peer.voiceRoom === roomId || peer.room === roomId;
      if (!inRoom) continue;
      out.push({
        id: peer.id,
        uid: peer.uid || peer.id,
        name: peer.name || "Miembro VAXUR",
        division: peer.division || "VAXUR",
        muted: Boolean(peer.voiceMuted),
        deafened: Boolean(peer.voiceDeafened),
        speaking: Boolean(peer.voiceSpeaking) && !peer.voiceMuted,
        screenSharing: Boolean(peer.voiceScreenSharing),
      });
    }
    return out;
  }

  return {
    sendProfile,
    sendEmote,
    sendChat,
    sendVoiceSignal,
    sendVoiceState,
    setActiveVoiceRoom,
    getVoiceRoomPeers,
    getKnownPeers,
    setAuthUser,
    forcePoseSync,
    setServerControlPolicy,
    setTrafficGateBlocked,
    markOfflineGracefully,
    getTransportTelemetry,
    getSelfId: () => selfId,
    getOnlineCount: () => onlineCount,
    getTransport: () =>
      isWsOpen()
        ? "ws"
        : httpModeActive
          ? "http"
          : firestoreModeActive
            ? "firestore"
            : !authUid
              ? "unauthenticated"
              : "connecting",
    isConnected,
    dispose,
  };
}
