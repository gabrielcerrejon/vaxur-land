import { createMeadowWorldEngine } from "./voxel/meadow_engine.js";
import { createCharacterBuilderController } from "./character_builder.js";
import { createMultiplayerClient } from "./multiplayer_client.js";
import { createVaxurStationController } from "./vaxur_stations.js";
import { createOfficeVoiceManager } from "./voice_chat.js";
import { createWorkspaceUI } from "./workspace_ui.js";
import {
  createOnboardingAndTourController,
  hasCompletedOnboarding,
} from "./onboarding_tour.js";
import {
  grantExplorerXp,
  saveUserProfile,
  sendRoomChatMessage,
  signInWithGoogle,
  signOutUser,
  subscribeAuthState,
  subscribeRoomChatMessages,
  updateLivePresence,
} from "./firebase_profile.js";

const urlParams = new URLSearchParams(location.search);
const isOgCapture = urlParams.get("og") === "1";
if (isOgCapture) {
  document.body.dataset.ogCapture = "1";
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
const avatarBtn = document.getElementById("avatar-btn");
const avatarSwatchDot = document.getElementById("avatar-swatch-dot");
const profileBtnImg = document.getElementById("profile-btn-img");
const profileBtnLabel = document.getElementById("profile-btn-label");
const profileBtnSep = document.getElementById("profile-btn-sep");
const profileBtnRole = document.getElementById("profile-btn-role");
const onlinePill = document.getElementById("online-pill");
const onlineCountEl = document.getElementById("online-count");
const interactPromptBtn = document.getElementById("interact-prompt");
const interactKeyEl = document.getElementById("interact-key");
const interactLabelEl = document.getElementById("interact-label");
const walkEscHintBtn = document.getElementById("walk-esc-hint");
const avatarDialog = document.getElementById("avatar-dialog");
const vaxurStationModal = document.getElementById("vaxur-station-modal");
const friendsBtn = document.getElementById("friends-btn");
const friendsBadge = document.getElementById("friends-badge");
const voiceDockEl = document.getElementById("vaxur-voice-dock");
const friendsDrawerEl = document.getElementById("vaxur-friends-drawer");
const deskPanelEl = document.getElementById("vaxur-desk-panel");
const madridTimeBtn = document.getElementById("madrid-time-btn");
const madridTimeLabel = document.getElementById("madrid-time-label");
const madridPhaseLabel = document.getElementById("madrid-phase-label");
const loginGateEl = document.getElementById("vaxur-login-gate");
const tourOverlayEl = document.getElementById("vaxur-tour-overlay");
const chatWrapEl = document.getElementById("vaxur-chat-wrap");
const chatChannelLabelEl = document.getElementById("vx-chat-channel-label");
const chatToggleBtnEl = document.getElementById("vx-chat-toggle-btn");
const chatLogEl = document.getElementById("vx-chat-log");
const chatFormEl = document.getElementById("vx-chat-form");
const chatInputEl = document.getElementById("vx-chat-input");
const playerCardEl = document.getElementById("vaxur-player-card");

let isStaticHostingMode = false;

const VAXUR_PILLAR_IDS = new Set([
  "c-vaxur-studio",
  "c-vaxur-ai",
  "c-vaxur-innova",
  "c-vaxur-numbers",
]);
const SOLAR_CYCLE_ORDER = ["auto", "dawn", "day", "sunset", "night"];
let currentSolarOverride = "auto";

function syncMadridTimeBadge(info) {
  if (!madridTimeBtn || !info) return;
  if (isOgCapture) {
    madridTimeBtn.hidden = true;
    return;
  }
  madridTimeBtn.hidden = false;
  if (madridTimeLabel) {
    madridTimeLabel.textContent = `MADRID ${info.timeText || "--:--"}`;
  }
  if (madridPhaseLabel) {
    madridPhaseLabel.textContent =
      info.override && info.override !== "auto"
        ? `${info.phaseLabel} (Vista)`
        : info.phaseLabel || "Auto";
  }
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
const visitedRoomsForXp = new Set();

function syncAvatarSwatchDot(app) {
  if (!avatarSwatchDot || !app || typeof app !== "object") return;
  const swatchColor =
    (typeof app.topColor === "string" && app.topColor) ||
    (typeof app.hatColor === "string" && app.hatColor) ||
    "#10b981";
  avatarSwatchDot.style.backgroundColor = swatchColor;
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
    if (avatarSwatchDot) avatarSwatchDot.hidden = true;
  } else {
    if (profileBtnImg) profileBtnImg.hidden = true;
    if (avatarSwatchDot) avatarSwatchDot.hidden = false;
  }
  if (profileBtnLabel) {
    const shortName = profile?.appearance?.name || profile?.displayName || "Perfil";
    profileBtnLabel.textContent = shortName.slice(0, 18);
  }
  if (profileBtnRole) {
    if (profile) {
      profileBtnRole.textContent = formatDivisionRole(profile.division);
      profileBtnRole.hidden = false;
      if (profileBtnSep) profileBtnSep.hidden = false;
    } else {
      profileBtnRole.hidden = true;
      if (profileBtnSep) profileBtnSep.hidden = true;
    }
  }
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
  if (isOgCapture || typeof count !== "number" || !Number.isFinite(count) || count < 1) {
    onlinePill.hidden = true;
    return;
  }
  const clean = Math.max(1, Math.trunc(count));
  if (onlineCountEl) {
    onlineCountEl.textContent = String(clean);
  }
  onlinePill.hidden = false;
}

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
  const showWalkMobile = !isOgCapture && currentCamMode === "walk" && isMobileWalkViewport();
  const insideRoom = !isOgCapture && Boolean(engine?.isInsideBuilding?.());
  if (walkJoystick) {
    walkJoystick.hidden = !showWalkMobile;
  }
  if (mobileActionRow) {
    mobileActionRow.hidden = !showWalkMobile;
  }
  if (mobileExitRoomBtn) {
    mobileExitRoomBtn.hidden = !insideRoom;
  }
  if (mobileActionPad) {
    mobileActionPad.hidden = !showWalkMobile && !insideRoom;
  }
  if (showWalkMobile) {
    document.body.dataset.walkMobile = "1";
  } else {
    delete document.body.dataset.walkMobile;
    resetWalkJoystick();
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
  if (walkEscHintBtn) {
    walkEscHintBtn.hidden = isOgCapture || !isWalk || isMobileWalkViewport();
  }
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
    await fetch("/api/traffic-incident", {
      method: "POST",
      headers: buildVisitorHeaders({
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
      hoverName.textContent = peer.name || "Miembro HQ";
      hoverFeed.textContent = `${formatDivisionRole(peer.division)} · Equipo VAXUR HQ`;
      hoverFeed.hidden = false;
      hoverStatus.textContent = "Clic para ver ficha o conectar";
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
    onSelectCreation(creation, reading) {
      if (!creation || isOgCapture) return;
      if (creation.id === "c-vaxur-central-fountain") {
        hoverCard.hidden = true;
        resetWalkJoystick();
        stationController?.openFountainPortal?.();
        return;
      }
      if (VAXUR_PILLAR_IDS.has(creation.id)) {
        hoverCard.hidden = true;
        resetWalkJoystick();
        engine?.releaseWalkPointerLock?.();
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
      if (window.innerWidth > 640) {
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
        return;
      }
      if (interactKeyEl) {
        interactKeyEl.textContent = promptInfo.keyHint || "E";
      }
      if (interactLabelEl) {
        interactLabelEl.textContent = promptInfo.label || "Interact";
      }
      interactPromptBtn.hidden = false;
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
        if (roomInfo.roomId && !visitedRoomsForXp.has(roomInfo.roomId)) {
          visitedRoomsForXp.add(roomInfo.roomId);
          void rewardExplorationXp(25, roomInfo.name || "Exploración");
        }
        workspaceUI?.setOfficeContext?.(roomInfo.roomId);
        syncActiveChatRoom(roomInfo.roomId || "global");
        void voiceManager?.joinRoom?.(roomInfo.roomId, roomInfo.name);
        if (currentProfile) {
          void updateLivePresence(currentProfile, {
            online: true,
            currentRoomId: roomInfo.roomId || "",
          });
        }
      } else {
        delete document.body.dataset.inInterior;
        syncWalkJoystickVisibility();
        stationController?.close();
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
        }
      }
    },
    onSeatChange(seatPose) {
      void workspaceUI?.handleSeatChange?.(seatPose);
    },
    onTrafficIncident(incident) {
      void reportTrafficIncidentToObserver(incident);
    },
    onTimeInfoChange(info) {
      syncMadridTimeBadge(info);
    },
  },
  { ogMode: isOgCapture, deferIntro: !isOgCapture },
);

syncMadridTimeBadge(engine.getMadridTimeInfo?.());

madridTimeBtn?.addEventListener("click", () => {
  const idx = SOLAR_CYCLE_ORDER.indexOf(currentSolarOverride);
  currentSolarOverride = SOLAR_CYCLE_ORDER[(idx + 1) % SOLAR_CYCLE_ORDER.length];
  const info = engine?.setTimePhaseOverride?.(currentSolarOverride);
  if (info) {
    syncMadridTimeBadge(info);
    showToast(
      currentSolarOverride === "auto"
        ? `Luz sincronizada con Madrid (${info.timeText} · ${info.phaseLabel})`
        : `Vista solar: ${info.phaseLabel}`,
      2400,
    );
  }
  madridTimeBtn.blur();
});

window.__geminIslandCam = () => engine.getCameraState();
window.__geminIslandEngine = engine;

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
        showToast("Perfil guardado en tu cuenta de Google", 2600);
      } catch {
        showToast("Perfil guardado localmente (revisa conexión a Firebase)", 3400);
      }
    }
  },
  onCameraViewChange() {
    engine?.setWalkPerspective?.("third");
  },
  onSolarPrefChange(pref) {
    currentSolarOverride = pref;
    const info = engine?.setTimePhaseOverride?.(pref);
    if (info) syncMadridTimeBadge(info);
  },
  onReplayTour() {
    if (engine?.isInsideBuilding?.()) {
      engine.exitCurrentBuilding?.();
    }
    if (engine?.isFirstPerson?.()) {
      engine.setDragMode?.("pan");
    }
    onboardingTour?.startPlanetTour?.(0);
  },
  async onSignOut() {
    try {
      voiceManager?.leaveRoom?.(false);
      await workspaceUI?.finalizeActiveSession?.();
      if (currentProfile) {
        await updateLivePresence(currentProfile, {
          online: false,
          currentRoomId: "",
          currentDeskId: "",
          activeTaskId: "",
          activeTaskKey: "",
          activeTaskTitle: "",
          activeTaskSource: "",
          workingSinceMs: 0,
        });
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
  sendVoiceSignal: (payload) => mpClient?.sendVoiceSignal?.(payload),
  sendVoiceState: (payload) => mpClient?.sendVoiceState?.(payload),
  getSelfId: () => mpClient?.getSelfId?.(),
  getSelfName: () =>
    currentProfile?.appearance?.name ||
    currentProfile?.displayName ||
    engine?.getLocalAppearance?.()?.name ||
    "Tú",
  onStateChange: (snapshot) => {
    workspaceUI?.handleVoiceSnapshot?.(snapshot);
  },
  onPeerVoiceState: (peerId, state) => {
    engine?.setRemotePlayerVoiceState?.(peerId, state);
  },
});

workspaceUI = createWorkspaceUI({
  voiceDockEl,
  friendsDrawerEl,
  friendsBtnEl: friendsBtn,
  friendsBadgeEl: friendsBadge,
  deskPanelEl,
  getMyProfile: () => currentProfile,
  voiceManager,
  onJoinOffice(officeId) {
    if (!officeId) return;
    hoverCard.hidden = true;
    resetWalkJoystick();
    engine?.enterBuildingById?.(officeId);
  },
  onStandUp() {
    engine?.standUpCurrentSeat?.();
  },
  onFriendsStateChange() {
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
      engine.setDragMode("pan");
    }
    engine?.focusCreationById?.(buildingId);
  },
  onEnterBuilding(buildingId) {
    hoverCard.hidden = true;
    resetWalkJoystick();
    engine?.enterBuildingById?.(buildingId);
  },
  onBuildAtSpot(x, z, plotCreation) {
    hoverCard.hidden = true;
    if (engine?.isFirstPerson?.()) {
      engine.setDragMode("pan");
    }
    if (plotCreation?.id) {
      engine?.focusCreationById?.(plotCreation.id);
    }
    if (myCreationId) {
      uiState = "placed";
      syncDockUI();
      showToast("Ya tienes un proyecto activo en VAXUR HQ.", 3600);
      return;
    }
    chosenSpot = { x: Number(x) || 0, z: Number(z) || 0 };
    uiState = "composing";
    syncDockUI();
    if (window.innerWidth > 640) {
      promptInput.focus({ preventScroll: true });
    }
  },
  onClose() {
    hoverCard.hidden = true;
  },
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

walkEscHintBtn?.addEventListener("click", () => {
  hoverCard.hidden = true;
  engine?.setDragMode("pan");
  walkEscHintBtn.blur();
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

function formatChatChannelLabel(roomId) {
  if (!roomId || roomId === "global") return "Chat • Vaxur HQ";
  return `Chat • ${OFFICE_NAMES[roomId] || roomId}`;
}

function renderRoomChatLog() {
  if (!chatLogEl || isOgCapture) return;
  const list = roomChatMessages.length > 0 ? roomChatMessages : localFallbackChatMessages;
  if (list.length === 0) {
    chatLogEl.innerHTML = `<div class="vx-chat-empty">Sin mensajes en ${escapeChatHtml(
      activeChatRoomId === "global" ? "Vaxur HQ" : OFFICE_NAMES[activeChatRoomId] || "esta sala",
    )} todavía. Pulsa T para escribir.</div>`;
    return;
  }
  chatLogEl.innerHTML = list
    .slice(-30)
    .map(
      (m) =>
        `<div class="vx-chat-msg"><strong>${escapeChatHtml(m.fromHandle || m.name || "Miembro HQ")}:</strong><span>${escapeChatHtml(m.text)}</span></div>`,
    )
    .join("");
  chatLogEl.scrollTop = chatLogEl.scrollHeight;
}

function syncActiveChatRoom(roomId = "global") {
  const nextRoom = roomId && OFFICE_NAMES[roomId] ? roomId : "global";
  activeChatRoomId = nextRoom;
  if (chatChannelLabelEl) {
    chatChannelLabelEl.textContent = formatChatChannelLabel(nextRoom);
  }
  if (unsubRoomChat) {
    unsubRoomChat();
    unsubRoomChat = null;
  }
  roomChatMessages = [];
  localFallbackChatMessages = [];
  if (!currentUser || isOgCapture) {
    renderRoomChatLog();
    return;
  }
  unsubRoomChat = subscribeRoomChatMessages(nextRoom, (msgs) => {
    roomChatMessages = msgs;
    renderRoomChatLog();
  });
  renderRoomChatLog();
}

function appendChatMessage(senderName, text) {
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
    fromHandle: senderName || "Miembro HQ",
    text,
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
  const rel = targetUid ? workspaceUI?.getRelationshipWithUid?.(targetUid) : "none";
  const dirInfo = targetUid ? workspaceUI?.getDirectoryProfile?.(targetUid) : null;
  const roomId = peer.room || dirInfo?.currentRoomId || "";
  const locText = roomId ? `En ${OFFICE_NAMES[roomId] || roomId}` : "En el campus exterior";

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
    roomId && roomId !== engine?.getCurrentRoomId?.()
      ? `<button type="button" class="vx-player-card-btn" data-pc-action="join-room" data-room-id="${escapeChatHtml(roomId)}">Ir a su sala</button>`
      : "";

  const initial = (peer.name || "V").slice(0, 1).toUpperCase();
  playerCardEl.innerHTML = `
    <div class="vx-player-card-head">
      <div class="vx-player-card-id">
        <span class="vx-player-card-avatar">${escapeChatHtml(initial)}</span>
        <div class="vx-player-card-meta">
          <div class="vx-player-card-name">${escapeChatHtml(peer.name || "Miembro HQ")}</div>
          <div class="vx-player-card-sub">${escapeChatHtml(formatDivisionRole(peer.division))} • ${escapeChatHtml(locText)}</div>
        </div>
      </div>
      <button type="button" class="vx-icon-close" data-pc-action="close" aria-label="Cerrar">×</button>
    </div>
    <div class="vx-player-card-actions">
      ${friendBtnHtml}
      ${dmBtnHtml}
      <button type="button" class="vx-player-card-btn" data-pc-action="wave">Saludar 👋</button>
      ${joinRoomBtnHtml}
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
    const name = selectedRemotePeer.name || "Miembro HQ";
    closePlayerInteractionCard();
    if (uid) workspaceUI?.openDirectChatWith?.(uid, name);
    return;
  }
  if (action === "join-room") {
    const roomId = btn.dataset.roomId;
    closePlayerInteractionCard();
    if (roomId) engine?.enterBuildingById?.(roomId);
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
  engine?.showLocalChatBubble?.(text);
  mpClient?.sendChat?.(text.slice(0, 140));
  if (currentUser && currentProfile) {
    const res = await sendRoomChatMessage(currentProfile, activeChatRoomId, text);
    if (!res?.ok) {
      appendChatMessage(myName, text);
    }
  } else {
    appendChatMessage(myName, text);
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
  if (document.body?.dataset?.loginGate === "1" || document.body?.dataset?.stationOpen === "1") return;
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
    if (patch?.solarPref) {
      currentSolarOverride = patch.solarPref;
      const info = engine?.setTimePhaseOverride?.(patch.solarPref);
      if (info) syncMadridTimeBadge(info);
    }
    if (currentUser && currentProfile) {
      try {
        currentProfile = await saveUserProfile(currentProfile, patch);
        characterBuilder?.setProfile?.(currentProfile);
        syncProfileButtonUI(currentProfile);
        mpClient?.setAuthUser?.(currentUser, currentProfile);
        return currentProfile;
      } catch {
        currentProfile = { ...currentProfile, ...patch };
        characterBuilder?.setProfile?.(currentProfile);
        syncProfileButtonUI(currentProfile);
        return currentProfile;
      }
    }
    return currentProfile;
  },
  onPreviewAppearance(app) {
    engine?.setLocalAppearance?.(app);
    syncAvatarSwatchDot(app);
  },
  onPreviewSolar(pref) {
    currentSolarOverride = pref;
    const info = engine?.setTimePhaseOverride?.(pref);
    if (info) syncMadridTimeBadge(info);
  },
  onFocusTourTarget(focus) {
    if (!engine || !focus) return;
    if (engine.isInsideBuilding?.()) {
      engine.exitCurrentBuilding?.();
    }
    if (engine.isFirstPerson?.()) {
      engine.setDragMode?.("pan");
    }
    if (focus.creationId) {
      engine.focusCreationById?.(focus.creationId);
    } else if (typeof focus.x === "number" && typeof focus.z === "number") {
      engine.focusOn?.(focus.x, focus.z, focus.zoom || 1.25);
    }
  },
  onTourVisibilityChange({ gateActive, tourActive }) {
    if (gateActive || tourActive) {
      engine?.releaseWalkPointerLock?.();
      hoverCard.hidden = true;
      closePlayerInteractionCard();
    }
    if (chatWrapEl) {
      chatWrapEl.hidden = isOgCapture || !currentUser || gateActive || tourActive;
    }
  },
  onFinishTour() {
    if (chatWrapEl && currentUser && !isOgCapture) {
      chatWrapEl.hidden = false;
    }
    playedWorldEntryIntro = true;
    engine?.startIntroAnimation?.();
    if (currentProfile) {
      const firstName = (currentProfile.appearance?.name || currentProfile.displayName || "").split(/\s+/)[0];
      showToast(firstName ? `Bienvenido a VAXUR HQ, ${firstName}` : "Bienvenido a VAXUR HQ", 3200);
    }
  },
});

if (isOgCapture) {
  onboardingTour.hideAll();
} else {
  onboardingTour.showChecking();

  subscribeAuthState(({ user, profile, error }) => {
    currentUser = user;
    currentProfile = profile;

    if (!user || !profile) {
      playedWorldEntryIntro = false;
      if (presenceHeartbeatTimer) {
        clearInterval(presenceHeartbeatTimer);
        presenceHeartbeatTimer = null;
      }
      if (unsubRoomChat) {
        unsubRoomChat();
        unsubRoomChat = null;
      }
      roomChatMessages = [];
      localFallbackChatMessages = [];
      if (chatWrapEl) chatWrapEl.hidden = true;
      closePlayerInteractionCard();
      mpClient?.setAuthUser?.(null, null);
      workspaceUI?.setAuthenticatedUser?.(null);
      syncProfileButtonUI(null);
      if (engine?.isInsideBuilding?.()) engine.exitCurrentBuilding?.();
      if (engine?.isFirstPerson?.()) engine.setDragMode?.("pan");
      onboardingTour.showLogin();
      return;
    }

    if (profile.appearance) {
      engine?.setLocalAppearance?.(profile.appearance);
      syncAvatarSwatchDot(profile.appearance);
    }
    engine?.setWalkPerspective?.("third");
    if (profile.solarPref) {
      currentSolarOverride = profile.solarPref;
      const info = engine?.setTimePhaseOverride?.(profile.solarPref);
      if (info) syncMadridTimeBadge(info);
    }

    characterBuilder?.setProfile?.(profile);
    syncProfileButtonUI(profile);
    workspaceUI?.setAuthenticatedUser?.(profile);
    mpClient?.setAuthUser?.(user, profile);
    syncActiveChatRoom(engine?.getCurrentRoomId?.() || "global");

    if (presenceHeartbeatTimer) clearInterval(presenceHeartbeatTimer);
    void updateLivePresence(profile, {
      online: true,
      currentRoomId: engine?.getCurrentRoomId?.() || "",
    });
    presenceHeartbeatTimer = setInterval(() => {
      if (currentProfile && document.visibilityState === "visible") {
        void updateLivePresence(currentProfile, {
          online: true,
          currentRoomId: engine?.getCurrentRoomId?.() || "",
        });
      }
    }, 20_000);

    if (!hasCompletedOnboarding(user.uid)) {
      onboardingTour.startOnboardingForProfile(user, profile);
    } else {
      onboardingTour.enterDirectlyAsReturningUser(user, profile);
      if (chatWrapEl) chatWrapEl.hidden = false;
      if (!playedWorldEntryIntro) {
        playedWorldEntryIntro = true;
        engine?.startIntroAnimation?.();
      }
      if (error) {
        showToast("Conectado con Google · sincronización Firestore pendiente", 3600);
      } else {
        showToast(`Bienvenido de nuevo, ${(profile.appearance?.name || profile.displayName || "").split(/\s+/)[0]}`, 3000);
      }
    }
  });
}

camPanBtn?.addEventListener("click", () => {
  engine.setDragMode("pan");
  camPanBtn.blur();
});

camWalkBtn?.addEventListener("click", () => {
  hoverCard.hidden = true;
  if (engine.isFirstPerson()) {
    camWalkBtn.blur();
    return;
  }
  if (uiState === "picking" || uiState === "composing") {
    hideError();
    chosenSpot = null;
    uiState = "idle";
    syncDockUI();
  }
  engine.setDragMode("walk");
  camWalkBtn.blur();
});

recenterBtn?.addEventListener("click", () => {
  engine.recenterCamera();
  engine.setDragMode("pan");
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
  if (walkEscHintBtn) {
    walkEscHintBtn.hidden = isOgCapture || currentCamMode !== "walk" || isMobileWalkViewport();
  }
});

window.addEventListener("orientationchange", () => {
  setTimeout(() => {
    syncWalkJoystickVisibility();
    if (walkEscHintBtn) {
      walkEscHintBtn.hidden = isOgCapture || currentCamMode !== "walk" || isMobileWalkViewport();
    }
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
    engine?.exitCurrentBuilding?.();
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

  addBtn.hidden = true;
  pickSpotPill.hidden = true;
  bottomBuilder.hidden = true;
  buildingPill.hidden = true;
  readyGotoBtn.hidden = true;
  locateMineBtn.hidden = true;

  if (myCreationId && uiState !== "ready") {
    uiState = "placed";
  }

  switch (uiState) {
    case "picking":
      pickSpotPill.hidden = false;
      engine.setSpotPickerState({
        mode: "picking",
        ...(chosenSpot ? { x: chosenSpot.x, z: chosenSpot.z } : {}),
      });
      break;
    case "composing":
      bottomBuilder.hidden = false;
      engine.setPreviewPrompt(promptInput.value);
      engine.setSpotPickerState({
        mode: "staked",
        x: chosenSpot?.x ?? 16,
        z: chosenSpot?.z ?? 10,
      });
      break;
    case "building":
      buildingPill.hidden = false;
      renderActiveJobLabel();
      engine.setSpotPickerState({
        mode: "building",
        x: chosenSpot?.x ?? 16,
        z: chosenSpot?.z ?? 10,
      });
      break;
    case "ready": {
      readyGotoBtn.hidden = false;
      const name = readyCreation?.name || "your creation";
      readyGotoLabel.textContent = `Ready · Go to ${name}`;
      engine.setSpotPickerState({ mode: "hidden" });
      break;
    }
    case "placed": {
      locateMineBtn.hidden = false;
      const mine = worldData?.creations?.find((c) => c.id === myCreationId);
      locateMineLabel.textContent = mine ? `Locate · ${mine.name}` : "Locate yours";
      engine.setSpotPickerState({ mode: "hidden" });
      break;
    }
    default:
      addBtn.hidden = false;
      engine.setSpotPickerState({ mode: "hidden" });
      break;
  }
}

async function pollActiveJob() {
  if (!activeJob || jobPollInFlight) return;
  jobPollInFlight = true;
  try {
    const res = await fetch(`/api/job?id=${encodeURIComponent(activeJob.jobId)}`, {
      headers: buildVisitorHeaders(),
    });
    if (!res.ok) return;
    const data = await parseJsonResponse(res);
    if (!data) return;
    if (data?.visitorToken) storeVisitorToken(data.visitorToken);
    if (!data.ok || !data.job) return;

    const job = data.job;
    if (job.status === "done") {
      stopJobTracking();
      sculptBtn.disabled = false;
      if (data.world) {
        worldData = data.world;
        engine.applyWorldSnapshot(worldData);
      }
      if (data.feeds) {
        engine.applyLiveFeeds(data.feeds);
      }
      myCreationId = job.creationId || data.world?.myCreationId || myCreationId;
      readyCreation =
        job.creation || worldData?.creations?.find((c) => c.id === myCreationId) || null;
      uiState = "ready";
      syncDockUI();
      return;
    }

    if (job.status === "failed") {
      stopJobTracking();
      sculptBtn.disabled = false;
      if (job.creationId) {
        myCreationId = job.creationId;
        uiState = "placed";
        syncDockUI();
        return;
      }
      uiState = "composing";
      syncDockUI();
      showFormError(job.error || "Could not build that right now — try again.");
      return;
    }

    activeJob = { ...job };
    renderActiveJobLabel();
  } catch {
    // ignore transient poll hiccups; next tick or WS broadcast will recover
  } finally {
    jobPollInFlight = false;
  }
}

function startTrackingJob(jobInfo) {
  stopJobTracking();
  activeJob = { ...jobInfo };
  uiState = "building";
  syncDockUI();

  jobPollInterval = setInterval(() => {
    if (uiState === "building" && activeJob) {
      pollActiveJob();
    }
  }, 2500);
}

// Dynamically resize the 3D staked plot on the island as the visitor describes tiny vs colossal subjects!
promptInput.addEventListener("input", () => {
  engine.setPreviewPrompt(promptInput.value);
});

// 1. Click "+ Add" -> pick where on the island it will go
addBtn.addEventListener("click", () => {
  if (engine.isFirstPerson()) {
    engine.setDragMode("pan");
  }
  if (myCreationId) {
    uiState = "placed";
    syncDockUI();
    return;
  }
  hoverCard.hidden = true;
  engine.setPreviewPrompt(promptInput.value);
  uiState = "picking";
  syncDockUI();
});

cancelPickBtn.addEventListener("click", () => {
  chosenSpot = null;
  uiState = "idle";
  syncDockUI();
});

moveSpotBtn.addEventListener("click", () => {
  uiState = "picking";
  syncDockUI();
});

closeBuilderBtn.addEventListener("click", () => {
  hideError();
  chosenSpot = null;
  uiState = "idle";
  syncDockUI();
});

window.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    if (stationController?.isOpen?.()) {
      e.preventDefault();
      stationController.close();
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
    if (uiState === "picking" || uiState === "composing") {
      e.preventDefault();
      hideError();
      chosenSpot = null;
      uiState = "idle";
      syncDockUI();
    } else if (engine.isFirstPerson()) {
      e.preventDefault();
      hoverCard.hidden = true;
      engine.setDragMode("pan");
    }
  }
});

worldCanvas.addEventListener("pointerleave", () => {
  hoverCard.hidden = true;
});

readyGotoBtn.addEventListener("click", () => {
  if (!myCreationId) return;
  hoverCard.hidden = true;
  uiState = "placed";
  syncDockUI();
  engine.focusCreationById(myCreationId);
  const mine = worldData?.creations?.find((c) => c.id === myCreationId) || readyCreation;
  if (mine) {
    const desc = mine.description || mine.behavior?.statusLine || "";
    showToast(desc ? `${mine.name} — ${desc}` : mine.name, 4600);
  }
});

locateMineBtn.addEventListener("click", () => {
  if (!myCreationId) return;
  hoverCard.hidden = true;
  engine.focusCreationById(myCreationId);
  const mine = worldData?.creations?.find((c) => c.id === myCreationId);
  if (mine) {
    const desc = mine.description || mine.behavior?.statusLine || "";
    showToast(desc ? `${mine.name} — ${desc}` : mine.name);
  }
});

async function resizeImageFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read image file"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Unsupported image format"));
      img.onload = () => {
        const maxSide = 960;
        let { width, height } = img;
        if (width > maxSide || height > maxSide) {
          if (width >= height) {
            height = Math.round((height * maxSide) / width);
            width = maxSide;
          } else {
            width = Math.round((width * maxSide) / height);
            height = maxSide;
          }
        }
        const c = document.createElement("canvas");
        c.width = Math.max(1, width);
        c.height = Math.max(1, height);
        const ctx = c.getContext("2d");
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, c.width, c.height);
        ctx.drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL("image/jpeg", 0.86));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function showFormError(msg) {
  formError.textContent = msg;
  formError.hidden = false;
}

function hideError() {
  formError.hidden = true;
}

async function handleSelectedFile(file) {
  if (!file || !file.type.startsWith("image/")) {
    showFormError("Choose a PNG, JPG, or WebP image.");
    return;
  }
  hideError();
  try {
    selectedImageDataUrl = await resizeImageFile(file);
    dropPreviewImg.src = selectedImageDataUrl;
    dropEmpty.hidden = true;
    dropPreviewWrap.hidden = false;
  } catch (err) {
    showFormError(err.message || "Could not process that image.");
  }
}

imageInput.addEventListener("change", () => {
  const file = imageInput.files?.[0];
  if (file) handleSelectedFile(file);
});

clearImageBtn.addEventListener("click", (e) => {
  e.preventDefault();
  e.stopPropagation();
  selectedImageDataUrl = null;
  imageInput.value = "";
  dropPreviewImg.removeAttribute("src");
  dropPreviewWrap.hidden = true;
  dropEmpty.hidden = false;
});

dropZone.addEventListener("dragover", (e) => {
  e.preventDefault();
  dropZone.classList.add("dragover");
});
dropZone.addEventListener("dragleave", () => {
  dropZone.classList.remove("dragover");
});
dropZone.addEventListener("drop", (e) => {
  e.preventDefault();
  dropZone.classList.remove("dragover");
  const file = e.dataTransfer?.files?.[0];
  if (file) handleSelectedFile(file);
});

window.addEventListener("paste", (e) => {
  if (uiState !== "composing") return;
  const items = e.clipboardData?.items || [];
  for (const item of items) {
    if (item.type.startsWith("image/")) {
      const f = item.getAsFile();
      if (f) handleSelectedFile(f);
      break;
    }
  }
});

// Enqueue build into the multi-user workshop queue -> close builder immediately so visitor can explore while watching live build stages!
sculptBtn.addEventListener("click", async () => {
  if (uiState === "building") return;
  hideError();
  if (isStaticHostingMode) {
    showFormError("La creación con IA requiere servidor backend; en hosting estático puedes explorar, usar chat/voz y añadir amigos.");
    return;
  }
  const prompt = promptInput.value.trim();
  if (!prompt && !selectedImageDataUrl) {
    showFormError("Add a photo or short description first.");
    return;
  }

  engine.setPreviewPrompt(prompt);
  const spotX = chosenSpot?.x ?? null;
  const spotZ = chosenSpot?.z ?? null;

  uiState = "building";
  sculptBtn.disabled = true;
  buildingPillLabel.textContent = "Approving query…";
  if (buildingPillSub) {
    buildingPillSub.textContent = "Being built with Gemini 4 Hydrogen";
  }
  syncDockUI();

  try {
    const res = await fetch("/api/build", {
      method: "POST",
      headers: buildVisitorHeaders({
        "content-type": "application/json",
        "x-meadow-client": "1",
      }),
      body: JSON.stringify({
        prompt,
        imageDataUrl: selectedImageDataUrl || undefined,
        x: spotX,
        z: spotZ,
      }),
    });
    const data = await parseJsonResponse(res);
    if (!data) {
      sculptBtn.disabled = false;
      uiState = "composing";
      syncDockUI();
      showFormError("Server is reconnecting — please try again in a moment.");
      return;
    }
    if (data?.visitorToken) storeVisitorToken(data.visitorToken);

    if (!res.ok || !data.ok) {
      sculptBtn.disabled = false;
      if (data.alreadyPlaced && data.myCreationId) {
        myCreationId = data.myCreationId;
        uiState = "placed";
        syncDockUI();
        return;
      }
      uiState = "composing";
      syncDockUI();
      showFormError(data.error || "Could not build that right now — try again.");
      return;
    }

    if (data.job) {
      startTrackingJob(data.job);
      return;
    }

    // Direct synchronous fallback if ever returned
    sculptBtn.disabled = false;
    worldData = data.world;
    myCreationId = data.creation.id;
    readyCreation = data.creation;
    if (data.feeds) engine.applyLiveFeeds(data.feeds);
    engine.applyWorldSnapshot(worldData);
    uiState = "ready";
    syncDockUI();
  } catch {
    sculptBtn.disabled = false;
    uiState = "composing";
    syncDockUI();
    showFormError("Network hiccup while building — try again.");
  }
});

promptInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    sculptBtn.click();
  }
});

async function refreshLiveFeeds() {
  if (isStaticHostingMode) return;
  try {
    const res = await fetch("/api/feeds", {
      headers: { accept: "application/json" },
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
      engine.applyLiveFeeds(data.feeds);
    }
  } catch {
    // ignore transient feed errors
  }
}

async function refreshDailyEligibility() {
  if (isStaticHostingMode || isOgCapture || uiState === "building" || uiState === "ready") return;
  try {
    const res = await fetch("/api/world", {
      headers: buildVisitorHeaders(),
    });
    if (res.status === 404 || res.status === 405) {
      isStaticHostingMode = true;
      return;
    }
    if (!res.ok) return;
    const latest = await parseJsonResponse(res);
    if (!latest || !Array.isArray(latest.creations)) return;
    if (latest?.visitorToken) storeVisitorToken(latest.visitorToken);
    worldData = latest;
    myCreationId = latest.myCreationId || null;
    engine.applyWorldSnapshot(worldData);
    if (latest.myActiveJob && !myCreationId) {
      startTrackingJob(latest.myActiveJob);
    } else if (!myCreationId && uiState === "placed") {
      uiState = "idle";
      syncDockUI();
    }
  } catch {
    // ignore transient network errors
  }
}

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") {
    if (uiState === "building" && activeJob) {
      pollActiveJob();
    } else {
      refreshDailyEligibility();
    }
  }
});

function handleWorldMessage(msg) {
  if (!msg || typeof msg !== "object") return;
  if (msg.type === "queue_tick" && activeJob && uiState === "building") {
    const qIdx = Array.isArray(msg.queuedIds) ? msg.queuedIds.indexOf(activeJob.jobId) : -1;
    const activeEntry = Array.isArray(msg.sculpting)
      ? msg.sculpting.find((s) => s.jobId === activeJob.jobId)
      : null;
    if (qIdx >= 0) {
      activeJob.status = "queued";
      activeJob.phase = "queued";
      activeJob.position = qIdx + 1;
      renderActiveJobLabel();
    } else if (activeEntry) {
      activeJob.status = "sculpting";
      if (activeEntry.phase) {
        activeJob.phase = activeEntry.phase;
      } else if (activeJob.phase === "queued") {
        activeJob.phase = "sculpting";
      }
      activeJob.position = 0;
      renderActiveJobLabel();
    }
    pollActiveJob();
    return;
  }

  if ((msg.type === "creation_placed" || msg.type === "world_updated") && msg.world) {
    worldData = {
      ...msg.world,
      myCreationId,
    };
    engine.applyWorldSnapshot(worldData);
    if (uiState === "building" && activeJob) {
      pollActiveJob();
    } else if (uiState === "placed" || uiState === "ready") {
      syncDockUI();
    }
    refreshLiveFeeds();

    if (
      msg.type === "creation_placed" &&
      msg.creation &&
      msg.creation.id !== myCreationId &&
      uiState !== "building"
    ) {
      showToast(`Se ha añadido "${msg.creation.name}" a VAXUR HQ`, 4200);
    }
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
      engine?.showRemotePlayerChatBubble?.(chatMsg.id, chatMsg.text);
      appendChatMessage(chatMsg.name || "Miembro HQ", chatMsg.text);
    },
    onPeerLeave(id, msg) {
      engine?.removeRemotePlayer?.(id);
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
}

function markOfflineOnLeave() {
  void workspaceUI?.finalizeActiveSession?.();
  voiceManager?.dispose?.();
  if (currentProfile) {
    void updateLivePresence(currentProfile, {
      online: false,
      currentRoomId: "",
      currentDeskId: "",
    });
  }
}

document.addEventListener("visibilitychange", () => {
  if (!currentProfile) return;
  if (document.visibilityState === "visible") {
    void updateLivePresence(currentProfile, {
      online: true,
      currentRoomId: engine?.getCurrentRoomId?.() || "",
    });
  } else {
    void updateLivePresence(currentProfile, {
      online: false,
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
        headers: buildVisitorHeaders(),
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
  const loaded = await fetchInitialWorldWithRetry();
  if (loaded) {
    worldData = loaded;
    if (worldData?.visitorToken) storeVisitorToken(worldData.visitorToken);
    myCreationId = worldData.myCreationId || myCreationId || null;
    engine.applyWorldSnapshot(worldData);
    if (!isOgCapture) {
      if (myCreationId) {
        uiState = "placed";
        syncDockUI();
      } else if (worldData.myActiveJob) {
        startTrackingJob(worldData.myActiveJob);
      } else {
        uiState = "idle";
        syncDockUI();
      }
    }
  }

  refreshLiveFeeds();
  if (!isOgCapture) {
    setInterval(refreshLiveFeeds, 90_000);
    setInterval(refreshDailyEligibility, 10 * 60_000);
  }
}

initWorld();
