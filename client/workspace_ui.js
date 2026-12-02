// VAXUR LAND — Collaborative Workspace UI Controller:
//   1. Discord-Style Office Voice Dock (auto-joins when inside any of the 4 VAXUR offices)
//   2. Friends & Live Online Directory Slide-Over Drawer (friend requests + what everyone is working on)
//   3. Desk Task & Time Tracking Panel (GitHub API + Linear API + Cloud Firestore persistence)

import {
  OFFICE_LABELS,
  addTaskTrackedSeconds,
  buildPairId,
  cancelFriendRequest,
  removeFriendship,
  respondFriendRequest,
  sendDirectChatMessage,
  sendFriendRequest,
  startWorkSession,
  subscribeDirectChatMessages,
  subscribeFriendsAndRequests,
  subscribeOfficeTasks,
  subscribeOnlineDirectory,
  updateLivePresence,
  updateWorkSessionProgress,
  upsertWorkTask,
} from "./firebase_profile.js";

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function formatDuration(totalSec) {
  const sec = Math.max(0, Math.floor(Number(totalSec) || 0));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  const pad = (n) => String(n).padStart(2, "0");
  if (h > 0) return `${pad(h)}:${pad(m)}:${pad(s)}`;
  return `${pad(m)}:${pad(s)}`;
}

export function formatShortDuration(totalSec) {
  const sec = Math.max(0, Math.floor(Number(totalSec) || 0));
  if (sec < 60) return `${sec}s`;
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  return `${m} min`;
}

export function createWorkspaceUI({
  voiceDockEl,
  friendsDrawerEl,
  friendsBtnEl,
  friendsBadgeEl,
  deskPanelEl,
  getMyProfile,
  voiceManager,
  onJoinOffice,
  onStandUp,
  onActiveTaskChange,
  onFriendsStateChange,
  onDirectoryChange,
  onToast,
} = {}) {
  // ── Shared Live State ──────────────────────────────────────────────────────
  let myUid = null;
  let unsubDirectory = null;
  let unsubFriends = null;
  let unsubDirectMessages = null;
  let unsubOfficeTasks = null;

  let directoryProfiles = [];
  let friendsState = { friendships: [], incoming: [], outgoing: [] };
  let directMessages = [];
  let activeChatPeer = null; // { uid, handle }
  let friendsDrawerOpen = false;
  let friendsTab = "friends"; // "friends" | "directory"
  let friendsFilter = "all"; // "all" | "online" | "working"
  let friendsSearchQuery = "";

  let voiceSnapshot = null;

  // Seated Desk & Task Timer State
  let currentOfficeId = null;
  let currentSeat = null; // { deskId, officeId, deskLabel, sectorLabel }
  let officeTasks = [];
  let activeTask = null; // { id, externalKey, title, source, repo, githubUrl, linearUrl }
  let activeSessionId = null;
  let sessionStartedAtMs = 0;
  let lastFlushedSec = 0;
  let timerInterval = null;
  let flushInterval = null;

  // GitHub / Linear Proxy Tab State
  let deskTab = "firestore"; // "firestore" | "github" | "linear"
  let integrationsStatus = { githubConfigured: false, linearConfigured: false, defaultGithubRepo: "" };
  let githubRepoInput = "";
  let linearTeamInput = "";
  let externalLoading = false;
  let externalError = "";
  let githubIssues = [];
  let linearIssues = [];

  // Load integration capabilities once
  void (async () => {
    try {
      const res = await fetch("/api/integrations/status", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        if (data?.ok) {
          integrationsStatus = data;
          const defRepo = data.defaultRepo || data.defaultGithubRepo || "";
          if (defRepo && !githubRepoInput) {
            githubRepoInput = defRepo;
          }
        }
      }
    } catch {
      // Non-fatal
    }
  })();

  // ── 1. Compact Collapsible Liquid Glass Office Voice Dock ──────────────────
  let voiceDockCollapsed =
    typeof window !== "undefined" && (window.innerWidth <= 900 || window.innerHeight <= 540);

  function renderVoiceDock() {
    if (!voiceDockEl) return;
    if (!voiceSnapshot || !voiceSnapshot.roomId) {
      voiceDockEl.hidden = true;
      voiceDockEl.classList.remove("is-collapsed");
      voiceDockEl.innerHTML = "";
      return;
    }

    voiceDockEl.hidden = false;
    voiceDockEl.classList.toggle("is-collapsed", voiceDockCollapsed);
    const officeLabel = OFFICE_LABELS[voiceSnapshot.roomId] || voiceSnapshot.officeName || "Oficina VAXUR";
    const participants = voiceSnapshot.participants || [];
    const elapsedSec =
      activeSessionId && sessionStartedAtMs > 0
        ? Math.max(0, Math.floor((Date.now() - sessionStartedAtMs) / 1000))
        : 0;

    const micIconSvg = `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" x2="12" y1="19" y2="22"/>${voiceSnapshot.muted ? '<line x1="3" y1="3" x2="21" y2="21"/>' : ""}</svg>`;
    const audioIconSvg = `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3"/>${voiceSnapshot.deafened ? '<line x1="3" y1="3" x2="21" y2="21"/>' : ""}</svg>`;

    if (voiceDockCollapsed) {
      voiceDockEl.innerHTML = `
        <div class="vx-voice-compact-bar">
          <button type="button" class="vx-voice-compact-toggle" data-voice-action="toggle-collapse" title="Expandir sala de voz">
            <span class="vx-voice-signal-dot ${voiceSnapshot.connected ? "is-live" : ""}"></span>
            <span class="vx-voice-compact-label">Voz · ${voiceSnapshot.connected ? participants.length : 0}</span>
            <span class="vx-voice-chevron">▾</span>
          </button>
          <button type="button" class="vx-voice-icon-btn ${voiceSnapshot.muted ? "is-danger" : ""}" data-voice-action="mute" ${!voiceSnapshot.connected ? "disabled" : ""} title="${voiceSnapshot.muted ? "Activar micro" : "Silenciar micro"}" aria-label="Micrófono">
            ${micIconSvg}
          </button>
          <button type="button" class="vx-voice-icon-btn ${voiceSnapshot.deafened ? "is-danger" : ""}" data-voice-action="deafen" ${!voiceSnapshot.connected ? "disabled" : ""} title="${voiceSnapshot.deafened ? "Activar audio" : "Ensordecer audio"}" aria-label="Audio">
            ${audioIconSvg}
          </button>
          <button type="button" class="vx-voice-icon-btn ${voiceSnapshot.connected ? "is-leave" : "is-join"}" data-voice-action="toggle-connect" title="${voiceSnapshot.connected ? "Salir de voz" : "Unirse a voz"}" aria-label="${voiceSnapshot.connected ? "Salir de voz" : "Unirse a voz"}">
            ${voiceSnapshot.connected ? "×" : "●"}
          </button>
        </div>
      `;
      return;
    }

    const micDeniedBanner =
      voiceSnapshot.connected && voiceSnapshot.micPermission !== "granted" && voiceSnapshot.micError
        ? `<div class="vx-voice-notice">${escapeHtml(voiceSnapshot.micError)}</div>`
        : "";

    const activeWorkStrip =
      activeTask && currentSeat
        ? `<div class="vx-voice-work-strip">
             <span class="vx-voice-work-dot"></span>
             <span class="vx-voice-work-title">${escapeHtml(activeTask.externalKey ? `${activeTask.externalKey} · ` : "")}${escapeHtml(activeTask.title)}</span>
             <span class="vx-voice-work-timer" id="vx-voice-live-timer">${formatDuration(elapsedSec)}</span>
           </div>`
        : "";

    const participantsHtml = voiceSnapshot.connected
      ? participants
          .map((p) => {
            const cls = [
              "vx-voice-member",
              p.speaking ? "is-speaking" : "",
              p.muted ? "is-muted" : "",
            ]
              .filter(Boolean)
              .join(" ");
            const initial = (p.name || "V").slice(0, 1).toUpperCase();
            const proxPct =
              !p.isSelf && Number.isFinite(p.proximityVolume)
                ? Math.round(Math.max(0, Math.min(1, p.proximityVolume)) * 100)
                : null;
            const statusIcon = p.deafened
              ? "Ensordecido"
              : p.muted
                ? "Silenciado"
                : proxPct === 0
                  ? "Lejos · 0%"
                  : p.speaking
                    ? proxPct !== null
                      ? `Hablando · ${proxPct}%`
                      : "Hablando"
                    : proxPct !== null
                      ? `Vol ${proxPct}%`
                      : "En canal";
            const dimStyle = proxPct !== null && proxPct < 20 ? ` style="opacity:${Math.max(0.45, 0.45 + proxPct * 0.025).toFixed(2)}"` : "";
            return `<div class="${cls}"${dimStyle}>
              <span class="vx-voice-avatar">${escapeHtml(initial)}</span>
              <span class="vx-voice-name">${escapeHtml(p.name)}${p.isSelf ? " (Tú)" : ""}</span>
              <span class="vx-voice-state">${statusIcon}</span>
            </div>`;
          })
          .join("")
      : `<div class="vx-voice-disconnected-hint">Desconectado de la sala de voz de esta oficina.</div>`;

    voiceDockEl.innerHTML = `
      <div class="vx-voice-head">
        <div class="vx-voice-channel">
          <span class="vx-voice-signal-dot ${voiceSnapshot.connected ? "is-live" : ""}"></span>
          <div class="vx-voice-channel-text">
            <span class="vx-voice-channel-kicker">${voiceSnapshot.connected ? "Voz conectada" : "Canal de voz"}</span>
            <strong class="vx-voice-channel-name">${escapeHtml(officeLabel)}</strong>
          </div>
        </div>
        <div class="vx-voice-head-right">
          <span class="vx-voice-count">${voiceSnapshot.connected ? participants.length : 0}</span>
          <button type="button" class="vx-voice-collapse-btn" data-voice-action="toggle-collapse" title="Minimizar panel de voz" aria-label="Minimizar">▴</button>
        </div>
      </div>
      ${micDeniedBanner}
      ${activeWorkStrip}
      <div class="vx-voice-members">${participantsHtml}</div>
      <div class="vx-voice-controls">
        <button type="button" class="vx-voice-btn ${voiceSnapshot.muted ? "is-danger" : ""}" data-voice-action="mute" ${!voiceSnapshot.connected ? "disabled" : ""} title="Silenciar o activar micrófono">
          ${micIconSvg}
          <span>${voiceSnapshot.muted ? "Silenciado" : "Micro"}</span>
        </button>
        <button type="button" class="vx-voice-btn ${voiceSnapshot.deafened ? "is-danger" : ""}" data-voice-action="deafen" ${!voiceSnapshot.connected ? "disabled" : ""} title="Ensordecer audio de la sala">
          ${audioIconSvg}
          <span>${voiceSnapshot.deafened ? "Sordo" : "Audio"}</span>
        </button>
        <button type="button" class="vx-voice-btn ${voiceSnapshot.connected ? "is-leave" : "is-join"}" data-voice-action="toggle-connect" title="${voiceSnapshot.connected ? "Desconectar voz" : "Unirse a voz"}">
          <span>${voiceSnapshot.connected ? "Salir" : "Unirse"}</span>
        </button>
      </div>
    `;
  }

  voiceDockEl?.addEventListener("click", (ev) => {
    const btn = ev.target.closest("[data-voice-action]");
    if (!btn) return;
    const action = btn.dataset.voiceAction;
    if (action === "toggle-collapse") {
      voiceDockCollapsed = !voiceDockCollapsed;
      renderVoiceDock();
    } else if (action === "mute") void voiceManager?.toggleMute?.();
    else if (action === "deafen") voiceManager?.toggleDeafen?.();
    else if (action === "toggle-connect") void voiceManager?.toggleConnect?.();
  });

  // ── 2. Friends & Live Online Directory Drawer ──────────────────────────────
  function updateFriendsBadge() {
    if (!friendsBadgeEl) return;
    const incomingCount = friendsState.incoming.length;
    const onlineFriendsCount = friendsState.friendships.filter((f) => {
      const p = directoryProfiles.find((d) => d.uid === f.friendUid);
      return Boolean(p?.online);
    }).length;
    if (incomingCount > 0) {
      friendsBadgeEl.hidden = false;
      friendsBadgeEl.textContent = String(incomingCount);
      friendsBadgeEl.classList.add("is-alert");
    } else if (onlineFriendsCount > 0) {
      friendsBadgeEl.hidden = false;
      friendsBadgeEl.textContent = String(onlineFriendsCount);
      friendsBadgeEl.classList.remove("is-alert");
    } else {
      friendsBadgeEl.hidden = true;
      friendsBadgeEl.textContent = "";
    }
  }

  function formatDivisionTag(division) {
    const raw = String(division || "").trim();
    if (!raw || raw === "Explorer") return "HQ";
    return raw.toUpperCase();
  }

  function formatLastSeenShort(ms) {
    const ts = Number(ms) || 0;
    if (!ts) return "Desconectado";
    const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
    if (diffSec < 60) return "Hace instantes";
    const mins = Math.floor(diffSec / 60);
    if (mins < 60) return `Hace ${mins}m`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `Hace ${hrs}h`;
    return `Hace ${Math.floor(hrs / 24)}d`;
  }

  function formatPresenceMeta(p) {
    if (!p) return { statusText: "Desconectado", workText: "", roomId: "", isWorking: false };
    if (!p.online) {
      const lastRoom = p.lastRoomId ? OFFICE_LABELS[p.lastRoomId] || p.lastRoomId : "";
      const seenText = formatLastSeenShort(p.lastSeenMs);
      return {
        statusText: lastRoom ? `${seenText} · ${lastRoom}` : seenText,
        workText: p.lastTaskTitle ? `Última tarea: ${p.lastTaskTitle}` : "",
        roomId: "",
        isWorking: false,
      };
    }
    const officeName = p.currentRoomId ? OFFICE_LABELS[p.currentRoomId] || p.currentRoomId : "Campus exterior";
    if (p.activeTaskTitle) {
      const sinceSec = p.workingSinceMs > 0 ? Math.max(0, Math.floor((Date.now() - p.workingSinceMs) / 1000)) : 0;
      const keyPrefix = p.activeTaskKey ? `${p.activeTaskKey} · ` : "";
      const timeSuffix = sinceSec > 0 ? ` (${formatShortDuration(sinceSec)})` : "";
      return {
        statusText: `En ${officeName}`,
        workText: `Tarea: ${keyPrefix}${p.activeTaskTitle}${timeSuffix}`,
        roomId: p.currentRoomId,
        isWorking: true,
      };
    }
    return {
      statusText: `En línea · ${officeName}`,
      workText: "",
      roomId: p.currentRoomId,
      isWorking: false,
    };
  }

  function matchesStatusFilter(p) {
    if (friendsFilter === "online") return Boolean(p?.online);
    if (friendsFilter === "working") return Boolean(p?.online && p?.activeTaskTitle);
    return true;
  }

  function renderFriendsDrawer() {
    updateFriendsBadge();
    if (!friendsDrawerEl) return;
    friendsDrawerEl.hidden = !friendsDrawerOpen;
    if (!friendsDrawerOpen) return;

    const profileMap = new Map(directoryProfiles.map((p) => [p.uid, p]));
    const friendUids = new Set(friendsState.friendships.map((f) => f.friendUid));
    const outgoingUids = new Set(friendsState.outgoing.map((r) => r.toUid));
    const incomingUids = new Set(friendsState.incoming.map((r) => r.fromUid));
    const qLower = friendsSearchQuery.trim().toLowerCase();

    // Direct 1-to-1 Internal Chat View
    if (activeChatPeer?.uid) {
      const peerProfile = profileMap.get(activeChatPeer.uid);
      const peerHandle = peerProfile?.handle || activeChatPeer.handle || "Compañero VAXUR";
      const peerMeta = formatPresenceMeta(peerProfile);
      const pairId = myUid ? buildPairId(myUid, activeChatPeer.uid) : "";
      const threadMsgs = directMessages.filter((m) => m.pairId === pairId);

      const msgsHtml =
        threadMsgs.length > 0
          ? threadMsgs
              .map((m) => {
                const isMine = m.fromUid === myUid;
                const timeStr = m.createdAtMs
                  ? new Date(m.createdAtMs).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
                  : "";
                return `<div class="vx-dm-bubble ${isMine ? "is-mine" : ""}">
                  <div class="vx-dm-meta">
                    <strong>${escapeHtml(isMine ? "Tú" : m.fromHandle || peerHandle)}</strong>
                    <span>${escapeHtml(timeStr)}</span>
                  </div>
                  <div class="vx-dm-text">${escapeHtml(m.text)}</div>
                </div>`;
              })
              .join("")
          : `<div class="vx-friends-empty">Aún no hay mensajes con <strong>${escapeHtml(peerHandle)}</strong>. Escribe el primero abajo.</div>`;

      friendsDrawerEl.innerHTML = `
        <div class="vx-drawer-head">
          <div class="vx-dm-head-left">
            <button type="button" class="vx-mini-btn is-ghost" data-friend-action="chat-back">← Compañeros</button>
            <div>
              <h3 class="vx-drawer-title">${escapeHtml(peerHandle)}</h3>
              <p class="vx-drawer-sub">${escapeHtml(peerMeta.statusText)}</p>
            </div>
          </div>
          <div class="vx-dm-head-right">
            ${
              peerMeta.roomId
                ? `<button type="button" class="vx-mini-btn is-primary" data-friend-action="join-office" data-office-id="${escapeHtml(peerMeta.roomId)}">Ir</button>`
                : ""
            }
            <button type="button" class="vx-icon-close" data-drawer-close aria-label="Cerrar">×</button>
          </div>
        </div>
        <div class="vx-dm-thread" id="vx-dm-thread">${msgsHtml}</div>
        <form id="vx-dm-form" class="vx-dm-form" autocomplete="off">
          <input type="text" id="vx-dm-input" class="vx-sf-input" maxlength="260" placeholder="Mensaje privado para ${escapeHtml(peerHandle)}…" />
          <button type="submit" class="vx-mini-btn is-primary">Enviar</button>
        </form>
      `;
      const threadEl = friendsDrawerEl.querySelector("#vx-dm-thread");
      if (threadEl) threadEl.scrollTop = threadEl.scrollHeight;
      return;
    }

    const totalOnline = directoryProfiles.filter((p) => p.online).length;
    const totalWorking = directoryProfiles.filter((p) => p.online && p.activeTaskTitle).length;
    let bodyHtml = "";

    if (friendsTab === "friends") {
      // Incoming requests
      const incomingHtml =
        friendsState.incoming.length > 0
          ? `<div class="vx-friends-section">
               <div class="vx-friends-section-title">Solicitudes recibidas (${friendsState.incoming.length})</div>
               ${friendsState.incoming
                 .map(
                   (req) => `<div class="vx-friend-card is-request">
                     <div class="vx-friend-main">
                       <span class="vx-friend-avatar">${escapeHtml((req.fromHandle || "V").slice(0, 1).toUpperCase())}</span>
                       <div class="vx-friend-info">
                         <strong>${escapeHtml(req.fromHandle || "Compañero VAXUR")}</strong>
                         <span class="vx-friend-sub">Quiere añadirte como compañero</span>
                       </div>
                     </div>
                     <div class="vx-friend-actions">
                       <button type="button" class="vx-mini-btn is-primary" data-friend-action="accept" data-req-id="${escapeHtml(req.id)}">Aceptar</button>
                       <button type="button" class="vx-mini-btn" data-friend-action="decline" data-req-id="${escapeHtml(req.id)}">Rechazar</button>
                     </div>
                   </div>`,
                 )
                 .join("")}
             </div>`
          : "";

      // Accepted companions sorted by working -> online -> lastSeen
      const enrichedFriends = friendsState.friendships
        .map((f) => ({
          ...f,
          profile: profileMap.get(f.friendUid) || {
            uid: f.friendUid,
            handle: f.friendHandle,
            division: "Explorer",
            level: 1,
            online: false,
            topColor: "#00e599",
          },
        }))
        .filter((f) => matchesStatusFilter(f.profile))
        .filter((f) => {
          if (!qLower) return true;
          return (
            (f.profile.handle || "").toLowerCase().includes(qLower) ||
            (f.profile.division || "").toLowerCase().includes(qLower) ||
            (f.profile.activeTaskTitle || "").toLowerCase().includes(qLower)
          );
        })
        .sort((a, b) => {
          if (Boolean(a.profile.online) !== Boolean(b.profile.online)) {
            return a.profile.online ? -1 : 1;
          }
          if (Boolean(a.profile.activeTaskTitle) !== Boolean(b.profile.activeTaskTitle)) {
            return a.profile.activeTaskTitle ? -1 : 1;
          }
          return (b.profile.lastSeenMs || 0) - (a.profile.lastSeenMs || 0);
        });

      const friendsListHtml =
        enrichedFriends.length > 0
          ? enrichedFriends
              .map((f) => {
                const p = f.profile;
                const meta = formatPresenceMeta(p);
                return `<div class="vx-friend-card ${p.online ? "is-live" : ""}">
                  <div class="vx-friend-main">
                    <span class="vx-friend-avatar" style="--avatar-col:${escapeHtml(p.topColor || "#00e599")}">
                      ${escapeHtml((p.handle || "V").slice(0, 1).toUpperCase())}
                      <span class="vx-presence-dot ${p.online ? "is-online" : ""}"></span>
                    </span>
                    <div class="vx-friend-info">
                      <div class="vx-friend-name-row">
                        <strong>${escapeHtml(p.handle)}</strong>
                        <span class="vx-friend-lvl">${escapeHtml(formatDivisionTag(p.division))}</span>
                      </div>
                      <span class="vx-friend-sub">${escapeHtml(meta.statusText)}</span>
                      ${meta.workText ? `<span class="vx-friend-task ${meta.isWorking ? "is-active" : ""}">${escapeHtml(meta.workText)}</span>` : ""}
                    </div>
                  </div>
                  <div class="vx-friend-actions">
                    <button type="button" class="vx-mini-btn" data-friend-action="chat" data-target-uid="${escapeHtml(p.uid)}" data-target-handle="${escapeHtml(p.handle)}">Chat</button>
                    ${
                      meta.roomId
                        ? `<button type="button" class="vx-mini-btn is-primary" data-friend-action="join-office" data-office-id="${escapeHtml(meta.roomId)}">Ir</button>`
                        : ""
                    }
                    <button type="button" class="vx-mini-btn is-ghost" data-friend-action="remove" data-pair-id="${escapeHtml(f.pairId)}" title="Quitar compañero">×</button>
                  </div>
                </div>`;
              })
              .join("")
          : `<div class="vx-friends-empty">${
              friendsFilter !== "all" || qLower
                ? "Ningún compañero coincide con este filtro."
                : "Aún no tienes compañeros añadidos. Abre <strong>Directorio HQ</strong> para conectar con el equipo."
            }</div>`;

      // Outgoing requests
      const outgoingHtml =
        friendsState.outgoing.length > 0
          ? `<div class="vx-friends-section">
               <div class="vx-friends-section-title">Solicitudes enviadas (${friendsState.outgoing.length})</div>
               ${friendsState.outgoing
                 .map(
                   (req) => `<div class="vx-friend-card is-compact">
                     <div class="vx-friend-info">
                       <strong>${escapeHtml(req.toHandle || "Compañero VAXUR")}</strong>
                       <span class="vx-friend-sub">Pendiente de respuesta</span>
                     </div>
                     <button type="button" class="vx-mini-btn" data-friend-action="cancel" data-req-id="${escapeHtml(req.id)}">Cancelar</button>
                   </div>`,
                 )
                 .join("")}
             </div>`
          : "";

      bodyHtml = `
        ${incomingHtml}
        <div class="vx-friends-section">
          <div class="vx-friends-section-title">Tus compañeros (${enrichedFriends.length})</div>
          ${friendsListHtml}
        </div>
        ${outgoingHtml}
      `;
    } else {
      // Online Directory tab — live status & active task for all members
      const filteredDir = directoryProfiles
        .filter((p) => matchesStatusFilter(p))
        .filter((p) => {
          if (!qLower) return true;
          return (
            (p.handle || "").toLowerCase().includes(qLower) ||
            (p.division || "").toLowerCase().includes(qLower) ||
            (p.activeTaskTitle || "").toLowerCase().includes(qLower)
          );
        });

      bodyHtml =
        filteredDir.length > 0
          ? `<div class="vx-friends-section">
              <div class="vx-friends-section-title">Todos en VAXUR HQ (${filteredDir.filter((p) => p.online).length} en línea)</div>
              ${filteredDir
                .map((p) => {
                  const isMe = p.uid === myUid;
                  const isFriend = friendUids.has(p.uid);
                  const isPendingOut = outgoingUids.has(p.uid);
                  const isPendingIn = incomingUids.has(p.uid);
                  const meta = formatPresenceMeta(p);

                  let actionBtn = "";
                  if (isMe) {
                    actionBtn = `<span class="vx-self-tag">Tú</span>`;
                  } else if (isFriend) {
                    actionBtn = `<span class="vx-self-tag is-friend">✓ Compañero</span>`;
                  } else if (isPendingOut) {
                    actionBtn = `<span class="vx-self-tag">Enviada</span>`;
                  } else if (isPendingIn) {
                    const req = friendsState.incoming.find((r) => r.fromUid === p.uid);
                    actionBtn = req
                      ? `<button type="button" class="vx-mini-btn is-primary" data-friend-action="accept" data-req-id="${escapeHtml(req.id)}">Aceptar</button>`
                      : "";
                  } else {
                    actionBtn = `<button type="button" class="vx-mini-btn is-primary" data-friend-action="add" data-target-uid="${escapeHtml(p.uid)}">+ Añadir</button>`;
                  }

                  return `<div class="vx-friend-card ${p.online ? "is-live" : ""}">
                    <div class="vx-friend-main">
                      <span class="vx-friend-avatar" style="--avatar-col:${escapeHtml(p.topColor || "#00e599")}">
                        ${escapeHtml((p.handle || "V").slice(0, 1).toUpperCase())}
                        <span class="vx-presence-dot ${p.online ? "is-online" : ""}"></span>
                      </span>
                      <div class="vx-friend-info">
                        <div class="vx-friend-name-row">
                          <strong>${escapeHtml(p.handle)}</strong>
                          <span class="vx-friend-lvl">${escapeHtml(formatDivisionTag(p.division))}</span>
                        </div>
                        <span class="vx-friend-sub">${escapeHtml(meta.statusText)}</span>
                        ${meta.workText ? `<span class="vx-friend-task ${meta.isWorking ? "is-active" : ""}">${escapeHtml(meta.workText)}</span>` : ""}
                      </div>
                    </div>
                    <div class="vx-friend-actions">
                      ${
                        !isMe
                          ? `<button type="button" class="vx-mini-btn" data-friend-action="chat" data-target-uid="${escapeHtml(p.uid)}" data-target-handle="${escapeHtml(p.handle)}">Chat</button>`
                          : ""
                      }
                      ${
                        !isMe && meta.roomId
                          ? `<button type="button" class="vx-mini-btn is-ghost" data-friend-action="join-office" data-office-id="${escapeHtml(meta.roomId)}">Ir</button>`
                          : ""
                      }
                      ${actionBtn}
                    </div>
                  </div>`;
                })
                .join("")}
            </div>`
          : `<div class="vx-friends-empty">No se encontraron compañeros con ese filtro.</div>`;
    }

    friendsDrawerEl.innerHTML = `
      <div class="vx-drawer-head">
        <div>
          <h3 class="vx-drawer-title">Compañeros</h3>
          <p class="vx-drawer-sub">${totalOnline} en línea · ${totalWorking} en tarea</p>
        </div>
        <button type="button" class="vx-icon-close" data-drawer-close aria-label="Cerrar">×</button>
      </div>
      <div class="vx-drawer-tabs">
        <button type="button" class="vx-drawer-tab ${friendsTab === "friends" ? "is-active" : ""}" data-friends-tab="friends">
          Compañeros${friendsState.incoming.length > 0 ? ` (${friendsState.incoming.length})` : ""}
        </button>
        <button type="button" class="vx-drawer-tab ${friendsTab === "directory" ? "is-active" : ""}" data-friends-tab="directory">
          Directorio HQ (${totalOnline})
        </button>
      </div>
      <div class="vx-drawer-filters">
        <button type="button" class="vx-filter-pill ${friendsFilter === "all" ? "is-active" : ""}" data-friends-filter="all">Todos</button>
        <button type="button" class="vx-filter-pill ${friendsFilter === "online" ? "is-active" : ""}" data-friends-filter="online">En línea</button>
        <button type="button" class="vx-filter-pill ${friendsFilter === "working" ? "is-active" : ""}" data-friends-filter="working">En tarea</button>
      </div>
      <div class="vx-drawer-search">
        <input type="text" id="vx-friends-search-input" class="vx-sf-input" placeholder="Buscar compañero, sede o tarea..." value="${escapeHtml(friendsSearchQuery)}" />
      </div>
      <div class="vx-drawer-body">${bodyHtml}</div>
    `;
  }

  friendsBtnEl?.addEventListener("click", () => {
    friendsDrawerOpen = !friendsDrawerOpen;
    if (!friendsDrawerOpen) activeChatPeer = null;
    renderFriendsDrawer();
  });

  friendsDrawerEl?.addEventListener("input", (ev) => {
    if (ev.target?.id === "vx-friends-search-input") {
      friendsSearchQuery = ev.target.value || "";
      renderFriendsDrawer();
      const input = friendsDrawerEl.querySelector("#vx-friends-search-input");
      if (input) {
        input.focus();
        input.setSelectionRange(friendsSearchQuery.length, friendsSearchQuery.length);
      }
    }
  });

  friendsDrawerEl?.addEventListener("submit", async (ev) => {
    if (ev.target?.id !== "vx-dm-form") return;
    ev.preventDefault();
    if (!activeChatPeer?.uid) return;
    const input = friendsDrawerEl.querySelector("#vx-dm-input");
    const text = (input?.value || "").trim();
    if (!text) return;
    const myProfile = getMyProfile?.();
    if (input) input.value = "";
    const res = await sendDirectChatMessage(myProfile, activeChatPeer.uid, text);
    if (!res?.ok) {
      onToast?.(res?.error || "No se pudo enviar el mensaje privado.");
    }
  });

  friendsDrawerEl?.addEventListener("click", async (ev) => {
    if (ev.target.closest("[data-drawer-close]")) {
      friendsDrawerOpen = false;
      activeChatPeer = null;
      renderFriendsDrawer();
      return;
    }
    const tabBtn = ev.target.closest("[data-friends-tab]");
    if (tabBtn) {
      friendsTab = tabBtn.dataset.friendsTab;
      activeChatPeer = null;
      renderFriendsDrawer();
      return;
    }
    const filterBtn = ev.target.closest("[data-friends-filter]");
    if (filterBtn) {
      friendsFilter = filterBtn.dataset.friendsFilter || "all";
      renderFriendsDrawer();
      return;
    }
    const actBtn = ev.target.closest("[data-friend-action]");
    if (!actBtn) return;
    const action = actBtn.dataset.friendAction;
    const myProfile = getMyProfile?.();

    if (action === "chat") {
      const targetUid = actBtn.dataset.targetUid;
      const targetHandle = actBtn.dataset.targetHandle || "Miembro VAXUR";
      if (targetUid && targetUid !== myUid) {
        activeChatPeer = { uid: targetUid, handle: targetHandle };
        renderFriendsDrawer();
        friendsDrawerEl.querySelector("#vx-dm-input")?.focus?.();
      }
      return;
    }

    if (action === "chat-back") {
      activeChatPeer = null;
      renderFriendsDrawer();
      return;
    }

    if (action === "add") {
      const targetUid = actBtn.dataset.targetUid;
      const target = directoryProfiles.find((p) => p.uid === targetUid);
      if (target && myProfile) {
        actBtn.disabled = true;
        actBtn.textContent = "Enviando…";
        const optimisticReq = {
          id: `${myUid}_${target.uid}`,
          fromUid: myUid,
          toUid: target.uid,
          toHandle: target.handle,
          status: "pending",
        };
        const res = await sendFriendRequest(myProfile, target);
        if (res?.ok) {
          if (res.autoAccepted || res.alreadyFriends) {
            onToast?.(`Ahora eres amigo de ${target.handle}`);
          } else {
            if (!friendsState.outgoing.some((r) => r.toUid === target.uid)) {
              friendsState = {
                ...friendsState,
                outgoing: [...friendsState.outgoing, optimisticReq],
              };
            }
            onToast?.(`Solicitud enviada a ${target.handle}`);
          }
          renderFriendsDrawer();
          onFriendsStateChange?.();
        } else {
          actBtn.disabled = false;
          actBtn.textContent = "+ Añadir";
          onToast?.(res?.error || "No se pudo enviar la solicitud.");
        }
      }
    } else if (action === "accept" || action === "decline") {
      const reqId = actBtn.dataset.reqId;
      const req = friendsState.incoming.find((r) => r.id === reqId);
      if (req) {
        actBtn.disabled = true;
        const res = await respondFriendRequest(req, action === "accept");
        if (res?.ok) {
          friendsState = {
            ...friendsState,
            incoming: friendsState.incoming.filter((r) => r.id !== req.id),
            friendships:
              action === "accept" && !friendsState.friendships.some((f) => f.friendUid === req.fromUid)
                ? [
                    ...friendsState.friendships,
                    {
                      pairId: buildPairId(myUid, req.fromUid),
                      friendUid: req.fromUid,
                      friendHandle: req.fromHandle || "Miembro VAXUR",
                    },
                  ]
                : friendsState.friendships,
          };
          renderFriendsDrawer();
          onFriendsStateChange?.();
          onToast?.(
            action === "accept"
              ? `Ahora eres amigo de ${req.fromHandle}`
              : "Solicitud rechazada",
          );
        } else {
          actBtn.disabled = false;
          onToast?.(res?.error || "No se pudo procesar la solicitud.");
        }
      }
    } else if (action === "cancel") {
      const reqId = actBtn.dataset.reqId;
      if (reqId) {
        actBtn.disabled = true;
        await cancelFriendRequest(reqId);
        friendsState = {
          ...friendsState,
          outgoing: friendsState.outgoing.filter((r) => r.id !== reqId),
        };
        renderFriendsDrawer();
        onFriendsStateChange?.();
        onToast?.("Solicitud cancelada.");
      }
    } else if (action === "remove") {
      const pairId = actBtn.dataset.pairId;
      if (pairId) {
        await removeFriendship(pairId);
        onToast?.("Amigo eliminado de tu lista.");
        onFriendsStateChange?.();
      }
    } else if (action === "join-office") {
      const officeId = actBtn.dataset.officeId;
      if (officeId) {
        friendsDrawerOpen = false;
        activeChatPeer = null;
        renderFriendsDrawer();
        onJoinOffice?.(officeId);
      }
    }
  });

  // ── 3. Desk Workspace Panel (GitHub + Linear + Firestore + Seated Timer) ───
  function stopTimerLoops() {
    if (timerInterval !== null) {
      clearInterval(timerInterval);
      timerInterval = null;
    }
    if (flushInterval !== null) {
      clearInterval(flushInterval);
      flushInterval = null;
    }
  }

  async function flushActiveSession(finalizing = false) {
    if (!activeSessionId || !sessionStartedAtMs) return;
    const now = Date.now();
    const totalSec = Math.max(0, Math.floor((now - sessionStartedAtMs) / 1000));
    const deltaSec = Math.max(0, totalSec - lastFlushedSec);
    if (deltaSec > 0 || finalizing) {
      lastFlushedSec = totalSec;
      await updateWorkSessionProgress(activeSessionId, totalSec, now);
      if (deltaSec > 0 && activeTask?.id) {
        await addTaskTrackedSeconds(activeTask.id, deltaSec);
      }
    }
  }

  async function finalizeActiveSession() {
    stopTimerLoops();
    if (activeSessionId) {
      await flushActiveSession(true);
    }
    activeSessionId = null;
    sessionStartedAtMs = 0;
    lastFlushedSec = 0;
    activeTask = null;

    const myProfile = getMyProfile?.();
    if (myProfile) {
      await updateLivePresence(myProfile, {
        online: true,
        currentRoomId: currentOfficeId || "",
        currentDeskId: "",
        activeTaskId: "",
        activeTaskKey: "",
        activeTaskTitle: "",
        activeTaskSource: "",
        workingSinceMs: 0,
      });
    }
    onActiveTaskChange?.(null);
    renderVoiceDock();
  }

  async function activateTaskOnCurrentDesk(taskObj) {
    if (!currentSeat || !taskObj) return;
    // Close any previous session on another task first
    if (activeSessionId) {
      await flushActiveSession(true);
      stopTimerLoops();
    }

    // Ensure task exists in Firestore so cumulative time is tracked across team
    const savedTask =
      (await upsertWorkTask({
        taskId: taskObj.id || "",
        officeId: currentSeat.officeId,
        deskId: currentSeat.deskId,
        source: taskObj.source || "firestore",
        externalKey: taskObj.externalKey || "",
        title: taskObj.title,
        repo: taskObj.repo || "",
        githubUrl: taskObj.githubUrl || "",
        linearUrl: taskObj.linearUrl || "",
        status: "in_progress",
      })) || taskObj;

    activeTask = savedTask;
    const sess = await startWorkSession({
      officeId: currentSeat.officeId,
      deskId: currentSeat.deskId,
      taskId: savedTask.id,
      taskKey: savedTask.externalKey || "VXR",
      taskTitle: savedTask.title,
      source: savedTask.source || "firestore",
    });

    activeSessionId = sess?.id || null;
    sessionStartedAtMs = sess?.startedAtMs || Date.now();
    lastFlushedSec = 0;

    const myProfile = getMyProfile?.();
    if (myProfile) {
      await updateLivePresence(myProfile, {
        online: true,
        currentRoomId: currentSeat.officeId,
        currentDeskId: currentSeat.deskId,
        activeTaskId: savedTask.id,
        activeTaskKey: savedTask.externalKey || "",
        activeTaskTitle: savedTask.title,
        activeTaskSource: savedTask.source || "firestore",
        workingSinceMs: sessionStartedAtMs,
      });
    }

    onActiveTaskChange?.({
      task: activeTask,
      seat: currentSeat,
      startedAtMs: sessionStartedAtMs,
    });

    stopTimerLoops();
    timerInterval = setInterval(() => {
      const elapsed = Math.max(0, Math.floor((Date.now() - sessionStartedAtMs) / 1000));
      const formatted = formatDuration(elapsed);
      const t1 = deskPanelEl?.querySelector("#vx-desk-live-timer");
      if (t1) t1.textContent = formatted;
      const t2 = voiceDockEl?.querySelector("#vx-voice-live-timer");
      if (t2) t2.textContent = formatted;
    }, 1000);

    flushInterval = setInterval(() => {
      void flushActiveSession(false);
    }, 60_000);

    onToast?.(`Registrando tiempo en ${savedTask.externalKey || savedTask.title}`);
    renderDeskPanel();
    renderVoiceDock();
  }

  async function fetchExternalIssues(provider) {
    externalLoading = true;
    externalError = "";
    renderDeskPanel();
    try {
      const endpoint =
        provider === "github"
          ? `/api/integrations/github?repo=${encodeURIComponent(githubRepoInput.trim())}`
          : `/api/integrations/linear?team=${encodeURIComponent(linearTeamInput.trim())}`;
      const res = await fetch(endpoint, { cache: "no-store" });
      const data = await res.json();
      const rawList = Array.isArray(data?.items)
        ? data.items
        : Array.isArray(data?.issues)
          ? data.issues
          : [];
      const normalized = rawList.map((iss) => ({
        id: iss.id || "",
        key: iss.externalKey || iss.key || "",
        title: iss.title || "",
        repo: iss.githubRepo || iss.repo || "",
        url: iss.githubUrl || iss.linearUrl || iss.url || "",
        stateName: iss.stateName || iss.status || "",
      }));
      if (provider === "github") {
        githubIssues = normalized;
        externalError = data?.error || "";
      } else {
        linearIssues = normalized;
        externalError = data?.error || "";
      }
    } catch {
      externalError = "No se pudo consultar la API externa. Usa tareas sincronizadas en Firestore.";
    } finally {
      externalLoading = false;
      renderDeskPanel();
    }
  }

  function renderDeskPanel() {
    if (!deskPanelEl) return;
    if (!currentSeat) {
      deskPanelEl.hidden = true;
      deskPanelEl.innerHTML = "";
      delete document.body.dataset.deskOpen;
      return;
    }

    deskPanelEl.hidden = false;
    document.body.dataset.deskOpen = "1";
    const officeName = OFFICE_LABELS[currentSeat.officeId] || "Oficina VAXUR";
    const elapsedSec =
      activeSessionId && sessionStartedAtMs > 0
        ? Math.max(0, Math.floor((Date.now() - sessionStartedAtMs) / 1000))
        : 0;

    const activeBannerHtml = activeTask
      ? `<div class="vx-desk-active-card">
           <div class="vx-desk-active-top">
             <span class="vx-source-tag is-${escapeHtml(activeTask.source || "firestore")}">${escapeHtml((activeTask.source || "firestore").toUpperCase())}</span>
             <span class="vx-desk-live-badge">
               <span class="vx-voice-work-dot"></span>
               <span id="vx-desk-live-timer">${formatDuration(elapsedSec)}</span>
             </span>
           </div>
           <div class="vx-desk-active-title">${escapeHtml(activeTask.externalKey ? `${activeTask.externalKey} · ` : "")}${escapeHtml(activeTask.title)}</div>
           <div class="vx-desk-active-meta">
             <span>Visible en tu Perfil y en Equipo en línea</span>
             ${activeTask.githubUrl ? `<a href="${escapeHtml(activeTask.githubUrl)}" target="_blank" rel="noopener noreferrer">GitHub ↗</a>` : ""}
             ${activeTask.linearUrl ? `<a href="${escapeHtml(activeTask.linearUrl)}" target="_blank" rel="noopener noreferrer">Linear ↗</a>` : ""}
           </div>
         </div>`
      : `<div class="vx-desk-empty-active">Selecciona una tarea de GitHub, Linear o Firestore para iniciar el cronómetro en este escritorio.</div>`;

    let tabContentHtml = "";
    if (deskTab === "firestore") {
      const deskBound = officeTasks.filter((t) => t.deskId === currentSeat.deskId);
      const otherOffice = officeTasks.filter((t) => t.deskId !== currentSeat.deskId);
      const combined = [...deskBound, ...otherOffice];

      const listHtml =
        combined.length > 0
          ? combined
              .map((t) => {
                const isSelected = activeTask?.id === t.id;
                return `<div class="vx-task-row ${isSelected ? "is-selected" : ""}">
                  <div class="vx-task-info">
                    <div class="vx-task-top">
                      <span class="vx-source-tag is-${escapeHtml(t.source || "firestore")}">${escapeHtml((t.source || "firestore").toUpperCase())}</span>
                      <span class="vx-task-key">${escapeHtml(t.externalKey || "")}</span>
                      ${t.deskId === currentSeat.deskId ? `<span class="vx-task-desk-pin">Este despacho</span>` : ""}
                    </div>
                    <div class="vx-task-title">${escapeHtml(t.title)}</div>
                    <div class="vx-task-meta">Tiempo acumulado: ${formatShortDuration(t.totalSeconds || 0)}</div>
                  </div>
                  <button type="button" class="vx-mini-btn ${isSelected ? "is-ghost" : "is-primary"}" data-pick-firestore-task="${escapeHtml(t.id)}" ${isSelected ? "disabled" : ""}>
                    ${isSelected ? "Activa" : "Trabajar"}
                  </button>
                </div>`;
              })
              .join("")
          : `<div class="vx-friends-empty">Aún no hay tareas creadas en ${escapeHtml(officeName)}. Crea la primera abajo para coordinar este despacho.</div>`;

      tabContentHtml = `
        <div class="vx-task-list">${listHtml}</div>
        <form class="vx-new-task-form" id="vx-new-task-form">
          <div class="vx-friends-section-title">Nueva tarea coordinada para este despacho</div>
          <div class="vx-new-task-row">
            <input type="text" name="externalKey" class="vx-sf-input is-key" placeholder="VXR-14 / #42" maxlength="32" />
            <input type="text" name="title" class="vx-sf-input" placeholder="Título de la tarea o PR..." maxlength="130" required />
          </div>
          <div class="vx-new-task-row">
            <input type="url" name="githubUrl" class="vx-sf-input" placeholder="URL GitHub (opcional)" maxlength="380" />
            <input type="url" name="linearUrl" class="vx-sf-input" placeholder="URL Linear (opcional)" maxlength="380" />
          </div>
          <button type="submit" class="vx-mini-btn is-primary is-full">Asignar y empezar a contar tiempo</button>
        </form>
      `;
    } else if (deskTab === "github") {
      tabContentHtml = `
        <div class="vx-ext-bar">
          <input type="text" id="vx-github-repo-input" class="vx-sf-input" placeholder="owner/repo (ej. vercel/next.js)" value="${escapeHtml(githubRepoInput)}" />
          <button type="button" class="vx-mini-btn is-primary" data-fetch-ext="github">${externalLoading ? "Cargando..." : "Sincronizar"}</button>
        </div>
        ${externalError ? `<div class="vx-ext-note">${escapeHtml(externalError)}</div>` : ""}
        ${
          !integrationsStatus.githubConfigured && !externalError
            ? `<div class="vx-ext-note">Puedes consultar repositorios públicos indicando <code>owner/repo</code>, o añadir <code>GITHUB_TOKEN</code> en Secrets para repositorios privados.</div>`
            : ""
        }
        <div class="vx-task-list">
          ${
            githubIssues.length > 0
              ? githubIssues
                  .map(
                    (iss, idx) => `<div class="vx-task-row">
                      <div class="vx-task-info">
                        <div class="vx-task-top">
                          <span class="vx-source-tag is-github">GITHUB</span>
                          <span class="vx-task-key">${escapeHtml(iss.key)}</span>
                        </div>
                        <div class="vx-task-title">${escapeHtml(iss.title)}</div>
                        <div class="vx-task-meta">${escapeHtml(iss.repo || "")}</div>
                      </div>
                      <button type="button" class="vx-mini-btn is-primary" data-pick-github-idx="${idx}">Trabajar</button>
                    </div>`,
                  )
                  .join("")
              : `<div class="vx-friends-empty">Introduce un repositorio <code>owner/repo</code> y pulsa Sincronizar.</div>`
          }
        </div>
      `;
    } else {
      tabContentHtml = `
        <div class="vx-ext-bar">
          <input type="text" id="vx-linear-team-input" class="vx-sf-input" placeholder="Clave de equipo Linear (opcional, ej. VXR)" value="${escapeHtml(linearTeamInput)}" />
          <button type="button" class="vx-mini-btn is-primary" data-fetch-ext="linear">${externalLoading ? "Cargando..." : "Sincronizar"}</button>
        </div>
        ${externalError ? `<div class="vx-ext-note">${escapeHtml(externalError)}</div>` : ""}
        <div class="vx-task-list">
          ${
            linearIssues.length > 0
              ? linearIssues
                  .map(
                    (iss, idx) => `<div class="vx-task-row">
                      <div class="vx-task-info">
                        <div class="vx-task-top">
                          <span class="vx-source-tag is-linear">LINEAR</span>
                          <span class="vx-task-key">${escapeHtml(iss.key)}</span>
                          <span class="vx-task-meta">${escapeHtml(iss.stateName || "")}</span>
                        </div>
                        <div class="vx-task-title">${escapeHtml(iss.title)}</div>
                      </div>
                      <button type="button" class="vx-mini-btn is-primary" data-pick-linear-idx="${idx}">Trabajar</button>
                    </div>`,
                  )
                  .join("")
              : `<div class="vx-friends-empty">Pulsa Sincronizar para traer tus issues activos de Linear (requiere <code>LINEAR_API_KEY</code> en Secrets; siempre respaldado en Firestore).</div>`
          }
        </div>
      `;
    }

    const deskAreaBannerHtml = currentSeat.isUnderConstruction
      ? `<div class="vx-desk-wip-banner">
           <span class="vx-desk-wip-dot" aria-hidden="true"></span>
           <div>
             <strong>Tarea en obras</strong>
             <p>Esta estación todavía no tiene una tarea asignada. Un administrador puede asignarla desde <code>/admin/campus</code>.</p>
           </div>
         </div>`
      : currentSeat.assignedTopic
        ? `<div class="vx-desk-topic-strip">
             <span class="vx-desk-topic-pill">Tarea asignada</span>
             <strong>${escapeHtml(currentSeat.assignedTopic)}</strong>
             ${currentSeat.routePath ? `<code class="vx-desk-route-code">${escapeHtml(currentSeat.routePath)}</code>` : ""}
           </div>`
        : "";

    deskPanelEl.innerHTML = `
      <div class="vx-desk-head">
        <div>
          <span class="vx-desk-kicker">${escapeHtml(officeName)} · ${escapeHtml(currentSeat.sectorLabel || "Estación de tarea")}</span>
          <h3 class="vx-desk-title">${escapeHtml(currentSeat.deskLabel || "Estación de tarea")}</h3>
        </div>
        <button type="button" class="vx-mini-btn" data-desk-stand>Levantarse (E)</button>
      </div>
      ${deskAreaBannerHtml}
      ${activeBannerHtml}
      <div class="vx-drawer-tabs">
        <button type="button" class="vx-drawer-tab ${deskTab === "firestore" ? "is-active" : ""}" data-desk-tab="firestore">Tareas (${officeTasks.length})</button>
        <button type="button" class="vx-drawer-tab ${deskTab === "github" ? "is-active" : ""}" data-desk-tab="github">GitHub</button>
        <button type="button" class="vx-drawer-tab ${deskTab === "linear" ? "is-active" : ""}" data-desk-tab="linear">Linear</button>
      </div>
      <div class="vx-desk-body">${tabContentHtml}</div>
    `;
  }

  deskPanelEl?.addEventListener("input", (ev) => {
    if (ev.target?.id === "vx-github-repo-input") {
      githubRepoInput = ev.target.value || "";
    } else if (ev.target?.id === "vx-linear-team-input") {
      linearTeamInput = ev.target.value || "";
    }
  });

  deskPanelEl?.addEventListener("submit", async (ev) => {
    const form = ev.target.closest("#vx-new-task-form");
    if (!form || !currentSeat) return;
    ev.preventDefault();
    const fd = new FormData(form);
    const title = String(fd.get("title") || "").trim();
    if (!title) return;
    const externalKey = String(fd.get("externalKey") || "").trim();
    const githubUrl = String(fd.get("githubUrl") || "").trim();
    const linearUrl = String(fd.get("linearUrl") || "").trim();
    const source = linearUrl ? "linear" : githubUrl ? "github" : "firestore";
    await activateTaskOnCurrentDesk({
      source,
      externalKey: externalKey || `VXR-${Math.floor(10 + Math.random() * 89)}`,
      title,
      githubUrl,
      linearUrl,
    });
  });

  deskPanelEl?.addEventListener("click", async (ev) => {
    if (ev.target.closest("[data-desk-stand]")) {
      onStandUp?.();
      return;
    }
    const tabBtn = ev.target.closest("[data-desk-tab]");
    if (tabBtn) {
      deskTab = tabBtn.dataset.deskTab;
      renderDeskPanel();
      if (deskTab === "github" && githubIssues.length === 0 && githubRepoInput.trim()) {
        void fetchExternalIssues("github");
      } else if (deskTab === "linear" && linearIssues.length === 0 && integrationsStatus.linearConfigured) {
        void fetchExternalIssues("linear");
      }
      return;
    }
    const fetchBtn = ev.target.closest("[data-fetch-ext]");
    if (fetchBtn) {
      void fetchExternalIssues(fetchBtn.dataset.fetchExt);
      return;
    }
    const pickFs = ev.target.closest("[data-pick-firestore-task]");
    if (pickFs) {
      const t = officeTasks.find((row) => row.id === pickFs.dataset.pickFirestoreTask);
      if (t) await activateTaskOnCurrentDesk(t);
      return;
    }
    const pickGh = ev.target.closest("[data-pick-github-idx]");
    if (pickGh) {
      const iss = githubIssues[Number(pickGh.dataset.pickGithubIdx)];
      if (iss) {
        await activateTaskOnCurrentDesk({
          id: iss.id,
          source: "github",
          externalKey: iss.key,
          title: iss.title,
          repo: iss.repo,
          githubUrl: iss.url,
        });
      }
      return;
    }
    const pickLin = ev.target.closest("[data-pick-linear-idx]");
    if (pickLin) {
      const iss = linearIssues[Number(pickLin.dataset.pickLinearIdx)];
      if (iss) {
        await activateTaskOnCurrentDesk({
          id: iss.id,
          source: "linear",
          externalKey: iss.key,
          title: iss.title,
          linearUrl: iss.url,
        });
      }
    }
  });

  // ── Lifecycle Hooks called by app.js ───────────────────────────────────────
  function setAuthenticatedUser(profile) {
    const nextUid = profile?.uid || null;
    if (nextUid === myUid) return;
    myUid = nextUid;
    unsubDirectory?.();
    unsubFriends?.();
    unsubDirectMessages?.();
    unsubDirectory = null;
    unsubFriends = null;
    unsubDirectMessages = null;
    directoryProfiles = [];
    friendsState = { friendships: [], incoming: [], outgoing: [] };
    directMessages = [];
    activeChatPeer = null;

    if (!myUid) {
      renderFriendsDrawer();
      onFriendsStateChange?.();
      return;
    }
    unsubDirectory = subscribeOnlineDirectory((rows) => {
      directoryProfiles = rows;
      renderFriendsDrawer();
      onFriendsStateChange?.();
      onDirectoryChange?.(directoryProfiles);
    });
    unsubFriends = subscribeFriendsAndRequests(myUid, (state) => {
      friendsState = state;
      renderFriendsDrawer();
      onFriendsStateChange?.();
    });
    unsubDirectMessages = subscribeDirectChatMessages(myUid, (msgs) => {
      directMessages = msgs;
      if (activeChatPeer) {
        renderFriendsDrawer();
      }
    });
  }

  function setOfficeContext(officeId) {
    if (officeId === currentOfficeId) return;
    currentOfficeId = officeId || null;
    unsubOfficeTasks?.();
    unsubOfficeTasks = null;
    officeTasks = [];
    if (currentOfficeId) {
      unsubOfficeTasks = subscribeOfficeTasks(currentOfficeId, (tasks) => {
        officeTasks = tasks;
        if (currentSeat) renderDeskPanel();
      });
    }
  }

  async function handleSeatChange(seatPose) {
    if (!seatPose || !seatPose.deskId) {
      const hadSeat = Boolean(currentSeat);
      currentSeat = null;
      if (hadSeat || activeSessionId) {
        await finalizeActiveSession();
      }
      renderDeskPanel();
      return;
    }

    currentSeat = {
      deskId: seatPose.deskId,
      officeId: seatPose.officeId || currentOfficeId || "c-vaxur-studio",
      deskLabel: seatPose.deskLabel || "Escritorio",
      sectorLabel: seatPose.sectorLabel || "Despacho VAXUR",
      assignedTopic: seatPose.assignedTopic || "",
      routePath: seatPose.routePath || "",
      isUnderConstruction: Boolean(seatPose.isUnderConstruction),
    };
    setOfficeContext(currentSeat.officeId);

    const myProfile = getMyProfile?.();
    if (myProfile) {
      void updateLivePresence(myProfile, {
        online: true,
        currentRoomId: currentSeat.officeId,
        currentDeskId: currentSeat.deskId,
      });
    }

    // Auto-resume a task already pinned to this exact desk if one exists
    const pinned = officeTasks.find((t) => t.deskId === currentSeat.deskId);
    renderDeskPanel();
    if (pinned && !activeTask) {
      await activateTaskOnCurrentDesk(pinned);
    }
  }

  function handleVoiceSnapshot(snapshot) {
    voiceSnapshot = snapshot;
    renderVoiceDock();
  }

  function getCurrentWorkSummary() {
    if (!activeTask || !currentSeat) return null;
    const elapsedSec =
      sessionStartedAtMs > 0 ? Math.max(0, Math.floor((Date.now() - sessionStartedAtMs) / 1000)) : 0;
    return {
      officeId: currentSeat.officeId,
      officeName: OFFICE_LABELS[currentSeat.officeId] || currentSeat.officeId,
      deskLabel: currentSeat.deskLabel,
      taskKey: activeTask.externalKey || "",
      taskTitle: activeTask.title,
      source: activeTask.source || "firestore",
      elapsedSec,
    };
  }

  function getDirectoryProfile(uid) {
    if (!uid) return null;
    return directoryProfiles.find((p) => p.uid === uid) || null;
  }

  function getDirectoryProfiles() {
    return directoryProfiles.slice();
  }

  function getRelationshipWithUid(targetUid) {
    if (!targetUid) return "none";
    if (targetUid === myUid) return "self";
    if (friendsState.friendships.some((f) => f.friendUid === targetUid)) return "friend";
    if (friendsState.incoming.some((r) => r.fromUid === targetUid)) return "incoming";
    if (friendsState.outgoing.some((r) => r.toUid === targetUid)) return "outgoing";
    return "none";
  }

  async function sendFriendRequestToTarget({ uid, handle }) {
    const myProfile = getMyProfile?.();
    if (!myProfile || !uid || uid === myUid) {
      return { ok: false, error: "Este jugador aún no ha vinculado su cuenta." };
    }
    const dirMatch = directoryProfiles.find((p) => p.uid === uid);
    const target = dirMatch || { uid, handle: handle || "Miembro VAXUR" };
    const res = await sendFriendRequest(myProfile, target);
    if (res?.ok) {
      if (res.autoAccepted || res.alreadyFriends) {
        onToast?.(`Ahora eres amigo de ${target.handle}`);
      } else {
        if (!friendsState.outgoing.some((r) => r.toUid === target.uid)) {
          friendsState = {
            ...friendsState,
            outgoing: [
              ...friendsState.outgoing,
              {
                id: `${myUid}_${target.uid}`,
                fromUid: myUid,
                toUid: target.uid,
                toHandle: target.handle,
                status: "pending",
              },
            ],
          };
        }
        onToast?.(`Solicitud enviada a ${target.handle}`);
      }
      renderFriendsDrawer();
      onFriendsStateChange?.();
    } else {
      onToast?.(res?.error || "No se pudo enviar la solicitud.");
    }
    return res;
  }

  async function acceptFriendRequestFromUid(fromUid) {
    const req = friendsState.incoming.find((r) => r.fromUid === fromUid);
    if (!req) return { ok: false, error: "No se encontró la solicitud." };
    const res = await respondFriendRequest(req, true);
    if (res?.ok) {
      friendsState = {
        ...friendsState,
        incoming: friendsState.incoming.filter((r) => r.id !== req.id),
        friendships: friendsState.friendships.some((f) => f.friendUid === req.fromUid)
          ? friendsState.friendships
          : [
              ...friendsState.friendships,
              {
                pairId: buildPairId(myUid, req.fromUid),
                friendUid: req.fromUid,
                friendHandle: req.fromHandle || "Miembro VAXUR",
              },
            ],
      };
      renderFriendsDrawer();
      onFriendsStateChange?.();
      onToast?.(`Ahora eres amigo de ${req.fromHandle || "este miembro"}`);
    } else {
      onToast?.(res?.error || "No se pudo aceptar la solicitud.");
    }
    return res;
  }

  function openDirectChatWith(uid, handle = "Miembro VAXUR") {
    if (!uid || uid === myUid) return;
    friendsDrawerOpen = true;
    activeChatPeer = { uid, handle };
    renderFriendsDrawer();
    friendsDrawerEl?.querySelector?.("#vx-dm-input")?.focus?.();
  }

  function dispose() {
    stopTimerLoops();
    unsubDirectory?.();
    unsubFriends?.();
    unsubDirectMessages?.();
    unsubOfficeTasks?.();
  }

  return {
    setAuthenticatedUser,
    setOfficeContext,
    handleSeatChange,
    handleVoiceSnapshot,
    finalizeActiveSession,
    getCurrentWorkSummary,
    getDirectoryProfile,
    getDirectoryProfiles,
    getRelationshipWithUid,
    sendFriendRequestToTarget,
    acceptFriendRequestFromUid,
    openDirectChatWith,
    openFriendsDrawer: () => {
      friendsDrawerOpen = true;
      activeChatPeer = null;
      renderFriendsDrawer();
    },
    dispose,
  };
}
