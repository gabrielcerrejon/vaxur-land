import { PROXIMITY_CHAT_RADIUS } from "./voxel/character_system.js";
import { createCharacterBuilderController } from "./character_builder.js";
import { createMultiplayerClient } from "./multiplayer_client.js";
import { createVaxurStationController } from "./vaxur_stations.js";
import { createOfficeVoiceManager } from "./voice_chat.js";
import { createWorkspaceUI } from "./workspace_ui.js";
import { createAdminPanelController } from "./admin_panel.js";
import { createVaxurMeetingRoomController, MEETING_HALL_ID } from "./meeting_room.js";
import { createLinearStationController, LINEAR_STATION_ID } from "./linear_station.js";
import { createVaxurHubController } from "./vaxur_hub.js";
import {
  CAMPUS_SECTIONS,
  getAllCampusConfigs,
  getCampusSectionConfig,
  startCampusConfigSync,
  subscribeCampusConfig,
} from "./campus_config.js";
import {
  getServerConfig,
  refreshServerConfigFromCloud,
  startServerConfigSync,
  subscribeServerConfig,
} from "./server_control.js";
import {
  createOnboardingAndTourController,
  hasCompletedOnboarding,
} from "./onboarding_tour.js";
import {
  getUserRole,
  grantExplorerXp,
  isAdminUser,
  isWorkerOrAdminUser,
  kickUserAsAdmin,
  purgeExpiredGeneralChatMessages,
  recordConnectionEvent,
  saveUserProfile,
  sendRoomChatMessage,
  setUserRoleAsAdmin,
  signInWithGoogle,
  signOutUser,
  subscribeAuthState,
  subscribeConnectionLogs,
  subscribeLivePresenceMonitor,
  subscribeRoomChatMessages,
  subscribeUserRoles,
  unkickUserAsAdmin,
  updateLivePresence,
  getAuthIdToken,
} from "./firebase_profile.js";

const urlParams = new URLSearchParams(location.search);
// Login-gate bypass (?og=1) removed for security: never trust URL params for auth.
const isOgCapture = false;
if (isOgCapture) {
  document.body.dataset.ogCapture = "1";
}

// Keep the web app locked to 1x self-contained proportions (prevent browser pinch/ctrl/double-tap zoom)
if (typeof window !== "undefined" && !isOgCapture) {
  const preventGestureZoom = (e) => {
    e.preventDefault();
  };
  document.addEventListener("gesturestart", preventGestureZoom, { passive: false });
  document.addEventListener("gesturechange", preventGestureZoom, { passive: false });
  document.addEventListener("gestureend", preventGestureZoom, { passive: false });
  window.addEventListener(
    "wheel",
    (e) => {
      if (e.ctrlKey && e.target !== document.getElementById("world-canvas")) {
        e.preventDefault();
      }
    },
    { passive: false },
  );
  let lastTouchEndMs = 0;
  document.addEventListener(
    "touchend",
    (e) => {
      const target = e.target;
      const tag = target instanceof Element ? target.tagName.toUpperCase() : "";
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target === document.getElementById("world-canvas")) {
        return;
      }
      const now = Date.now();
      if (now - lastTouchEndMs <= 280) {
        e.preventDefault();
      }
      lastTouchEndMs = now;
    },
    { passive: false },
  );
}

const worldCanvas = document.getElementById("world-canvas");

const addBtn = document.getElementById("add-btn");
const pickSpotPill = document.getElementById("pick-spot-pill");
const cancelPickBtn = document.getElementById("cancel-pick-btn");

const bottomBuilder = document.getElementById("bottom-builder");
const moveSpotBtn = document.getElementById("move-spot-btn");
const closeBuilderBtn = document.getElementById("close-builder-btn");

const dropZone = document.getElementById("drop-zone");
const imageInput = document.getElementById("image-input");
const dropEmpty = document.getElementById("drop-empty");
const dropPreviewWrap = document.getElementById("drop-preview-wrap");
const dropPreviewImg = document.getElementById("drop-preview-img");
const clearImageBtn = document.getElementById("clear-image-btn");
const promptInput = document.getElementById("prompt-input");
const sculptBtn = document.getElementById("sculpt-btn");
const formError = document.getElementById("form-error");

const buildingPill = document.getElementById("building-pill");
const buildingPillLabel = document.getElementById("building-pill-label");
const buildingPillSub = document.getElementById("building-pill-sub");
const readyGotoBtn = document.getElementById("ready-goto-btn");
const readyGotoLabel = document.getElementById("ready-goto-label");
const locateMineBtn = document.getElementById("locate-mine-btn");
const locateMineLabel = document.getElementById("locate-mine-label");

const hoverCard = document.getElementById("hover-card");
const hoverName = document.getElementById("hover-name");
const hoverFeed = document.getElementById("hover-feed");
const hoverStatus = document.getElementById("hover-status");
const weaveToast = document.getElementById("weave-toast");

const camPanBtn = document.getElementById("cam-pan-btn");
const camWalkBtn = document.getElementById("cam-walk-btn");
const recenterBtn = document.getElementById("recenter-btn");
const recenterCompass = document.getElementById("recenter-compass");
const adminBtn = document.getElementById("admin-btn");
const hubShellEl = document.getElementById("vaxur-hub-shell");
const hudHubBtn = document.getElementById("hud-hub-btn");
const hudMenuHubBtn = document.getElementById("hud-menu-hub-btn");
const adminViewEl = document.getElementById("vaxur-admin-view");
const zoneBarEl = document.getElementById("vaxur-zone-bar");
const zoneLoaderEl = document.getElementById("vaxur-zone-loader");
const serverGateEl = document.getElementById("vaxur-server-gate");
const meetOverlayEl = document.getElementById("vaxur-meet-overlay");
const linearStationEl = document.getElementById("vaxur-linear-station");
const avatarBtn = document.getElementById("avatar-btn");
const profileBtnImg = document.getElementById("profile-btn-img");
const profileBtnIcon = document.getElementById("profile-btn-icon");
const profileBtnLabel = document.getElementById("profile-btn-label");
const onlinePill = document.getElementById("online-pill");
const onlineCountEl = document.getElementById("online-count");
const interactPromptBtn = document.getElementById("interact-prompt");
const interactKeyEl = document.getElementById("interact-key");
const interactLabelEl = document.getElementById("interact-label");
const avatarDialog = document.getElementById("avatar-dialog");
const vaxurStationModal = document.getElementById("vaxur-station-modal");
const friendsBtn = document.getElementById("friends-btn");
const friendsBadge = document.getElementById("friends-badge");
const hudMenuWrap = document.getElementById("hud-menu-wrap");
const hudMenuBtn = document.getElementById("hud-menu-btn");
const hudMenuDropdown = document.getElementById("hud-menu-dropdown");
const hudMenuBadge = document.getElementById("hud-menu-badge");
const voiceDockEl = document.getElementById("vaxur-voice-dock");
const friendsDrawerEl = document.getElementById("vaxur-friends-drawer");
const deskPanelEl = document.getElementById("vaxur-desk-panel");
const loginGateEl = document.getElementById("vaxur-login-gate");
const tourOverlayEl = document.getElementById("vaxur-tour-overlay");
const chatWrapEl = document.getElementById("vaxur-chat-wrap");
const chatChannelLabelEl = document.getElementById("vx-chat-channel-label");
const chatToggleBtnEl = document.getElementById("vx-chat-toggle-btn");
const chatLogEl = document.getElementById("vx-chat-log");
const chatFormEl = document.getElementById("vx-chat-form");
const chatInputEl = document.getElementById("vx-chat-input");
const playerCardEl = document.getElementById("vaxur-player-card");
const npcDialogEl = document.getElementById("vaxur-npc-dialog");

let isStaticHostingMode = false;

const VAXUR_PILLAR_IDS = new Set([
  "c-vaxur-studio",
  "c-vaxur-ai",
  "c-vaxur-innova",
  "c-vaxur-numbers",
]);

const PILLAR_SLUG_BY_ID = {
  "c-vaxur-studio": "studio",
  "c-vaxur-ai": "ai",
  "c-vaxur-innova": "innova",
  "c-vaxur-numbers": "numbers",
};

const PILLAR_ID_BY_SLUG = {
  studio: "c-vaxur-studio",
  ai: "c-vaxur-ai",
  innova: "c-vaxur-innova",
  numbers: "c-vaxur-numbers",
};

// Clean VAXUR HUB exterior: Central Fountain + 4 Main HQ Pillars + 8 Future Plots + Campus Bus + Flying Ship/Castle ONLY
const ALLOWED_EXTERIOR_CREATION_IDS = new Set([
  "c-vaxur-central-fountain",
  "c-vaxur-studio",
  "c-vaxur-ai",
  "c-vaxur-innova",
  "c-vaxur-numbers",
  MEETING_HALL_ID,
  "c-vaxur-project-plot-01",
  "c-vaxur-project-plot-02",
  "c-vaxur-project-plot-03",
  "c-vaxur-project-plot-04",
  "c-vaxur-project-plot-05",
  "c-vaxur-project-plot-06",
  "c-vaxur-project-plot-07",
  "c-vaxur-project-plot-08",
  "comp-3227ab04", // Campus Bus / Shuttle
  "c-mvsrthgc-5fc49b", // Flying Ship / Castle (Orbital Cloud Datacentre)
]);

function filterAllowedCampusWorld(snapshot) {
  if (!snapshot || typeof snapshot !== "object") return snapshot;
  const creations = Array.isArray(snapshot.creations)
    ? snapshot.creations
        .filter((c) => c && ALLOWED_EXTERIOR_CREATION_IDS.has(c.id))
        .map((c) =>
          c.id === LINEAR_STATION_ID
            ? {
                ...c,
                name: "Estación GitHub",
                description:
                  "Estación orbital conectada a tus repositorios, issues y commits reales en GitHub (solo Workers y Admins).",
              }
            : c,
        )
    : [];
  // Keep only subtle landscape props (remove outer island decorative buildings/objects)
  const props = Array.isArray(snapshot.props)
    ? snapshot.props.filter((p) => {
        const k = String(p?.kind || "").toLowerCase();
        return k === "tree" || k === "pine" || k === "bush" || k === "flower" || k === "rock" || k === "lamp";
      })
    : [];
  return {
    ...snapshot,
    creations,
    props,
  };
}

const walkJoystick = document.getElementById("walk-joystick");
const walkJoystickKnob = document.getElementById("walk-joystick-knob");
const walkJoyUp = document.getElementById("walk-joy-up");
const walkJoyDown = document.getElementById("walk-joy-down");
const walkJoyLeft = document.getElementById("walk-joy-left");
const walkJoyRight = document.getElementById("walk-joy-right");
const mobileActionPad = document.getElementById("mobile-action-pad");
const mobileActionRow = document.getElementById("mobile-action-row");
const mobileJumpBtn = document.getElementById("mobile-jump-btn");
const mobileWaveBtn = document.getElementById("mobile-wave-btn");
const mobileExitRoomBtn = document.getElementById("mobile-exit-room-btn");

// UI states: "idle" | "picking" | "composing" | "building" | "ready" | "placed"
let uiState = "idle";
let myCreationId = null;
let readyCreation = null;
let worldData = null;
let selectedImageDataUrl = null;
let chosenSpot = null;
let toastTimer = null;

// Live multi-user build queue state
let activeJob = null;
let jobPollInterval = null;
let jobPollInFlight = false;

const VISITOR_STORAGE_KEY = "geminisland_visitor_token_v1";
let cachedVisitorToken = (() => {
  try {
    return typeof localStorage !== "undefined" ? localStorage.getItem(VISITOR_STORAGE_KEY) : null;
  } catch {
    return null;
  }
})();

const CLIENT_TIMEZONE = (() => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "";
  } catch {
    return "";
  }
})();

function storeVisitorToken(token) {
  if (typeof token !== "string" || !token.includes(".")) return;
  cachedVisitorToken = token;
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(VISITOR_STORAGE_KEY, token);
    }
  } catch {
    // Sandboxed iframes without storage access fall back to in-memory cachedVisitorToken
  }
}

function buildVisitorHeaders(extra = {}) {
  const headers = {
    accept: "application/json",
    ...extra,
  };
  if (cachedVisitorToken) {
    headers["x-meadow-visitor"] = cachedVisitorToken;
  }
  if (CLIENT_TIMEZONE) {
    headers["x-meadow-tz"] = CLIENT_TIMEZONE;
  }
  return headers;
}
async function buildAuthHeaders(extra = {}) {
  const headers = buildVisitorHeaders({ "x-meadow-client": "1", ...extra });
  try {
    const token = await getAuthIdToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  } catch {
    // unauthenticated: server will reject
  }
  return headers;
}

window.__geminIslandVisitorHeaders = buildVisitorHeaders;

async function parseJsonResponse(res) {
  if (!res) return null;
  const contentType = res.headers?.get?.("content-type") || "";
  if (contentType.toLowerCase().includes("application/json")) {
    try {
      return await res.json();
    } catch {
      return null;
    }
  }
  try {
    const text = (await res.text()).trim();
    if (!text || (!text.startsWith("{") && !text.startsWith("["))) {
      return null;
    }
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function showToast(text, durationMs = 4200) {
  if (!text || isOgCapture) return;
  weaveToast.textContent = text;
  weaveToast.hidden = false;
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    weaveToast.hidden = true;
  }, durationMs);
}

function renderActiveJobLabel() {
  if (buildingPillSub) {
    buildingPillSub.textContent = "Being built with Gemini 4 Hydrogen";
  }
  if (!activeJob) {
    buildingPillLabel.textContent = "Approving query…";
    return;
  }
  if (activeJob.status === "queued" && activeJob.position >= 1) {
    buildingPillLabel.textContent =
      activeJob.position === 1 ? "Next in queue…" : `Waiting in queue (#${activeJob.position})…`;
  } else if (activeJob.phase === "approving") {
    buildingPillLabel.textContent = "Approving query…";
  } else if (activeJob.phase === "reviewing") {
    buildingPillLabel.textContent = "Reviewing 3D model…";
  } else if (activeJob.phase === "refining") {
    buildingPillLabel.textContent = "Polishing details…";
  } else if (activeJob.phase === "placing") {
    buildingPillLabel.textContent = "Placing on island…";
  } else {
    buildingPillLabel.textContent = "Sculpting voxels…";
  }
}

function stopJobTracking() {
  activeJob = null;
  if (jobPollInterval) {
    clearInterval(jobPollInterval);
    jobPollInterval = null;
  }
}

let engine = null;
let characterBuilder = null;
let stationController = null;
let adminPanel = null;
let meetingRoom = null;
let linearStation = null;
let vaxurHub = null;
let mpClient = null;
let voiceManager = null;
let workspaceUI = null;
let presenceHeartbeatTimer = null;
let activeInteractionPrompt = null;
let lastAvatarDialogCloseMs = -1000;
let currentCamMode = "pan";
let sawTouchInput = false;
let joyPointerId = null;

let currentUser = null;
let currentProfile = null;
let userRolesMap = new Map();
let userModerationMap = new Map();
let kickExpiryTimer = null;
let unsubUserRoles = null;
let unsubLivePresenceMonitor = null;
let unsubConnectionLogs = null;
let livePresenceEntries = [];
let connectionLogEntries = [];
let activeServerConfig = getServerConfig();
let sessionAdmitted = false;
let serverGateReason = null; // null | "maintenance" | "capacity" | "kicked"
let lastBlockedLogReason = "";
let suppressRoutePush = false;
let initialRouteHydrated = false;
let lastKnownAuthorizedWorker = false;
const visitedRoomsForXp = new Set();

function isCurrentUserAdmin() {
  return isAdminUser(currentUser, currentProfile, userRolesMap);
}

function isCurrentUserWorkerOrAdmin() {
  return isWorkerOrAdminUser(currentUser, currentProfile, userRolesMap);
}

function denyVisitorAccess(targetName = "esta zona restringida") {
  showToast(
    `Acceso restringido · Solicita el rol WORKER a Dirección para acceder a ${targetName}.`,
    4000,
  );
}

function enforceVisitorRestrictions({ announce = false } = {}) {
  if (isCurrentUserWorkerOrAdmin()) return;
  linearStation?.close?.({ pushUrl: false });
  linearStation?.clearCache?.();
  meetingRoom?.close?.({ pushUrl: false });
  stationController?.close?.({ silentRoute: true });
  voiceManager?.leaveRoom?.(false);
  void workspaceUI?.handleSeatChange?.(null);
  if (engine?.isInsideBuilding?.()) {
    engine?.exitCurrentBuilding?.();
  }
  const path = String(window.location.pathname || "/").toLowerCase();
  if (
    path.startsWith("/studio") ||
    path.startsWith("/ai") ||
    path.startsWith("/innova") ||
    path.startsWith("/numbers") ||
    path.startsWith("/meet") ||
    path.startsWith("/linear") ||
    path.startsWith("/github")
  ) {
    pushCampusRoute("/", { replace: true });
  }
  if (announce) {
    showToast("Tu rol ha cambiado a Visitante · Acceso a edificios, Meet y Estación GitHub revocado.", 4200);
  }
}

const DIVISION_OFFICE_MAP = {
  studio: "c-vaxur-studio",
  ai: "c-vaxur-ai",
  innova: "c-vaxur-innova",
  numbers: "c-vaxur-numbers",
};

function canSitAtWorkDesk(seatTarget) {
  if (!seatTarget || (!seatTarget.isWorkDesk && !seatTarget.deskId)) {
    return { allowed: true };
  }
  if (!isCurrentUserWorkerOrAdmin()) {
    return {
      allowed: false,
      reason: "Acceso restringido · Solo Workers y Admins pueden usar puestos PC.",
    };
  }
  const officeId = seatTarget.officeId || engine?.getCurrentRoomId?.() || "";
  const overview = linearStation?.getOverview?.();
  if (overview?.ok && overview.configured) {
    // If there are open GitHub issues, require matching section for Workers
    if (linearStation?.hasAnyOpenIssues?.()) {
      if (linearStation?.hasPendingTaskForOffice?.(officeId)) {
        return { allowed: true };
      }
      if (isCurrentUserAdmin()) {
        showToast("Modo Admin · Sin issue abierto en GitHub para esta sección", 3000);
        return { allowed: true };
      }
      const officeLabel = OFFICE_NAMES[officeId] || "esta sección";
      return {
        allowed: false,
        reason: `No tienes issues abiertos en GitHub para ${officeLabel}. Consulta la Estación GitHub.`,
      };
    }
    // 0 open issues in GitHub right now: match worker's division (or allow Explorer/Admin)
    const workerDiv = String(currentProfile?.division || "").trim().toLowerCase();
    const assignedOffice = DIVISION_OFFICE_MAP[workerDiv] || "";
    if (!assignedOffice || assignedOffice === officeId || isCurrentUserAdmin()) {
      return { allowed: true };
    }
    return {
      allowed: false,
      reason: `Tu sección asignada es ${OFFICE_NAMES[assignedOffice] || workerDiv}. Siéntate en tu sección o abre un issue en GitHub.`,
    };
  }
  if (isCurrentUserAdmin()) {
    showToast("Modo Admin · Configura GITHUB_TOKEN en Secrets para conectar el PC con GitHub.", 3400);
    return { allowed: true };
  }
  return {
    allowed: false,
    reason:
      overview && !overview.configured
        ? "GitHub sin configurar (GITHUB_TOKEN). No se pueden cargar tus repositorios y tareas."
        : "Sincronizando tus repositorios de GitHub… Inténtalo en un segundo o abre la Estación GitHub.",
  };
}

function syncAdminButtonVisibility() {
  if (!adminBtn) return;
  adminBtn.hidden = isOgCapture || !isCurrentUserAdmin();
}

function computeTrueOnlineCount({ excludeSelf = false } = {}) {
  const myUid = currentUser?.uid || "";
  const activeUids = new Set();
  for (const entry of livePresenceEntries) {
    if (entry?.isOnline && entry.uid) {
      if (!excludeSelf || entry.uid !== myUid) {
        activeUids.add(entry.uid);
      }
    }
  }
  const dirRows = workspaceUI?.getDirectoryProfiles?.() || [];
  for (const u of dirRows) {
    if (u?.online && u.uid) {
      if (!excludeSelf || u.uid !== myUid) {
        activeUids.add(u.uid);
      }
    }
  }
  if (!excludeSelf && currentUser?.uid && !serverGateReason) {
    activeUids.add(currentUser.uid);
  }
  return activeUids.size;
}

function getActiveKickForUid(uid) {
  if (!uid || !userModerationMap) return null;
  const mod =
    typeof userModerationMap.get === "function"
      ? userModerationMap.get(uid)
      : userModerationMap[uid];
  if (!mod) return null;
  const untilMs = Number(mod.kickUntilMs) || 0;
  if (untilMs <= Date.now()) return null;
  return {
    kickUntilMs: untilMs,
    minsLeft: Math.max(1, Math.ceil((untilMs - Date.now()) / 60_000)),
    reason: mod.kickReason || "Expulsado temporalmente por un administrador.",
    kickedBy: mod.kickedBy || "",
  };
}

function renderServerGateOverlay(reason, onlineOthersCount, extra = null) {
  if (!serverGateEl) return;
  if (!reason || isOgCapture) {
    serverGateEl.hidden = true;
    serverGateEl.innerHTML = "";
    delete document.body.dataset.serverGate;
    return;
  }
  document.body.dataset.serverGate = "1";
  const cfg = activeServerConfig;
  const isMaint = reason === "maintenance";
  const isKicked = reason === "kicked";
  const kicker = isKicked
    ? "ACCESO RESTRINGIDO"
    : isMaint
      ? "MANTENIMIENTO ACTIVO"
      : "CONTROL DE AFORO";
  const title = isKicked
    ? "Has sido expulsado de VAXUR HUB"
    : isMaint
      ? "VAXUR HUB en mantenimiento"
      : "Campus al máximo de aforo";
  const subtitle = isKicked
    ? `${extra?.reason || "Expulsado temporalmente por un administrador."}${extra?.minsLeft ? ` · Podrás volver a entrar en ~${extra.minsLeft} min (o cuando un administrador te readmita).` : ""}`
    : isMaint
      ? cfg.maintenanceMessage
      : `En este momento hay ${onlineOthersCount} / ${cfg.maxOnlineUsers} usuarios activos en VAXUR HUB. Para proteger la estabilidad del servidor, el acceso está en espera hasta que se libere un hueco.`;

  serverGateEl.innerHTML = `
    <div class="vx-brut-frame">
      <div class="vx-brut-main">
        <p class="vx-brut-meta">${escapeChatHtml(kicker)}</p>
        <h1 class="vx-brut-heading">${escapeChatHtml(title)}</h1>
        <p class="vx-brut-sub">${escapeChatHtml(subtitle)}</p>
        <div class="vx-brut-row-actions">
          <button type="button" class="vx-brut-btn is-primary" data-sg-action="retry">Reintentar</button>
          <button type="button" class="vx-brut-btn" data-sg-action="signout">Cerrar sesión</button>
        </div>
      </div>
      <div class="vx-brut-foot">
        <span>vaxur.es</span>
      </div>
    </div>
  `;
  serverGateEl.hidden = false;
}

let pendingWorldEntry = null;

function completeAuthenticatedWorldEntry(entry) {
  if (!entry || !entry.user || !entry.profile) return;
  const { user, profile, error } = entry;
  const path = String(window.location.pathname || "/");
  const isMeetInvitePath = Boolean(path.startsWith("/meet"));
  if (!hasCompletedOnboarding(user.uid) && !isMeetInvitePath) {
    onboardingTour.startOnboardingForProfile(user, profile);
  } else {
    onboardingTour.enterDirectlyAsReturningUser(user, profile);
    if (!initialRouteHydrated) {
      initialRouteHydrated = true;
      if (path && path !== "/") {
        applyRouteFromLocation(path, window.location.search);
      } else {
        vaxurHub?.open?.({ view: "home", pushUrl: false });
      }
    } else if (!isMeetInvitePath && !vaxurHub?.isOpen?.() && path === "/") {
      vaxurHub?.open?.({ view: "home", pushUrl: false });
    }
    if (chatWrapEl) {
      chatWrapEl.hidden =
        isMeetInvitePath ||
        Boolean(vaxurHub?.isOpen?.()) ||
        Boolean(linearStation?.isOpen?.()) ||
        Boolean(adminPanel?.isOpen?.());
    }
    if (error) {
      showToast("Conectado con Google · sincronización Firestore pendiente", 3600);
    } else if (isCurrentUserAdmin() && activeServerConfig.maintenanceMode) {
      showToast("Modo mantenimiento ACTIVO · Acceso exclusivo de administrador", 4000);
    }
  }
}

function evaluateServerAccessGate({ logBlock = true } = {}) {
  if (kickExpiryTimer) {
    clearTimeout(kickExpiryTimer);
    kickExpiryTimer = null;
  }

  if (isOgCapture || !currentUser || !currentProfile) {
    serverGateReason = null;
    pendingWorldEntry = null;
    renderServerGateOverlay(null, 0);
    mpClient?.setTrafficGateBlocked?.(false);
    return;
  }

  // Administrators always bypass maintenance mode, kicks, and capacity caps
  if (isCurrentUserAdmin()) {
    serverGateReason = null;
    sessionAdmitted = true;
    lastBlockedLogReason = "";
    renderServerGateOverlay(null, 0);
    mpClient?.setTrafficGateBlocked?.(false);
    if (pendingWorldEntry) {
      const entry = pendingWorldEntry;
      pendingWorldEntry = null;
      completeAuthenticatedWorldEntry(entry);
    }
    return;
  }

  const activeKick = getActiveKickForUid(currentUser.uid);
  if (activeKick) {
    serverGateReason = "kicked";
    sessionAdmitted = false;
    mpClient?.setTrafficGateBlocked?.(true);
    void mpClient?.markOfflineGracefully?.();
    voiceManager?.leaveRoom?.(false);
    meetingRoom?.close?.({ pushUrl: false });
    if (chatWrapEl) chatWrapEl.hidden = true;
    renderServerGateOverlay("kicked", 0, activeKick);
    const msLeft = Math.max(1200, Math.min(2_147_000_000, activeKick.kickUntilMs - Date.now() + 500));
    kickExpiryTimer = setTimeout(() => {
      kickExpiryTimer = null;
      evaluateServerAccessGate({ logBlock: false });
    }, msLeft);
    return;
  }

  const cfg = activeServerConfig;
  const othersOnline = computeTrueOnlineCount({ excludeSelf: true });

  if (cfg.maintenanceMode) {
    serverGateReason = "maintenance";
    sessionAdmitted = false;
    mpClient?.setTrafficGateBlocked?.(true);
    voiceManager?.leaveRoom?.(false);
    meetingRoom?.close?.({ pushUrl: false });
    if (chatWrapEl) chatWrapEl.hidden = true;
    renderServerGateOverlay("maintenance", othersOnline);
    if (logBlock && lastBlockedLogReason !== "maintenance") {
      lastBlockedLogReason = "maintenance";
      void recordConnectionEvent({
        profile: currentProfile,
        event: "blocked_maintenance",
        room: "",
        onlineCount: othersOnline,
      });
    }
    return;
  }

  if (!sessionAdmitted && othersOnline >= cfg.maxOnlineUsers) {
    serverGateReason = "capacity";
    mpClient?.setTrafficGateBlocked?.(true);
    voiceManager?.leaveRoom?.(false);
    meetingRoom?.close?.({ pushUrl: false });
    if (chatWrapEl) chatWrapEl.hidden = true;
    renderServerGateOverlay("capacity", othersOnline);
    if (logBlock && lastBlockedLogReason !== "capacity") {
      lastBlockedLogReason = "capacity";
      void recordConnectionEvent({
        profile: currentProfile,
        event: "blocked_capacity",
        room: "",
        onlineCount: othersOnline,
      });
    }
    return;
  }

  const wasBlocked = Boolean(serverGateReason);
  serverGateReason = null;
  sessionAdmitted = true;
  lastBlockedLogReason = "";
  renderServerGateOverlay(null, othersOnline);
  mpClient?.setTrafficGateBlocked?.(false);
  if (pendingWorldEntry) {
    const entry = pendingWorldEntry;
    pendingWorldEntry = null;
    completeAuthenticatedWorldEntry(entry);
  } else if (wasBlocked && chatWrapEl && hasCompletedOnboarding(currentUser.uid)) {
    chatWrapEl.hidden = false;
  }
  if (wasBlocked) {
    showToast("Acceso habilitado · Conectado a VAXUR HUB", 2800);
    void updateLivePresence(currentProfile, {
      online: true,
      currentRoomId: engine?.getCurrentRoomId?.() || "",
    });
    void recordConnectionEvent({
      profile: currentProfile,
      event: "join",
      room: engine?.getCurrentRoomId?.() || "",
      onlineCount: computeTrueOnlineCount(),
    });
  }
}

serverGateEl?.addEventListener("click", async (ev) => {
  const btn = ev.target.closest("[data-sg-action]");
  if (!btn) return;
  const act = btn.dataset.sgAction;
  if (act === "retry") {
    activeServerConfig = await refreshServerConfigFromCloud();
    mpClient?.setServerControlPolicy?.(activeServerConfig);
    evaluateServerAccessGate({ logBlock: false });
    if (serverGateReason) {
      showToast(
        serverGateReason === "kicked"
          ? "Tu expulsión temporal sigue activa"
          : serverGateReason === "maintenance"
            ? "El modo mantenimiento sigue activo"
            : "Aforo completo por ahora · Te avisaremos al liberarse un hueco",
        2600,
      );
    }
  } else if (act === "signout") {
    try {
      await signOutUser();
    } catch {
      // ignore
    }
  }
});

function syncAdminTelemetrySubscriptions() {
  const shouldSub =
    !isOgCapture &&
    Boolean(currentUser) &&
    isCurrentUserAdmin() &&
    Boolean(adminPanel?.isOpen?.());
  if (!shouldSub) {
    if (unsubConnectionLogs) {
      unsubConnectionLogs();
      unsubConnectionLogs = null;
    }
    if (unsubLivePresenceMonitor) {
      unsubLivePresenceMonitor();
      unsubLivePresenceMonitor = null;
    }
    connectionLogEntries = [];
    livePresenceEntries = [];
    return;
  }
  if (!unsubConnectionLogs) {
    unsubConnectionLogs = subscribeConnectionLogs(
      (logs) => {
        connectionLogEntries = logs;
        adminPanel?.refresh?.();
      },
      () => {
        // Non-fatal if rules not deployed yet
      },
    );
  }
  if (!unsubLivePresenceMonitor) {
    unsubLivePresenceMonitor = subscribeLivePresenceMonitor((entries) => {
      livePresenceEntries = entries || [];
      evaluateServerAccessGate({ logBlock: true });
      updateOnlinePill(computeTrueOnlineCount());
      adminPanel?.refresh?.();
    });
  }
}

const GENERAL_CHAT_AUTO_PURGE_KEY = "vaxur_hq_general_chat_last_purge_ms";
function maybeAutoPurgeGeneralChat(retentionDays = 7) {
  if (!currentUser || isOgCapture) return;
  try {
    const lastMs = Number(localStorage.getItem(GENERAL_CHAT_AUTO_PURGE_KEY) || "0");
    if (Date.now() - lastMs < 30 * 60_000) return;
    localStorage.setItem(GENERAL_CHAT_AUTO_PURGE_KEY, String(Date.now()));
  } catch {
    // proceed anyway
  }
  void purgeExpiredGeneralChatMessages(retentionDays);
}

function pushCampusRoute(path, { replace = false } = {}) {
  if (isOgCapture || suppressRoutePush || typeof window === "undefined") return;
  const clean = typeof path === "string" && path.startsWith("/") ? path : "/";
  const current = (window.location.pathname || "/") + (window.location.search || "");
  if (current === clean) return;
  try {
    if (replace) {
      window.history.replaceState({ vaxurPath: clean }, "", clean);
    } else {
      window.history.pushState({ vaxurPath: clean }, "", clean);
    }
  } catch {
    // Sandboxed frames may block pushState
  }
}

function syncAvatarSwatchDot() {
  // Swatch dot removed for minimalist HUD
}

function formatDivisionRole(division) {
  const raw = String(division || "").trim();
  if (!raw || raw === "Explorer") return "HQ";
  return raw.toUpperCase();
}

function syncProfileButtonUI(profile) {
  if (profile && profile.photoURL && profileBtnImg) {
    profileBtnImg.src = profile.photoURL;
    profileBtnImg.hidden = false;
    profileBtnImg.removeAttribute("hidden");
    if (profileBtnIcon) {
      profileBtnIcon.setAttribute("hidden", "");
      profileBtnIcon.style.display = "none";
    }
  } else {
    if (profileBtnImg) {
      profileBtnImg.hidden = true;
      profileBtnImg.setAttribute("hidden", "");
    }
    if (profileBtnIcon) {
      profileBtnIcon.removeAttribute("hidden");
      profileBtnIcon.style.display = "";
    }
  }
  if (profileBtnLabel) {
    const shortName = profile?.appearance?.name || profile?.displayName || "Perfil";
    profileBtnLabel.textContent = shortName.slice(0, 18);
  }
  syncAdminButtonVisibility();
  syncAdminTelemetrySubscriptions();
}

function syncWalkPerspectiveUI() {
  // 1st-person view removed: walking is strictly 3rd-person always
}

async function rewardExplorationXp(amount) {
  if (!currentUser || !currentProfile) return;
  try {
    const updated = await grantExplorerXp(currentProfile, amount);
    currentProfile = updated;
    characterBuilder?.setProfile?.(currentProfile);
    syncProfileButtonUI(currentProfile);
  } catch {
    // Non-blocking background activity persistence
  }
}

function updateOnlinePill(count) {
  if (!onlinePill) return;
  const computed = currentUser ? computeTrueOnlineCount() : count;
  const eff = Math.max(
    typeof computed === "number" && Number.isFinite(computed) ? computed : 0,
    typeof count === "number" && Number.isFinite(count) ? count : 0,
  );
  if (isOgCapture || eff < 1) {
    onlinePill.hidden = true;
    return;
  }
  const clean = Math.max(1, Math.trunc(eff));
  if (onlineCountEl) {
    onlineCountEl.textContent = String(clean);
  }
  onlinePill.title = isCurrentUserAdmin()
    ? `${clean} en línea ahora · Pulsa para abrir Servidor`
    : `${clean} en línea ahora · Pulsa para ver Equipo`;
  onlinePill.hidden = false;
}

onlinePill?.addEventListener("click", () => {
  if (isOgCapture) return;
  onlinePill.blur();
  if (isCurrentUserAdmin()) {
    hoverCard.hidden = true;
    resetWalkJoystick();
    closePlayerInteractionCard();
    engine?.releaseWalkPointerLock?.();
    stationController?.close?.({ silentRoute: true });
    adminPanel?.open?.({ tab: "server", pushUrl: true });
  } else {
    friendsBtn?.click?.();
  }
});

function isMobileWalkViewport() {
  if (sawTouchInput) return true;
  if (window.matchMedia?.("(pointer: coarse)")?.matches) return true;
  return window.innerWidth <= 820 || window.innerHeight <= 520;
}

function syncResponsiveViewportFlags() {
  const isMobileLandscape = window.innerHeight <= 540 && window.innerWidth > window.innerHeight;
  if (isMobileLandscape) {
    document.body.dataset.mobileLandscape = "1";
  } else {
    delete document.body.dataset.mobileLandscape;
  }
}

function resetWalkJoystick() {
  joyPointerId = null;
  walkJoystick?.classList.remove("is-active");
  walkJoystickKnob?.setAttribute("transform", "translate(0 0)");
  walkJoyUp?.classList.remove("is-lit");
  walkJoyDown?.classList.remove("is-lit");
  walkJoyLeft?.classList.remove("is-lit");
  walkJoyRight?.classList.remove("is-lit");
  engine?.setJoystickInput(0, 0);
}

function syncWalkJoystickVisibility() {
  syncResponsiveViewportFlags();
  const hubOpen = Boolean(vaxurHub?.isOpen?.());
  const isMobile = !isOgCapture && !hubOpen && isMobileWalkViewport();
  const showWalkMobile = isMobile && currentCamMode === "walk";
  const insideRoom = !isOgCapture && !hubOpen && Boolean(engine?.isInsideBuilding?.());
  const hasExitPrompt = insideRoom && activeInteractionPrompt?.kind === "exit_building";
  const showExitBtn = insideRoom && !hasExitPrompt;

  if (walkJoystick) {
    walkJoystick.hidden = !isMobile;
  }
  if (mobileActionRow) {
    mobileActionRow.hidden = !showWalkMobile;
  }
  if (mobileExitRoomBtn) {
    mobileExitRoomBtn.hidden = !showExitBtn;
  }
  if (mobileActionPad) {
    mobileActionPad.hidden = !showWalkMobile && !showExitBtn;
  }
  if (isMobile) {
    document.body.dataset.mobileJoystick = "1";
  } else {
    delete document.body.dataset.mobileJoystick;
    resetWalkJoystick();
  }
  if (showWalkMobile) {
    document.body.dataset.walkMobile = "1";
  } else {
    delete document.body.dataset.walkMobile;
  }
}

function syncCameraModeUI(mode) {
  const normalized = mode === "walk" ? "walk" : "pan";
  currentCamMode = normalized;
  const isExplore = normalized !== "walk";
  const isWalk = normalized === "walk";
  if (camPanBtn) {
    camPanBtn.classList.toggle("is-active", isExplore);
    camPanBtn.setAttribute("aria-pressed", isExplore ? "true" : "false");
  }
  if (camWalkBtn) {
    camWalkBtn.classList.toggle("is-active", isWalk);
    camWalkBtn.setAttribute("aria-pressed", isWalk ? "true" : "false");
  }
  syncWalkJoystickVisibility();
  syncWalkPerspectiveUI("third");
}

const demoClickTimers = new WeakMap();

function triggerCameraButtonClickFX(mode) {
  const normalized = mode === "walk" ? "walk" : "pan";
  syncCameraModeUI(normalized);
  const btn = normalized === "walk" ? camWalkBtn : camPanBtn;
  if (!btn || isOgCapture) return;
  const prevTimer = demoClickTimers.get(btn);
  if (prevTimer) clearTimeout(prevTimer);
  btn.classList.remove("is-demo-click");
  void btn.offsetWidth;
  btn.classList.add("is-demo-click");
  demoClickTimers.set(
    btn,
    setTimeout(() => {
      btn.classList.remove("is-demo-click");
    }, 740),
  );
}

const lastIncidentSentByVehicle = new Map();

async function reportTrafficIncidentToObserver(incident) {
  if (isOgCapture || !incident || typeof incident.vehicleId !== "string") return;
  const nowMs = Date.now();
  const prevMs = lastIncidentSentByVehicle.get(incident.vehicleId) || 0;
  if (nowMs - prevMs < 25_000) return;
  lastIncidentSentByVehicle.set(incident.vehicleId, nowMs);
  try {
    if (!currentUser) return;
    await fetch("/api/traffic-incident", {
      method: "POST",
      headers: await buildAuthHeaders({
        "content-type": "application/json",
        "x-meadow-client": "1",
      }),
      body: JSON.stringify({
        vehicleId: incident.vehicleId,
        peerVehicleId: incident.peerVehicleId || null,
        x: incident.x,
        z: incident.z,
        reason: incident.reason || "self_restored",
      }),
    });
  } catch {
    // Ignore transient network errors during background telemetry
  }
}

function instantiateEngine(createMeadowWorldEngine) {
engine = createMeadowWorldEngine(
  worldCanvas,
  {
    onHoverRemotePlayer(peer, clientX, clientY) {
      if (
        !peer ||
        uiState === "picking" ||
        isOgCapture ||
        (activeInteractionPrompt && engine?.isFirstPerson?.())
      ) {
        if (!peer) hoverCard.hidden = true;
        return;
      }
      hoverName.textContent = peer.name || "Miembro HUB";
      hoverFeed.textContent = peer.isOffline
        ? `OFFLINE · ${formatDivisionRole(peer.division)} · Última posición`
        : `${formatDivisionRole(peer.division)} · Equipo VAXUR HUB`;
      hoverFeed.hidden = false;
      hoverStatus.textContent = peer.isOffline
        ? "Desconectado aquí · Clic para ver ficha o enviar mensaje"
        : "Clic para ver ficha o conectar";
      hoverCard.style.left = `${clientX}px`;
      hoverCard.style.top = `${clientY}px`;
      hoverCard.hidden = false;
    },
    onSelectRemotePlayer(peer) {
      if (!peer || isOgCapture) return;
      hoverCard.hidden = true;
      resetWalkJoystick();
      openPlayerInteractionCard(peer);
    },
    onHoverCreation(creation, clientX, clientY, reading) {
      if (
        !creation ||
        uiState === "picking" ||
        isOgCapture ||
        (activeInteractionPrompt && engine?.isFirstPerson?.())
      ) {
        hoverCard.hidden = true;
        return;
      }
      hoverName.textContent = creation.name;
      if (reading?.summary) {
        hoverFeed.textContent = reading.summary;
        hoverFeed.hidden = false;
      } else {
        hoverFeed.hidden = true;
      }
      hoverStatus.textContent = creation.description || creation.behavior?.statusLine || "";
      hoverCard.style.left = `${clientX}px`;
      hoverCard.style.top = `${clientY}px`;
      hoverCard.hidden = false;
    },
    canAccessRestrictedCampus() {
      return isCurrentUserWorkerOrAdmin();
    },
    canSitAtSeat(seatTarget) {
      return canSitAtWorkDesk(seatTarget);
    },
    onRestrictedAccessDenied() {
      denyVisitorAccess("los edificios, VAXUR Meet y Estación GitHub");
    },
    onSeatBlocked(reason) {
      if (reason) showToast(reason, 4000);
    },
    onOpenLinearStation() {
      openLinearStation({ pushUrl: true });
    },
    onSelectCreation(creation, reading) {
      if (!creation || isOgCapture) return;
      if (creation.id === "c-vaxur-central-fountain") {
        hoverCard.hidden = true;
        resetWalkJoystick();
        stationController?.openFountainPortal?.();
        return;
      }
      if (creation.id === LINEAR_STATION_ID) {
        hoverCard.hidden = true;
        resetWalkJoystick();
        openLinearStation({ pushUrl: true });
        return;
      }
      if (creation.id === MEETING_HALL_ID) {
        hoverCard.hidden = true;
        resetWalkJoystick();
        openMeetingHall();
        return;
      }
      if (VAXUR_PILLAR_IDS.has(creation.id)) {
        hoverCard.hidden = true;
        resetWalkJoystick();
        engine?.releaseWalkPointerLock?.();
        if (!isCurrentUserWorkerOrAdmin()) {
          denyVisitorAccess(creation.name || "los edificios de VAXUR HUB");
          return;
        }
        stationController?.openPillarPortal?.(creation.id);
        return;
      }
      if (typeof creation.id === "string" && creation.id.startsWith("c-vaxur-project-plot-")) {
        hoverCard.hidden = true;
        resetWalkJoystick();
        stationController?.openProjectPlot?.(creation);
        return;
      }
      const baseDesc = creation.description || creation.behavior?.statusLine || "";
      const detail = reading?.summary
        ? baseDesc
          ? `${reading.summary} · ${baseDesc}`
          : reading.summary
        : baseDesc;
      showToast(detail ? `${creation.name} — ${detail}` : creation.name);
    },
    onInteractiveEvent(_creation, message) {
      if (!message || isOgCapture) return;
      showToast(message);
    },
    onPickGroundSpot(x, z) {
      chosenSpot = { x, z };
      uiState = "composing";
      syncDockUI();
      if (window.innerWidth > 640 && promptInput) {
        promptInput.focus({ preventScroll: true });
      }
    },
    onAutoNudgeSpot(x, z) {
      if (chosenSpot) {
        chosenSpot = { x, z };
      }
    },
    onDragModeChange(mode) {
      syncCameraModeUI(mode);
    },
    onWalkPerspectiveChange(pref) {
      syncWalkPerspectiveUI(pref);
      if (currentProfile) {
        currentProfile = { ...currentProfile, cameraViewPref: pref };
        characterBuilder?.setProfile?.(currentProfile);
        void saveUserProfile(currentProfile, { cameraViewPref: pref }).catch(() => {});
      }
      showToast(pref === "third" ? "Vista en 3ª persona" : "Vista en 1ª persona", 1800);
    },
    onIntroDemoStep(mode) {
      triggerCameraButtonClickFX(mode);
    },
    onCameraChange(camState) {
      if (recenterCompass && typeof camState?.azDeltaFromHome === "number") {
        const deg = ((camState.azDeltaFromHome * 180) / Math.PI).toFixed(1);
        recenterCompass.setAttribute("transform", `rotate(${deg} 12 12)`);
      }
    },
    onInteractionPromptChange(promptInfo) {
      activeInteractionPrompt = promptInfo || null;
      if (!interactPromptBtn) return;
      if (!promptInfo || isOgCapture) {
        interactPromptBtn.hidden = true;
        syncWalkJoystickVisibility();
        return;
      }
      if (interactKeyEl) {
        interactKeyEl.textContent = promptInfo.keyHint || "E";
      }
      if (interactLabelEl) {
        interactLabelEl.textContent = promptInfo.label || "Interact";
      }
      interactPromptBtn.hidden = false;
      syncWalkJoystickVisibility();
      if (engine?.isFirstPerson?.()) {
        hoverCard.hidden = true;
      }
    },
    onLocalEmote(kind) {
      mpClient?.sendEmote(kind);
    },
    onOpenStationPanel(payload) {
      if (!payload || isOgCapture) return;
      hoverCard.hidden = true;
      resetWalkJoystick();
      stationController?.open(payload.buildingId, payload.stationId);
    },
    onOpenFountainPortal() {
      if (isOgCapture) return;
      hoverCard.hidden = true;
      resetWalkJoystick();
      engine?.releaseWalkPointerLock?.();
      stationController?.openFountainPortal?.();
    },
    onOpenProjectPlot(creation) {
      if (!creation || isOgCapture) return;
      hoverCard.hidden = true;
      resetWalkJoystick();
      engine?.releaseWalkPointerLock?.();
      stationController?.openProjectPlot?.(creation);
    },
    onTalkToNpc(npc) {
      if (!npc || isOgCapture) return;
      hoverCard.hidden = true;
      resetWalkJoystick();
      engine?.releaseWalkPointerLock?.();
      openNpcDialog(npc);
    },
    onOpenMeetingHall() {
      openMeetingHall();
    },
    onAutoEnterBuilding(buildingId) {
      if (!buildingId || isOgCapture) return;
      if (buildingId === MEETING_HALL_ID) {
        openMeetingHall();
        return;
      }
      void navigateToCampusZone(buildingId, { pushUrl: true });
    },
    onInteriorChange(roomInfo) {
      hoverCard.hidden = true;
      mpClient?.forcePoseSync();
      if (roomInfo) {
        document.body.dataset.inInterior = "1";
        syncWalkJoystickVisibility();
        if (uiState === "picking" || uiState === "composing") {
          hideError();
          chosenSpot = null;
          uiState = "idle";
          syncDockUI();
        }
        const slug = PILLAR_SLUG_BY_ID[roomInfo.roomId];
        if (slug && !adminPanel?.isOpen?.()) {
          pushCampusRoute(`/${slug}`);
        }
        renderActiveZoneBar(roomInfo.roomId || null);
        if (roomInfo.roomId && !visitedRoomsForXp.has(roomInfo.roomId)) {
          visitedRoomsForXp.add(roomInfo.roomId);
          void rewardExplorationXp(25, roomInfo.name || "Exploración");
        }
        workspaceUI?.setOfficeContext?.(roomInfo.roomId);
        syncActiveChatRoom(roomInfo.roomId || "global");
        void voiceManager?.joinRoom?.(roomInfo.roomId, roomInfo.name, { hubMode: false });
        if (currentProfile) {
          void updateLivePresence(currentProfile, {
            online: true,
            currentRoomId: roomInfo.roomId || "",
          });
          void recordConnectionEvent({
            profile: currentProfile,
            event: "room_change",
            room: roomInfo.roomId || "",
            onlineCount: computeTrueOnlineCount(),
          });
        }
      } else {
        delete document.body.dataset.inInterior;
        syncWalkJoystickVisibility();
        stationController?.close?.({ silentRoute: true });
        renderActiveZoneBar(null);
        if (!adminPanel?.isOpen?.()) {
          pushCampusRoute("/");
        }
        voiceManager?.leaveRoom?.(false);
        void workspaceUI?.handleSeatChange?.(null);
        workspaceUI?.setOfficeContext?.(null);
        syncActiveChatRoom("global");
        if (currentProfile) {
          void updateLivePresence(currentProfile, {
            online: true,
            currentRoomId: "",
            currentDeskId: "",
            activeTaskId: "",
            activeTaskKey: "",
            activeTaskTitle: "",
            activeTaskSource: "",
            workingSinceMs: 0,
          });
          void recordConnectionEvent({
            profile: currentProfile,
            event: "room_change",
            room: "",
            onlineCount: computeTrueOnlineCount(),
          });
        }
      }
    },
    onSeatChange(seatPose) {
      void workspaceUI?.handleSeatChange?.(seatPose);
      if (seatPose?.routePath && !adminPanel?.isOpen?.()) {
        pushCampusRoute(seatPose.routePath);
      } else if (!seatPose && !adminPanel?.isOpen?.()) {
        const roomId = engine?.getCurrentRoomId?.();
        const slug = roomId ? PILLAR_SLUG_BY_ID[roomId] : null;
        pushCampusRoute(slug ? `/${slug}` : "/");
      }
    },
    onTrafficIncident(incident) {
      void reportTrafficIncidentToObserver(incident);
    },
  },
  { ogMode: isOgCapture, deferIntro: !isOgCapture },
);

window.__geminIslandCam = () => engine?.getCameraState?.();
window.__geminIslandEngine = engine;
}


interactPromptBtn?.addEventListener("click", (e) => {
  e.stopPropagation();
  engine?.triggerActiveInteraction?.();
  interactPromptBtn.blur();
});

let onboardingTour = null;

characterBuilder = createCharacterBuilderController({
  dialogEl: avatarDialog,
  onChange(app) {
    engine?.setLocalAppearance?.(app);
    syncAvatarSwatchDot(app);
  },
  async onSave(app, profilePatch) {
    engine?.setLocalAppearance?.(app);
    syncAvatarSwatchDot(app);
    mpClient?.sendProfile(app);
    if (currentUser && currentProfile && profilePatch) {
      try {
        currentProfile = await saveUserProfile(currentProfile, profilePatch);
        characterBuilder?.setProfile?.(currentProfile);
        syncProfileButtonUI(currentProfile);
        vaxurHub?.notifyExternalStateChange?.();
        showToast("Perfil guardado en tu cuenta de Google", 2600);
      } catch {
        showToast("Perfil guardado localmente (revisa conexión a Firebase)", 3400);
      }
    }
  },
  onCameraViewChange() {
    engine?.setWalkPerspective?.("third");
  },
  onSolarPrefChange() {},
  async onReplayTour() {
    if (!(await ensureVirtualWorldLoaded())) return;
    if (engine?.isInsideBuilding?.()) {
      engine?.exitCurrentBuilding?.();
    }
    if (engine?.isFirstPerson?.()) {
      engine?.setDragMode?.("pan");
    }
    onboardingTour?.startPlanetTour?.(0);
  },
  async onSignOut() {
    try {
      voiceManager?.leaveRoom?.(false);
      await workspaceUI?.finalizeActiveSession?.();
      if (currentProfile) {
        const roomNow = engine?.getCurrentRoomId?.() || "";
        await Promise.allSettled([
          mpClient?.markOfflineGracefully?.(),
          recordConnectionEvent({
            profile: currentProfile,
            event: "leave",
            room: roomNow,
            onlineCount: Math.max(0, computeTrueOnlineCount({ excludeSelf: true })),
          }),
          updateLivePresence(currentProfile, {
            online: false,
            currentRoomId: roomNow,
            currentDeskId: "",
            activeTaskId: "",
            activeTaskKey: "",
            activeTaskTitle: "",
            activeTaskSource: "",
            workingSinceMs: 0,
          }),
        ]);
      }
      await signOutUser();
      showToast("Sesión cerrada", 2400);
    } catch {
      showToast("No se pudo cerrar sesión ahora mismo", 3000);
    }
  },
  getActiveWork: () => workspaceUI?.getCurrentWorkSummary?.() || null,
});

voiceManager = createOfficeVoiceManager({
  canUseVoice: () => isCurrentUserWorkerOrAdmin(),
  sendVoiceSignal: (payload) => mpClient?.sendVoiceSignal?.(payload),
  sendVoiceState: (payload) => mpClient?.sendVoiceState?.(payload),
  getSelfId: () => mpClient?.getSelfId?.(),
  getSelfName: () =>
    currentProfile?.appearance?.name ||
    currentProfile?.displayName ||
    engine?.getLocalAppearance?.()?.name ||
    "Tú",
  getPeerProximity: (peerId) => engine?.getRemotePeerProximity?.(peerId) || null,
  isHubOpen: () => Boolean(vaxurHub?.isOpen?.()),
  onVoiceRoomChange: (roomId, meta = {}) => {
    mpClient?.setActiveVoiceRoom?.(roomId || null);
    if (!currentProfile) return;
    const physicalRoom = engine?.getCurrentRoomId?.() || "";
    if (roomId && meta?.connected) {
      const voiceTag = meta.screenSharing ? `voice:${roomId}:screen` : `voice:${roomId}`;
      const patch = {
        online: true,
        currentRoomId: physicalRoom || roomId,
      };
      if (!physicalRoom) {
        patch.currentDeskId = voiceTag;
      }
      void updateLivePresence(currentProfile, patch);
    } else if (!physicalRoom) {
      void updateLivePresence(currentProfile, {
        online: true,
        currentRoomId: "",
        currentDeskId: "",
      });
    }
  },
  onStateChange: (snapshot) => {
    workspaceUI?.handleVoiceSnapshot?.(snapshot);
    vaxurHub?.handleVoiceSnapshot?.(snapshot);
  },
  onPeerVoiceState: (peerId, state) => {
    engine?.setRemotePlayerVoiceState?.(peerId, state);
  },
});

let zoneTransitionInFlight = false;

let activeNpcDialogData = null;

let lastUiPhoneBusy = false;
function syncPlayerPhoneState() {
  const activeTag = document.activeElement?.tagName?.toUpperCase() || "";
  const isTypingField = activeTag === "INPUT" || activeTag === "TEXTAREA" || activeTag === "SELECT";
  const isAnyMenuOrModalOpen =
    Boolean(hudMenuDropdown && !hudMenuDropdown.hidden) ||
    Boolean(npcDialogEl && !npcDialogEl.hidden) ||
    Boolean(selectedRemotePeer) ||
    document.body?.dataset?.hubOpen === "1" ||
    document.body?.dataset?.stationOpen === "1" ||
    document.body?.dataset?.adminOpen === "1" ||
    document.body?.dataset?.linearOpen === "1" ||
    Boolean(document.querySelector("dialog[open]"));
  const nextBusy = Boolean(
    !isOgCapture &&
      document.body?.dataset?.loginGate !== "1" &&
      (isTypingField || isAnyMenuOrModalOpen),
  );
  if (nextBusy !== lastUiPhoneBusy) {
    lastUiPhoneBusy = nextBusy;
    engine?.setUiBusyPhone?.(nextBusy);
  }
}

window.addEventListener("focusin", syncPlayerPhoneState, true);
window.addEventListener("focusout", () => setTimeout(syncPlayerPhoneState, 0), true);
window.addEventListener("click", () => setTimeout(syncPlayerPhoneState, 0), true);
setInterval(syncPlayerPhoneState, 260);

function closeNpcDialog() {
  activeNpcDialogData = null;
  if (npcDialogEl) {
    npcDialogEl.hidden = true;
    npcDialogEl.innerHTML = "";
  }
  syncPlayerPhoneState();
}

function openNpcDialog(npc) {
  if (!npcDialogEl || !npc) return;
  closePlayerInteractionCard();
  setHudMenuOpen(false);
  activeNpcDialogData = npc;

  const isInterior = npc.location === "interior";
  const rooms = Array.isArray(npc.roomDestinations)
    ? npc.roomDestinations
    : engine?.getActiveRoomDestinations?.() || [];

  const allBuildings = [
    { id: "c-vaxur-studio", label: "VAXUR Studio" },
    { id: "c-vaxur-ai", label: "VAXUR AI" },
    { id: "c-vaxur-innova", label: "VAXUR Innova" },
    { id: "c-vaxur-numbers", label: "VAXUR Numbers" },
  ];

  const introBubbles =
    Array.isArray(npc.introBubbles) && npc.introBubbles.length
      ? npc.introBubbles.slice(0, 4)
      : [
          npc.greeting || `¡Hola! Soy ${npc.name || "tu guía"} en VAXUR HUB.`,
          "Puedo orientarte sobre mi zona y las salas disponibles.",
          "¿Tienes alguna duda o prefieres seguir explorando?",
        ];

  let phase = "intro"; // "intro" | "choice" | "chat"
  let bubbleQueue = [...introBubbles];
  let bubbleIdx = 0;
  let lastUserQuestion = "";
  let isThinking = false;
  let errorText = "";
  let suggestedBuildingId = null;
  const chatHistory = introBubbles.map((txt) => ({ role: "npc", text: txt }));

  const announceCurrentBubble = () => {
    const txt = bubbleQueue[bubbleIdx];
    if (txt) {
      engine?.showNpcSpeechBubble?.(npc.id, txt);
    }
  };

  const render = () => {
    const currentText = bubbleQueue[bubbleIdx] || "";
    const hasMoreBubbles = bubbleIdx < bubbleQueue.length - 1;
    const totalBubbles = bubbleQueue.length;

    const dotsHtml =
      totalBubbles > 1
        ? `<div class="vx-npc-step-dots">
            ${bubbleQueue
              .map((_, i) => `<span class="vx-npc-dot${i === bubbleIdx ? " is-active" : ""}"></span>`)
              .join("")}
            <span>${bubbleIdx + 1}/${totalBubbles}</span>
          </div>`
        : `<div class="vx-npc-step-dots"><span>${escapeChatHtml(npc.name || "Guía")}</span></div>`;

    let controlsHtml = "";
    if (isThinking) {
      controlsHtml = `<div class="vx-npc-typing">Pensando respuesta…</div>`;
    } else if (hasMoreBubbles) {
      controlsHtml = `
        <div class="vx-npc-step-row">
          ${dotsHtml}
          <div class="vx-npc-choice-row">
            <button type="button" class="vx-npc-choice-btn is-secondary" data-npc-close="1">Irse</button>
            <button type="button" class="vx-npc-step-btn" data-npc-next="1">Siguiente →</button>
          </div>
        </div>
      `;
    } else if (phase === "intro") {
      controlsHtml = `
        <div class="vx-npc-step-row">
          ${dotsHtml}
          <div class="vx-npc-choice-row">
            <button type="button" class="vx-npc-choice-btn is-secondary" data-npc-close="1">Irse</button>
            <button type="button" class="vx-npc-choice-btn" data-npc-start-chat="1">Hablar / Preguntar</button>
          </div>
        </div>
      `;
    } else {
      controlsHtml = `
        <form class="vx-npc-chat-form" data-npc-chat-form="1">
          <input
            type="text"
            class="vx-npc-chat-input"
            data-npc-chat-input="1"
            maxlength="360"
            placeholder="Pregúntale algo a ${escapeChatHtml(npc.name || "este guía")}..."
            autocomplete="off"
          />
          <button type="submit" class="vx-npc-chat-send">Enviar</button>
          <button type="button" class="vx-npc-choice-btn is-secondary" data-npc-close="1">Irse</button>
        </form>
      `;
    }

    const canEnterBuildings = isCurrentUserWorkerOrAdmin();
    const suggestedObj =
      canEnterBuildings && suggestedBuildingId
        ? allBuildings.find((b) => b.id === suggestedBuildingId)
        : null;
    const suggestedBtnHtml = suggestedObj
      ? `<div class="vx-npc-choice-row">
          <button type="button" class="vx-npc-nav-btn is-accent" data-npc-building="${suggestedObj.id}">Ir a ${escapeChatHtml(suggestedObj.label)} →</button>
        </div>`
      : "";

    const roomNavHtml =
      isInterior && rooms.length && !hasMoreBubbles
        ? `<div class="vx-npc-nav-section">
            <span class="vx-npc-nav-label">Accesos rápidos de este edificio</span>
            <div class="vx-npc-nav-grid">
              ${rooms
                .map(
                  (r, idx) =>
                    `<button type="button" class="vx-npc-nav-btn${idx === 0 ? " is-accent" : ""}" data-npc-room="${idx}">${escapeChatHtml(r.name)}</button>`,
                )
                .join("")}
              <button type="button" class="vx-npc-nav-btn" data-npc-exit-campus="1">Salir al Campus</button>
            </div>
          </div>`
        : "";

    const exteriorNavHtml =
      canEnterBuildings && !isInterior && !hasMoreBubbles && phase !== "intro"
        ? `<div class="vx-npc-nav-section">
            <span class="vx-npc-nav-label">Entrar a una sede</span>
            <div class="vx-npc-nav-grid">
              ${allBuildings
                .map(
                  (b) =>
                    `<button type="button" class="vx-npc-nav-btn" data-npc-building="${b.id}">${escapeChatHtml(b.label)}</button>`,
                )
                .join("")}
            </div>
          </div>`
        : "";

    npcDialogEl.innerHTML = `
      <div class="vx-npc-head">
        <div class="vx-npc-ident">
          <span class="vx-npc-role">${escapeChatHtml(npc.role || "VAXUR HUB")}</span>
          <h3 class="vx-npc-name">${escapeChatHtml(npc.name || "Guía")}</h3>
        </div>
        <button type="button" class="vx-npc-close" data-npc-close="1" aria-label="Cerrar diálogo">Irse</button>
      </div>
      <div class="vx-npc-bubble">
        ${lastUserQuestion ? `<div class="vx-npc-user-echo">Tú: ${escapeChatHtml(lastUserQuestion)}</div>` : ""}
        ${
          isThinking
            ? `<div class="vx-npc-typing">${escapeChatHtml(npc.name || "Guía")} está escribiendo…</div>`
            : `<p class="vx-npc-speech">${escapeChatHtml(currentText)}</p>`
        }
        ${errorText ? `<p class="vx-npc-error">${escapeChatHtml(errorText)}</p>` : ""}
        ${suggestedBtnHtml}
      </div>
      ${controlsHtml}
      ${roomNavHtml}
      ${exteriorNavHtml}
    `;

    if (phase === "chat" && !isThinking && !hasMoreBubbles) {
      const inp = npcDialogEl.querySelector("[data-npc-chat-input]");
      inp?.focus();
    }
  };

  async function sendQuestionToNpc(questionText) {
    const clean = String(questionText || "").trim();
    if (!clean || isThinking) return;
    lastUserQuestion = clean;
    errorText = "";
    suggestedBuildingId = null;
    isThinking = true;
    chatHistory.push({ role: "user", text: clean });
    render();

    try {
      const res = await fetch("/api/npc/chat", {
        method: "POST",
        headers: await buildAuthHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({
          npcId: npc.id,
          npcName: npc.name,
          npcRole: npc.role,
          location: npc.location || "exterior",
          buildingId: npc.buildingId || undefined,
          buildingName: npc.buildingName || undefined,
          activity: npc.activity || undefined,
          message: clean,
          history: chatHistory.slice(-8),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok || !Array.isArray(data.messages) || !data.messages.length) {
        errorText = data?.error || "Ahora mismo no puedo responder. Inténtalo en un momento.";
        isThinking = false;
        render();
        return;
      }
      bubbleQueue = data.messages;
      bubbleIdx = 0;
      suggestedBuildingId = data.suggestedBuildingId || null;
      for (const m of data.messages) {
        chatHistory.push({ role: "npc", text: m });
      }
      isThinking = false;
      render();
      announceCurrentBubble();
    } catch {
      errorText = "Error de conexión al hablar con el personaje.";
      isThinking = false;
      render();
    }
  }

  npcDialogEl.hidden = false;
  render();
  announceCurrentBubble();
  syncPlayerPhoneState();

  npcDialogEl.onsubmit = (ev) => {
    const form = ev.target.closest("[data-npc-chat-form]");
    if (!form) return;
    ev.preventDefault();
    const inp = form.querySelector("[data-npc-chat-input]");
    const val = inp?.value || "";
    if (val.trim()) {
      void sendQuestionToNpc(val);
    }
  };

  npcDialogEl.onclick = (ev) => {
    if (ev.target.closest("[data-npc-close]")) {
      closeNpcDialog();
      return;
    }
    if (ev.target.closest("[data-npc-next]")) {
      if (bubbleIdx < bubbleQueue.length - 1) {
        bubbleIdx += 1;
        render();
        announceCurrentBubble();
      }
      return;
    }
    if (ev.target.closest("[data-npc-start-chat]")) {
      phase = "chat";
      render();
      return;
    }
    const roomBtn = ev.target.closest("[data-npc-room]");
    if (roomBtn) {
      const idx = Number(roomBtn.dataset.npcRoom);
      const dest = rooms[idx];
      if (dest) {
        engine?.moveInsideRoomTo?.(dest.x, dest.z, dest.yaw || 0);
        closeNpcDialog();
      }
      return;
    }
    if (ev.target.closest("[data-npc-exit-campus]")) {
      closeNpcDialog();
      void navigateToCampusZone(null, { pushUrl: true });
      return;
    }
    const bldBtn = ev.target.closest("[data-npc-building]");
    if (bldBtn) {
      const targetId = bldBtn.dataset.npcBuilding;
      closeNpcDialog();
      if (targetId) {
        void navigateToCampusZone(targetId, { pushUrl: true });
      }
    }
  };
}

function renderActiveZoneBar(roomId) {
  if (!zoneBarEl) return;
  zoneBarEl.hidden = true;
  zoneBarEl.innerHTML = "";
  if (!roomId || !VAXUR_PILLAR_IDS.has(roomId) || isOgCapture) {
    document.title = "VAXUR HUB";
    return;
  }
  const sec = CAMPUS_SECTIONS.find((s) => s.id === roomId);
  const title = sec?.name || OFFICE_NAMES[roomId] || "VAXUR HUB";
  document.title = `${title.toUpperCase()} · VAXUR HUB`;
}

zoneBarEl?.addEventListener("click", (ev) => {
  if (ev.target.closest("[data-zone-exit]")) {
    void navigateToCampusZone(null, { pushUrl: true });
  }
});

async function navigateToCampusZone(officeId, { pushUrl = true } = {}) {
  if (zoneTransitionInFlight) return;
  const targetRoom = officeId && VAXUR_PILLAR_IDS.has(officeId) ? officeId : null;
  if (targetRoom && !isCurrentUserWorkerOrAdmin()) {
    denyVisitorAccess(OFFICE_NAMES[targetRoom] || "los edificios de VAXUR HUB");
    if (pushUrl) pushCampusRoute("/", { replace: true });
    return;
  }
  if (!(await ensureVirtualWorldLoaded())) return;
  const currentRoom = engine?.getCurrentRoomId?.() || null;
  if (targetRoom === currentRoom) return;

  zoneTransitionInFlight = true;
  hoverCard.hidden = true;
  resetWalkJoystick();
  closePlayerInteractionCard();
  closeNpcDialog();
  stationController?.close?.({ silentRoute: true });

  const sec = targetRoom ? CAMPUS_SECTIONS.find((s) => s.id === targetRoom) : null;
  const routePath = sec ? sec.route : "/";
  const zoneTitle = sec ? sec.name : "VAXUR Campus";
  const zoneSub = sec
    ? `Cargando ${routePath} · Sincronizando tareas y espacio de trabajo…`
    : "Regresando al campus exterior…";

  if (zoneLoaderEl && !isOgCapture) {
    zoneLoaderEl.innerHTML = `
      <div class="vx-brut-frame vx-brut-frame-loader">
        <div class="vx-brut-main">
          <h2 class="vx-brut-heading">${escapeChatHtml(zoneTitle)}</h2>
          <div class="vx-zone-loader-track"><div class="vx-zone-loader-fill" id="vx-zone-fill"></div></div>
          <p class="vx-brut-meta">${escapeChatHtml(zoneSub)}</p>
        </div>
        <div class="vx-brut-foot">
          <span>vaxur.es</span>
        </div>
      </div>
    `;
    zoneLoaderEl.hidden = false;
    void zoneLoaderEl.offsetWidth;
    zoneLoaderEl.classList.add("is-visible");
    const fill = zoneLoaderEl.querySelector("#vx-zone-fill");
    requestAnimationFrame(() => {
      if (fill) fill.style.width = "64%";
    });
    await new Promise((r) => setTimeout(r, 240));
  }

  try {
    suppressRoutePush = !pushUrl;
    if (targetRoom) {
      engine?.enterBuildingById?.(targetRoom);
    } else if (engine?.isInsideBuilding?.()) {
      engine?.exitCurrentBuilding?.();
    }
    if (pushUrl) {
      pushCampusRoute(routePath);
    }
    renderActiveZoneBar(targetRoom);
  } finally {
    suppressRoutePush = false;
  }

  if (zoneLoaderEl && !isOgCapture) {
    const fill = zoneLoaderEl.querySelector("#vx-zone-fill");
    if (fill) fill.style.width = "100%";
    await new Promise((r) => setTimeout(r, 260));
    zoneLoaderEl.classList.remove("is-visible");
    await new Promise((r) => setTimeout(r, 200));
    zoneLoaderEl.hidden = true;
    zoneLoaderEl.innerHTML = "";
  }
  zoneTransitionInFlight = false;
}

workspaceUI = createWorkspaceUI({
  voiceDockEl,
  friendsDrawerEl,
  friendsBtnEl: friendsBtn,
  friendsBadgeEl: friendsBadge,
  deskPanelEl,
  getMyProfile: () => currentProfile,
  getLinearOverview: () => linearStation?.getOverview?.() || null,
  onRefreshLinear: () => linearStation?.refreshData?.({ silent: true }),
  onOpenLinearStation: () => openLinearStation({ pushUrl: true }),
  voiceManager,
  onJoinOffice(officeId) {
    if (!officeId) return;
    void navigateToCampusZone(officeId, { pushUrl: true });
  },
  onStandUp() {
    engine?.standUpCurrentSeat?.();
  },
  onFriendsStateChange() {
    if (selectedRemotePeer) renderPlayerInteractionCard();
    vaxurHub?.notifyExternalStateChange?.();
  },
  onDirectoryChange() {
    evaluateServerAccessGate({ logBlock: true });
    updateOnlinePill(computeTrueOnlineCount());
    adminPanel?.refresh?.();
    vaxurHub?.notifyExternalStateChange?.();
    if (selectedRemotePeer) renderPlayerInteractionCard();
  },
  onToast(msg) {
    showToast(msg, 3000);
  },
});

stationController = createVaxurStationController({
  modalEl: vaxurStationModal,
  onPulseRoom(strength) {
    engine?.triggerInteriorPulse?.(strength);
  },
  onFocusPillar(buildingId) {
    hoverCard.hidden = true;
    if (engine?.isFirstPerson?.()) {
      engine?.setDragMode("pan");
    }
    engine?.focusCreationById?.(buildingId);
  },
  onEnterBuilding(buildingId) {
    void navigateToCampusZone(buildingId, { pushUrl: true });
  },
  onRouteChange(routePath) {
    if (adminPanel?.isOpen?.()) return;
    if (routePath) {
      pushCampusRoute(routePath);
    } else {
      const roomId = engine?.getCurrentRoomId?.();
      const slug = roomId ? PILLAR_SLUG_BY_ID[roomId] : null;
      pushCampusRoute(slug ? `/${slug}` : "/");
    }
  },
  onClose() {
    hoverCard.hidden = true;
  },
});

adminPanel = createAdminPanelController({
  rootEl: adminViewEl,
  isAdminFn: () => isCurrentUserAdmin(),
  getMyUid: () => currentUser?.uid || "",
  getMyName: () =>
    currentProfile?.appearance?.name || currentProfile?.displayName || currentUser?.email || "ADMIN",
  getUsersDirectory: () => workspaceUI?.getDirectoryProfiles?.() || [],
  getLivePresenceEntries: () => livePresenceEntries,
  getConnectionLogs: () => connectionLogEntries,
  getTransportTelemetry: () => mpClient?.getTransportTelemetry?.() || {},
  getUserRolesMap: () => userRolesMap,
  getUserModerationMap: () => userModerationMap,
  async onSetUserRole(uid, nextRole) {
    const res = await setUserRoleAsAdmin(uid, nextRole, currentUser?.uid || "");
    if (res?.ok) {
      const nextMap = userRolesMap instanceof Map ? new Map(userRolesMap) : new Map();
      nextMap.set(uid, nextRole);
      userRolesMap = nextMap;
      syncProfileButtonUI(currentProfile);
      adminPanel?.refresh?.();
    }
    return res;
  },
  async onKickUser(uid, { reason = "", durationMinutes = 15 } = {}) {
    const adminName =
      currentProfile?.appearance?.name || currentProfile?.displayName || currentUser?.email || "ADMIN";
    const res = await kickUserAsAdmin(uid, { reason, durationMinutes, adminName });
    if (res?.ok) {
      const nextMod = userModerationMap instanceof Map ? new Map(userModerationMap) : new Map();
      nextMod.set(uid, {
        uid,
        kickedAtMs: res.kickedAtMs,
        kickUntilMs: res.kickUntilMs,
        kickReason: res.kickReason,
        kickedBy: res.kickedBy,
      });
      userModerationMap = nextMod;
      engine?.removeRemotePlayer?.(uid);
      adminPanel?.refresh?.();
    }
    return res;
  },
  async onUnkickUser(uid) {
    const res = await unkickUserAsAdmin(uid);
    if (res?.ok) {
      const nextMod = userModerationMap instanceof Map ? new Map(userModerationMap) : new Map();
      nextMod.delete(uid);
      userModerationMap = nextMod;
      adminPanel?.refresh?.();
    }
    return res;
  },
  onCampusConfigChanged(officeId) {
    if (officeId) {
      engine?.invalidateInteriorRoom?.(officeId);
      if (engine?.getCurrentRoomId?.() === officeId) {
        renderActiveZoneBar(officeId);
      }
    }
  },
  onServerConfigChanged(nextCfg) {
    activeServerConfig = nextCfg || getServerConfig();
    mpClient?.setServerControlPolicy?.(activeServerConfig);
    evaluateServerAccessGate({ logBlock: false });
    if (activeChatRoomId === "global" && currentUser) {
      syncActiveChatRoom("global");
    }
  },
  onOpenSectionIn3D(officeId) {
    if (!officeId) return;
    void navigateToCampusZone(officeId, { pushUrl: true });
  },
  onNavigateRoute(path) {
    pushCampusRoute(path);
  },
  onOpenChange() {
    syncAdminTelemetrySubscriptions();
  },
  onExitAdmin() {
    const roomId = engine?.getCurrentRoomId?.();
    const slug = roomId ? PILLAR_SLUG_BY_ID[roomId] : null;
    pushCampusRoute(slug ? `/${slug}` : "/");
  },
  showToast: (msg, ms = 3000) => showToast(msg, ms),
});

function openMeetingHall({ code = "", directToken = "", pushUrl = true } = {}) {
  if (isOgCapture || serverGateReason) return;
  if (!isCurrentUserWorkerOrAdmin()) {
    denyVisitorAccess("VAXUR Meet");
    if (!pushUrl) pushCampusRoute("/", { replace: true });
    return;
  }
  hoverCard.hidden = true;
  resetWalkJoystick();
  closePlayerInteractionCard();
  closeNpcDialog();
  engine?.releaseWalkPointerLock?.();
  stationController?.close?.({ silentRoute: true });
  adminPanel?.close?.({ pushUrl: false });
  linearStation?.close?.({ pushUrl: false });
  voiceManager?.leaveRoom?.(false);
  meetingRoom?.openLobby?.({ code, directToken, pushUrl });
}

function openLinearStation({ pushUrl = true } = {}) {
  if (isOgCapture || serverGateReason) return;
  if (!isCurrentUserWorkerOrAdmin()) {
    denyVisitorAccess("la Estación GitHub");
    if (!pushUrl) pushCampusRoute("/", { replace: true });
    return;
  }
  hoverCard.hidden = true;
  resetWalkJoystick();
  closePlayerInteractionCard();
  closeNpcDialog();
  engine?.releaseWalkPointerLock?.();
  stationController?.close?.({ silentRoute: true });
  adminPanel?.close?.({ pushUrl: false });
  meetingRoom?.close?.({ pushUrl: false });
  linearStation?.open?.({ pushUrl });
}

linearStation = createLinearStationController({
  rootEl: linearStationEl,
  isAuthorizedFn: () => isCurrentUserWorkerOrAdmin(),
  getMyProfile: () => currentProfile,
  onEnterOffice(officeId) {
    if (!officeId) return;
    void navigateToCampusZone(officeId, { pushUrl: true });
  },
  onRouteChange(path) {
    if (adminPanel?.isOpen?.()) return;
    if (path && path !== "/") {
      pushCampusRoute(path);
    } else {
      const roomId = engine?.getCurrentRoomId?.();
      const slug = roomId ? PILLAR_SLUG_BY_ID[roomId] : null;
      pushCampusRoute(slug ? `/${slug}` : "/");
    }
  },
  onDataLoaded() {
    workspaceUI?.refreshDeskPanel?.();
    vaxurHub?.notifyExternalStateChange?.();
  },
  onOpenChange(isOpen) {
    syncPlayerPhoneState();
    if (chatWrapEl) {
      chatWrapEl.hidden =
        isOpen ||
        Boolean(vaxurHub?.isOpen?.()) ||
        Boolean(meetingRoom?.isOpen?.()) ||
        isOgCapture ||
        !currentUser ||
        Boolean(serverGateReason);
    }
  },
  showToast: (msg, ms = 3200) => showToast(msg, ms),
});

meetingRoom = createVaxurMeetingRoomController({
  rootEl: meetOverlayEl,
  getUser: () => currentUser,
  getProfile: () => currentProfile,
  isAdminFn: () => isCurrentUserAdmin(),
  onOpenChange(isOpen) {
    if (chatWrapEl) {
      chatWrapEl.hidden =
        isOpen ||
        Boolean(vaxurHub?.isOpen?.()) ||
        Boolean(linearStation?.isOpen?.()) ||
        isOgCapture ||
        !currentUser ||
        Boolean(serverGateReason);
    }
  },
  onRouteChange(path, opts) {
    pushCampusRoute(path, opts);
  },
  showToast: (msg, ms = 3000) => showToast(msg, ms),
});

async function enterVirtualWorldFromHub({ officeId = null } = {}) {
  if (isOgCapture || serverGateReason) return;
  if (!(await ensureVirtualWorldLoaded())) return;
  vaxurHub?.close?.({ pushUrl: false });
  hoverCard.hidden = true;
  if (chatWrapEl && currentUser) {
    chatWrapEl.hidden =
      Boolean(meetingRoom?.isOpen?.()) ||
      Boolean(linearStation?.isOpen?.()) ||
      Boolean(adminPanel?.isOpen?.());
  }
  syncWalkJoystickVisibility();
  if (officeId && VAXUR_PILLAR_IDS.has(officeId)) {
    if (!isCurrentUserWorkerOrAdmin()) {
      denyVisitorAccess(OFFICE_NAMES[officeId] || "esta sede");
      pushCampusRoute("/world");
      return;
    }
    playedWorldEntryIntro = true;
    void navigateToCampusZone(officeId, { pushUrl: true });
    return;
  }
  pushCampusRoute("/world");
  if (!playedWorldEntryIntro) {
    playedWorldEntryIntro = true;
    engine?.startIntroAnimation?.();
  }
}

function openVaxurHubFromWorld({ view = "home", spaceId = null, pushUrl = true } = {}) {
  if (isOgCapture || serverGateReason) return;
  setHudMenuOpen(false);
  hoverCard.hidden = true;
  resetWalkJoystick();
  closePlayerInteractionCard();
  closeNpcDialog();
  engine?.releaseWalkPointerLock?.();
  stationController?.close?.({ silentRoute: true });
  adminPanel?.close?.({ pushUrl: false });
  linearStation?.close?.({ pushUrl: false });
  meetingRoom?.close?.({ pushUrl: false });
  vaxurHub?.open?.({ view, spaceId, pushUrl });
}

vaxurHub = createVaxurHubController({
  rootEl: hubShellEl,
  getUser: () => currentUser,
  getProfile: () => currentProfile,
  getRoleLabel: () => {
    const r = getUserRole(currentUser, currentProfile, userRolesMap);
    return r === "admin" ? "ADMIN" : r === "worker" ? "WORKER" : "VISITANTE";
  },
  isAuthorizedFn: () => isCurrentUserWorkerOrAdmin(),
  isAdminFn: () => isCurrentUserAdmin(),
  getDirectoryProfiles: () => workspaceUI?.getDirectoryProfiles?.() || [],
  getOnlineCount: () => computeTrueOnlineCount(),
  getCampusConfigs: () => getAllCampusConfigs(),
  getGitHubOverview: () => linearStation?.getOverview?.() || null,
  refreshGitHubOverview: (opts) => linearStation?.refreshData?.(opts),
  getVoiceRoomPeers: (roomId) => mpClient?.getVoiceRoomPeers?.(roomId) || [],
  voiceManager,
  onEnterWorld({ officeId } = {}) {
    enterVirtualWorldFromHub({ officeId });
  },
  onOpenProfile() {
    if (isOgCapture) return;
    characterBuilder?.open?.(engine?.getLocalAppearance?.(), currentProfile);
  },
  onOpenTeamDrawer() {
    if (isOgCapture) return;
    workspaceUI?.openFriendsDrawer?.();
  },
  onOpenDirectChat(uid, name) {
    if (!uid || isOgCapture) return;
    workspaceUI?.openDirectChatWith?.(uid, name);
  },
  onOpenMeetingHall({ code = "" } = {}) {
    openMeetingHall({ code, pushUrl: true });
  },
  onOpenStationConsole(officeId, stationId) {
    if (!officeId || !stationId) return;
    stationController?.open?.(officeId, stationId);
  },
  onOpenOrbitalGithub() {
    openLinearStation({ pushUrl: true });
  },
  onOpenAdmin() {
    if (!isCurrentUserAdmin()) {
      showToast("Acceso reservado a administradores de VAXUR HUB", 2800);
      return;
    }
    adminPanel?.open?.({ tab: "users", pushUrl: true });
  },
  onRouteChange(path) {
    if (adminPanel?.isOpen?.() || meetingRoom?.isOpen?.() || linearStation?.isOpen?.()) return;
    pushCampusRoute(path || "/");
  },
  onOpenChange(isOpen) {
    if (isOpen) {
      voiceManager?.setHubMode?.(true);
    } else if (engine?.getCurrentRoomId?.()) {
      voiceManager?.setHubMode?.(false);
    }
    syncPlayerPhoneState();
    syncWalkJoystickVisibility();
    if (chatWrapEl) {
      chatWrapEl.hidden =
        isOpen ||
        Boolean(meetingRoom?.isOpen?.()) ||
        Boolean(linearStation?.isOpen?.()) ||
        Boolean(adminPanel?.isOpen?.()) ||
        isOgCapture ||
        !currentUser ||
        Boolean(serverGateReason);
    }
  },
  showToast: (msg, ms = 3000) => showToast(msg, ms),
});

hudHubBtn?.addEventListener("click", () => {
  hudHubBtn.blur();
  openVaxurHubFromWorld({ view: "home", pushUrl: true });
});

hudMenuHubBtn?.addEventListener("click", () => {
  hudMenuHubBtn.blur();
  openVaxurHubFromWorld({ view: "home", pushUrl: true });
});

startCampusConfigSync();
subscribeCampusConfig((_all, changedOfficeId) => {
  if (changedOfficeId) {
    engine?.invalidateInteriorRoom?.(changedOfficeId);
  }
  const activeRoom = engine?.getCurrentRoomId?.();
  if (activeRoom) {
    renderActiveZoneBar(activeRoom);
  }
  vaxurHub?.notifyExternalStateChange?.();
});

startServerConfigSync();
subscribeServerConfig((nextCfg) => {
  const prevRetention = activeServerConfig?.generalChatRetentionDays;
  activeServerConfig = nextCfg || getServerConfig();
  mpClient?.setServerControlPolicy?.(activeServerConfig);
  evaluateServerAccessGate({ logBlock: true });
  if (prevRetention !== activeServerConfig.generalChatRetentionDays && activeChatRoomId === "global" && currentUser) {
    syncActiveChatRoom("global");
  }
  adminPanel?.refresh?.();
});

adminBtn?.addEventListener("click", () => {
  if (isOgCapture) return;
  if (!isCurrentUserAdmin()) {
    showToast("Acceso reservado a administradores de VAXUR HUB", 2800);
    return;
  }
  adminBtn.blur();
  hoverCard.hidden = true;
  resetWalkJoystick();
  closePlayerInteractionCard();
  engine?.releaseWalkPointerLock?.();
  stationController?.close?.({ silentRoute: true });
  adminPanel?.open?.({ tab: "users", pushUrl: true });
});

function applyRouteFromLocation(
  rawPath = window.location.pathname,
  rawSearch = window.location.search,
) {
  if (isOgCapture || !currentUser || !currentProfile) return;
  const normalized = String(rawPath || "/").replace(/\/+$/, "") || "/";
  const parts = normalized.split("/").filter(Boolean);
  if (
    !engine &&
    ["world", "fountain", "parcela", "studio", "ai", "innova", "numbers"].includes(parts[0])
  ) {
    void ensureVirtualWorldLoaded().then((e) => {
      if (e) applyRouteFromLocation(rawPath, rawSearch);
    });
    return;
  }
  suppressRoutePush = true;
  try {
    if (parts[0] === "admin") {
      stationController?.close?.({ silentRoute: true });
      meetingRoom?.close?.({ pushUrl: false });
      linearStation?.close?.({ pushUrl: false });
      if (isCurrentUserAdmin()) {
        const tab =
          parts[1] === "campus"
            ? "campus"
            : parts[1] === "server" || parts[1] === "servidor"
              ? "server"
              : "users";
        const sectionSlug = parts[1] === "campus" ? parts[2] || null : null;
        adminPanel?.open?.({ tab, sectionSlug, pushUrl: false });
      } else {
        showToast("Acceso restringido al panel de administración", 2800);
        adminPanel?.close?.({ pushUrl: false });
        pushCampusRoute("/", { replace: true });
      }
      return;
    }

    adminPanel?.close?.({ pushUrl: false });

    if (parts[0] === "meet") {
      let directToken = "";
      try {
        directToken = new URLSearchParams(rawSearch || "").get("k") || "";
      } catch {
        directToken = "";
      }
      openMeetingHall({ code: parts[1] || "", directToken, pushUrl: false });
      return;
    }

    meetingRoom?.close?.({ pushUrl: false });

    if (parts.length === 0 || parts[0] === "hub") {
      stationController?.close?.({ silentRoute: true });
      linearStation?.close?.({ pushUrl: false });
      vaxurHub?.open?.({ view: "home", pushUrl: false });
      return;
    }

    if (parts[0] === "salas") {
      stationController?.close?.({ silentRoute: true });
      linearStation?.close?.({ pushUrl: false });
      vaxurHub?.open?.({ view: "spaces", pushUrl: false });
      return;
    }

    if (parts[0] === "tareas") {
      stationController?.close?.({ silentRoute: true });
      linearStation?.close?.({ pushUrl: false });
      vaxurHub?.open?.({ view: "tasks", pushUrl: false });
      return;
    }

    if (parts[0] === "github") {
      stationController?.close?.({ silentRoute: true });
      linearStation?.close?.({ pushUrl: false });
      vaxurHub?.open?.({ view: "github", pushUrl: false });
      return;
    }

    if (parts[0] === "linear") {
      stationController?.close?.({ silentRoute: true });
      linearStation?.close?.({ pushUrl: false });
      vaxurHub?.open?.({ view: "linear", pushUrl: false });
      return;
    }

    linearStation?.close?.({ pushUrl: false });
    vaxurHub?.close?.({ pushUrl: false });

    if (parts[0] === "world") {
      stationController?.close?.({ silentRoute: true });
      if (engine?.isInsideBuilding?.()) {
        void navigateToCampusZone(null, { pushUrl: false });
      }
      if (!playedWorldEntryIntro) {
        playedWorldEntryIntro = true;
        engine?.startIntroAnimation?.();
      }
      return;
    }

    if (parts[0] === "fountain") {
      stationController?.openFountainPortal?.({ silentRoute: true });
      return;
    }

    if (parts[0] === "parcela" && parts[1]) {
      const plotId = `c-vaxur-project-plot-${parts[1]}`;
      const plot = worldData?.creations?.find((c) => c.id === plotId);
      if (plot) {
        stationController?.openProjectPlot?.(plot, { silentRoute: true });
      }
      return;
    }

    const pillarId = PILLAR_ID_BY_SLUG[parts[0]];
    if (pillarId) {
      if (!isCurrentUserWorkerOrAdmin()) {
        denyVisitorAccess(OFFICE_NAMES[pillarId] || "esta sede");
        pushCampusRoute("/", { replace: true });
        return;
      }
      void navigateToCampusZone(pillarId, { pushUrl: false });
    }
  } finally {
    suppressRoutePush = false;
  }
}

window.addEventListener("popstate", () => {
  applyRouteFromLocation(window.location.pathname, window.location.search);
});

avatarDialog?.addEventListener("close", () => {
  lastAvatarDialogCloseMs = performance.now();
  avatarBtn?.blur();
  queueMicrotask(() => avatarBtn?.blur());
});

avatarDialog?.querySelector('[data-cb-action="wave"]')?.addEventListener("click", () => {
  engine?.triggerLocalWave?.();
  mpClient?.sendEmote("wave");
});

syncAvatarSwatchDot(engine?.getLocalAppearance?.() || characterBuilder?.getAppearance?.());

avatarBtn?.addEventListener("click", () => {
  if (isOgCapture) return;
  avatarBtn?.blur();
  hoverCard.hidden = true;
  resetWalkJoystick();
  engine?.releaseWalkPointerLock?.();
  characterBuilder?.open(engine?.getLocalAppearance?.(), currentProfile);
});

window.__geminIslandCharacterBuilder = characterBuilder;

const OFFICE_NAMES = {
  "c-vaxur-studio": "VAXUR Studio",
  "c-vaxur-ai": "VAXUR AI",
  "c-vaxur-innova": "VAXUR Innova",
  "c-vaxur-numbers": "VAXUR Numbers",
};

function escapeChatHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

let activeChatRoomId = "global";
let unsubRoomChat = null;
let roomChatMessages = [];
let localFallbackChatMessages = [];
let proximityChatRefreshTimer = null;
let lastProximityRenderSig = "";

function formatChatChannelLabel(roomId, nearbyCount = 0) {
  if (!roomId || roomId === "global") {
    return nearbyCount > 0
      ? `PROXIMIDAD · ${nearbyCount} CERCA`
      : `CHAT · VAXUR HUB`;
  }
  return `SALA · ${(OFFICE_NAMES[roomId] || roomId).toUpperCase()}`;
}

function isMessageWithinExteriorProximity(msg) {
  if (!msg) return false;
  if (activeChatRoomId !== "global") return true;
  if (currentUser?.uid && msg.fromUid === currentUser.uid) return true;
  if (typeof msg.originX !== "number" || typeof msg.originZ !== "number") return true;
  const localPos = engine?.getLocalAvatarPosition?.();
  if (!localPos || !Number.isFinite(localPos.x) || !Number.isFinite(localPos.z)) return true;
  return Math.hypot(msg.originX - localPos.x, msg.originZ - localPos.z) <= PROXIMITY_CHAT_RADIUS;
}

function syncChatHeaderAndPlaceholder() {
  const days = activeServerConfig?.generalChatRetentionDays || 7;
  const prox = activeChatRoomId === "global" ? engine?.getProximitySummary?.() : null;
  const nearbyCount = prox?.nearbyCount || 0;
  if (chatChannelLabelEl) {
    chatChannelLabelEl.textContent = formatChatChannelLabel(activeChatRoomId, nearbyCount);
    chatChannelLabelEl.title =
      activeChatRoomId === "global"
        ? `Chat de proximidad (${PROXIMITY_CHAT_RADIUS}m) · Auto-borrado ${days}d`
        : `Chat de ${OFFICE_NAMES[activeChatRoomId] || activeChatRoomId}`;
  }
  if (chatInputEl) {
    chatInputEl.placeholder =
      activeChatRoomId === "global"
        ? `Mensaje (${PROXIMITY_CHAT_RADIUS}m)…`
        : `Mensaje en ${OFFICE_NAMES[activeChatRoomId] || "sala"}…`;
  }
  return nearbyCount;
}

function renderRoomChatLog() {
  if (!chatLogEl || isOgCapture) return;
  syncChatHeaderAndPlaceholder();
  const rawList = roomChatMessages.length > 0 ? roomChatMessages : localFallbackChatMessages;
  const list =
    activeChatRoomId === "global"
      ? rawList.filter((m) => isMessageWithinExteriorProximity(m))
      : rawList;
  const days = activeServerConfig?.generalChatRetentionDays || 7;
  if (list.length === 0) {
    if (activeChatRoomId === "global") {
      chatLogEl.innerHTML = `<div class="vx-chat-empty">Chat de proximidad activo (${PROXIMITY_CHAT_RADIUS}m). Acércate a otros usuarios para ver su nombre y chatear · Auto-borrado tras ${days} días.</div>`;
    } else {
      const roomTitle = OFFICE_NAMES[activeChatRoomId] || "esta sala";
      chatLogEl.innerHTML = `<div class="vx-chat-empty">Sala <strong>${escapeChatHtml(roomTitle)}</strong> · Chat exterior anulado. Aquí solo hablas con quienes están dentro.</div>`;
    }
    return;
  }
  chatLogEl.innerHTML = list
    .slice(-30)
    .map(
      (m) =>
        `<div class="vx-chat-msg"><strong>${escapeChatHtml(m.fromHandle || m.name || "Miembro HUB")}:</strong><span>${escapeChatHtml(m.text)}</span></div>`,
    )
    .join("");
  chatLogEl.scrollTop = chatLogEl.scrollHeight;
}

function stopProximityChatRefresh() {
  if (proximityChatRefreshTimer !== null) {
    clearInterval(proximityChatRefreshTimer);
    proximityChatRefreshTimer = null;
  }
  lastProximityRenderSig = "";
}

function startProximityChatRefresh() {
  stopProximityChatRefresh();
  proximityChatRefreshTimer = setInterval(() => {
    if (activeChatRoomId !== "global" || !currentUser || isOgCapture) {
      stopProximityChatRefresh();
      return;
    }
    const pos = engine?.getLocalAvatarPosition?.();
    const prox = engine?.getProximitySummary?.();
    const sig = `${Math.round((pos?.x || 0) * 0.5)}:${Math.round((pos?.z || 0) * 0.5)}:${prox?.nearbyCount || 0}:${roomChatMessages.length}`;
    if (sig !== lastProximityRenderSig) {
      lastProximityRenderSig = sig;
      renderRoomChatLog();
    }
  }, 900);
}

function syncActiveChatRoom(roomId = "global") {
  const nextRoom = roomId && OFFICE_NAMES[roomId] ? roomId : "global";
  activeChatRoomId = nextRoom;
  const days = activeServerConfig?.generalChatRetentionDays || 7;
  if (unsubRoomChat) {
    unsubRoomChat();
    unsubRoomChat = null;
  }
  stopProximityChatRefresh();
  // Completely clear previous channel messages so entering a room annuls exterior chat immediately
  roomChatMessages = [];
  localFallbackChatMessages = [];
  syncChatHeaderAndPlaceholder();
  if (!currentUser || isOgCapture) {
    renderRoomChatLog();
    return;
  }
  if (nextRoom === "global") {
    maybeAutoPurgeGeneralChat(days);
    startProximityChatRefresh();
  }
  unsubRoomChat = subscribeRoomChatMessages(
    nextRoom,
    (msgs) => {
      // Guard against stale async callbacks from an older room subscription
      if (activeChatRoomId !== nextRoom) return;
      roomChatMessages = msgs;
      renderRoomChatLog();
    },
    { retentionDays: days },
  );
  renderRoomChatLog();
}

function appendChatMessage(senderName, text, originPos = null) {
  if (!chatLogEl || !text || isOgCapture) return;
  const now = Date.now();
  // Avoid duplicating a message that already arrived via Firestore roomMessages
  if (
    roomChatMessages.some(
      (m) => m.text === text && Math.abs(now - (m.createdAtMs || 0)) < 5_000,
    )
  ) {
    return;
  }
  localFallbackChatMessages.push({
    fromHandle: senderName || "Miembro HUB",
    text,
    originX: typeof originPos?.x === "number" && Number.isFinite(originPos.x) ? originPos.x : null,
    originZ: typeof originPos?.z === "number" && Number.isFinite(originPos.z) ? originPos.z : null,
    createdAtMs: now,
  });
  if (localFallbackChatMessages.length > 25) {
    localFallbackChatMessages.shift();
  }
  renderRoomChatLog();
}

let chatCollapsed = window.innerWidth <= 820 || window.innerHeight <= 540;

function applyChatCollapsedState() {
  chatWrapEl?.classList.toggle("is-collapsed", chatCollapsed);
  if (chatToggleBtnEl) {
    chatToggleBtnEl.textContent = chatCollapsed ? "+" : "–";
    chatToggleBtnEl.setAttribute("aria-label", chatCollapsed ? "Expandir chat" : "Minimizar chat");
  }
}
applyChatCollapsedState();

chatWrapEl?.querySelector?.(".vx-chat-head")?.addEventListener("click", () => {
  chatCollapsed = !chatCollapsed;
  applyChatCollapsedState();
});

let selectedRemotePeer = null;

function closePlayerInteractionCard() {
  selectedRemotePeer = null;
  if (playerCardEl) {
    playerCardEl.hidden = true;
    playerCardEl.innerHTML = "";
  }
  engine?.clearHoveredRemotePlayer?.();
}

function renderPlayerInteractionCard() {
  if (!playerCardEl || !selectedRemotePeer) return;
  const peer = selectedRemotePeer;
  const targetUid = peer.uid || "";
  const isOffline = Boolean(peer.isOffline);
  const rel = targetUid ? workspaceUI?.getRelationshipWithUid?.(targetUid) : "none";
  const dirInfo = targetUid ? workspaceUI?.getDirectoryProfile?.(targetUid) : null;
  const roomId = peer.room || dirInfo?.currentRoomId || dirInfo?.lastRoomId || "";
  const locText = roomId ? `En ${OFFICE_NAMES[roomId] || roomId}` : "En el campus exterior";
  const lastTask = dirInfo?.activeTaskTitle || dirInfo?.lastTaskTitle || "";

  let friendBtnHtml = "";
  if (rel === "friend") {
    friendBtnHtml = `<button type="button" class="vx-player-card-btn" disabled>✓ En tu equipo</button>`;
  } else if (rel === "outgoing") {
    friendBtnHtml = `<button type="button" class="vx-player-card-btn" disabled>Solicitud enviada</button>`;
  } else if (rel === "incoming") {
    friendBtnHtml = `<button type="button" class="vx-player-card-btn is-primary" data-pc-action="accept">Aceptar conexión</button>`;
  } else if (targetUid) {
    friendBtnHtml = `<button type="button" class="vx-player-card-btn is-primary" data-pc-action="add">+ Conectar</button>`;
  } else {
    friendBtnHtml = `<button type="button" class="vx-player-card-btn" disabled title="El usuario aún no ha iniciado sesión con Google">Sin cuenta Google</button>`;
  }

  const dmBtnHtml = targetUid
    ? `<button type="button" class="vx-player-card-btn" data-pc-action="dm">Chat privado</button>`
    : "";

  const joinRoomBtnHtml =
    isCurrentUserWorkerOrAdmin() && roomId && roomId !== engine?.getCurrentRoomId?.()
      ? `<button type="button" class="vx-player-card-btn" data-pc-action="join-room" data-room-id="${escapeChatHtml(roomId)}">Ir a su sala</button>`
      : "";

  const targetRole = targetUid ? getUserRole(null, { uid: targetUid }, userRolesMap) : "user";
  const canAdminKick =
    isCurrentUserAdmin() &&
    Boolean(targetUid) &&
    targetUid !== currentUser?.uid &&
    targetRole !== "admin";
  const kickBtnHtml = canAdminKick
    ? `<button type="button" class="vx-player-card-btn is-danger" data-pc-action="kick">Expulsar</button>`
    : "";

  const statusPillHtml = isOffline
    ? `<span class="vx-pc-offline-pill" title="Desconectado en esta posición">⊘ OFFLINE</span>`
    : `<span class="vx-pc-online-pill">● EN LÍNEA</span>`;

  const taskLineHtml = lastTask
    ? `<div class="vx-player-card-task">${isOffline ? "Última actividad:" : "Trabajando en:"} ${escapeChatHtml(lastTask)}</div>`
    : "";

  const initial = (peer.name || "V").slice(0, 1).toUpperCase();
  playerCardEl.innerHTML = `
    <div class="vx-player-card-head">
      <div class="vx-player-card-id">
        <span class="vx-player-card-avatar ${isOffline ? "is-offline" : ""}">${escapeChatHtml(initial)}</span>
        <div class="vx-player-card-meta">
          <div class="vx-player-card-name">${escapeChatHtml(peer.name || "Miembro HUB")} ${statusPillHtml}</div>
          <div class="vx-player-card-sub">${escapeChatHtml(formatDivisionRole(peer.division))} • ${escapeChatHtml(isOffline ? `Última posición · ${locText}` : locText)}</div>
        </div>
      </div>
      <button type="button" class="vx-icon-close" data-pc-action="close" aria-label="Cerrar">×</button>
    </div>
    ${taskLineHtml}
    <div class="vx-player-card-actions">
      ${friendBtnHtml}
      ${dmBtnHtml}
      ${isOffline ? "" : `<button type="button" class="vx-player-card-btn" data-pc-action="wave">Saludar</button>`}
      ${joinRoomBtnHtml}
      ${kickBtnHtml}
    </div>
  `;
  playerCardEl.hidden = false;
}

function openPlayerInteractionCard(peer) {
  if (!peer) return;
  selectedRemotePeer = peer;
  renderPlayerInteractionCard();
}

playerCardEl?.addEventListener("click", async (ev) => {
  const btn = ev.target.closest("[data-pc-action]");
  if (!btn || !selectedRemotePeer) return;
  const action = btn.dataset.pcAction;
  if (action === "close") {
    closePlayerInteractionCard();
    return;
  }
  if (action === "wave") {
    engine?.triggerLocalWave?.();
    mpClient?.sendEmote("wave");
    showToast(`Saludaste a ${selectedRemotePeer.name || "tu compañero"}`, 2200);
    return;
  }
  if (action === "dm") {
    const uid = selectedRemotePeer.uid;
    const name = selectedRemotePeer.name || "Miembro HUB";
    closePlayerInteractionCard();
    if (uid) workspaceUI?.openDirectChatWith?.(uid, name);
    return;
  }
  if (action === "join-room") {
    const roomId = btn.dataset.roomId;
    closePlayerInteractionCard();
    if (roomId) void navigateToCampusZone(roomId, { pushUrl: true });
    return;
  }
  if (action === "kick") {
    const targetUid = selectedRemotePeer.uid;
    const handle = selectedRemotePeer.name || "Usuario";
    if (!targetUid || !isCurrentUserAdmin()) return;
    const reasonInput = window.prompt(
      `¿Expulsar a ${handle} de VAXUR HUB (15 min)?\nMotivo opcional:`,
      "Expulsado temporalmente por administración",
    );
    if (reasonInput === null) return;
    btn.disabled = true;
    const adminName =
      currentProfile?.appearance?.name || currentProfile?.displayName || currentUser?.email || "ADMIN";
    const res = await kickUserAsAdmin(targetUid, {
      reason: reasonInput.trim(),
      durationMinutes: 15,
      adminName,
    });
    if (res?.ok) {
      engine?.removeRemotePlayer?.(targetUid);
      closePlayerInteractionCard();
      showToast(`${handle} expulsado de VAXUR HUB`, 3000);
    } else {
      btn.disabled = false;
      showToast(res?.error || "No se pudo expulsar al usuario.", 3000);
    }
    return;
  }
  if (action === "add") {
    btn.disabled = true;
    const res = await workspaceUI?.sendFriendRequestToTarget?.({
      uid: selectedRemotePeer.uid,
      handle: selectedRemotePeer.name,
    });
    if (res?.ok) {
      renderPlayerInteractionCard();
    } else {
      btn.disabled = false;
      showToast(res?.error || "No se pudo enviar la solicitud", 2600);
    }
    return;
  }
  if (action === "accept") {
    btn.disabled = true;
    const res = await workspaceUI?.acceptFriendRequestFromUid?.(selectedRemotePeer.uid);
    if (!res?.ok) {
      btn.disabled = false;
    }
    renderPlayerInteractionCard();
  }
});

chatFormEl?.addEventListener("submit", async (ev) => {
  ev.preventDefault();
  if (!chatInputEl) return;
  const text = chatInputEl.value.replace(/\s+/g, " ").trim().slice(0, 220);
  if (!text) {
    chatInputEl.blur();
    return;
  }
  chatInputEl.value = "";
  const myName =
    currentProfile?.appearance?.name ||
    currentProfile?.displayName?.split(/\s+/)[0] ||
    engine?.getLocalAppearance?.()?.name ||
    "Tú";
  const originPos =
    activeChatRoomId === "global" ? engine?.getLocalAvatarPosition?.() || null : null;
  engine?.showLocalChatBubble?.(text);
  mpClient?.sendChat?.(text.slice(0, 140));
  if (currentUser && currentProfile) {
    const res = await sendRoomChatMessage(
      currentProfile,
      activeChatRoomId,
      text,
      activeServerConfig?.generalChatRetentionDays || 7,
      originPos,
    );
    if (!res?.ok) {
      appendChatMessage(myName, text, originPos);
    }
  } else {
    appendChatMessage(myName, text, originPos);
  }
  chatInputEl.blur();
});

window.addEventListener("keydown", (e) => {
  if (isOgCapture) return;
  if (e.key === "Escape" && selectedRemotePeer) {
    e.preventDefault();
    closePlayerInteractionCard();
    return;
  }
  const activeTag = document.activeElement?.tagName?.toUpperCase() || "";
  if (activeTag === "INPUT" || activeTag === "TEXTAREA" || activeTag === "SELECT") return;
  if (
    document.body?.dataset?.loginGate === "1" ||
    document.body?.dataset?.hubOpen === "1" ||
    document.body?.dataset?.serverGate === "1" ||
    document.body?.dataset?.stationOpen === "1" ||
    document.body?.dataset?.adminOpen === "1" ||
    document.body?.dataset?.linearOpen === "1" ||
    document.body?.dataset?.deskOpen === "1"
  )
    return;
  if (document.querySelector("dialog[open]")) return;
  if (!e.metaKey && !e.ctrlKey && !e.altKey && (e.key === "t" || e.key === "T")) {
    if (chatWrapEl && !chatWrapEl.hidden && chatInputEl) {
      e.preventDefault();
      if (chatCollapsed) {
        chatCollapsed = false;
        applyChatCollapsedState();
      }
      engine?.releaseWalkPointerLock?.();
      chatInputEl.focus();
    }
  }
});

// ---------------- Clean Apple SF Login Gate, Minimalist Onboarding & Planet Guided Tour ----------------
let playedWorldEntryIntro = false;

onboardingTour = createOnboardingAndTourController({
  gateEl: loginGateEl,
  tourEl: tourOverlayEl,
  async onSignInGoogle() {
    await signInWithGoogle();
  },
  async onSaveOnboardingProfile(patch) {
    if (patch?.appearance) {
      engine?.setLocalAppearance?.(patch.appearance);
      syncAvatarSwatchDot(patch.appearance);
      mpClient?.sendProfile?.(patch.appearance);
    }
    if (currentUser && currentProfile) {
      try {
        currentProfile = await saveUserProfile(currentProfile, patch);
        characterBuilder?.setProfile?.(currentProfile);
        syncProfileButtonUI(currentProfile);
        mpClient?.setAuthUser?.(currentUser, currentProfile);
        vaxurHub?.notifyExternalStateChange?.();
        return currentProfile;
      } catch {
        currentProfile = { ...currentProfile, ...patch };
        characterBuilder?.setProfile?.(currentProfile);
        syncProfileButtonUI(currentProfile);
        vaxurHub?.notifyExternalStateChange?.();
        return currentProfile;
      }
    }
    return currentProfile;
  },
  onPreviewAppearance(app) {
    engine?.setLocalAppearance?.(app);
    syncAvatarSwatchDot(app);
  },
  onPreviewSolar() {},
  onFocusTourTarget(focus) {
    if (!engine || !focus) return;
    if (engine?.isInsideBuilding?.()) {
      engine?.exitCurrentBuilding?.();
    }
    if (engine?.isFirstPerson?.()) {
      engine?.setDragMode?.("pan");
    }
    if (focus.creationId) {
      engine?.focusCreationById?.(focus.creationId);
    } else if (typeof focus.x === "number" && typeof focus.z === "number") {
      engine?.focusOn?.(focus.x, focus.z, focus.zoom || 1.25);
    }
  },
  onTourVisibilityChange({ gateActive, tourActive }) {
    if (gateActive || tourActive) {
      engine?.releaseWalkPointerLock?.();
      hoverCard.hidden = true;
      closePlayerInteractionCard();
    }
    if (chatWrapEl) {
      chatWrapEl.hidden =
        isOgCapture || !currentUser || gateActive || tourActive || Boolean(vaxurHub?.isOpen?.());
    }
  },
  onFinishTour() {
    if (!isOgCapture && currentUser) {
      vaxurHub?.open?.({ view: "home", pushUrl: false });
    }
    if (currentProfile) {
      const firstName = (currentProfile.appearance?.name || currentProfile.displayName || "").split(/\s+/)[0];
      showToast(firstName ? `Bienvenido a VAXUR HUB, ${firstName}` : "Bienvenido a VAXUR HUB", 3200);
    }
  },
});

if (isOgCapture) {
  onboardingTour.hideAll();
} else {
  onboardingTour.showChecking();

  subscribeAuthState(async ({ user, profile, error }) => {
    currentUser = user;
    currentProfile = profile;

    if (!user || !profile) {
      playedWorldEntryIntro = false;
      initialRouteHydrated = false;
      sessionAdmitted = false;
      serverGateReason = null;
      pendingWorldEntry = null;
      lastBlockedLogReason = "";
      renderServerGateOverlay(null, 0);
      if (presenceHeartbeatTimer) {
        clearInterval(presenceHeartbeatTimer);
        presenceHeartbeatTimer = null;
      }
      if (unsubRoomChat) {
        unsubRoomChat();
        unsubRoomChat = null;
      }
      stopProximityChatRefresh();
      if (unsubUserRoles) {
        unsubUserRoles();
        unsubUserRoles = null;
      }
      if (unsubLivePresenceMonitor) {
        unsubLivePresenceMonitor();
        unsubLivePresenceMonitor = null;
      }
      if (unsubConnectionLogs) {
        unsubConnectionLogs();
        unsubConnectionLogs = null;
      }
      if (kickExpiryTimer) {
        clearTimeout(kickExpiryTimer);
        kickExpiryTimer = null;
      }
      userRolesMap = new Map();
      userModerationMap = new Map();
      livePresenceEntries = [];
      connectionLogEntries = [];
      roomChatMessages = [];
      localFallbackChatMessages = [];
      if (chatWrapEl) chatWrapEl.hidden = true;
      lastKnownAuthorizedWorker = false;
      closePlayerInteractionCard();
      adminPanel?.close?.({ pushUrl: false });
      meetingRoom?.close?.({ pushUrl: false });
      linearStation?.close?.({ pushUrl: false });
      linearStation?.clearCache?.();
      vaxurHub?.setAuthenticatedUser?.(null);
      mpClient?.setTrafficGateBlocked?.(false);
      mpClient?.setAuthUser?.(null, null);
      workspaceUI?.setAuthenticatedUser?.(null);
      syncProfileButtonUI(null);
      if (engine?.isInsideBuilding?.()) engine?.exitCurrentBuilding?.();
      if (engine?.isFirstPerson?.()) engine?.setDragMode?.("pan");
      suspendVirtualWorld();
      onboardingTour.showLogin();
      return;
    }

    if (profile.appearance) {
      engine?.setLocalAppearance?.(profile.appearance);
      syncAvatarSwatchDot(profile.appearance);
    }
    engine?.setWalkPerspective?.("third");
    engine?.setTimePhaseOverride?.("auto");

    // Re-attach cloud config listeners with authenticated credentials so pre-auth rejections never leave stale defaults
    startServerConfigSync({ forceRestart: true });
    startCampusConfigSync({ forceRestart: true });
    activeServerConfig = await refreshServerConfigFromCloud();
    if (currentUser?.uid !== user.uid) return;

    if (unsubUserRoles) {
      unsubUserRoles();
      unsubUserRoles = null;
    }
    unsubUserRoles = subscribeUserRoles((roles, moderation) => {
      const wasAuthorized = lastKnownAuthorizedWorker;
      userRolesMap = roles instanceof Map ? roles : new Map();
      userModerationMap = moderation instanceof Map ? moderation : new Map();
      const isNowAuthorized = isCurrentUserWorkerOrAdmin();
      lastKnownAuthorizedWorker = isNowAuthorized;

      syncProfileButtonUI(currentProfile);
      evaluateServerAccessGate({ logBlock: false });
      if (isNowAuthorized) {
        if (!wasAuthorized || !linearStation?.getOverview?.()) {
          void linearStation?.refreshData?.({ silent: true });
        }
      } else {
        enforceVisitorRestrictions({ announce: wasAuthorized });
      }
      if (selectedRemotePeer) renderPlayerInteractionCard();
      adminPanel?.refresh?.();
      meetingRoom?.refresh?.();
      vaxurHub?.notifyExternalStateChange?.();
    });

    syncAdminTelemetrySubscriptions();
    lastKnownAuthorizedWorker = isCurrentUserWorkerOrAdmin();
    if (lastKnownAuthorizedWorker) {
      void linearStation?.refreshData?.({ silent: true });
    }

    characterBuilder?.setProfile?.(profile);
    syncProfileButtonUI(profile);
    workspaceUI?.setAuthenticatedUser?.(profile);
    vaxurHub?.setAuthenticatedUser?.(user);
    mpClient?.setServerControlPolicy?.(activeServerConfig);
    evaluateServerAccessGate({ logBlock: true });
    mpClient?.setAuthUser?.(user, profile);
    syncActiveChatRoom(engine?.getCurrentRoomId?.() || "global");

    if (!serverGateReason) {
      void recordConnectionEvent({
        profile,
        event: "join",
        room: engine?.getCurrentRoomId?.() || "",
        onlineCount: Math.max(1, computeTrueOnlineCount()),
      });
    }

    if (presenceHeartbeatTimer) clearInterval(presenceHeartbeatTimer);
    if (!serverGateReason) {
      void updateLivePresence(profile, {
        online: true,
        currentRoomId: engine?.getCurrentRoomId?.() || "",
      });
    }
    presenceHeartbeatTimer = setInterval(() => {
      if (currentProfile && !serverGateReason && document.visibilityState === "visible") {
        void updateLivePresence(currentProfile, {
          online: true,
          currentRoomId: engine?.getCurrentRoomId?.() || "",
        });
      }
    }, 60_000);

    if (serverGateReason) {
      pendingWorldEntry = { user, profile, error };
    } else {
      pendingWorldEntry = null;
      completeAuthenticatedWorldEntry({ user, profile, error });
    }
  });
}

camPanBtn?.addEventListener("click", () => {
  engine?.setDragMode("pan");
  camPanBtn.blur();
});

camWalkBtn?.addEventListener("click", () => {
  hoverCard.hidden = true;
  if (engine?.isFirstPerson()) {
    camWalkBtn.blur();
    return;
  }
  if (uiState === "picking" || uiState === "composing") {
    hideError();
    chosenSpot = null;
    uiState = "idle";
    syncDockUI();
  }
  engine?.setDragMode("walk");
  camWalkBtn.blur();
});

recenterBtn?.addEventListener("click", () => {
  engine?.recenterCamera();
  engine?.setDragMode("pan");
  recenterBtn.blur();
});

function setHudMenuOpen(open) {
  if (!hudMenuBtn || !hudMenuDropdown) return;
  const isOpen = Boolean(open);
  hudMenuDropdown.hidden = !isOpen;
  hudMenuBtn.setAttribute("aria-expanded", isOpen ? "true" : "false");
  hudMenuBtn.classList.toggle("is-open", isOpen);
}

function syncHudMenuBadge() {
  if (!hudMenuBadge || !friendsBadge) return;
  const txt = (friendsBadge.textContent || "").trim();
  const hasUnread = !friendsBadge.hidden && txt.length > 0;
  hudMenuBadge.textContent = hasUnread ? txt : "";
  hudMenuBadge.hidden = !hasUnread;
}

if (friendsBadge && hudMenuBadge) {
  syncHudMenuBadge();
  const badgeObserver = new MutationObserver(syncHudMenuBadge);
  badgeObserver.observe(friendsBadge, {
    attributes: true,
    childList: true,
    characterData: true,
    subtree: true,
  });
}

hudMenuBtn?.addEventListener("click", (e) => {
  e.stopPropagation();
  const nextOpen = Boolean(hudMenuDropdown?.hidden);
  setHudMenuOpen(nextOpen);
  if (!nextOpen) hudMenuBtn.blur();
});

hudMenuDropdown?.addEventListener("click", (e) => {
  const item = e.target?.closest?.(".hud-menu-item");
  if (item) {
    setHudMenuOpen(false);
  }
});

document.addEventListener("pointerdown", (e) => {
  if (!hudMenuDropdown || hudMenuDropdown.hidden) return;
  if (hudMenuWrap && hudMenuWrap.contains(e.target)) return;
  setHudMenuOpen(false);
});

window.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    if (hudMenuDropdown && !hudMenuDropdown.hidden) {
      setHudMenuOpen(false);
      hudMenuBtn?.blur();
    }
    if (activeNpcDialogData) {
      closeNpcDialog();
    }
  }
});

window.addEventListener(
  "pointerdown",
  (e) => {
    if (e.pointerType === "touch" && !sawTouchInput) {
      sawTouchInput = true;
      syncWalkJoystickVisibility();
    }
  },
  { passive: true },
);

window.addEventListener("resize", () => {
  syncWalkJoystickVisibility();
});

window.addEventListener("orientationchange", () => {
  setTimeout(() => {
    syncWalkJoystickVisibility();
  }, 80);
});

syncResponsiveViewportFlags();

if (mobileJumpBtn) {
  mobileJumpBtn.addEventListener("pointerdown", (e) => {
    e.stopPropagation();
    e.preventDefault();
    mobileJumpBtn.classList.add("is-pressed");
    engine?.triggerLocalJump?.();
  });
  const releaseJump = () => mobileJumpBtn.classList.remove("is-pressed");
  mobileJumpBtn.addEventListener("pointerup", releaseJump);
  mobileJumpBtn.addEventListener("pointercancel", releaseJump);
}

if (mobileWaveBtn) {
  mobileWaveBtn.addEventListener("pointerdown", (e) => {
    e.stopPropagation();
    e.preventDefault();
    mobileWaveBtn.classList.add("is-pressed");
    engine?.triggerLocalWave?.();
    mpClient?.sendEmote("wave");
  });
  const releaseWave = () => mobileWaveBtn.classList.remove("is-pressed");
  mobileWaveBtn.addEventListener("pointerup", releaseWave);
  mobileWaveBtn.addEventListener("pointercancel", releaseWave);
}

if (mobileExitRoomBtn) {
  mobileExitRoomBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    void navigateToCampusZone(null, { pushUrl: true });
  });
}

window.addEventListener("blur", () => {
  if (joyPointerId !== null) resetWalkJoystick();
});

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState !== "visible" && joyPointerId !== null) {
    resetWalkJoystick();
  }
});

function updateWalkJoystickFromPoint(clientX, clientY) {
  if (!walkJoystick) return;
  const rect = walkJoystick.getBoundingClientRect();
  const cx = rect.left + rect.width * 0.5;
  const cy = rect.top + rect.height * 0.5;
  const maxPx = Math.max(24, rect.width * 0.31);
  const dx = clientX - cx;
  const dy = clientY - cy;
  const dist = Math.hypot(dx, dy);
  const clampedPx = Math.min(maxPx, dist);
  const ux = dist > 1e-4 ? dx / dist : 0;
  const uy = dist > 1e-4 ? dy / dist : 0;

  const maxSvg = 34;
  const svgX = ux * (clampedPx / maxPx) * maxSvg;
  const svgY = uy * (clampedPx / maxPx) * maxSvg;
  walkJoystickKnob?.setAttribute("transform", `translate(${svgX.toFixed(1)} ${svgY.toFixed(1)})`);

  const rawMag = clampedPx / maxPx;
  const deadzone = 0.08;
  const eff = rawMag <= deadzone ? 0 : (rawMag - deadzone) / (1 - deadzone);
  const moveRight = ux * eff;
  const moveFwd = -uy * eff;

  walkJoyUp?.classList.toggle("is-lit", moveFwd > 0.28);
  walkJoyDown?.classList.toggle("is-lit", moveFwd < -0.28);
  walkJoyLeft?.classList.toggle("is-lit", moveRight < -0.28);
  walkJoyRight?.classList.toggle("is-lit", moveRight > 0.28);

  engine?.setJoystickInput(moveRight, moveFwd);
}

if (walkJoystick) {
  walkJoystick.addEventListener("contextmenu", (e) => e.preventDefault());

  walkJoystick.addEventListener("pointerdown", (e) => {
    e.stopPropagation();
    e.preventDefault();
    if (joyPointerId !== null) return;
    joyPointerId = e.pointerId;
    walkJoystick.classList.add("is-active");
    hoverCard.hidden = true;
    try {
      walkJoystick.setPointerCapture(e.pointerId);
    } catch {
      // Synthetic pointer events in tests may omit active capture handles
    }
    updateWalkJoystickFromPoint(e.clientX, e.clientY);
  });

  walkJoystick.addEventListener("pointermove", (e) => {
    if (joyPointerId !== e.pointerId) return;
    e.stopPropagation();
    e.preventDefault();
    updateWalkJoystickFromPoint(e.clientX, e.clientY);
  });

  const endJoystickGesture = (e) => {
    if (joyPointerId !== e.pointerId) return;
    e.stopPropagation();
    resetWalkJoystick();
  };

  walkJoystick.addEventListener("pointerup", endJoystickGesture);
  walkJoystick.addEventListener("pointercancel", endJoystickGesture);
  walkJoystick.addEventListener("lostpointercapture", endJoystickGesture);
}

function syncDockUI() {
  if (isOgCapture) return;
  if (addBtn) addBtn.hidden = true;
  if (pickSpotPill) pickSpotPill.hidden = true;
  if (bottomBuilder) bottomBuilder.hidden = true;
  if (buildingPill) buildingPill.hidden = true;
  if (readyGotoBtn) readyGotoBtn.hidden = true;
  if (locateMineBtn) locateMineBtn.hidden = true;
  engine?.setSpotPickerState?.({ mode: "hidden" });
}

function showFormError(msg) {
  if (!formError) return;
  formError.textContent = msg;
  formError.hidden = false;
}

function hideError() {
  if (!formError) return;
  formError.hidden = true;
}

window.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    if (adminPanel?.isOpen?.()) {
      e.preventDefault();
      adminPanel.close({ pushUrl: true });
      return;
    }
    if (linearStation?.isOpen?.()) {
      e.preventDefault();
      linearStation.close({ pushUrl: true });
      return;
    }
    if (stationController?.isOpen?.()) {
      e.preventDefault();
      stationController.goBack();
      return;
    }
    if (
      characterBuilder?.isOpen?.() ||
      (avatarDialog &&
        (avatarDialog.open || (e.target instanceof Node && avatarDialog.contains(e.target)))) ||
      performance.now() - lastAvatarDialogCloseMs < 80
    ) {
      return;
    }
    if (engine?.isFirstPerson()) {
      e.preventDefault();
      hoverCard.hidden = true;
      engine?.setDragMode("pan");
    }
  }
});

worldCanvas.addEventListener("pointerleave", () => {
  hoverCard.hidden = true;
});

async function refreshLiveFeeds() {
  if (isStaticHostingMode) return;
  try {
    if (!currentUser) return;
    const res = await fetch("/api/feeds", {
      headers: await buildAuthHeaders(),
    });
    if (res.status === 404 || res.status === 405) {
      isStaticHostingMode = true;
      return;
    }
    if (!res.ok) return;
    const data = await parseJsonResponse(res);
    if (!data) {
      isStaticHostingMode = true;
      return;
    }
    if (data?.ok && data.feeds) {
      engine?.applyLiveFeeds(data.feeds);
    }
  } catch {
    // ignore transient feed errors
  }
}

async function refreshDailyEligibility() {
  if (isStaticHostingMode || isOgCapture) return;
  try {
    if (!currentUser) return;
    const res = await fetch("/api/world", {
      headers: await buildAuthHeaders(),
    });
    if (res.status === 404 || res.status === 405) {
      isStaticHostingMode = true;
      return;
    }
    if (!res.ok) return;
    const latest = await parseJsonResponse(res);
    if (!latest || !Array.isArray(latest.creations)) return;
    if (latest?.visitorToken) storeVisitorToken(latest.visitorToken);
    worldData = filterAllowedCampusWorld(latest);
    engine?.applyWorldSnapshot(worldData);
  } catch {
    // ignore transient network errors
  }
}

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") {
    refreshDailyEligibility();
  }
});

function handleWorldMessage(msg) {
  if (!msg || typeof msg !== "object") return;
  if ((msg.type === "creation_placed" || msg.type === "world_updated") && msg.world) {
    worldData = filterAllowedCampusWorld({
      ...msg.world,
      myCreationId,
    });
    engine?.applyWorldSnapshot(worldData);
    refreshLiveFeeds();
  }
}

if (!isOgCapture) {
  mpClient = createMultiplayerClient({
    multiplayerEnabled: !isOgCapture,
    getLocalPose: () => engine?.getLocalMultiplayerPose?.(),
    getLocalProfile: () => engine?.getLocalAppearance?.(),
    getExtraHeaders: () => buildVisitorHeaders(),
    onWorldMessage: handleWorldMessage,
    onWelcome(msg) {
      engine?.syncMultiplayerWelcome?.(msg?.players || []);
      if (typeof msg?.onlineCount === "number") {
        updateOnlinePill(msg.onlineCount);
      }
    },
    onPeerJoin(player, msg) {
      engine?.upsertRemotePlayer?.(player);
      if (typeof msg?.onlineCount === "number") {
        updateOnlinePill(msg.onlineCount);
      }
    },
    onPeerPose(poseMsg) {
      engine?.updateRemotePlayerPose?.(poseMsg);
    },
    onPeerProfile(profileMsg) {
      engine?.updateRemotePlayerProfile?.(profileMsg);
    },
    onPeerEmote(emoteMsg) {
      engine?.triggerRemotePlayerEmote?.(emoteMsg);
    },
    onPeerChat(chatMsg) {
      if (!chatMsg?.id || !chatMsg?.text) return;
      const peerProx = engine?.getRemotePeerProximity?.(chatMsg.id) || null;
      const rawRoom = chatMsg.room || peerProx?.room || null;
      const msgRoom = rawRoom && OFFICE_NAMES[rawRoom] ? rawRoom : "global";
      // Strict room isolation: entering a building annuls exterior chat and isolates room chat
      if (msgRoom !== activeChatRoomId) return;

      if (msgRoom === "global") {
        let dist = peerProx && Number.isFinite(peerProx.distance) ? peerProx.distance : null;
        if (dist === null && typeof chatMsg.x === "number" && typeof chatMsg.z === "number") {
          const localPos = engine?.getLocalAvatarPosition?.();
          if (localPos && Number.isFinite(localPos.x) && Number.isFinite(localPos.z)) {
            dist = Math.hypot(chatMsg.x - localPos.x, chatMsg.z - localPos.z);
          }
        }
        if (dist !== null && dist > PROXIMITY_CHAT_RADIUS) {
          return;
        }
      }

      engine?.showRemotePlayerChatBubble?.(chatMsg.id, chatMsg.text);
      const originPos =
        msgRoom === "global"
          ? {
              x: typeof chatMsg.x === "number" ? chatMsg.x : peerProx?.x,
              z: typeof chatMsg.z === "number" ? chatMsg.z : peerProx?.z,
            }
          : null;
      appendChatMessage(chatMsg.name || "Miembro HUB", chatMsg.text, originPos);
    },
    onPeerLeave(id, msg) {
      // Keep disconnected teammates visible as translucent offline ghosts at their last position
      engine?.setRemotePlayerOffline?.(id, true);
      voiceManager?.handlePeerLeave?.(id);
      if (typeof msg?.onlineCount === "number") {
        updateOnlinePill(msg.onlineCount);
      }
    },
    onVoiceSignal(msg) {
      void voiceManager?.handleVoiceSignal?.(msg);
    },
    onVoiceState(msg) {
      voiceManager?.handleVoiceState?.(msg);
    },
    onOnlineCountChange(count) {
      updateOnlinePill(count);
    },
  });
  mpClient?.setServerControlPolicy?.(activeServerConfig);
}

let leaveAlreadyRecorded = false;
function markOfflineOnLeave() {
  void workspaceUI?.finalizeActiveSession?.();
  void vaxurHub?.finalizeActiveTimer?.({ silent: true });
  voiceManager?.dispose?.();
  if (currentProfile) {
    const roomNow = engine?.getCurrentRoomId?.() || "";
    void mpClient?.markOfflineGracefully?.();
    if (!leaveAlreadyRecorded && !serverGateReason) {
      leaveAlreadyRecorded = true;
      void recordConnectionEvent({
        profile: currentProfile,
        event: "leave",
        room: roomNow,
        onlineCount: Math.max(0, computeTrueOnlineCount({ excludeSelf: true })),
      });
    }
    // Preserve lastRoomId / lastDeskId while marking offline so teammates see where you were last positioned
    void updateLivePresence(currentProfile, {
      online: false,
      currentRoomId: roomNow,
    });
  }
}

document.addEventListener("visibilitychange", () => {
  if (!currentProfile) return;
  if (document.visibilityState === "visible") {
    leaveAlreadyRecorded = false;
    if (!serverGateReason) {
      void updateLivePresence(currentProfile, {
        online: true,
        currentRoomId: engine?.getCurrentRoomId?.() || "",
      });
    }
  } else {
    void updateLivePresence(currentProfile, {
      online: false,
      currentRoomId: engine?.getCurrentRoomId?.() || "",
    });
  }
});

window.addEventListener("pagehide", markOfflineOnLeave);
window.addEventListener("beforeunload", markOfflineOnLeave);

window.__geminIslandMp = mpClient;

async function fetchStaticWorldSnapshot() {
  try {
    const res = await fetch("/world-snapshot.json", { cache: "no-cache" });
    if (res.ok) {
      const parsed = await parseJsonResponse(res);
      if (parsed && Array.isArray(parsed.creations)) {
        isStaticHostingMode = true;
        return parsed;
      }
    }
  } catch {
    // ignore
  }
  return null;
}

async function fetchInitialWorldWithRetry() {
  const retryDelaysMs = [650, 1300, 2200, 3200, 4500];
  for (let attempt = 0; attempt <= retryDelaysMs.length; attempt++) {
    try {
      const res = await fetch("/api/world", {
        headers: await buildAuthHeaders(),
        cache: "no-store",
      });
      if (res.status === 404 || res.status === 405) {
        return await fetchStaticWorldSnapshot();
      }
      if (res.ok) {
        const parsed = await parseJsonResponse(res);
        if (parsed && Array.isArray(parsed.creations)) {
          return parsed;
        }
        // Static SPA hosting often serves index.html (200 text/html) for /api/world
        if (parsed === null) {
          return await fetchStaticWorldSnapshot();
        }
      }
    } catch {
      // Transient server restart or proxy hiccup; retry below
    }
    if (attempt < retryDelaysMs.length) {
      await new Promise((resolve) => setTimeout(resolve, retryDelaysMs[attempt]));
    }
  }
  return await fetchStaticWorldSnapshot();
}

async function initWorld() {
  if (!engine || !currentUser) return;
  const loaded = await fetchInitialWorldWithRetry();
  if (loaded) {
    worldData = filterAllowedCampusWorld(loaded);
    if (worldData?.visitorToken) storeVisitorToken(worldData.visitorToken);
    engine?.applyWorldSnapshot(worldData);
    if (!isOgCapture) {
      uiState = "idle";
      syncDockUI();
      if (currentUser && currentProfile && window.location.pathname?.startsWith("/parcela/")) {
        applyRouteFromLocation(window.location.pathname);
      }
    }
  }

  refreshLiveFeeds();
  clearWorldTimers();
  worldTimers.push(setInterval(refreshLiveFeeds, 90_000));
  worldTimers.push(setInterval(refreshDailyEligibility, 10 * 60_000));
}

const worldTimers = [];
function clearWorldTimers() {
  while (worldTimers.length) clearInterval(worldTimers.pop());
}

let worldLoadPromise = null;
/** Lazy-loads the 3D engine. Only for authenticated, admitted users. */
async function ensureVirtualWorldLoaded() {
  if (!currentUser || !currentProfile || serverGateReason) return null;
  if (engine) return engine;
  if (!worldLoadPromise) {
    worldLoadPromise = (async () => {
      if (zoneLoaderEl) {
        zoneLoaderEl.hidden = false;
        zoneLoaderEl.classList.add("is-visible");
      }
      try {
        const mod = await import("./voxel/meadow_engine.js");
        if (!currentUser || !currentProfile) return null;
        instantiateEngine(mod.createMeadowWorldEngine);
        document.body.dataset.worldLoaded = "1";
        if (currentProfile.appearance) engine?.setLocalAppearance?.(currentProfile.appearance);
        engine?.setWalkPerspective?.("third");
        try {
          engine?.syncMultiplayerWelcome?.(mpClient?.getKnownPeers?.() || []);
        } catch {
          // ignore
        }
        await initWorld();
        return engine;
      } finally {
        if (zoneLoaderEl) {
          zoneLoaderEl.hidden = true;
          zoneLoaderEl.classList.remove("is-visible");
        }
        worldLoadPromise = null;
      }
    })();
  }
  return worldLoadPromise;
}

function suspendVirtualWorld() {
  clearWorldTimers();
  delete document.body.dataset.worldLoaded;
  try {
    engine?.syncMultiplayerWelcome?.([]);
  } catch {
    // ignore
  }
}
