// VAXUR LAND — Collaborative Workspace UI Controller:
//   1. Discord-Style Office Voice Dock (auto-joins when inside any of the 4 VAXUR offices)
//   2. Friends & Live Online Directory Slide-Over Drawer (friend requests + what everyone is working on)
//   3. Desk Task & Time Tracking Panel (GitHub API + Linear API + Cloud Firestore persistence)

import {
  OFFICE_LABELS,
  addTaskTrackedSeconds,
  buildPairId,
  cancelFriendRequest,
  getAuthIdToken,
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
  getLinearOverview,
  onRefreshLinear,
  onOpenLinearStation,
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
  let activeTask = null; // { id, externalKey, title, source, repo, githubUrl, linearId, linearUrl }
  let activeSessionId = null;
  let sessionStartedAtMs = 0;
  let lastFlushedSec = 0;
  let timerInterval = null;
  let flushInterval = null;

  // PC Workstation (GitHub Real API) State
  let deskTab = "code"; // "code" | "issues"
  let ghIssueBusyId = "";
  let ghCommentDraft = "";
  let ghCommentBusy = false;

  let githubConfigured = false;
  let githubRepos = [];
  let githubReposLoaded = false;
  let githubSelectedRepo = "";
  let githubBranch = "";
  let githubDir = "";
  let githubOverview = null; // { branches, commits, pulls, issues, files }
  let githubLoading = false;
  let githubError = "";

  let githubFilePath = "";
  let githubFileSha = "";
  let githubFileContent = "";
  let githubFileHtmlUrl = "";
  let githubFileLoading = false;
  let githubCommitMessage = "";
  let githubLinkIssue = true;
  let githubPublishing = false;
  let githubLastCommitUrl = "";

  async function authedApiFetch(url, options = {}) {
    const token = await getAuthIdToken();
    if (!token) {
      return { ok: false, status: 401, data: { ok: false, error: "Inicia sesión para conectar el PC." } };
    }
    const headers = {
      ...(options.headers || {}),
      Authorization: `Bearer ${token}`,
      "x-meadow-client": "1",
    };
    const res = await fetch(url, { ...options, headers, cache: "no-store" });
    const data = await res.json().catch(() => ({ ok: false, error: "Respuesta inválida del servidor." }));
    return { ok: res.ok, status: res.status, data };
  }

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

    const savedTask =
      (await upsertWorkTask({
        taskId: taskObj.id || "",
        officeId: currentSeat.officeId,
        deskId: currentSeat.deskId,
        source: taskObj.source || "github",
        externalKey: taskObj.externalKey || "",
        title: taskObj.title,
        repo: taskObj.repo || "",
        githubUrl: taskObj.githubUrl || "",
        linearId: "",
        linearUrl: "",
        status: "in_progress",
      })) || taskObj;

    activeTask = {
      ...savedTask,
      repo: taskObj.repo || savedTask.repo || "",
      githubIssueNumber: Number(taskObj.githubIssueNumber || 0) || 0,
      githubUrl: taskObj.githubUrl || savedTask.githubUrl || "",
    };
    const sess = await startWorkSession({
      officeId: currentSeat.officeId,
      deskId: currentSeat.deskId,
      taskId: savedTask.id,
      taskKey: savedTask.externalKey || "GH",
      taskTitle: savedTask.title,
      source: savedTask.source || "github",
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
        activeTaskSource: savedTask.source || "linear",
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

    onToast?.(`Registrando horas en ${savedTask.externalKey || savedTask.title}`);
    renderDeskPanel();
    renderVoiceDock();
  }

  async function loadGithubRepos() {
    githubLoading = true;
    githubError = "";
    renderDeskPanel();
    try {
      const res = await authedApiFetch("/api/integrations/github/repos");
      if (res.data) {
        githubConfigured = Boolean(res.data.configured);
        githubRepos = Array.isArray(res.data.repos) ? res.data.repos : [];
        githubReposLoaded = true;
        if (!githubSelectedRepo) {
          githubSelectedRepo = res.data.defaultRepo || githubRepos[0]?.fullName || "";
        }
        githubError = res.data.error || "";
      }
      if (githubSelectedRepo) {
        await loadGithubOverview(githubSelectedRepo, "", "");
        return;
      }
    } catch {
      githubError = "No se pudo consultar GitHub.";
    } finally {
      githubLoading = false;
      renderDeskPanel();
    }
  }

  async function loadGithubOverview(repo, branch = "", dir = "") {
    if (!repo) return;
    githubLoading = true;
    githubError = "";
    githubSelectedRepo = repo;
    githubDir = dir;
    renderDeskPanel();
    try {
      const params = new URLSearchParams({ repo });
      if (branch) params.set("branch", branch);
      if (dir) params.set("dir", dir);
      const res = await authedApiFetch(`/api/integrations/github/overview?${params.toString()}`);
      if (res.data?.ok) {
        githubConfigured = Boolean(res.data.configured);
        githubBranch = res.data.branch || branch;
        githubDir = res.data.dir || "";
        githubOverview = res.data;
        githubError = "";
      } else {
        githubOverview = null;
        githubError = res.data?.error || "No se pudo cargar el repositorio.";
      }
    } catch {
      githubError = "Error de conexión con GitHub.";
    } finally {
      githubLoading = false;
      renderDeskPanel();
    }
  }

  async function loadGithubFile(filePath) {
    if (!githubSelectedRepo || !filePath) return;
    githubFileLoading = true;
    githubError = "";
    githubLastCommitUrl = "";
    renderDeskPanel();
    try {
      const params = new URLSearchParams({
        repo: githubSelectedRepo,
        path: filePath,
      });
      if (githubBranch) params.set("branch", githubBranch);
      const res = await authedApiFetch(`/api/integrations/github/file?${params.toString()}`);
      if (res.ok && res.data?.ok) {
        githubFilePath = res.data.path;
        githubFileSha = res.data.sha || "";
        githubFileContent = res.data.content ?? "";
        githubFileHtmlUrl = res.data.htmlUrl || "";
        const prefix = activeTask?.externalKey ? `${activeTask.externalKey}: ` : "";
        githubCommitMessage = `${prefix}Update ${filePath}`;
      } else {
        githubError = res.data?.error || "No se pudo abrir el archivo.";
      }
    } catch {
      githubError = "No se pudo descargar el archivo desde GitHub.";
    } finally {
      githubFileLoading = false;
      renderDeskPanel();
    }
  }

  async function submitGithubCommit() {
    if (githubPublishing || !githubSelectedRepo || !githubBranch) return;
    const pathVal = githubFilePath.trim();
    const msgVal = githubCommitMessage.trim();
    if (!pathVal || !msgVal) {
      onToast?.("Indica ruta de archivo y mensaje de commit.");
      return;
    }
    githubPublishing = true;
    githubError = "";
    renderDeskPanel();
    try {
      const res = await authedApiFetch("/api/integrations/github/commit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          repo: githubSelectedRepo,
          branch: githubBranch,
          path: pathVal,
          content: githubFileContent,
          message: msgVal,
          sha: githubFileSha || "",
          githubIssueNumber:
            githubLinkIssue &&
            activeTask?.githubIssueNumber &&
            activeTask?.repo === githubSelectedRepo
              ? activeTask.githubIssueNumber
              : 0,
        }),
      });
      if (res.ok && res.data?.ok) {
        githubLastCommitUrl = res.data.commitUrl || "";
        const shaShort = (res.data.commitSha || "").slice(0, 7);
        onToast?.(
          res.data.githubCommented
            ? `Commit ${shaShort} publicado y comentado en issue #${activeTask?.githubIssueNumber}`
            : `Commit ${shaShort} publicado en GitHub`,
        );
        await loadGithubOverview(githubSelectedRepo, githubBranch, githubDir);
        await loadGithubFile(pathVal);
        void onRefreshLinear?.();
      } else {
        githubError = res.data?.error || "No se pudo publicar el commit en GitHub.";
      }
    } catch {
      githubError = "Error de red al publicar en GitHub.";
    } finally {
      githubPublishing = false;
      renderDeskPanel();
    }
  }

  async function toggleGithubIssueStateFromDesk(repo, issueNumber, nextState, busyId) {
    if (!repo || !issueNumber || ghIssueBusyId) return;
    ghIssueBusyId = busyId;
    renderDeskPanel();
    try {
      const res = await authedApiFetch("/api/integrations/github/issue-state", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ repo, issueNumber: Number(issueNumber), state: nextState }),
      });
      if (res.ok && res.data?.ok) {
        onToast?.(
          nextState === "closed"
            ? `Issue #${issueNumber} cerrado en GitHub`
            : `Issue #${issueNumber} reabierto en GitHub`,
        );
        await onRefreshLinear?.();
      } else {
        onToast?.(res.data?.error || "No se pudo actualizar el issue en GitHub.");
      }
    } finally {
      ghIssueBusyId = "";
      renderDeskPanel();
    }
  }

  async function postGithubCommentFromDesk(repo, issueNumber) {
    const clean = ghCommentDraft.trim();
    if (!repo || !issueNumber || !clean || ghCommentBusy) return;
    ghCommentBusy = true;
    renderDeskPanel();
    try {
      const res = await authedApiFetch("/api/integrations/github/comment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ repo, issueNumber: Number(issueNumber), body: clean }),
      });
      if (res.ok && res.data?.ok) {
        ghCommentDraft = "";
        onToast?.(`Comentario publicado en ${repo}#${issueNumber}`);
      } else {
        onToast?.(res.data?.error || "No se pudo comentar en GitHub.");
      }
    } finally {
      ghCommentBusy = false;
      renderDeskPanel();
    }
  }

  function getOfficeGitHubTasks() {
    const overview = getLinearOverview?.();
    if (!overview?.ok || !overview.configured) return { overview, tasks: [], allOpen: [], repos: [] };
    const openList = Array.isArray(overview.openIssues) ? overview.openIssues : [];
    const exact = currentSeat
      ? openList.filter((item) => item.officeId === currentSeat.officeId)
      : [];
    const repos = Array.isArray(overview.repos) ? overview.repos : [];
    return { overview, tasks: exact, allOpen: openList, repos };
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

    const { overview: ghStation, tasks: sectionGhIssues, allOpen: allOpenGhIssues } =
      getOfficeGitHubTasks();
    const visibleGhIssues =
      sectionGhIssues.length > 0 ? sectionGhIssues : allOpenGhIssues;

    const activeBannerHtml = activeTask
      ? `<div class="vx-desk-active-card">
           <div class="vx-desk-active-top">
             <span class="vx-source-tag is-github">GITHUB</span>
             <span class="vx-desk-live-badge">
               <span class="vx-voice-work-dot"></span>
               <span id="vx-desk-live-timer">${formatDuration(elapsedSec)}</span>
             </span>
           </div>
           <div class="vx-desk-active-title">${escapeHtml(activeTask.externalKey ? `${activeTask.externalKey} · ` : "")}${escapeHtml(activeTask.title)}</div>
           <div class="vx-desk-active-meta">
             <span>Horas acumulándose en tu Perfil</span>
             ${activeTask.githubUrl ? `<a href="${escapeHtml(activeTask.githubUrl)}" target="_blank" rel="noopener noreferrer">GitHub ↗</a>` : ""}
           </div>
         </div>`
      : `<div class="vx-desk-empty-active">Selecciona un issue o repositorio real de GitHub para contabilizar horas de oficina en tu perfil.</div>`;

    let tabContentHtml = "";
    if (deskTab === "issues") {
      if (!ghStation || !ghStation.configured) {
        tabContentHtml = `
          <div class="vx-ext-note">
            <strong>GitHub pendiente de token en el servidor.</strong>
            Añade <code>GITHUB_TOKEN</code> en Settings → Secrets para ver tus issues y repositorios reales de GitHub.
          </div>
        `;
      } else if (!ghStation.ok) {
        tabContentHtml = `
          <div class="vx-ext-note">${escapeHtml(ghStation.error || "Error consultando GitHub.")}</div>
          <button type="button" class="vx-mini-btn is-primary" data-desk-refresh-gh="1">Reintentar GitHub</button>
        `;
      } else {
        const listHtml =
          visibleGhIssues.length > 0
            ? visibleGhIssues
                .map((item) => {
                  const isSelected =
                    activeTask?.id === item.id ||
                    (activeTask?.repo === item.repo && activeTask?.githubIssueNumber === item.number);
                  const isBusy = ghIssueBusyId === item.id;
                  return `<div class="vx-task-row ${isSelected ? "is-selected" : ""}">
                    <div class="vx-task-info">
                      <div class="vx-task-top">
                        <span class="vx-source-tag is-github">GITHUB</span>
                        <span class="vx-task-key">${escapeHtml(item.repo.split("/")[1] || item.repo)} ${escapeHtml(item.identifier)}</span>
                        <span class="vx-task-desk-pin">${escapeHtml(item.officeLabel || "")}</span>
                      </div>
                      <div class="vx-task-title">${escapeHtml(item.title)}</div>
                      <div class="vx-task-meta">
                        <button type="button" class="vx-mini-btn is-ghost" data-desk-gh-close="${escapeHtml(item.id)}" data-gh-repo="${escapeHtml(item.repo)}" data-gh-num="${item.number}" ${isBusy ? "disabled" : ""}>${isBusy ? "…" : "Cerrar issue"}</button>
                        ${item.htmlUrl ? ` · <a href="${escapeHtml(item.htmlUrl)}" target="_blank" rel="noopener noreferrer">Abrir ↗</a>` : ""}
                      </div>
                    </div>
                    <button type="button" class="vx-mini-btn ${isSelected ? "is-ghost" : "is-primary"}" data-pick-gh-issue-id="${escapeHtml(item.id)}" ${isSelected ? "disabled" : ""}>
                      ${isSelected ? "Activa" : "Trabajar"}
                    </button>
                  </div>`;
                })
                .join("")
            : `<div class="vx-friends-empty">No hay issues abiertos ahora mismo en GitHub. Usa la pestaña <strong>GitHub PC</strong> para editar código y hacer commits.</div>`;

        const commentHtml =
          activeTask?.repo && activeTask?.githubIssueNumber
            ? `<form class="vx-pc-comment-form" id="vx-desk-gh-comment-form">
                 <div class="vx-friends-section-title">Comentar avance en ${escapeHtml(activeTask.repo)}#${activeTask.githubIssueNumber}</div>
                 <div class="vx-ext-bar">
                   <input type="text" id="vx-desk-gh-comment" class="vx-sf-input" maxlength="600" placeholder="Escribe un comentario real para este issue..." value="${escapeHtml(ghCommentDraft)}" />
                   <button type="submit" class="vx-mini-btn is-primary" ${ghCommentBusy ? "disabled" : ""}>${ghCommentBusy ? "…" : "Enviar"}</button>
                 </div>
               </form>`
            : "";

        tabContentHtml = `
          <div class="vx-pc-subbar">
            <span>${sectionGhIssues.length > 0 ? `Issues de ${escapeHtml(officeName)}` : "Issues abiertos en GitHub"}</span>
            <div>
              <button type="button" class="vx-mini-btn" data-desk-refresh-gh="1">Sincronizar</button>
              <button type="button" class="vx-mini-btn" data-desk-open-station="1">Estación ↗</button>
            </div>
          </div>
          <div class="vx-task-list">${listHtml}</div>
          ${commentHtml}
        `;
      }
    } else {
      // GitHub PC Tab — strictly real repos, branches, files, commits, PRs & real commit publisher
      const repoOptions = githubRepos.length
        ? `<select id="vx-gh-repo-select" class="vx-sf-input" aria-label="Repositorio GitHub">
            ${githubRepos
              .map(
                (r) =>
                  `<option value="${escapeHtml(r.fullName)}" ${r.fullName === githubSelectedRepo ? "selected" : ""}>${escapeHtml(r.fullName)}${r.private ? " (privado)" : ""}</option>`,
              )
              .join("")}
          </select>`
        : `<input type="text" id="vx-gh-repo-manual" class="vx-sf-input" placeholder="owner/repo" value="${escapeHtml(githubSelectedRepo)}" />`;

      const branchOptions =
        githubOverview?.branches?.length > 0
          ? `<select id="vx-gh-branch-select" class="vx-sf-input is-branch" aria-label="Rama">
              ${githubOverview.branches
                .map(
                  (b) =>
                    `<option value="${escapeHtml(b)}" ${b === githubBranch ? "selected" : ""}>${escapeHtml(b)}</option>`,
                )
                .join("")}
            </select>`
          : "";

      const filesHtml =
        githubOverview?.files?.length > 0
          ? `<div class="vx-pc-files">
              ${
                githubDir
                  ? `<button type="button" class="vx-pc-file-item is-dir" data-gh-dir="${escapeHtml(githubDir.split("/").slice(0, -1).join("/"))}">← .. (${escapeHtml(githubDir)})</button>`
                  : ""
              }
              ${githubOverview.files
                .slice(0, 28)
                .map((f) =>
                  f.type === "dir"
                    ? `<button type="button" class="vx-pc-file-item is-dir" data-gh-dir="${escapeHtml(f.path)}">📁 ${escapeHtml(f.name)}/</button>`
                    : `<button type="button" class="vx-pc-file-item ${githubFilePath === f.path ? "is-active" : ""}" data-gh-file="${escapeHtml(f.path)}">📄 ${escapeHtml(f.name)}</button>`,
                )
                .join("")}
            </div>`
          : "";

      const canLinkActiveIssue =
        Boolean(activeTask?.githubIssueNumber) && activeTask?.repo === githubSelectedRepo;

      const editorHtml =
        githubConfigured && githubSelectedRepo && githubBranch
          ? `<form class="vx-pc-editor" id="vx-gh-commit-form">
              <div class="vx-pc-editor-head">
                <strong>Publicar cambio directo en GitHub</strong>
                ${githubFileHtmlUrl ? `<a href="${escapeHtml(githubFileHtmlUrl)}" target="_blank" rel="noopener noreferrer">Ver en GitHub ↗</a>` : ""}
              </div>
              <input
                type="text"
                id="vx-gh-file-path"
                class="vx-sf-input"
                placeholder="Ruta del archivo (selecciona uno arriba o escribe uno nuevo)"
                value="${escapeHtml(githubFilePath)}"
                required
              />
              <textarea
                id="vx-gh-file-content"
                class="vx-pc-codearea"
                rows="7"
                placeholder="${githubFileLoading ? "Cargando archivo desde GitHub…" : "Contenido del archivo para publicar en el repositorio..."}"
                ${githubFileLoading ? "disabled" : ""}
              >${escapeHtml(githubFileContent)}</textarea>
              <input
                type="text"
                id="vx-gh-commit-msg"
                class="vx-sf-input"
                maxlength="200"
                placeholder="Mensaje del commit..."
                value="${escapeHtml(githubCommitMessage)}"
                required
              />
              ${
                canLinkActiveIssue
                  ? `<label class="vx-pc-check">
                      <input type="checkbox" id="vx-gh-link-issue" ${githubLinkIssue ? "checked" : ""} />
                      <span>Comentar enlace del commit en issue #${activeTask.githubIssueNumber}</span>
                    </label>`
                  : ""
              }
              <button type="submit" class="vx-mini-btn is-primary is-full" ${githubPublishing || githubFileLoading ? "disabled" : ""}>
                ${githubPublishing ? "Publicando commit…" : `Commit en ${escapeHtml(githubBranch)}`}
              </button>
              ${
                githubLastCommitUrl
                  ? `<div class="vx-pc-commit-ok">Publicado correctamente · <a href="${escapeHtml(githubLastCommitUrl)}" target="_blank" rel="noopener noreferrer">Ver commit en GitHub ↗</a></div>`
                  : ""
              }
            </form>`
          : "";

      const commitsHtml =
        githubOverview?.commits?.length > 0
          ? `<div class="vx-pc-section">
              <div class="vx-friends-section-title">Últimos commits (${escapeHtml(githubBranch)})</div>
              <div class="vx-pc-mini-list">
                ${githubOverview.commits
                  .slice(0, 6)
                  .map(
                    (c) => `<a class="vx-pc-mini-row" href="${escapeHtml(c.htmlUrl)}" target="_blank" rel="noopener noreferrer">
                      <code>${escapeHtml(c.shortSha)}</code>
                      <span>${escapeHtml(c.message)}</span>
                      <em>${escapeHtml(c.author)}</em>
                    </a>`,
                  )
                  .join("")}
              </div>
            </div>`
          : "";

      const pullsHtml =
        githubOverview?.pulls?.length > 0
          ? `<div class="vx-pc-section">
              <div class="vx-friends-section-title">Pull Requests abiertos (${githubOverview.pulls.length})</div>
              <div class="vx-pc-mini-list">
                ${githubOverview.pulls
                  .slice(0, 5)
                  .map(
                    (p) => `<a class="vx-pc-mini-row" href="${escapeHtml(p.htmlUrl)}" target="_blank" rel="noopener noreferrer">
                      <code>#${p.number}</code>
                      <span>${escapeHtml(p.title)}</span>
                      <em>${escapeHtml(p.headRef)}</em>
                    </a>`,
                  )
                  .join("")}
              </div>
            </div>`
          : "";

      tabContentHtml = `
        <div class="vx-pc-subbar">
          <span>Repositorios reales de GitHub</span>
          <button type="button" class="vx-mini-btn" data-desk-open-station="1">Estación ↗</button>
        </div>
        <div class="vx-ext-bar">
          ${repoOptions}
          ${branchOptions}
          <button type="button" class="vx-mini-btn is-primary" data-gh-sync="1" ${githubLoading ? "disabled" : ""}>${githubLoading ? "…" : "Sync"}</button>
        </div>
        ${githubError ? `<div class="vx-ext-note">${escapeHtml(githubError)}</div>` : ""}
        ${
          !githubConfigured && !githubLoading && !githubError
            ? `<div class="vx-ext-note">Configura <code>GITHUB_TOKEN</code> en Settings → Secrets para listar tus repositorios y publicar commits desde este PC.</div>`
            : ""
        }
        ${filesHtml}
        ${editorHtml}
        ${commitsHtml}
        ${pullsHtml}
      `;
    }

    deskPanelEl.innerHTML = `
      <div class="vx-desk-head">
        <div>
          <span class="vx-desk-kicker">PC DE TRABAJO · ${escapeHtml(officeName)}</span>
          <h3 class="vx-desk-title">${escapeHtml(currentSeat.deskLabel || "Puesto de trabajo")}</h3>
        </div>
        <button type="button" class="vx-mini-btn" data-desk-stand>Levantarse (E)</button>
      </div>
      ${activeBannerHtml}
      <div class="vx-drawer-tabs">
        <button type="button" class="vx-drawer-tab ${deskTab === "code" ? "is-active" : ""}" data-desk-tab="code">GitHub PC</button>
        <button type="button" class="vx-drawer-tab ${deskTab === "issues" ? "is-active" : ""}" data-desk-tab="issues">Tareas (${visibleGhIssues.length})</button>
      </div>
      <div class="vx-desk-body">${tabContentHtml}</div>
    `;
  }

  deskPanelEl?.addEventListener("input", (ev) => {
    const id = ev.target?.id;
    if (id === "vx-desk-gh-comment") {
      ghCommentDraft = ev.target.value || "";
    } else if (id === "vx-gh-repo-manual") {
      githubSelectedRepo = ev.target.value || "";
    } else if (id === "vx-gh-file-path") {
      const nextPath = ev.target.value || "";
      if (nextPath !== githubFilePath) {
        githubFilePath = nextPath;
        githubFileSha = "";
      }
    } else if (id === "vx-gh-file-content") {
      githubFileContent = ev.target.value ?? "";
    } else if (id === "vx-gh-commit-msg") {
      githubCommitMessage = ev.target.value || "";
    }
  });

  deskPanelEl?.addEventListener("change", (ev) => {
    const t = ev.target;
    if (t.id === "vx-gh-repo-select") {
      githubFilePath = "";
      githubFileSha = "";
      githubFileContent = "";
      githubFileHtmlUrl = "";
      githubLastCommitUrl = "";
      void loadGithubOverview(t.value, "", "");
      return;
    }
    if (t.id === "vx-gh-branch-select") {
      githubFilePath = "";
      githubFileSha = "";
      githubFileContent = "";
      void loadGithubOverview(githubSelectedRepo, t.value, "");
      return;
    }
    if (t.id === "vx-gh-link-issue") {
      githubLinkIssue = Boolean(t.checked);
    }
  });

  deskPanelEl?.addEventListener("submit", async (ev) => {
    if (ev.target.closest("#vx-desk-gh-comment-form")) {
      ev.preventDefault();
      if (activeTask?.repo && activeTask?.githubIssueNumber) {
        await postGithubCommentFromDesk(activeTask.repo, activeTask.githubIssueNumber);
      }
      return;
    }
    if (ev.target.closest("#vx-gh-commit-form")) {
      ev.preventDefault();
      await submitGithubCommit();
    }
  });

  deskPanelEl?.addEventListener("click", async (ev) => {
    if (ev.target.closest("[data-desk-stand]")) {
      onStandUp?.();
      return;
    }
    const tabBtn = ev.target.closest("[data-desk-tab]");
    if (tabBtn) {
      deskTab = tabBtn.dataset.deskTab === "issues" ? "issues" : "code";
      renderDeskPanel();
      if (deskTab === "code" && !githubReposLoaded) {
        void loadGithubRepos();
      }
      return;
    }
    if (ev.target.closest("[data-desk-refresh-gh]")) {
      await onRefreshLinear?.();
      renderDeskPanel();
      return;
    }
    if (ev.target.closest("[data-desk-open-station]")) {
      onOpenLinearStation?.();
      return;
    }
    const closeBtn = ev.target.closest("[data-desk-gh-close]");
    if (closeBtn) {
      await toggleGithubIssueStateFromDesk(
        closeBtn.dataset.ghRepo,
        Number(closeBtn.dataset.ghNum || 0),
        "closed",
        closeBtn.dataset.deskGhClose || "",
      );
      return;
    }
    const pickGh = ev.target.closest("[data-pick-gh-issue-id]");
    if (pickGh) {
      const id = pickGh.dataset.pickGhIssueId;
      const { allOpen } = getOfficeGitHubTasks();
      const item = allOpen.find((i) => i.id === id);
      if (item) {
        if (item.repo && item.repo !== githubSelectedRepo) {
          void loadGithubOverview(item.repo, "", "");
        }
        await activateTaskOnCurrentDesk({
          id: item.id,
          source: "github",
          externalKey: `GH #${item.number}`,
          title: item.title,
          repo: item.repo,
          githubIssueNumber: item.number,
          githubUrl: item.htmlUrl,
        });
      }
      return;
    }
    if (ev.target.closest("[data-gh-sync]")) {
      if (!githubReposLoaded) {
        void loadGithubRepos();
      } else if (githubSelectedRepo) {
        void loadGithubOverview(githubSelectedRepo, githubBranch, githubDir);
      }
      return;
    }
    const dirBtn = ev.target.closest("[data-gh-dir]");
    if (dirBtn) {
      void loadGithubOverview(githubSelectedRepo, githubBranch, dirBtn.dataset.ghDir || "");
      return;
    }
    const fileBtn = ev.target.closest("[data-gh-file]");
    if (fileBtn) {
      void loadGithubFile(fileBtn.dataset.ghFile || "");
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
      githubConfigured = false;
      githubRepos = [];
      githubReposLoaded = false;
      githubSelectedRepo = "";
      githubBranch = "";
      githubDir = "";
      githubOverview = null;
      githubFilePath = "";
      githubFileSha = "";
      githubFileContent = "";
      githubFileHtmlUrl = "";
      githubLastCommitUrl = "";
      githubError = "";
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

    // Auto-load real GitHub repos & start seated hours timer on real GitHub issue or repo
    const { tasks: sectionGh, allOpen, repos: stationRepos } = getOfficeGitHubTasks();
    const autoIssue = sectionGh[0] || allOpen[0] || null;
    const autoRepo =
      stationRepos.find((r) => r.officeId === currentSeat.officeId) || stationRepos[0] || null;
    if (!githubReposLoaded) {
      void loadGithubRepos();
    } else if (autoIssue?.repo && !githubSelectedRepo) {
      void loadGithubOverview(autoIssue.repo, "", "");
    }
    renderDeskPanel();
    if (autoIssue && !activeTask) {
      await activateTaskOnCurrentDesk({
        id: autoIssue.id,
        source: "github",
        externalKey: `GH #${autoIssue.number}`,
        title: autoIssue.title,
        repo: autoIssue.repo,
        githubIssueNumber: autoIssue.number,
        githubUrl: autoIssue.htmlUrl,
      });
    } else if (autoRepo && !activeTask) {
      await activateTaskOnCurrentDesk({
        id: `gh-repo-${autoRepo.fullName.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 48)}`,
        source: "github",
        externalKey: "GITHUB",
        title: autoRepo.fullName,
        repo: autoRepo.fullName,
        githubUrl: autoRepo.htmlUrl,
      });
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

  deskPanelEl?.addEventListener("keydown", (ev) => {
    if (!currentSeat) return;
    if (ev.key === "Escape") return;
    ev.stopPropagation();
  });
  deskPanelEl?.addEventListener("keyup", (ev) => {
    if (!currentSeat) return;
    ev.stopPropagation();
  });

  return {
    setAuthenticatedUser,
    setOfficeContext,
    handleSeatChange,
    handleVoiceSnapshot,
    finalizeActiveSession,
    refreshDeskPanel: () => {
      if (currentSeat) renderDeskPanel();
    },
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
