// VAXUR LAND — Discord-Style Interior Group Voice Chat (WebRTC P2P Mesh)
// Automatically connects & enables microphone when entering any of the 4 VAXUR offices.
// Scoped strictly to the active building roomId; cleans up all tracks & peers upon exit.

const ICE_CONFIG = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
  ],
};

export function createOfficeVoiceManager({
  sendVoiceSignal,
  sendVoiceState,
  getSelfId,
  getSelfName,
  onStateChange,
  onPeerVoiceState,
} = {}) {
  let activeRoomId = null;
  let activeOfficeName = "";
  let connected = false;
  let muted = false;
  let deafened = false;
  let localSpeaking = false;
  let micPermission = "idle"; // "idle" | "granted" | "denied" | "unavailable"
  let micError = "";

  let localStream = null;
  let audioCtx = null;
  let analyser = null;
  let vadTimer = null;
  let lastBroadcastSpeaking = false;
  let lastBroadcastMuted = true;
  let lastBroadcastDeafened = false;
  let lastBroadcastAt = 0;

  // peerId -> { pc, audioEl, name, muted, deafened, speaking, remoteStream }
  const peers = new Map();

  function emitState() {
    const participantList = [];
    if (activeRoomId && connected) {
      participantList.push({
        id: getSelfId?.() || "self",
        name: getSelfName?.() || "Tú",
        isSelf: true,
        muted: muted || micPermission !== "granted",
        deafened,
        speaking: localSpeaking && !muted && !deafened && micPermission === "granted",
      });
      for (const [id, p] of peers.entries()) {
        participantList.push({
          id,
          name: p.name || "Miembro VAXUR",
          isSelf: false,
          muted: Boolean(p.muted),
          deafened: Boolean(p.deafened),
          speaking: Boolean(p.speaking) && !p.muted,
        });
      }
    }
    onStateChange?.({
      roomId: activeRoomId,
      officeName: activeOfficeName,
      connected,
      muted,
      deafened,
      speaking: localSpeaking && !muted && !deafened,
      micPermission,
      micError,
      participants: participantList,
    });
  }

  function broadcastMyVoiceState(force = false) {
    if (!activeRoomId || !connected) return;
    const now = Date.now();
    const effMuted = muted || micPermission !== "granted";
    const effSpeaking = localSpeaking && !effMuted && !deafened;
    const changed =
      effSpeaking !== lastBroadcastSpeaking ||
      effMuted !== lastBroadcastMuted ||
      deafened !== lastBroadcastDeafened;
    if (!force && !changed) {
      return;
    }
    if (!force && effMuted === lastBroadcastMuted && deafened === lastBroadcastDeafened && now - lastBroadcastAt < 450) {
      return;
    }
    lastBroadcastSpeaking = effSpeaking;
    lastBroadcastMuted = effMuted;
    lastBroadcastDeafened = deafened;
    lastBroadcastAt = now;
    sendVoiceState?.({
      room: activeRoomId,
      muted: effMuted,
      deafened,
      speaking: effSpeaking,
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
      for (const peer of peers.values()) {
        if (!peer.pc) continue;
        const senders = peer.pc.getSenders();
        for (const track of localStream.getAudioTracks()) {
          if (!senders.some((s) => s.track === track)) {
            peer.pc.addTrack(track, localStream);
          }
        }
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

  function removePeerConnection(peerId) {
    const p = peers.get(peerId);
    if (!p) return;
    peers.delete(peerId);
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
        name: peerName || "Miembro VAXUR",
        muted: false,
        deafened: false,
        speaking: false,
        pendingIce: [],
      };
      peers.set(peerId, entry);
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
      name: peerName || "Miembro VAXUR",
      muted: false,
      deafened: false,
      speaking: false,
      pendingIce: [],
    };
    peers.set(peerId, entry);

    if (localStream) {
      for (const track of localStream.getAudioTracks()) {
        pc.addTrack(track, localStream);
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
      const stream = ev.streams?.[0] || new MediaStream([ev.track]);
      entry.audioEl.srcObject = stream;
      entry.audioEl.muted = deafened;
      entry.audioEl.play?.().catch(() => {});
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
      const offer = await entry.pc.createOffer({ offerToReceiveAudio: true });
      await entry.pc.setLocalDescription(offer);
      sendVoiceSignal?.({
        room: activeRoomId,
        to: peerId,
        kind: "offer",
        payload: offer,
      });
    } catch {
      // ignore negotiation race
    }
  }

  async function joinRoom(roomId, officeName = "") {
    if (!roomId) return;
    if (activeRoomId === roomId && connected) return;
    if (activeRoomId && activeRoomId !== roomId) {
      leaveRoom(false);
    }

    activeRoomId = roomId;
    activeOfficeName = officeName || roomId;
    connected = true;
    muted = false;
    deafened = false;
    micError = "";
    emitState();

    // Auto-enable microphone on entering any of the 4 VAXUR offices
    await ensureMicrophone();
    if (!connected || activeRoomId !== roomId) return;

    sendVoiceSignal?.({ room: activeRoomId, kind: "voice_join" });
    broadcastMyVoiceState(true);
    emitState();
  }

  function leaveRoom(keepRoomMetadata = false) {
    const prevRoom = activeRoomId;
    if (prevRoom && connected) {
      sendVoiceSignal?.({ room: prevRoom, kind: "voice_leave" });
    }
    connected = false;
    for (const id of [...peers.keys()]) {
      removePeerConnection(id);
    }
    stopLocalStream();
    if (!keepRoomMetadata) {
      activeRoomId = null;
      activeOfficeName = "";
      micPermission = "idle";
      micError = "";
    }
    emitState();
  }

  async function toggleConnect() {
    if (!activeRoomId) return;
    if (connected) {
      leaveRoom(true);
    } else {
      await joinRoom(activeRoomId, activeOfficeName);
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
        if (p.audioEl) p.audioEl.muted = false;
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
      if (p.audioEl) p.audioEl.muted = deafened;
    }
    broadcastMyVoiceState(true);
    emitState();
  }

  async function handleVoiceSignal(msg) {
    if (!msg || !activeRoomId || !connected || msg.room !== activeRoomId) return;
    const fromId = String(msg.from || "");
    if (!fromId || fromId === getSelfId?.()) return;
    const fromName = typeof msg.fromName === "string" ? msg.fromName : "";

    if (msg.kind === "voice_leave") {
      removePeerConnection(fromId);
      return;
    }

    if (msg.kind === "voice_join") {
      // Existing room member initiates WebRTC offer to newcomer
      getOrCreatePeer(fromId, fromName);
      broadcastMyVoiceState(true);
      await initiateOfferTo(fromId, fromName);
      return;
    }

    if (msg.kind === "offer" && msg.payload) {
      const entry = getOrCreatePeer(fromId, fromName);
      if (!entry.pc) return;
      try {
        await entry.pc.setRemoteDescription(new RTCSessionDescription(msg.payload));
        await flushPendingIce(entry);
        const answer = await entry.pc.createAnswer();
        await entry.pc.setLocalDescription(answer);
        sendVoiceSignal?.({
          room: activeRoomId,
          to: fromId,
          kind: "answer",
          payload: answer,
        });
      } catch {
        // ignore SDP edge error
      }
      return;
    }

    if (msg.kind === "answer" && msg.payload) {
      const entry = peers.get(fromId);
      if (!entry?.pc) return;
      try {
        await entry.pc.setRemoteDescription(new RTCSessionDescription(msg.payload));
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
    handleVoiceSignal,
    handleVoiceState,
    handlePeerLeave,
    isConnected: () => connected,
    getActiveRoomId: () => activeRoomId,
    dispose,
  };
}
