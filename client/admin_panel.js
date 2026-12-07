// VAXUR HUB — Full-Page Corporate Admin Panel Web View (/admin, /admin/users, /admin/campus, /admin/server)
// Non-game platform environment for administrators to:
//   - Users: Inspect all registered users, live online/offline status, last location, and manage roles (ADMIN / USER)
//   - Campus: Inspect each section interior layout, configure exact desk count ("pupitres"),
//     and assign work areas per desk (unassigned desks display as "En obras").
//   - Servidor: Live online users registry, real connection history log, capacity limit, maintenance mode,
//     Firestore quota protection (adaptive sync, tab-hide pause, room scoping), and 7-day general chat purge.

import {
  CAMPUS_SECTIONS,
  CAMPUS_SECTION_BY_ID,
  MAX_DESKS_PER_SECTION,
  MIN_DESKS_PER_SECTION,
  getAllCampusConfigs,
  saveCampusSectionConfig,
  subscribeCampusConfig,
} from "./campus_config.js";
import {
  OFFICE_LABELS,
  inspectGeneralChatStats,
  pruneOldConnectionLogs,
  purgeExpiredGeneralChatMessages,
} from "./firebase_profile.js";
import {
  estimateFirestoreLoad,
  getServerConfig,
  getServerConfigSyncMeta,
  saveServerConfig,
  subscribeServerConfig,
} from "./server_control.js";

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatRelativeTime(ms) {
  const ts = Number(ms) || 0;
  if (!ts) return "Sin registro";
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return `Hace ${diffSec} s`;
  if (diffSec < 3600) return `Hace ${Math.floor(diffSec / 60)} min`;
  if (diffSec < 86400) return `Hace ${Math.floor(diffSec / 3600)} h`;
  return `Hace ${Math.floor(diffSec / 86400)} d`;
}

function formatExactClock(ms) {
  const ts = Number(ms) || 0;
  if (!ts) return "--:--";
  try {
    return new Date(ts).toLocaleString("es-ES", {
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  } catch {
    return formatRelativeTime(ts);
  }
}

function formatDivisionLabel(div) {
  const s = String(div || "").trim();
  if (!s || s === "Explorer") return "HQ";
  return s.toUpperCase();
}

function formatRoomLabel(roomId) {
  if (!roomId) return "Campus exterior";
  return OFFICE_LABELS[roomId] || roomId;
}

function formatAnimLabel(anim, voiceSpeaking) {
  if (voiceSpeaking) return "En voz (hablando)";
  switch (anim) {
    case "grabbed":
      return "En el aire (sacudido)";
    case "sit":
      return "En tarea";
    case "ride":
      return "En vehículo";
    case "run":
      return "Corriendo";
    case "walk":
      return "Caminando";
    case "jump":
      return "Saltando";
    case "wave":
      return "Saludando";
    case "crouch":
      return "Agachado";
    default:
      return "Activo";
  }
}

function formatConnEventLabel(event) {
  switch (event) {
    case "join":
      return { text: "Entrada", cls: "is-ok" };
    case "leave":
      return { text: "Salida", cls: "is-muted" };
    case "room_change":
      return { text: "Cambio de sala", cls: "is-info" };
    case "blocked_capacity":
      return { text: "Bloqueado (aforo)", cls: "is-warn" };
    case "blocked_maintenance":
      return { text: "Bloqueado (mant.)", cls: "is-danger" };
    default:
      return { text: event || "Evento", cls: "is-muted" };
  }
}

function getRoleFromMap(rolesMap, uid) {
  if (!rolesMap || !uid) return "user";
  const raw = typeof rolesMap.get === "function" ? rolesMap.get(uid) : rolesMap[uid];
  if (raw === "admin" || raw === "worker") return raw;
  return "user";
}

function formatRoleBadge(role) {
  if (role === "admin") return { text: "ADMIN", cls: "is-admin" };
  if (role === "worker") return { text: "WORKER", cls: "is-worker" };
  return { text: "VISITANTE", cls: "" };
}

export function createAdminPanelController({
  rootEl,
  isAdminFn,
  getMyUid,
  getMyName,
  getUsersDirectory,
  getLivePresenceEntries,
  getConnectionLogs,
  getTransportTelemetry,
  getUserRolesMap,
  getUserModerationMap,
  onSetUserRole,
  onKickUser,
  onUnkickUser,
  onCampusConfigChanged,
  onServerConfigChanged,
  onOpenSectionIn3D,
  onNavigateRoute,
  onOpenChange,
  onExitAdmin,
  showToast,
} = {}) {
  if (!rootEl) {
    return {
      isOpen: () => false,
      open: () => {},
      close: () => {},
      refresh: () => {},
      dispose: () => {},
    };
  }

  let openState = false;
  let activeTab = "users"; // "users" | "campus" | "server"
  let userSearch = "";
  let selectedSectionId = CAMPUS_SECTIONS[0].id;
  let selectedDeskIdx = 0;
  let savingSection = false;
  let savingServer = false;
  let purgingChat = false;
  let pruningLogs = false;
  let roleBusyUid = "";
  let kickBusyUid = "";
  let serverRefreshTimer = null;

  let allConfigs = getAllCampusConfigs();
  // Editable draft for the currently selected section
  let draftDeskCount = allConfigs[selectedSectionId]?.deskCount || 6;
  let draftDesks = (allConfigs[selectedSectionId]?.desks || []).map((d) => ({ ...d }));
  let draftDirty = false;

  // Server control editable draft
  let serverDraft = getServerConfig();
  let serverDraftDirty = false;
  let generalChatStats = {
    loaded: false,
    activeCount: 0,
    expiredFound: 0,
    oldestActiveMs: 0,
    lastPurgeCount: null,
  };

  function loadDraftFromStore(sectionId) {
    const cfg = allConfigs[sectionId];
    if (!cfg) return;
    draftDeskCount = cfg.deskCount;
    draftDesks = cfg.desks.map((d) => ({ ...d }));
    selectedDeskIdx = Math.min(selectedDeskIdx, Math.max(0, draftDeskCount - 1));
    draftDirty = false;
  }

  function loadServerDraftFromStore() {
    serverDraft = getServerConfig();
    serverDraftDirty = false;
  }

  async function refreshGeneralChatStats() {
    const stats = await inspectGeneralChatStats(serverDraft.generalChatRetentionDays);
    if (stats?.ok) {
      generalChatStats = {
        ...generalChatStats,
        loaded: true,
        activeCount: stats.activeCount,
        expiredFound: stats.expiredFound,
        oldestActiveMs: stats.oldestActiveMs,
      };
      if (openState && activeTab === "server") render();
    }
  }

  const unsubConfig = subscribeCampusConfig((nextAll, changedOfficeId) => {
    allConfigs = nextAll;
    if (!draftDirty || (changedOfficeId && changedOfficeId !== selectedSectionId)) {
      loadDraftFromStore(selectedSectionId);
    }
    if (openState && activeTab === "campus") {
      render();
    }
  });

  const unsubServer = subscribeServerConfig((nextServer) => {
    if (!serverDraftDirty) {
      serverDraft = nextServer;
    }
    if (openState && activeTab === "server") {
      render();
    }
  });

  function syncBodyAttr() {
    if (openState) {
      document.body.dataset.adminOpen = "1";
    } else {
      delete document.body.dataset.adminOpen;
    }
  }

  function startServerLiveTicker() {
    stopServerLiveTicker();
    serverRefreshTimer = setInterval(() => {
      if (openState && activeTab === "server" && !rootEl.contains(document.activeElement?.closest?.("input, textarea"))) {
        render();
      }
    }, 5_000);
  }

  function stopServerLiveTicker() {
    if (serverRefreshTimer !== null) {
      clearInterval(serverRefreshTimer);
      serverRefreshTimer = null;
    }
  }

  function open({ tab = "users", sectionSlug = null, pushUrl = true } = {}) {
    activeTab = tab === "campus" ? "campus" : tab === "server" ? "server" : "users";
    if (sectionSlug) {
      const found = CAMPUS_SECTIONS.find((s) => s.slug === sectionSlug || s.id === sectionSlug);
      if (found) {
        selectedSectionId = found.id;
        loadDraftFromStore(selectedSectionId);
      }
    } else if (!draftDirty) {
      loadDraftFromStore(selectedSectionId);
    }
    if (!serverDraftDirty) {
      loadServerDraftFromStore();
    }
    openState = true;
    rootEl.hidden = false;
    syncBodyAttr();
    onOpenChange?.(true);
    if (activeTab === "server") {
      void refreshGeneralChatStats();
      startServerLiveTicker();
    } else {
      stopServerLiveTicker();
    }
    if (pushUrl) {
      const sec = CAMPUS_SECTION_BY_ID[selectedSectionId];
      const path =
        activeTab === "campus"
          ? `/admin/campus/${sec?.slug || "studio"}`
          : activeTab === "server"
            ? "/admin/server"
            : "/admin/users";
      onNavigateRoute?.(path);
    }
    render();
  }

  function close({ pushUrl = true } = {}) {
    if (!openState) return;
    openState = false;
    stopServerLiveTicker();
    rootEl.hidden = true;
    rootEl.innerHTML = "";
    syncBodyAttr();
    onOpenChange?.(false);
    onExitAdmin?.({ pushUrl });
  }

  function buildMergedUsersDirectory() {
    const users = getUsersDirectory?.() || [];
    const liveEntries = getLivePresenceEntries?.() || [];
    const liveByUid = new Map(liveEntries.map((entry) => [entry.uid, entry]));
    const rolesMap = getUserRolesMap?.() || new Map();
    const moderationMap = getUserModerationMap?.() || new Map();
    const now = Date.now();

    const getKickMeta = (uid) => {
      const m = typeof moderationMap.get === "function" ? moderationMap.get(uid) : moderationMap?.[uid];
      const kickUntilMs = Number(m?.kickUntilMs) || 0;
      const isKicked = kickUntilMs > now;
      const kickMinsLeft = isKicked ? Math.max(1, Math.ceil((kickUntilMs - now) / 60_000)) : 0;
      return {
        isKicked,
        kickUntilMs,
        kickMinsLeft,
        kickReason: m?.kickReason || "",
      };
    };

    const byUid = new Map();
    for (const u of users) {
      const live = liveByUid.get(u.uid);
      const isOnlineNow = Boolean(live?.isOnline) || Boolean(u.online);
      const lastSeenMs = Math.max(Number(u.lastSeenMs) || 0, Number(live?.updatedAtMs) || 0);
      const mappedRole = getRoleFromMap(rolesMap, u.uid);
      const role = u.isSuperAdmin
        ? "admin"
        : mappedRole === "admin" || u.role === "admin"
          ? "admin"
          : mappedRole === "worker" || u.role === "worker"
            ? "worker"
            : "user";
      const kickMeta = role === "admin" ? { isKicked: false, kickUntilMs: 0, kickMinsLeft: 0, kickReason: "" } : getKickMeta(u.uid);
      byUid.set(u.uid, {
        ...u,
        online: isOnlineNow && !kickMeta.isKicked,
        lastSeenMs,
        currentRoomId: live?.isOnline ? live.room : u.currentRoomId,
        lastRoomId: live?.room || u.lastRoomId || u.currentRoomId || "",
        liveAnim: live?.anim || "idle",
        voiceSpeaking: Boolean(live?.voiceSpeaking),
        role,
        ...kickMeta,
      });
    }

    // Include any livePresence user not yet in publicProfiles directory
    for (const live of liveEntries) {
      if (byUid.has(live.uid)) continue;
      const role = getRoleFromMap(rolesMap, live.uid);
      const kickMeta = role === "admin" ? { isKicked: false, kickUntilMs: 0, kickMinsLeft: 0, kickReason: "" } : getKickMeta(live.uid);
      byUid.set(live.uid, {
        uid: live.uid,
        handle: live.name || "Miembro HUB",
        division: live.division || "Explorer",
        topColor: "#10b981",
        online: Boolean(live.isOnline) && !kickMeta.isKicked,
        lastSeenMs: Number(live.updatedAtMs) || 0,
        currentRoomId: live.isOnline ? live.room : "",
        lastRoomId: live.room || "",
        liveAnim: live.anim || "idle",
        voiceSpeaking: Boolean(live.voiceSpeaking),
        role,
        ...kickMeta,
      });
    }

    const list = Array.from(byUid.values());
    list.sort((a, b) => {
      if (a.online !== b.online) return a.online ? -1 : 1;
      return (b.lastSeenMs || 0) - (a.lastSeenMs || 0);
    });
    return list;
  }

  function renderUsersTab() {
    const myUid = getMyUid?.() || "";
    const q = userSearch.trim().toLowerCase();
    const enriched = buildMergedUsersDirectory();

    const onlineCount = enriched.filter((u) => u.online).length;
    const workerCount = enriched.filter((u) => u.role === "worker").length;
    const adminCount = enriched.filter((u) => u.role === "admin").length;

    const filtered = enriched.filter((u) => {
      if (!q) return true;
      return (
        (u.handle || "").toLowerCase().includes(q) ||
        (u.division || "").toLowerCase().includes(q) ||
        (u.role || "").toLowerCase().includes(q) ||
        (u.role === "user" && "visitante".includes(q)) ||
        (u.lastTaskTitle || u.activeTaskTitle || "").toLowerCase().includes(q)
      );
    });

    const rowsHtml =
      filtered.length > 0
        ? filtered
            .map((u) => {
              const roomId = u.currentRoomId || u.lastRoomId || "";
              const locLabel = roomId
                ? OFFICE_LABELS[roomId] || roomId
                : "Campus exterior";
              const taskLabel = u.activeTaskTitle || u.lastTaskTitle || "";
              const isSelf = u.uid === myUid;
              const isRoleBusy = roleBusyUid === u.uid;
              const isKickBusy = kickBusyUid === u.uid;
              const canKick = !isSelf && u.role !== "admin";
              const roleBadge = formatRoleBadge(u.role);

              const kickBtnHtml = canKick
                ? u.isKicked
                  ? `<button
                      type="button"
                      class="vx-adm-btn is-primary"
                      data-adm-action="unkick-user"
                      data-uid="${escapeHtml(u.uid)}"
                      data-handle="${escapeHtml(u.handle || "Usuario")}"
                      ${isKickBusy ? "disabled" : ""}
                    >${isKickBusy ? "…" : "Readmitir"}</button>`
                  : `<button
                      type="button"
                      class="vx-adm-btn is-danger"
                      data-adm-action="kick-user"
                      data-uid="${escapeHtml(u.uid)}"
                      data-handle="${escapeHtml(u.handle || "Usuario")}"
                      ${isKickBusy ? "disabled" : ""}
                    >${isKickBusy ? "Expulsando…" : "Expulsar"}</button>`
                : "";

              return `
                <div class="vx-adm-user-card">
                  <div class="vx-adm-user-main">
                    <span class="vx-adm-avatar" style="--avatar-col:${escapeHtml(u.topColor || "#10b981")}">
                      ${escapeHtml((u.handle || "V").slice(0, 1).toUpperCase())}
                      <span class="vx-adm-dot ${u.online ? "is-online" : "is-offline"}" title="${u.online ? "En línea" : "Desconectado"}"></span>
                    </span>
                    <div class="vx-adm-user-info">
                      <div class="vx-adm-user-name-row">
                        <strong>${escapeHtml(u.handle || "Miembro VAXUR")}</strong>
                        <span class="vx-adm-badge ${roleBadge.cls}">${roleBadge.text}</span>
                        <span class="vx-adm-badge is-div">${escapeHtml(formatDivisionLabel(u.division))}</span>
                        ${u.isKicked ? `<span class="vx-adm-badge is-kicked">EXPULSADO · ${u.kickMinsLeft}m</span>` : ""}
                        ${isSelf ? `<span class="vx-adm-badge is-self">Tú</span>` : ""}
                      </div>
                      <div class="vx-adm-user-meta">
                        <span>${u.isKicked ? `Expulsado (${u.kickReason || "Sin motivo"})` : u.online ? "En línea" : "Offline (fantasma en mapa)"}</span>
                        <span>·</span>
                        <span>${escapeHtml(locLabel)}</span>
                        <span>·</span>
                        <span>${escapeHtml(formatRelativeTime(u.lastSeenMs))}</span>
                      </div>
                      ${
                        taskLabel
                          ? `<div class="vx-adm-user-task">Trabajando en: <strong>${escapeHtml(taskLabel)}</strong></div>`
                          : ""
                      }
                    </div>
                  </div>
                  <div class="vx-adm-user-actions">
                    ${
                      isSelf
                        ? `<span class="vx-adm-locked-note">Cuenta actual</span>`
                        : `${kickBtnHtml}<div class="vx-adm-role-seg" role="group" aria-label="Rol de ${escapeHtml(u.handle || "usuario")}">
                            <button
                              type="button"
                              class="vx-adm-role-opt ${u.role === "user" ? "is-active" : ""}"
                              data-adm-action="set-role"
                              data-uid="${escapeHtml(u.uid)}"
                              data-next-role="user"
                              ${isRoleBusy ? "disabled" : ""}
                            >Visitante</button>
                            <button
                              type="button"
                              class="vx-adm-role-opt is-worker ${u.role === "worker" ? "is-active" : ""}"
                              data-adm-action="set-role"
                              data-uid="${escapeHtml(u.uid)}"
                              data-next-role="worker"
                              ${isRoleBusy ? "disabled" : ""}
                            >Worker</button>
                            <button
                              type="button"
                              class="vx-adm-role-opt is-admin ${u.role === "admin" ? "is-active" : ""}"
                              data-adm-action="set-role"
                              data-uid="${escapeHtml(u.uid)}"
                              data-next-role="admin"
                              ${isRoleBusy ? "disabled" : ""}
                            >Admin</button>
                          </div>`
                    }
                  </div>
                </div>
              `;
            })
            .join("")
        : `<div class="vx-adm-empty">No se encontraron usuarios con ese criterio.</div>`;

    return `
      <div class="vx-adm-section">
        <div class="vx-adm-head-row">
          <div>
            <h1 class="vx-adm-h1">Users &amp; Permisos</h1>
            <p class="vx-adm-sub">Solo cuentas con rol <strong>WORKER</strong> o <strong>ADMIN</strong> pueden entrar a edificios, VAXUR Meet, Estación GitHub y puestos PC.</p>
          </div>
        </div>

        <div class="vx-adm-kpi-grid">
          <div class="vx-adm-kpi">
            <span>Usuarios totales</span>
            <strong>${enriched.length}</strong>
          </div>
          <div class="vx-adm-kpi">
            <span>En línea ahora</span>
            <strong class="is-emerald">${onlineCount}</strong>
          </div>
          <div class="vx-adm-kpi">
            <span>Workers autorizados</span>
            <strong>${workerCount}</strong>
          </div>
          <div class="vx-adm-kpi">
            <span>Administradores</span>
            <strong>${adminCount}</strong>
          </div>
        </div>

        <div class="vx-adm-toolbar">
          <input
            type="search"
            id="vx-adm-user-search"
            class="vx-adm-input"
            placeholder="Buscar por nombre, división, rol o tarea..."
            value="${escapeHtml(userSearch)}"
          />
        </div>

        <div class="vx-adm-user-list">${rowsHtml}</div>
      </div>
    `;
  }

  function renderCampusTab() {
    const sec = CAMPUS_SECTION_BY_ID[selectedSectionId] || CAMPUS_SECTIONS[0];
    const activeDesks = draftDesks.slice(0, draftDeskCount);
    const assignedCount = activeDesks.filter((d) => !d.isUnderConstruction).length;
    const obrasCount = activeDesks.length - assignedCount;
    const currentDesk = activeDesks[selectedDeskIdx] || activeDesks[0];

    const sectionPills = CAMPUS_SECTIONS.map(
      (s) => `
      <button
        type="button"
        class="vx-adm-sec-pill ${s.id === selectedSectionId ? "is-active" : ""}"
        data-adm-section="${escapeHtml(s.id)}"
      >
        <strong>${escapeHtml(s.name)}</strong>
        <span>${escapeHtml(s.route)} · ${allConfigs[s.id]?.deskCount || 6} tareas</span>
      </button>`,
    ).join("");

    const floorPlanHtml = activeDesks
      .map((d, idx) => {
        const isSel = idx === selectedDeskIdx;
        const isObras = !d.title || d.title.trim().length === 0;
        return `
          <button
            type="button"
            class="vx-adm-desk-tile ${isSel ? "is-selected" : ""} ${isObras ? "is-obras" : "is-assigned"}"
            data-adm-desk-idx="${idx}"
          >
            <div class="vx-adm-desk-tile-top">
              <span class="vx-adm-desk-num">Tarea ${String(idx + 1).padStart(2, "0")}</span>
              <span class="vx-adm-desk-status ${isObras ? "is-obras" : "is-ok"}">
                ${isObras ? "En obras" : "Activa"}
              </span>
            </div>
            <div class="vx-adm-desk-tile-title">
              ${escapeHtml(isObras ? "Sin asignar · En obras" : d.title)}
            </div>
            <div class="vx-adm-desk-tile-sub">
              ${escapeHtml(isObras ? "Pulsa para asignar una tarea" : d.area || d.routePath || "Tarea activa")}
            </div>
          </button>
        `;
      })
      .join("");

    return `
      <div class="vx-adm-section">
        <div class="vx-adm-head-row">
          <div>
            <h1 class="vx-adm-h1">Campus · Estructura y Tareas</h1>
            <p class="vx-adm-sub">Define cuántas estaciones de tarea tiene cada edificio y qué tarea representa cada una. Las vacías se muestran como <strong>En obras</strong>.</p>
          </div>
          <button type="button" class="vx-adm-btn is-secondary" data-adm-action="open-3d-room">
            Entrar al interior 3D (${escapeHtml(sec.shortName)}) ↗
          </button>
        </div>

        <div class="vx-adm-sec-grid">${sectionPills}</div>

        <div class="vx-adm-campus-card">
          <div class="vx-adm-campus-bar">
            <div>
              <div class="vx-adm-kicker">${escapeHtml(sec.route)} · Interior configurable</div>
              <h2 class="vx-adm-h2">${escapeHtml(sec.name)}</h2>
              <p class="vx-adm-sub">${escapeHtml(sec.subtitle)}</p>
            </div>
            <div class="vx-adm-stepper-wrap">
              <span class="vx-adm-label">Número de tareas</span>
              <div class="vx-adm-stepper">
                <button type="button" class="vx-adm-step-btn" data-adm-action="desk-dec" ${draftDeskCount <= MIN_DESKS_PER_SECTION ? "disabled" : ""}>−</button>
                <strong class="vx-adm-step-val">${draftDeskCount}</strong>
                <button type="button" class="vx-adm-step-btn" data-adm-action="desk-inc" ${draftDeskCount >= MAX_DESKS_PER_SECTION ? "disabled" : ""}>+</button>
              </div>
              <span class="vx-adm-step-hint">${assignedCount} activas · ${obrasCount} en obras</span>
            </div>
          </div>

          <div class="vx-adm-campus-split">
            <div class="vx-adm-floorplan">
              <div class="vx-adm-floorplan-head">
                <span>Mapa de tareas · ${escapeHtml(sec.name)}</span>
                <span class="vx-adm-legend">
                  <i class="is-ok"></i>Activa
                  <i class="is-obras"></i>En obras
                </span>
              </div>
              <div class="vx-adm-desk-grid">${floorPlanHtml}</div>
            </div>

            <div class="vx-adm-desk-editor">
              <div class="vx-adm-kicker">Editando tarea ${selectedDeskIdx + 1} de ${draftDeskCount}</div>
              <h3 class="vx-adm-h3">
                ${currentDesk?.title ? escapeHtml(currentDesk.title) : "Tarea en obras"}
              </h3>
              <p class="vx-adm-sub">
                Quien se siente en esta estación de tarea dentro de ${escapeHtml(sec.name)} aparecerá trabajando en la tarea configurada aquí.
              </p>

              <label class="vx-adm-field">
                <span class="vx-adm-label">Nombre de la tarea asignada</span>
                <input
                  type="text"
                  id="vx-adm-desk-title"
                  class="vx-adm-input"
                  maxlength="48"
                  placeholder="Déjalo vacío para mostrar 'En obras'"
                  value="${escapeHtml(currentDesk?.title || "")}"
                />
              </label>

              <label class="vx-adm-field">
                <span class="vx-adm-label">Subtítulo / Departamento <span class="vx-adm-opt">(opcional)</span></span>
                <input
                  type="text"
                  id="vx-adm-desk-area"
                  class="vx-adm-input"
                  maxlength="48"
                  placeholder="Ej. Frontend Web · Sprint Q2"
                  value="${escapeHtml(currentDesk?.area || "")}"
                />
              </label>

              <label class="vx-adm-field">
                <span class="vx-adm-label">Ruta web o sección vinculada <span class="vx-adm-opt">(opcional)</span></span>
                <input
                  type="text"
                  id="vx-adm-desk-route"
                  class="vx-adm-input"
                  maxlength="120"
                  placeholder="Ej. ${escapeHtml(sec.route)}/modulo"
                  value="${escapeHtml(currentDesk?.routePath || "")}"
                />
              </label>

              <div class="vx-adm-editor-actions">
                <button type="button" class="vx-adm-btn" data-adm-action="mark-obras">
                  Dejar "En obras"
                </button>
                <button type="button" class="vx-adm-btn is-primary" data-adm-action="save-section" ${savingSection ? "disabled" : ""}>
                  ${savingSection ? "Guardando…" : "Guardar sección"}
                </button>
              </div>
              ${draftDirty ? `<div class="vx-adm-dirty-note">Tienes cambios sin guardar en ${escapeHtml(sec.name)}.</div>` : ""}
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function renderServerTab() {
    const mergedUsers = buildMergedUsersDirectory();
    const onlineUsers = mergedUsers.filter((u) => u.online);
    const liveOnlineCount = onlineUsers.length;
    const myUid = getMyUid?.() || "";
    const telemetry = getTransportTelemetry?.() || {};
    const load = estimateFirestoreLoad(liveOnlineCount, serverDraft);
    const syncMeta = getServerConfigSyncMeta();
    const logs = getConnectionLogs?.() || [];

    const capacityPct = Math.min(
      100,
      Math.round((liveOnlineCount / Math.max(1, serverDraft.maxOnlineUsers)) * 100),
    );
    const statusLabel = serverDraft.maintenanceMode
      ? "Mantenimiento"
      : load.saverActive
        ? "Modo ahorro"
        : "Operativo";
    const statusCls = serverDraft.maintenanceMode
      ? "is-danger"
      : load.saverActive
        ? "is-warn"
        : "is-emerald";
    const loadCls =
      load.level === "danger" ? "is-danger" : load.level === "warn" ? "is-warn" : "is-emerald";

    const onlineRowsHtml =
      onlineUsers.length > 0
        ? onlineUsers
            .map((u) => {
              const isSelf = u.uid === myUid;
              const isKickBusy = kickBusyUid === u.uid;
              const canKick = !isSelf && u.role !== "admin";
              const locLabel = formatRoomLabel(u.currentRoomId || u.lastRoomId);
              const actLabel = formatAnimLabel(u.liveAnim, u.voiceSpeaking);
              return `
                <div class="vx-adm-live-row">
                  <div class="vx-adm-live-user">
                    <span class="vx-adm-live-pulse" aria-hidden="true"></span>
                    <div>
                      <div class="vx-adm-user-name-row">
                        <strong>${escapeHtml(u.handle || "Miembro HUB")}</strong>
                        <span class="vx-adm-badge ${formatRoleBadge(u.role).cls}">${formatRoleBadge(u.role).text}</span>
                        <span class="vx-adm-badge is-div">${escapeHtml(formatDivisionLabel(u.division))}</span>
                        ${isSelf ? `<span class="vx-adm-badge is-self">Tú</span>` : ""}
                      </div>
                      <div class="vx-adm-user-meta">
                        <span>${escapeHtml(locLabel)}</span>
                        <span>·</span>
                        <span>${escapeHtml(actLabel)}</span>
                        ${u.activeTaskTitle ? `<span>·</span><span>Tarea: ${escapeHtml(u.activeTaskTitle)}</span>` : ""}
                      </div>
                    </div>
                  </div>
                  <div class="vx-adm-live-right">
                    <span class="vx-adm-live-ping">${escapeHtml(formatRelativeTime(u.lastSeenMs))}</span>
                    ${
                      canKick
                        ? `<button
                            type="button"
                            class="vx-adm-btn is-danger is-xs"
                            data-adm-action="kick-user"
                            data-uid="${escapeHtml(u.uid)}"
                            data-handle="${escapeHtml(u.handle || "Usuario")}"
                            ${isKickBusy ? "disabled" : ""}
                          >${isKickBusy ? "…" : "Expulsar"}</button>`
                        : ""
                    }
                  </div>
                </div>
              `;
            })
            .join("")
        : `<div class="vx-adm-empty">No hay usuarios detectados en línea en este instante.</div>`;

    const logsHtml =
      logs.length > 0
        ? logs
            .slice(0, 35)
            .map((ev) => {
              const badge = formatConnEventLabel(ev.event);
              return `
                <div class="vx-adm-log-row">
                  <span class="vx-adm-log-time">${escapeHtml(formatExactClock(ev.createdAtMs))}</span>
                  <span class="vx-adm-log-badge ${badge.cls}">${escapeHtml(badge.text)}</span>
                  <strong class="vx-adm-log-name">${escapeHtml(ev.handle)}</strong>
                  <span class="vx-adm-log-meta">
                    ${escapeHtml(formatRoomLabel(ev.room))} · ${escapeHtml(ev.device || "Escritorio")} · Aforo: ${ev.onlineCount}
                  </span>
                </div>
              `;
            })
            .join("")
        : `<div class="vx-adm-empty">Aún no hay eventos en el registro de conexiones. Se registrarán automáticamente al entrar, cambiar de sala o salir.</div>`;

    const rulesWarnHtml =
      syncMeta.cloudSyncError === "permission-denied"
        ? `
          <div class="vx-adm-alert-banner">
            <strong>Reglas de Firestore pendientes de publicar:</strong>
            <span>Para sincronizar la configuración del servidor, el historial de conexiones y el borrado automático a todos los usuarios, publica el archivo <code>firestore.rules</code> actualizado en tu consola de Firebase.</span>
          </div>
        `
        : "";

    const chatOldestNote = generalChatStats.oldestActiveMs
      ? `Mensaje activo más antiguo: ${formatRelativeTime(generalChatStats.oldestActiveMs)}`
      : generalChatStats.loaded
        ? "Sin mensajes activos en el chat general"
        : "Analizando mensajes…";

    return `
      <div class="vx-adm-section">
        <div class="vx-adm-head-row">
          <div>
            <h1 class="vx-adm-h1">Servidor · Control de Flujo y Presencia Real</h1>
            <p class="vx-adm-sub">Supervisa quién está conectado en tiempo real, limita el aforo simultáneo, protege la cuota de Firestore ante picos y controla el borrado semanal del chat general.</p>
          </div>
          <button type="button" class="vx-adm-btn is-primary" data-adm-action="save-server" ${savingServer ? "disabled" : ""}>
            ${savingServer ? "Guardando…" : "Guardar configuración"}
          </button>
        </div>

        ${rulesWarnHtml}

        <div class="vx-adm-kpi-grid">
          <div class="vx-adm-kpi">
            <span>Conectados en tiempo real</span>
            <strong class="is-emerald">${liveOnlineCount} / ${serverDraft.maxOnlineUsers}</strong>
            <div class="vx-adm-cap-bar"><i style="width:${capacityPct}%"></i></div>
          </div>
          <div class="vx-adm-kpi">
            <span>Estado del servidor</span>
            <strong class="${statusCls}">${escapeHtml(statusLabel)}</strong>
            <small class="vx-adm-kpi-foot">Transporte: ${escapeHtml((telemetry.transport || "firestore").toUpperCase())}</small>
          </div>
          <div class="vx-adm-kpi">
            <span>Cadencia de sync</span>
            <strong>${load.tickMs} ms</strong>
            <small class="vx-adm-kpi-foot">Escrituras en tu sesión: ${Number(telemetry.writesThisSession) || 0}</small>
          </div>
          <div class="vx-adm-kpi">
            <span>Carga estimada Firestore</span>
            <strong class="${loadCls}">${escapeHtml(load.label)}</strong>
            <small class="vx-adm-kpi-foot">~${load.readsPerMin} lect/min · ~${load.writesPerMin} escr/min</small>
          </div>
        </div>

        <div class="vx-adm-server-grid">
          <div class="vx-adm-server-card">
            <div class="vx-adm-card-head">
              <div>
                <div class="vx-adm-kicker">Registro en vivo</div>
                <h2 class="vx-adm-h2">Usuarios conectados ahora (${liveOnlineCount})</h2>
              </div>
            </div>
            <div class="vx-adm-live-list">${onlineRowsHtml}</div>
          </div>

          <div class="vx-adm-server-card">
            <div class="vx-adm-card-head">
              <div>
                <div class="vx-adm-kicker">Control de tráfico y aforo</div>
                <h2 class="vx-adm-h2">Política de tráfico del servidor</h2>
              </div>
            </div>

            <div class="vx-adm-form-stack">
              <label class="vx-adm-switch-row">
                <div>
                  <strong>Modo mantenimiento</strong>
                  <span>Bloquea el acceso a usuarios estándar con aviso limpio. Los Administradores siempre pueden entrar.</span>
                </div>
                <input type="checkbox" id="vx-adm-srv-maint" ${serverDraft.maintenanceMode ? "checked" : ""} />
              </label>

              <label class="vx-adm-field">
                <span class="vx-adm-label">Mensaje de mantenimiento</span>
                <input
                  type="text"
                  id="vx-adm-srv-maint-msg"
                  class="vx-adm-input"
                  maxlength="240"
                  value="${escapeHtml(serverDraft.maintenanceMessage)}"
                />
              </label>

              <div class="vx-adm-num-grid">
                <label class="vx-adm-field">
                  <span class="vx-adm-label">Aforo máximo simultáneo</span>
                  <input
                    type="number"
                    id="vx-adm-srv-max-users"
                    class="vx-adm-input"
                    min="1"
                    max="200"
                    value="${serverDraft.maxOnlineUsers}"
                  />
                </label>

                <label class="vx-adm-field">
                  <span class="vx-adm-label">Umbral modo ahorro (usuarios)</span>
                  <input
                    type="number"
                    id="vx-adm-srv-threshold"
                    class="vx-adm-input"
                    min="2"
                    max="100"
                    value="${serverDraft.busyThresholdUsers}"
                  />
                </label>

                <label class="vx-adm-field">
                  <span class="vx-adm-label">Cadencia normal (ms)</span>
                  <input
                    type="number"
                    id="vx-adm-srv-base-tick"
                    class="vx-adm-input"
                    min="180"
                    max="1200"
                    step="20"
                    value="${serverDraft.basePoseTickMs}"
                  />
                </label>

                <label class="vx-adm-field">
                  <span class="vx-adm-label">Cadencia ahorro (ms)</span>
                  <input
                    type="number"
                    id="vx-adm-srv-busy-tick"
                    class="vx-adm-input"
                    min="300"
                    max="2500"
                    step="20"
                    value="${serverDraft.busyPoseTickMs}"
                  />
                </label>
              </div>

              <label class="vx-adm-switch-row">
                <div>
                  <strong>Frecuencia adaptativa anti-saturación</strong>
                  <span>Reduce automáticamente los envíos de posición cuando se supera el umbral de usuarios.</span>
                </div>
                <input type="checkbox" id="vx-adm-srv-adaptive" ${serverDraft.adaptiveTickEnabled ? "checked" : ""} />
              </label>

              <label class="vx-adm-switch-row">
                <div>
                  <strong>Pausar escrituras en pestaña oculta</strong>
                  <span>Detiene envíos de movimiento cuando el usuario minimiza o cambia de pestaña.</span>
                </div>
                <input type="checkbox" id="vx-adm-srv-pause-hidden" ${serverDraft.pauseWhenHidden ? "checked" : ""} />
              </label>

              <label class="vx-adm-switch-row">
                <div>
                  <strong>Segmentar presencia por sala</strong>
                  <span>Cada usuario solo descarga la presencia de su zona/sala actual (reduce drásticamente lecturas O(N²)).</span>
                </div>
                <input type="checkbox" id="vx-adm-srv-zone-scope" ${serverDraft.zoneScopedPresence ? "checked" : ""} />
              </label>

              <div class="vx-adm-editor-actions">
                <button type="button" class="vx-adm-btn is-primary" data-adm-action="save-server" ${savingServer ? "disabled" : ""}>
                  ${savingServer ? "Guardando…" : "Guardar política del servidor"}
                </button>
              </div>
              ${serverDraftDirty ? `<div class="vx-adm-dirty-note">Hay cambios pendientes de guardar en la configuración del servidor.</div>` : ""}
            </div>
          </div>
        </div>

        <div class="vx-adm-server-grid">
          <div class="vx-adm-server-card">
            <div class="vx-adm-card-head">
              <div>
                <div class="vx-adm-kicker">Retención del chat general</div>
                <h2 class="vx-adm-h2">Auto-borrado tras ${serverDraft.generalChatRetentionDays} días</h2>
              </div>
            </div>
            <p class="vx-adm-sub">
              Todos los mensajes del chat general (<strong>Chat • Vaxur HUB</strong>) se ocultan y eliminan automáticamente al cumplir una semana (${serverDraft.generalChatRetentionDays} días), además de incluir el campo <code>expiresAt</code> listo para TTL nativo de Firestore.
            </p>
            <div class="vx-adm-chat-stats">
              <div class="vx-adm-stat-pill">
                <span>Mensajes activos (&lt; ${serverDraft.generalChatRetentionDays} d)</span>
                <strong>${generalChatStats.loaded ? generalChatStats.activeCount : "—"}</strong>
              </div>
              <div class="vx-adm-stat-pill">
                <span>Expirados pendientes</span>
                <strong>${generalChatStats.loaded ? generalChatStats.expiredFound : "—"}</strong>
              </div>
            </div>
            <div class="vx-adm-user-meta">${escapeHtml(chatOldestNote)}</div>
            <label class="vx-adm-field" style="margin-top:8px;">
              <span class="vx-adm-label">Días antes de borrar mensajes del chat general</span>
              <input
                type="number"
                id="vx-adm-srv-chat-days"
                class="vx-adm-input"
                min="1"
                max="30"
                value="${serverDraft.generalChatRetentionDays}"
              />
            </label>
            <div class="vx-adm-editor-actions">
              <button type="button" class="vx-adm-btn is-primary" data-adm-action="purge-general-chat" ${purgingChat ? "disabled" : ""}>
                ${purgingChat ? "Purgando…" : `Purgar mensajes > ${serverDraft.generalChatRetentionDays} días ahora`}
              </button>
              <button type="button" class="vx-adm-btn" data-adm-action="refresh-chat-stats">
                Actualizar conteo
              </button>
            </div>
          </div>

          <div class="vx-adm-server-card">
            <div class="vx-adm-card-head">
              <div>
                <div class="vx-adm-kicker">Auditoría de conexiones</div>
                <h2 class="vx-adm-h2">Historial real de entradas y salidas</h2>
              </div>
              <button type="button" class="vx-adm-btn" data-adm-action="prune-logs" ${pruningLogs ? "disabled" : ""}>
                ${pruningLogs ? "Limpiando…" : "Limpiar > 14 d"}
              </button>
            </div>
            <div class="vx-adm-log-list">${logsHtml}</div>
          </div>
        </div>
      </div>
    `;
  }

  function render() {
    if (!openState) return;
    const allowed = Boolean(isAdminFn?.());

    if (!allowed) {
      rootEl.innerHTML = `
        <div class="vx-adm-shell">
          <header class="vx-adm-topbar">
            <button type="button" class="vx-adm-back-btn" data-adm-action="exit">← Volver al Campus</button>
            <div class="vx-adm-brand">VAXUR HUB · Administración</div>
          </header>
          <main class="vx-adm-main">
            <div class="vx-adm-restricted">
              <div class="vx-adm-kicker">Acceso restringido</div>
              <h1 class="vx-adm-h1">Panel exclusivo para Administradores</h1>
              <p class="vx-adm-sub">Tu cuenta tiene rol <strong>USER</strong>. Puedes acceder a todos los espacios del campus, interactuar y usar el chat, pero la gestión de Users, Campus y Servidor está reservada a administradores.</p>
              <button type="button" class="vx-adm-btn is-primary" data-adm-action="exit">Volver al Campus 3D</button>
            </div>
          </main>
        </div>
      `;
      return;
    }

    rootEl.innerHTML = `
      <div class="vx-adm-shell">
        <header class="vx-adm-topbar">
          <div class="vx-adm-topbar-left">
            <button type="button" class="vx-adm-back-btn" data-adm-action="exit">← Atrás al Campus</button>
            <div class="vx-adm-brand">
              <span>VAXUR · Administración</span>
            </div>
          </div>
          <nav class="vx-adm-nav" aria-label="Secciones de administración">
            <button type="button" class="vx-adm-nav-btn ${activeTab === "users" ? "is-active" : ""}" data-adm-tab="users">Users</button>
            <button type="button" class="vx-adm-nav-btn ${activeTab === "campus" ? "is-active" : ""}" data-adm-tab="campus">Campus</button>
            <button type="button" class="vx-adm-nav-btn ${activeTab === "server" ? "is-active" : ""}" data-adm-tab="server">Servidor</button>
          </nav>
        </header>
        <main class="vx-adm-main">
          ${activeTab === "users" ? renderUsersTab() : activeTab === "campus" ? renderCampusTab() : renderServerTab()}
        </main>
      </div>
    `;
  }

  // Stop keys inside admin view from moving avatar in 3D canvas
  const stopAdminKeys = (e) => {
    if (!openState) return;
    if (e.key !== "Escape") {
      e.stopPropagation();
    }
  };
  rootEl.addEventListener("keydown", stopAdminKeys);
  rootEl.addEventListener("keyup", stopAdminKeys);

  rootEl.addEventListener("change", (e) => {
    if (!openState) return;
    const t = e.target;
    if (t.id === "vx-adm-srv-maint") {
      serverDraft.maintenanceMode = Boolean(t.checked);
      serverDraftDirty = true;
      render();
      return;
    }
    if (t.id === "vx-adm-srv-adaptive") {
      serverDraft.adaptiveTickEnabled = Boolean(t.checked);
      serverDraftDirty = true;
      render();
      return;
    }
    if (t.id === "vx-adm-srv-pause-hidden") {
      serverDraft.pauseWhenHidden = Boolean(t.checked);
      serverDraftDirty = true;
      render();
      return;
    }
    if (t.id === "vx-adm-srv-zone-scope") {
      serverDraft.zoneScopedPresence = Boolean(t.checked);
      serverDraftDirty = true;
      render();
    }
  });

  rootEl.addEventListener("input", (e) => {
    if (!openState) return;
    const t = e.target;
    if (t.id === "vx-adm-user-search") {
      userSearch = t.value || "";
      render();
      const el = rootEl.querySelector("#vx-adm-user-search");
      if (el) {
        el.focus();
        try {
          el.setSelectionRange(userSearch.length, userSearch.length);
        } catch {
          // ignore
        }
      }
      return;
    }

    if (t.id === "vx-adm-srv-maint-msg") {
      serverDraft.maintenanceMessage = t.value.slice(0, 240);
      serverDraftDirty = true;
      return;
    }
    if (t.id === "vx-adm-srv-max-users") {
      serverDraft.maxOnlineUsers = Math.max(1, Math.min(200, Math.round(Number(t.value) || 25)));
      serverDraftDirty = true;
      return;
    }
    if (t.id === "vx-adm-srv-threshold") {
      serverDraft.busyThresholdUsers = Math.max(2, Math.min(100, Math.round(Number(t.value) || 10)));
      serverDraftDirty = true;
      return;
    }
    if (t.id === "vx-adm-srv-base-tick") {
      serverDraft.basePoseTickMs = Math.max(180, Math.min(1200, Math.round(Number(t.value) || 260)));
      serverDraftDirty = true;
      return;
    }
    if (t.id === "vx-adm-srv-busy-tick") {
      serverDraft.busyPoseTickMs = Math.max(300, Math.min(2500, Math.round(Number(t.value) || 560)));
      serverDraftDirty = true;
      return;
    }
    if (t.id === "vx-adm-srv-chat-days") {
      serverDraft.generalChatRetentionDays = Math.max(1, Math.min(30, Math.round(Number(t.value) || 7)));
      serverDraftDirty = true;
      return;
    }

    const desk = draftDesks[selectedDeskIdx];
    if (!desk) return;
    if (t.id === "vx-adm-desk-title") {
      desk.title = t.value.slice(0, 48);
      desk.isUnderConstruction = desk.title.trim().length === 0;
      draftDirty = true;
      // Update tile preview in-place without losing input focus
      const tile = rootEl.querySelector(`[data-adm-desk-idx="${selectedDeskIdx}"]`);
      if (tile) {
        tile.classList.toggle("is-obras", desk.isUnderConstruction);
        tile.classList.toggle("is-assigned", !desk.isUnderConstruction);
        const st = tile.querySelector(".vx-adm-desk-status");
        if (st) {
          st.textContent = desk.isUnderConstruction ? "En obras" : "Asignado";
          st.classList.toggle("is-obras", desk.isUnderConstruction);
          st.classList.toggle("is-ok", !desk.isUnderConstruction);
        }
        const tt = tile.querySelector(".vx-adm-desk-tile-title");
        if (tt) tt.textContent = desk.isUnderConstruction ? "Sin asignar · En obras" : desk.title;
      }
      return;
    }
    if (t.id === "vx-adm-desk-area") {
      desk.area = t.value.slice(0, 48);
      draftDirty = true;
      return;
    }
    if (t.id === "vx-adm-desk-route") {
      desk.routePath = t.value.slice(0, 120);
      draftDirty = true;
    }
  });

  rootEl.addEventListener("click", async (e) => {
    if (!openState) return;
    const tabBtn = e.target.closest("[data-adm-tab]");
    if (tabBtn) {
      const rawTab = tabBtn.dataset.admTab;
      const nextTab = rawTab === "campus" ? "campus" : rawTab === "server" ? "server" : "users";
      if (nextTab !== activeTab) {
        activeTab = nextTab;
        if (activeTab === "server") {
          void refreshGeneralChatStats();
          startServerLiveTicker();
        } else {
          stopServerLiveTicker();
        }
        const sec = CAMPUS_SECTION_BY_ID[selectedSectionId];
        onNavigateRoute?.(
          activeTab === "campus"
            ? `/admin/campus/${sec?.slug || "studio"}`
            : activeTab === "server"
              ? "/admin/server"
              : "/admin/users",
        );
        render();
      }
      return;
    }

    const secBtn = e.target.closest("[data-adm-section]");
    if (secBtn) {
      const nextId = secBtn.dataset.admSection;
      if (nextId && CAMPUS_SECTION_BY_ID[nextId]) {
        selectedSectionId = nextId;
        selectedDeskIdx = 0;
        loadDraftFromStore(selectedSectionId);
        onNavigateRoute?.(`/admin/campus/${CAMPUS_SECTION_BY_ID[nextId].slug}`);
        render();
      }
      return;
    }

    const deskTile = e.target.closest("[data-adm-desk-idx]");
    if (deskTile) {
      const idx = Number(deskTile.dataset.admDeskIdx);
      if (Number.isInteger(idx) && idx >= 0 && idx < draftDeskCount) {
        selectedDeskIdx = idx;
        render();
      }
      return;
    }

    const actBtn = e.target.closest("[data-adm-action]");
    if (!actBtn) return;
    const act = actBtn.dataset.admAction;

    if (act === "exit") {
      close({ pushUrl: true });
      return;
    }

    if (act === "desk-dec") {
      if (draftDeskCount > MIN_DESKS_PER_SECTION) {
        draftDeskCount -= 1;
        selectedDeskIdx = Math.min(selectedDeskIdx, draftDeskCount - 1);
        draftDirty = true;
        render();
      }
      return;
    }

    if (act === "desk-inc") {
      if (draftDeskCount < MAX_DESKS_PER_SECTION) {
        draftDeskCount += 1;
        draftDirty = true;
        render();
      }
      return;
    }

    if (act === "mark-obras") {
      const desk = draftDesks[selectedDeskIdx];
      if (desk) {
        desk.title = "";
        desk.area = "";
        desk.routePath = "";
        desk.isUnderConstruction = true;
        draftDirty = true;
        render();
      }
      return;
    }

    if (act === "save-section") {
      if (savingSection) return;
      savingSection = true;
      render();
      const res = await saveCampusSectionConfig(selectedSectionId, {
        deskCount: draftDeskCount,
        desks: draftDesks,
      });
      savingSection = false;
      draftDirty = false;
      if (res?.ok) {
        onCampusConfigChanged?.(selectedSectionId, res.config);
        showToast?.(
          res.syncedCloud
            ? `Guardado ${CAMPUS_SECTION_BY_ID[selectedSectionId]?.name}: ${draftDeskCount} tareas sincronizadas`
            : `Guardado ${CAMPUS_SECTION_BY_ID[selectedSectionId]?.name} (${draftDeskCount} tareas)`,
          3200,
        );
      } else {
        showToast?.(res?.error || "No se pudo guardar la configuración.", 3200);
      }
      render();
      return;
    }

    if (act === "save-server") {
      if (savingServer) return;
      savingServer = true;
      render();
      const res = await saveServerConfig(serverDraft, getMyName?.() || "ADMIN");
      savingServer = false;
      serverDraftDirty = false;
      if (res?.ok) {
        serverDraft = res.config;
        onServerConfigChanged?.(res.config);
        showToast?.(
          res.syncedCloud
            ? "Política de servidor sincronizada en vivo para todos los usuarios"
            : res.error || "Política de servidor guardada localmente",
          3600,
        );
      } else {
        showToast?.(res?.error || "No se pudo guardar la configuración del servidor.", 3200);
      }
      render();
      return;
    }

    if (act === "purge-general-chat") {
      if (purgingChat) return;
      purgingChat = true;
      render();
      const res = await purgeExpiredGeneralChatMessages(serverDraft.generalChatRetentionDays);
      purgingChat = false;
      if (res?.ok) {
        generalChatStats = {
          loaded: true,
          activeCount: res.activeCount,
          expiredFound: Math.max(0, res.expiredFound - res.deletedCount),
          oldestActiveMs: res.oldestActiveMs,
          lastPurgeCount: res.deletedCount,
        };
        showToast?.(
          res.deletedCount > 0
            ? `Purgados ${res.deletedCount} mensajes con más de ${res.retentionDays} días del chat general`
            : res.failedCount > 0
              ? `Hay ${res.failedCount} mensajes expirados (publica firestore.rules para borrarlos en lote)`
              : `Chat general limpio · 0 mensajes con más de ${res.retentionDays} días`,
          3600,
        );
      } else {
        showToast?.(res?.error || "No se pudo purgar el chat general.", 3000);
      }
      render();
      return;
    }

    if (act === "refresh-chat-stats") {
      await refreshGeneralChatStats();
      showToast?.("Conteo del chat general actualizado", 2000);
      return;
    }

    if (act === "prune-logs") {
      if (pruningLogs) return;
      pruningLogs = true;
      render();
      const res = await pruneOldConnectionLogs(14);
      pruningLogs = false;
      showToast?.(
        res?.ok
          ? `Limpieza completada (${res.deleted} registros > 14 días eliminados)`
          : "No se pudieron limpiar los registros antiguos",
        2800,
      );
      render();
      return;
    }

    if (act === "open-3d-room") {
      const targetId = selectedSectionId;
      close({ pushUrl: false });
      onOpenSectionIn3D?.(targetId);
      return;
    }

    if (act === "set-role" || act === "toggle-role") {
      const targetUid = actBtn.dataset.uid;
      const rawNext = actBtn.dataset.nextRole;
      const nextRole =
        rawNext === "admin" ? "admin" : rawNext === "worker" ? "worker" : "user";
      if (!targetUid || roleBusyUid) return;
      roleBusyUid = targetUid;
      render();
      try {
        const res = await onSetUserRole?.(targetUid, nextRole);
        if (res?.ok) {
          const label =
            nextRole === "admin" ? "ADMIN" : nextRole === "worker" ? "WORKER" : "VISITANTE";
          showToast?.(`Rol actualizado a ${label}`, 2600);
        } else {
          showToast?.(res?.error || "No se pudo cambiar el rol.", 2800);
        }
      } finally {
        roleBusyUid = "";
        render();
      }
      return;
    }

    if (act === "kick-user") {
      const targetUid = actBtn.dataset.uid;
      const handle = actBtn.dataset.handle || "Usuario";
      if (!targetUid || kickBusyUid) return;
      const reasonInput = window.prompt(
        `¿Expulsar a ${handle} de VAXUR HUB (15 min)?\nMotivo opcional:`,
        "Expulsado temporalmente por administración",
      );
      if (reasonInput === null) return;
      kickBusyUid = targetUid;
      render();
      try {
        const res = await onKickUser?.(targetUid, {
          handle,
          reason: reasonInput.trim(),
          durationMinutes: 15,
        });
        if (res?.ok) {
          showToast?.(`${handle} expulsado de VAXUR HUB`, 3000);
        } else {
          showToast?.(res?.error || "No se pudo expulsar al usuario.", 3200);
        }
      } finally {
        kickBusyUid = "";
        render();
      }
      return;
    }

    if (act === "unkick-user") {
      const targetUid = actBtn.dataset.uid;
      const handle = actBtn.dataset.handle || "Usuario";
      if (!targetUid || kickBusyUid) return;
      kickBusyUid = targetUid;
      render();
      try {
        const res = await onUnkickUser?.(targetUid, { handle });
        if (res?.ok) {
          showToast?.(`${handle} readmitido en VAXUR HUB`, 2800);
        } else {
          showToast?.(res?.error || "No se pudo readmitir al usuario.", 3000);
        }
      } finally {
        kickBusyUid = "";
        render();
      }
    }
  });

  return {
    isOpen: () => openState,
    open,
    close,
    refresh: () => {
      if (openState && !rootEl.contains(document.activeElement?.closest?.("input, textarea"))) {
        render();
      }
    },
    dispose: () => {
      stopServerLiveTicker();
      unsubConfig?.();
      unsubServer?.();
      rootEl.removeEventListener("keydown", stopAdminKeys);
      rootEl.removeEventListener("keyup", stopAdminKeys);
    },
  };
}
