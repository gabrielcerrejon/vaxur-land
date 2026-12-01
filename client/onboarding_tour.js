// VAXUR LAND — Clean Apple SF White Login Gate, Dynamic Minimalist Onboarding,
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
    id: "ADMIN",
    title: "ADMIN · Dirección HQ",
    desc: "Gestión de plataforma, arquitectura y operaciones",
  },
  {
    id: "DEV",
    title: "DEV · Ingeniería",
    desc: "Desarrollo de software, sistemas y despliegue",
  },
  {
    id: "SOPORTE",
    title: "SOPORTE · Operaciones",
    desc: "Atención técnica, incidencias y continuidad",
  },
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
    desc: "I+D, diseño técnico y prototipado",
  },
  {
    id: "Numbers",
    title: "VAXUR Numbers",
    desc: "Datos, analítica y sistemas cuantitativos",
  },
];

const SOLAR_OPTIONS = [
  { id: "auto", label: "Estudio HQ (Auto)" },
  { id: "day", label: "Estudio HQ" },
  { id: "sunset", label: "Grafito" },
  { id: "night", label: "Nocturno" },
];

const TOUR_STEPS = [
  {
    id: "planet",
    kicker: "01 · CUARTEL GENERAL VAXUR // HQ",
    title: "Plataforma virtual técnica sobre plano CAD 3D",
    body: "Estás observando el cuartel general de VAXUR HQ desde vista isométrica sobre una plataforma brutalista de hormigón y acero con cuadrícula técnica. En el centro se eleva el monolito luminoso VAXUR // HQ, portal directo a vaxur.es.",
    highlights: [
      { label: "Iluminación", text: "Alterna Estudio HQ, Grafito, Alba Acero o Nocturno arriba a la izquierda" },
      { label: "Monolito Central", text: "Pulsa E o haz clic en VAXUR // HQ para abrir el portal" },
    ],
    focus: { creationId: "c-vaxur-central-fountain", zoom: 1.35 },
  },
  {
    id: "offices",
    kicker: "02 · PABELLONES ARQUITECTÓNICOS",
    title: "Anfiteatro, Studio, AI e Innova",
    body: "Alrededor del monolito se articulan el Anfiteatro abierto con pantalla holográfica (Numbers), el Pabellón acristalado de reuniones (Studio), el Laboratorio Neural (AI) y el Estudio de diseño técnico (Innova). Acércate y pulsa E para entrar en cualquiera.",
    officePreviewChips: [
      { id: "c-vaxur-numbers", label: "Anfiteatro · Numbers" },
      { id: "c-vaxur-studio", label: "Pabellón · Studio" },
      { id: "c-vaxur-ai", label: "Laboratorio · AI" },
      { id: "c-vaxur-innova", label: "Estudio · Innova" },
    ],
    highlights: [
      { label: "Entrar / Salir", text: "Pulsa E en el umbral esmeralda o usa el botón Salir de la sala" },
      { label: "Vista Interior Pan", text: "Explora cada sala desde arriba con corte automático de muros" },
    ],
    focus: { creationId: "c-vaxur-numbers", zoom: 1.48 },
  },
  {
    id: "controls",
    kicker: "03 · NAVEGACIÓN PAN Y WALK",
    title: "Control de precisión en ordenador y móvil",
    body: "Usa el HUD técnico superior para alternar entre Pan (paneo + orbitar con clic derecho o Shift) y Walk (3ª persona). Incluso en vista Pan puedes mover tu avatar con las flechas o WASD, entrar en pabellones y cambiar a vista panorámica interior sin salir de la sala.",
    highlights: [
      { label: "Modo Pan", text: "Arrastrar = Pan · Clic der. / Shift = Orbitar · Flechas / WASD = mover avatar · E = interactuar" },
      { label: "Modo Walk", text: "3ª persona · Zoom in automático · Esc vuelve a Pan sin sacarte de la sala" },
    ],
    focus: { creationId: "c-vaxur-ai", zoom: 1.45 },
  },
  {
    id: "multiplayer",
    kicker: "04 · EQUIPO, PRESENCIA Y CHAT",
    title: "Presencia en directo con roles y auras de estado",
    body: "Cada miembro del equipo aparece con su rol (ej. ADMIN, DEV, SOPORTE) y una peana luminosa blanca o verde esmeralda según esté activo o en llamada. Abre el panel Equipo arriba o la barra inferior Chat • Vaxur HQ para coordinarte.",
    highlights: [
      { label: "Chat • Vaxur HQ (T)", text: "Barra inferior discreta con canales por sede y mensajes privados" },
      { label: "Panel Equipo", text: "Directorio en vivo, conexiones, chat 1 a 1 y botón Ir a su sala" },
    ],
    focus: { creationId: "c-vaxur-innova", zoom: 1.45 },
  },
  {
    id: "voice",
    kicker: "05 · SALAS DE VOZ POR PABELLÓN",
    title: "Audio espacial por oficina en tiempo real",
    body: "Al entrar en cualquier pabellón se activa automáticamente su canal de voz WebRTC. El aura bajo tu avatar se ilumina en esmeralda al hablar y puedes silenciar el micrófono o ensordecer audio en un clic.",
    highlights: [
      { label: "Voz por sala", text: "Comunicación aislada para el equipo dentro de tu mismo pabellón" },
      { label: "Controles rápidos", text: "Conectar, silenciar micro, ensordecer y estado en vivo" },
    ],
    focus: { creationId: "c-vaxur-studio", zoom: 1.48 },
  },
  {
    id: "coop",
    kicker: "06 · TRABAJO COOPERATIVO, GITHUB Y LINEAR",
    title: "Mesas técnicas sincronizadas con tus repositorios",
    body: "Dentro de cada pabellón dispones de 6 puestos ejecutivos. Siéntate con E para abrir tu consola colaborativa: gestiona tareas en Firestore o vincula GitHub Issues y Linear con cronómetro de sesión en vivo.",
    highlights: [
      { label: "GitHub & Linear", text: "Asigna issues en directo a tu estación de trabajo" },
      { label: "Visibilidad de equipo", text: "Tu tarea activa y sala aparecen en el directorio Equipo" },
    ],
    focus: { creationId: "c-vaxur-innova", zoom: 1.56 },
  },
  {
    id: "progression",
    kicker: "07 · CABINAS FOCUS Y PERFIL",
    title: "Cabinas acristaladas individuales listas para trabajar",
    body: "En el perímetro del plano CAD encontrarás 8 cabinas individuales acristaladas para proyectos y trabajo en foco. Edita tu perfil, rol y apariencia desde la barra superior en cualquier momento.",
    highlights: [
      { label: "Perfil técnico", text: "Actualiza tu nombre, rol, vestimenta o repite esta guía" },
      { label: "Listo para entrar", text: "Pulsa Finalizar para iniciar el acceso a VAXUR HQ" },
    ],
    focus: { creationId: "c-vaxur-project-plot-01", zoom: 1.42 },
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
  let miniRaf = 0;
  let miniTurntableYaw = 0.42;
  let miniDragging = false;
  let miniDragLastX = 0;

  function disposeMiniPreview() {
    if (miniRaf) {
      cancelAnimationFrame(miniRaf);
      miniRaf = 0;
    }
    if (miniRig) {
      try {
        miniRig.dispose?.();
      } catch {
        // ignore
      }
      miniRig = null;
    }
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
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      const rect = canvasEl.getBoundingClientRect();
      const w = Math.max(200, Math.round(rect.width || 260));
      const h = Math.max(200, Math.round(rect.height || 260));
      renderer.setSize(w, h, false);
      renderer.outputColorSpace = THREE.SRGBColorSpace;

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(34, w / h, 0.1, 40);
      camera.position.set(0, 1.48, 3.65);
      camera.lookAt(0, 0.94, 0);

      const hemi = new THREE.HemisphereLight(0xffffff, 0xdbe3ee, 1.35);
      scene.add(hemi);
      const key = new THREE.DirectionalLight(0xffffff, 1.3);
      key.position.set(3, 5, 4);
      scene.add(key);
      const rim = new THREE.DirectionalLight(0xdbeafe, 0.55);
      rim.position.set(-3, 3, -3);
      scene.add(rim);

      const disc = new THREE.Mesh(
        new THREE.CircleGeometry(0.95, 32),
        new THREE.MeshBasicMaterial({
          color: 0x0f172a,
          transparent: true,
          opacity: 0.08,
        }),
      );
      disc.rotation.x = -Math.PI * 0.5;
      disc.position.y = 0.01;
      scene.add(disc);

      const rig = buildCharacterAvatarRig(draftAppearance);
      scene.add(rig.root);

      miniRenderer = renderer;
      miniScene = scene;
      miniCamera = camera;
      miniRig = rig;

      canvasEl.addEventListener("pointerdown", (e) => {
        miniDragging = true;
        miniDragLastX = e.clientX;
        try {
          canvasEl.setPointerCapture(e.pointerId);
        } catch {
          // ignore
        }
      });
      canvasEl.addEventListener("pointermove", (e) => {
        if (!miniDragging) return;
        const dx = e.clientX - miniDragLastX;
        miniDragLastX = e.clientX;
        miniTurntableYaw += dx * 0.012;
      });
      const stopDrag = () => {
        miniDragging = false;
      };
      canvasEl.addEventListener("pointerup", stopDrag);
      canvasEl.addEventListener("pointercancel", stopDrag);

      let lastTs = performance.now();
      const tick = (now) => {
        if (!miniRenderer || !miniScene || !miniCamera || !miniRig) return;
        miniRaf = requestAnimationFrame(tick);
        const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
        lastTs = now;
        if (!miniDragging) {
          miniTurntableYaw += dt * 0.45;
        }
        miniRig.applyPose({
          dt,
          t: now * 0.001,
          yaw: miniTurntableYaw,
          pitch: 0,
          speed: 0,
          anim: "idle",
          jumpY: 0,
          waveTimer: 0,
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
        <div class="vx-ob-card vx-ob-card-sm">
          <div class="vx-login-mark">
            <img src="/favicon.svg?v=vaxur2" alt="VAXUR" class="vx-login-logo" />
          </div>
          <div class="vx-login-kicker">VAXUR HQ</div>
          <h1 class="vx-login-title">Preparando acceso…</h1>
          <p class="vx-login-sub">Verificando tu sesión de Google antes de entrar al campus 3D.</p>
          <div class="vx-ob-loader" aria-hidden="true"><span class="pill-spinner"></span></div>
        </div>
      `;
      return;
    }

    if (mode === "login") {
      disposeMiniPreview();
      gateEl.innerHTML = `
        <div class="vx-ob-card vx-ob-card-sm">
          <div class="vx-login-mark">
            <img src="/favicon.svg?v=vaxur2" alt="VAXUR" class="vx-login-logo" />
          </div>
          <div class="vx-login-kicker">INNOVACIÓN · DESARROLLO · FUTURO</div>
          <h1 id="vx-login-title" class="vx-login-title">Bienvenido a VAXUR HQ</h1>
          <p class="vx-login-sub">
            Inicia sesión con tu cuenta de Google para crear tu perfil, configurar tu avatar 3D y explorar la tierra de VAXUR.
          </p>
          <button type="button" id="vx-google-login-btn" class="vx-google-btn" ${loginBusy ? "disabled" : ""}>
            <svg class="vx-google-icon" viewBox="0 0 24 24" aria-hidden="true">
              <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/>
              <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/>
              <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/>
              <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/>
            </svg>
            <span id="vx-google-login-label">${loginBusy ? "Conectando con Google…" : "Continuar con Google"}</span>
          </button>
          ${loginError ? `<p class="vx-login-error" role="alert">${escapeHtml(loginError)}</p>` : ""}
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
      const code = err?.code || "";
      loginError =
        code === "auth/popup-closed-by-user"
          ? "Cerraste la ventana de Google antes de completar el acceso."
          : code === "auth/popup-blocked"
            ? "El navegador bloqueó el popup de Google. Permite popups para continuar."
            : "No se pudo iniciar sesión con Google. Inténtalo de nuevo.";
      loginBusy = false;
      renderGate();
    }
  }

  function renderOnboardingStep() {
    if (!gateEl) return;
    const progressPct = ((obStep + 1) / 3) * 100;

    if (obStep !== 2) {
      disposeMiniPreview();
    }

    let stepContentHtml = "";
    let footerHtml = "";

    if (obStep === 0) {
      const firstGreeting = draftName.trim() ? `Hola, ${draftName.trim()}` : "¿Cómo te llamas?";
      stepContentHtml = `
        <div class="vx-ob-step-head">
          <div class="vx-ob-kicker">PASO 1 DE 3 · IDENTIDAD</div>
          <h1 class="vx-ob-title" id="vx-ob-greeting">${escapeHtml(firstGreeting)}</h1>
          <p class="vx-ob-sub">Así te verán los demás miembros sobre tu avatar y en el directorio del campus.</p>
        </div>
        <div class="vx-ob-fields">
          <label class="vx-ob-field">
            <span class="vx-ob-label">Nombre visible</span>
            <input
              type="text"
              id="vx-ob-name-input"
              class="vx-ob-input vx-ob-input-lg"
              maxlength="24"
              placeholder="Ej. Gabriel"
              value="${escapeHtml(draftName)}"
              autocomplete="given-name"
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
        <button type="button" class="vx-ob-btn is-primary" data-ob-action="next">Continuar →</button>
      `;
    } else if (obStep === 1) {
      stepContentHtml = `
        <div class="vx-ob-step-head">
          <div class="vx-ob-kicker">PASO 2 DE 3 · TU ESPACIO</div>
          <h1 class="vx-ob-title">Elige tu división en VAXUR</h1>
          <p class="vx-ob-sub">Define tu área principal y cómo prefieres iluminar la isla.</p>
        </div>
        <div class="vx-ob-div-grid">
          ${DIVISION_CARDS.map(
            (d) => `
            <button
              type="button"
              class="vx-ob-div-card ${draftDivision === d.id ? "is-selected" : ""}"
              data-ob-division="${escapeHtml(d.id)}"
            >
              <strong>${escapeHtml(d.title)}</strong>
              <span>${escapeHtml(d.desc)}</span>
            </button>`,
          ).join("")}
        </div>
        <div class="vx-ob-solar-block">
          <span class="vx-ob-label">Iluminación preferida</span>
          <div class="vx-ob-seg-row">
            ${SOLAR_OPTIONS.map(
              (s) => `
              <button
                type="button"
                class="vx-ob-seg-btn ${draftSolarPref === s.id ? "is-selected" : ""}"
                data-ob-solar="${escapeHtml(s.id)}"
              >${escapeHtml(s.label)}</button>`,
            ).join("")}
          </div>
        </div>
      `;
      footerHtml = `
        <button type="button" class="vx-ob-btn" data-ob-action="prev">← Anterior</button>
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

      const hairChips = ["short", "parted", "long", "ponytail", "curly", "spiky", "bob", "none"]
        .map(
          (val) =>
            `<button type="button" class="vx-ob-chip ${draftAppearance.hairStyle === val ? "is-selected" : ""}" data-ob-app-key="hairStyle" data-ob-app-val="${val}">${escapeHtml(AVATAR_LABELS[val] || val)}</button>`,
        )
        .join("");

      const topChips = ["hoodie", "tee", "jacket", "suit", "striped", "tunic"]
        .map(
          (val) =>
            `<button type="button" class="vx-ob-chip ${draftAppearance.topStyle === val ? "is-selected" : ""}" data-ob-app-key="topStyle" data-ob-app-val="${val}">${escapeHtml(AVATAR_LABELS[val] || val)}</button>`,
        )
        .join("");

      const gearChips = ["none", "backpack", "headphones", "cap", "glasses", "shades", "wings", "jetpack"]
        .map((val) => {
          const isHat = val === "headphones" || val === "cap";
          const isEye = val === "glasses" || val === "shades";
          const key = isHat ? "hatStyle" : isEye ? "eyeStyle" : "accessory";
          const isSel =
            val === "none"
              ? draftAppearance.accessory === "none" &&
                draftAppearance.hatStyle === "none" &&
                draftAppearance.eyeStyle === "classic"
              : draftAppearance[key] === val;
          return `<button type="button" class="vx-ob-chip ${isSel ? "is-selected" : ""}" data-ob-gear="${val}">${escapeHtml(AVATAR_LABELS[val] || val)}</button>`;
        })
        .join("");

      stepContentHtml = `
        <div class="vx-ob-step-head">
          <div class="vx-ob-kicker">PASO 3 DE 3 · TU AVATAR 3D</div>
          <h1 class="vx-ob-title">Configura tu apariencia</h1>
          <p class="vx-ob-sub">Arrastra el avatar para girarlo. Podrás personalizar todos los detalles después desde tu Perfil.</p>
        </div>
        <div class="vx-ob-avatar-layout">
          <div class="vx-ob-stage-wrap">
            <canvas id="vx-ob-avatar-canvas" class="vx-ob-avatar-canvas" aria-label="Vista previa 3D de tu avatar"></canvas>
            <button type="button" class="vx-ob-random-btn" data-ob-action="randomize">Aleatorio</button>
          </div>
          <div class="vx-ob-app-controls">
            <div class="vx-ob-app-group">
              <span class="vx-ob-label">Tono de piel</span>
              <div class="vx-ob-swatches">${skinSwatches}</div>
            </div>
            <div class="vx-ob-app-group">
              <span class="vx-ob-label">Peinado y color</span>
              <div class="vx-ob-chips">${hairChips}</div>
              <div class="vx-ob-swatches">${hairColorSwatches}</div>
            </div>
            <div class="vx-ob-app-group">
              <span class="vx-ob-label">Prenda y color</span>
              <div class="vx-ob-chips">${topChips}</div>
              <div class="vx-ob-swatches">${topColorSwatches}</div>
            </div>
            <div class="vx-ob-app-group">
              <span class="vx-ob-label">Estilo rápido</span>
              <div class="vx-ob-chips">${gearChips}</div>
            </div>
          </div>
        </div>
      `;
      footerHtml = `
        <button type="button" class="vx-ob-btn" data-ob-action="prev" ${savingProfile ? "disabled" : ""}>← Anterior</button>
        <button type="button" class="vx-ob-btn is-primary" data-ob-action="enter-earth" ${savingProfile ? "disabled" : ""}>
          ${savingProfile ? "Guardando perfil…" : "Entrar a la tierra →"}
        </button>
      `;
    }

    gateEl.innerHTML = `
      <div class="vx-ob-card ${obStep === 2 ? "vx-ob-card-wide" : ""}">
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
      nameInput.focus();
      nameInput.setSelectionRange(nameInput.value.length, nameInput.value.length);
      nameInput.addEventListener("input", () => {
        draftName = nameInput.value.slice(0, 24);
        const greetEl = gateEl.querySelector("#vx-ob-greeting");
        if (greetEl) {
          greetEl.textContent = draftName.trim() ? `Hola, ${draftName.trim()}` : "¿Cómo te llamas?";
        }
      });
      nameInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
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
        if (e.key === "Enter") {
          e.preventDefault();
          obStep = 1;
          renderOnboardingStep();
        }
      });
    }

    // Mount live 3D avatar preview on Step 3
    if (obStep === 2) {
      const canvasEl = gateEl.querySelector("#vx-ob-avatar-canvas");
      mountMiniPreview(canvasEl);
    }

    // Event delegation on onboarding card
    gateEl.querySelector(".vx-ob-card")?.addEventListener("click", async (ev) => {
      const divBtn = ev.target.closest("[data-ob-division]");
      if (divBtn) {
        draftDivision = divBtn.dataset.obDivision || "Explorer";
        renderOnboardingStep();
        return;
      }

      const solarBtn = ev.target.closest("[data-ob-solar]");
      if (solarBtn) {
        draftSolarPref = solarBtn.dataset.obSolar || "auto";
        onPreviewSolar?.(draftSolarPref);
        renderOnboardingStep();
        return;
      }

      const appBtn = ev.target.closest("[data-ob-app-key]");
      if (appBtn) {
        const key = appBtn.dataset.obAppKey;
        const val = appBtn.dataset.obAppVal;
        if (key && val) {
          draftAppearance = sanitizeAppearance({ ...draftAppearance, [key]: val });
          miniRig?.setAppearance?.(draftAppearance);
          onPreviewAppearance?.(draftAppearance);
          renderOnboardingStep();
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
            eyeStyle: "classic",
            accessory: "none",
          });
        } else if (val === "headphones" || val === "cap") {
          draftAppearance = sanitizeAppearance({ ...draftAppearance, hatStyle: val });
        } else if (val === "glasses" || val === "shades") {
          draftAppearance = sanitizeAppearance({ ...draftAppearance, eyeStyle: val });
        } else {
          draftAppearance = sanitizeAppearance({ ...draftAppearance, accessory: val });
        }
        miniRig?.setAppearance?.(draftAppearance);
        onPreviewAppearance?.(draftAppearance);
        renderOnboardingStep();
        return;
      }

      const actBtn = ev.target.closest("[data-ob-action]");
      if (!actBtn) return;
      const action = actBtn.dataset.obAction;

      if (action === "next") {
        if (obStep === 0 && !draftName.trim()) {
          draftName = activeProfile?.displayName?.split(/\s+/)[0] || "Explorer";
        }
        obStep = Math.min(2, obStep + 1);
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
          ...randomizeAppearance(),
          name: draftName.trim().slice(0, 16) || draftAppearance.name,
        });
        miniRig?.setAppearance?.(draftAppearance);
        onPreviewAppearance?.(draftAppearance);
        renderOnboardingStep();
        return;
      }

      if (action === "enter-earth") {
        if (savingProfile) return;
        savingProfile = true;
        renderOnboardingStep();
        const cleanDisplayName = (draftName.trim() || activeProfile?.displayName || "VAXUR Member").slice(0, 48);
        const cleanHandle = cleanDisplayName.split(/\s+/)[0].slice(0, 16) || "VAXUR";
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
      <div class="vx-tour-card" role="dialog" aria-label="Guía de VAXUR HQ">
        <div class="vx-tour-top">
          <span class="vx-tour-kicker">${escapeHtml(step.kicker)}</span>
          <span class="vx-tour-counter">${tourStep + 1} / ${TOUR_STEPS.length}</span>
        </div>
        <h2 class="vx-tour-title">${escapeHtml(step.title)}</h2>
        <p class="vx-tour-body">${escapeHtml(step.body)}</p>
        ${officeChipsHtml}
        ${highlightsHtml}
        <div class="vx-tour-dots">${dotsHtml}</div>
        <div class="vx-tour-actions">
          <button type="button" class="vx-ob-btn" data-tour-action="prev" ${isFirst ? "disabled" : ""}>← Anterior</button>
          ${
            isLast
              ? `<button type="button" class="vx-ob-btn is-primary" data-tour-action="finish">Finalizar y entrar al mundo</button>`
              : `<button type="button" class="vx-ob-btn is-primary" data-tour-action="next">Siguiente →</button>`
          }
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
    } else if (action === "finish") {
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
    activeUid = user?.uid || profile?.uid || null;
    activeProfile = profile || null;
    loginBusy = false;
    loginError = "";
    draftName =
      profile?.appearance?.name ||
      profile?.displayName?.split(/\s+/)[0] ||
      user?.displayName?.split(/\s+/)[0] ||
      "";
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
