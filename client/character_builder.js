// Interactive Google Profile & 3D Voxel Avatar Controller for VAXUR HUB.
// Combines Google account identity, Level/XP progression, Division, Camera/Solar UI preferences,
// and live 3D voxel character customization on an obsidian-emerald turntable.

import * as THREE from "three";
import {
  AVATAR_LABELS,
  AVATAR_OPTIONS,
  buildCharacterAvatarRig,
  loadSavedAppearance,
  randomizeAppearance,
  sanitizeAppearance,
  saveAppearance,
} from "./voxel/character_system.js";
import {
  OFFICE_LABELS,
  VAXUR_DIVISIONS,
  fetchMyWorkSessions,
} from "./firebase_profile.js";

const BACK_MOUNTED_GEAR = new Set([]);

const CATEGORIES = [
  { id: "profile", label: "Perfil" },
  { id: "head", label: "Cabeza" },
  { id: "body", label: "Cuerpo" },
  { id: "outfit", label: "Vestimenta" },
  { id: "gear", label: "Accesorios" },
  { id: "activity", label: "Actividad" },
];

const DIVISION_LABELS = Object.freeze({
  Explorer: "HQ · General",
  Studio: "Studio",
  AI: "AI",
  Innova: "Innova",
  Numbers: "Numbers",
});

const DIVISION_ROLE_TAGS = Object.freeze({
  Explorer: "HQ",
  Studio: "STUDIO",
  AI: "AI",
  Innova: "INNOVA",
  Numbers: "NUMBERS",
});

const SOLAR_LABELS = [
  { id: "auto", label: "Auto (Madrid)" },
  { id: "dawn", label: "Amanecer" },
  { id: "day", label: "Día" },
  { id: "sunset", label: "Atardecer" },
  { id: "night", label: "Noche" },
];

function createPedestalShadowTexture() {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const g = c.getContext("2d");
  const grad = g.createRadialGradient(64, 64, 8, 64, 64, 60);
  grad.addColorStop(0.0, "rgba(15, 23, 42, 0.16)");
  grad.addColorStop(0.55, "rgba(15, 23, 42, 0.08)");
  grad.addColorStop(1.0, "rgba(15, 23, 42, 0.0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createCharacterBuilderController({
  dialogEl: providedDialogEl = null,
  onChange = null,
  onSave = null,
  onCameraViewChange = null,
  onSolarPrefChange = null,
  onSignOut = null,
  onReplayTour = null,
  getActiveWork = null,
} = {}) {
  let dialogEl = providedDialogEl;
  if (!dialogEl && typeof document !== "undefined") {
    dialogEl = document.getElementById("avatar-dialog");
    if (!dialogEl) {
      dialogEl = document.createElement("dialog");
      dialogEl.id = "avatar-dialog";
      document.body.appendChild(dialogEl);
    }
  }

  dialogEl.classList.add("avatar-dialog");
  dialogEl.setAttribute("closedby", "any");

  let draft = loadSavedAppearance();
  let profileMeta = {
    uid: null,
    email: "",
    displayName: draft.name || "VAXUR Member",
    photoURL: "",
    division: "Explorer",
    bio: "",
    level: 1,
    xp: 0,
    cameraViewPref: "third",
    solarPref: "auto",
  };
  let activeCategory = "profile";
  let isSaving = false;
  let activitySessions = [];
  let activityLoading = false;

  function formatActivityDuration(secVal) {
    const sec = Math.max(0, Math.floor(Number(secVal) || 0));
    if (sec < 60) return `${sec}s`;
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    if (h > 0) return `${h}h ${m}m`;
    return `${m} min`;
  }

  async function refreshActivitySessions() {
    if (!profileMeta.uid) {
      activitySessions = [];
      return;
    }
    activityLoading = true;
    if (dialogEl.open && activeCategory === "activity") {
      renderControls();
    }
    try {
      activitySessions = await fetchMyWorkSessions(profileMeta.uid);
    } catch {
      activitySessions = [];
    } finally {
      activityLoading = false;
      if (dialogEl.open && activeCategory === "activity") {
        renderControls();
      }
    }
  }

  dialogEl.innerHTML = `
    <div class="cb-shell" tabindex="-1" autofocus>
      <div class="cb-stage">
        <div class="vx-prof-stage-head">
          <div class="vx-prof-identity">
            <img class="vx-prof-avatar-img" alt="" hidden />
            <div class="vx-prof-avatar-fallback" aria-hidden="true">VX</div>
            <div class="vx-prof-id-copy">
              <div class="vx-prof-display-name">VAXUR Member</div>
              <div class="vx-prof-email">Sin iniciar sesión</div>
            </div>
          </div>
          <span class="vx-prof-div-badge">HQ</span>
        </div>
        <div class="cb-canvas-wrap">
          <canvas class="cb-preview-canvas" aria-label="Vista 3D de tu perfil"></canvas>
        </div>
        <div class="vx-prof-xp-bar-wrap">
          <div class="vx-prof-xp-meta">
            <span class="vx-prof-level-tag">VAXUR // HUB</span>
            <span class="vx-prof-xp-text">Arrastra para girar</span>
          </div>
        </div>
      </div>
      <div class="cb-panel">
        <div class="cb-top-row">
          <input
            type="text"
            id="cb-name-input"
            name="vaxur_profile_handle"
            class="cb-name-input"
            placeholder="Nombre en VAXUR HUB"
            maxlength="24"
            aria-label="Nombre de perfil"
            autocomplete="off"
            autocorrect="off"
            data-form-type="other"
            data-lpignore="true"
            spellcheck="false"
            readonly
          />
          <button type="button" class="cb-close-btn" aria-label="Cerrar">&times;</button>
        </div>
        <div class="cb-tabs" role="tablist" aria-label="Secciones de perfil"></div>
        <div class="cb-body"></div>
        <div class="cb-footer">
          <button type="button" class="cb-btn cb-btn-secondary" data-cb-action="randomize" aria-label="Aleatorio">
            <svg class="cb-btn-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <rect x="3" y="3" width="18" height="18" rx="4" />
              <circle cx="8.5" cy="8.5" r="1.2" fill="currentColor" />
              <circle cx="15.5" cy="8.5" r="1.2" fill="currentColor" />
              <circle cx="12" cy="12" r="1.2" fill="currentColor" />
              <circle cx="8.5" cy="15.5" r="1.2" fill="currentColor" />
              <circle cx="15.5" cy="15.5" r="1.2" fill="currentColor" />
            </svg>
            <span>Aleatorio</span>
          </button>
          <button type="button" class="cb-btn cb-btn-secondary" data-cb-action="wave" aria-label="Saludar">
            <span>Saludar</span>
          </button>
          <button type="button" class="cb-btn cb-btn-primary" data-cb-action="save">
            <span>Guardar perfil</span>
          </button>
        </div>
      </div>
    </div>
  `;

  const shellEl = dialogEl.querySelector(".cb-shell");
  const stageEl = dialogEl.querySelector(".cb-stage");
  const canvasWrapEl = dialogEl.querySelector(".cb-canvas-wrap");
  const canvasEl = dialogEl.querySelector(".cb-preview-canvas");
  const nameInputEl = dialogEl.querySelector(".cb-name-input");
  const closeBtnEl = dialogEl.querySelector(".cb-close-btn");
  const tabsEl = dialogEl.querySelector(".cb-tabs");
  const bodyEl = dialogEl.querySelector(".cb-body");
  const randomizeBtnEl = dialogEl.querySelector('[data-cb-action="randomize"]');
  const waveBtnEl = dialogEl.querySelector('[data-cb-action="wave"]');
  const saveBtnEl = dialogEl.querySelector('[data-cb-action="save"]');

  const profAvatarImg = dialogEl.querySelector(".vx-prof-avatar-img");
  const profAvatarFallback = dialogEl.querySelector(".vx-prof-avatar-fallback");
  const profDisplayNameEl = dialogEl.querySelector(".vx-prof-display-name");
  const profEmailEl = dialogEl.querySelector(".vx-prof-email");
  const profDivBadgeEl = dialogEl.querySelector(".vx-prof-div-badge");

  const onBackdropClick = (e) => {
    if (e.target === dialogEl) {
      dialogEl.close();
    }
  };
  dialogEl.addEventListener("click", onBackdropClick);

  const stopWorldKeys = (e) => {
    if (e.key !== "Escape") {
      e.stopPropagation();
    }
  };
  dialogEl.addEventListener("keydown", stopWorldKeys);
  dialogEl.addEventListener("keyup", stopWorldKeys);

  function syncProfileHeaderDOM() {
    const cleanName = (profileMeta.displayName || draft.name || "VAXUR Member").trim();
    if (profDisplayNameEl) profDisplayNameEl.textContent = cleanName;
    if (profEmailEl) profEmailEl.textContent = profileMeta.email || "Cuenta de Google conectada";
    if (profDivBadgeEl) {
      profDivBadgeEl.textContent = DIVISION_ROLE_TAGS[profileMeta.division] || "HQ";
    }

    if (profileMeta.photoURL && profAvatarImg) {
      profAvatarImg.src = profileMeta.photoURL;
      profAvatarImg.hidden = false;
      if (profAvatarFallback) profAvatarFallback.hidden = true;
    } else {
      if (profAvatarImg) profAvatarImg.hidden = true;
      if (profAvatarFallback) {
        profAvatarFallback.hidden = false;
        profAvatarFallback.textContent = cleanName.slice(0, 2).toUpperCase();
      }
    }
  }

  // ---------------- Dedicated Mini 3D Preview Stage ----------------
  let renderer = null;
  let scene = null;
  let camera = null;
  let previewRig = null;
  let shadowTex = null;
  let pedestalGeo = null;
  let pedestalMat = null;
  let shadowGeo = null;
  let shadowMat = null;
  let resizeObserver = null;

  let rafId = 0;
  let lastFrameMs = 0;
  let elapsedSec = 0;
  let previewYaw = -0.22;
  let goalPreviewYaw = -0.22;
  let yawVelocity = 0;
  let isDragging = false;
  let dragPointerId = null;
  let dragStartX = 0;
  let dragMoved = 0;
  let waveTimer = 0;
  let hopY = 0;
  let hopVy = 0;
  let goalCamY = 1.24;
  let goalLookY = 1.15;
  let goalCamDist = 4.45;
  let curCamY = 1.24;
  let curLookY = 1.15;
  let curCamDist = 4.45;

  function triggerCheerReaction(kind = "hop") {
    if (kind === "wave") {
      waveTimer = 2.0;
      hopVy = Math.max(hopVy, 2.0);
      hopY = Math.max(hopY, 0.01);
    } else {
      hopVy = 2.4;
      hopY = Math.max(hopY, 0.01);
    }
  }

  function ensurePreviewStage() {
    if (scene || !canvasEl) return;

    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(38, 1, 0.1, 30);

    const hemi = new THREE.HemisphereLight(0xffffff, 0xd8e2ee, 1.45);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfffaf0, 1.85);
    keyLight.position.set(3.4, 5.6, 4.4);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xdbeafe, 0.65);
    fillLight.position.set(-3.6, 2.6, 2.8);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0x94a3b8, 0.48);
    rimLight.position.set(-1.8, 3.8, -4.2);
    scene.add(rimLight);

    // Clean architectural light stone pedestal disc + subtle ambient shadow disc
    pedestalGeo = new THREE.CylinderGeometry(0.76, 0.82, 0.09, 32);
    pedestalMat = new THREE.MeshStandardMaterial({
      color: "#e2e8f0",
      roughness: 0.48,
      metalness: 0.14,
    });
    const pedestal = new THREE.Mesh(pedestalGeo, pedestalMat);
    pedestal.position.y = -0.046;
    scene.add(pedestal);

    shadowTex = createPedestalShadowTexture();
    shadowGeo = new THREE.PlaneGeometry(1.24, 1.24);
    shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
    });
    const shadowDisc = new THREE.Mesh(shadowGeo, shadowMat);
    shadowDisc.rotation.x = -Math.PI * 0.5;
    shadowDisc.position.y = 0.003;
    scene.add(shadowDisc);

    previewRig = buildCharacterAvatarRig(draft, {
      isLocalPlayer: false,
      scale: 0.145,
      castShadow: false,
      enableOutline: false,
    });
    scene.add(previewRig.root);

    try {
      renderer = new THREE.WebGLRenderer({
        canvas: canvasEl,
        alpha: true,
        antialias: true,
        powerPreference: "high-performance",
      });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.06;
      renderer.setClearColor(0x000000, 0);
    } catch {
      renderer = null;
    }

    if (typeof ResizeObserver !== "undefined" && stageEl) {
      resizeObserver = new ResizeObserver(() => {
        if (dialogEl.open) syncCanvasSize();
      });
      resizeObserver.observe(stageEl);
      if (canvasWrapEl) resizeObserver.observe(canvasWrapEl);
      if (canvasEl) resizeObserver.observe(canvasEl);
    }
  }

  let lastCanvasW = 0;
  let lastCanvasH = 0;
  let lastCanvasDpr = 0;

  function syncCanvasSize(force = false) {
    if (!renderer || !camera || !canvasEl) return;
    const host = canvasWrapEl || canvasEl;
    const rect = host.getBoundingClientRect();
    const w = Math.round(rect.width || canvasEl.clientWidth || 0);
    const h = Math.round(rect.height || canvasEl.clientHeight || 0);
    if (w < 8 || h < 8) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (!force && w === lastCanvasW && h === lastCanvasH && dpr === lastCanvasDpr) return;
    lastCanvasW = w;
    lastCanvasH = h;
    lastCanvasDpr = dpr;
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  function updateCategoryFraming() {
    if (activeCategory === "head") {
      goalCamY = 1.72;
      goalLookY = 1.66;
      goalCamDist = 2.65;
      return;
    }

    goalCamY = 1.24;
    goalLookY = 1.15;
    goalCamDist = 4.45;

    if (activeCategory === "gear" && BACK_MOUNTED_GEAR.has(draft.accessory)) {
      goalPreviewYaw = 2.45;
    } else if (Math.abs(goalPreviewYaw) > 1.6 && activeCategory !== "gear") {
      goalPreviewYaw = -0.22;
    }
  }

  function renderPreviewFrame(nowMs) {
    rafId = 0;
    if (!dialogEl.open) return;

    // Continuously keep WebGL aspect ratio locked 1:1 to actual rendered CSS dimensions (zero squashing!)
    syncCanvasSize(false);

    const dt = lastFrameMs > 0 ? Math.min(0.05, Math.max(0.001, (nowMs - lastFrameMs) * 0.001)) : 0.016;
    lastFrameMs = nowMs;
    elapsedSec += dt;

    if (!isDragging) {
      if (Math.abs(yawVelocity) > 0.002) {
        goalPreviewYaw += yawVelocity * dt;
        yawVelocity *= Math.exp(-dt * 6.5);
      } else {
        yawVelocity = 0;
      }
      const diff = goalPreviewYaw - previewYaw;
      previewYaw += diff * (1 - Math.exp(-dt * 12));
    }

    if (waveTimer > 0) {
      waveTimer = Math.max(0, waveTimer - dt);
    }
    if (hopY > 0 || hopVy > 0) {
      hopY += hopVy * dt;
      hopVy -= 14.5 * dt;
      if (hopY <= 0) {
        hopY = 0;
        hopVy = 0;
      }
    }

    const camBlend = 1 - Math.exp(-dt * 9);
    curCamY += (goalCamY - curCamY) * camBlend;
    curLookY += (goalLookY - curLookY) * camBlend;
    curCamDist += (goalCamDist - curCamDist) * camBlend;

    if (previewRig) {
      previewRig.root.position.set(0, hopY, 0);
      const idleSway = isDragging ? 0 : Math.sin(elapsedSec * 1.15) * 0.06;
      previewRig.applyPose({
        dt,
        t: elapsedSec,
        yaw: Math.PI + previewYaw + idleSway,
        pitch: 0.05,
        speed: 0,
        anim: hopY > 0.03 ? "jump" : waveTimer > 0 ? "wave" : "idle",
        jumpY: hopY,
        waveTimer,
        isFirstPerson: false,
      });
    }

    if (renderer && scene && camera) {
      const aspectScale = Math.max(1, 0.56 / Math.max(0.4, camera.aspect || 1));
      camera.position.set(0, curCamY, curCamDist * aspectScale);
      camera.lookAt(0, curLookY, 0);
      renderer.render(scene, camera);
    }

    rafId = requestAnimationFrame(renderPreviewFrame);
  }

  function startPreviewLoop() {
    if (!dialogEl.open || rafId) return;
    ensurePreviewStage();
    syncCanvasSize(true);
    requestAnimationFrame(() => {
      if (dialogEl.open) syncCanvasSize(true);
    });
    lastFrameMs = 0;
    rafId = requestAnimationFrame(renderPreviewFrame);
  }

  function stopPreviewLoop() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    lastFrameMs = 0;
  }

  canvasEl.addEventListener("pointerdown", (e) => {
    isDragging = true;
    dragPointerId = e.pointerId;
    dragStartX = e.clientX;
    dragMoved = 0;
    yawVelocity = 0;
    try {
      canvasEl.setPointerCapture(e.pointerId);
    } catch {
      // Ignore capture errors
    }
  });

  canvasEl.addEventListener("pointermove", (e) => {
    if (!isDragging || e.pointerId !== dragPointerId) return;
    const dx = e.clientX - dragStartX;
    dragStartX = e.clientX;
    dragMoved += Math.abs(dx);
    const deltaYaw = dx * 0.013;
    previewYaw += deltaYaw;
    goalPreviewYaw = previewYaw;
    yawVelocity = deltaYaw * 24;
  });

  const endStageDrag = (e) => {
    if (!isDragging || (dragPointerId !== null && e.pointerId !== dragPointerId)) return;
    isDragging = false;
    dragPointerId = null;
    if (dragMoved < 5) {
      triggerCheerReaction("wave");
    }
  };
  canvasEl.addEventListener("pointerup", endStageDrag);
  canvasEl.addEventListener("pointercancel", endStageDrag);

  // ---------------- Controls Rendering ----------------

  function createChipRow(values, currentValue, onSelect, labelMap = AVATAR_LABELS) {
    const wrap = document.createElement("div");
    wrap.className = "cb-chips";
    for (const val of values) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "cb-chip" + (val === currentValue ? " is-active" : "");
      btn.setAttribute("aria-pressed", val === currentValue ? "true" : "false");
      btn.textContent = labelMap[val] || val;
      btn.addEventListener("click", () => onSelect(val));
      wrap.appendChild(btn);
    }
    return wrap;
  }

  function createSwatchRow(
    colors,
    currentHex,
    onSelect,
    { dimmed = false, leadingShoeIcon = false, allowCustom = false, customLabel = "Color personalizado" } = {},
  ) {
    const wrap = document.createElement("div");
    wrap.className = "cb-swatches" + (dimmed ? " is-dimmed" : "");

    if (leadingShoeIcon) {
      const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      icon.setAttribute("viewBox", "0 0 24 24");
      icon.setAttribute("fill", "none");
      icon.setAttribute("stroke", "currentColor");
      icon.setAttribute("stroke-width", "1.9");
      icon.setAttribute("stroke-linecap", "round");
      icon.setAttribute("stroke-linejoin", "round");
      icon.setAttribute("aria-hidden", "true");
      icon.setAttribute("class", "cb-swatch-icon");
      icon.innerHTML = `<path d="M3 17h18v-2.5c0-1.6-1.3-2.9-2.9-3l-3.6-.3-3.2-4.2H8.5L7 12.2 3 13.5V17z"/><path d="M3 19.5h18"/>`;
      wrap.appendChild(icon);
    }

    const normCur = String(currentHex || "").toLowerCase();
    let matchedPreset = false;
    for (let i = 0; i < colors.length; i++) {
      const hex = colors[i];
      const isNone = hex.toLowerCase() === "none";
      const isAct = hex.toLowerCase() === normCur;
      if (isAct) matchedPreset = true;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "cb-swatch" + (isAct ? " is-active" : "");
      if (isNone) {
        btn.style.background = "linear-gradient(135deg, #f5f5f3 46%, #71717a 48%, #71717a 52%, #f5f5f3 54%)";
        btn.setAttribute("aria-label", "Sin calzado");
        btn.title = "Sin calzado (base blanca)";
      } else {
        btn.style.backgroundColor = hex;
        btn.setAttribute("aria-label", `Color ${i + 1}`);
      }
      btn.setAttribute("aria-pressed", isAct ? "true" : "false");
      btn.addEventListener("click", () => onSelect(hex, true));
      wrap.appendChild(btn);
    }

    if (allowCustom) {
      const isCustomActive = Boolean(!matchedPreset && /^#[0-9a-f]{6}$/i.test(normCur));
      const pickerWrap = document.createElement("label");
      pickerWrap.className = "cb-color-picker-wrap" + (isCustomActive ? " is-active" : "");
      pickerWrap.title = `${customLabel} (elegir tono exacto)`;
      if (isCustomActive) {
        pickerWrap.style.background = normCur;
      }

      const input = document.createElement("input");
      input.type = "color";
      input.className = "cb-color-picker-input";
      input.value = /^#[0-9a-f]{6}$/i.test(normCur) ? normCur : "#1e2633";
      input.setAttribute("aria-label", customLabel);
      input.addEventListener("input", () => {
        const val = input.value.toLowerCase();
        pickerWrap.style.background = val;
        pickerWrap.classList.add("is-active");
        wrap.querySelectorAll(".cb-swatch.is-active").forEach((el) => {
          el.classList.remove("is-active");
          el.setAttribute("aria-pressed", "false");
        });
        onSelect(val, false);
      });
      input.addEventListener("change", () => {
        onSelect(input.value.toLowerCase(), true);
      });

      const badge = document.createElement("span");
      badge.className = "cb-color-picker-plus";
      badge.textContent = "+";
      badge.setAttribute("aria-hidden", "true");

      pickerWrap.append(input, badge);
      wrap.appendChild(pickerWrap);
    }

    return wrap;
  }

  function applyDraftLive(patch) {
    draft = sanitizeAppearance({ ...draft, ...patch });
    if (previewRig) {
      previewRig.setAppearance(draft);
    }
    onChange?.({ ...draft });
  }

  function applyDraftUpdate(patch, reaction = "hop") {
    draft = sanitizeAppearance({ ...draft, ...patch });
    if (nameInputEl.value !== draft.name && document.activeElement !== nameInputEl) {
      nameInputEl.value = draft.name;
    }
    if (previewRig) {
      previewRig.setAppearance(draft);
    }
    updateCategoryFraming();
    if (reaction) {
      triggerCheerReaction(reaction);
    }
    renderControls();
    onChange?.({ ...draft });
  }

  function renderTabs() {
    tabsEl.innerHTML = "";
    for (const cat of CATEGORIES) {
      const isAct = cat.id === activeCategory;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.role = "tab";
      btn.className = "cb-tab-btn" + (isAct ? " is-active" : "");
      btn.setAttribute("aria-selected", isAct ? "true" : "false");
      btn.textContent = cat.label;
      btn.addEventListener("click", () => {
        activeCategory = cat.id;
        updateCategoryFraming();
        renderTabs();
        renderControls();
      });
      tabsEl.appendChild(btn);
    }
  }

  function renderProfileTab() {
    // 1. Division selector
    const divCard = document.createElement("div");
    divCard.className = "cb-group-card";
    const divLabel = document.createElement("div");
    divLabel.className = "vx-prof-field-label";
    divLabel.textContent = "División VAXUR";
    divCard.appendChild(divLabel);
    divCard.appendChild(
      createChipRow(
        VAXUR_DIVISIONS,
        profileMeta.division,
        (division) => {
          profileMeta.division = division;
          syncProfileHeaderDOM();
          renderControls();
        },
        DIVISION_LABELS,
      ),
    );
    bodyEl.appendChild(divCard);

    // 2. Bio field
    const bioCard = document.createElement("div");
    bioCard.className = "cb-group-card";
    const bioLabel = document.createElement("label");
    bioLabel.className = "vx-prof-field-label";
    bioLabel.setAttribute("for", "vx-prof-bio");
    bioLabel.textContent = "Bio / Especialidad";
    const bioArea = document.createElement("textarea");
    bioArea.id = "vx-prof-bio";
    bioArea.className = "vx-prof-textarea";
    bioArea.rows = 2;
    bioArea.maxLength = 160;
    bioArea.placeholder = "Ej. Arquitecto web en VAXUR Studio · explorando IA y datos";
    bioArea.value = profileMeta.bio || "";
    bioArea.addEventListener("input", () => {
      profileMeta.bio = bioArea.value.slice(0, 160);
    });
    bioCard.appendChild(bioLabel);
    bioCard.appendChild(bioArea);
    bodyEl.appendChild(bioCard);

    // 3. Interactive Guide Replay
    if (onReplayTour) {
      const tourCard = document.createElement("div");
      tourCard.className = "cb-group-card vx-prof-acct-row";
      const tourCopy = document.createElement("div");
      tourCopy.className = "vx-prof-acct-meta";
      tourCopy.textContent = "Guía interactiva de VAXUR HUB";
      const tourBtn = document.createElement("button");
      tourBtn.type = "button";
      tourBtn.className = "vx-prof-signout-btn";
      tourBtn.textContent = "Repetir tutorial";
      tourBtn.addEventListener("click", () => {
        close();
        onReplayTour();
      });
      tourCard.appendChild(tourCopy);
      tourCard.appendChild(tourBtn);
      bodyEl.appendChild(tourCard);
    }

    // 5. Google Session Actions
    if (profileMeta.uid) {
      const acctCard = document.createElement("div");
      acctCard.className = "cb-group-card vx-prof-acct-row";
      const acctCopy = document.createElement("div");
      acctCopy.className = "vx-prof-acct-meta";
      acctCopy.textContent = `Sincronizado con Google (${profileMeta.email || "cuenta activa"})`;
      const signOutBtn = document.createElement("button");
      signOutBtn.type = "button";
      signOutBtn.className = "vx-prof-signout-btn is-danger";
      signOutBtn.textContent = "Cerrar sesión";
      signOutBtn.addEventListener("click", () => {
        close();
        onSignOut?.();
      });
      acctCard.appendChild(acctCopy);
      acctCard.appendChild(signOutBtn);
      bodyEl.appendChild(acctCard);
    }
  }

  function renderActivityTab() {
    const activeWork = getActiveWork?.() || null;

    if (activeWork) {
      const liveCard = document.createElement("div");
      liveCard.className = "cb-group-card vx-act-live-card";
      const liveLabel = document.createElement("div");
      liveLabel.className = "vx-prof-field-label";
      liveLabel.textContent = "Trabajando ahora mismo";
      const liveTitle = document.createElement("div");
      liveTitle.className = "vx-act-live-title";
      liveTitle.textContent = `${activeWork.taskKey ? `${activeWork.taskKey} · ` : ""}${activeWork.taskTitle}`;
      const liveSub = document.createElement("div");
      liveSub.className = "vx-act-live-sub";
      liveSub.textContent = `${activeWork.officeName} · ${activeWork.deskLabel} · ${formatActivityDuration(activeWork.elapsedSec)} en esta sesión`;
      liveCard.append(liveLabel, liveTitle, liveSub);
      bodyEl.appendChild(liveCard);
    }

    const totalSec =
      activitySessions.reduce((acc, s) => acc + (Number(s.durationSec) || 0), 0) +
      (activeWork?.elapsedSec || 0);

    const statsCard = document.createElement("div");
    statsCard.className = "cb-group-card vx-act-stats-grid";
    const makeStat = (label, value) => {
      const box = document.createElement("div");
      box.className = "vx-act-stat";
      const lbl = document.createElement("span");
      lbl.className = "vx-act-stat-label";
      lbl.textContent = label;
      const val = document.createElement("strong");
      val.className = "vx-act-stat-val";
      val.textContent = value;
      box.append(lbl, val);
      return box;
    };
    const totalHours = (totalSec / 3600).toFixed(1);
    statsCard.append(
      makeStat("Horas en oficina", `${totalHours} h (${formatActivityDuration(totalSec)})`),
      makeStat("Sesiones registradas", String(activitySessions.length)),
    );
    bodyEl.appendChild(statsCard);

    // Aggregate time per task
    const byTask = new Map();
    for (const sess of activitySessions) {
      const key = sess.taskId || sess.taskTitle || "task";
      const prev = byTask.get(key) || {
        taskKey: sess.taskKey || "",
        taskTitle: sess.taskTitle || "Tarea VAXUR",
        source: sess.source || "linear",
        officeId: sess.officeId || "",
        totalSec: 0,
        count: 0,
      };
      prev.totalSec += Number(sess.durationSec) || 0;
      prev.count += 1;
      byTask.set(key, prev);
    }
    const aggregated = [...byTask.values()].sort((a, b) => b.totalSec - a.totalSec);

    const listCard = document.createElement("div");
    listCard.className = "cb-group-card";
    const listTitle = document.createElement("div");
    listTitle.className = "vx-prof-field-label";
    listTitle.textContent = "Horas trabajadas por tarea (Linear / GitHub)";
    listCard.appendChild(listTitle);

    if (activityLoading) {
      const loadingEl = document.createElement("div");
      loadingEl.className = "vx-act-empty";
      loadingEl.textContent = "Cargando historial desde Firestore…";
      listCard.appendChild(loadingEl);
    } else if (aggregated.length === 0) {
      const emptyEl = document.createElement("div");
      emptyEl.className = "vx-act-empty";
      emptyEl.textContent =
        "Siéntate en el pupitre de la oficina que corresponde a tu tarea pendiente de Linear para empezar a contabilizar tus horas aquí.";
      listCard.appendChild(emptyEl);
    } else {
      const ul = document.createElement("div");
      ul.className = "vx-act-list";
      for (const item of aggregated.slice(0, 12)) {
        const row = document.createElement("div");
        row.className = "vx-act-row";
        const officeLabel = OFFICE_LABELS[item.officeId] || "VAXUR";
        const left = document.createElement("div");
        left.className = "vx-act-row-left";
        const titleDiv = document.createElement("div");
        titleDiv.className = "vx-act-row-title";
        titleDiv.textContent = `${item.taskKey ? `${item.taskKey} · ` : ""}${item.taskTitle}`;
        const metaDiv = document.createElement("div");
        metaDiv.className = "vx-act-row-meta";
        metaDiv.textContent = `${officeLabel} · ${String(item.source || "firestore").toUpperCase()} · ${item.count} ${item.count === 1 ? "sesión" : "sesiones"}`;
        left.appendChild(titleDiv);
        left.appendChild(metaDiv);

        const timeBadge = document.createElement("span");
        timeBadge.className = "vx-act-row-time";
        timeBadge.textContent = formatActivityDuration(item.totalSec);

        row.appendChild(left);
        row.appendChild(timeBadge);
        ul.appendChild(row);
      }
      listCard.appendChild(ul);
    }
    bodyEl.appendChild(listCard);
  }

  function makeGroupCard(titleText) {
    const card = document.createElement("div");
    card.className = "cb-group-card";
    const lbl = document.createElement("div");
    lbl.className = "vx-prof-field-label";
    lbl.textContent = titleText;
    card.appendChild(lbl);
    return card;
  }

  function renderControls() {
    bodyEl.innerHTML = "";

    if (activeCategory === "profile") {
      renderProfileTab();
      return;
    }

    if (activeCategory === "activity") {
      renderActivityTab();
      return;
    }

    if (activeCategory === "body") {
      const genderCard = makeGroupCard("Silueta / Género corporal");
      genderCard.appendChild(
        createChipRow(AVATAR_OPTIONS.bodyGenders, draft.bodyGender || "neutral", (bodyGender) =>
          applyDraftUpdate({ bodyGender }, "hop"),
        ),
      );
      bodyEl.appendChild(genderCard);

      const dimsCard = makeGroupCard("Altura y complexión");

      const makeSlider = (labelText, value, min, max, step, formatFn, onLive) => {
        const row = document.createElement("div");
        row.className = "cb-slider-group";
        const head = document.createElement("div");
        head.className = "cb-slider-head";
        const lbl = document.createElement("span");
        lbl.className = "cb-slider-label";
        lbl.textContent = labelText;
        const valEl = document.createElement("strong");
        valEl.className = "cb-slider-val";
        valEl.textContent = formatFn(value);
        head.append(lbl, valEl);

        const range = document.createElement("input");
        range.type = "range";
        range.className = "cb-slider-input";
        range.min = String(min);
        range.max = String(max);
        range.step = String(step);
        range.value = String(value);
        range.addEventListener("input", () => {
          const num = Number(range.value);
          valEl.textContent = formatFn(num);
          onLive(num);
        });
        row.append(head, range);
        return row;
      };

      const formatHeightCm = (h) => `${Math.round(173 * h)} cm`;
      const formatBuildLabel = (b) => {
        const pct = Math.round(b * 100);
        if (b <= 0.91) return `Delgada (${pct}%)`;
        if (b >= 1.12) return `Robusta (${pct}%)`;
        return `Media (${pct}%)`;
      };

      dimsCard.appendChild(
        makeSlider("Altura", draft.bodyHeight ?? 1.0, 0.84, 1.16, 0.01, formatHeightCm, (bodyHeight) =>
          applyDraftLive({ bodyHeight }),
        ),
      );
      dimsCard.appendChild(
        makeSlider("Complexión", draft.bodyBuild ?? 1.0, 0.82, 1.28, 0.01, formatBuildLabel, (bodyBuild) =>
          applyDraftLive({ bodyBuild }),
        ),
      );

      const resetRow = document.createElement("div");
      resetRow.className = "cb-slider-reset-row";
      const resetBtn = document.createElement("button");
      resetBtn.type = "button";
      resetBtn.className = "cb-chip";
      resetBtn.textContent = "Restablecer proporciones";
      resetBtn.addEventListener("click", () =>
        applyDraftUpdate({ bodyGender: "neutral", bodyHeight: 1.0, bodyBuild: 1.0 }, "hop"),
      );
      resetRow.appendChild(resetBtn);
      dimsCard.appendChild(resetRow);
      bodyEl.appendChild(dimsCard);

      const skinCard = makeGroupCard("Acabado de figura");
      skinCard.appendChild(
        createSwatchRow(AVATAR_OPTIONS.skinColors, draft.skin, (skin) =>
          applyDraftUpdate({ skin }, "hop"),
        ),
      );
      bodyEl.appendChild(skinCard);
      return;
    }

    if (activeCategory === "outfit") {
      const topCard = makeGroupCard("Prenda superior y color");
      topCard.appendChild(
        createChipRow(AVATAR_OPTIONS.topStyles, draft.topStyle, (topStyle) =>
          applyDraftUpdate({ topStyle }, "hop"),
        ),
      );
      topCard.appendChild(
        createSwatchRow(
          AVATAR_OPTIONS.topColors,
          draft.topColor,
          (topColor, commit) => (commit ? applyDraftUpdate({ topColor }, null) : applyDraftLive({ topColor })),
          { dimmed: draft.topStyle === "none", allowCustom: true, customLabel: "Color prenda superior" },
        ),
      );
      bodyEl.appendChild(topCard);

      const bottomCard = makeGroupCard("Prenda inferior y color");
      bottomCard.appendChild(
        createChipRow(AVATAR_OPTIONS.bottomStyles, draft.bottomStyle, (bottomStyle) =>
          applyDraftUpdate({ bottomStyle }, "hop"),
        ),
      );
      bottomCard.appendChild(
        createSwatchRow(
          AVATAR_OPTIONS.bottomColors,
          draft.bottomColor,
          (bottomColor, commit) =>
            commit ? applyDraftUpdate({ bottomColor }, null) : applyDraftLive({ bottomColor }),
          { dimmed: draft.bottomStyle === "none", allowCustom: true, customLabel: "Color prenda inferior" },
        ),
      );
      bodyEl.appendChild(bottomCard);

      const shoeCard = makeGroupCard("Calzado formal");
      shoeCard.appendChild(
        createSwatchRow(
          AVATAR_OPTIONS.shoeColors,
          draft.shoeColor,
          (shoeColor, commit) => (commit ? applyDraftUpdate({ shoeColor }, null) : applyDraftLive({ shoeColor })),
          { leadingShoeIcon: true, allowCustom: true, customLabel: "Color de calzado" },
        ),
      );
      bodyEl.appendChild(shoeCard);
    } else if (activeCategory === "gear") {
      const gearCard = makeGroupCard("Accesorio corporativo y color");
      gearCard.appendChild(
        createChipRow(AVATAR_OPTIONS.accessories, draft.accessory, (accessory) => {
          goalPreviewYaw = accessory === "briefcase" || accessory === "tote_bag" ? 0.36 : -0.22;
          applyDraftUpdate({ accessory }, "hop");
        }),
      );
      gearCard.appendChild(
        createSwatchRow(
          AVATAR_OPTIONS.accessoryColors,
          draft.accessoryColor,
          (accessoryColor, commit) =>
            commit ? applyDraftUpdate({ accessoryColor }, null) : applyDraftLive({ accessoryColor }),
          { dimmed: draft.accessory === "none", allowCustom: true, customLabel: "Color de accesorio" },
        ),
      );
      bodyEl.appendChild(gearCard);

      const eyeCard = makeGroupCard("Gafas ejecutivas");
      eyeCard.appendChild(
        createChipRow(AVATAR_OPTIONS.eyeStyles, draft.eyeStyle, (eyeStyle) => {
          goalPreviewYaw = -0.16;
          applyDraftUpdate({ eyeStyle }, "hop");
        }),
      );
      bodyEl.appendChild(eyeCard);
    } else if (activeCategory === "head") {
      const hairCard = makeGroupCard("Pelo / Peinado y color");
      hairCard.appendChild(
        createChipRow(AVATAR_OPTIONS.hairStyles, draft.hairStyle, (hairStyle) => {
          goalPreviewYaw =
            hairStyle === "sleek_bun" || hairStyle === "ponytail" || hairStyle === "long_waves"
              ? -1.15
              : -0.24;
          applyDraftUpdate({ hairStyle }, "hop");
        }),
      );
      hairCard.appendChild(
        createSwatchRow(
          AVATAR_OPTIONS.hairColors,
          draft.hairColor,
          (hairColor, commit) => (commit ? applyDraftUpdate({ hairColor }, null) : applyDraftLive({ hairColor })),
          { dimmed: draft.hairStyle === "none", allowCustom: true, customLabel: "Color de cabello o diadema" },
        ),
      );
      bodyEl.appendChild(hairCard);

      const hatCard = makeGroupCard("Gorras, sombreros y complementos");
      hatCard.appendChild(
        createChipRow(AVATAR_OPTIONS.hatStyles, draft.hatStyle, (hatStyle) => {
          goalPreviewYaw =
            hatStyle === "cap_back"
              ? -1.35
              : hatStyle === "headset" || hatStyle === "headphones"
                ? 0.42
                : -0.24;
          applyDraftUpdate({ hatStyle }, "hop");
        }),
      );
      hatCard.appendChild(
        createSwatchRow(
          AVATAR_OPTIONS.hatColors,
          draft.hatColor,
          (hatColor, commit) => (commit ? applyDraftUpdate({ hatColor }, null) : applyDraftLive({ hatColor })),
          { dimmed: draft.hatStyle === "none", allowCustom: true, customLabel: "Color de gorra o complemento" },
        ),
      );
      bodyEl.appendChild(hatCard);

      const eyeCard = makeGroupCard("Gafas ejecutivas");
      eyeCard.appendChild(
        createChipRow(AVATAR_OPTIONS.eyeStyles, draft.eyeStyle, (eyeStyle) => {
          goalPreviewYaw = -0.14;
          applyDraftUpdate({ eyeStyle }, "hop");
        }),
      );
      bodyEl.appendChild(eyeCard);
    }
  }

  // ---------------- Input & Footer Listeners ----------------

  // Keep name input non-editable until explicitly tapped so opening Profile on iOS/Android never pops open the keyboard
  const unlockNameInput = () => {
    if (nameInputEl.readOnly) {
      nameInputEl.readOnly = false;
    }
  };
  nameInputEl.addEventListener("pointerdown", unlockNameInput);
  nameInputEl.addEventListener("touchstart", unlockNameInput, { passive: true });
  nameInputEl.addEventListener("click", unlockNameInput);
  nameInputEl.addEventListener("blur", () => {
    nameInputEl.readOnly = true;
  });

  nameInputEl.addEventListener("input", () => {
    const rawVal = nameInputEl.value.slice(0, 24);
    const trimmed = rawVal.trim();
    if (trimmed) {
      profileMeta.displayName = trimmed;
    }
    draft = sanitizeAppearance({ ...draft, name: trimmed });
    syncProfileHeaderDOM();
    onChange?.({ ...draft });
  });

  nameInputEl.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.isComposing) {
      e.preventDefault();
      void commitSave();
    }
  });

  closeBtnEl.addEventListener("click", () => {
    close();
  });

  randomizeBtnEl.addEventListener("click", () => {
    const next = randomizeAppearance(true, nameInputEl.value.trim().slice(0, 24));
    draft = next;
    if (previewRig) previewRig.setAppearance(draft);
    goalPreviewYaw = -0.32;
    triggerCheerReaction("wave");
    renderControls();
    onChange?.({ ...draft });
  });

  waveBtnEl.addEventListener("click", () => {
    goalPreviewYaw = -0.25;
    triggerCheerReaction("wave");
  });

  async function commitSave() {
    if (isSaving) return;
    isSaving = true;
    const labelSpan = saveBtnEl?.querySelector("span");
    if (labelSpan) labelSpan.textContent = "Guardando…";
    if (saveBtnEl) saveBtnEl.disabled = true;

    try {
      const finalName = nameInputEl.value.trim().slice(0, 24);
      draft = sanitizeAppearance({ ...draft, name: finalName });
      profileMeta.displayName = finalName || profileMeta.displayName || "VAXUR Member";
      const savedAppearance = saveAppearance(draft);
      await onSave?.(
        { ...savedAppearance },
        {
          displayName: profileMeta.displayName,
          division: profileMeta.division,
          bio: profileMeta.bio,
          cameraViewPref: profileMeta.cameraViewPref,
          solarPref: profileMeta.solarPref,
          appearance: { ...savedAppearance },
        },
      );
      close();
    } finally {
      isSaving = false;
      if (labelSpan) labelSpan.textContent = "Guardar perfil";
      if (saveBtnEl) saveBtnEl.disabled = false;
    }
  }

  saveBtnEl.addEventListener("click", () => {
    void commitSave();
  });

  dialogEl.addEventListener("close", () => {
    stopPreviewLoop();
    nameInputEl.readOnly = true;
  });

  // ---------------- Public Controller API ----------------

  function setProfile(profile) {
    if (!profile || typeof profile !== "object") return;
    // Never wipe user's unsaved avatar or profile edits if a background sync arrives while modal is open
    if (dialogEl.open && !isSaving) {
      profileMeta = {
        ...profileMeta,
        uid: profile.uid ?? profileMeta.uid,
        email: profile.email ?? profileMeta.email,
        photoURL: profile.photoURL ?? profileMeta.photoURL,
        level: typeof profile.level === "number" ? profile.level : profileMeta.level,
        xp: typeof profile.xp === "number" ? profile.xp : profileMeta.xp,
      };
      syncProfileHeaderDOM();
      return;
    }
    profileMeta = {
      ...profileMeta,
      uid: profile.uid ?? profileMeta.uid,
      email: profile.email ?? profileMeta.email,
      displayName: profile.displayName ?? profileMeta.displayName,
      photoURL: profile.photoURL ?? profileMeta.photoURL,
      division: profile.division ?? profileMeta.division,
      bio: profile.bio ?? profileMeta.bio,
      level: typeof profile.level === "number" ? profile.level : profileMeta.level,
      xp: typeof profile.xp === "number" ? profile.xp : profileMeta.xp,
      cameraViewPref: profile.cameraViewPref ?? profileMeta.cameraViewPref,
      solarPref: profile.solarPref ?? profileMeta.solarPref,
    };
    if (profile.appearance) {
      draft = sanitizeAppearance(profile.appearance);
      if (previewRig) previewRig.setAppearance(draft);
    }
    syncProfileHeaderDOM();
  }

  function open(initialAppearance = null, profileOverride = null) {
    if (profileOverride && typeof profileOverride === "object") {
      setProfile(profileOverride);
    }
    if (initialAppearance && typeof initialAppearance === "object") {
      draft = sanitizeAppearance(initialAppearance);
    } else if (!profileOverride?.appearance) {
      draft = loadSavedAppearance();
    }
    nameInputEl.readOnly = true;
    nameInputEl.value = draft.name || profileMeta.displayName || "";
    previewYaw = -0.32;
    goalPreviewYaw = -0.32;
    yawVelocity = 0;
    lastCanvasW = 0;
    lastCanvasH = 0;

    ensurePreviewStage();
    if (previewRig) {
      previewRig.setAppearance(draft);
    }
    syncProfileHeaderDOM();
    updateCategoryFraming();
    renderTabs();
    renderControls();

    if (!dialogEl.open) {
      if (typeof dialogEl.showModal === "function") {
        dialogEl.showModal();
      } else {
        dialogEl.setAttribute("open", "");
      }
    }

    // Prevent browser/iOS from focusing the text input and opening the virtual keyboard on open
    nameInputEl.blur();
    shellEl?.focus?.({ preventScroll: true });

    void refreshActivitySessions();
    triggerCheerReaction("wave");
    startPreviewLoop();
  }

  function close() {
    stopPreviewLoop();
    if (dialogEl.open) {
      if (typeof dialogEl.close === "function") {
        dialogEl.close();
      } else {
        dialogEl.removeAttribute("open");
      }
    }
  }

  function isOpen() {
    return Boolean(dialogEl.open);
  }

  function getAppearance() {
    return { ...draft };
  }

  function setAppearance(app) {
    draft = sanitizeAppearance(app);
    nameInputEl.value = draft.name;
    if (previewRig) {
      previewRig.setAppearance(draft);
    }
    if (dialogEl.open) {
      renderControls();
    }
    return { ...draft };
  }

  function dispose() {
    stopPreviewLoop();
    dialogEl.removeEventListener("click", onBackdropClick);
    dialogEl.removeEventListener("keydown", stopWorldKeys);
    dialogEl.removeEventListener("keyup", stopWorldKeys);
    if (resizeObserver) {
      resizeObserver.disconnect();
      resizeObserver = null;
    }
    if (previewRig) {
      previewRig.dispose();
      previewRig = null;
    }
    pedestalGeo?.dispose();
    pedestalMat?.dispose();
    shadowGeo?.dispose();
    shadowMat?.dispose();
    shadowTex?.dispose();
    if (renderer) {
      renderer.dispose();
      renderer = null;
    }
    scene = null;
    camera = null;
  }

  syncProfileHeaderDOM();
  renderTabs();
  renderControls();

  return {
    dialogEl,
    open,
    close,
    isOpen,
    getAppearance,
    setAppearance,
    setProfile,
    dispose,
  };
}
