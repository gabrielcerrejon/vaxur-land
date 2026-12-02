// VAXUR MEET — Full-Featured Google Meet / Zoom / Teams / Skype Video Conference Room
// Built on WebRTC P2P Mesh (video, audio, screen share — $0 media server cost) +
// Firestore room-code signaling, presence (hard max 8 participants), reactions, hand raise, and live chat.

import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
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

function generateMeetingCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let part = "";
  for (let i = 0; i < 4; i++) {
    part += chars[Math.floor(Math.random() * chars.length)];
  }
  return `VXR-${part}`;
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
      dispose: () => {},
    };
  }

  let openState = false;
  let stage = "lobby"; // "lobby" | "call"
  let activeCode = "VAXUR-HQ";
  let lobbyCodeInput = "VAXUR-HQ";
  let lobbyOccupancy = null; // null | number
  let lobbyChecking = false;
  let lobbyError = "";
  let rulesNotice = "";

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

  // ── Join / Leave Meeting Lifecycle ─────────────────────────────────────────
  async function joinMeetingWithCode(rawCode) {
    const code = normalizeMeetingCode(rawCode);
    if (code.length < 2) {
      lobbyError = "Introduce un código de reunión válido (mínimo 2 caracteres).";
      render();
      return;
    }
    lobbyChecking = true;
    lobbyError = "";
    render();

    const occ = await checkRoomOccupancy(code);
    lobbyChecking = false;
    lobbyOccupancy = occ.count;

    if (occ.count >= MAX_MEETING_PARTICIPANTS) {
      lobbyError = `Esta sala está completa (${MAX_MEETING_PARTICIPANTS}/${MAX_MEETING_PARTICIPANTS} personas). Prueba otro código o espera a que alguien salga.`;
      render();
      return;
    }

    activeCode = code;
    lobbyCodeInput = code;
    stage = "call";
    callStartedAtMs = Date.now();
    unreadChatCount = 0;
    localFallbackMessages = [];
    chatMessages = [];
    seenSignalIds.clear();
    onRouteChange?.(`/meet/${code}`);

    // Request mic/cam if enabled in lobby
    if (micEnabled || camEnabled) {
      await ensureLocalMedia({ wantAudio: micEnabled, wantVideo: camEnabled });
    }
    if (!openState || stage !== "call") return;

    startMeetingFirestoreListeners(code);
    await publishMyParticipantDoc();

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

    showToast?.(`Conectado a la sala ${code}`, 2400);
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
    await removeMyParticipantDoc();
    for (const peerUid of [...rtcPeers.keys()]) {
      removeRtcPeer(peerUid);
    }
    remoteParticipants.clear();
    stopAllLocalMedia();
    pinnedUid = null;
    enlargedUid = null;
    tileZoomScale = 1;
    handRaised = false;
    deafened = false;
    sidePanel = null;
    reactionsOpen = false;
    stage = "lobby";

    if (closeWholeOverlay) {
      close({ pushUrl: true });
    } else {
      render();
    }
  }

  function openLobby({ code = "", pushUrl = true } = {}) {
    if (openState) return;
    openState = true;
    stage = "lobby";
    lobbyError = "";
    rulesNotice = "";
    const nextCode = normalizeMeetingCode(code) || lobbyCodeInput || "VAXUR-HQ";
    lobbyCodeInput = nextCode;
    activeCode = nextCode;
    rootEl.hidden = false;
    syncBodyFlag();
    onOpenChange?.(true);
    if (pushUrl) {
      onRouteChange?.(code ? `/meet/${nextCode}` : "/meet");
    }
    void refreshDevicesList();
    void checkRoomOccupancy(nextCode).then((occ) => {
      lobbyOccupancy = occ.count;
      if (openState && stage === "lobby") render();
    });
    render();
  }

  function close({ pushUrl = true } = {}) {
    if (!openState) return;
    if (stage === "call") {
      void leaveCallToLobby(false);
    } else {
      stopAllLocalMedia();
    }
    openState = false;
    clearVideoPool();
    rootEl.hidden = true;
    rootEl.innerHTML = "";
    syncBodyFlag();
    onOpenChange?.(false);
    if (pushUrl) {
      onRouteChange?.("/");
    }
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

    // Lobby preview video slot
    const lobbySlot = rootEl.querySelector('[data-meet-video-slot="__lobby__"]');
    if (lobbySlot) {
      const stream = getLocalPreviewStream();
      if (stream) {
        activeSlotKeys.add("__lobby__");
        const vid = getOrCreateVideoElement("__lobby__", { muted: true });
        if (vid.srcObject !== stream) vid.srcObject = stream;
        lobbySlot.replaceWith(vid);
        if (vid.paused) vid.play?.().catch(() => {});
      }
    }

    // Call stage video slots (reuse existing <video> elements so playback never stutters)
    const selfId = myUid() || "self";
    const slots = rootEl.querySelectorAll("[data-meet-video-slot]");
    slots.forEach((slot) => {
      const uid = slot.dataset.meetVideoSlot;
      if (!uid || uid === "__lobby__") return;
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

    // Release unused video elements from pool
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
      : `<div class="vx-meet-avatar-fallback" style="--meet-col:${escapeHtml(p.topColor || "#10b981")}">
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

  function renderLobby() {
    const hasCam = Boolean(getLocalPreviewStream());
    const initial = myDisplayName().slice(0, 1).toUpperCase();
    const occText =
      lobbyOccupancy === null
        ? "Comprobando aforo…"
        : lobbyOccupancy >= MAX_MEETING_PARTICIPANTS
          ? `Sala completa (${MAX_MEETING_PARTICIPANTS}/${MAX_MEETING_PARTICIPANTS})`
          : `${lobbyOccupancy} de ${MAX_MEETING_PARTICIPANTS} en sala`;

    detachLiveVideosBeforeRerender();
    rootEl.innerHTML = `
      <div class="vx-meet-lobby">
        <header class="vx-meet-lobby-head">
          <div class="vx-meet-brand">
            <img src="/favicon.svg?v=vaxur2" alt="VAXUR" class="vx-meet-logo" />
            <span class="vx-meet-brand-title">Vaxur Meet</span>
          </div>
          <button type="button" class="vx-meet-text-link" data-meet-action="close">
            ${meetIcon("arrowLeft", 18)}
            <span>Volver al campus</span>
          </button>
        </header>

        <div class="vx-meet-lobby-grid">
          <div class="vx-meet-preview-box">
            <div class="vx-meet-preview-frame ${hasCam ? "is-mirror" : ""}">
              ${
                hasCam
                  ? `<span class="vx-meet-video-slot" data-meet-video-slot="__lobby__"></span>`
                  : `<div class="vx-meet-avatar-fallback" style="--meet-col:${escapeHtml(myColor())}">
                       <span>${escapeHtml(initial)}</span>
                     </div>`
              }
              <div class="vx-meet-preview-status">
                <span class="vx-meet-preview-name">${escapeHtml(myDisplayName())}</span>
                <span class="vx-meet-preview-cap ${lobbyOccupancy >= MAX_MEETING_PARTICIPANTS ? "is-full" : ""}">${escapeHtml(occText)}</span>
              </div>
              <div class="vx-meet-preview-controls">
                <button type="button" class="vx-meet-round-btn ${!micEnabled ? "is-off" : ""}" data-meet-action="toggle-mic" title="${micEnabled ? "Silenciar micrófono" : "Activar micrófono"}" aria-label="${micEnabled ? "Silenciar micrófono" : "Activar micrófono"}">
                  ${meetIcon(micEnabled ? "mic" : "micOff", 22)}
                </button>
                <button type="button" class="vx-meet-round-btn ${!camEnabled ? "is-off" : ""}" data-meet-action="toggle-cam" title="${camEnabled ? "Apagar cámara" : "Encender cámara"}" aria-label="${camEnabled ? "Apagar cámara" : "Encender cámara"}">
                  ${meetIcon(camEnabled ? "video" : "videoOff", 22)}
                </button>
              </div>
            </div>
          </div>

          <div class="vx-meet-join-panel">
            <h1 class="vx-meet-title">¿Listo para unirte?</h1>
            <p class="vx-meet-join-sub">
              Introduce el código de reunión para entrar con tu equipo. Aforo máximo de ${MAX_MEETING_PARTICIPANTS} personas por sala.
            </p>

            <form id="vx-meet-code-form" class="vx-meet-code-form" autocomplete="off">
              <div class="vx-meet-field">
                <label for="vx-meet-code-input" class="vx-meet-label">Código de sala</label>
                <div class="vx-meet-code-row">
                  <input
                    type="text"
                    id="vx-meet-code-input"
                    class="vx-meet-input"
                    maxlength="24"
                    placeholder="VAXUR-HQ"
                    value="${escapeHtml(lobbyCodeInput)}"
                  />
                  <button type="button" class="vx-meet-icon-btn" data-meet-action="gen-code" title="Generar código nuevo" aria-label="Generar código nuevo">
                    ${meetIcon("shuffle", 19)}
                  </button>
                  <button type="button" class="vx-meet-icon-btn" data-meet-action="copy-invite" title="Copiar código e invitación" aria-label="Copiar código e invitación">
                    ${meetIcon("copy", 19)}
                  </button>
                </div>
              </div>

              <div class="vx-meet-preset-row">
                <span class="vx-meet-preset-hint">Salas rápidas:</span>
                <button type="button" class="vx-meet-inline-link" data-meet-preset="VAXUR-HQ">VAXUR-HQ</button>
                <span class="vx-meet-sep">·</span>
                <button type="button" class="vx-meet-inline-link" data-meet-preset="DAILY-SYNC">DAILY-SYNC</button>
              </div>

              ${lobbyError ? `<div class="vx-meet-err">${escapeHtml(lobbyError)}</div>` : ""}
              ${rulesNotice ? `<div class="vx-meet-notice">${escapeHtml(rulesNotice)}</div>` : ""}

              <button type="submit" class="vx-meet-primary-btn" ${lobbyChecking ? "disabled" : ""}>
                ${lobbyChecking ? "Comprobando aforo…" : "Unirse ahora"}
              </button>
            </form>
          </div>
        </div>
      </div>
    `;
    attachAllVideoStreams();
  }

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
            <h3>Mensajes de la llamada</h3>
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
      const rowsHtml = participants
        .map((p) => {
          const isPin = pinnedUid === p.uid;
          const isBig = enlargedUid === p.uid;
          return `<div class="vx-meet-person-row">
            <div class="vx-meet-person-left">
              <span class="vx-meet-person-av" style="--meet-col:${escapeHtml(p.topColor || "#10b981")}">${escapeHtml((p.name || "V").slice(0, 1).toUpperCase())}</span>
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
            <button type="button" class="vx-meet-copy-row" data-meet-action="copy-invite">
              ${meetIcon("copy", 17)}
              <span>Copiar código de invitación (${escapeHtml(activeCode)})</span>
            </button>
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

  function renderCall() {
    const participants = getAllParticipantsList();
    const count = participants.length;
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

    detachLiveVideosBeforeRerender();
    rootEl.innerHTML = `
      <div class="vx-meet-shell">
        <header class="vx-meet-topbar">
          <div class="vx-meet-top-left">
            <span class="vx-meet-timer" id="vx-meet-timer">${formatCallTimer(Date.now() - callStartedAtMs)}</span>
            <span class="vx-meet-top-sep">|</span>
            <button type="button" class="vx-meet-code-link" data-meet-action="copy-invite" title="Copiar código e invitación">
              <span>${escapeHtml(activeCode)}</span>
              ${meetIcon("copy", 15)}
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
              <i class="vx-meet-count-dot">${count}</i>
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
    if (ev.target?.id === "vx-meet-code-input") {
      lobbyCodeInput = ev.target.value;
      lobbyError = "";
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
    if (ev.target?.id === "vx-meet-code-form") {
      ev.preventDefault();
      const input = rootEl.querySelector("#vx-meet-code-input");
      await joinMeetingWithCode(input?.value || lobbyCodeInput);
      return;
    }
    if (ev.target?.id === "vx-meet-chat-form") {
      ev.preventDefault();
      const input = rootEl.querySelector("#vx-meet-chat-input");
      const text = input?.value || "";
      if (input) input.value = "";
      await sendMeetingChat(text);
    }
  });

  rootEl.addEventListener("click", async (ev) => {
    const presetBtn = ev.target.closest("[data-meet-preset]");
    if (presetBtn) {
      const code = normalizeMeetingCode(presetBtn.dataset.meetPreset);
      lobbyCodeInput = code;
      lobbyError = "";
      render();
      const occ = await checkRoomOccupancy(code);
      lobbyOccupancy = occ.count;
      render();
      return;
    }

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

    if (act === "gen-code") {
      lobbyCodeInput = generateMeetingCode();
      lobbyOccupancy = 0;
      lobbyError = "";
      render();
      return;
    }

    if (act === "copy-invite") {
      const code = normalizeMeetingCode(stage === "call" ? activeCode : lobbyCodeInput) || "VAXUR-HQ";
      const inviteUrl = `${window.location.origin}/meet/${code}`;
      try {
        await navigator.clipboard.writeText(`Únete a VAXUR Meet · Código: ${code} · ${inviteUrl}`);
        showToast?.(`Copiado: código ${code} y enlace`, 2600);
      } catch {
        showToast?.(`Código de reunión: ${code}`, 2600);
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
    dispose: () => {
      if (openState) close({ pushUrl: false });
    },
  };
}
