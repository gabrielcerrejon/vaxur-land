// VAXUR HUB — Clean Apple SF White Login Gate, Dynamic Minimalist Onboarding,
// Live 3D Avatar Configurator, and Interactive 7-Step Planet Guided Tutorial.

import * as THREE from "three";
import {
  AVATAR_LABELS,
  AVATAR_OPTIONS,
  buildCharacterAvatarRig,
  randomizeAppearance,
  sanitizeAppearance,
} from "./voxel/character_system.js";

const ONBOARDING_STORAGE_PREFIX = "vaxur_land_onboarding_v2_";

const DIVISION_CARDS = [
  {
    id: "Studio",
    title: "VAXUR Studio",
    desc: "Diseño, producto y arquitectura digital",
  },
  {
    id: "AI",
    title: "VAXUR AI",
    desc: "Inteligencia artificial, agentes y modelos",
  },
  {
    id: "Innova",
    title: "VAXUR Innova",
    desc: "I+D, laboratorio y aceleración tecnológica",
  },
  {
    id: "Numbers",
    title: "VAXUR Numbers",
    desc: "Datos, analítica y sistemas cuantitativos",
  },
  {
    id: "Explorer",
    title: "VAXUR HUB · General",
    desc: "Dirección, operaciones, soporte y equipo transversal",
  },
];

const SOLAR_OPTIONS = [
  { id: "auto", label: "Auto (Madrid)" },
  { id: "day", label: "Día" },
  { id: "sunset", label: "Atardecer" },
  { id: "night", label: "Noche" },
];

const TOUR_STEPS = [
  {
    id: "planet",
    kicker: "CAMPUS",
    title: "VAXUR HUB en vivo",
    body: "Explora el campus 3D en tiempo real. Toca la fuente central para abrir vaxur.es.",
    focus: { creationId: "c-vaxur-central-fountain", zoom: 1.12 },
  },
  {
    id: "offices",
    kicker: "SEDES",
    title: "4 edificios transitables",
    body: "Acércate a cualquier entrada y pulsa E para entrar. Toca una sede para enfocarla:",
    officePreviewChips: [
      { id: "c-vaxur-studio", label: "Studio" },
      { id: "c-vaxur-ai", label: "AI" },
      { id: "c-vaxur-innova", label: "Innova" },
      { id: "c-vaxur-numbers", label: "Numbers" },
    ],
    focus: { creationId: "c-vaxur-studio", zoom: 1.38 },
  },
  {
    id: "controls",
    kicker: "CONTROLES",
    title: "Mover cámara y avatar",
    body: "Arrastra para mover cámara · 2 dedos o clic derecho para rotar · WASD o joystick para caminar · Arrastra tu muñeco para recolocarlo.",
    focus: { creationId: "c-vaxur-ai", zoom: 1.32 },
  },
  {
    id: "multiplayer",
    kicker: "EQUIPO Y VOZ",
    title: "Chat y voz por proximidad",
    body: "Acércate a otros para ver su nombre, hablar por voz o chatear. Toca cualquier avatar para añadirlo como compañero.",
    focus: { creationId: "c-vaxur-innova", zoom: 1.34 },
  },
  {
    id: "tasks",
    kicker: "TAREAS",
    title: "Trabaja en cada sede",
    body: "Dentro de cada edificio, siéntate en una estación de tarea (E) para registrar tu trabajo en vivo.",
    focus: { creationId: "c-vaxur-numbers", zoom: 1.4 },
  },
];

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function hasCompletedOnboarding(uid) {
  if (!uid) return false;
  try {
    return localStorage.getItem(`${ONBOARDING_STORAGE_PREFIX}${uid}`) === "1";
  } catch {
    return false;
  }
}

export function markOnboardingCompleted(uid) {
  if (!uid) return;
  try {
    localStorage.setItem(`${ONBOARDING_STORAGE_PREFIX}${uid}`, "1");
  } catch {
    // ignore storage quota / private mode
  }
}

export function createOnboardingAndTourController({
  gateEl,
  tourEl,
  onSignInGoogle,
  onSaveOnboardingProfile,
  onPreviewAppearance,
  onPreviewSolar,
  onFocusTourTarget,
  onTourVisibilityChange,
  onFinishTour,
} = {}) {
  let mode = "checking"; // "checking" | "login" | "onboarding" | "tour" | "done"
  let obStep = 0; // 0: Identity, 1: Division & Solar, 2: Appearance 3D
  let tourStep = 0;
  let activeUid = null;
  let activeProfile = null;
  let savingProfile = false;
  let loginBusy = false;
  let loginError = "";

  // Draft onboarding state
  let draftName = "";
  let draftBio = "";
  let draftDivision = "Explorer";
  let draftSolarPref = "auto";
  let draftAppearance = sanitizeAppearance({});

  // Disposable mini 3D avatar preview for Onboarding Step 3
  let miniRenderer = null;
  let miniScene = null;
  let miniCamera = null;
  let miniRig = null;
  let miniResizeObserver = null;
  let miniRaf = 0;
  let miniTurntableYaw = -0.22;
  let miniGoalYaw = -0.22;
  let miniYawVelocity = 0;
  let miniDragging = false;
  let miniDragPointerId = null;
  let miniDragLastX = 0;
  let miniDragMoved = 0;
  let miniHopY = 0;
  let miniHopVy = 0;
  let miniWaveTimer = 0;
  let miniPedestalGeo = null;
  let miniPedestalMat = null;
  let miniDiscGeo = null;
  let miniDiscMat = null;

  const BACK_GEAR_SET = new Set(["backpack", "wings", "jetpack"]);

  // Prevent keyboard events inside Login / Onboarding from leaking to the 3D world
  if (gateEl) {
    const stopGateKeys = (e) => {
      if (mode === "checking" || mode === "login" || mode === "onboarding") {
        e.stopPropagation();
      }
    };
    gateEl.addEventListener("keydown", stopGateKeys);
    gateEl.addEventListener("keyup", stopGateKeys);
  }

  function triggerMiniCheer(kind = "hop") {
    if (kind === "wave") {
      miniWaveTimer = 1.8;
      miniHopVy = Math.max(miniHopVy, 1.9);
      miniHopY = Math.max(miniHopY, 0.01);
    } else {
      miniHopVy = 2.2;
      miniHopY = Math.max(miniHopY, 0.01);
    }
  }

  function disposeMiniPreview() {
    if (miniRaf) {
      cancelAnimationFrame(miniRaf);
      miniRaf = 0;
    }
    if (miniResizeObserver) {
      try {
        miniResizeObserver.disconnect();
      } catch {
        // ignore
      }
      miniResizeObserver = null;
    }
    if (miniRig) {
      try {
        miniRig.dispose?.();
      } catch {
        // ignore
      }
      miniRig = null;
    }
    try {
      miniPedestalGeo?.dispose();
      miniPedestalMat?.dispose();
      miniDiscGeo?.dispose();
      miniDiscMat?.dispose();
    } catch {
      // ignore
    }
    miniPedestalGeo = null;
    miniPedestalMat = null;
    miniDiscGeo = null;
    miniDiscMat = null;
    if (miniRenderer) {
      try {
        miniRenderer.dispose();
        miniRenderer.forceContextLoss?.();
      } catch {
        // ignore
      }
      miniRenderer = null;
    }
    miniScene = null;
    miniCamera = null;
    miniDragging = false;
    miniDragPointerId = null;
  }

  function syncMiniCanvasSize(canvasEl) {
    if (!miniRenderer || !miniCamera || !canvasEl) return;
    const rect = canvasEl.getBoundingClientRect();
    const w = Math.max(150, Math.round(rect.width || 210));
    const h = Math.max(165, Math.round(rect.height || 240));
    miniRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    miniRenderer.setSize(w, h, false);
    miniCamera.aspect = w / h;
    miniCamera.updateProjectionMatrix();
  }

  function mountMiniPreview(canvasEl) {
    disposeMiniPreview();
    if (!canvasEl) return;

    try {
      const renderer = new THREE.WebGLRenderer({
        canvas: canvasEl,
        antialias: true,
        alpha: true,
        powerPreference: "default",
      });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.06;
      renderer.setClearColor(0x000000, 0);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(36, 210 / 240, 0.1, 40);
      camera.position.set(0, 1.24, 4.15);
      camera.lookAt(0, 1.06, 0);

      const hemi = new THREE.HemisphereLight(0xffffff, 0xd8e2ee, 1.45);
      scene.add(hemi);
      const key = new THREE.DirectionalLight(0xfffaf0, 1.75);
      key.position.set(3.2, 5.4, 4.2);
      scene.add(key);
      const fill = new THREE.DirectionalLight(0xdbeafe, 0.65);
      fill.position.set(-3.4, 2.8, 2.5);
      scene.add(fill);
      const rim = new THREE.DirectionalLight(0x94a3b8, 0.45);
      rim.position.set(-1.5, 3.6, -3.8);
      scene.add(rim);

      miniPedestalGeo = new THREE.CylinderGeometry(0.74, 0.8, 0.08, 32);
      miniPedestalMat = new THREE.MeshStandardMaterial({
        color: "#e2e8f0",
        roughness: 0.48,
        metalness: 0.14,
      });
      const pedestal = new THREE.Mesh(miniPedestalGeo, miniPedestalMat);
      pedestal.position.y = -0.042;
      scene.add(pedestal);

      miniDiscGeo = new THREE.CircleGeometry(0.68, 32);
      miniDiscMat = new THREE.MeshBasicMaterial({
        color: 0x0f172a,
        transparent: true,
        opacity: 0.09,
        depthWrite: false,
      });
      const disc = new THREE.Mesh(miniDiscGeo, miniDiscMat);
      disc.rotation.x = -Math.PI * 0.5;
      disc.position.y = 0.004;
      scene.add(disc);

      const rig = buildCharacterAvatarRig(draftAppearance, {
        isLocalPlayer: false,
        scale: 0.145,
        castShadow: false,
        enableOutline: false,
      });
      scene.add(rig.root);

      miniRenderer = renderer;
      miniScene = scene;
      miniCamera = camera;
      miniRig = rig;
      miniTurntableYaw = -0.22;
      miniGoalYaw = -0.22;
      miniYawVelocity = 0;
      miniHopY = 0;
      miniHopVy = 0;
      miniWaveTimer = 1.4;

      syncMiniCanvasSize(canvasEl);
      requestAnimationFrame(() => syncMiniCanvasSize(canvasEl));

      if (typeof ResizeObserver !== "undefined") {
        miniResizeObserver = new ResizeObserver(() => {
          syncMiniCanvasSize(canvasEl);
        });
        miniResizeObserver.observe(canvasEl);
      }

      canvasEl.addEventListener("pointerdown", (e) => {
        miniDragging = true;
        miniDragPointerId = e.pointerId;
        miniDragLastX = e.clientX;
        miniDragMoved = 0;
        miniYawVelocity = 0;
        try {
          canvasEl.setPointerCapture(e.pointerId);
        } catch {
          // ignore
        }
      });
      canvasEl.addEventListener("pointermove", (e) => {
        if (!miniDragging || e.pointerId !== miniDragPointerId) return;
        const dx = e.clientX - miniDragLastX;
        miniDragLastX = e.clientX;
        miniDragMoved += Math.abs(dx);
        const delta = dx * 0.013;
        miniTurntableYaw += delta;
        miniGoalYaw = miniTurntableYaw;
        miniYawVelocity = delta * 22;
      });
      const stopDrag = (e) => {
        if (!miniDragging || (miniDragPointerId !== null && e.pointerId !== miniDragPointerId)) return;
        miniDragging = false;
        miniDragPointerId = null;
        if (miniDragMoved < 5) {
          triggerMiniCheer("wave");
        }
      };
      canvasEl.addEventListener("pointerup", stopDrag);
      canvasEl.addEventListener("pointercancel", stopDrag);

      let lastTs = performance.now();
      let elapsed = 0;
      const tick = (now) => {
        if (!miniRenderer || !miniScene || !miniCamera || !miniRig) return;
        miniRaf = requestAnimationFrame(tick);
        const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
        lastTs = now;
        elapsed += dt;

        if (!miniDragging) {
          if (Math.abs(miniYawVelocity) > 0.002) {
            miniGoalYaw += miniYawVelocity * dt;
            miniYawVelocity *= Math.exp(-dt * 6.5);
          } else {
            miniYawVelocity = 0;
          }
          miniTurntableYaw += (miniGoalYaw - miniTurntableYaw) * (1 - Math.exp(-dt * 11));
        }

        if (miniWaveTimer > 0) {
          miniWaveTimer = Math.max(0, miniWaveTimer - dt);
        }
        if (miniHopY > 0 || miniHopVy > 0) {
          miniHopY += miniHopVy * dt;
          miniHopVy -= 14.5 * dt;
          if (miniHopY <= 0) {
            miniHopY = 0;
            miniHopVy = 0;
          }
        }

        const idleSway = miniDragging ? 0 : Math.sin(elapsed * 1.15) * 0.07;
        miniRig.root.position.set(0, miniHopY, 0);
        miniRig.applyPose({
          dt,
          t: elapsed,
          // Avatar local +Z faces camera at +Z when yaw includes Math.PI
          yaw: Math.PI + miniTurntableYaw + idleSway,
          pitch: 0.04,
          speed: 0,
          anim: miniHopY > 0.03 ? "jump" : miniWaveTimer > 0 ? "wave" : "idle",
          jumpY: miniHopY,
          waveTimer: miniWaveTimer,
          isFirstPerson: false,
        });
        miniRenderer.render(miniScene, miniCamera);
      };
      miniRaf = requestAnimationFrame(tick);
    } catch {
      // ignore fallback if WebGL unavailable
    }
  }

  function syncBodyFlags() {
    const gateActive = mode === "checking" || mode === "login" || mode === "onboarding";
    const tourActive = mode === "tour";

    if (gateActive) {
      document.body.dataset.loginGate = "1";
    } else {
      delete document.body.dataset.loginGate;
    }

    if (tourActive) {
      document.body.dataset.tourActive = "1";
    } else {
      delete document.body.dataset.tourActive;
    }

    if (gateEl) gateEl.hidden = !gateActive;
    if (tourEl) tourEl.hidden = !tourActive;
    onTourVisibilityChange?.({ gateActive, tourActive, mode });
  }

  function renderGate() {
    if (!gateEl) return;
    syncBodyFlags();

    if (mode === "checking") {
      disposeMiniPreview();
      gateEl.innerHTML = `
        <div class="vx-brut-frame">
          <div class="vx-brut-main">
            <h1 class="vx-brut-heading">Cargando acceso</h1>
            <div class="vx-brut-progress" aria-hidden="true"><span class="vx-brut-progress-bar"></span></div>
            <p class="vx-brut-meta">Verificando credenciales</p>
          </div>
          <div class="vx-brut-foot">
            <span>vaxur.es</span>
          </div>
        </div>
      `;
      return;
    }

    if (mode === "login") {
      disposeMiniPreview();
      const isMeetLink = typeof window !== "undefined" && window.location.pathname?.startsWith("/meet");
      gateEl.innerHTML = `
        <div class="vx-brut-frame">
          <div class="vx-brut-main">
            <h1 id="vx-login-title" class="vx-brut-heading">${isMeetLink ? "Acceso a reunión." : "Entra a VAXUR."}</h1>
            <p class="vx-brut-sub">
              ${isMeetLink ? "Identifícate con Google para entrar o solicitar acceso a la sala." : "Campus corporativo interactivo y salas en directo."}
            </p>
            <div class="vx-brut-actions">
              <button type="button" id="vx-google-login-btn" class="vx-brut-google-btn" ${loginBusy ? "disabled" : ""}>
                <svg class="vx-google-icon" viewBox="0 0 24 24" aria-hidden="true">
                  <path fill="currentColor" d="M21.8 12.23c0-.72-.06-1.41-.18-2.08H12v3.94h5.5a4.7 4.7 0 0 1-2.04 3.08v2.56h3.3c1.93-1.78 3.04-4.4 3.04-7.5z"/>
                  <path fill="currentColor" d="M12 22c2.76 0 5.07-.91 6.76-2.47l-3.3-2.56c-.91.61-2.08.98-3.46.98-2.66 0-4.92-1.8-5.73-4.22H2.86v2.64A10.2 10.2 0 0 0 12 22z"/>
                  <path fill="currentColor" d="M6.27 13.73a6.12 6.12 0 0 1 0-3.46V7.63H2.86a10.2 10.2 0 0 0 0 8.74l3.41-2.64z"/>
                  <path fill="currentColor" d="M12 6.05c1.5 0 2.85.52 3.91 1.53l2.93-2.93C17.06 2.99 14.76 2 12 2A10.2 10.2 0 0 0 2.86 7.63l3.41 2.64C7.08 7.85 9.34 6.05 12 6.05z"/>
                </svg>
                <span id="vx-google-login-label">${loginBusy ? "Conectando…" : "Continuar con Google"}</span>
                <span class="vx-brut-arrow" aria-hidden="true">→</span>
              </button>
              ${loginError ? `<p class="vx-brut-error" role="alert">${escapeHtml(loginError)}</p>` : ""}
            </div>
          </div>
          <div class="vx-brut-foot">
            <span>vaxur.es</span>
          </div>
        </div>
      `;
      gateEl.querySelector("#vx-google-login-btn")?.addEventListener("click", handleGoogleSignInClick);
      return;
    }

    if (mode === "onboarding") {
      renderOnboardingStep();
    }
  }

  async function handleGoogleSignInClick() {
    if (loginBusy || !onSignInGoogle) return;
    loginBusy = true;
    loginError = "";
    renderGate();
    try {
      await onSignInGoogle();
    } catch (err) {
      const code = String(err?.code || "");
      const host = typeof window !== "undefined" ? window.location.hostname : "";
      console.warn("[VAXUR Auth] Google sign-in error:", code || err?.message || err);
      if (code === "auth/popup-closed-by-user") {
        loginError = "Cerraste la ventana de Google antes de completar el acceso.";
      } else if (code === "auth/cancelled-popup-request") {
        loginError = "Ya había una ventana de Google abierta. Inténtalo de nuevo.";
      } else if (code === "auth/popup-blocked") {
        loginError = "El navegador bloqueó el popup de Google. Permite popups para continuar.";
      } else if (code === "auth/unauthorized-domain") {
        loginError = `El dominio "${host}" aún no está autorizado en Firebase Authentication.`;
      } else if (code === "auth/operation-not-allowed") {
        loginError = "El proveedor de Google no está habilitado en Firebase Authentication.";
      } else if (code === "auth/network-request-failed") {
        loginError = "Error de red al conectar con Google. Revisa tu conexión e inténtalo de nuevo.";
      } else {
        loginError = code
          ? `No se pudo iniciar sesión con Google (${code}). Inténtalo de nuevo.`
          : "No se pudo iniciar sesión con Google. Inténtalo de nuevo.";
      }
      loginBusy = false;
      renderGate();
    }
  }

  function syncStep2SelectionUI() {
    if (!gateEl) return;
    gateEl.querySelectorAll("[data-ob-division]").forEach((btn) => {
      const sel = btn.dataset.obDivision === draftDivision;
      btn.classList.toggle("is-selected", sel);
      btn.setAttribute("aria-pressed", sel ? "true" : "false");
    });
    gateEl.querySelectorAll("[data-ob-solar]").forEach((btn) => {
      const sel = btn.dataset.obSolar === draftSolarPref;
      btn.classList.toggle("is-selected", sel);
      btn.setAttribute("aria-pressed", sel ? "true" : "false");
    });
  }

  function syncStep3SelectionUI() {
    if (!gateEl) return;
    gateEl.querySelectorAll("[data-ob-app-key]").forEach((btn) => {
      const key = btn.dataset.obAppKey;
      const val = btn.dataset.obAppVal;
      const cur = String(draftAppearance[key] || "").toLowerCase();
      const sel = cur === String(val || "").toLowerCase();
      btn.classList.toggle("is-selected", sel);
      btn.setAttribute("aria-pressed", sel ? "true" : "false");
    });
    gateEl.querySelectorAll("[data-ob-gear]").forEach((btn) => {
      const val = btn.dataset.obGear;
      let sel = false;
      if (val === "none") {
        sel =
          draftAppearance.accessory === "none" &&
          draftAppearance.hatStyle === "none" &&
          draftAppearance.eyeStyle === "none";
      } else if (val === "headset" || val === "earrings" || val === "beret") {
        sel = draftAppearance.hatStyle === val;
      } else if (val === "round" || val === "executive" || val === "cat_eye" || val === "shades") {
        sel = draftAppearance.eyeStyle === val;
      } else {
        sel = draftAppearance.accessory === val;
      }
      btn.classList.toggle("is-selected", sel);
      btn.setAttribute("aria-pressed", sel ? "true" : "false");
    });
    gateEl.querySelectorAll("[data-ob-color-key]").forEach((inp) => {
      const key = inp.dataset.obColorKey;
      const val = String(draftAppearance[key] || "");
      if (/^#[0-9a-f]{6}$/i.test(val)) {
        inp.value = val.toLowerCase();
      }
    });
    gateEl.querySelectorAll("[data-ob-range-key]").forEach((rng) => {
      const key = rng.dataset.obRangeKey;
      const val = Number(draftAppearance[key]);
      if (Number.isFinite(val)) {
        rng.value = String(val);
        const out = gateEl.querySelector(`[data-ob-range-val="${key}"]`);
        if (out) {
          out.textContent = key === "bodyHeight" ? `${Math.round(173 * val)} cm` : `${Math.round(val * 100)}%`;
        }
      }
    });
  }

  function syncStep3SavingUI() {
    if (!gateEl) return;
    const prevBtn = gateEl.querySelector('[data-ob-action="prev"]');
    const enterBtn = gateEl.querySelector('[data-ob-action="enter-earth"]');
    if (prevBtn) prevBtn.disabled = savingProfile;
    if (enterBtn) {
      enterBtn.disabled = savingProfile;
      enterBtn.textContent = savingProfile ? "Guardando perfil…" : "Entrar a VAXUR HUB →";
    }
  }

  function renderOnboardingStep() {
    if (!gateEl) return;
    const progressPct = ((obStep + 1) / 2) * 100;

    if (obStep !== 1) {
      disposeMiniPreview();
    }

    let stepContentHtml = "";
    let footerHtml = "";

    if (obStep === 0) {
      const firstGreeting = draftName.trim() ? `Hola, ${draftName.trim()}` : "¿Cómo te llamas?";
      stepContentHtml = `
        <div class="vx-ob-step-head">
          <div class="vx-ob-kicker">Paso 1 de 2 · Identidad</div>
          <h1 class="vx-ob-title" id="vx-ob-greeting">${escapeHtml(firstGreeting)}</h1>
          <p class="vx-ob-sub">Así te verán los demás miembros del equipo sobre tu avatar y en el directorio de VAXUR HUB.</p>
        </div>
        <div class="vx-ob-fields">
          <label class="vx-ob-field">
            <span class="vx-ob-label">Nombre visible</span>
            <input
              type="text"
              id="vx-ob-name-input"
              class="vx-ob-input vx-ob-input-lg"
              maxlength="24"
              placeholder="Ej. Gabriel Cerrejón"
              value="${escapeHtml(draftName)}"
              autocomplete="name"
            />
          </label>
          <label class="vx-ob-field">
            <span class="vx-ob-label">¿Qué construyes o en qué trabajas? <span class="vx-ob-opt">(opcional)</span></span>
            <input
              type="text"
              id="vx-ob-bio-input"
              class="vx-ob-input"
              maxlength="120"
              placeholder="Ej. Producto digital, IA, ingeniería o diseño"
              value="${escapeHtml(draftBio)}"
            />
          </label>
        </div>
      `;
      footerHtml = `
        <span class="vx-ob-foot-note">Cuenta conectada · ${escapeHtml(activeProfile?.email || "Google")}</span>
        <button type="button" class="vx-ob-btn is-primary" data-ob-action="next">Configurar apariencia →</button>
      `;
    } else {
      const skinSwatches = AVATAR_OPTIONS.skinColors
        .slice(0, 8)
        .map(
          (hex) =>
            `<button type="button" class="vx-ob-swatch ${draftAppearance.skin.toLowerCase() === hex.toLowerCase() ? "is-selected" : ""}" style="background:${hex}" data-ob-app-key="skin" data-ob-app-val="${hex}" aria-label="Piel ${hex}"></button>`,
        )
        .join("");

      const topColorSwatches = AVATAR_OPTIONS.topColors
        .slice(0, 10)
        .map(
          (hex) =>
            `<button type="button" class="vx-ob-swatch ${draftAppearance.topColor.toLowerCase() === hex.toLowerCase() ? "is-selected" : ""}" style="background:${hex}" data-ob-app-key="topColor" data-ob-app-val="${hex}" aria-label="Color prenda ${hex}"></button>`,
        )
        .join("");

      const hairColorSwatches = AVATAR_OPTIONS.hairColors
        .slice(0, 8)
        .map(
          (hex) =>
            `<button type="button" class="vx-ob-swatch ${draftAppearance.hairColor.toLowerCase() === hex.toLowerCase() ? "is-selected" : ""}" style="background:${hex}" data-ob-app-key="hairColor" data-ob-app-val="${hex}" aria-label="Color pelo ${hex}"></button>`,
        )
        .join("");

      const topChips = AVATAR_OPTIONS.topStyles
        .map(
          (val) =>
            `<button type="button" class="vx-ob-chip ${draftAppearance.topStyle === val ? "is-selected" : ""}" data-ob-app-key="topStyle" data-ob-app-val="${val}">${escapeHtml(AVATAR_LABELS[val] || val)}</button>`,
        )
        .join("");

      const bottomChips = AVATAR_OPTIONS.bottomStyles
        .map(
          (val) =>
            `<button type="button" class="vx-ob-chip ${draftAppearance.bottomStyle === val ? "is-selected" : ""}" data-ob-app-key="bottomStyle" data-ob-app-val="${val}">${escapeHtml(AVATAR_LABELS[val] || val)}</button>`,
        )
        .join("");

      const accColorSwatches = AVATAR_OPTIONS.accessoryColors
        .slice(0, 8)
        .map(
          (hex) =>
            `<button type="button" class="vx-ob-swatch ${draftAppearance.accessoryColor.toLowerCase() === hex.toLowerCase() ? "is-selected" : ""}" data-ob-app-key="accessoryColor" data-ob-app-val="${hex}" style="background:${hex}" aria-label="Color accesorio ${hex}"></button>`,
        )
        .join("");

      const gearChips = ["none", "tie", "silk_scarf", "pearls", "lanyard", "briefcase", "tote_bag", "round", "cat_eye", "headset"]
        .map((val) => {
          const isHat = val === "headset" || val === "earrings" || val === "beret";
          const isEye = val === "round" || val === "executive" || val === "cat_eye" || val === "shades";
          const key = isHat ? "hatStyle" : isEye ? "eyeStyle" : "accessory";
          const isSel =
            val === "none"
              ? draftAppearance.accessory === "none" &&
                draftAppearance.hatStyle === "none" &&
                draftAppearance.eyeStyle === "none"
              : draftAppearance[key] === val;
          return `<button type="button" class="vx-ob-chip ${isSel ? "is-selected" : ""}" data-ob-gear="${val}">${escapeHtml(AVATAR_LABELS[val] || val)}</button>`;
        })
        .join("");

      const genderChips = AVATAR_OPTIONS.bodyGenders
        .map(
          (val) =>
            `<button type="button" class="vx-ob-chip ${(draftAppearance.bodyGender || "neutral") === val ? "is-selected" : ""}" data-ob-app-key="bodyGender" data-ob-app-val="${val}">${escapeHtml(AVATAR_LABELS[val] || val)}</button>`,
        )
        .join("");

      const bottomColorSwatches = AVATAR_OPTIONS.bottomColors
        .slice(0, 7)
        .map(
          (hex) =>
            `<button type="button" class="vx-ob-swatch ${draftAppearance.bottomColor.toLowerCase() === hex.toLowerCase() ? "is-selected" : ""}" style="background:${hex}" data-ob-app-key="bottomColor" data-ob-app-val="${hex}" aria-label="Color prenda inferior ${hex}"></button>`,
        )
        .join("");

      const makeObColorPicker = (key, curHex, label) => {
        const safeHex = /^#[0-9a-f]{6}$/i.test(String(curHex || "")) ? String(curHex).toLowerCase() : "#1e2633";
        return `<label class="cb-color-picker-wrap vx-ob-color-picker" title="${escapeHtml(label)}"><input type="color" class="cb-color-picker-input" data-ob-color-key="${key}" value="${safeHex}" aria-label="${escapeHtml(label)}" /><span class="cb-color-picker-plus" aria-hidden="true">+</span></label>`;
      };

      const curH = Number(draftAppearance.bodyHeight) || 1.0;
      const curB = Number(draftAppearance.bodyBuild) || 1.0;

      stepContentHtml = `
        <div class="vx-ob-step-head">
          <div class="vx-ob-kicker">Paso 2 de 2 · Tu avatar 3D</div>
          <h1 class="vx-ob-title">Configura tu apariencia</h1>
          <p class="vx-ob-sub">Arrastra el avatar para girarlo o tócalo para saludar. Podrás personalizar cada detalle después desde tu Perfil.</p>
        </div>
        <div class="vx-ob-avatar-layout">
          <div class="vx-ob-stage-wrap">
            <canvas id="vx-ob-avatar-canvas" class="vx-ob-avatar-canvas" aria-label="Vista previa 3D de tu avatar"></canvas>
            <button type="button" class="vx-ob-random-btn" data-ob-action="randomize">Aleatorio</button>
          </div>
          <div class="vx-ob-app-controls">
            <div class="vx-ob-app-group">
              <span class="vx-ob-label">Silueta y proporciones</span>
              <div class="vx-ob-chips">${genderChips}</div>
              <div class="vx-ob-sliders-grid">
                <label class="cb-slider-group">
                  <span class="cb-slider-head"><span class="cb-slider-label">Altura</span><strong class="cb-slider-val" data-ob-range-val="bodyHeight">${Math.round(173 * curH)} cm</strong></span>
                  <input type="range" class="cb-slider-input" data-ob-range-key="bodyHeight" min="0.84" max="1.16" step="0.01" value="${curH}" />
                </label>
                <label class="cb-slider-group">
                  <span class="cb-slider-head"><span class="cb-slider-label">Complexión</span><strong class="cb-slider-val" data-ob-range-val="bodyBuild">${Math.round(curB * 100)}%</strong></span>
                  <input type="range" class="cb-slider-input" data-ob-range-key="bodyBuild" min="0.82" max="1.28" step="0.01" value="${curB}" />
                </label>
              </div>
            </div>
            <div class="vx-ob-app-group">
              <span class="vx-ob-label">Prenda superior y color</span>
              <div class="vx-ob-chips">${topChips}</div>
              <div class="vx-ob-swatches">${topColorSwatches}${makeObColorPicker("topColor", draftAppearance.topColor, "Elegir color exacto prenda superior")}</div>
            </div>
            <div class="vx-ob-app-group">
              <span class="vx-ob-label">Prenda inferior y color</span>
              <div class="vx-ob-chips">${bottomChips}</div>
              <div class="vx-ob-swatches">${bottomColorSwatches}${makeObColorPicker("bottomColor", draftAppearance.bottomColor, "Elegir color exacto prenda inferior")}</div>
            </div>
            <div class="vx-ob-app-group">
              <span class="vx-ob-label">Accesorios corporativos y color</span>
              <div class="vx-ob-chips">${gearChips}</div>
              <div class="vx-ob-swatches">${accColorSwatches}${makeObColorPicker("accessoryColor", draftAppearance.accessoryColor, "Elegir color exacto de accesorio")}</div>
            </div>
          </div>
        </div>
      `;
      footerHtml = `
        <button type="button" class="vx-ob-btn" data-ob-action="prev" ${savingProfile ? "disabled" : ""}>← Anterior</button>
        <button type="button" class="vx-ob-btn is-primary" data-ob-action="enter-earth" ${savingProfile ? "disabled" : ""}>
          ${savingProfile ? "Guardando perfil…" : "Entrar a VAXUR HUB →"}
        </button>
      `;
    }

    gateEl.innerHTML = `
      <div class="vx-ob-card ${obStep === 1 ? "vx-ob-card-wide" : ""}">
        <div class="vx-ob-progress-track" aria-hidden="true">
          <div class="vx-ob-progress-fill" style="width:${progressPct}%"></div>
        </div>
        <div class="vx-ob-body">${stepContentHtml}</div>
        <div class="vx-ob-footer">${footerHtml}</div>
      </div>
    `;

    // Bind Step 1 inputs
    const nameInput = gateEl.querySelector("#vx-ob-name-input");
    if (nameInput) {
      const isTouch = Boolean(window.matchMedia?.("(pointer: coarse)")?.matches);
      if (!isTouch) {
        nameInput.focus();
        try {
          nameInput.setSelectionRange(nameInput.value.length, nameInput.value.length);
        } catch {
          // ignore
        }
      }
      nameInput.addEventListener("input", () => {
        draftName = nameInput.value.slice(0, 24);
        const greetEl = gateEl.querySelector("#vx-ob-greeting");
        if (greetEl) {
          greetEl.textContent = draftName.trim() ? `Hola, ${draftName.trim()}` : "¿Cómo te llamas?";
        }
      });
      nameInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter" && !e.isComposing) {
          e.preventDefault();
          if (!draftName.trim()) {
            draftName = (activeProfile?.displayName || "VAXUR Member").slice(0, 24);
          }
          obStep = 1;
          renderOnboardingStep();
        }
      });
    }

    const bioInput = gateEl.querySelector("#vx-ob-bio-input");
    if (bioInput) {
      bioInput.addEventListener("input", () => {
        draftBio = bioInput.value.slice(0, 120);
      });
      bioInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter" && !e.isComposing) {
          e.preventDefault();
          if (!draftName.trim()) {
            draftName = (activeProfile?.displayName || "VAXUR Member").slice(0, 24);
          }
          obStep = 1;
          renderOnboardingStep();
        }
      });
    }

    // Mount live 3D avatar preview on Step 2 (only created once per visit to Step 2)
    if (obStep === 1) {
      const canvasEl = gateEl.querySelector("#vx-ob-avatar-canvas");
      mountMiniPreview(canvasEl);

      gateEl.querySelectorAll("[data-ob-range-key]").forEach((rng) => {
        rng.addEventListener("input", () => {
          const key = rng.dataset.obRangeKey;
          const val = Number(rng.value);
          if (!key || !Number.isFinite(val)) return;
          draftAppearance = sanitizeAppearance({ ...draftAppearance, [key]: val });
          miniRig?.setAppearance?.(draftAppearance);
          onPreviewAppearance?.(draftAppearance);
          const out = gateEl.querySelector(`[data-ob-range-val="${key}"]`);
          if (out) {
            out.textContent = key === "bodyHeight" ? `${Math.round(173 * val)} cm` : `${Math.round(val * 100)}%`;
          }
        });
      });

      gateEl.querySelectorAll("[data-ob-color-key]").forEach((inp) => {
        inp.addEventListener("input", () => {
          const key = inp.dataset.obColorKey;
          const val = String(inp.value || "").toLowerCase();
          if (!key || !/^#[0-9a-f]{6}$/.test(val)) return;
          draftAppearance = sanitizeAppearance({ ...draftAppearance, [key]: val });
          miniRig?.setAppearance?.(draftAppearance);
          onPreviewAppearance?.(draftAppearance);
          const wrap = inp.closest(".cb-color-picker-wrap");
          if (wrap) {
            wrap.style.background = val;
            wrap.classList.add("is-active");
          }
          gateEl.querySelectorAll(`[data-ob-app-key="${key}"]`).forEach((btn) => {
            btn.classList.remove("is-selected");
            btn.setAttribute("aria-pressed", "false");
          });
        });
      });
    }

    // Event delegation on onboarding card
    gateEl.querySelector(".vx-ob-card")?.addEventListener("click", async (ev) => {
      const divBtn = ev.target.closest("[data-ob-division]");
      if (divBtn) {
        draftDivision = divBtn.dataset.obDivision || "Explorer";
        syncStep2SelectionUI();
        return;
      }

      const solarBtn = ev.target.closest("[data-ob-solar]");
      if (solarBtn) {
        draftSolarPref = solarBtn.dataset.obSolar || "auto";
        onPreviewSolar?.(draftSolarPref);
        syncStep2SelectionUI();
        return;
      }

      const appBtn = ev.target.closest("[data-ob-app-key]");
      if (appBtn) {
        const key = appBtn.dataset.obAppKey;
        const val = appBtn.dataset.obAppVal;
        if (key && val) {
          draftAppearance = sanitizeAppearance({ ...draftAppearance, [key]: val });
          if (Math.abs(miniGoalYaw) > 1.5) {
            miniGoalYaw = -0.22;
          }
          miniRig?.setAppearance?.(draftAppearance);
          triggerMiniCheer("hop");
          onPreviewAppearance?.(draftAppearance);
          syncStep3SelectionUI();
        }
        return;
      }

      const gearBtn = ev.target.closest("[data-ob-gear]");
      if (gearBtn) {
        const val = gearBtn.dataset.obGear;
        if (val === "none") {
          draftAppearance = sanitizeAppearance({
            ...draftAppearance,
            hatStyle: "none",
            eyeStyle: "none",
            accessory: "none",
          });
          miniGoalYaw = -0.22;
        } else if (val === "headset" || val === "earrings" || val === "beret") {
          const nextHat = draftAppearance.hatStyle === val ? "none" : val;
          draftAppearance = sanitizeAppearance({ ...draftAppearance, hatStyle: nextHat });
          miniGoalYaw = -0.22;
        } else if (val === "round" || val === "executive" || val === "cat_eye" || val === "shades") {
          const nextEye = draftAppearance.eyeStyle === val ? "none" : val;
          draftAppearance = sanitizeAppearance({ ...draftAppearance, eyeStyle: nextEye });
          miniGoalYaw = -0.14;
        } else {
          const nextAcc = draftAppearance.accessory === val ? "none" : val;
          draftAppearance = sanitizeAppearance({ ...draftAppearance, accessory: nextAcc });
          miniGoalYaw = nextAcc === "briefcase" || nextAcc === "tote_bag" ? 0.36 : -0.22;
        }
        miniRig?.setAppearance?.(draftAppearance);
        triggerMiniCheer("hop");
        onPreviewAppearance?.(draftAppearance);
        syncStep3SelectionUI();
        return;
      }

      const actBtn = ev.target.closest("[data-ob-action]");
      if (!actBtn) return;
      const action = actBtn.dataset.obAction;

      if (action === "next") {
        if (obStep === 0 && !draftName.trim()) {
          draftName = (activeProfile?.displayName || "VAXUR Member").slice(0, 24);
        }
        obStep = Math.min(1, obStep + 1);
        renderOnboardingStep();
        return;
      }

      if (action === "prev") {
        obStep = Math.max(0, obStep - 1);
        renderOnboardingStep();
        return;
      }

      if (action === "randomize") {
        draftAppearance = sanitizeAppearance({
          ...randomizeAppearance(true, draftName.trim().slice(0, 24) || draftAppearance.name),
          name: draftName.trim().slice(0, 24) || draftAppearance.name,
        });
        miniGoalYaw = -0.24;
        miniRig?.setAppearance?.(draftAppearance);
        triggerMiniCheer("wave");
        onPreviewAppearance?.(draftAppearance);
        syncStep3SelectionUI();
        return;
      }

      if (action === "enter-earth") {
        if (savingProfile) return;
        savingProfile = true;
        syncStep3SavingUI();
        const cleanDisplayName = (draftName.trim() || activeProfile?.displayName || "VAXUR Member").slice(0, 48);
        const cleanHandle = cleanDisplayName.slice(0, 24) || "VAXUR";
        const finalAppearance = sanitizeAppearance({
          ...draftAppearance,
          name: cleanHandle,
        });
        try {
          if (onSaveOnboardingProfile) {
            const saved = await onSaveOnboardingProfile({
              displayName: cleanDisplayName,
              bio: draftBio.trim().slice(0, 160),
              division: draftDivision,
              solarPref: draftSolarPref,
              cameraViewPref: "third",
              appearance: finalAppearance,
            });
            if (saved) activeProfile = saved;
          }
        } catch {
          // Proceed cleanly into tour even if network is slow
        } finally {
          savingProfile = false;
        }
        disposeMiniPreview();
        startPlanetTour(0);
      }
    });
  }

  function renderTourStep() {
    if (!tourEl) return;
    syncBodyFlags();
    const step = TOUR_STEPS[tourStep] || TOUR_STEPS[0];
    const isFirst = tourStep === 0;
    const isLast = tourStep === TOUR_STEPS.length - 1;

    if (step.focus) {
      onFocusTourTarget?.(step.focus);
    }

    const dotsHtml = TOUR_STEPS.map(
      (s, idx) =>
        `<button type="button" class="vx-tour-dot ${idx === tourStep ? "is-active" : idx < tourStep ? "is-done" : ""}" data-tour-goto="${idx}" aria-label="Paso ${idx + 1}: ${escapeHtml(s.title)}"></button>`,
    ).join("");

    const officeChipsHtml = Array.isArray(step.officePreviewChips)
      ? `<div class="vx-tour-office-chips">
          ${step.officePreviewChips
            .map(
              (o) =>
                `<button type="button" class="vx-tour-office-chip" data-tour-focus-id="${escapeHtml(o.id)}">${escapeHtml(o.label)}</button>`,
            )
            .join("")}
        </div>`
      : "";

    const highlightsHtml = Array.isArray(step.highlights)
      ? `<div class="vx-tour-highlights">
          ${step.highlights
            .map(
              (h) => `
              <div class="vx-tour-hl-item">
                <strong>${escapeHtml(h.label)}</strong>
                <span>${escapeHtml(h.text)}</span>
              </div>`,
            )
            .join("")}
        </div>`
      : "";

    tourEl.innerHTML = `
      <div class="vx-tour-hud" role="dialog" aria-label="Guía rápida de VAXUR HUB">
        <div class="vx-tour-top">
          <span class="vx-tour-kicker">Paso ${tourStep + 1} de ${TOUR_STEPS.length}</span>
          <button type="button" class="vx-tour-skip" data-tour-action="skip">Saltar</button>
        </div>
        <h2 class="vx-tour-title">${escapeHtml(step.title)}</h2>
        <p class="vx-tour-body">${escapeHtml(step.body)}</p>
        ${officeChipsHtml}
        <div class="vx-tour-bar">
          <div class="vx-tour-dots">${dotsHtml}</div>
          <div class="vx-tour-actions">
            <button type="button" class="vx-tour-btn" data-tour-action="prev" ${isFirst ? "disabled" : ""} aria-label="Anterior">←</button>
            ${
              isLast
                ? `<button type="button" class="vx-tour-btn is-primary" data-tour-action="finish">Entrar →</button>`
                : `<button type="button" class="vx-tour-btn is-primary" data-tour-action="next">Siguiente →</button>`
            }
          </div>
        </div>
      </div>
    `;
  }

  tourEl?.addEventListener("click", (ev) => {
    const focusChip = ev.target.closest("[data-tour-focus-id]");
    if (focusChip) {
      const cid = focusChip.dataset.tourFocusId;
      if (cid) onFocusTourTarget?.({ creationId: cid, zoom: 1.48 });
      return;
    }

    const dotBtn = ev.target.closest("[data-tour-goto]");
    if (dotBtn) {
      const idx = Number(dotBtn.dataset.tourGoto);
      if (Number.isInteger(idx) && idx >= 0 && idx < TOUR_STEPS.length) {
        tourStep = idx;
        renderTourStep();
      }
      return;
    }

    const actBtn = ev.target.closest("[data-tour-action]");
    if (!actBtn) return;
    const action = actBtn.dataset.tourAction;
    if (action === "prev" && tourStep > 0) {
      tourStep -= 1;
      renderTourStep();
    } else if (action === "next" && tourStep < TOUR_STEPS.length - 1) {
      tourStep += 1;
      renderTourStep();
    } else if (action === "finish" || action === "skip") {
      finishPlanetTour();
    }
  });

  window.addEventListener("keydown", (e) => {
    if (mode !== "tour") return;
    if (e.key === "ArrowRight") {
      e.preventDefault();
      if (tourStep < TOUR_STEPS.length - 1) {
        tourStep += 1;
        renderTourStep();
      }
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      if (tourStep > 0) {
        tourStep -= 1;
        renderTourStep();
      }
    }
  });

  function startPlanetTour(stepIndex = 0) {
    disposeMiniPreview();
    mode = "tour";
    tourStep = Math.max(0, Math.min(TOUR_STEPS.length - 1, stepIndex));
    renderTourStep();
  }

  function finishPlanetTour() {
    if (activeUid) {
      markOnboardingCompleted(activeUid);
    }
    mode = "done";
    syncBodyFlags();
    if (tourEl) tourEl.innerHTML = "";
    onFinishTour?.();
  }

  function showChecking() {
    mode = "checking";
    renderGate();
  }

  function showLogin(errorText = "") {
    activeUid = null;
    activeProfile = null;
    loginBusy = false;
    loginError = errorText;
    mode = "login";
    renderGate();
  }

  function startOnboardingForProfile(user, profile) {
    const nextUid = user?.uid || profile?.uid || null;
    // Never wipe user's in-progress answers or tour progress if Firebase re-emits auth state
    if ((mode === "onboarding" || mode === "tour") && activeUid && activeUid === nextUid) {
      activeProfile = profile || activeProfile;
      return;
    }
    activeUid = nextUid;
    activeProfile = profile || null;
    loginBusy = false;
    loginError = "";
    draftName = (
      profile?.appearance?.name ||
      profile?.displayName ||
      user?.displayName ||
      ""
    ).slice(0, 24);
    draftBio = profile?.bio || "";
    draftDivision = profile?.division || "Explorer";
    draftSolarPref = profile?.solarPref || "auto";
    draftAppearance = sanitizeAppearance(profile?.appearance || {});
    obStep = 0;
    mode = "onboarding";
    renderGate();
  }

  function enterDirectlyAsReturningUser(user, profile) {
    disposeMiniPreview();
    activeUid = user?.uid || profile?.uid || null;
    activeProfile = profile || null;
    loginBusy = false;
    loginError = "";
    mode = "done";
    syncBodyFlags();
  }

  function hideAll() {
    disposeMiniPreview();
    mode = "done";
    syncBodyFlags();
  }

  return {
    showChecking,
    showLogin,
    startOnboardingForProfile,
    startPlanetTour,
    enterDirectlyAsReturningUser,
    hideAll,
    getMode: () => mode,
  };
}
