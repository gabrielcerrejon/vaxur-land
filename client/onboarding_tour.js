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
  const OB_STEPS = [
    { id: "identity", num: "01", short: "Identidad", title: "Tu perfil en VAXUR HUB", sub: "Define cómo te verán los demás miembros y tu división principal." },
    { id: "head", num: "02", short: "Cabeza", title: "Cabeza, pelo y gorras", sub: "Empezamos por arriba: elige tu peinado, gorra o sombrero y gafas." },
    { id: "body", num: "03", short: "Cuerpo", title: "Silueta y acabado", sub: "Ajusta la proporción, altura, complexión y el tono de la figura." },
    { id: "torso", num: "04", short: "Torso", title: "Prenda superior y accesorios", sub: "Elige tu vestimenta de torso y los detalles corporativos." },
    { id: "legs", num: "05", short: "Piernas", title: "Prenda inferior y calzado", sub: "Último paso: completa pantalón o falda y el calzado formal." },
  ];

  let mode = "checking"; // "checking" | "login" | "onboarding" | "tour" | "done"
  let obStep = 0; // 0: Identidad, 1: Cabeza, 2: Cuerpo, 3: Torso, 4: Piernas y Calzado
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

  // Persistent mini 3D avatar preview shared smoothly across avatar steps (obStep 1..4)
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
  let miniFullBodyOverride = false;
  let miniCurCamY = 1.66;
  let miniCurLookY = 1.58;
  let miniCurCamDist = 2.7;
  let miniGoalCamY = 1.66;
  let miniGoalLookY = 1.58;
  let miniGoalCamDist = 2.7;

  function updateMiniCameraForStep(stepIdx) {
    if (miniFullBodyOverride) {
      miniGoalCamY = 1.24;
      miniGoalLookY = 1.06;
      miniGoalCamDist = 4.15;
      return;
    }
    if (stepIdx === 1) {
      // Cabeza: pelo, gorras, sombreros y gafas
      miniGoalCamY = 1.72;
      miniGoalLookY = 1.66;
      miniGoalCamDist = 2.55;
    } else if (stepIdx === 2) {
      // Cuerpo entero: silueta, altura, complexión y acabado
      miniGoalCamY = 1.24;
      miniGoalLookY = 1.06;
      miniGoalCamDist = 4.15;
    } else if (stepIdx === 3) {
      // Torso: prenda superior y accesorios de pecho/mano
      miniGoalCamY = 1.32;
      miniGoalLookY = 1.18;
      miniGoalCamDist = 3.15;
    } else if (stepIdx === 4) {
      // Piernas y calzado
      miniGoalCamY = 0.74;
      miniGoalLookY = 0.62;
      miniGoalCamDist = 3.3;
    } else {
      miniGoalCamY = 1.24;
      miniGoalLookY = 1.06;
      miniGoalCamDist = 4.15;
    }
  }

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

        const camBlend = 1 - Math.exp(-dt * 8.5);
        miniCurCamY += (miniGoalCamY - miniCurCamY) * camBlend;
        miniCurLookY += (miniGoalLookY - miniCurLookY) * camBlend;
        miniCurCamDist += (miniGoalCamDist - miniCurCamDist) * camBlend;
        const aspectScale = Math.max(1, 0.78 / Math.max(0.45, miniCamera.aspect || 1));
        miniCamera.position.set(0, miniCurCamY, miniCurCamDist * aspectScale);
        miniCamera.lookAt(0, miniCurLookY, 0);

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

  function syncStepSelectionUI() {
    if (!gateEl) return;
    gateEl.querySelectorAll("[data-ob-division]").forEach((btn) => {
      const sel = btn.dataset.obDivision === draftDivision;
      btn.classList.toggle("is-selected", sel);
      btn.setAttribute("aria-pressed", sel ? "true" : "false");
    });
    gateEl.querySelectorAll("[data-ob-app-key]").forEach((btn) => {
      const key = btn.dataset.obAppKey;
      const val = btn.dataset.obAppVal;
      const cur = String(draftAppearance[key] || "").toLowerCase();
      const sel = cur === String(val || "").toLowerCase();
      btn.classList.toggle("is-selected", sel);
      btn.setAttribute("aria-pressed", sel ? "true" : "false");
    });
    gateEl.querySelectorAll("[data-ob-swatch-group]").forEach((grp) => {
      const depKey = grp.dataset.obSwatchGroup;
      if (depKey) {
        grp.classList.toggle("is-dimmed", draftAppearance[depKey] === "none");
      }
    });
    gateEl.querySelectorAll("[data-ob-color-key]").forEach((inp) => {
      const key = inp.dataset.obColorKey;
      const val = String(draftAppearance[key] || "");
      const wrap = inp.closest(".cb-color-picker-wrap");
      if (/^#[0-9a-f]{6}$/i.test(val)) {
        inp.value = val.toLowerCase();
        const presetMatch = Boolean(
          gateEl.querySelector(`[data-ob-app-key="${key}"].is-selected`),
        );
        if (wrap) {
          wrap.classList.toggle("is-active", !presetMatch);
          wrap.style.background = !presetMatch ? val.toLowerCase() : "";
        }
      } else if (wrap) {
        wrap.classList.remove("is-active");
        wrap.style.background = "";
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
    const zoomBtn = gateEl.querySelector('[data-ob-action="toggle-fullbody"]');
    if (zoomBtn) {
      zoomBtn.classList.toggle("is-active", miniFullBodyOverride);
      zoomBtn.textContent = miniFullBodyOverride ? "Enfocar zona" : "Cuerpo entero";
    }
  }

  function syncStepSavingUI() {
    if (!gateEl) return;
    const prevBtn = gateEl.querySelector('[data-ob-action="prev"]');
    const enterBtn = gateEl.querySelector('[data-ob-action="enter-earth"]');
    if (prevBtn) prevBtn.disabled = savingProfile;
    if (enterBtn) {
      enterBtn.disabled = savingProfile;
      enterBtn.textContent = savingProfile ? "Guardando perfil…" : "Entrar a VAXUR HUB →";
    }
  }

  function makeObChipsHtml(values, appKey) {
    const cur = String(draftAppearance[appKey] || "");
    return values
      .map(
        (val) =>
          `<button type="button" class="vx-ob-chip ${cur === val ? "is-selected" : ""}" data-ob-app-key="${appKey}" data-ob-app-val="${escapeHtml(val)}" aria-pressed="${cur === val ? "true" : "false"}">${escapeHtml(AVATAR_LABELS[val] || val)}</button>`,
      )
      .join("");
  }

  function makeObSwatchesHtml(colors, appKey, { allowCustom = true, customLabel = "Color personalizado", dimWhenKey = "" } = {}) {
    const cur = String(draftAppearance[appKey] || "").toLowerCase();
    let matchedPreset = false;
    const items = colors
      .map((hex) => {
        const isNone = hex.toLowerCase() === "none";
        const sel = cur === hex.toLowerCase();
        if (sel) matchedPreset = true;
        const styleAttr = isNone
          ? `background:linear-gradient(135deg, #f5f5f3 46%, #71717a 48%, #71717a 52%, #f5f5f3 54%)`
          : `background:${hex}`;
        const label = isNone ? "Sin color (base)" : `${customLabel} ${hex}`;
        return `<button type="button" class="vx-ob-swatch ${sel ? "is-selected" : ""}" style="${styleAttr}" data-ob-app-key="${appKey}" data-ob-app-val="${escapeHtml(hex)}" aria-label="${escapeHtml(label)}" aria-pressed="${sel ? "true" : "false"}"></button>`;
      })
      .join("");
    let picker = "";
    if (allowCustom) {
      const isCustom = Boolean(!matchedPreset && /^#[0-9a-f]{6}$/i.test(cur));
      const safeHex = /^#[0-9a-f]{6}$/i.test(cur) ? cur : "#1e2633";
      picker = `<label class="cb-color-picker-wrap vx-ob-color-picker ${isCustom ? "is-active" : ""}" ${isCustom ? `style="background:${safeHex}"` : ""} title="${escapeHtml(customLabel)}"><input type="color" class="cb-color-picker-input" data-ob-color-key="${appKey}" value="${safeHex}" aria-label="${escapeHtml(customLabel)}" /><span class="cb-color-picker-plus" aria-hidden="true">+</span></label>`;
    }
    const dimAttr = dimWhenKey ? `data-ob-swatch-group="${dimWhenKey}"` : "";
    const dimCls = dimWhenKey && draftAppearance[dimWhenKey] === "none" ? " is-dimmed" : "";
    return `<div class="vx-ob-swatches${dimCls}" ${dimAttr}>${items}${picker}</div>`;
  }

  function renderStepperHtml() {
    return `
      <nav class="vx-ob-stepper" aria-label="Pasos de configuración">
        ${OB_STEPS.map((st, idx) => {
          const isAct = idx === obStep;
          const isDone = idx < obStep;
          return `
            <button
              type="button"
              class="vx-ob-step-pill ${isAct ? "is-active" : isDone ? "is-done" : ""}"
              data-ob-goto="${idx}"
              aria-current="${isAct ? "step" : "false"}"
            >
              <span class="vx-ob-step-num">${st.num}</span>
              <span class="vx-ob-step-lbl">${escapeHtml(st.short)}</span>
            </button>
          `;
        }).join("")}
      </nav>
    `;
  }

  function renderAvatarStepControlsHtml(stepIdx) {
    if (stepIdx === 1) {
      // Paso 2 · Cabeza: Pelo + Gorras/Sombreros + Gafas
      return `
        <div class="vx-ob-app-group">
          <span class="vx-ob-label">Pelo / Peinado y color</span>
          <div class="vx-ob-chips">${makeObChipsHtml(AVATAR_OPTIONS.hairStyles, "hairStyle")}</div>
          ${makeObSwatchesHtml(AVATAR_OPTIONS.hairColors, "hairColor", { customLabel: "Color de pelo", dimWhenKey: "hairStyle" })}
        </div>
        <div class="vx-ob-app-group">
          <span class="vx-ob-label">Gorras, sombreros y complementos</span>
          <div class="vx-ob-chips">${makeObChipsHtml(AVATAR_OPTIONS.hatStyles, "hatStyle")}</div>
          ${makeObSwatchesHtml(AVATAR_OPTIONS.hatColors, "hatColor", { customLabel: "Color de gorra o sombrero", dimWhenKey: "hatStyle" })}
        </div>
        <div class="vx-ob-app-group">
          <span class="vx-ob-label">Gafas</span>
          <div class="vx-ob-chips">${makeObChipsHtml(AVATAR_OPTIONS.eyeStyles, "eyeStyle")}</div>
        </div>
      `;
    }
    if (stepIdx === 2) {
      // Paso 3 · Cuerpo: Silueta, Altura, Complexión y Acabado de figura
      const curH = Number(draftAppearance.bodyHeight) || 1.0;
      const curB = Number(draftAppearance.bodyBuild) || 1.0;
      return `
        <div class="vx-ob-app-group">
          <span class="vx-ob-label">Silueta corporal</span>
          <div class="vx-ob-chips">${makeObChipsHtml(AVATAR_OPTIONS.bodyGenders, "bodyGender")}</div>
        </div>
        <div class="vx-ob-app-group">
          <span class="vx-ob-label">Proporciones</span>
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
          <span class="vx-ob-label">Acabado de figura</span>
          ${makeObSwatchesHtml(AVATAR_OPTIONS.skinColors, "skin", { allowCustom: false, customLabel: "Acabado de figura" })}
        </div>
      `;
    }
    if (stepIdx === 3) {
      // Paso 4 · Torso: Prenda superior + Accesorios corporativos
      return `
        <div class="vx-ob-app-group">
          <span class="vx-ob-label">Prenda superior y color</span>
          <div class="vx-ob-chips">${makeObChipsHtml(AVATAR_OPTIONS.topStyles, "topStyle")}</div>
          ${makeObSwatchesHtml(AVATAR_OPTIONS.topColors, "topColor", { customLabel: "Color prenda superior", dimWhenKey: "topStyle" })}
        </div>
        <div class="vx-ob-app-group">
          <span class="vx-ob-label">Accesorios corporativos y color</span>
          <div class="vx-ob-chips">${makeObChipsHtml(AVATAR_OPTIONS.accessories, "accessory")}</div>
          ${makeObSwatchesHtml(AVATAR_OPTIONS.accessoryColors, "accessoryColor", { customLabel: "Color de accesorio", dimWhenKey: "accessory" })}
        </div>
      `;
    }
    // Paso 5 · Piernas y Calzado
    return `
      <div class="vx-ob-app-group">
        <span class="vx-ob-label">Prenda inferior y color</span>
        <div class="vx-ob-chips">${makeObChipsHtml(AVATAR_OPTIONS.bottomStyles, "bottomStyle")}</div>
        ${makeObSwatchesHtml(AVATAR_OPTIONS.bottomColors, "bottomColor", { customLabel: "Color prenda inferior", dimWhenKey: "bottomStyle" })}
      </div>
      <div class="vx-ob-app-group">
        <span class="vx-ob-label">Calzado formal</span>
        ${makeObSwatchesHtml(AVATAR_OPTIONS.shoeColors, "shoeColor", { customLabel: "Color de calzado" })}
      </div>
    `;
  }

  function renderOnboardingFooterHtml() {
    if (obStep === 0) {
      return `
        <span class="vx-ob-foot-note">Cuenta conectada · ${escapeHtml(activeProfile?.email || "Google")}</span>
        <button type="button" class="vx-ob-btn is-primary" data-ob-action="next">Empezar por la cabeza →</button>
      `;
    }
    const isLast = obStep === OB_STEPS.length - 1;
    const nextStepMeta = OB_STEPS[obStep + 1];
    return `
      <button type="button" class="vx-ob-btn" data-ob-action="prev" ${savingProfile ? "disabled" : ""}>← Anterior</button>
      ${
        isLast
          ? `<button type="button" class="vx-ob-btn is-primary" data-ob-action="enter-earth" ${savingProfile ? "disabled" : ""}>${savingProfile ? "Guardando perfil…" : "Entrar a VAXUR HUB →"}</button>`
          : `<button type="button" class="vx-ob-btn is-primary" data-ob-action="next">Siguiente: ${escapeHtml(nextStepMeta?.short || "")} →</button>`
      }
    `;
  }

  function bindAvatarControlInputs(containerEl) {
    if (!containerEl) return;
    containerEl.querySelectorAll("[data-ob-range-key]").forEach((rng) => {
      rng.addEventListener("input", () => {
        const key = rng.dataset.obRangeKey;
        const val = Number(rng.value);
        if (!key || !Number.isFinite(val)) return;
        draftAppearance = sanitizeAppearance({ ...draftAppearance, [key]: val });
        miniRig?.setAppearance?.(draftAppearance);
        onPreviewAppearance?.(draftAppearance);
        const out = containerEl.querySelector(`[data-ob-range-val="${key}"]`);
        if (out) {
          out.textContent = key === "bodyHeight" ? `${Math.round(173 * val)} cm` : `${Math.round(val * 100)}%`;
        }
      });
    });

    containerEl.querySelectorAll("[data-ob-color-key]").forEach((inp) => {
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
        containerEl.querySelectorAll(`[data-ob-app-key="${key}"]`).forEach((btn) => {
          btn.classList.remove("is-selected");
          btn.setAttribute("aria-pressed", "false");
        });
      });
    });
  }

  function updatePersistentAvatarStepUI() {
    if (!gateEl) return false;
    const controlsEl = gateEl.querySelector("[data-ob-avatar-controls]");
    const stepHeadEl = gateEl.querySelector("[data-ob-step-head]");
    const stepperHostEl = gateEl.querySelector("[data-ob-stepper-host]");
    const progressEl = gateEl.querySelector(".vx-ob-progress-fill");
    const footerEl = gateEl.querySelector(".vx-ob-footer");
    if (!controlsEl || !stepHeadEl || !stepperHostEl || !footerEl || !miniRenderer) return false;

    const stepMeta = OB_STEPS[obStep] || OB_STEPS[1];
    const progressPct = ((obStep + 1) / OB_STEPS.length) * 100;
    if (progressEl) progressEl.style.width = `${progressPct}%`;
    stepperHostEl.innerHTML = renderStepperHtml();
    stepHeadEl.innerHTML = `
      <div class="vx-ob-kicker">Paso ${obStep + 1} de ${OB_STEPS.length} · ${escapeHtml(stepMeta.short)}</div>
      <h1 class="vx-ob-title">${escapeHtml(stepMeta.title)}</h1>
      <p class="vx-ob-sub">${escapeHtml(stepMeta.sub)}</p>
    `;
    controlsEl.innerHTML = renderAvatarStepControlsHtml(obStep);
    controlsEl.scrollTop = 0;
    footerEl.innerHTML = renderOnboardingFooterHtml();
    bindAvatarControlInputs(controlsEl);
    miniFullBodyOverride = false;
    updateMiniCameraForStep(obStep);
    syncStepSelectionUI();
    return true;
  }

  function renderOnboardingStep() {
    if (!gateEl) return;
    // If staying within avatar steps (1..4) and the 3D stage is already mounted, smoothly swap only controls & glide camera!
    if (obStep >= 1 && updatePersistentAvatarStepUI()) {
      return;
    }

    const stepMeta = OB_STEPS[obStep] || OB_STEPS[0];
    const progressPct = ((obStep + 1) / OB_STEPS.length) * 100;

    if (obStep === 0) {
      disposeMiniPreview();
    }

    let stepContentHtml = "";

    if (obStep === 0) {
      const firstGreeting = draftName.trim() ? `Hola, ${draftName.trim()}` : "¿Cómo te llamas?";
      const divCardsHtml = DIVISION_CARDS.map((d) => {
        const sel = draftDivision === d.id;
        return `
          <button type="button" class="vx-ob-div-card ${sel ? "is-selected" : ""}" data-ob-division="${d.id}" aria-pressed="${sel ? "true" : "false"}">
            <strong>${escapeHtml(d.title)}</strong>
            <span>${escapeHtml(d.desc)}</span>
          </button>
        `;
      }).join("");

      stepContentHtml = `
        <div data-ob-stepper-host>${renderStepperHtml()}</div>
        <div class="vx-ob-step-head" data-ob-step-head>
          <div class="vx-ob-kicker">Paso 1 de ${OB_STEPS.length} · Identidad</div>
          <h1 class="vx-ob-title" id="vx-ob-greeting">${escapeHtml(firstGreeting)}</h1>
          <p class="vx-ob-sub">Empieza con tu perfil y después configuraremos tu avatar paso a paso, de arriba a abajo.</p>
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
          <div class="vx-ob-field">
            <span class="vx-ob-label">División VAXUR</span>
            <div class="vx-ob-div-grid vx-ob-div-grid-compact">${divCardsHtml}</div>
          </div>
        </div>
      `;
    } else {
      stepContentHtml = `
        <div data-ob-stepper-host>${renderStepperHtml()}</div>
        <div class="vx-ob-step-head" data-ob-step-head>
          <div class="vx-ob-kicker">Paso ${obStep + 1} de ${OB_STEPS.length} · ${escapeHtml(stepMeta.short)}</div>
          <h1 class="vx-ob-title">${escapeHtml(stepMeta.title)}</h1>
          <p class="vx-ob-sub">${escapeHtml(stepMeta.sub)}</p>
        </div>
        <div class="vx-ob-avatar-layout">
          <div class="vx-ob-stage-wrap">
            <canvas id="vx-ob-avatar-canvas" class="vx-ob-avatar-canvas" aria-label="Vista previa 3D de tu avatar"></canvas>
            <div class="vx-ob-stage-actions">
              <button type="button" class="vx-ob-random-btn" data-ob-action="randomize">Aleatorio</button>
              <button type="button" class="vx-ob-random-btn" data-ob-action="toggle-fullbody">Cuerpo entero</button>
            </div>
          </div>
          <div class="vx-ob-app-controls" data-ob-avatar-controls>
            ${renderAvatarStepControlsHtml(obStep)}
          </div>
        </div>
      `;
    }

    gateEl.innerHTML = `
      <div class="vx-ob-card ${obStep >= 1 ? "vx-ob-card-wide" : ""}">
        <div class="vx-ob-progress-track" aria-hidden="true">
          <div class="vx-ob-progress-fill" style="width:${progressPct}%"></div>
        </div>
        <div class="vx-ob-body">${stepContentHtml}</div>
        <div class="vx-ob-footer">${renderOnboardingFooterHtml()}</div>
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

    // Mount live 3D avatar preview on entering avatar steps (1..4)
    if (obStep >= 1) {
      miniFullBodyOverride = false;
      updateMiniCameraForStep(obStep);
      miniCurCamY = miniGoalCamY;
      miniCurLookY = miniGoalLookY;
      miniCurCamDist = miniGoalCamDist;
      const canvasEl = gateEl.querySelector("#vx-ob-avatar-canvas");
      mountMiniPreview(canvasEl);
      bindAvatarControlInputs(gateEl.querySelector("[data-ob-avatar-controls]"));
    }

    // Event delegation on onboarding card
    gateEl.querySelector(".vx-ob-card")?.addEventListener("click", async (ev) => {
      const gotoBtn = ev.target.closest("[data-ob-goto]");
      if (gotoBtn && !savingProfile) {
        const targetIdx = Number(gotoBtn.dataset.obGoto);
        if (Number.isInteger(targetIdx) && targetIdx >= 0 && targetIdx < OB_STEPS.length && targetIdx !== obStep) {
          if (obStep === 0 && !draftName.trim()) {
            draftName = (activeProfile?.displayName || "VAXUR Member").slice(0, 24);
          }
          obStep = targetIdx;
          renderOnboardingStep();
        }
        return;
      }

      const divBtn = ev.target.closest("[data-ob-division]");
      if (divBtn) {
        draftDivision = divBtn.dataset.obDivision || "Explorer";
        syncStepSelectionUI();
        return;
      }

      const appBtn = ev.target.closest("[data-ob-app-key]");
      if (appBtn) {
        const key = appBtn.dataset.obAppKey;
        const val = appBtn.dataset.obAppVal;
        if (key && val) {
          draftAppearance = sanitizeAppearance({ ...draftAppearance, [key]: val });
          if (key === "hairStyle" && (val === "sleek_bun" || val === "ponytail" || val === "long_waves")) {
            miniGoalYaw = -1.15;
          } else if (key === "hatStyle" && val === "cap_back") {
            miniGoalYaw = -1.35;
          } else if (key === "hatStyle" && (val === "headset" || val === "headphones")) {
            miniGoalYaw = 0.42;
          } else if (key === "accessory" && (val === "briefcase" || val === "tote_bag")) {
            miniGoalYaw = 0.36;
          } else if (Math.abs(miniGoalYaw) > 0.9) {
            miniGoalYaw = -0.22;
          }
          miniRig?.setAppearance?.(draftAppearance);
          triggerMiniCheer("hop");
          onPreviewAppearance?.(draftAppearance);
          syncStepSelectionUI();
        }
        return;
      }

      const actBtn = ev.target.closest("[data-ob-action]");
      if (!actBtn) return;
      const action = actBtn.dataset.obAction;

      if (action === "toggle-fullbody") {
        miniFullBodyOverride = !miniFullBodyOverride;
        updateMiniCameraForStep(obStep);
        syncStepSelectionUI();
        return;
      }

      if (action === "next") {
        if (obStep === 0 && !draftName.trim()) {
          draftName = (activeProfile?.displayName || "VAXUR Member").slice(0, 24);
        }
        obStep = Math.min(OB_STEPS.length - 1, obStep + 1);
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
        syncStepSelectionUI();
        return;
      }

      if (action === "enter-earth") {
        if (savingProfile) return;
        savingProfile = true;
        syncStepSavingUI();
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
