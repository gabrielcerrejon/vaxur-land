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
            width: { ideal: 1280, max: 1920 },
            height: { ideal: 720, max: 1080 },
            frameRate: { ideal: 24, max: 30 },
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
        video: { frameRate: { ideal: 24, max: 30 } },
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
          snap.forEach((docSnap) => {
            const d = docSnap.data() || {};
            if (!d.uid || d.uid === uid) return;
            if (now - (Number(d.updatedAtMs) || 0) > PARTICIPANT_STALE_MS) return;
            activeUids.add(d.uid);
            const isNew = !remoteParticipants.has(d.uid);
            remoteParticipants.set(d.uid, {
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
            });
            // Auto-spotlight anyone who starts sharing screen
            if (d.screenOn && !pinnedUid) {
              pinnedUid = d.uid;
              if (layoutMode === "grid") layoutMode = "spotlight";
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
            }
          }
          render();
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
    rootEl.hidden = true;
    rootEl.innerHTML = "";
    syncBodyFlag();
    onOpenChange?.(false);
    if (pushUrl) {
      onRouteChange?.("/");
    }
  }

  // ── Video Stream Attachment & Speaking Ring Updates (No Flicker!) ──────────
  function updateSpeakingRingsOnly() {
    const selfId = myUid() || "self";
    const selfTile = rootEl.querySelector(`[data-meet-tile="${CSS.escape(selfId)}"]`);
    if (selfTile) {
      selfTile.classList.toggle("is-speaking", Boolean(localSpeaking && micEnabled && !deafened));
    }
  }

  function attachAllVideoStreams() {
    if (!openState) return;
    // Lobby preview video
    const lobbyVid = rootEl.querySelector("#vx-meet-lobby-video");
    if (lobbyVid) {
      const stream = getLocalPreviewStream();
      if (stream) {
        if (lobbyVid.srcObject !== stream) lobbyVid.srcObject = stream;
        lobbyVid.play?.().catch(() => {});
      } else {
        lobbyVid.srcObject = null;
      }
    }

    // Call stage videos
    const selfId = myUid() || "self";
    const videoEls = rootEl.querySelectorAll("video[data-meet-video-uid]");
    videoEls.forEach((vid) => {
      const uid = vid.dataset.meetVideoUid;
      if (uid === selfId) {
        const s = getLocalPreviewStream();
        if (s && vid.srcObject !== s) {
          vid.srcObject = s;
        }
        vid.muted = true;
        vid.play?.().catch(() => {});
      } else {
        const peer = rtcPeers.get(uid);
        if (peer?.stream && peer.stream.getVideoTracks().length > 0) {
          if (vid.srcObject !== peer.stream) {
            vid.srcObject = peer.stream;
          }
          vid.muted = true; // audio played cleanly by dedicated peer.audioEl
          vid.play?.().catch(() => {});
        }
      }
    });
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
      ? `<video class="vx-meet-video" data-meet-video-uid="${escapeHtml(p.uid)}" autoplay playsinline muted></video>`
      : `<div class="vx-meet-avatar-fallback" style="--meet-col:${escapeHtml(p.topColor || "#10b981")}">
           <span>${escapeHtml(initial)}</span>
         </div>`;

    return `
      <div class="${cls}" data-meet-tile="${escapeHtml(p.uid)}"${zoomStyle}>
        ${mediaHtml}
        <div class="vx-meet-tile-top">
          ${isPinned ? `<span class="vx-meet-pill-tag is-pin">📌 Fijado</span>` : ""}
          ${p.screenOn ? `<span class="vx-meet-pill-tag is-screen">🖥️ Pantalla</span>` : ""}
          ${p.handRaised ? `<span class="vx-meet-pill-tag is-hand">✋ Mano</span>` : ""}
          <div class="vx-meet-tile-actions">
            <button type="button" class="vx-meet-tile-btn ${isPinned ? "is-active" : ""}" data-meet-action="pin" data-uid="${escapeHtml(p.uid)}" title="${isPinned ? "Desfijar" : "Fijar usuario"}">📌</button>
            <button type="button" class="vx-meet-tile-btn ${isEnlarged ? "is-active" : ""}" data-meet-action="enlarge" data-uid="${escapeHtml(p.uid)}" title="${isEnlarged ? "Tamaño normal" : "Aumentar tamaño"}">${isEnlarged ? "⤡" : "⤢"}</button>
          </div>
        </div>
        <div class="vx-meet-tile-foot">
          <span class="vx-meet-tile-name">${escapeHtml(p.name)}${p.isSelf ? " (Tú)" : ""}</span>
          <span class="vx-meet-tile-badges">
            ${p.deafened ? `<span class="vx-meet-mini-ic is-red" title="Ensordecido">🔇</span>` : ""}
            ${!p.micOn ? `<span class="vx-meet-mini-ic is-red" title="Micrófono silenciado">🎙️✕</span>` : ""}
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
          : `${lobbyOccupancy} / ${MAX_MEETING_PARTICIPANTS} personas dentro`;

    rootEl.innerHTML = `
      <div class="vx-meet-lobby">
        <div class="vx-meet-lobby-head">
          <div class="vx-meet-brand">
            <img src="/favicon.svg?v=vaxur2" alt="VAXUR" class="vx-meet-logo" />
            <div>
              <div class="vx-meet-kicker">GRAN SALA DE REUNIONES · VAXUR HQ</div>
              <h1 class="vx-meet-title">Bienvenido a VAXUR Meet</h1>
            </div>
          </div>
          <button type="button" class="vx-meet-close-btn" data-meet-action="close">← Volver al campus</button>
        </div>

        <div class="vx-meet-lobby-grid">
          <div class="vx-meet-preview-box">
            <div class="vx-meet-preview-frame ${hasCam ? "is-mirror" : ""}">
              ${
                hasCam
                  ? `<video id="vx-meet-lobby-video" class="vx-meet-video" autoplay playsinline muted></video>`
                  : `<div class="vx-meet-avatar-fallback" style="--meet-col:${escapeHtml(myColor())}">
                       <span>${escapeHtml(initial)}</span>
                     </div>`
              }
              <div class="vx-meet-preview-status">
                <span>${escapeHtml(myDisplayName())}</span>
                <span class="vx-meet-cap-pill ${lobbyOccupancy >= MAX_MEETING_PARTICIPANTS ? "is-full" : ""}">${escapeHtml(occText)}</span>
              </div>
              <div class="vx-meet-preview-controls">
                <button type="button" class="vx-meet-round-btn ${!micEnabled ? "is-off" : ""}" data-meet-action="toggle-mic" title="${micEnabled ? "Silenciar micrófono" : "Activar micrófono"}">
                  ${micEnabled ? "🎙️" : "🔇"}
                </button>
                <button type="button" class="vx-meet-round-btn ${!camEnabled ? "is-off" : ""}" data-meet-action="toggle-cam" title="${camEnabled ? "Apagar cámara" : "Encender cámara"}">
                  ${camEnabled ? "📹" : "📷✕"}
                </button>
              </div>
            </div>
          </div>

          <div class="vx-meet-join-panel">
            <h2>Introduce el código de reunión</h2>
            <p class="vx-meet-join-sub">
              Comparte el mismo código con tu equipo para entrar en la misma videollamada con cámara, micrófono, pantalla compartida y chat. Aforo máximo: <strong>${MAX_MEETING_PARTICIPANTS} personas</strong>.
            </p>

            <form id="vx-meet-code-form" class="vx-meet-code-form" autocomplete="off">
              <label class="vx-meet-field">
                <span>Código de acceso</span>
                <div class="vx-meet-code-row">
                  <input
                    type="text"
                    id="vx-meet-code-input"
                    class="vx-meet-input"
                    maxlength="24"
                    placeholder="Ej. VAXUR-HQ o VXR-4829"
                    value="${escapeHtml(lobbyCodeInput)}"
                  />
                  <button type="button" class="vx-meet-sec-btn" data-meet-action="gen-code" title="Generar código aleatorio">Nuevo</button>
                </div>
              </label>

              <div class="vx-meet-quick-chips">
                <button type="button" class="vx-meet-chip" data-meet-preset="VAXUR-HQ">Sala General · VAXUR-HQ</button>
                <button type="button" class="vx-meet-chip" data-meet-preset="DAILY-SYNC">Daily · DAILY-SYNC</button>
                <button type="button" class="vx-meet-chip" data-meet-action="copy-invite">Copiar invitación</button>
              </div>

              ${lobbyError ? `<div class="vx-meet-err">${escapeHtml(lobbyError)}</div>` : ""}
              ${rulesNotice ? `<div class="vx-meet-notice">${escapeHtml(rulesNotice)}</div>` : ""}

              <button type="submit" class="vx-meet-primary-btn" ${lobbyChecking ? "disabled" : ""}>
                ${lobbyChecking ? "Comprobando aforo…" : "Entrar a la sala de reuniones →"}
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
          : `<div class="vx-meet-drawer-empty">Aún no hay mensajes en esta reunión. Escribe abajo para todo el grupo.</div>`;

      return `
        <aside class="vx-meet-drawer">
          <div class="vx-meet-drawer-head">
            <strong>Chat de la reunión</strong>
            <button type="button" class="vx-meet-icon-close" data-meet-action="close-drawer">×</button>
          </div>
          <div class="vx-meet-chat-list" id="vx-meet-chat-list">${msgsHtml}</div>
          <form id="vx-meet-chat-form" class="vx-meet-chat-form" autocomplete="off">
            <input type="text" id="vx-meet-chat-input" class="vx-meet-input" maxlength="340" placeholder="Enviar mensaje a todos…" />
            <button type="submit" class="vx-meet-send-btn">Enviar</button>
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
              <div>
                <div class="vx-meet-person-name">${escapeHtml(p.name)}${p.isSelf ? " (Tú)" : ""}</div>
                <div class="vx-meet-person-sub">
                  ${p.micOn ? "🎙️ Micro" : "🔇 Silenciado"} · ${p.camOn ? "📹 Cám" : "Cám off"}${p.screenOn ? " · 🖥️ Pantalla" : ""}${p.handRaised ? " · ✋" : ""}
                </div>
              </div>
            </div>
            <div class="vx-meet-person-acts">
              <button type="button" class="vx-meet-mini-act ${isPin ? "is-active" : ""}" data-meet-action="pin" data-uid="${escapeHtml(p.uid)}" title="Fijar">📌</button>
              <button type="button" class="vx-meet-mini-act ${isBig ? "is-active" : ""}" data-meet-action="enlarge" data-uid="${escapeHtml(p.uid)}" title="Aumentar tamaño">⤢</button>
              ${
                isAdmin && !p.isSelf
                  ? `<button type="button" class="vx-meet-mini-act is-danger" data-meet-action="kick-meet" data-uid="${escapeHtml(p.uid)}" title="Expulsar de la reunión">✕</button>`
                  : ""
              }
            </div>
          </div>`;
        })
        .join("");

      return `
        <aside class="vx-meet-drawer">
          <div class="vx-meet-drawer-head">
            <strong>Participantes (${participants.length} / ${MAX_MEETING_PARTICIPANTS})</strong>
            <button type="button" class="vx-meet-icon-close" data-meet-action="close-drawer">×</button>
          </div>
          <div class="vx-meet-drawer-body">
            <button type="button" class="vx-meet-sec-btn is-full" data-meet-action="copy-invite">📋 Copiar código e invitación (${escapeHtml(activeCode)})</button>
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
          <strong>Vista y dispositivos</strong>
          <button type="button" class="vx-meet-icon-close" data-meet-action="close-drawer">×</button>
        </div>
        <div class="vx-meet-drawer-body">
          <div class="vx-meet-setting-group">
            <label class="vx-meet-field">
              <span>Diseño de la llamada</span>
              <div class="vx-meet-layout-btns">
                <button type="button" class="vx-meet-chip ${layoutMode === "grid" ? "is-active" : ""}" data-meet-layout="grid">Cuadrícula</button>
                <button type="button" class="vx-meet-chip ${layoutMode === "spotlight" ? "is-active" : ""}" data-meet-layout="spotlight">Foco</button>
                <button type="button" class="vx-meet-chip ${layoutMode === "sidebar" ? "is-active" : ""}" data-meet-layout="sidebar">Barra lateral</button>
              </div>
            </label>
            <label class="vx-meet-field">
              <span>Micrófono</span>
              <select id="vx-meet-mic-select" class="vx-meet-input">
                <option value="">Predeterminado del sistema</option>
                ${micOpts}
              </select>
            </label>
            <label class="vx-meet-field">
              <span>Cámara</span>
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

    const layoutLabel =
      layoutMode === "grid" ? "Cuadrícula" : layoutMode === "spotlight" ? "Foco" : "Lateral";

    rootEl.innerHTML = `
      <div class="vx-meet-shell">
        <header class="vx-meet-topbar">
          <div class="vx-meet-top-left">
            <span class="vx-meet-live-dot"></span>
            <strong class="vx-meet-brand-sm">VAXUR MEET</strong>
            <button type="button" class="vx-meet-code-pill" data-meet-action="copy-invite" title="Copiar código e invitación">
              ${escapeHtml(activeCode)} · 📋
            </button>
            <span class="vx-meet-timer" id="vx-meet-timer">${formatCallTimer(Date.now() - callStartedAtMs)}</span>
          </div>
          <div class="vx-meet-top-right">
            <span class="vx-meet-cap-badge">${count} / ${MAX_MEETING_PARTICIPANTS}</span>
            <button type="button" class="vx-meet-top-btn" data-meet-action="cycle-layout" title="Cambiar vista de la llamada">
              ⊞ ${layoutLabel}
            </button>
            <button type="button" class="vx-meet-top-btn" data-meet-action="fullscreen" title="Pantalla completa">⛶</button>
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
            <button type="button" class="vx-meet-ctrl ${!micEnabled || deafened ? "is-off" : ""}" data-meet-action="toggle-mic" title="${micEnabled ? "Silenciar micrófono" : "Activar micrófono"}">
              <span class="vx-meet-ctrl-ic">${micEnabled && !deafened ? "🎙️" : "🔇"}</span>
              <span class="vx-meet-ctrl-lbl">${micEnabled && !deafened ? "Micro" : "Mute"}</span>
            </button>
            <button type="button" class="vx-meet-ctrl ${!camEnabled ? "is-off" : ""}" data-meet-action="toggle-cam" title="${camEnabled ? "Apagar cámara" : "Encender cámara"}">
              <span class="vx-meet-ctrl-ic">${camEnabled ? "📹" : "📷"}</span>
              <span class="vx-meet-ctrl-lbl">${camEnabled ? "Cámara" : "Cám off"}</span>
            </button>
            <button type="button" class="vx-meet-ctrl ${deafened ? "is-warn" : ""}" data-meet-action="toggle-deafen" title="Ensordecer audio de la llamada">
              <span class="vx-meet-ctrl-ic">${deafened ? "🔕" : "🎧"}</span>
              <span class="vx-meet-ctrl-lbl">${deafened ? "Sordo" : "Audio"}</span>
            </button>
            <button type="button" class="vx-meet-ctrl ${screenSharing ? "is-live" : ""}" data-meet-action="toggle-screen" title="Compartir pantalla">
              <span class="vx-meet-ctrl-ic">🖥️</span>
              <span class="vx-meet-ctrl-lbl">${screenSharing ? "Parar" : "Pantalla"}</span>
            </button>
            <button type="button" class="vx-meet-ctrl ${handRaised ? "is-live" : ""}" data-meet-action="toggle-hand" title="Levantar la mano">
              <span class="vx-meet-ctrl-ic">✋</span>
              <span class="vx-meet-ctrl-lbl">Mano</span>
            </button>
            <button type="button" class="vx-meet-ctrl ${reactionsOpen ? "is-live" : ""}" data-meet-action="toggle-reactions" title="Enviar reacción">
              <span class="vx-meet-ctrl-ic">😊</span>
              <span class="vx-meet-ctrl-lbl">Reacción</span>
            </button>
            <button type="button" class="vx-meet-ctrl ${captionsEnabled ? "is-live" : ""}" data-meet-action="toggle-captions" title="Subtítulos en directo">
              <span class="vx-meet-ctrl-ic">CC</span>
              <span class="vx-meet-ctrl-lbl">Subtít.</span>
            </button>
            <button type="button" class="vx-meet-ctrl ${sidePanel === "chat" ? "is-live" : ""}" data-meet-action="toggle-chat" title="Chat escrito">
              <span class="vx-meet-ctrl-ic">💬${unreadChatCount > 0 ? `<i class="vx-meet-badge-dot">${unreadChatCount}</i>` : ""}</span>
              <span class="vx-meet-ctrl-lbl">Chat</span>
            </button>
            <button type="button" class="vx-meet-ctrl ${sidePanel === "people" ? "is-live" : ""}" data-meet-action="toggle-people" title="Participantes">
              <span class="vx-meet-ctrl-ic">👥</span>
              <span class="vx-meet-ctrl-lbl">${count}/${MAX_MEETING_PARTICIPANTS}</span>
            </button>
            <button type="button" class="vx-meet-ctrl ${sidePanel === "settings" ? "is-live" : ""}" data-meet-action="toggle-settings" title="Vista y dispositivos">
              <span class="vx-meet-ctrl-ic">⚙️</span>
              <span class="vx-meet-ctrl-lbl">Ajustes</span>
            </button>
            <button type="button" class="vx-meet-hangup" data-meet-action="hangup" title="Salir de la reunión">
              <span>📞 Salir</span>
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
