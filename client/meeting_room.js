// VAXUR MEET — Full-Featured Google Meet / Zoom / Teams / Skype Video Conference Room
// Built on WebRTC P2P Mesh (video, audio, screen share — $0 media server cost) +
// Firestore room-code signaling, presence (hard max 8 participants), reactions, hand raise, and live chat.

import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";
import { db } from "./firebase_profile.js";

export const MAX_MEETING_PARTICIPANTS = 8;
export const MEETING_HALL_ID = "c-vaxur-meeting-hall";

const PARTICIPANT_STALE_MS = 60_000;
const HEARTBEAT_MS = 25_000;
const ICE_CONFIG = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
  ],
};

const REACTION_EMOJIS = ["👏", "👍", "❤️", "😂", "🎉", "🔥"];

const MEET_SVG_PATHS = {
  mic: `<path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="22"/>`,
  micOff: `<line x1="2" y1="2" x2="22" y2="22"/><path d="M18.89 13.23A7.12 7.12 0 0 0 19 12v-2"/><path d="M5 10v2a7 7 0 0 0 12 5"/><path d="M15 9.34V5a3 3 0 0 0-5.68-1.33"/><path d="M9 9v3a3 3 0 0 0 5.12 2.12"/><line x1="12" y1="19" x2="12" y2="22"/>`,
  video: `<path d="m22 8-6 4 6 4V8Z"/><rect x="2" y="6" width="14" height="12" rx="2" ry="2"/>`,
  videoOff: `<path d="M10.66 6H14a2 2 0 0 1 2 2v2.34l1 1L22 8v8"/><path d="M16 16a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h2"/><line x1="2" y1="2" x2="22" y2="22"/>`,
  headphones: `<path d="M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3"/>`,
  deafenOff: `<path d="M11 5 6 9H2v6h4l5 4V5Z"/><line x1="22" y1="9" x2="16" y2="15"/><line x1="16" y1="9" x2="22" y2="15"/>`,
  screen: `<rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/><path d="m9 10 3-3 3 3"/><line x1="12" y1="7" x2="12" y2="13"/>`,
  hand: `<path d="M18 11V6a2 2 0 0 0-4 0v4"/><path d="M14 10V4a2 2 0 0 0-4 0v6"/><path d="M10 10.5V6a2 2 0 0 0-4 0v8"/><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15"/>`,
  smile: `<circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><line x1="9" y1="9" x2="9.01" y2="9"/><line x1="15" y1="9" x2="15.01" y2="9"/>`,
  captions: `<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M10 9.5a2.5 2.5 0 1 0 0 5"/><path d="M17 9.5a2.5 2.5 0 1 0 0 5"/>`,
  chat: `<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>`,
  users: `<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>`,
  settings: `<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>`,
  phoneOff: `<path d="M10.68 13.31a16 16 0 0 0 3.41 2.6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7 2 2 0 0 1 1.72 2v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.42 19.42 0 0 1-3.33-2.67m-2.67-3.34a19.79 19.79 0 0 1-3.07-8.63A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91"/><line x1="22" y1="2" x2="2" y2="22"/>`,
  pin: `<path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/>`,
  pinOff: `<line x1="2" y1="2" x2="22" y2="22"/><path d="M12 17v5"/><path d="M9 9v1.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h11"/><path d="M15 9.34V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H7.89"/>`,
  maximize: `<polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/>`,
  minimize: `<polyline points="4 14 10 14 10 20"/><polyline points="20 10 14 10 14 4"/><line x1="14" y1="10" x2="21" y2="3"/><line x1="3" y1="21" x2="10" y2="14"/>`,
  layout: `<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/>`,
  fullscreen: `<path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M21 8V5a2 2 0 0 0-2-2h-3"/><path d="M3 16v3a2 2 0 0 0 2 2h3"/><path d="M16 21h3a2 2 0 0 0 2-2v-3"/>`,
  copy: `<rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>`,
  shuffle: `<polyline points="16 3 21 3 21 8"/><line x1="4" y1="20" x2="21" y2="3"/><polyline points="21 16 21 21 16 21"/><line x1="15" y1="15" x2="21" y2="21"/><line x1="4" y1="4" x2="9" y2="9"/>`,
  arrowLeft: `<line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/>`,
  close: `<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>`,
  send: `<line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/>`,
  userX: `<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><line x1="17" y1="8" x2="22" y2="13"/><line x1="22" y1="8" x2="17" y2="13"/>`,
  plus: `<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>`,
  link: `<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>`,
  lock: `<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>`,
  check: `<polyline points="20 6 9 17 4 12"/>`,
  power: `<path d="M18.36 6.64a9 9 0 1 1-12.73 0"/><line x1="12" y1="2" x2="12" y2="12"/>`,
};

function meetIcon(name, size = 20) {
  const body = MEET_SVG_PATHS[name] || "";
  return `<svg class="vx-meet-svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function normalizeMeetingCode(raw) {
  const clean = String(raw || "")
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 24);
  return clean;
}

function generateMeetingCode(prefix = "VXR") {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let part = "";
  for (let i = 0; i < 4; i++) {
    part += chars[Math.floor(Math.random() * chars.length)];
  }
  return `${prefix}-${part}`;
}

function generateDirectToken() {
  const chars = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  let out = "";
  for (let i = 0; i < 12; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

function formatCallTimer(ms) {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const mm = String(mins).padStart(2, "0");
  const ss = String(secs).padStart(2, "0");
  return hrs > 0 ? `${String(hrs).padStart(2, "0")}:${mm}:${ss}` : `${mm}:${ss}`;
}

function safeDocId(str) {
  return String(str || "")
    .replace(/[^a-zA-Z0-9_-]/g, "_")
    .slice(0, 120);
}

export function createVaxurMeetingRoomController({
  rootEl,
  getUser,
  getProfile,
  isAdminFn,
  onOpenChange,
  onRouteChange,
  showToast,
} = {}) {
  if (!rootEl) {
    return {
      isOpen: () => false,
      openLobby: () => {},
      close: () => {},
      refresh: () => {},
      dispose: () => {},
    };
  }

  let openState = false;
  let stage = "lobby"; // "lobby" | "knock" | "call"
  let activeCode = ""; // active roomId when inside a call
  let activeRoom = null; // { roomId, title, passcode, directToken, status, createdByUid, createdByName, createdAtMs }

  // Lobby state
  let lobbyCodeInput = "";
  let lobbyChecking = false;
  let lobbyError = "";
  let rulesNotice = "";
  let createPanelOpen = false;
  let createTitleInput = "";
  let createPassInput = generateMeetingCode("VXR");
  let creatingRoom = false;

  // Open rooms directory + occupancy + access requests
  let openRooms = []; // array of active open meetingRooms
  const localFallbackRooms = new Map(); // fallback if meetingRooms rules aren't published yet
  const roomOccupancyMap = new Map(); // roomId -> count of active participants
  const myRequestsByRoom = new Map(); // roomId -> { status, updatedAtMs }
  let pendingRequests = []; // admin view: pending meetingRequests (active room or all open rooms)
  let unsubOpenRooms = null;
  let unsubAllParticipants = null;
  let unsubMyLobbyRequests = null;
  let unsubAdminRequests = null;
  let unsubActiveRoomDoc = null;
  let unsubMyKnockRequest = null;

  // Knock-to-join waiting room state
  let knockRoom = null; // room object the user wants to enter
  let knockStatus = "idle"; // "idle" | "pending" | "denied" | "closed" | "full"
  let knockError = "";
  let knockPassInput = "";
  let knockShowPassInput = false;

  // Local media & call state
  let micEnabled = true;
  let camEnabled = false;
  let deafened = false;
  let screenSharing = false;
  let handRaised = false;
  let localSpeaking = false;
  let captionsEnabled = false;
  let captionText = "";
  let speechRec = null;

  // Layout & UI state
  let layoutMode = "grid"; // "grid" | "spotlight" | "sidebar"
  let pinnedUid = null;
  let enlargedUid = null; // uid of zoomed/expanded tile
  let tileZoomScale = 1; // 1 | 1.35 | 2 (full-stage)
  let sidePanel = null; // null | "chat" | "people" | "settings"
  let reactionsOpen = false;
  let unreadChatCount = 0;
  let callStartedAtMs = 0;
  let callTimerInterval = null;
  let heartbeatTimer = null;

  // Media streams & Web Audio VAD
  let localCamStream = null; // video + audio tracks from getUserMedia
  let localScreenStream = null; // screen share video (+ optional audio)
  let selectedAudioDeviceId = "";
  let selectedVideoDeviceId = "";
  let availableDevices = { audioInputs: [], videoInputs: [] };
  let vadCtx = null;
  let vadAnalyser = null;
  let vadTimer = null;

  // Multi-user state & WebRTC mesh
  // remoteParticipants: uid -> { uid, name, division, topColor, micOn, camOn, screenOn, handRaised, speaking, deafened, updatedAtMs }
  const remoteParticipants = new Map();
  // rtcPeers: uid -> { pc, stream, videoTrack, audioTrack, audioEl, pendingIce, makingOffer }
  const rtcPeers = new Map();
  const seenSignalIds = new Set();
  let chatMessages = [];
  let localFallbackMessages = [];
  let unsubParticipants = null;
  let unsubSignals = null;
  let unsubMessages = null;
  let joinEpochMs = 0;

  function myUid() {
    return getUser?.()?.uid || "";
  }

  function myDisplayName() {
    const p = getProfile?.();
    return p?.appearance?.name || p?.displayName || getUser?.()?.displayName || "Miembro VAXUR";
  }

  function myDivision() {
    return getProfile?.()?.division || "Explorer";
  }

  function myColor() {
    return getProfile?.()?.appearance?.topColor || "#10b981";
  }

  function syncBodyFlag() {
    if (openState) {
      document.body.dataset.meetOpen = "1";
    } else {
      delete document.body.dataset.meetOpen;
    }
  }

  function getActiveOutboundVideoTrack() {
    if (screenSharing && localScreenStream) {
      const vt = localScreenStream.getVideoTracks()[0];
      if (vt && vt.readyState === "live") return vt;
    }
    if (camEnabled && localCamStream) {
      const vt = localCamStream.getVideoTracks()[0];
      if (vt && vt.readyState === "live") return vt;
    }
    return null;
  }

  function getActiveOutboundAudioTrack() {
    if (!localCamStream) return null;
    const at = localCamStream.getAudioTracks()[0];
    return at && at.readyState === "live" ? at : null;
  }

  function getLocalPreviewStream() {
    if (screenSharing && localScreenStream) return localScreenStream;
    if (camEnabled && localCamStream && localCamStream.getVideoTracks().length > 0) {
      return localCamStream;
    }
    return null;
  }

  async function refreshDevicesList() {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    try {
      const list = await navigator.mediaDevices.enumerateDevices();
      availableDevices = {
        audioInputs: list.filter((d) => d.kind === "audioinput"),
        videoInputs: list.filter((d) => d.kind === "videoinput"),
      };
    } catch {
      // ignore
    }
  }

  function stopLocalVad() {
    if (vadTimer !== null) {
      clearInterval(vadTimer);
      vadTimer = null;
    }
    vadAnalyser = null;
    if (vadCtx) {
      try {
        vadCtx.close().catch(() => {});
      } catch {
        // ignore
      }
      vadCtx = null;
    }
    localSpeaking = false;
  }

  function startLocalVad(stream) {
    stopLocalVad();
    if (!stream || stream.getAudioTracks().length === 0) return;
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return;
    try {
      vadCtx = new Ctor();
      const src = vadCtx.createMediaStreamSource(stream);
      vadAnalyser = vadCtx.createAnalyser();
      vadAnalyser.fftSize = 256;
      vadAnalyser.smoothingTimeConstant = 0.65;
      src.connect(vadAnalyser);
      const bins = new Uint8Array(vadAnalyser.frequencyBinCount);
      vadTimer = setInterval(() => {
        if (!vadAnalyser || stage !== "call") return;
        if (!micEnabled || deafened) {
          if (localSpeaking) {
            localSpeaking = false;
            updateSpeakingRingsOnly();
          }
          return;
        }
        vadAnalyser.getByteFrequencyData(bins);
        let sum = 0;
        for (let i = 0; i < bins.length; i++) sum += bins[i];
        const speakingNow = sum / bins.length > 16;
        if (speakingNow !== localSpeaking) {
          localSpeaking = speakingNow;
          updateSpeakingRingsOnly();
          void publishMyParticipantDoc();
        }
      }, 150);
    } catch {
      // ignore
    }
  }

  async function ensureLocalMedia({ wantAudio = micEnabled, wantVideo = camEnabled } = {}) {
    if (!navigator.mediaDevices?.getUserMedia) {
      showToast?.("Este navegador no permite cámara o micrófono", 3000);
      return false;
    }
    const needAudio = wantAudio && !getActiveOutboundAudioTrack();
    const needVideo = wantVideo && !(localCamStream?.getVideoTracks().some((t) => t.readyState === "live"));

    if (!needAudio && !needVideo) {
      applyTrackEnabledStates();
      return true;
    }

    const constraints = {
      audio: needAudio
        ? {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
            ...(selectedAudioDeviceId ? { deviceId: { exact: selectedAudioDeviceId } } : {}),
          }
        : false,
      video: needVideo
        ? {
            width: { ideal: 960, max: 1280 },
            height: { ideal: 540, max: 720 },
            frameRate: { ideal: 30, max: 30 },
            ...(selectedVideoDeviceId ? { deviceId: { exact: selectedVideoDeviceId } } : {}),
          }
        : false,
    };

    try {
      const fresh = await navigator.mediaDevices.getUserMedia(constraints);
      if (!openState) {
        for (const t of fresh.getTracks()) t.stop();
        return false;
      }
      if (!localCamStream) {
        localCamStream = new MediaStream();
      }
      for (const track of fresh.getTracks()) {
        for (const old of localCamStream.getTracks().filter((t) => t.kind === track.kind)) {
          old.stop();
          localCamStream.removeTrack(old);
        }
        localCamStream.addTrack(track);
      }
      applyTrackEnabledStates();
      if (needAudio) startLocalVad(localCamStream);
      void refreshDevicesList();
      await syncAllPeerTracksAndRenegotiate();
      return true;
    } catch (err) {
      if (needVideo && needAudio) {
        // Fallback: retry audio only if camera failed/missing
        camEnabled = false;
        return ensureLocalMedia({ wantAudio: true, wantVideo: false });
      }
      if (needVideo) {
        camEnabled = false;
        showToast?.("No se pudo activar la cámara (revisa permisos)", 3000);
      } else if (needAudio) {
        micEnabled = false;
        showToast?.("No se pudo activar el micrófono (revisa permisos)", 3000);
      }
      return false;
    }
  }

  function applyTrackEnabledStates() {
    if (localCamStream) {
      for (const at of localCamStream.getAudioTracks()) {
        at.enabled = micEnabled && !deafened;
      }
      for (const vt of localCamStream.getVideoTracks()) {
        vt.enabled = camEnabled && !screenSharing;
      }
    }
    for (const peer of rtcPeers.values()) {
      if (peer.audioEl) {
        peer.audioEl.muted = deafened;
      }
    }
  }

  function stopScreenShare(silent = false) {
    if (localScreenStream) {
      for (const t of localScreenStream.getTracks()) {
        try {
          t.stop();
        } catch {
          // ignore
        }
      }
      localScreenStream = null;
    }
    if (screenSharing) {
      screenSharing = false;
      applyTrackEnabledStates();
      void syncAllPeerTracksAndRenegotiate();
      void publishMyParticipantDoc();
      if (!silent) showToast?.("Dejaste de compartir pantalla", 2200);
      render();
    }
  }

  async function toggleScreenShare() {
    if (screenSharing) {
      stopScreenShare();
      return;
    }
    if (!navigator.mediaDevices?.getDisplayMedia) {
      showToast?.("Compartir pantalla no está disponible en este dispositivo/navegador", 3200);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: { ideal: 30, max: 30 } },
        audio: true,
      });
      if (!openState || stage !== "call") {
        for (const t of stream.getTracks()) t.stop();
        return;
      }
      localScreenStream = stream;
      screenSharing = true;
      const vt = stream.getVideoTracks()[0];
      if (vt) {
        vt.onended = () => stopScreenShare();
      }
      pinnedUid = myUid() || "self";
      if (layoutMode === "grid") layoutMode = "spotlight";
      applyTrackEnabledStates();
      await syncAllPeerTracksAndRenegotiate();
      void publishMyParticipantDoc();
      showToast?.("Compartiendo pantalla en directo", 2400);
      render();
    } catch {
      // user cancelled picker
    }
  }

  function stopAllLocalMedia() {
    stopLocalVad();
    stopScreenShare(true);
    if (localCamStream) {
      for (const t of localCamStream.getTracks()) {
        try {
          t.stop();
        } catch {
          // ignore
        }
      }
      localCamStream = null;
    }
    stopLiveCaptions();
  }

  // ── Live Captions (Web Speech API) ─────────────────────────────────────────
  function stopLiveCaptions() {
    captionsEnabled = false;
    captionText = "";
    if (speechRec) {
      try {
        speechRec.onend = null;
        speechRec.stop();
      } catch {
        // ignore
      }
      speechRec = null;
    }
  }

  function toggleLiveCaptions() {
    if (captionsEnabled) {
      stopLiveCaptions();
      render();
      return;
    }
    const SpeechCtor = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechCtor) {
      showToast?.("Subtítulos en directo no soportados en este navegador", 3000);
      return;
    }
    try {
      const rec = new SpeechCtor();
      rec.lang = "es-ES";
      rec.continuous = true;
      rec.interimResults = true;
      rec.onresult = (ev) => {
        let latest = "";
        for (let i = ev.resultIndex; i < ev.results.length; i++) {
          latest += ev.results[i][0]?.transcript || "";
        }
        captionText = latest.trim().slice(-160);
        const capEl = rootEl.querySelector("#vx-meet-caption-text");
        if (capEl) capEl.textContent = captionText || "Escuchando…";
      };
      rec.onerror = () => {};
      rec.onend = () => {
        if (captionsEnabled && openState && stage === "call") {
          try {
            rec.start();
          } catch {
            // ignore
          }
        }
      };
      rec.start();
      speechRec = rec;
      captionsEnabled = true;
      captionText = "Escuchando…";
      render();
    } catch {
      showToast?.("No se pudieron activar los subtítulos en directo", 2800);
    }
  }

  // ── Floating Reactions ─────────────────────────────────────────────────────
  function spawnFloatingReaction(emoji, senderName = "") {
    const layer = rootEl.querySelector("#vx-meet-reactions-layer");
    if (!layer) return;
    const item = document.createElement("div");
    item.className = "vx-meet-float-react";
    item.style.left = `${16 + Math.random() * 68}%`;
    item.innerHTML = `<span class="vx-meet-float-emoji">${escapeHtml(emoji)}</span>${senderName ? `<span class="vx-meet-float-who">${escapeHtml(senderName)}</span>` : ""}`;
    layer.appendChild(item);
    setTimeout(() => {
      item.remove();
    }, 2600);
  }

  async function sendReaction(emoji) {
    if (!emoji) return;
    reactionsOpen = false;
    spawnFloatingReaction(emoji, myDisplayName());
    render();
    await sendSignal({ toUid: "", kind: "reaction", payload: { emoji, name: myDisplayName() } });
  }

  // ── Firestore Signaling & Presence (Max 8 Hard Cap) ────────────────────────
  function myParticipantDocId(code = activeCode) {
    return safeDocId(`${code}_${myUid()}`);
  }

  async function checkRoomOccupancy(code) {
    const clean = normalizeMeetingCode(code);
    if (clean.length < 2) return { count: 0, error: "El código debe tener al menos 2 caracteres." };
    try {
      const q = query(
        collection(db, "meetingParticipants"),
        where("roomCode", "==", clean),
        limit(24),
      );
      const snap = await getDocs(q);
      const now = Date.now();
      const uid = myUid();
      let activeOthers = 0;
      snap.forEach((docSnap) => {
        const d = docSnap.data() || {};
        const updatedAtMs = Number(d.updatedAtMs) || 0;
        if (d.uid && d.uid !== uid && now - updatedAtMs < PARTICIPANT_STALE_MS) {
          activeOthers += 1;
        }
      });
      rulesNotice = "";
      return { count: activeOthers, error: "" };
    } catch (err) {
      if (err?.code === "permission-denied") {
        rulesNotice =
          "Modo vista previa local: publica las reglas de VAXUR Meet en firestore.rules para videollamadas multiusuario.";
        return { count: 0, error: "" };
      }
      return { count: 0, error: "" };
    }
  }

  async function publishMyParticipantDoc() {
    const uid = myUid();
    if (!uid || !activeCode || stage !== "call") return;
    try {
      await setDoc(
        doc(db, "meetingParticipants", myParticipantDocId()),
        {
          uid,
          roomCode: activeCode,
          name: myDisplayName().slice(0, 28),
          division: myDivision(),
          topColor: myColor(),
          micOn: Boolean(micEnabled && !deafened),
          camOn: Boolean(camEnabled),
          screenOn: Boolean(screenSharing),
          handRaised: Boolean(handRaised),
          speaking: Boolean(localSpeaking && micEnabled && !deafened),
          deafened: Boolean(deafened),
          updatedAtMs: Date.now(),
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      );
    } catch (err) {
      if (err?.code === "permission-denied" && !rulesNotice) {
        rulesNotice =
          "Publica las nuevas reglas de VAXUR Meet en firestore.rules para sincronizar vídeo, audio y chat entre varios usuarios.";
        render();
      }
    }
  }

  async function removeMyParticipantDoc() {
    const uid = myUid();
    if (!uid || !activeCode) return;
    try {
      await deleteDoc(doc(db, "meetingParticipants", myParticipantDocId()));
    } catch {
      // ignore
    }
  }

  async function sendSignal({ toUid = "", kind, payload = {} }) {
    const uid = myUid();
    if (!uid || !activeCode || stage !== "call") return;
    const id = safeDocId(`${activeCode}_${uid}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
    try {
      await setDoc(doc(db, "meetingSignals", id), {
        roomCode: activeCode,
        fromUid: uid,
        fromName: myDisplayName().slice(0, 28),
        toUid: String(toUid || ""),
        kind: String(kind || ""),
        payloadJson: JSON.stringify(payload || {}).slice(0, 14000),
        createdAtMs: Date.now(),
      });
    } catch {
      // non-fatal in local preview
    }
  }

  // ── WebRTC P2P Mesh per Remote Participant ─────────────────────────────────
  function removeRtcPeer(peerUid) {
    const p = rtcPeers.get(peerUid);
    if (!p) return;
    rtcPeers.delete(peerUid);
    if (p.pc) {
      try {
        p.pc.onicecandidate = null;
        p.pc.ontrack = null;
        p.pc.onconnectionstatechange = null;
        p.pc.close();
      } catch {
        // ignore
      }
    }
    if (p.audioEl) {
      try {
        p.audioEl.pause();
        p.audioEl.srcObject = null;
        p.audioEl.remove();
      } catch {
        // ignore
      }
    }
  }

  function getOrCreateRtcPeer(peerUid) {
    let entry = rtcPeers.get(peerUid);
    if (entry) return entry;
    if (typeof RTCPeerConnection === "undefined") return null;

    const pc = new RTCPeerConnection(ICE_CONFIG);
    const stream = new MediaStream();
    const audioEl = document.createElement("audio");
    audioEl.autoplay = true;
    audioEl.playsInline = true;
    audioEl.muted = deafened;
    audioEl.style.display = "none";
    document.body.appendChild(audioEl);

    entry = {
      pc,
      stream,
      audioEl,
      pendingIce: [],
      audioSender: null,
      videoSender: null,
    };
    rtcPeers.set(peerUid, entry);

    const outAudio = getActiveOutboundAudioTrack();
    if (outAudio && localCamStream) {
      entry.audioSender = pc.addTrack(outAudio, localCamStream);
    }
    const outVideo = getActiveOutboundVideoTrack();
    if (outVideo) {
      const vStream = screenSharing && localScreenStream ? localScreenStream : localCamStream;
      entry.videoSender = pc.addTrack(outVideo, vStream || new MediaStream([outVideo]));
    }

    pc.onicecandidate = (ev) => {
      if (ev.candidate && stage === "call") {
        void sendSignal({
          toUid: peerUid,
          kind: "ice",
          payload: ev.candidate.toJSON ? ev.candidate.toJSON() : ev.candidate,
        });
      }
    };

    pc.ontrack = (ev) => {
      const incomingTrack = ev.track;
      if (!incomingTrack) return;
      for (const existing of entry.stream.getTracks().filter((t) => t.kind === incomingTrack.kind)) {
        entry.stream.removeTrack(existing);
      }
      entry.stream.addTrack(incomingTrack);
      if (incomingTrack.kind === "audio") {
        entry.audioEl.srcObject = entry.stream;
        entry.audioEl.muted = deafened;
        entry.audioEl.play?.().catch(() => {});
      }
      incomingTrack.onended = () => {
        entry.stream.removeTrack(incomingTrack);
        attachAllVideoStreams();
      };
      attachAllVideoStreams();
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "failed" || pc.connectionState === "closed") {
        removeRtcPeer(peerUid);
      }
    };

    return entry;
  }

  async function sendOfferToPeer(peerUid) {
    const entry = getOrCreateRtcPeer(peerUid);
    if (!entry?.pc) return;
    try {
      const offer = await entry.pc.createOffer({
        offerToReceiveAudio: true,
        offerToReceiveVideo: true,
      });
      await entry.pc.setLocalDescription(offer);
      await sendSignal({ toUid: peerUid, kind: "offer", payload: offer });
    } catch {
      // ignore negotiation race
    }
  }

  async function syncAllPeerTracksAndRenegotiate() {
    if (stage !== "call") return;
    const outAudio = getActiveOutboundAudioTrack();
    const outVideo = getActiveOutboundVideoTrack();
    const videoOwnerStream = screenSharing && localScreenStream ? localScreenStream : localCamStream;

    for (const [peerUid, entry] of rtcPeers.entries()) {
      if (!entry.pc) continue;
      let needsOffer = false;
      try {
        if (entry.audioSender) {
          await entry.audioSender.replaceTrack(outAudio || null);
        } else if (outAudio && localCamStream) {
          entry.audioSender = entry.pc.addTrack(outAudio, localCamStream);
          needsOffer = true;
        }
        if (entry.videoSender) {
          await entry.videoSender.replaceTrack(outVideo || null);
        } else if (outVideo) {
          entry.videoSender = entry.pc.addTrack(
            outVideo,
            videoOwnerStream || new MediaStream([outVideo]),
          );
          needsOffer = true;
        }
        if (needsOffer) {
          await sendOfferToPeer(peerUid);
        }
      } catch {
        // ignore
      }
    }
    attachAllVideoStreams();
  }

  async function handleIncomingSignal(sigId, data) {
    if (!data || stage !== "call") return;
    const uid = myUid();
    if (!data.fromUid || data.fromUid === uid) return;
    if (data.toUid && data.toUid !== uid) return;
    if ((Number(data.createdAtMs) || 0) < joinEpochMs - 3000) return;
    if (seenSignalIds.has(sigId)) return;
    seenSignalIds.add(sigId);

    let payload = {};
    try {
      payload = data.payloadJson ? JSON.parse(data.payloadJson) : {};
    } catch {
      payload = {};
    }

    const fromUid = String(data.fromUid);
    const kind = String(data.kind || "");

    if (kind === "reaction" && payload.emoji) {
      spawnFloatingReaction(payload.emoji, payload.name || data.fromName || "");
      return;
    }

    if (kind === "kick_from_meet") {
      showToast?.("Has sido retirado de la sala de reuniones por un administrador", 3600);
      await leaveCallToLobby(false);
      return;
    }

    if (kind === "offer" && payload.sdp) {
      const entry = getOrCreateRtcPeer(fromUid);
      if (!entry?.pc) return;
      try {
        await entry.pc.setRemoteDescription(new RTCSessionDescription(payload));
        for (const c of entry.pendingIce.splice(0)) {
          await entry.pc.addIceCandidate(new RTCIceCandidate(c)).catch(() => {});
        }
        const answer = await entry.pc.createAnswer();
        await entry.pc.setLocalDescription(answer);
        await sendSignal({ toUid: fromUid, kind: "answer", payload: answer });
      } catch {
        // ignore
      }
      void deleteDoc(doc(db, "meetingSignals", sigId)).catch(() => {});
      return;
    }

    if (kind === "answer" && payload.sdp) {
      const entry = rtcPeers.get(fromUid);
      if (!entry?.pc) return;
      try {
        await entry.pc.setRemoteDescription(new RTCSessionDescription(payload));
        for (const c of entry.pendingIce.splice(0)) {
          await entry.pc.addIceCandidate(new RTCIceCandidate(c)).catch(() => {});
        }
      } catch {
        // ignore
      }
      void deleteDoc(doc(db, "meetingSignals", sigId)).catch(() => {});
      return;
    }

    if (kind === "ice" && payload.candidate) {
      const entry = getOrCreateRtcPeer(fromUid);
      if (!entry?.pc) return;
      if (!entry.pc.remoteDescription) {
        entry.pendingIce.push(payload);
      } else {
        await entry.pc.addIceCandidate(new RTCIceCandidate(payload)).catch(() => {});
      }
      void deleteDoc(doc(db, "meetingSignals", sigId)).catch(() => {});
    }
  }

  function startMeetingFirestoreListeners(code) {
    stopMeetingFirestoreListeners();
    const uid = myUid();
    joinEpochMs = Date.now();

    // 1. Live Participants (max 8 cap + auto WebRTC peer mesh)
    try {
      const pq = query(
        collection(db, "meetingParticipants"),
        where("roomCode", "==", code),
        limit(24),
      );
      unsubParticipants = onSnapshot(
        pq,
        (snap) => {
          const now = Date.now();
          const activeUids = new Set();
          let structuralChange = false;
          snap.forEach((docSnap) => {
            const d = docSnap.data() || {};
            if (!d.uid || d.uid === uid) return;
            if (now - (Number(d.updatedAtMs) || 0) > PARTICIPANT_STALE_MS) return;
            activeUids.add(d.uid);
            const prev = remoteParticipants.get(d.uid);
            const isNew = !prev;
            const nextP = {
              uid: d.uid,
              name: String(d.name || "Miembro VAXUR"),
              division: String(d.division || "Explorer"),
              topColor: String(d.topColor || "#10b981"),
              micOn: Boolean(d.micOn),
              camOn: Boolean(d.camOn),
              screenOn: Boolean(d.screenOn),
              handRaised: Boolean(d.handRaised),
              speaking: Boolean(d.speaking),
              deafened: Boolean(d.deafened),
              updatedAtMs: Number(d.updatedAtMs) || now,
            };
            if (
              isNew ||
              prev.name !== nextP.name ||
              prev.micOn !== nextP.micOn ||
              prev.camOn !== nextP.camOn ||
              prev.screenOn !== nextP.screenOn ||
              prev.handRaised !== nextP.handRaised ||
              prev.deafened !== nextP.deafened
            ) {
              structuralChange = true;
            }
            remoteParticipants.set(d.uid, nextP);
            // Auto-spotlight anyone who starts sharing screen
            if (d.screenOn && !pinnedUid) {
              pinnedUid = d.uid;
              if (layoutMode === "grid") layoutMode = "spotlight";
              structuralChange = true;
            }
            if (isNew && uid && uid < d.uid) {
              void sendOfferToPeer(d.uid);
            }
          });
          for (const prevUid of [...remoteParticipants.keys()]) {
            if (!activeUids.has(prevUid)) {
              remoteParticipants.delete(prevUid);
              removeRtcPeer(prevUid);
              if (pinnedUid === prevUid) pinnedUid = null;
              if (enlargedUid === prevUid) {
                enlargedUid = null;
                tileZoomScale = 1;
              }
              structuralChange = true;
            }
          }
          if (structuralChange) {
            render();
          } else {
            updateSpeakingRingsOnly();
          }
        },
        () => {},
      );
    } catch {
      // ignore
    }

    // 2. WebRTC Signals & Reactions
    try {
      const sq = query(
        collection(db, "meetingSignals"),
        where("roomCode", "==", code),
        limit(60),
      );
      unsubSignals = onSnapshot(
        sq,
        (snap) => {
          snap.docChanges().forEach((chg) => {
            if (chg.type === "added") {
              void handleIncomingSignal(chg.doc.id, chg.doc.data());
            }
          });
        },
        () => {},
      );
    } catch {
      // ignore
    }

    // 3. Written Meeting Chat
    try {
      const mq = query(
        collection(db, "meetingMessages"),
        where("roomCode", "==", code),
        limit(80),
      );
      unsubMessages = onSnapshot(
        mq,
        (snap) => {
          const rows = [];
          snap.forEach((docSnap) => {
            const d = docSnap.data() || {};
            rows.push({
              id: docSnap.id,
              fromUid: String(d.fromUid || ""),
              fromName: String(d.fromName || "Miembro VAXUR"),
              text: String(d.text || ""),
              createdAtMs: Number(d.createdAtMs) || 0,
            });
          });
          rows.sort((a, b) => a.createdAtMs - b.createdAtMs);
          const prevLen = chatMessages.length;
          chatMessages = rows;
          if (sidePanel !== "chat" && rows.length > prevLen && prevLen > 0) {
            unreadChatCount += rows.length - prevLen;
          }
          render();
        },
        () => {},
      );
    } catch {
      // ignore
    }
  }

  function stopMeetingFirestoreListeners() {
    if (unsubParticipants) {
      unsubParticipants();
      unsubParticipants = null;
    }
    if (unsubSignals) {
      unsubSignals();
      unsubSignals = null;
    }
    if (unsubMessages) {
      unsubMessages();
      unsubMessages = null;
    }
  }

  async function sendMeetingChat(text) {
    const clean = String(text || "").trim().slice(0, 340);
    if (!clean || !activeCode) return;
    const uid = myUid() || "local";
    const msgObj = {
      id: safeDocId(`${activeCode}_${uid}_${Date.now()}`),
      roomCode: activeCode,
      fromUid: uid,
      fromName: myDisplayName().slice(0, 28),
      text: clean,
      createdAtMs: Date.now(),
    };
    try {
      await setDoc(doc(db, "meetingMessages", msgObj.id), {
        ...msgObj,
        createdAt: serverTimestamp(),
      });
    } catch {
      localFallbackMessages.push(msgObj);
      render();
    }
  }

  // ── Room Directory, Admin Creation & Knock-to-Join Permissions ─────────────
  function getMergedOpenRooms() {
    const byId = new Map();
    for (const r of localFallbackRooms.values()) {
      if (r && r.status === "open") byId.set(r.roomId, r);
    }
    for (const r of openRooms) {
      if (r && r.status === "open") byId.set(r.roomId, r);
    }
    return [...byId.values()].sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
  }

  function getRoomOccupancyCount(roomId) {
    return roomOccupancyMap.get(roomId) || 0;
  }

  function getDirectInviteUrl(room) {
    if (!room?.roomId) return `${window.location.origin}/meet`;
    const tok = room.directToken ? `?k=${encodeURIComponent(room.directToken)}` : "";
    return `${window.location.origin}/meet/${encodeURIComponent(room.roomId)}${tok}`;
  }

  function getRequestInviteUrl(room) {
    if (!room?.roomId) return `${window.location.origin}/meet`;
    return `${window.location.origin}/meet/${encodeURIComponent(room.roomId)}`;
  }

  function stopKnockListeners() {
    if (unsubMyKnockRequest) {
      unsubMyKnockRequest();
      unsubMyKnockRequest = null;
    }
  }

  function stopAdminRequestListener() {
    if (unsubAdminRequests) {
      unsubAdminRequests();
      unsubAdminRequests = null;
    }
  }

  function stopActiveRoomDocListener() {
    if (unsubActiveRoomDoc) {
      unsubActiveRoomDoc();
      unsubActiveRoomDoc = null;
    }
  }

  function stopLobbySubscriptions() {
    if (unsubOpenRooms) {
      unsubOpenRooms();
      unsubOpenRooms = null;
    }
    if (unsubAllParticipants) {
      unsubAllParticipants();
      unsubAllParticipants = null;
    }
    if (unsubMyLobbyRequests) {
      unsubMyLobbyRequests();
      unsubMyLobbyRequests = null;
    }
  }

  function syncAdminRequestSubscription() {
    stopAdminRequestListener();
    if (!openState || !isAdminFn?.()) {
      pendingRequests = [];
      return;
    }
    try {
      const rq =
        stage === "call" && activeCode
          ? query(
              collection(db, "meetingRequests"),
              where("roomId", "==", activeCode),
              where("status", "==", "pending"),
              limit(30),
            )
          : query(
              collection(db, "meetingRequests"),
              where("status", "==", "pending"),
              limit(30),
            );
      unsubAdminRequests = onSnapshot(
        rq,
        (snap) => {
          const rows = [];
          snap.forEach((docSnap) => {
            const d = docSnap.data() || {};
            if (!d.uid || !d.roomId) return;
            rows.push({
              id: docSnap.id,
              roomId: String(d.roomId),
              uid: String(d.uid),
              name: String(d.name || "Invitado"),
              source: String(d.source || "link"),
              status: String(d.status || "pending"),
              createdAtMs: Number(d.createdAtMs) || 0,
            });
          });
          rows.sort((a, b) => a.createdAtMs - b.createdAtMs);
          pendingRequests = rows;
          if (openState) render();
        },
        (err) => {
          if (err?.code === "permission-denied" && !rulesNotice) {
            rulesNotice =
              "Publica las nuevas reglas de meetingRooms y meetingRequests en firestore.rules para activar salas y permisos.";
            if (openState) render();
          }
        },
      );
    } catch {
      // ignore
    }
  }

  function startLobbySubscriptions() {
    stopLobbySubscriptions();
    const uid = myUid();

    // 1. Live open rooms created by admins
    try {
      const rq = query(
        collection(db, "meetingRooms"),
        where("status", "==", "open"),
        limit(30),
      );
      unsubOpenRooms = onSnapshot(
        rq,
        (snap) => {
          const rows = [];
          snap.forEach((docSnap) => {
            const d = docSnap.data() || {};
            if (!d.roomId || d.status !== "open") return;
            rows.push({
              roomId: String(d.roomId),
              title: String(d.title || d.roomId),
              passcode: String(d.passcode || ""),
              directToken: String(d.directToken || ""),
              status: "open",
              createdByUid: String(d.createdByUid || ""),
              createdByName: String(d.createdByName || "Admin"),
              createdAtMs: Number(d.createdAtMs) || 0,
              updatedAtMs: Number(d.updatedAtMs) || 0,
            });
          });
          openRooms = rows;
          // If user is waiting on knock screen and room disappeared, show closed state
          if (stage === "knock" && knockRoom?.roomId) {
            const stillOpen = getMergedOpenRooms().find((r) => r.roomId === knockRoom.roomId);
            if (stillOpen) {
              knockRoom = stillOpen;
            } else if (knockStatus !== "closed") {
              knockStatus = "closed";
              stopKnockListeners();
            }
          }
          if (openState && (stage === "lobby" || stage === "knock")) render();
        },
        (err) => {
          if (err?.code === "permission-denied" && !rulesNotice) {
            rulesNotice =
              "Publica las nuevas reglas de meetingRooms y meetingRequests en firestore.rules para sincronizar salas abiertas.";
            if (openState) render();
          }
        },
      );
    } catch {
      // ignore
    }

    // 2. Live participant counts per open room (capped at 60 reads)
    try {
      const pq = query(collection(db, "meetingParticipants"), limit(60));
      unsubAllParticipants = onSnapshot(
        pq,
        (snap) => {
          const now = Date.now();
          const counts = new Map();
          snap.forEach((docSnap) => {
            const d = docSnap.data() || {};
            if (!d.roomCode || !d.uid) return;
            if (now - (Number(d.updatedAtMs) || 0) > PARTICIPANT_STALE_MS) return;
            counts.set(d.roomCode, (counts.get(d.roomCode) || 0) + 1);
          });
          roomOccupancyMap.clear();
          for (const [k, v] of counts.entries()) roomOccupancyMap.set(k, v);
          if (openState && (stage === "lobby" || stage === "knock")) render();
        },
        () => {},
      );
    } catch {
      // ignore
    }

    // 3. My own access requests across open rooms
    if (uid) {
      try {
        const mq = query(
          collection(db, "meetingRequests"),
          where("uid", "==", uid),
          limit(24),
        );
        unsubMyLobbyRequests = onSnapshot(
          mq,
          (snap) => {
            myRequestsByRoom.clear();
            snap.forEach((docSnap) => {
              const d = docSnap.data() || {};
              if (!d.roomId) return;
              myRequestsByRoom.set(String(d.roomId), {
                status: String(d.status || "pending"),
                updatedAtMs: Number(d.updatedAtMs) || 0,
              });
            });
            if (openState && stage === "lobby") render();
          },
          () => {},
        );
      } catch {
        // ignore
      }
    }

    syncAdminRequestSubscription();
  }

  async function fetchOpenRoomById(rawRoomId) {
    const cleanId = normalizeMeetingCode(rawRoomId);
    if (cleanId.length < 2) return null;
    const localMatch = getMergedOpenRooms().find((r) => r.roomId === cleanId);
    if (localMatch) return localMatch;
    try {
      const snap = await getDoc(doc(db, "meetingRooms", cleanId));
      if (snap.exists()) {
        const d = snap.data() || {};
        if (d.status === "open") {
          return {
            roomId: String(d.roomId || cleanId),
            title: String(d.title || cleanId),
            passcode: String(d.passcode || ""),
            directToken: String(d.directToken || ""),
            status: "open",
            createdByUid: String(d.createdByUid || ""),
            createdByName: String(d.createdByName || "Admin"),
            createdAtMs: Number(d.createdAtMs) || 0,
          };
        }
      }
    } catch (err) {
      if (err?.code === "permission-denied" && !rulesNotice) {
        rulesNotice =
          "Publica las nuevas reglas de meetingRooms y meetingRequests en firestore.rules para acceder por enlace.";
      }
    }
    return null;
  }

  async function findAllOpenRoomsFresh() {
    const list = [...getMergedOpenRooms()];
    try {
      const snap = await getDocs(
        query(collection(db, "meetingRooms"), where("status", "==", "open"), limit(30)),
      );
      const seen = new Set(list.map((r) => r.roomId));
      snap.forEach((docSnap) => {
        const d = docSnap.data() || {};
        if (!d.roomId || d.status !== "open" || seen.has(d.roomId)) return;
        list.push({
          roomId: String(d.roomId),
          title: String(d.title || d.roomId),
          passcode: String(d.passcode || ""),
          directToken: String(d.directToken || ""),
          status: "open",
          createdByUid: String(d.createdByUid || ""),
          createdByName: String(d.createdByName || "Admin"),
          createdAtMs: Number(d.createdAtMs) || 0,
        });
      });
    } catch (err) {
      if (err?.code === "permission-denied" && !rulesNotice) {
        rulesNotice =
          "Publica las nuevas reglas de meetingRooms y meetingRequests en firestore.rules para sincronizar salas.";
      }
    }
    return list;
  }

  async function createMeetingRoomAsAdmin({ title = "", passcode = "" } = {}) {
    if (!isAdminFn?.()) {
      showToast?.("Solo los administradores pueden crear salas", 2600);
      return;
    }
    const cleanPass = normalizeMeetingCode(passcode) || generateMeetingCode("VXR");
    if (cleanPass.length < 2) {
      lobbyError = "La contraseña debe tener al menos 2 caracteres.";
      render();
      return;
    }
    const cleanTitle = String(title || "").trim().slice(0, 36);
    const roomId = generateMeetingCode("SALA");
    const now = Date.now();
    const roomObj = {
      roomId,
      title: cleanTitle || roomId,
      passcode: cleanPass,
      directToken: generateDirectToken(),
      status: "open",
      createdByUid: myUid() || "admin",
      createdByName: myDisplayName().slice(0, 28),
      createdAtMs: now,
      updatedAtMs: now,
    };

    creatingRoom = true;
    lobbyError = "";
    render();

    try {
      await setDoc(doc(db, "meetingRooms", roomId), {
        ...roomObj,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      rulesNotice = "";
    } catch (err) {
      localFallbackRooms.set(roomId, roomObj);
      if (err?.code === "permission-denied") {
        rulesNotice =
          "Sala creada en modo local: publica las nuevas reglas de meetingRooms y meetingRequests en firestore.rules para compartirla con tu equipo.";
      }
    }

    creatingRoom = false;
    createPanelOpen = false;
    createTitleInput = "";
    createPassInput = generateMeetingCode("VXR");
    await enterActiveCall(roomObj, { cleanUrl: true });
  }

  async function closeMeetingRoomAsAdmin(roomId) {
    if (!isAdminFn?.() || !roomId) return;
    localFallbackRooms.delete(roomId);
    try {
      await updateDoc(doc(db, "meetingRooms", roomId), {
        status: "closed",
        updatedAtMs: Date.now(),
        updatedAt: serverTimestamp(),
      });
    } catch {
      try {
        await deleteDoc(doc(db, "meetingRooms", roomId));
      } catch {
        // ignore
      }
    }
    showToast?.("Sala cerrada", 2200);
    if (stage === "call" && activeCode === roomId) {
      await leaveCallToLobby(false);
    } else {
      render();
    }
  }

  async function reviewAccessRequest(reqId, decision) {
    if (!isAdminFn?.() || !reqId) return;
    const nextStatus = decision === "approved" ? "approved" : "denied";
    try {
      await updateDoc(doc(db, "meetingRequests", reqId), {
        status: nextStatus,
        reviewedByUid: myUid() || "admin",
        updatedAtMs: Date.now(),
        updatedAt: serverTimestamp(),
      });
      pendingRequests = pendingRequests.filter((r) => r.id !== reqId);
      showToast?.(nextStatus === "approved" ? "Acceso aprobado" : "Solicitud rechazada", 2200);
      render();
    } catch {
      showToast?.("No se pudo actualizar la solicitud", 2600);
    }
  }

  function watchMyKnockRequest(room) {
    stopKnockListeners();
    const uid = myUid();
    if (!uid || !room?.roomId) return;
    const reqDocId = safeDocId(`${room.roomId}_${uid}`);
    try {
      unsubMyKnockRequest = onSnapshot(
        doc(db, "meetingRequests", reqDocId),
        async (snap) => {
          if (!openState || stage !== "knock" || knockRoom?.roomId !== room.roomId) return;
          if (!snap.exists()) {
            knockStatus = "idle";
            render();
            return;
          }
          const d = snap.data() || {};
          if (d.status === "approved") {
            stopKnockListeners();
            const occ = await checkRoomOccupancy(room.roomId);
            if (occ.count >= MAX_MEETING_PARTICIPANTS) {
              knockStatus = "full";
              render();
              return;
            }
            showToast?.("Acceso aprobado por el administrador", 2400);
            await enterActiveCall(room, { cleanUrl: true });
          } else if (d.status === "denied") {
            stopKnockListeners();
            knockStatus = "denied";
            render();
          } else {
            knockStatus = "pending";
            render();
          }
        },
        () => {},
      );
    } catch {
      // ignore
    }
  }

  async function submitAccessRequest(room, source = "directory") {
    if (!room?.roomId) return;
    const uid = myUid();
    if (!uid) {
      knockError = "Inicia sesión para solicitar acceso.";
      render();
      return;
    }
    const occ = await checkRoomOccupancy(room.roomId);
    if (occ.count >= MAX_MEETING_PARTICIPANTS) {
      knockRoom = room;
      stage = "knock";
      knockStatus = "full";
      render();
      return;
    }

    knockRoom = room;
    stage = "knock";
    knockStatus = "pending";
    knockError = "";
    knockShowPassInput = false;
    knockPassInput = "";
    onRouteChange?.(`/meet/${room.roomId}`, { replace: true });
    render();

    const reqDocId = safeDocId(`${room.roomId}_${uid}`);
    const now = Date.now();
    try {
      await setDoc(doc(db, "meetingRequests", reqDocId), {
        roomId: room.roomId,
        uid,
        name: myDisplayName().slice(0, 28),
        source,
        status: "pending",
        createdAtMs: now,
        updatedAtMs: now,
        updatedAt: serverTimestamp(),
      });
      watchMyKnockRequest(room);
    } catch (err) {
      if (err?.code === "permission-denied") {
        knockError =
          "Publica las nuevas reglas de meetingRequests en firestore.rules para enviar solicitudes de acceso.";
        knockStatus = "idle";
      } else {
        knockError = "No se pudo enviar la solicitud. Inténtalo de nuevo.";
        knockStatus = "idle";
      }
      render();
    }
  }

  async function cancelAccessRequest() {
    stopKnockListeners();
    const uid = myUid();
    if (uid && knockRoom?.roomId) {
      try {
        await deleteDoc(doc(db, "meetingRequests", safeDocId(`${knockRoom.roomId}_${uid}`)));
      } catch {
        // ignore
      }
    }
    knockRoom = null;
    knockStatus = "idle";
    knockError = "";
    knockPassInput = "";
    knockShowPassInput = false;
    stage = "lobby";
    onRouteChange?.("/meet", { replace: true });
    render();
  }

  function openKnockScreen(room, { autoPending = false, errorMsg = "" } = {}) {
    stopKnockListeners();
    knockRoom = room;
    knockStatus = autoPending ? "pending" : "idle";
    knockError = errorMsg;
    knockPassInput = "";
    knockShowPassInput = false;
    stage = "knock";
    if (autoPending) {
      watchMyKnockRequest(room);
    }
    render();
  }

  async function joinByAccessCode(rawInput) {
    const clean = normalizeMeetingCode(rawInput);
    if (clean.length < 2) {
      lobbyError = "Introduce un código válido.";
      render();
      return;
    }
    lobbyChecking = true;
    lobbyError = "";
    render();

    const rooms = await findAllOpenRoomsFresh();
    lobbyChecking = false;

    // 1. Direct password / code match -> enter immediately
    const passMatch = rooms.find((r) => normalizeMeetingCode(r.passcode) === clean);
    if (passMatch) {
      const occ = await checkRoomOccupancy(passMatch.roomId);
      if (occ.count >= MAX_MEETING_PARTICIPANTS) {
        lobbyError = `Sala completa (${MAX_MEETING_PARTICIPANTS}/${MAX_MEETING_PARTICIPANTS}).`;
        render();
        return;
      }
      await enterActiveCall(passMatch, { cleanUrl: true });
      return;
    }

    // 2. Public room ID match -> admins & approved users enter, others can request access
    const idMatch = rooms.find((r) => normalizeMeetingCode(r.roomId) === clean);
    if (idMatch) {
      if (isAdminFn?.() || myRequestsByRoom.get(idMatch.roomId)?.status === "approved") {
        const occ = await checkRoomOccupancy(idMatch.roomId);
        if (occ.count >= MAX_MEETING_PARTICIPANTS) {
          lobbyError = `Sala completa (${MAX_MEETING_PARTICIPANTS}/${MAX_MEETING_PARTICIPANTS}).`;
          render();
          return;
        }
        await enterActiveCall(idMatch, { cleanUrl: true });
        return;
      }
      openKnockScreen(idMatch, {
        autoPending: myRequestsByRoom.get(idMatch.roomId)?.status === "pending",
        errorMsg: "Esta sala requiere contraseña o permiso de un administrador.",
      });
      return;
    }

    lobbyError = "Código incorrecto o sala no disponible.";
    render();
  }

  // ── Join / Leave Active Call Lifecycle ─────────────────────────────────────
  async function enterActiveCall(roomObj, { cleanUrl = true } = {}) {
    if (!roomObj?.roomId) return;
    stopKnockListeners();
    stopActiveRoomDocListener();

    activeRoom = roomObj;
    activeCode = roomObj.roomId;
    stage = "call";
    callStartedAtMs = Date.now();
    unreadChatCount = 0;
    localFallbackMessages = [];
    chatMessages = [];
    seenSignalIds.clear();
    lobbyError = "";
    knockError = "";

    if (cleanUrl) {
      onRouteChange?.(`/meet/${activeCode}`, { replace: true });
    }

    if (micEnabled || camEnabled) {
      await ensureLocalMedia({ wantAudio: micEnabled, wantVideo: camEnabled });
    }
    if (!openState || stage !== "call") return;

    startMeetingFirestoreListeners(activeCode);
    syncAdminRequestSubscription();
    await publishMyParticipantDoc();

    // Watch room document so everyone exits cleanly if an admin closes the room
    try {
      unsubActiveRoomDoc = onSnapshot(
        doc(db, "meetingRooms", activeCode),
        (snap) => {
          if (!openState || stage !== "call") return;
          if (!snap.exists()) {
            if (!localFallbackRooms.has(activeCode)) {
              showToast?.("La sala ha sido cerrada por un administrador", 3200);
              void leaveCallToLobby(false);
            }
            return;
          }
          const d = snap.data() || {};
          if (d.status === "closed") {
            showToast?.("La sala ha sido cerrada por un administrador", 3200);
            void leaveCallToLobby(false);
            return;
          }
          activeRoom = {
            ...activeRoom,
            title: String(d.title || activeCode),
            passcode: String(d.passcode || activeRoom?.passcode || ""),
            directToken: String(d.directToken || activeRoom?.directToken || ""),
            status: "open",
          };
        },
        () => {},
      );
    } catch {
      // ignore
    }

    if (heartbeatTimer) clearInterval(heartbeatTimer);
    heartbeatTimer = setInterval(() => {
      if (stage === "call" && openState) {
        void publishMyParticipantDoc();
      }
    }, HEARTBEAT_MS);

    if (callTimerInterval) clearInterval(callTimerInterval);
    callTimerInterval = setInterval(() => {
      const el = rootEl.querySelector("#vx-meet-timer");
      if (el && callStartedAtMs > 0) {
        el.textContent = formatCallTimer(Date.now() - callStartedAtMs);
      }
    }, 1000);

    showToast?.(`En sala · ${roomObj.title || roomObj.roomId}`, 2200);
    render();
  }

  async function leaveCallToLobby(closeWholeOverlay = true) {
    if (heartbeatTimer) {
      clearInterval(heartbeatTimer);
      heartbeatTimer = null;
    }
    if (callTimerInterval) {
      clearInterval(callTimerInterval);
      callTimerInterval = null;
    }
    stopMeetingFirestoreListeners();
    stopActiveRoomDocListener();
    await removeMyParticipantDoc();
    for (const peerUid of [...rtcPeers.keys()]) {
      removeRtcPeer(peerUid);
    }
    remoteParticipants.clear();
    stopAllLocalMedia();
    clearVideoPool();
    pinnedUid = null;
    enlargedUid = null;
    tileZoomScale = 1;
    handRaised = false;
    deafened = false;
    sidePanel = null;
    reactionsOpen = false;
    activeCode = "";
    activeRoom = null;
    stage = "lobby";

    if (closeWholeOverlay) {
      close({ pushUrl: true });
    } else {
      syncAdminRequestSubscription();
      onRouteChange?.("/meet", { replace: true });
      render();
    }
  }

  async function handleIncomingMeetLink(rawRoomSlug, directToken = "") {
    const cleanId = normalizeMeetingCode(rawRoomSlug);
    if (!cleanId) return;
    lobbyChecking = true;
    lobbyError = "";
    render();

    const room = await fetchOpenRoomById(cleanId);
    lobbyChecking = false;
    if (!openState) return;

    if (!room) {
      lobbyError = "Esta sala no está abierta o el enlace ha caducado.";
      stage = "lobby";
      render();
      return;
    }

    // 1. Admin enters directly
    if (isAdminFn?.()) {
      const occ = await checkRoomOccupancy(room.roomId);
      if (occ.count >= MAX_MEETING_PARTICIPANTS) {
        lobbyError = `Sala completa (${MAX_MEETING_PARTICIPANTS}/${MAX_MEETING_PARTICIPANTS}).`;
        render();
        return;
      }
      await enterActiveCall(room, { cleanUrl: true });
      return;
    }

    // 2. Direct link (?k=<directToken>) grants instant access via the link itself
    if (directToken && room.directToken && directToken === room.directToken) {
      const occ = await checkRoomOccupancy(room.roomId);
      if (occ.count >= MAX_MEETING_PARTICIPANTS) {
        openKnockScreen(room);
        knockStatus = "full";
        render();
        return;
      }
      await enterActiveCall(room, { cleanUrl: true });
      return;
    }

    // 3. Check if already approved or pending
    const uid = myUid();
    let existingStatus = "";
    if (uid) {
      try {
        const reqSnap = await getDoc(doc(db, "meetingRequests", safeDocId(`${room.roomId}_${uid}`)));
        if (reqSnap.exists()) {
          existingStatus = String(reqSnap.data()?.status || "");
        }
      } catch {
        // ignore
      }
    }

    if (existingStatus === "approved") {
      const occ = await checkRoomOccupancy(room.roomId);
      if (occ.count >= MAX_MEETING_PARTICIPANTS) {
        openKnockScreen(room);
        knockStatus = "full";
        render();
        return;
      }
      await enterActiveCall(room, { cleanUrl: true });
      return;
    }

    openKnockScreen(room, { autoPending: existingStatus === "pending" });
  }

  function openLobby({ code = "", directToken = "", pushUrl = true } = {}) {
    const cleanSlug = normalizeMeetingCode(code);
    if (openState) {
      if (cleanSlug && stage !== "call") {
        void handleIncomingMeetLink(cleanSlug, directToken);
      }
      return;
    }
    openState = true;
    stage = "lobby";
    lobbyError = "";
    rulesNotice = "";
    lobbyCodeInput = "";
    createPanelOpen = false;
    createTitleInput = "";
    createPassInput = generateMeetingCode("VXR");
    knockRoom = null;
    knockStatus = "idle";
    knockError = "";

    rootEl.hidden = false;
    syncBodyFlag();
    onOpenChange?.(true);
    if (pushUrl) {
      onRouteChange?.(cleanSlug ? `/meet/${cleanSlug}` : "/meet");
    }
    void refreshDevicesList();
    startLobbySubscriptions();
    render();

    if (cleanSlug) {
      void handleIncomingMeetLink(cleanSlug, directToken);
    }
  }

  function close({ pushUrl = true } = {}) {
    if (!openState) return;
    if (stage === "call") {
      void leaveCallToLobby(false);
    } else {
      stopAllLocalMedia();
    }
    stopKnockListeners();
    stopLobbySubscriptions();
    stopAdminRequestListener();
    stopActiveRoomDocListener();
    openState = false;
    stage = "lobby";
    activeCode = "";
    activeRoom = null;
    knockRoom = null;
    clearVideoPool();
    rootEl.hidden = true;
    rootEl.innerHTML = "";
    syncBodyFlag();
    onOpenChange?.(false);
    if (pushUrl) {
      onRouteChange?.("/");
    }
  }

  function refresh() {
    if (!openState) return;
    syncAdminRequestSubscription();
    if (stage === "knock" && knockRoom && isAdminFn?.()) {
      void enterActiveCall(knockRoom, { cleanUrl: true });
      return;
    }
    render();
  }

  // ── Persistent <video> Pool & Zero-Flicker Speaking Updates ───────────────
  const videoElPool = new Map();

  function getOrCreateVideoElement(slotKey, { muted = true } = {}) {
    let vid = videoElPool.get(slotKey);
    if (!vid) {
      vid = document.createElement("video");
      vid.className = "vx-meet-video";
      vid.autoplay = true;
      vid.playsInline = true;
      vid.muted = muted;
      vid.disablePictureInPicture = true;
      videoElPool.set(slotKey, vid);
    }
    vid.muted = muted;
    return vid;
  }

  function clearVideoPool() {
    for (const vid of videoElPool.values()) {
      try {
        vid.pause();
        vid.srcObject = null;
        vid.remove();
      } catch {
        // ignore
      }
    }
    videoElPool.clear();
  }

  function detachLiveVideosBeforeRerender() {
    for (const vid of videoElPool.values()) {
      if (vid.parentNode) {
        vid.parentNode.removeChild(vid);
      }
    }
  }

  function updateSpeakingRingsOnly() {
    const selfId = myUid() || "self";
    const selfTile = rootEl.querySelector(`[data-meet-tile="${CSS.escape(selfId)}"]`);
    if (selfTile) {
      selfTile.classList.toggle("is-speaking", Boolean(localSpeaking && micEnabled && !deafened));
    }
    for (const p of remoteParticipants.values()) {
      const tile = rootEl.querySelector(`[data-meet-tile="${CSS.escape(p.uid)}"]`);
      if (tile) {
        tile.classList.toggle("is-speaking", Boolean(p.speaking && p.micOn && !p.deafened));
      }
    }
  }

  function attachAllVideoStreams() {
    if (!openState) return;
    const activeSlotKeys = new Set();

    const selfId = myUid() || "self";
    const slots = rootEl.querySelectorAll("[data-meet-video-slot]");
    slots.forEach((slot) => {
      const uid = slot.dataset.meetVideoSlot;
      if (!uid) return;
      let stream = null;
      if (uid === selfId) {
        stream = getLocalPreviewStream();
      } else {
        const peer = rtcPeers.get(uid);
        if (peer?.stream && peer.stream.getVideoTracks().length > 0) {
          stream = peer.stream;
        }
      }
      if (!stream) return;
      activeSlotKeys.add(uid);
      const vid = getOrCreateVideoElement(uid, { muted: true });
      if (vid.srcObject !== stream) {
        vid.srcObject = stream;
      }
      slot.replaceWith(vid);
      if (vid.paused) vid.play?.().catch(() => {});
    });

    for (const [key, vid] of [...videoElPool.entries()]) {
      if (!activeSlotKeys.has(key)) {
        try {
          vid.pause();
          vid.srcObject = null;
          vid.remove();
        } catch {
          // ignore
        }
        videoElPool.delete(key);
      }
    }
  }

  function getAllParticipantsList() {
    const selfId = myUid() || "self";
    const selfEntry = {
      uid: selfId,
      isSelf: true,
      name: myDisplayName(),
      division: myDivision(),
      topColor: myColor(),
      micOn: Boolean(micEnabled && !deafened),
      camOn: Boolean(camEnabled),
      screenOn: Boolean(screenSharing),
      handRaised: Boolean(handRaised),
      speaking: Boolean(localSpeaking && micEnabled && !deafened),
      deafened: Boolean(deafened),
      hasVideoStream: Boolean(getLocalPreviewStream()),
    };
    const list = [selfEntry];
    for (const p of remoteParticipants.values()) {
      const rtc = rtcPeers.get(p.uid);
      const hasVideoStream = Boolean(
        (p.camOn || p.screenOn) && rtc?.stream && rtc.stream.getVideoTracks().length > 0,
      );
      list.push({
        ...p,
        isSelf: false,
        hasVideoStream,
      });
    }
    return list;
  }

  function renderTile(p, { isStage = false } = {}) {
    const isPinned = pinnedUid === p.uid;
    const isEnlarged = enlargedUid === p.uid;
    const initial = (p.name || "V").slice(0, 1).toUpperCase();
    const cls = [
      "vx-meet-tile",
      p.speaking ? "is-speaking" : "",
      isPinned ? "is-pinned" : "",
      isEnlarged ? "is-enlarged" : "",
      isStage ? "is-stage" : "",
      p.screenOn ? "is-screen" : "",
      p.isSelf && !p.screenOn ? "is-mirror" : "",
    ]
      .filter(Boolean)
      .join(" ");

    const zoomStyle =
      isEnlarged && tileZoomScale > 1 && !isStage
        ? ` style="grid-column: span 2; min-height: 280px;"`
        : "";

    const mediaHtml = p.hasVideoStream
      ? `<span class="vx-meet-video-slot" data-meet-video-slot="${escapeHtml(p.uid)}"></span>`
      : `<div class="vx-meet-avatar-fallback" style="--meet-col:${escapeHtml(p.topColor || "#3c4043")}">
           <span>${escapeHtml(initial)}</span>
         </div>`;

    return `
      <div class="${cls}" data-meet-tile="${escapeHtml(p.uid)}"${zoomStyle}>
        ${mediaHtml}
        <div class="vx-meet-tile-top">
          ${isPinned ? `<span class="vx-meet-status-chip is-pin">${meetIcon("pin", 14)}<span>Fijado</span></span>` : ""}
          ${p.screenOn ? `<span class="vx-meet-status-chip is-screen">${meetIcon("screen", 14)}<span>Presentando</span></span>` : ""}
          ${p.handRaised ? `<span class="vx-meet-status-chip is-hand">${meetIcon("hand", 14)}<span>Mano levantada</span></span>` : ""}
          <div class="vx-meet-tile-actions">
            <button type="button" class="vx-meet-tile-btn ${isPinned ? "is-active" : ""}" data-meet-action="pin" data-uid="${escapeHtml(p.uid)}" title="${isPinned ? "Desfijar" : "Fijar usuario"}" aria-label="${isPinned ? "Desfijar" : "Fijar usuario"}">${meetIcon(isPinned ? "pinOff" : "pin", 17)}</button>
            <button type="button" class="vx-meet-tile-btn ${isEnlarged ? "is-active" : ""}" data-meet-action="enlarge" data-uid="${escapeHtml(p.uid)}" title="${isEnlarged ? "Tamaño normal" : "Aumentar tamaño"}" aria-label="${isEnlarged ? "Tamaño normal" : "Aumentar tamaño"}">${meetIcon(isEnlarged ? "minimize" : "maximize", 17)}</button>
          </div>
        </div>
        <div class="vx-meet-tile-foot">
          <span class="vx-meet-tile-name">${escapeHtml(p.name)}${p.isSelf ? " (Tú)" : ""}</span>
          <span class="vx-meet-tile-badges">
            ${p.deafened ? `<span class="vx-meet-mini-ic is-warn" title="Audio silenciado">${meetIcon("deafenOff", 14)}</span>` : ""}
            ${!p.micOn ? `<span class="vx-meet-mini-ic is-red" title="Micrófono desactivado">${meetIcon("micOff", 14)}</span>` : ""}
          </span>
        </div>
      </div>
    `;
  }

  // ── 1. Minimalist Brutalist Lobby (Code + Open Rooms + Admin Create Only) ─
  function renderLobby() {
    const isAdmin = Boolean(isAdminFn?.());
    const roomsList = getMergedOpenRooms();

    const adminCreateHtml = isAdmin
      ? `
        <div class="vx-mb-admin-block">
          <div class="vx-mb-sec-head">
            <span class="vx-mb-index">02 / ADMIN</span>
            <button type="button" class="vx-mb-ghost-btn" data-meet-action="toggle-create">
              ${meetIcon(createPanelOpen ? "close" : "plus", 16)}
              <span>${createPanelOpen ? "Cancelar" : "Crear sala"}</span>
            </button>
          </div>
          ${
            createPanelOpen
              ? `
                <form id="vx-meet-create-form" class="vx-mb-create-form" autocomplete="off">
                  <div class="vx-mb-field">
                    <label for="vx-meet-create-title" class="vx-mb-label">Nombre de la sala</label>
                    <input
                      type="text"
                      id="vx-meet-create-title"
                      class="vx-mb-input"
                      maxlength="36"
                      placeholder="Ej. Reunión equipo (opcional)"
                      value="${escapeHtml(createTitleInput)}"
                    />
                  </div>
                  <div class="vx-mb-field">
                    <label for="vx-meet-create-pass" class="vx-mb-label">Contraseña de acceso</label>
                    <div class="vx-mb-input-row">
                      <input
                        type="text"
                        id="vx-meet-create-pass"
                        class="vx-mb-input is-mono"
                        maxlength="24"
                        placeholder="VXR-4829"
                        value="${escapeHtml(createPassInput)}"
                      />
                      <button type="button" class="vx-mb-sq-btn" data-meet-action="gen-create-pass" title="Generar código" aria-label="Generar código">
                        ${meetIcon("shuffle", 17)}
                      </button>
                    </div>
                  </div>
                  <button type="submit" class="vx-mb-primary-btn" ${creatingRoom ? "disabled" : ""}>
                    <span>${creatingRoom ? "Creando sala…" : "Crear y abrir sala"}</span>
                    <span aria-hidden="true">→</span>
                  </button>
                </form>
              `
              : ""
          }
        </div>
      `
      : "";

    const openRoomsHtml =
      roomsList.length > 0
        ? roomsList
            .map((r) => {
              const occ = getRoomOccupancyCount(r.roomId);
              const isFull = occ >= MAX_MEETING_PARTICIPANTS;
              const myReq = myRequestsByRoom.get(r.roomId);
              const roomPendingReqs = isAdmin
                ? pendingRequests.filter((req) => req.roomId === r.roomId)
                : [];

              let actionHtml = "";
              if (isAdmin) {
                actionHtml = `
                  <div class="vx-mb-room-acts">
                    <button type="button" class="vx-mb-row-btn is-solid" data-meet-action="admin-enter-room" data-room-id="${escapeHtml(r.roomId)}" ${isFull ? "disabled" : ""}>
                      Entrar
                    </button>
                    <button type="button" class="vx-mb-row-icon" data-meet-action="copy-room-direct" data-room-id="${escapeHtml(r.roomId)}" title="Copiar enlace directo">
                      ${meetIcon("link", 16)}
                    </button>
                    <button type="button" class="vx-mb-row-icon is-danger" data-meet-action="close-room" data-room-id="${escapeHtml(r.roomId)}" title="Cerrar sala">
                      ${meetIcon("power", 16)}
                    </button>
                  </div>
                `;
              } else if (isFull) {
                actionHtml = `<span class="vx-mb-full-lbl">Completa</span>`;
              } else if (myReq?.status === "approved") {
                actionHtml = `<button type="button" class="vx-mb-row-btn is-solid" data-meet-action="enter-approved-room" data-room-id="${escapeHtml(r.roomId)}">Entrar</button>`;
              } else if (myReq?.status === "pending") {
                actionHtml = `<button type="button" class="vx-mb-row-btn" data-meet-action="open-pending-room" data-room-id="${escapeHtml(r.roomId)}">En espera…</button>`;
              } else {
                actionHtml = `<button type="button" class="vx-mb-row-btn" data-meet-action="request-room" data-room-id="${escapeHtml(r.roomId)}">Pedir permiso</button>`;
              }

              const adminReqsInline =
                isAdmin && roomPendingReqs.length > 0
                  ? `<div class="vx-mb-inline-reqs">
                       ${roomPendingReqs
                         .map(
                           (req) => `
                             <div class="vx-mb-inline-req">
                               <span>${escapeHtml(req.name)} solicita entrar</span>
                               <div class="vx-mb-inline-req-acts">
                                 <button type="button" class="vx-mb-mini-approve" data-meet-action="approve-req" data-req-id="${escapeHtml(req.id)}">Admitir</button>
                                 <button type="button" class="vx-mb-mini-deny" data-meet-action="deny-req" data-req-id="${escapeHtml(req.id)}">Rechazar</button>
                               </div>
                             </div>
                           `,
                         )
                         .join("")}
                     </div>`
                  : "";

              return `
                <div class="vx-mb-room-item">
                  <div class="vx-mb-room-row">
                    <div class="vx-mb-room-info">
                      <div class="vx-mb-room-title">${escapeHtml(r.title)}</div>
                      <div class="vx-mb-room-meta">
                        <span>${escapeHtml(r.roomId)}</span>
                        <span>·</span>
                        <span>${occ} / ${MAX_MEETING_PARTICIPANTS}</span>
                      </div>
                    </div>
                    ${actionHtml}
                  </div>
                  ${adminReqsInline}
                </div>
              `;
            })
            .join("")
        : `<div class="vx-mb-empty">No hay salas abiertas ahora mismo.${isAdmin ? " Crea una sala para comenzar." : ""}</div>`;

    detachLiveVideosBeforeRerender();
    rootEl.innerHTML = `
      <div class="vx-mb-shell">
        <header class="vx-mb-topbar">
          <div class="vx-mb-brand">
            <img src="/favicon.svg?v=vaxur2" alt="VAXUR" class="vx-mb-logo" />
            <span>VAXUR MEET</span>
          </div>
          <button type="button" class="vx-mb-back" data-meet-action="close">
            ${meetIcon("arrowLeft", 17)}
            <span>Campus</span>
          </button>
        </header>

        <main class="vx-mb-grid">
          <section class="vx-mb-col vx-mb-col-entry">
            <span class="vx-mb-index">01 / ACCESO</span>
            <h1 class="vx-mb-h1">Entrar con código.</h1>

            <form id="vx-meet-code-form" class="vx-mb-code-form" autocomplete="off">
              <div class="vx-mb-input-row">
                <input
                  type="text"
                  id="vx-meet-code-input"
                  class="vx-mb-input is-mono is-lg"
                  maxlength="24"
                  placeholder="Código o contraseña"
                  value="${escapeHtml(lobbyCodeInput)}"
                />
                <button type="submit" class="vx-mb-submit-btn" ${lobbyChecking ? "disabled" : ""}>
                  ${lobbyChecking ? "…" : "Entrar"}
                </button>
              </div>
              ${lobbyError ? `<p class="vx-mb-err" role="alert">${escapeHtml(lobbyError)}</p>` : ""}
              ${rulesNotice ? `<p class="vx-mb-notice">${escapeHtml(rulesNotice)}</p>` : ""}
            </form>

            ${adminCreateHtml}
          </section>

          <section class="vx-mb-col vx-mb-col-rooms">
            <div class="vx-mb-sec-head">
              <span class="vx-mb-index">SALAS ABIERTAS</span>
              <span class="vx-mb-count">${roomsList.length}</span>
            </div>
            <div class="vx-mb-rooms-list">${openRoomsHtml}</div>
          </section>
        </main>
      </div>
    `;
  }

  // ── 2. Minimalist Brutalist Knock / Permission Waiting Screen ──────────────
  function renderKnock() {
    const room = knockRoom || { roomId: "", title: "Sala" };
    const occ = getRoomOccupancyCount(room.roomId);

    let bodyHtml = "";
    if (knockStatus === "pending") {
      bodyHtml = `
        <span class="vx-mb-index">EN ESPERA · ${escapeHtml(room.roomId)}</span>
        <h1 class="vx-mb-h1">${escapeHtml(room.title)}</h1>
        <div class="vx-mb-progress" aria-hidden="true"><span class="vx-mb-progress-bar"></span></div>
        <p class="vx-mb-sub">Esperando a que un administrador apruebe tu acceso.</p>
        <div class="vx-mb-knock-acts">
          <button type="button" class="vx-mb-row-btn" data-meet-action="cancel-knock">Cancelar solicitud</button>
        </div>
      `;
    } else if (knockStatus === "denied") {
      bodyHtml = `
        <span class="vx-mb-index">ACCESO DENEGADO</span>
        <h1 class="vx-mb-h1">${escapeHtml(room.title)}</h1>
        <p class="vx-mb-sub">Un administrador ha rechazado tu solicitud de entrada.</p>
        <div class="vx-mb-knock-acts">
          <button type="button" class="vx-mb-row-btn is-solid" data-meet-action="back-lobby">Volver</button>
        </div>
      `;
    } else if (knockStatus === "closed") {
      bodyHtml = `
        <span class="vx-mb-index">SALA CERRADA</span>
        <h1 class="vx-mb-h1">${escapeHtml(room.title)}</h1>
        <p class="vx-mb-sub">Esta reunión ya ha finalizado.</p>
        <div class="vx-mb-knock-acts">
          <button type="button" class="vx-mb-row-btn is-solid" data-meet-action="back-lobby">Volver</button>
        </div>
      `;
    } else if (knockStatus === "full") {
      bodyHtml = `
        <span class="vx-mb-index">AFORO COMPLETO (${MAX_MEETING_PARTICIPANTS}/${MAX_MEETING_PARTICIPANTS})</span>
        <h1 class="vx-mb-h1">${escapeHtml(room.title)}</h1>
        <p class="vx-mb-sub">La sala ha alcanzado el máximo de ${MAX_MEETING_PARTICIPANTS} personas.</p>
        <div class="vx-mb-knock-acts">
          <button type="button" class="vx-mb-row-btn is-solid" data-meet-action="back-lobby">Volver</button>
        </div>
      `;
    } else {
      bodyHtml = `
        <span class="vx-mb-index">SALA ABIERTA · ${occ}/${MAX_MEETING_PARTICIPANTS}</span>
        <h1 class="vx-mb-h1">${escapeHtml(room.title)}</h1>
        <p class="vx-mb-sub">Solicita permiso para entrar. Un administrador recibirá tu petición al instante.</p>
        ${knockError ? `<p class="vx-mb-err" role="alert">${escapeHtml(knockError)}</p>` : ""}
        <div class="vx-mb-knock-acts">
          <button type="button" class="vx-mb-primary-btn" data-meet-action="send-knock">
            <span>Pedir permiso</span>
            <span aria-hidden="true">→</span>
          </button>
          <button type="button" class="vx-mb-ghost-btn" data-meet-action="toggle-knock-pass">
            ${meetIcon("lock", 15)}
            <span>Tengo contraseña</span>
          </button>
        </div>
        ${
          knockShowPassInput
            ? `
              <form id="vx-meet-knock-pass-form" class="vx-mb-knock-pass" autocomplete="off">
                <div class="vx-mb-input-row">
                  <input
                    type="text"
                    id="vx-meet-knock-pass-input"
                    class="vx-mb-input is-mono"
                    maxlength="24"
                    placeholder="Contraseña de la sala"
                    value="${escapeHtml(knockPassInput)}"
                  />
                  <button type="submit" class="vx-mb-submit-btn">Entrar</button>
                </div>
              </form>
            `
            : ""
        }
      `;
    }

    detachLiveVideosBeforeRerender();
    rootEl.innerHTML = `
      <div class="vx-mb-shell">
        <header class="vx-mb-topbar">
          <div class="vx-mb-brand">
            <img src="/favicon.svg?v=vaxur2" alt="VAXUR" class="vx-mb-logo" />
            <span>VAXUR MEET</span>
          </div>
          <button type="button" class="vx-mb-back" data-meet-action="back-lobby">
            ${meetIcon("arrowLeft", 17)}
            <span>Salas</span>
          </button>
        </header>
        <main class="vx-mb-knock-wrap">
          <section class="vx-mb-knock-card">
            ${bodyHtml}
          </section>
        </main>
      </div>
    `;
  }

  // ── 3. Live Call Side Drawer (Chat / Personas + Admin Access / Ajustes) ────
  function renderSideDrawer(participants) {
    if (!sidePanel) return "";
    const allMsgs = chatMessages.length > 0 ? chatMessages : localFallbackMessages;

    if (sidePanel === "chat") {
      const msgsHtml =
        allMsgs.length > 0
          ? allMsgs
              .map((m) => {
                const isMine = m.fromUid === (myUid() || "local");
                const tStr = m.createdAtMs
                  ? new Date(m.createdAtMs).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
                  : "";
                return `<div class="vx-meet-chat-msg ${isMine ? "is-mine" : ""}">
                  <div class="vx-meet-chat-meta">
                    <strong>${escapeHtml(isMine ? "Tú" : m.fromName)}</strong>
                    <span>${escapeHtml(tStr)}</span>
                  </div>
                  <div class="vx-meet-chat-text">${escapeHtml(m.text)}</div>
                </div>`;
              })
              .join("")
          : `<div class="vx-meet-drawer-empty">Los mensajes de la llamada aparecen aquí para todos los participantes.</div>`;

      return `
        <aside class="vx-meet-drawer">
          <div class="vx-meet-drawer-head">
            <h3>Mensajes</h3>
            <button type="button" class="vx-meet-icon-close" data-meet-action="close-drawer" aria-label="Cerrar">${meetIcon("close", 20)}</button>
          </div>
          <div class="vx-meet-chat-list" id="vx-meet-chat-list">${msgsHtml}</div>
          <form id="vx-meet-chat-form" class="vx-meet-chat-form" autocomplete="off">
            <input type="text" id="vx-meet-chat-input" class="vx-meet-input" maxlength="340" placeholder="Enviar un mensaje…" />
            <button type="submit" class="vx-meet-send-btn" title="Enviar mensaje" aria-label="Enviar mensaje">${meetIcon("send", 18)}</button>
          </form>
        </aside>
      `;
    }

    if (sidePanel === "people") {
      const isAdmin = Boolean(isAdminFn?.());
      const roomReqs = isAdmin
        ? pendingRequests.filter((r) => r.roomId === activeCode)
        : [];

      const pendingSectionHtml =
        isAdmin && roomReqs.length > 0
          ? `
            <div class="vx-meet-req-block">
              <div class="vx-meet-req-head">Solicitudes pendientes (${roomReqs.length})</div>
              ${roomReqs
                .map(
                  (req) => `
                    <div class="vx-meet-req-row">
                      <span class="vx-meet-req-name">${escapeHtml(req.name)}</span>
                      <div class="vx-meet-req-acts">
                        <button type="button" class="vx-meet-req-yes" data-meet-action="approve-req" data-req-id="${escapeHtml(req.id)}" title="Admitir">Admitir</button>
                        <button type="button" class="vx-meet-req-no" data-meet-action="deny-req" data-req-id="${escapeHtml(req.id)}" title="Rechazar">${meetIcon("close", 15)}</button>
                      </div>
                    </div>
                  `,
                )
                .join("")}
            </div>
          `
          : "";

      const shareSectionHtml = isAdmin
        ? `
          <div class="vx-meet-access-block">
            <button type="button" class="vx-meet-copy-row" data-meet-action="copy-direct-link">
              ${meetIcon("link", 16)}
              <span>Copiar enlace directo</span>
            </button>
            <button type="button" class="vx-meet-copy-row is-subtle" data-meet-action="copy-request-link">
              ${meetIcon("copy", 16)}
              <span>Copiar enlace (con permiso)</span>
            </button>
            ${
              activeRoom?.passcode
                ? `<div class="vx-meet-pass-row">
                     <span class="vx-meet-pass-lbl">Contraseña</span>
                     <code class="vx-meet-pass-val">${escapeHtml(activeRoom.passcode)}</code>
                     <button type="button" class="vx-meet-mini-act" data-meet-action="copy-passcode" title="Copiar contraseña">${meetIcon("copy", 15)}</button>
                   </div>`
                : ""
            }
            <button type="button" class="vx-meet-close-room-btn" data-meet-action="close-room" data-room-id="${escapeHtml(activeCode)}">
              ${meetIcon("power", 15)}
              <span>Cerrar sala para todos</span>
            </button>
          </div>
        `
        : `
          <button type="button" class="vx-meet-copy-row is-subtle" data-meet-action="copy-request-link">
            ${meetIcon("link", 16)}
            <span>Copiar enlace de solicitud</span>
          </button>
        `;

      const rowsHtml = participants
        .map((p) => {
          const isPin = pinnedUid === p.uid;
          const isBig = enlargedUid === p.uid;
          return `<div class="vx-meet-person-row">
            <div class="vx-meet-person-left">
              <span class="vx-meet-person-av" style="--meet-col:${escapeHtml(p.topColor || "#3c4043")}">${escapeHtml((p.name || "V").slice(0, 1).toUpperCase())}</span>
              <div class="vx-meet-person-info">
                <div class="vx-meet-person-name">${escapeHtml(p.name)}${p.isSelf ? " (Tú)" : ""}</div>
                <div class="vx-meet-person-sub">
                  ${p.micOn ? "Micrófono activo" : "Silenciado"}${p.camOn ? " · Cámara" : ""}${p.screenOn ? " · Pantalla" : ""}${p.handRaised ? " · Mano levantada" : ""}
                </div>
              </div>
            </div>
            <div class="vx-meet-person-acts">
              <button type="button" class="vx-meet-mini-act ${isPin ? "is-active" : ""}" data-meet-action="pin" data-uid="${escapeHtml(p.uid)}" title="${isPin ? "Desfijar" : "Fijar"}">${meetIcon(isPin ? "pinOff" : "pin", 16)}</button>
              <button type="button" class="vx-meet-mini-act ${isBig ? "is-active" : ""}" data-meet-action="enlarge" data-uid="${escapeHtml(p.uid)}" title="${isBig ? "Tamaño normal" : "Aumentar tamaño"}">${meetIcon(isBig ? "minimize" : "maximize", 16)}</button>
              ${
                isAdmin && !p.isSelf
                  ? `<button type="button" class="vx-meet-mini-act is-danger" data-meet-action="kick-meet" data-uid="${escapeHtml(p.uid)}" title="Retirar de la reunión">${meetIcon("userX", 16)}</button>`
                  : ""
              }
            </div>
          </div>`;
        })
        .join("");

      return `
        <aside class="vx-meet-drawer">
          <div class="vx-meet-drawer-head">
            <h3>Personas (${participants.length}/${MAX_MEETING_PARTICIPANTS})</h3>
            <button type="button" class="vx-meet-icon-close" data-meet-action="close-drawer" aria-label="Cerrar">${meetIcon("close", 20)}</button>
          </div>
          <div class="vx-meet-drawer-body">
            ${pendingSectionHtml}
            ${shareSectionHtml}
            <div class="vx-meet-people-list">${rowsHtml}</div>
          </div>
        </aside>
      `;
    }

    // Settings / Devices drawer
    const micOpts = availableDevices.audioInputs
      .map(
        (d, i) =>
          `<option value="${escapeHtml(d.deviceId)}" ${d.deviceId === selectedAudioDeviceId ? "selected" : ""}>${escapeHtml(d.label || `Micrófono ${i + 1}`)}</option>`,
      )
      .join("");
    const camOpts = availableDevices.videoInputs
      .map(
        (d, i) =>
          `<option value="${escapeHtml(d.deviceId)}" ${d.deviceId === selectedVideoDeviceId ? "selected" : ""}>${escapeHtml(d.label || `Cámara ${i + 1}`)}</option>`,
      )
      .join("");

    return `
      <aside class="vx-meet-drawer">
        <div class="vx-meet-drawer-head">
          <h3>Vista y dispositivos</h3>
          <button type="button" class="vx-meet-icon-close" data-meet-action="close-drawer" aria-label="Cerrar">${meetIcon("close", 20)}</button>
        </div>
        <div class="vx-meet-drawer-body">
          <div class="vx-meet-setting-group">
            <div class="vx-meet-field">
              <span class="vx-meet-label">Diseño de la llamada</span>
              <div class="vx-meet-layout-seg">
                <button type="button" class="vx-meet-seg-btn ${layoutMode === "grid" ? "is-active" : ""}" data-meet-layout="grid">Cuadrícula</button>
                <button type="button" class="vx-meet-seg-btn ${layoutMode === "spotlight" ? "is-active" : ""}" data-meet-layout="spotlight">Foco</button>
                <button type="button" class="vx-meet-seg-btn ${layoutMode === "sidebar" ? "is-active" : ""}" data-meet-layout="sidebar">Lateral</button>
              </div>
            </div>
            <label class="vx-meet-field">
              <span class="vx-meet-label">Micrófono</span>
              <select id="vx-meet-mic-select" class="vx-meet-input">
                <option value="">Predeterminado del sistema</option>
                ${micOpts}
              </select>
            </label>
            <label class="vx-meet-field">
              <span class="vx-meet-label">Cámara</span>
              <select id="vx-meet-cam-select" class="vx-meet-input">
                <option value="">Predeterminada del sistema</option>
                ${camOpts}
              </select>
            </label>
          </div>
        </div>
      </aside>
    `;
  }

  // ── 4. Live Call Stage ─────────────────────────────────────────────────────
  function renderCall() {
    const isAdmin = Boolean(isAdminFn?.());
    const participants = getAllParticipantsList();
    const count = participants.length;
    const roomReqs = isAdmin ? pendingRequests.filter((r) => r.roomId === activeCode) : [];

    const effectiveFocusUid =
      enlargedUid && tileZoomScale >= 2
        ? enlargedUid
        : pinnedUid ||
          participants.find((p) => p.screenOn)?.uid ||
          participants.find((p) => p.speaking)?.uid ||
          participants[0]?.uid;

    const effectiveLayout =
      enlargedUid && tileZoomScale >= 2 ? "spotlight" : layoutMode;

    let stageHtml = "";
    if (effectiveLayout === "grid") {
      const gridCols = count <= 1 ? 1 : count <= 4 ? 2 : count <= 6 ? 3 : 4;
      stageHtml = `
        <div class="vx-meet-grid" data-cols="${gridCols}">
          ${participants.map((p) => renderTile(p)).join("")}
        </div>
      `;
    } else {
      const primary = participants.find((p) => p.uid === effectiveFocusUid) || participants[0];
      const others = participants.filter((p) => p.uid !== primary?.uid);
      stageHtml = `
        <div class="vx-meet-focus-wrap ${effectiveLayout === "sidebar" ? "is-sidebar" : "is-spotlight"}">
          <div class="vx-meet-primary-stage">
            ${primary ? renderTile(primary, { isStage: true }) : ""}
          </div>
          ${
            others.length > 0
              ? `<div class="vx-meet-strip">${others.map((p) => renderTile(p)).join("")}</div>`
              : ""
          }
        </div>
      `;
    }

    const knockBannerHtml =
      isAdmin && roomReqs.length > 0
        ? `
          <div class="vx-meet-knock-toast" role="alert">
            <div class="vx-meet-knock-toast-kicker">SOLICITUD DE ACCESO${roomReqs.length > 1 ? ` · +${roomReqs.length - 1}` : ""}</div>
            <div class="vx-meet-knock-toast-msg"><strong>${escapeHtml(roomReqs[0].name)}</strong> pide permiso para entrar</div>
            <div class="vx-meet-knock-toast-acts">
              <button type="button" class="vx-meet-kt-approve" data-meet-action="approve-req" data-req-id="${escapeHtml(roomReqs[0].id)}">Admitir</button>
              <button type="button" class="vx-meet-kt-deny" data-meet-action="deny-req" data-req-id="${escapeHtml(roomReqs[0].id)}">Rechazar</button>
            </div>
          </div>
        `
        : "";

    const reactionsPopoverHtml = reactionsOpen
      ? `<div class="vx-meet-react-pop">
           ${REACTION_EMOJIS.map((em) => `<button type="button" class="vx-meet-react-btn" data-meet-react="${em}">${em}</button>`).join("")}
         </div>`
      : "";

    const captionsHtml = captionsEnabled
      ? `<div class="vx-meet-captions"><span class="vx-meet-cc-tag">CC</span><span id="vx-meet-caption-text">${escapeHtml(captionText || "Escuchando…")}</span></div>`
      : "";

    const layoutTitle =
      layoutMode === "grid"
        ? "Vista: Cuadrícula (clic para cambiar)"
        : layoutMode === "spotlight"
          ? "Vista: Foco (clic para cambiar)"
          : "Vista: Barra lateral (clic para cambiar)";

    const roomLabel = activeRoom?.title || activeCode;

    detachLiveVideosBeforeRerender();
    rootEl.innerHTML = `
      <div class="vx-meet-shell">
        <header class="vx-meet-topbar">
          <div class="vx-meet-top-left">
            <span class="vx-meet-timer" id="vx-meet-timer">${formatCallTimer(Date.now() - callStartedAtMs)}</span>
            <span class="vx-meet-top-sep">|</span>
            <button type="button" class="vx-meet-code-link" data-meet-action="${isAdmin ? "copy-direct-link" : "copy-request-link"}" title="${isAdmin ? "Copiar enlace directo" : "Copiar enlace de la sala"}">
              <span>${escapeHtml(roomLabel)}</span>
              ${meetIcon("link", 15)}
            </button>
          </div>
          <div class="vx-meet-top-right">
            <span class="vx-meet-cap-text">${count} / ${MAX_MEETING_PARTICIPANTS}</span>
            <button type="button" class="vx-meet-top-icon" data-meet-action="cycle-layout" title="${layoutTitle}" aria-label="${layoutTitle}">
              ${meetIcon("layout", 20)}
            </button>
            <button type="button" class="vx-meet-top-icon" data-meet-action="fullscreen" title="Pantalla completa" aria-label="Pantalla completa">
              ${meetIcon("fullscreen", 19)}
            </button>
          </div>
        </header>

        ${rulesNotice ? `<div class="vx-meet-top-notice">${escapeHtml(rulesNotice)}</div>` : ""}

        <div class="vx-meet-workspace">
          <div class="vx-meet-stage-area">
            ${stageHtml}
            ${knockBannerHtml}
            <div class="vx-meet-reactions-layer" id="vx-meet-reactions-layer" aria-hidden="true"></div>
            ${captionsHtml}
          </div>
          ${renderSideDrawer(participants)}
        </div>

        <footer class="vx-meet-dock">
          ${reactionsPopoverHtml}
          <div class="vx-meet-dock-inner">
            <button type="button" class="vx-meet-ctrl ${!micEnabled || deafened ? "is-off" : ""}" data-meet-action="toggle-mic" title="${micEnabled && !deafened ? "Silenciar micrófono" : "Activar micrófono"}" aria-label="${micEnabled && !deafened ? "Silenciar micrófono" : "Activar micrófono"}">
              ${meetIcon(micEnabled && !deafened ? "mic" : "micOff", 22)}
            </button>
            <button type="button" class="vx-meet-ctrl ${!camEnabled ? "is-off" : ""}" data-meet-action="toggle-cam" title="${camEnabled ? "Desactivar cámara" : "Activar cámara"}" aria-label="${camEnabled ? "Desactivar cámara" : "Activar cámara"}">
              ${meetIcon(camEnabled ? "video" : "videoOff", 22)}
            </button>
            <button type="button" class="vx-meet-ctrl ${deafened ? "is-warn" : ""}" data-meet-action="toggle-deafen" title="${deafened ? "Reactivar audio" : "Ensordecer llamada"}" aria-label="${deafened ? "Reactivar audio" : "Ensordecer llamada"}">
              ${meetIcon(deafened ? "deafenOff" : "headphones", 22)}
            </button>
            <button type="button" class="vx-meet-ctrl ${screenSharing ? "is-live" : ""}" data-meet-action="toggle-screen" title="${screenSharing ? "Dejar de compartir pantalla" : "Compartir pantalla"}" aria-label="${screenSharing ? "Dejar de compartir pantalla" : "Compartir pantalla"}">
              ${meetIcon("screen", 22)}
            </button>
            <button type="button" class="vx-meet-ctrl ${handRaised ? "is-live" : ""}" data-meet-action="toggle-hand" title="${handRaised ? "Bajar la mano" : "Levantar la mano"}" aria-label="${handRaised ? "Bajar la mano" : "Levantar la mano"}">
              ${meetIcon("hand", 22)}
            </button>
            <button type="button" class="vx-meet-ctrl ${reactionsOpen ? "is-live" : ""}" data-meet-action="toggle-reactions" title="Enviar reacción" aria-label="Enviar reacción">
              ${meetIcon("smile", 22)}
            </button>
            <button type="button" class="vx-meet-ctrl ${captionsEnabled ? "is-live" : ""}" data-meet-action="toggle-captions" title="Subtítulos en directo" aria-label="Subtítulos en directo">
              ${meetIcon("captions", 22)}
            </button>
            <button type="button" class="vx-meet-ctrl ${sidePanel === "chat" ? "is-live" : ""}" data-meet-action="toggle-chat" title="Chat de la llamada" aria-label="Chat de la llamada">
              ${meetIcon("chat", 22)}
              ${unreadChatCount > 0 ? `<i class="vx-meet-badge-dot">${unreadChatCount}</i>` : ""}
            </button>
            <button type="button" class="vx-meet-ctrl ${sidePanel === "people" ? "is-live" : ""}" data-meet-action="toggle-people" title="Participantes (${count}/${MAX_MEETING_PARTICIPANTS})" aria-label="Participantes">
              ${meetIcon("users", 22)}
              ${roomReqs.length > 0 ? `<i class="vx-meet-badge-dot">${roomReqs.length}</i>` : `<i class="vx-meet-count-dot">${count}</i>`}
            </button>
            <button type="button" class="vx-meet-ctrl ${sidePanel === "settings" ? "is-live" : ""}" data-meet-action="toggle-settings" title="Vista y dispositivos" aria-label="Vista y dispositivos">
              ${meetIcon("settings", 22)}
            </button>
            <button type="button" class="vx-meet-hangup" data-meet-action="hangup" title="Salir de la llamada" aria-label="Salir de la llamada">
              ${meetIcon("phoneOff", 23)}
            </button>
          </div>
        </footer>
      </div>
    `;

    attachAllVideoStreams();
    const chatListEl = rootEl.querySelector("#vx-meet-chat-list");
    if (chatListEl) chatListEl.scrollTop = chatListEl.scrollHeight;
  }

  function render() {
    if (!openState) return;
    if (stage === "lobby") {
      renderLobby();
    } else if (stage === "knock") {
      renderKnock();
    } else {
      renderCall();
    }
  }

  // ── Event Delegation ───────────────────────────────────────────────────────
  rootEl.addEventListener("keydown", (ev) => {
    if (openState) ev.stopPropagation();
  });
  rootEl.addEventListener("keyup", (ev) => {
    if (openState) ev.stopPropagation();
  });

  rootEl.addEventListener("input", (ev) => {
    const id = ev.target?.id;
    if (id === "vx-meet-code-input") {
      lobbyCodeInput = ev.target.value;
      lobbyError = "";
    } else if (id === "vx-meet-create-title") {
      createTitleInput = ev.target.value;
    } else if (id === "vx-meet-create-pass") {
      createPassInput = ev.target.value;
    } else if (id === "vx-meet-knock-pass-input") {
      knockPassInput = ev.target.value;
      knockError = "";
    }
  });

  rootEl.addEventListener("change", async (ev) => {
    if (ev.target?.id === "vx-meet-mic-select") {
      selectedAudioDeviceId = ev.target.value || "";
      if (localCamStream) {
        for (const t of localCamStream.getAudioTracks()) {
          t.stop();
          localCamStream.removeTrack(t);
        }
      }
      if (micEnabled) await ensureLocalMedia({ wantAudio: true, wantVideo: false });
      render();
    } else if (ev.target?.id === "vx-meet-cam-select") {
      selectedVideoDeviceId = ev.target.value || "";
      if (localCamStream) {
        for (const t of localCamStream.getVideoTracks()) {
          t.stop();
          localCamStream.removeTrack(t);
        }
      }
      if (camEnabled) await ensureLocalMedia({ wantAudio: false, wantVideo: true });
      render();
    }
  });

  rootEl.addEventListener("submit", async (ev) => {
    const formId = ev.target?.id;
    if (formId === "vx-meet-code-form") {
      ev.preventDefault();
      const input = rootEl.querySelector("#vx-meet-code-input");
      await joinByAccessCode(input?.value || lobbyCodeInput);
      return;
    }
    if (formId === "vx-meet-create-form") {
      ev.preventDefault();
      const tEl = rootEl.querySelector("#vx-meet-create-title");
      const pEl = rootEl.querySelector("#vx-meet-create-pass");
      await createMeetingRoomAsAdmin({
        title: tEl?.value || createTitleInput,
        passcode: pEl?.value || createPassInput,
      });
      return;
    }
    if (formId === "vx-meet-knock-pass-form") {
      ev.preventDefault();
      const input = rootEl.querySelector("#vx-meet-knock-pass-input");
      const entered = normalizeMeetingCode(input?.value || knockPassInput);
      if (knockRoom && entered && normalizeMeetingCode(knockRoom.passcode) === entered) {
        const occ = await checkRoomOccupancy(knockRoom.roomId);
        if (occ.count >= MAX_MEETING_PARTICIPANTS) {
          knockStatus = "full";
          render();
          return;
        }
        await enterActiveCall(knockRoom, { cleanUrl: true });
      } else {
        knockError = "Contraseña incorrecta.";
        render();
      }
      return;
    }
    if (formId === "vx-meet-chat-form") {
      ev.preventDefault();
      const input = rootEl.querySelector("#vx-meet-chat-input");
      const text = input?.value || "";
      if (input) input.value = "";
      await sendMeetingChat(text);
    }
  });

  rootEl.addEventListener("click", async (ev) => {
    const layoutBtn = ev.target.closest("[data-meet-layout]");
    if (layoutBtn) {
      layoutMode = layoutBtn.dataset.meetLayout || "grid";
      enlargedUid = null;
      tileZoomScale = 1;
      render();
      return;
    }

    const reactBtn = ev.target.closest("[data-meet-react]");
    if (reactBtn) {
      void sendReaction(reactBtn.dataset.meetReact);
      return;
    }

    const actBtn = ev.target.closest("[data-meet-action]");
    if (!actBtn) return;
    const act = actBtn.dataset.meetAction;

    if (act === "close") {
      close({ pushUrl: true });
      return;
    }

    if (act === "back-lobby") {
      stopKnockListeners();
      knockRoom = null;
      knockStatus = "idle";
      knockError = "";
      stage = "lobby";
      onRouteChange?.("/meet", { replace: true });
      render();
      return;
    }

    if (act === "toggle-create") {
      if (!isAdminFn?.()) return;
      createPanelOpen = !createPanelOpen;
      if (createPanelOpen && !createPassInput) {
        createPassInput = generateMeetingCode("VXR");
      }
      render();
      return;
    }

    if (act === "gen-create-pass") {
      createPassInput = generateMeetingCode("VXR");
      render();
      return;
    }

    if (act === "admin-enter-room") {
      const rId = actBtn.dataset.roomId;
      const room = getMergedOpenRooms().find((r) => r.roomId === rId);
      if (room && isAdminFn?.()) {
        await enterActiveCall(room, { cleanUrl: true });
      }
      return;
    }

    if (act === "enter-approved-room") {
      const rId = actBtn.dataset.roomId;
      const room = getMergedOpenRooms().find((r) => r.roomId === rId);
      if (room) {
        const occ = await checkRoomOccupancy(room.roomId);
        if (occ.count >= MAX_MEETING_PARTICIPANTS) {
          lobbyError = `Sala completa (${MAX_MEETING_PARTICIPANTS}/${MAX_MEETING_PARTICIPANTS}).`;
          render();
          return;
        }
        await enterActiveCall(room, { cleanUrl: true });
      }
      return;
    }

    if (act === "open-pending-room") {
      const rId = actBtn.dataset.roomId;
      const room = getMergedOpenRooms().find((r) => r.roomId === rId);
      if (room) openKnockScreen(room, { autoPending: true });
      return;
    }

    if (act === "request-room") {
      const rId = actBtn.dataset.roomId;
      const room = getMergedOpenRooms().find((r) => r.roomId === rId);
      if (room) await submitAccessRequest(room, "directory");
      return;
    }

    if (act === "send-knock") {
      if (knockRoom) await submitAccessRequest(knockRoom, "link");
      return;
    }

    if (act === "cancel-knock") {
      await cancelAccessRequest();
      return;
    }

    if (act === "toggle-knock-pass") {
      knockShowPassInput = !knockShowPassInput;
      knockError = "";
      render();
      if (knockShowPassInput) rootEl.querySelector("#vx-meet-knock-pass-input")?.focus?.();
      return;
    }

    if (act === "approve-req") {
      await reviewAccessRequest(actBtn.dataset.reqId, "approved");
      return;
    }

    if (act === "deny-req") {
      await reviewAccessRequest(actBtn.dataset.reqId, "denied");
      return;
    }

    if (act === "close-room") {
      await closeMeetingRoomAsAdmin(actBtn.dataset.roomId || activeCode);
      return;
    }

    if (act === "copy-room-direct") {
      const rId = actBtn.dataset.roomId;
      const room = getMergedOpenRooms().find((r) => r.roomId === rId);
      if (room && isAdminFn?.()) {
        const url = getDirectInviteUrl(room);
        try {
          await navigator.clipboard.writeText(url);
          showToast?.("Enlace de acceso directo copiado", 2400);
        } catch {
          showToast?.(url, 3200);
        }
      }
      return;
    }

    if (act === "copy-direct-link") {
      if (!isAdminFn?.() || !activeRoom) return;
      const url = getDirectInviteUrl(activeRoom);
      try {
        await navigator.clipboard.writeText(url);
        showToast?.("Enlace de acceso directo copiado", 2400);
      } catch {
        showToast?.(url, 3200);
      }
      return;
    }

    if (act === "copy-request-link") {
      const url = getRequestInviteUrl(activeRoom || { roomId: activeCode });
      try {
        await navigator.clipboard.writeText(url);
        showToast?.("Enlace con solicitud de permiso copiado", 2400);
      } catch {
        showToast?.(url, 3200);
      }
      return;
    }

    if (act === "copy-passcode") {
      const pass = activeRoom?.passcode || "";
      if (!pass || !isAdminFn?.()) return;
      try {
        await navigator.clipboard.writeText(pass);
        showToast?.(`Contraseña copiada: ${pass}`, 2400);
      } catch {
        showToast?.(`Contraseña: ${pass}`, 2800);
      }
      return;
    }

    if (act === "toggle-mic") {
      micEnabled = !micEnabled;
      if (micEnabled && deafened) deafened = false;
      if (micEnabled) {
        await ensureLocalMedia({ wantAudio: true, wantVideo: false });
      } else {
        applyTrackEnabledStates();
      }
      void publishMyParticipantDoc();
      render();
      return;
    }

    if (act === "toggle-cam") {
      camEnabled = !camEnabled;
      if (camEnabled) {
        await ensureLocalMedia({ wantAudio: false, wantVideo: true });
      } else {
        if (localCamStream) {
          for (const vt of localCamStream.getVideoTracks()) {
            vt.stop();
            localCamStream.removeTrack(vt);
          }
        }
        await syncAllPeerTracksAndRenegotiate();
      }
      void publishMyParticipantDoc();
      render();
      return;
    }

    if (act === "toggle-deafen") {
      deafened = !deafened;
      if (deafened) micEnabled = false;
      applyTrackEnabledStates();
      void publishMyParticipantDoc();
      render();
      return;
    }

    if (act === "toggle-screen") {
      await toggleScreenShare();
      return;
    }

    if (act === "toggle-hand") {
      handRaised = !handRaised;
      void publishMyParticipantDoc();
      render();
      return;
    }

    if (act === "toggle-reactions") {
      reactionsOpen = !reactionsOpen;
      render();
      return;
    }

    if (act === "toggle-captions") {
      toggleLiveCaptions();
      return;
    }

    if (act === "cycle-layout") {
      const order = ["grid", "spotlight", "sidebar"];
      layoutMode = order[(order.indexOf(layoutMode) + 1) % order.length];
      enlargedUid = null;
      tileZoomScale = 1;
      render();
      return;
    }

    if (act === "fullscreen") {
      if (document.fullscreenElement) {
        void document.exitFullscreen?.().catch(() => {});
      } else {
        void rootEl.requestFullscreen?.().catch(() => {});
      }
      return;
    }

    if (act === "pin") {
      const uid = actBtn.dataset.uid;
      if (!uid) return;
      pinnedUid = pinnedUid === uid ? null : uid;
      if (pinnedUid && layoutMode === "grid") {
        layoutMode = "spotlight";
      }
      render();
      return;
    }

    if (act === "enlarge") {
      const uid = actBtn.dataset.uid;
      if (!uid) return;
      if (enlargedUid === uid) {
        if (tileZoomScale < 2) {
          tileZoomScale = 2;
          pinnedUid = uid;
        } else {
          enlargedUid = null;
          tileZoomScale = 1;
        }
      } else {
        enlargedUid = uid;
        tileZoomScale = layoutMode === "grid" ? 1.5 : 2;
        if (tileZoomScale >= 2) pinnedUid = uid;
      }
      render();
      return;
    }

    if (act === "kick-meet") {
      const targetUid = actBtn.dataset.uid;
      if (!targetUid || !isAdminFn?.()) return;
      await sendSignal({ toUid: targetUid, kind: "kick_from_meet", payload: {} });
      try {
        await deleteDoc(doc(db, "meetingParticipants", safeDocId(`${activeCode}_${targetUid}`)));
      } catch {
        // ignore
      }
      showToast?.("Usuario retirado de la sala de reuniones", 2400);
      return;
    }

    if (act === "toggle-chat") {
      sidePanel = sidePanel === "chat" ? null : "chat";
      if (sidePanel === "chat") unreadChatCount = 0;
      reactionsOpen = false;
      render();
      if (sidePanel === "chat") rootEl.querySelector("#vx-meet-chat-input")?.focus?.();
      return;
    }

    if (act === "toggle-people") {
      sidePanel = sidePanel === "people" ? null : "people";
      reactionsOpen = false;
      render();
      return;
    }

    if (act === "toggle-settings") {
      sidePanel = sidePanel === "settings" ? null : "settings";
      reactionsOpen = false;
      if (sidePanel === "settings") void refreshDevicesList().then(() => render());
      render();
      return;
    }

    if (act === "close-drawer") {
      sidePanel = null;
      render();
      return;
    }

    if (act === "hangup") {
      showToast?.("Has salido de la sala de reuniones", 2200);
      await leaveCallToLobby(true);
    }
  });

  window.addEventListener("pagehide", () => {
    if (stage === "call") {
      void removeMyParticipantDoc();
      stopAllLocalMedia();
    }
  });

  return {
    isOpen: () => openState,
    openLobby,
    close,
    refresh,
    dispose: () => {
      if (openState) close({ pushUrl: false });
    },
  };
}
