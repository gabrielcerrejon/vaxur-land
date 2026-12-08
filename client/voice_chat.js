// VAXUR LAND — Discord-Style Interior Group Voice Chat (WebRTC P2P Mesh)
// Automatically connects & enables microphone when entering any of the 4 VAXUR offices.
// Scoped strictly to the active building roomId; cleans up all tracks & peers upon exit.

const ICE_CONFIG = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
  ],
};

const VOICE_PROX_ROOM_NEAR = 3.2;
const VOICE_PROX_ROOM_FAR = 16.5;
const VOICE_PROX_EXTERIOR_NEAR = 5.0;
const VOICE_PROX_EXTERIOR_FAR = 24.0;
const VOICE_PROX_FALLBACK_GAIN = 0.72;
const VOICE_PROX_TICK_MS = 100;

export function computeProximityVoiceVolume(distance, { inRoom = true, sameRoom = true } = {}) {
  if (!sameRoom) return 0;
  if (!Number.isFinite(distance) || distance < 0) {
    return VOICE_PROX_FALLBACK_GAIN;
  }
  const near = inRoom ? VOICE_PROX_ROOM_NEAR : VOICE_PROX_EXTERIOR_NEAR;
  const far = inRoom ? VOICE_PROX_ROOM_FAR : VOICE_PROX_EXTERIOR_FAR;
  if (distance <= near) return 1;
  if (distance >= far) return 0;
  const linear = (far - distance) / Math.max(0.5, far - near);
  return Math.max(0, Math.min(1, Math.pow(linear, 1.45)));
}

const VALID_VOICE_OFFICE_ROOMS = new Set([
  "c-vaxur-studio",
  "c-vaxur-ai",
  "c-vaxur-innova",
  "c-vaxur-numbers",
]);

export function createOfficeVoiceManager({
  sendVoiceSignal,
  sendVoiceState,
  getSelfId,
  getSelfName,
  getPeerProximity,
  canUseVoice,
  isHubOpen,
  onVoiceRoomChange,
  onStateChange,
  onPeerVoiceState,
} = {}) {
  function isVoiceAuthorized() {
    return typeof canUseVoice === "function" ? Boolean(canUseVoice()) : true;
  }
  let activeRoomId = null;
  let activeOfficeName = "";
  let connected = false;
  let hubMode = false;
  let muted = false;
  let deafened = false;
  let localSpeaking = false;
  let micPermission = "idle"; // "idle" | "granted" | "denied" | "unavailable"
  let micError = "";

  let localStream = null;
  let localScreenStream = null;
  let screenError = "";
  let audioCtx = null;
  let remoteAudioCtx = null;
  let analyser = null;
  let vadTimer = null;
  let proximityTimer = null;
  let lastBroadcastSpeaking = false;
  let lastBroadcastMuted = true;
  let lastBroadcastDeafened = false;
  let lastBroadcastScreenSharing = false;
  let lastBroadcastAt = 0;

  // peerId -> { pc, audioEl, sourceNode, gainNode, name, muted, deafened, speaking, screenSharing, screenSender, screenStream, screenTrack, proximityGain, proximityDistance, lastUiPct, remoteStream, pendingIce, makingOffer }
  const peers = new Map();

  function canShareScreenNow() {
    return Boolean(
      typeof navigator !== "undefined" &&
        navigator.mediaDevices &&
        typeof navigator.mediaDevices.getDisplayMedia === "function",
    );
  }

  function buildSnapshot() {
    const participantList = [];
    const screenShares = [];
    const selfIdVal = getSelfId?.() || "self";
    const selfNameVal = getSelfName?.() || "Tú";
    const selfSharing = Boolean(localScreenStream && localScreenStream.getVideoTracks().some((t) => t.readyState === "live"));

    if (activeRoomId && connected) {
      participantList.push({
        id: selfIdVal,
        name: selfNameVal,
        isSelf: true,
        muted: muted || micPermission !== "granted",
        deafened,
        speaking: localSpeaking && !muted && !deafened && micPermission === "granted",
        screenSharing: selfSharing,
        proximityVolume: 1,
        proximityDistance: 0,
      });
      if (selfSharing) {
        screenShares.push({
          peerId: selfIdVal,
          name: selfNameVal,
          isSelf: true,
          stream: localScreenStream,
        });
      }
      for (const [id, p] of peers.entries()) {
        const peerHasLiveScreen = Boolean(
          p.screenStream &&
            p.screenTrack &&
            p.screenTrack.readyState === "live" &&
            p.screenSharing !== false,
        );
        participantList.push({
          id,
          name: p.name || "Miembro VAXUR",
          isSelf: false,
          muted: Boolean(p.muted),
          deafened: Boolean(p.deafened),
          speaking: Boolean(p.speaking) && !p.muted,
          screenSharing: peerHasLiveScreen || Boolean(p.screenSharing),
          proximityVolume: Number.isFinite(p.proximityGain) ? p.proximityGain : VOICE_PROX_FALLBACK_GAIN,
          proximityDistance: Number.isFinite(p.proximityDistance) ? p.proximityDistance : null,
        });
        if (peerHasLiveScreen) {
          screenShares.push({
            peerId: id,
            name: p.name || "Miembro VAXUR",
            isSelf: false,
            stream: p.screenStream,
          });
        }
      }
    }
    return {
      roomId: activeRoomId,
      officeName: activeOfficeName,
      connected,
      hubMode: Boolean(hubMode || isHubOpen?.()),
      muted,
      deafened,
      speaking: localSpeaking && !muted && !deafened,
      micPermission,
      micError,
      isScreenSharing: selfSharing,
      canScreenShare: canShareScreenNow(),
      screenError,
      localScreenStream: selfSharing ? localScreenStream : null,
      screenShares,
      participants: participantList,
    };
  }

  function emitState() {
    onStateChange?.(buildSnapshot());
  }

  function notifyRoomPresence() {
    const selfSharing = Boolean(
      localScreenStream && localScreenStream.getVideoTracks().some((t) => t.readyState === "live"),
    );
    onVoiceRoomChange?.(connected ? activeRoomId : null, {
      connected,
      roomId: activeRoomId,
      officeName: activeOfficeName,
      screenSharing: connected && selfSharing,
      hubMode: Boolean(hubMode || isHubOpen?.()),
    });
  }

  function broadcastMyVoiceState(force = false) {
    if (!activeRoomId || !connected) return;
    const now = Date.now();
    const effMuted = muted || micPermission !== "granted";
    const effSpeaking = localSpeaking && !effMuted && !deafened;
    const effScreen = Boolean(
      localScreenStream && localScreenStream.getVideoTracks().some((t) => t.readyState === "live"),
    );
    const changed =
      effSpeaking !== lastBroadcastSpeaking ||
      effMuted !== lastBroadcastMuted ||
      deafened !== lastBroadcastDeafened ||
      effScreen !== lastBroadcastScreenSharing;
    if (!force && !changed) {
      return;
    }
    if (
      !force &&
      effMuted === lastBroadcastMuted &&
      deafened === lastBroadcastDeafened &&
      effScreen === lastBroadcastScreenSharing &&
      now - lastBroadcastAt < 450
    ) {
      return;
    }
    lastBroadcastSpeaking = effSpeaking;
    lastBroadcastMuted = effMuted;
    lastBroadcastDeafened = deafened;
    lastBroadcastScreenSharing = effScreen;
    lastBroadcastAt = now;
    sendVoiceState?.({
      room: activeRoomId,
      muted: effMuted,
      deafened,
      speaking: effSpeaking,
      screenSharing: effScreen,
    });
  }

  function stopLocalAudioAnalysis() {
    if (vadTimer !== null) {
      clearInterval(vadTimer);
      vadTimer = null;
    }
    analyser = null;
    if (audioCtx) {
      try {
        audioCtx.close().catch(() => {});
      } catch {
        // ignore
      }
      audioCtx = null;
    }
    localSpeaking = false;
  }

  function startLocalAudioAnalysis(stream) {
    stopLocalAudioAnalysis();
    if (!stream || typeof window === "undefined") return;
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return;
    try {
      audioCtx = new Ctor();
      const source = audioCtx.createMediaStreamSource(stream);
      analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.65;
      source.connect(analyser);

      const data = new Uint8Array(analyser.frequencyBinCount);
      vadTimer = setInterval(() => {
        if (!analyser || !connected) return;
        if (muted || deafened) {
          if (localSpeaking) {
            localSpeaking = false;
            broadcastMyVoiceState(true);
            emitState();
          }
          return;
        }
        analyser.getByteFrequencyData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) sum += data[i];
        const avg = sum / data.length;
        const speakingNow = avg > 15;
        if (speakingNow !== localSpeaking) {
          localSpeaking = speakingNow;
          broadcastMyVoiceState(true);
          emitState();
        }
      }, 110);
    } catch {
      // Ignore analyser edge errors
    }
  }

  function stopLocalStream() {
    stopLocalAudioAnalysis();
    if (localStream) {
      for (const track of localStream.getTracks()) {
        try {
          track.stop();
        } catch {
          // ignore
        }
      }
      localStream = null;
    }
  }

  async function ensureMicrophone() {
    if (localStream) {
      for (const track of localStream.getAudioTracks()) {
        track.enabled = !muted && !deafened;
      }
      return true;
    }
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      micPermission = "unavailable";
      micError = "Micrófono no disponible en este navegador.";
      muted = true;
      emitState();
      return false;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video: false,
      });
      if (!activeRoomId || !connected) {
        for (const t of stream.getTracks()) t.stop();
        return false;
      }
      localStream = stream;
      micPermission = "granted";
      micError = "";
      for (const track of localStream.getAudioTracks()) {
        track.enabled = !muted && !deafened;
      }
      startLocalAudioAnalysis(localStream);
      // Attach tracks to any existing peer connections
      let attachedToExisting = false;
      for (const peer of peers.values()) {
        if (!peer.pc) continue;
        const senders = peer.pc.getSenders();
        for (const track of localStream.getAudioTracks()) {
          if (!senders.some((s) => s.track === track)) {
            peer.pc.addTrack(track, localStream);
            attachedToExisting = true;
          }
        }
      }
      if (attachedToExisting) {
        void renegotiateAllPeers();
      }
      emitState();
      return true;
    } catch (err) {
      micPermission = "denied";
      micError =
        err?.name === "NotAllowedError"
          ? "Permiso de micrófono bloqueado. Puedes escuchar o reintentar."
          : "No se detectó micrófono activo.";
      muted = true;
      emitState();
      return false;
    }
  }

  function ensureRemoteAudioContext() {
    if (typeof window === "undefined") return null;
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    if (!remoteAudioCtx) {
      try {
        remoteAudioCtx = new Ctor();
      } catch {
        return null;
      }
    }
    if (remoteAudioCtx.state === "suspended") {
      remoteAudioCtx.resume().catch(() => {});
    }
    return remoteAudioCtx;
  }

  function closeRemoteAudioContext() {
    if (!remoteAudioCtx) return;
    try {
      remoteAudioCtx.close().catch(() => {});
    } catch {
      // ignore
    }
    remoteAudioCtx = null;
  }

  function disconnectPeerAudioGraph(entry) {
    if (!entry) return;
    if (entry.sourceNode) {
      try {
        entry.sourceNode.disconnect();
      } catch {
        // ignore
      }
      entry.sourceNode = null;
    }
    if (entry.gainNode) {
      try {
        entry.gainNode.disconnect();
      } catch {
        // ignore
      }
      entry.gainNode = null;
    }
  }

  function attachPeerGainGraph(entry, stream) {
    disconnectPeerAudioGraph(entry);
    if (!entry || !stream) return;
    const ctx = ensureRemoteAudioContext();
    if (!ctx) return;
    try {
      const sourceNode = ctx.createMediaStreamSource(stream);
      const gainNode = ctx.createGain();
      const initialGain = deafened ? 0 : (Number.isFinite(entry.proximityGain) ? entry.proximityGain : VOICE_PROX_FALLBACK_GAIN);
      gainNode.gain.setValueAtTime(initialGain, ctx.currentTime);
      sourceNode.connect(gainNode);
      gainNode.connect(ctx.destination);
      entry.sourceNode = sourceNode;
      entry.gainNode = gainNode;
    } catch {
      disconnectPeerAudioGraph(entry);
    }
  }

  function applyPeerAudioOutput(entry) {
    if (!entry) return;
    const gain = Math.max(
      0,
      Math.min(1, Number.isFinite(entry.proximityGain) ? entry.proximityGain : VOICE_PROX_FALLBACK_GAIN),
    );
    const effectiveGain = deafened ? 0 : gain;
    const usingWebAudio = Boolean(entry.gainNode && remoteAudioCtx && remoteAudioCtx.state === "running");

    if (usingWebAudio) {
      try {
        entry.gainNode.gain.setTargetAtTime(effectiveGain, remoteAudioCtx.currentTime, 0.08);
      } catch {
        entry.gainNode.gain.value = effectiveGain;
      }
      // Keep audioEl muted when routed through GainNode so Chromium pumps WebRTC without double playback
      if (entry.audioEl) {
        entry.audioEl.muted = true;
      }
    } else if (entry.audioEl) {
      entry.audioEl.muted = deafened || effectiveGain <= 0.004;
      try {
        entry.audioEl.volume = effectiveGain;
      } catch {
        // Read-only on iOS Safari; Web Audio GainNode handles it once unlocked
      }
    }
  }

  function updatePeerProximityVolume(peerId, entry) {
    if (!entry) return false;
    let nextGain = VOICE_PROX_FALLBACK_GAIN;
    let nextDist = null;
    if (hubMode || isHubOpen?.()) {
      // Discord-style Hub voice channel: always crystal clear full volume regardless of 3D avatar coordinates
      nextGain = 1;
      nextDist = 0;
    } else if (typeof getPeerProximity === "function") {
      const prox = getPeerProximity(peerId);
      if (prox && typeof prox === "object") {
        const sameRoom = prox.sameRoom !== false;
        const inRoom = Boolean(activeRoomId);
        nextDist = Number.isFinite(prox.distance) ? prox.distance : null;
        nextGain = computeProximityVoiceVolume(prox.distance, { inRoom, sameRoom });
      }
    }
    entry.proximityGain = nextGain;
    entry.proximityDistance = nextDist;
    applyPeerAudioOutput(entry);

    const pct = Math.round(nextGain * 100);
    const prevPct = Number.isFinite(entry.lastUiPct) ? entry.lastUiPct : -1;
    const crossedSilence = (pct === 0) !== (prevPct === 0);
    if (prevPct < 0 || crossedSilence || Math.abs(pct - prevPct) >= 5) {
      entry.lastUiPct = pct;
      return true;
    }
    return false;
  }

  function startProximityVolumeLoop() {
    if (proximityTimer !== null) return;
    proximityTimer = setInterval(() => {
      if (!connected || !peers.size) return;
      if (remoteAudioCtx && remoteAudioCtx.state === "suspended") {
        remoteAudioCtx.resume().catch(() => {});
      }
      let shouldEmitUi = false;
      for (const [peerId, entry] of peers.entries()) {
        if (updatePeerProximityVolume(peerId, entry)) {
          shouldEmitUi = true;
        }
      }
      if (shouldEmitUi) {
        emitState();
      }
    }, VOICE_PROX_TICK_MS);
  }

  function stopProximityVolumeLoop() {
    if (proximityTimer !== null) {
      clearInterval(proximityTimer);
      proximityTimer = null;
    }
  }

  function clearRemotePeerScreen(entry) {
    if (!entry) return false;
    const hadScreen = Boolean(entry.screenStream || entry.screenTrack || entry.screenSharing);
    entry.screenStream = null;
    entry.screenTrack = null;
    entry.screenSharing = false;
    return hadScreen;
  }

  function stopLocalScreenTracksOnly() {
    if (!localScreenStream) return;
    for (const track of localScreenStream.getTracks()) {
      try {
        track.onended = null;
        track.stop();
      } catch {
        // ignore
      }
    }
    localScreenStream = null;
  }

  function removePeerConnection(peerId) {
    const p = peers.get(peerId);
    if (!p) return;
    peers.delete(peerId);
    disconnectPeerAudioGraph(p);
    clearRemotePeerScreen(p);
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
    onPeerVoiceState?.(peerId, { speaking: false, muted: false });
    emitState();
  }

  function getOrCreatePeer(peerId, peerName = "") {
    let entry = peers.get(peerId);
    if (entry) {
      if (peerName && !entry.name) entry.name = peerName;
      return entry;
    }
    if (typeof RTCPeerConnection === "undefined") {
      entry = {
        pc: null,
        audioEl: null,
        sourceNode: null,
        gainNode: null,
        name: peerName || "Miembro VAXUR",
        muted: false,
        deafened: false,
        speaking: false,
        screenSharing: false,
        screenSender: null,
        screenStream: null,
        screenTrack: null,
        proximityGain: hubMode || isHubOpen?.() ? 1 : VOICE_PROX_FALLBACK_GAIN,
        proximityDistance: null,
        lastUiPct: -1,
        remoteStream: null,
        pendingIce: [],
        makingOffer: false,
      };
      peers.set(peerId, entry);
      updatePeerProximityVolume(peerId, entry);
      emitState();
      return entry;
    }

    const pc = new RTCPeerConnection(ICE_CONFIG);
    const audioEl = document.createElement("audio");
    audioEl.autoplay = true;
    audioEl.playsInline = true;
    audioEl.muted = deafened;
    audioEl.style.display = "none";
    document.body.appendChild(audioEl);

    entry = {
      pc,
      audioEl,
      sourceNode: null,
      gainNode: null,
      name: peerName || "Miembro VAXUR",
      muted: false,
      deafened: false,
      speaking: false,
      screenSharing: false,
      screenSender: null,
      screenStream: null,
      screenTrack: null,
      proximityGain: hubMode || isHubOpen?.() ? 1 : VOICE_PROX_FALLBACK_GAIN,
      proximityDistance: null,
      lastUiPct: -1,
      remoteStream: null,
      pendingIce: [],
      makingOffer: false,
    };
    peers.set(peerId, entry);
    updatePeerProximityVolume(peerId, entry);

    if (isVoiceAuthorized() && localStream) {
      for (const track of localStream.getAudioTracks()) {
        pc.addTrack(track, localStream);
      }
    }
    if (isVoiceAuthorized() && localScreenStream) {
      const vTrack = localScreenStream.getVideoTracks()[0];
      if (vTrack && vTrack.readyState === "live") {
        entry.screenSender = pc.addTrack(vTrack, localScreenStream);
      }
    }

    pc.onicecandidate = (ev) => {
      if (ev.candidate && activeRoomId && connected) {
        sendVoiceSignal?.({
          room: activeRoomId,
          to: peerId,
          kind: "ice",
          payload: ev.candidate.toJSON ? ev.candidate.toJSON() : ev.candidate,
        });
      }
    };

    pc.ontrack = (ev) => {
      const track = ev.track;
      if (!track) return;
      if (track.kind === "video") {
        const videoStream = new MediaStream([track]);
        entry.screenStream = videoStream;
        entry.screenTrack = track;
        entry.screenSharing = true;
        track.onended = () => {
          if (entry.screenTrack === track) {
            clearRemotePeerScreen(entry);
            emitState();
          }
        };
        track.onmute = () => {
          if (entry.screenTrack === track && track.readyState === "ended") {
            clearRemotePeerScreen(entry);
            emitState();
          }
        };
        track.onunmute = () => {
          if (entry.screenTrack === track) {
            entry.screenSharing = true;
            emitState();
          }
        };
        emitState();
        return;
      }

      if (track.kind === "audio") {
        const audioStream = new MediaStream([track]);
        entry.remoteStream = audioStream;
        entry.audioEl.srcObject = audioStream;
        attachPeerGainGraph(entry, audioStream);
        updatePeerProximityVolume(peerId, entry);
        entry.audioEl.play?.().catch(() => {});
      }
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "failed" || pc.connectionState === "closed") {
        removePeerConnection(peerId);
      }
    };

    emitState();
    return entry;
  }

  async function flushPendingIce(entry) {
    if (!entry?.pc || !entry.pc.remoteDescription || !entry.pendingIce?.length) return;
    const queued = entry.pendingIce.splice(0, entry.pendingIce.length);
    for (const cand of queued) {
      try {
        await entry.pc.addIceCandidate(new RTCIceCandidate(cand));
      } catch {
        // ignore stale candidate
      }
    }
  }

  async function initiateOfferTo(peerId, peerName = "") {
    if (!activeRoomId || !connected) return;
    const entry = getOrCreatePeer(peerId, peerName);
    if (!entry.pc) return;
    try {
      entry.makingOffer = true;
      const offer = await entry.pc.createOffer({
        offerToReceiveAudio: true,
        offerToReceiveVideo: true,
      });
      if (entry.pc.signalingState !== "stable") return;
      await entry.pc.setLocalDescription(offer);
      const sharingNow = Boolean(
        localScreenStream && localScreenStream.getVideoTracks().some((t) => t.readyState === "live"),
      );
      sendVoiceSignal?.({
        room: activeRoomId,
        to: peerId,
        kind: "offer",
        payload: {
          type: offer.type,
          sdp: offer.sdp,
          screenSharing: sharingNow,
        },
      });
    } catch {
      // ignore negotiation race
    } finally {
      entry.makingOffer = false;
    }
  }

  async function renegotiateAllPeers() {
    if (!activeRoomId || !connected) return;
    const tasks = [];
    for (const [peerId, entry] of peers.entries()) {
      if (!entry.pc) continue;
      tasks.push(initiateOfferTo(peerId, entry.name));
    }
    await Promise.allSettled(tasks);
  }

  async function startScreenShare() {
    if (!isVoiceAuthorized()) {
      screenError = "Acceso restringido a Workers y Admins.";
      emitState();
      return false;
    }
    if (!activeRoomId || !connected || !VALID_VOICE_OFFICE_ROOMS.has(activeRoomId)) {
      screenError = "Conéctate primero a una sala de voz para compartir pantalla.";
      emitState();
      return false;
    }
    if (localScreenStream && localScreenStream.getVideoTracks().some((t) => t.readyState === "live")) {
      return true;
    }
    if (!canShareScreenNow()) {
      screenError = "Tu navegador o dispositivo no soporta compartir pantalla.";
      emitState();
      return false;
    }
    screenError = "";
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: {
          frameRate: { ideal: 24, max: 30 },
          cursor: "always",
        },
        audio: false,
      });
      if (!connected || !activeRoomId) {
        for (const t of stream.getTracks()) t.stop();
        return false;
      }
      const videoTrack = stream.getVideoTracks()[0];
      if (!videoTrack) {
        for (const t of stream.getTracks()) t.stop();
        screenError = "No se pudo capturar la señal de vídeo de la pantalla.";
        emitState();
        return false;
      }
      localScreenStream = stream;
      videoTrack.onended = () => {
        if (localScreenStream === stream) {
          void stopScreenShare();
        }
      };

      for (const entry of peers.values()) {
        if (!entry.pc) continue;
        try {
          if (entry.screenSender) {
            await entry.screenSender.replaceTrack(videoTrack);
          } else {
            entry.screenSender = entry.pc.addTrack(videoTrack, stream);
          }
        } catch {
          try {
            entry.screenSender = entry.pc.addTrack(videoTrack, stream);
          } catch {
            // ignore
          }
        }
      }

      broadcastMyVoiceState(true);
      notifyRoomPresence();
      emitState();
      await renegotiateAllPeers();
      return true;
    } catch (err) {
      if (err?.name !== "NotAllowedError" && err?.name !== "AbortError") {
        screenError = "No se pudo iniciar la compartición de pantalla.";
      } else {
        screenError = "";
      }
      emitState();
      return false;
    }
  }

  async function stopScreenShare({ silent = false } = {}) {
    const hadLocal = Boolean(localScreenStream);
    stopLocalScreenTracksOnly();
    screenError = "";
    for (const entry of peers.values()) {
      if (entry.screenSender && entry.pc) {
        try {
          entry.pc.removeTrack(entry.screenSender);
        } catch {
          // ignore
        }
        entry.screenSender = null;
      }
    }
    if (hadLocal && connected && activeRoomId && !silent) {
      broadcastMyVoiceState(true);
      notifyRoomPresence();
      emitState();
      await renegotiateAllPeers();
    } else if (hadLocal && !silent) {
      notifyRoomPresence();
      emitState();
    }
  }

  async function toggleScreenShare() {
    if (localScreenStream && localScreenStream.getVideoTracks().some((t) => t.readyState === "live")) {
      await stopScreenShare();
      return false;
    }
    return startScreenShare();
  }

  function setHubMode(enabled) {
    const next = Boolean(enabled);
    if (next === hubMode) return;
    hubMode = next;
    for (const [peerId, entry] of peers.entries()) {
      updatePeerProximityVolume(peerId, entry);
    }
    if (connected) {
      emitState();
    }
  }

  async function joinRoom(roomId, officeName = "", options = {}) {
    if (!roomId || !VALID_VOICE_OFFICE_ROOMS.has(roomId) || !isVoiceAuthorized()) return;
    const nextHubMode =
      options && typeof options.hubMode === "boolean"
        ? options.hubMode
        : Boolean(isHubOpen?.());
    if (activeRoomId === roomId && connected) {
      setHubMode(nextHubMode);
      return;
    }
    if (activeRoomId && activeRoomId !== roomId) {
      leaveRoom(false);
    }

    activeRoomId = roomId;
    activeOfficeName = officeName || roomId;
    hubMode = nextHubMode;
    connected = true;
    muted = false;
    deafened = false;
    micError = "";
    screenError = "";
    ensureRemoteAudioContext();
    startProximityVolumeLoop();
    notifyRoomPresence();
    emitState();

    // Auto-enable microphone on entering any of the 4 VAXUR offices / Hub voice channels
    await ensureMicrophone();
    if (!connected || activeRoomId !== roomId) return;

    sendVoiceSignal?.({ room: activeRoomId, kind: "voice_join" });
    broadcastMyVoiceState(true);
    emitState();
  }

  function leaveRoom(keepRoomMetadata = false) {
    const prevRoom = activeRoomId;
    stopLocalScreenTracksOnly();
    screenError = "";
    if (prevRoom && connected) {
      sendVoiceSignal?.({ room: prevRoom, kind: "voice_leave" });
    }
    connected = false;
    stopProximityVolumeLoop();
    for (const id of [...peers.keys()]) {
      removePeerConnection(id);
    }
    stopLocalStream();
    closeRemoteAudioContext();
    if (!keepRoomMetadata) {
      activeRoomId = null;
      activeOfficeName = "";
      hubMode = false;
      micPermission = "idle";
      micError = "";
    }
    notifyRoomPresence();
    emitState();
  }

  async function toggleConnect() {
    if (!activeRoomId) return;
    if (connected) {
      leaveRoom(true);
    } else {
      await joinRoom(activeRoomId, activeOfficeName, { hubMode });
    }
  }

  async function toggleMute() {
    if (!connected) return;
    if (micPermission !== "granted") {
      muted = false;
      await ensureMicrophone();
      broadcastMyVoiceState(true);
      emitState();
      return;
    }
    muted = !muted;
    if (!muted && deafened) {
      deafened = false;
      for (const p of peers.values()) {
        applyPeerAudioOutput(p);
      }
    }
    if (localStream) {
      for (const track of localStream.getAudioTracks()) {
        track.enabled = !muted && !deafened;
      }
    }
    if (muted) localSpeaking = false;
    broadcastMyVoiceState(true);
    emitState();
  }

  function toggleDeafen() {
    if (!connected) return;
    deafened = !deafened;
    if (deafened) {
      muted = true;
      localSpeaking = false;
    }
    if (localStream) {
      for (const track of localStream.getAudioTracks()) {
        track.enabled = !muted && !deafened;
      }
    }
    for (const p of peers.values()) {
      applyPeerAudioOutput(p);
    }
    broadcastMyVoiceState(true);
    emitState();
  }

  async function handleVoiceSignal(msg) {
    if (!isVoiceAuthorized()) {
      if (connected) leaveRoom(false);
      return;
    }
    if (
      !msg ||
      !activeRoomId ||
      !VALID_VOICE_OFFICE_ROOMS.has(activeRoomId) ||
      !connected ||
      msg.room !== activeRoomId
    ) {
      return;
    }
    const fromId = String(msg.from || "");
    if (!fromId || fromId === getSelfId?.()) return;
    const fromName = typeof msg.fromName === "string" ? msg.fromName : "";

    if (msg.kind === "voice_leave") {
      removePeerConnection(fromId);
      return;
    }

    if (msg.kind === "voice_join") {
      // Existing room member initiates WebRTC offer to newcomer (including active screen share if any)
      getOrCreatePeer(fromId, fromName);
      broadcastMyVoiceState(true);
      await initiateOfferTo(fromId, fromName);
      return;
    }

    if (msg.kind === "offer" && msg.payload) {
      const entry = getOrCreatePeer(fromId, fromName);
      if (!entry.pc) return;
      try {
        const selfIdVal = String(getSelfId?.() || "");
        const polite = selfIdVal < fromId;
        const offerCollision = entry.makingOffer || entry.pc.signalingState !== "stable";
        if (offerCollision) {
          if (!polite) {
            return;
          }
          await entry.pc.setLocalDescription({ type: "rollback" });
        }
        const descInit = { type: msg.payload.type || "offer", sdp: msg.payload.sdp };
        await entry.pc.setRemoteDescription(new RTCSessionDescription(descInit));
        if (msg.payload.screenSharing === false) {
          clearRemotePeerScreen(entry);
        }
        await flushPendingIce(entry);
        const answer = await entry.pc.createAnswer();
        await entry.pc.setLocalDescription(answer);
        const sharingNow = Boolean(
          localScreenStream && localScreenStream.getVideoTracks().some((t) => t.readyState === "live"),
        );
        sendVoiceSignal?.({
          room: activeRoomId,
          to: fromId,
          kind: "answer",
          payload: {
            type: answer.type,
            sdp: answer.sdp,
            screenSharing: sharingNow,
          },
        });
        emitState();
      } catch {
        // ignore SDP edge error
      }
      return;
    }

    if (msg.kind === "answer" && msg.payload) {
      const entry = peers.get(fromId);
      if (!entry?.pc) return;
      try {
        if (entry.pc.signalingState !== "have-local-offer") return;
        const descInit = { type: msg.payload.type || "answer", sdp: msg.payload.sdp };
        await entry.pc.setRemoteDescription(new RTCSessionDescription(descInit));
        if (msg.payload.screenSharing === false) {
          if (clearRemotePeerScreen(entry)) {
            emitState();
          }
        }
        await flushPendingIce(entry);
      } catch {
        // ignore
      }
      return;
    }

    if (msg.kind === "ice" && msg.payload) {
      const entry = getOrCreatePeer(fromId, fromName);
      if (!entry?.pc) return;
      if (!entry.pc.remoteDescription) {
        entry.pendingIce.push(msg.payload);
        return;
      }
      try {
        await entry.pc.addIceCandidate(new RTCIceCandidate(msg.payload));
      } catch {
        // ignore
      }
    }
  }

  function handleVoiceState(msg) {
    if (!msg || !activeRoomId || !connected || msg.room !== activeRoomId) return;
    const id = String(msg.id || "");
    if (!id || id === getSelfId?.()) return;
    const entry = peers.get(id);
    if (entry) {
      entry.muted = Boolean(msg.muted);
      entry.deafened = Boolean(msg.deafened);
      entry.speaking = Boolean(msg.speaking) && !entry.muted;
      if (typeof msg.screenSharing === "boolean") {
        entry.screenSharing = msg.screenSharing;
        if (!msg.screenSharing) {
          clearRemotePeerScreen(entry);
        }
      }
    }
    onPeerVoiceState?.(id, {
      speaking: Boolean(msg.speaking) && !msg.muted,
      muted: Boolean(msg.muted),
    });
    emitState();
  }

  function handlePeerLeave(peerId) {
    removePeerConnection(String(peerId || ""));
  }

  function dispose() {
    leaveRoom(false);
  }

  return {
    joinRoom,
    leaveRoom,
    toggleConnect,
    toggleMute,
    toggleDeafen,
    startScreenShare,
    stopScreenShare,
    toggleScreenShare,
    setHubMode,
    getSnapshot: buildSnapshot,
    handleVoiceSignal,
    handleVoiceState,
    handlePeerLeave,
    isConnected: () => connected,
    isScreenSharing: () =>
      Boolean(localScreenStream && localScreenStream.getVideoTracks().some((t) => t.readyState === "live")),
    getActiveRoomId: () => activeRoomId,
    dispose,
  };
}
