// VAXUR LAND — Interactive Station Console Controller for the 4 Central Pillars:
//   - Vaxur Studio  (01 Presencia, 02 Conversión, 03 Fidelización, 04 Optimización)
//   - Vaxur AI      (Arquitectura Neural, Entrenamiento & Escala, Razonamiento Multimodal)
//   - Vaxur Innova  (Física de Ondas, Matemáticas & Geometría IA, Acelerador Cuántico)
//   - Vaxur Numbers (Radar Bursátil IA, Probabilidades & Apuestas, Motor Big Data Predictivo)

const PILLAR_META = {
  "c-vaxur-studio": {
    name: "Vaxur Studio",
    num: "01",
    webUrl: "https://vaxur.es/studio",
    webLabel: "vaxur.es/studio",
    kicker: "01 · VAXUR STUDIO",
    headline: "Arquitectura web y conversión técnica.",
    summary:
      "Cuatro sectores independientes: 01 Presencia, 02 Conversión, 03 Fidelización NFC y 04 Optimización Operativa IA.",
    accent: "#10b981",
    tone: "dark",
    stations: [
      { id: "studio-presencia", shortLabel: "01 · Presencia" },
      { id: "studio-conversion", shortLabel: "02 · Conversión" },
      { id: "studio-fidelizacion", shortLabel: "03 · Fidelización" },
      { id: "studio-optimizacion", shortLabel: "04 · Optimización" },
    ],
  },
  "c-vaxur-ai": {
    name: "Vaxur AI",
    num: "02",
    webUrl: "https://vaxur.es/ai",
    webLabel: "vaxur.es/ai",
    kicker: "02 · VAXUR AI",
    headline: "Algo extraordinario está despertando.",
    summary:
      "Sistemas autónomos, orquestación de agentes distribuidos, protocolos MCP y computación cognitiva de baja latencia.",
    accent: "#00e599",
    tone: "dark",
    stations: [
      { id: "ai-arquitectura", shortLabel: "Arquitectura" },
      { id: "ai-entrenamiento", shortLabel: "Entrenamiento" },
      { id: "ai-razonamiento", shortLabel: "Razonamiento" },
    ],
  },
  "c-vaxur-innova": {
    name: "Vaxur Innova",
    num: "03",
    webUrl: "https://vaxur.es/innova",
    webLabel: "vaxur.es/innova",
    kicker: "03 · VAXUR INNOVA",
    headline: "Fronteras que nadie ha cruzado aún.",
    summary:
      "Laboratorio de investigación en física teórica, modelado matemático avanzado, simulación RK4 y algoritmos no lineales potenciados por IA.",
    accent: "#10b981",
    tone: "dark",
    stations: [
      { id: "innova-fisica", shortLabel: "Física de Ondas" },
      { id: "innova-matematicas", shortLabel: "Matemáticas IA" },
      { id: "innova-acelerador", shortLabel: "Acelerador" },
    ],
  },
  "c-vaxur-numbers": {
    name: "Vaxur Numbers",
    num: "04",
    webUrl: "https://vaxur.es/numbers",
    webLabel: "vaxur.es/numbers",
    kicker: "04 · VAXUR NUMBERS",
    headline: "Descifrando lo que nadie puede ver.",
    summary:
      "Inteligencia cuantitativa masiva para bolsa, probabilidades y big data predictivo de ultra alta precisión impulsado por Vaxur AI.",
    accent: "#00e599",
    tone: "dark",
    stations: [
      { id: "numbers-bolsa", shortLabel: "Radar Bursátil" },
      { id: "numbers-probabilidades", shortLabel: "Probabilidades" },
      { id: "numbers-bigdata", shortLabel: "Big Data IA" },
    ],
  },
};

function fmtNum(n, digits = 0) {
  return Number(n).toLocaleString("es-ES", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const PILLAR_SLUG_BY_ID = {
  "c-vaxur-studio": "studio",
  "c-vaxur-ai": "ai",
  "c-vaxur-innova": "innova",
  "c-vaxur-numbers": "numbers",
};

export function createVaxurStationController({
  modalEl,
  onPulseRoom,
  onFocusPillar,
  onEnterBuilding,
  onBuildAtSpot,
  onRouteChange,
  onClose,
}) {
  if (!modalEl) {
    return {
      isOpen: () => false,
      open: () => {},
      openPillarPortal: () => {},
      openFountainPortal: () => {},
      openProjectPlot: () => {},
      goBack: () => {},
      close: () => {},
    };
  }

  let openState = false;
  let currentMode = "station"; // "station" | "pillar_portal" | "fountain" | "plot"
  let currentBuildingId = null;
  let currentStationId = null;
  let currentPlotCreation = null;
  let historyStack = [];

  // Persistent interactive simulation state across station visits
  const sim = {
    // Studio 01 · Presencia
    presenciaTab: "arquitectura",
    presenciaChecks: {
      web: true,
      maps: true,
      identidad: true,
      foto: false,
    },
    // Studio 02 · Conversión
    convTraffic: 4200,
    convBookingRate: 5.4,
    convTicket: 85,
    convChatbotOn: true,
    convChatReply: "Hola, puedo reservar tu cita para mañana a las 11:00 o procesar el pago online en 20 segundos.",
    // Studio 03 · Fidelización
    fidNfcAction: "nfc",
    fidClients: 650,
    fidRepeatBoost: 34,
    // Studio 04 · Optimización
    optSpeedDone: false,
    optFlowsActive: 4,
    // AI
    aiParamsB: 420,
    aiContextK: 256,
    aiDepth: 4,
    aiBenchDomain: "innova",
    // Innova
    physFreqA: 3.0,
    physFreqB: 4.5,
    physPhase: 0.8,
    mathOrderA: 3,
    mathOrderB: 4,
    accelEnergyTev: 14.5,
    accelPulses: 0,
    // Numbers
    marketSymbol: "VXR-TECH",
    marketHorizon: "7d",
    betOdds: 2.35,
    betAiProb: 48,
    betBankroll: 1000,
    bdMacro: 35,
    bdOrderflow: 40,
    bdSentiment: 25,
  };

  function snapshotState() {
    return {
      mode: currentMode,
      buildingId: currentBuildingId,
      stationId: currentStationId,
      plotCreation: currentPlotCreation,
    };
  }

  function getCurrentRoute() {
    if (!openState) return null;
    if (currentMode === "fountain") return "/fountain";
    if (currentMode === "plot") {
      const pid = String(currentPlotCreation?.id || "01").replace(/^c-vaxur-project-plot-/, "");
      return `/parcela/${pid}`;
    }
    const slug = PILLAR_SLUG_BY_ID[currentBuildingId] || "campus";
    if (currentMode === "pillar_portal") return `/${slug}`;
    if (currentMode === "station" && currentStationId) {
      const sub = String(currentStationId).replace(new RegExp(`^${slug}-`), "");
      return `/${slug}/${sub}`;
    }
    return `/${slug}`;
  }

  function emitRoute() {
    onRouteChange?.(getCurrentRoute());
  }

  function close({ silentRoute = false } = {}) {
    if (!openState) return;
    openState = false;
    currentPlotCreation = null;
    historyStack = [];
    modalEl.hidden = true;
    modalEl.innerHTML = "";
    delete document.body.dataset.stationOpen;
    if (!silentRoute) onRouteChange?.(null);
    onClose?.();
  }

  function goBack() {
    if (!openState) return;
    if (historyStack.length > 0) {
      const prev = historyStack.pop();
      currentMode = prev.mode;
      currentBuildingId = prev.buildingId;
      currentStationId = prev.stationId;
      currentPlotCreation = prev.plotCreation;
      render();
      emitRoute();
      return;
    }
    close();
  }

  function open(buildingId, stationId, { pushHistory = false, silentRoute = false } = {}) {
    const pillar = PILLAR_META[buildingId];
    if (!pillar) return;
    if (openState && pushHistory) {
      historyStack.push(snapshotState());
    } else if (!openState) {
      historyStack = [];
    }
    currentMode = "station";
    currentBuildingId = buildingId;
    currentStationId = stationId || pillar.stations[0].id;
    currentPlotCreation = null;
    openState = true;
    document.body.dataset.stationOpen = "1";
    modalEl.hidden = false;
    render();
    if (!silentRoute) emitRoute();
  }

  function openPillarPortal(buildingId, { pushHistory = false, silentRoute = false } = {}) {
    const pillar = PILLAR_META[buildingId];
    if (!pillar) return;
    if (openState && pushHistory) {
      historyStack.push(snapshotState());
    } else if (!openState) {
      historyStack = [];
    }
    currentMode = "pillar_portal";
    currentBuildingId = buildingId;
    currentStationId = pillar.stations[0].id;
    currentPlotCreation = null;
    openState = true;
    document.body.dataset.stationOpen = "1";
    modalEl.hidden = false;
    render();
    if (!silentRoute) emitRoute();
  }

  function openFountainPortal({ pushHistory = false, silentRoute = false } = {}) {
    if (openState && pushHistory) {
      historyStack.push(snapshotState());
    } else if (!openState) {
      historyStack = [];
    }
    currentMode = "fountain";
    currentBuildingId = null;
    currentStationId = null;
    currentPlotCreation = null;
    openState = true;
    document.body.dataset.stationOpen = "1";
    modalEl.hidden = false;
    render();
    if (!silentRoute) emitRoute();
  }

  function openProjectPlot(creation, { pushHistory = false, silentRoute = false } = {}) {
    if (!creation) return;
    if (openState && pushHistory) {
      historyStack.push(snapshotState());
    } else if (!openState) {
      historyStack = [];
    }
    currentMode = "plot";
    currentBuildingId = null;
    currentStationId = null;
    currentPlotCreation = creation;
    openState = true;
    document.body.dataset.stationOpen = "1";
    modalEl.hidden = false;
    render();
    if (!silentRoute) emitRoute();
  }

  function renderStationBody() {
    switch (currentStationId) {
      case "studio-presencia": {
        const pillars = [
          {
            key: "arquitectura",
            title: "Arquitectura Web",
            desc: "Sitios rápidos, escalables y orientados a experiencia con estructura semántica limpia y SEO técnico nativo.",
            metric: "99 / 100 rendimiento base",
          },
          {
            key: "maps",
            title: "Google Maps",
            desc: "Posicionamiento local geolocalizado, ficha verificada, reseñas estructuradas y cobertura por radio urbano.",
            metric: "+185% visibilidad en búsquedas locales",
          },
          {
            key: "identidad",
            title: "Identidad Visual",
            desc: "Sistema tipográfico, dirección de arte, paleta editorial y guías coherentes en soporte digital y físico.",
            metric: "Sistema completo listo para producción",
          },
          {
            key: "foto",
            title: "Fotografía & Vídeo",
            desc: "Producción audiovisual de marca, recorridos de espacio y piezas cortas de alta conversión.",
            metric: "Pack editorial 4K + reels",
          },
        ];
        const active = pillars.find((p) => p.key === sim.presenciaTab) || pillars[0];
        const enabledCount = Object.values(sim.presenciaChecks).filter(Boolean).length;
        const reachScore = 35 + enabledCount * 16;

        return `
          <div class="vx-station-head">
            <div class="vx-kicker">01 · Presencia</div>
            <h2 class="vx-title">Arquitectura Web, Google Maps, Identidad Visual, Fotografía &amp; Vídeo</h2>
            <p class="vx-lead">Base visible y memorable de tu marca digital. Selecciona cada disciplina para inspeccionar su impacto y simula la cobertura de presencia local.</p>
          </div>

          <div class="vx-seg-row" role="tablist">
            ${pillars
              .map(
                (p) => `
              <button type="button" class="vx-seg-btn ${p.key === sim.presenciaTab ? "is-active" : ""}" data-act="presencia-tab" data-val="${p.key}">
                ${p.title}
              </button>`,
              )
              .join("")}
          </div>

          <div class="vx-split">
            <div class="vx-panel-block">
              <h3 class="vx-block-title">${active.title}</h3>
              <p class="vx-body">${active.desc}</p>
              <div class="vx-meta-line">Referencia operativa · <strong class="vx-mono">${active.metric}</strong></div>
            </div>

            <div class="vx-panel-block">
              <h3 class="vx-block-title">Planificador de Presencia</h3>
              <div class="vx-check-grid">
                <label class="vx-check"><input type="checkbox" data-check="web" ${sim.presenciaChecks.web ? "checked" : ""}/> Arquitectura Web</label>
                <label class="vx-check"><input type="checkbox" data-check="maps" ${sim.presenciaChecks.maps ? "checked" : ""}/> Google Maps</label>
                <label class="vx-check"><input type="checkbox" data-check="identidad" ${sim.presenciaChecks.identidad ? "checked" : ""}/> Identidad Visual</label>
                <label class="vx-check"><input type="checkbox" data-check="foto" ${sim.presenciaChecks.foto ? "checked" : ""}/> Fotografía &amp; Vídeo</label>
              </div>
              <div class="vx-metric-row">
                <div>
                  <span class="vx-metric-label">Cobertura de presencia</span>
                  <span class="vx-metric-val vx-mono">${reachScore}%</span>
                </div>
                <div>
                  <span class="vx-metric-label">Módulos activos</span>
                  <span class="vx-metric-val vx-mono">${enabledCount} / 4</span>
                </div>
              </div>
            </div>
          </div>
        `;
      }

      case "studio-conversion": {
        const effRate = sim.convBookingRate * (sim.convChatbotOn ? 1.28 : 1.0);
        const leads = Math.round(sim.convTraffic * 0.24);
        const bookings = Math.round((sim.convTraffic * effRate) / 100);
        const revenue = bookings * sim.convTicket;

        return `
          <div class="vx-station-head">
            <div class="vx-kicker">02 · Conversión</div>
            <h2 class="vx-title">Reservas Automáticas, Pagos Online, Chatbots IA &amp; Funnels de Venta</h2>
            <p class="vx-lead">Convierte visitas en reservas confirmadas y pagos sin fricción mediante automatización comercial y asistentes IA.</p>
          </div>

          <div class="vx-split">
            <div class="vx-panel-block">
              <h3 class="vx-block-title">Simulador de Embudo</h3>
              <label class="vx-slider-row">
                <span>Visitas mensuales <strong class="vx-mono">${fmtNum(sim.convTraffic)}</strong></span>
                <input type="range" min="500" max="20000" step="250" value="${sim.convTraffic}" data-range="convTraffic" />
              </label>
              <label class="vx-slider-row">
                <span>Tasa de reserva base <strong class="vx-mono">${sim.convBookingRate.toFixed(1)}%</strong></span>
                <input type="range" min="1.5" max="12" step="0.3" value="${sim.convBookingRate}" data-range="convBookingRate" />
              </label>
              <label class="vx-slider-row">
                <span>Ticket medio online <strong class="vx-mono">${sim.convTicket} €</strong></span>
                <input type="range" min="25" max="400" step="5" value="${sim.convTicket}" data-range="convTicket" />
              </label>
              <div class="vx-action-row">
                <button type="button" class="vx-btn ${sim.convChatbotOn ? "is-primary" : ""}" data-act="toggle-chatbot">
                  ${sim.convChatbotOn ? "Chatbot IA activo (+28%)" : "Activar Chatbot IA"}
                </button>
              </div>
            </div>

            <div class="vx-panel-block">
              <h3 class="vx-block-title">Resultado Proyectado Mensual</h3>
              <div class="vx-funnel-bars">
                <div class="vx-funnel-item">
                  <span>Visitas cualificadas</span>
                  <strong class="vx-mono">${fmtNum(sim.convTraffic)}</strong>
                </div>
                <div class="vx-funnel-item">
                  <span>Interacciones en funnel</span>
                  <strong class="vx-mono">${fmtNum(leads)}</strong>
                </div>
                <div class="vx-funnel-item">
                  <span>Reservas &amp; pagos cerrados</span>
                  <strong class="vx-mono">${fmtNum(bookings)} (${effRate.toFixed(1)}%)</strong>
                </div>
                <div class="vx-funnel-item is-highlight">
                  <span>Facturación automatizada</span>
                  <strong class="vx-mono">${fmtNum(revenue)} € / mes</strong>
                </div>
              </div>
              <p class="vx-note-quote">${sim.convChatReply}</p>
            </div>
          </div>
        `;
      }

      case "studio-fidelizacion": {
        const nfcModes = {
          nfc: {
            title: "Display NFC Local",
            desc: "Al acercar el móvil al mostrador, el cliente abre su pase digital o deja reseña en un solo toque sin descargar apps.",
            lift: "+42% tasa de captura en local",
          },
          email: {
            title: "Email Marketing Automatizado",
            desc: "Secuencias personalizadas tras cada visita con recordatorios inteligentes y ofertas adaptadas al historial.",
            lift: "38% tasa de apertura media",
          },
          feedback: {
            title: "Feedback Privado",
            desc: "Canal directo para resolver incidencias antes de que se vuelvan reseñas negativas y detectar oportunidades de mejora.",
            lift: "4.9 ★ media sostenida",
          },
          membresias: {
            title: "Membresías & Club",
            desc: "Suscripciones recurrentes, ventajas exclusivas y tarjetas digitales con seguimiento de recurrencia.",
            lift: "2.6× frecuencia de retorno",
          },
        };
        const activeMode = nfcModes[sim.fidNfcAction] || nfcModes.nfc;
        const returning = Math.round((sim.fidClients * (28 + sim.fidRepeatBoost)) / 100);

        return `
          <div class="vx-station-head">
            <div class="vx-kicker">03 · Fidelización</div>
            <h2 class="vx-title">Displays NFC Locales, Email Marketing, Feedback Privado &amp; Membresías</h2>
            <p class="vx-lead">Transforma clientes puntuales en comunidad recurrente conectando el espacio físico con automatización inteligente.</p>
          </div>

          <div class="vx-seg-row">
            ${Object.entries(nfcModes)
              .map(
                ([k, v]) => `
              <button type="button" class="vx-seg-btn ${k === sim.fidNfcAction ? "is-active" : ""}" data-act="fid-mode" data-val="${k}">
                ${v.title}
              </button>`,
              )
              .join("")}
          </div>

          <div class="vx-split">
            <div class="vx-panel-block">
              <h3 class="vx-block-title">${activeMode.title}</h3>
              <p class="vx-body">${activeMode.desc}</p>
              <div class="vx-meta-line">Impacto estimado · <strong class="vx-mono">${activeMode.lift}</strong></div>
            </div>
            <div class="vx-panel-block">
              <h3 class="vx-block-title">Proyección de Retención</h3>
              <label class="vx-slider-row">
                <span>Base activa de clientes <strong class="vx-mono">${fmtNum(sim.fidClients)}</strong></span>
                <input type="range" min="100" max="5000" step="50" value="${sim.fidClients}" data-range="fidClients" />
              </label>
              <label class="vx-slider-row">
                <span>Impulso de recurrencia <strong class="vx-mono">+${sim.fidRepeatBoost}%</strong></span>
                <input type="range" min="10" max="60" step="2" value="${sim.fidRepeatBoost}" data-range="fidRepeatBoost" />
              </label>
              <div class="vx-metric-row">
                <div>
                  <span class="vx-metric-label">Clientes recurrentes / trimestre</span>
                  <span class="vx-metric-val vx-mono">${fmtNum(returning)}</span>
                </div>
                <div>
                  <span class="vx-metric-label">Retención proyectada</span>
                  <span class="vx-metric-val vx-mono">${28 + sim.fidRepeatBoost}%</span>
                </div>
              </div>
            </div>
          </div>
        `;
      }

      case "studio-optimizacion": {
        const lcp = sim.optSpeedDone ? "0.78 s" : "2.45 s";
        const inp = sim.optSpeedDone ? "34 ms" : "185 ms";
        const cls = sim.optSpeedDone ? "0.01" : "0.14";
        const savedHrs = sim.optFlowsActive * 4.5 + (sim.optSpeedDone ? 6 : 0);

        return `
          <div class="vx-station-head">
            <div class="vx-kicker">04 · Optimización</div>
            <h2 class="vx-title">Analista Operativo IA, Auditoría de Velocidad, Continuidad &amp; Flujos</h2>
            <p class="vx-lead">Mejora continua de tiempos de carga, resiliencia operativa y automatización de procesos internos supervisados por IA.</p>
          </div>

          <div class="vx-split">
            <div class="vx-panel-block">
              <h3 class="vx-block-title">Auditoría de Velocidad Web</h3>
              <div class="vx-metric-row">
                <div><span class="vx-metric-label">LCP</span><span class="vx-metric-val vx-mono">${lcp}</span></div>
                <div><span class="vx-metric-label">INP</span><span class="vx-metric-val vx-mono">${inp}</span></div>
                <div><span class="vx-metric-label">CLS</span><span class="vx-metric-val vx-mono">${cls}</span></div>
              </div>
              <div class="vx-action-row">
                <button type="button" class="vx-btn is-primary" data-act="toggle-speed-opt">
                  ${sim.optSpeedDone ? "Restaurar estado inicial" : "Ejecutar optimización de velocidad"}
                </button>
              </div>
            </div>

            <div class="vx-panel-block">
              <h3 class="vx-block-title">Analista Operativo IA &amp; Flujos</h3>
              <label class="vx-slider-row">
                <span>Flujos automatizados activos <strong class="vx-mono">${sim.optFlowsActive}</strong></span>
                <input type="range" min="1" max="12" step="1" value="${sim.optFlowsActive}" data-range="optFlowsActive" />
              </label>
              <div class="vx-metric-row">
                <div>
                  <span class="vx-metric-label">Tiempo ahorrado semanal</span>
                  <span class="vx-metric-val vx-mono">${savedHrs.toFixed(1)} h</span>
                </div>
                <div>
                  <span class="vx-metric-label">Continuidad operativa</span>
                  <span class="vx-metric-val vx-mono">99.98%</span>
                </div>
              </div>
            </div>
          </div>
        `;
      }

      case "ai-arquitectura":
      case "ai-entrenamiento":
      case "ai-razonamiento": {
        const throughput = Math.round(180 + (sim.aiParamsB * 0.42) + sim.aiDepth * 28);
        const effLoss = (1.92 - Math.log10(sim.aiParamsB) * 0.42 - sim.aiDepth * 0.04).toFixed(3);
        const domainMap = {
          studio: {
            name: "Conexión con Vaxur Studio",
            desc: "Impulsa chatbots de conversión, análisis operativo automático y generación de flujos web.",
            score: "96.4% precisión operativa",
          },
          innova: {
            name: "Conexión con Vaxur Innova",
            desc: "Acelera demostraciones simbólicas, resolución de ecuaciones diferenciales y simulación física.",
            score: "94.8% pruebas formales",
          },
          numbers: {
            name: "Conexión con Vaxur Numbers",
            desc: "Procesa millones de señales de mercado, probabilidades implícitas y correlaciones de big data.",
            score: "97.2% calibración probabilística",
          },
        };
        const dom = domainMap[sim.aiBenchDomain] || domainMap.innova;

        return `
          <div class="vx-station-head">
            <div class="vx-kicker">Vaxur AI · Núcleo del Modelo</div>
            <h2 class="vx-title">Desarrollo de Inteligencia Artificial de Alta Capacidad</h2>
            <p class="vx-lead">Configura la arquitectura del modelo central de VAXUR HQ y envía un pulso de cómputo al núcleo tensorial de la sala.</p>
          </div>

          <div class="vx-split">
            <div class="vx-panel-block">
              <h3 class="vx-block-title">Parámetros del Núcleo</h3>
              <label class="vx-slider-row">
                <span>Escala de parámetros <strong class="vx-mono">${sim.aiParamsB}B</strong></span>
                <input type="range" min="70" max="1200" step="10" value="${sim.aiParamsB}" data-range="aiParamsB" />
              </label>
              <label class="vx-slider-row">
                <span>Ventana de contexto <strong class="vx-mono">${sim.aiContextK}K tokens</strong></span>
                <input type="range" min="64" max="2048" step="64" value="${sim.aiContextK}" data-range="aiContextK" />
              </label>
              <label class="vx-slider-row">
                <span>Profundidad de razonamiento <strong class="vx-mono">Nivel ${sim.aiDepth}</strong></span>
                <input type="range" min="1" max="8" step="1" value="${sim.aiDepth}" data-range="aiDepth" />
              </label>
              <div class="vx-action-row">
                <button type="button" class="vx-btn is-primary" data-act="ai-pulse">Ejecutar pulso en núcleo 3D</button>
              </div>
            </div>

            <div class="vx-panel-block">
              <h3 class="vx-block-title">Integración con los Pilares</h3>
              <div class="vx-seg-row">
                <button type="button" class="vx-seg-btn ${sim.aiBenchDomain === "studio" ? "is-active" : ""}" data-act="ai-domain" data-val="studio">Studio</button>
                <button type="button" class="vx-seg-btn ${sim.aiBenchDomain === "innova" ? "is-active" : ""}" data-act="ai-domain" data-val="innova">Innova</button>
                <button type="button" class="vx-seg-btn ${sim.aiBenchDomain === "numbers" ? "is-active" : ""}" data-act="ai-domain" data-val="numbers">Numbers</button>
              </div>
              <p class="vx-body"><strong>${dom.name}:</strong> ${dom.desc}</p>
              <div class="vx-metric-row">
                <div><span class="vx-metric-label">Pérdida validación</span><span class="vx-metric-val vx-mono">${effLoss}</span></div>
                <div><span class="vx-metric-label">Rendimiento</span><span class="vx-metric-val vx-mono">${throughput} tok/s</span></div>
              </div>
              <div class="vx-meta-line">Evaluación · <strong class="vx-mono">${dom.score}</strong></div>
            </div>
          </div>
        `;
      }

      case "innova-fisica":
      case "innova-matematicas":
      case "innova-acelerador": {
        // Generate real parametric wave / Lissajous SVG curve
        const isMath = currentStationId === "innova-matematicas";
        let pathD = "";
        if (isMath) {
          for (let i = 0; i <= 180; i++) {
            const t = (i / 180) * Math.PI * 2;
            const x = 160 + Math.sin(sim.mathOrderA * t + sim.physPhase) * 124;
            const y = 78 + Math.sin(sim.mathOrderB * t) * 58;
            pathD += (i === 0 ? "M" : "L") + x.toFixed(1) + "," + y.toFixed(1) + " ";
          }
        } else {
          for (let i = 0; i <= 120; i++) {
            const u = i / 120;
            const x = 12 + u * 296;
            const y =
              78 +
              (Math.sin(u * Math.PI * 2 * sim.physFreqA) +
                Math.sin(u * Math.PI * 2 * sim.physFreqB + sim.physPhase)) *
                26;
            pathD += (i === 0 ? "M" : "L") + x.toFixed(1) + "," + y.toFixed(1) + " ";
          }
        }

        const energyJ = (sim.accelEnergyTev * 0.1602).toFixed(2);
        return `
          <div class="vx-station-head">
            <div class="vx-kicker">Vaxur Innova · Física &amp; Matemáticas IA</div>
            <h2 class="vx-title">Laboratorio de Investigación Científica Asistida por IA</h2>
            <p class="vx-lead">Explora superposición de ondas, curvas armónicas de simetría y el acelerador toroidal de la sala en tiempo real.</p>
          </div>

          <div class="vx-split">
            <div class="vx-panel-block">
              <h3 class="vx-block-title">${isMath ? "Atractor Armónico" : "Interferencia de Campos"}</h3>
              <svg class="vx-viz-svg" viewBox="0 0 320 156" role="img" aria-label="Visualización matemática">
                <line x1="12" y1="78" x2="308" y2="78" stroke="currentColor" stroke-opacity="0.14" stroke-width="1" />
                <line x1="160" y1="12" x2="160" y2="144" stroke="currentColor" stroke-opacity="0.14" stroke-width="1" />
                <path d="${pathD}" fill="none" stroke="#00e599" stroke-width="2.4" stroke-linecap="round" />
              </svg>
              <div class="vx-meta-line">Modelo simbólico verificado por Vaxur AI · Pulsos ejecutados: <strong class="vx-mono">${sim.accelPulses}</strong></div>
            </div>

            <div class="vx-panel-block">
              <h3 class="vx-block-title">Controles Experimentales</h3>
              ${
                isMath
                  ? `
                <label class="vx-slider-row">
                  <span>Armónico X (a) <strong class="vx-mono">${sim.mathOrderA}</strong></span>
                  <input type="range" min="1" max="7" step="1" value="${sim.mathOrderA}" data-range="mathOrderA" />
                </label>
                <label class="vx-slider-row">
                  <span>Armónico Y (b) <strong class="vx-mono">${sim.mathOrderB}</strong></span>
                  <input type="range" min="1" max="8" step="1" value="${sim.mathOrderB}" data-range="mathOrderB" />
                </label>`
                  : `
                <label class="vx-slider-row">
                  <span>Frecuencia A <strong class="vx-mono">${sim.physFreqA.toFixed(1)} Hz</strong></span>
                  <input type="range" min="1" max="8" step="0.5" value="${sim.physFreqA}" data-range="physFreqA" />
                </label>
                <label class="vx-slider-row">
                  <span>Frecuencia B <strong class="vx-mono">${sim.physFreqB.toFixed(1)} Hz</strong></span>
                  <input type="range" min="1" max="8" step="0.5" value="${sim.physFreqB}" data-range="physFreqB" />
                </label>`
              }
              <label class="vx-slider-row">
                <span>Desfase (δ) <strong class="vx-mono">${sim.physPhase.toFixed(2)} rad</strong></span>
                <input type="range" min="0" max="6.28" step="0.1" value="${sim.physPhase}" data-range="physPhase" />
              </label>
              <label class="vx-slider-row">
                <span>Energía toroidal <strong class="vx-mono">${sim.accelEnergyTev.toFixed(1)} TeV (${energyJ} µJ)</strong></span>
                <input type="range" min="4" max="28" step="0.5" value="${sim.accelEnergyTev}" data-range="accelEnergyTev" />
              </label>
              <div class="vx-action-row">
                <button type="button" class="vx-btn is-primary" data-act="innova-pulse">Activar pulso del acelerador 3D</button>
              </div>
            </div>
          </div>
        `;
      }

      case "numbers-bolsa":
      case "numbers-probabilidades":
      case "numbers-bigdata": {
        if (currentStationId === "numbers-probabilidades") {
          const impliedProb = (100 / sim.betOdds);
          const aiP = sim.betAiProb / 100;
          const b = sim.betOdds - 1;
          const evPct = (aiP * sim.betOdds - 1) * 100;
          const rawKelly = Math.max(0, (b * aiP - (1 - aiP)) / b);
          const halfKellyStake = Math.round(sim.betBankroll * rawKelly * 0.5);
          const isPositiveEdge = evPct > 0;

          return `
            <div class="vx-station-head">
              <div class="vx-kicker">Vaxur Numbers · Probabilidades &amp; Apuestas IA</div>
              <h2 class="vx-title">Calculadora de Valor Esperado (EV) y Criterio de Kelly</h2>
              <p class="vx-lead">Compara la probabilidad implícita del mercado frente a la estimación calibrada de Vaxur AI para medir ventaja estadística real.</p>
            </div>

            <div class="vx-split">
              <div class="vx-panel-block">
                <h3 class="vx-block-title">Parámetros del Escenario</h3>
                <label class="vx-slider-row">
                  <span>Cuota decimal del mercado <strong class="vx-mono">${sim.betOdds.toFixed(2)}</strong></span>
                  <input type="range" min="1.2" max="6.0" step="0.05" value="${sim.betOdds}" data-range="betOdds" />
                </label>
                <label class="vx-slider-row">
                  <span>Probabilidad modelo Vaxur AI <strong class="vx-mono">${sim.betAiProb}%</strong></span>
                  <input type="range" min="10" max="85" step="1" value="${sim.betAiProb}" data-range="betAiProb" />
                </label>
                <label class="vx-slider-row">
                  <span>Capital de referencia <strong class="vx-mono">${fmtNum(sim.betBankroll)} €</strong></span>
                  <input type="range" min="200" max="10000" step="100" value="${sim.betBankroll}" data-range="betBankroll" />
                </label>
              </div>

              <div class="vx-panel-block">
                <h3 class="vx-block-title">Lectura Cuantitativa</h3>
                <div class="vx-metric-row">
                  <div>
                    <span class="vx-metric-label">Probabilidad implícita</span>
                    <span class="vx-metric-val vx-mono">${impliedProb.toFixed(1)}%</span>
                  </div>
                  <div>
                    <span class="vx-metric-label">Valor Esperado (EV)</span>
                    <span class="vx-metric-val vx-mono ${isPositiveEdge ? "is-up" : "is-down"}">
                      ${isPositiveEdge ? "Positivo +" : "Negativo "}${evPct.toFixed(2)}%
                    </span>
                  </div>
                </div>
                <div class="vx-metric-row">
                  <div>
                    <span class="vx-metric-label">Fracción Medio-Kelly</span>
                    <span class="vx-metric-val vx-mono">${(rawKelly * 50).toFixed(1)}%</span>
                  </div>
                  <div>
                    <span class="vx-metric-label">Asignación sugerida</span>
                    <span class="vx-metric-val vx-mono">${fmtNum(halfKellyStake)} €</span>
                  </div>
                </div>
                <div class="vx-action-row">
                  <button type="button" class="vx-btn is-primary" data-act="numbers-pulse">Sincronizar matriz 3D</button>
                </div>
              </div>
            </div>
          `;
        }

        // Radar Bursátil IA & Motor Big Data
        const totalW = Math.max(1, sim.bdMacro + sim.bdOrderflow + sim.bdSentiment);
        const wMacro = sim.bdMacro / totalW;
        const wOrder = sim.bdOrderflow / totalW;
        const wSent = sim.bdSentiment / totalW;

        const assets = {
          "VXR-TECH": { label: "Vaxur Tech Index", base: 428.4, drift: 1.8, vol: 1.2 },
          "SPX-500": { label: "S&P 500 Macro", base: 5892.0, drift: 0.9, vol: 0.7 },
          "QUANT-FX": { label: "Quant FX Basket", base: 108.6, drift: -0.4, vol: 0.9 },
        };
        const asset = assets[sim.marketSymbol] || assets["VXR-TECH"];
        const signalDelta = asset.drift * (0.7 + wOrder * 0.9) + (wSent - 0.3) * 1.4 - (wMacro - 0.35) * 0.6;
        const isUp = signalDelta >= 0;

        let lineD = "";
        for (let i = 0; i <= 24; i++) {
          const u = i / 24;
          const x = 14 + u * 292;
          const wave = Math.sin(u * 9.5 + wOrder * 4) * 14 * asset.vol;
          const trend = u * signalDelta * 18;
          const y = Math.max(18, Math.min(138, 86 - trend + wave));
          lineD += (i === 0 ? "M" : "L") + x.toFixed(1) + "," + y.toFixed(1) + " ";
        }

        return `
          <div class="vx-station-head">
            <div class="vx-kicker">Vaxur Numbers · Bolsa &amp; Big Data IA</div>
            <h2 class="vx-title">Analítica Predictiva de Mercados de Ultra Alta Calidad</h2>
            <p class="vx-lead">Ajusta los pesos del modelo Big Data y observa la trayectoria proyectada por Vaxur AI en tiempo real.</p>
          </div>

          <div class="vx-seg-row">
            ${Object.entries(assets)
              .map(
                ([sym, info]) => `
              <button type="button" class="vx-seg-btn ${sym === sim.marketSymbol ? "is-active" : ""}" data-act="market-sym" data-val="${sym}">
                ${info.label}
              </button>`,
              )
              .join("")}
          </div>

          <div class="vx-split">
            <div class="vx-panel-block">
              <h3 class="vx-block-title">${asset.label} · Serie Proyectada</h3>
              <svg class="vx-viz-svg" viewBox="0 0 320 156" role="img" aria-label="Serie predictiva de mercado">
                <line x1="14" y1="86" x2="306" y2="86" stroke="currentColor" stroke-opacity="0.16" stroke-dasharray="4 4" />
                <path d="${lineD}" fill="none" stroke="${isUp ? "#00e599" : "#f43f5e"}" stroke-width="2.6" stroke-linecap="round" />
              </svg>
              <div class="vx-metric-row">
                <div>
                  <span class="vx-metric-label">Nivel actual</span>
                  <span class="vx-metric-val vx-mono">${fmtNum(asset.base, 1)}</span>
                </div>
                <div>
                  <span class="vx-metric-label">Proyección IA</span>
                  <span class="vx-metric-val vx-mono ${isUp ? "is-up" : "is-down"}">
                    ${isUp ? "Alcista +" : "Bajista "}${signalDelta.toFixed(2)}%
                  </span>
                </div>
              </div>
            </div>

            <div class="vx-panel-block">
              <h3 class="vx-block-title">Ponderación Big Data</h3>
              <label class="vx-slider-row">
                <span>Flujo de órdenes <strong class="vx-mono">${Math.round(wOrder * 100)}%</strong></span>
                <input type="range" min="5" max="80" step="5" value="${sim.bdOrderflow}" data-range="bdOrderflow" />
              </label>
              <label class="vx-slider-row">
                <span>Indicadores macro <strong class="vx-mono">${Math.round(wMacro * 100)}%</strong></span>
                <input type="range" min="5" max="80" step="5" value="${sim.bdMacro}" data-range="bdMacro" />
              </label>
              <label class="vx-slider-row">
                <span>Sentimiento &amp; noticias <strong class="vx-mono">${Math.round(wSent * 100)}%</strong></span>
                <input type="range" min="5" max="80" step="5" value="${sim.bdSentiment}" data-range="bdSentiment" />
              </label>
              <div class="vx-action-row">
                <button type="button" class="vx-btn is-primary" data-act="numbers-pulse">Actualizar gráfica 3D</button>
              </div>
            </div>
          </div>
        `;
      }

      default:
        return `<p class="vx-body">Estación interactiva lista.</p>`;
    }
  }

  function renderBackButton() {
    const label = historyStack.length > 0 ? "Atrás" : "Atrás";
    return `<button type="button" class="vx-back-btn" data-act="back" aria-label="Volver atrás">← ${label}</button>`;
  }

  function renderFountainPortal() {
    modalEl.dataset.tone = "light";
    modalEl.style.setProperty("--vx-accent", "#00b377");

    const divisions = [
      {
        num: "01",
        id: "c-vaxur-studio",
        webUrl: "https://vaxur.es/studio",
        title: "VAXUR STUDIO",
        desc: "Arquitectura web, conversión técnica, fidelización NFC y optimización operativa.",
        cta: "Ir a Studio",
      },
      {
        num: "02",
        id: "c-vaxur-ai",
        webUrl: "https://vaxur.es/ai",
        title: "VAXUR AI",
        desc: "Sistemas autónomos, núcleo de razonamiento distribuido y computación cognitiva.",
        cta: "Ir a AI",
      },
      {
        num: "03",
        id: "c-vaxur-innova",
        webUrl: "https://vaxur.es/innova",
        title: "VAXUR INNOVA",
        desc: "Física teórica, modelado matemático avanzado y acelerador de investigación IA.",
        cta: "Ir a Innova",
      },
      {
        num: "04",
        id: "c-vaxur-numbers",
        webUrl: "https://vaxur.es/numbers",
        title: "VAXUR NUMBERS",
        desc: "Inteligencia cuantitativa de mercados, probabilidades y big data predictivo.",
        cta: "Ir a Numbers",
      },
    ];

    modalEl.innerHTML = `
      <div class="vx-station-backdrop" data-act="close"></div>
      <div class="vx-station-card vx-portal-card" role="dialog" aria-modal="true" aria-label="Portal VAXUR">
        <header class="vx-station-topbar">
          <div class="vx-topbar-left">
            ${renderBackButton()}
            <div class="vx-portal-brand">
              <img src="/assets/aistudio/equissinfondo_c2819c8c.png" alt="VAXUR" class="vx-portal-logo" />
              <span>VAXUR · PORTAL OFICIAL</span>
            </div>
          </div>
          <button type="button" class="vx-close-btn" data-act="close" aria-label="Cerrar portal">Cerrar</button>
        </header>
        <div class="vx-station-body">
          <div class="vx-portal-hero">
            <div class="vx-kicker">INNOVACIÓN · DESARROLLO · FUTURO</div>
            <h2 class="vx-portal-headline">Cuatro divisiones. <em>Un solo objetivo.</em></h2>
            <p class="vx-lead">
              Has activado la Gran Fuente Corporativa en el corazón de VAXUR HQ. Accede directamente a <strong>vaxur.es</strong> o entra en cualquiera de los cuatro pilares del campus.
            </p>
            <div class="vx-action-row">
              <a
                href="https://vaxur.es"
                target="_blank"
                rel="noopener noreferrer"
                class="vx-btn is-primary vx-link-btn"
              >
                Visitar vaxur.es ↗
              </a>
              <button type="button" class="vx-btn" data-act="close">Seguir explorando el campus</button>
            </div>
          </div>

          <div class="vx-portal-grid">
            ${divisions
              .map(
                (d) => `
              <div class="vx-portal-div">
                <span class="vx-portal-num vx-mono">${d.num}</span>
                <strong class="vx-portal-div-title">${d.title}</strong>
                <span class="vx-portal-div-desc">${d.desc}</span>
                <div class="vx-portal-div-actions">
                  <button type="button" class="vx-mini-btn" data-act="enter-pillar" data-val="${d.id}">Entrar 3D (E)</button>
                  <button type="button" class="vx-mini-btn" data-act="open-pillar-portal" data-val="${d.id}">Ver sección</button>
                  <a href="${d.webUrl}" target="_blank" rel="noopener noreferrer" class="vx-portal-div-cta">${d.cta} web ↗</a>
                </div>
              </div>`,
              )
              .join("")}
          </div>
        </div>
      </div>
    `;
  }

  function renderPillarPortal() {
    const pillar = PILLAR_META[currentBuildingId];
    if (!pillar) return;
    modalEl.dataset.tone = "light";
    modalEl.style.setProperty("--vx-accent", pillar.accent);

    modalEl.innerHTML = `
      <div class="vx-station-backdrop" data-act="close"></div>
      <div class="vx-station-card vx-portal-card" role="dialog" aria-modal="true" aria-label="${pillar.name}">
        <header class="vx-station-topbar">
          <div class="vx-topbar-left">
            ${renderBackButton()}
            <div class="vx-portal-brand">
              <img src="/assets/aistudio/equissinfondo_c2819c8c.png" alt="VAXUR" class="vx-portal-logo" />
              <span>${pillar.name.toUpperCase()} · PORTAL</span>
            </div>
          </div>
          <button type="button" class="vx-close-btn" data-act="close" aria-label="Cerrar portal">Cerrar</button>
        </header>
        <div class="vx-station-body">
          <div class="vx-portal-hero">
            <div class="vx-kicker">${pillar.kicker}</div>
            <h2 class="vx-portal-headline">${pillar.headline}</h2>
            <p class="vx-lead">${pillar.summary}</p>
            <div class="vx-action-row">
              <a
                href="${pillar.webUrl}"
                target="_blank"
                rel="noopener noreferrer"
                class="vx-btn is-primary vx-link-btn"
              >
                Abrir ${pillar.webLabel} ↗
              </a>
              <button type="button" class="vx-btn" data-act="enter-pillar" data-val="${currentBuildingId}">
                Entrar al edificio 3D (E)
              </button>
            </div>
          </div>

          <div class="vx-panel-block">
            <h3 class="vx-block-title">Sectores interactivos de ${pillar.name}</h3>
            <p class="vx-body">Accede directamente a cualquiera de las consolas interactivas del interior o entra al edificio 3D para recorrer las salas.</p>
            <div class="vx-seg-row">
              ${pillar.stations
                .map(
                  (st) => `
                <button type="button" class="vx-seg-btn" data-act="open-sector" data-val="${st.id}">
                  ${st.shortLabel}
                </button>`,
                )
                .join("")}
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function renderProjectPlot() {
    const plot = currentPlotCreation;
    if (!plot) return;
    modalEl.dataset.tone = "light";
    modalEl.style.setProperty("--vx-accent", "#00b377");

    const title = escapeHtml(plot.name || "Parcela VAXUR");
    const desc = escapeHtml(
      plot.description ||
        "Parcela corporativa reservada en el anillo perimetral de VAXUR HQ para futuras expansiones y proyectos del campus.",
    );
    const status = escapeHtml(plot.behavior?.statusLine || "Parcela reservada · Próxima expansión VAXUR");
    const coordX = Math.round(Number(plot.x) || 0);
    const coordZ = Math.round(Number(plot.z) || 0);

    modalEl.innerHTML = `
      <div class="vx-station-backdrop" data-act="close"></div>
      <div class="vx-station-card vx-plot-card" role="dialog" aria-modal="true" aria-label="${title}">
        <header class="vx-station-topbar">
          <div class="vx-topbar-left">
            ${renderBackButton()}
            <div class="vx-portal-brand">
              <img src="/assets/aistudio/equissinfondo_c2819c8c.png" alt="VAXUR" class="vx-portal-logo" />
              <span>ANILLO DE PARCELAS VAXUR</span>
            </div>
          </div>
          <button type="button" class="vx-close-btn" data-act="close" aria-label="Cerrar parcela">Cerrar</button>
        </header>
        <div class="vx-station-body">
          <div class="vx-station-head">
            <div class="vx-kicker">${status}</div>
            <h2 class="vx-title">${title}</h2>
            <p class="vx-lead">${desc}</p>
          </div>

          <div class="vx-panel-block">
            <div class="vx-metric-row" style="padding-top:0;border-top:none;">
              <div>
                <span class="vx-metric-label">Ubicación en el anillo</span>
                <div class="vx-metric-val vx-mono">X ${coordX} · Z ${coordZ}</div>
              </div>
              <div>
                <span class="vx-metric-label">Estado de la parcela</span>
                <div class="vx-metric-val is-up">Reservada · En obras</div>
              </div>
            </div>
            <p class="vx-body">
              Esta parcela queda reservada en el exterior del campus para futuras edificaciones y proyectos oficiales incorporados manualmente por la administración de VAXUR HQ.
            </p>
            <div class="vx-action-row">
              <button type="button" class="vx-btn is-primary" data-act="back">
                ← Volver al campus
              </button>
              <a
                href="https://vaxur.es"
                target="_blank"
                rel="noopener noreferrer"
                class="vx-btn vx-link-btn"
              >
                Abrir vaxur.es ↗
              </a>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function render() {
    if (currentMode === "fountain") {
      renderFountainPortal();
      return;
    }
    if (currentMode === "pillar_portal") {
      renderPillarPortal();
      return;
    }
    if (currentMode === "plot") {
      renderProjectPlot();
      return;
    }

    const pillar = PILLAR_META[currentBuildingId];
    if (!pillar) return;

    modalEl.dataset.tone = "light";
    modalEl.style.setProperty("--vx-accent", pillar.accent);

    modalEl.innerHTML = `
      <div class="vx-station-backdrop" data-act="close"></div>
      <div class="vx-station-card" role="dialog" aria-modal="true" aria-label="${pillar.name}">
        <header class="vx-station-topbar">
          <div class="vx-topbar-left">
            ${renderBackButton()}
            <div class="vx-station-brand">${pillar.name}</div>
          </div>
          <nav class="vx-station-tabs" aria-label="Sectores de ${pillar.name}">
            ${pillar.stations
              .map(
                (st) => `
              <button
                type="button"
                class="vx-tab-btn ${st.id === currentStationId ? "is-active" : ""}"
                data-act="switch-station"
                data-val="${st.id}"
              >${st.shortLabel}</button>`,
              )
              .join("")}
          </nav>
          <div class="vx-topbar-actions">
            <a
              href="${pillar.webUrl}"
              target="_blank"
              rel="noopener noreferrer"
              class="vx-web-chip"
            >${pillar.webLabel} ↗</a>
            <button type="button" class="vx-close-btn" data-act="close" aria-label="Cerrar panel">Cerrar</button>
          </div>
        </header>
        <div class="vx-station-body">
          ${renderStationBody()}
        </div>
      </div>
    `;
  }

  modalEl.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-act]");
    if (!btn) return;
    const act = btn.dataset.act;
    const val = btn.dataset.val;

    if (act === "back") {
      goBack();
      return;
    }
    if (act === "close") {
      close();
      return;
    }
    if (act === "focus-pillar" && val) {
      close();
      onFocusPillar?.(val);
      return;
    }
    if (act === "enter-pillar" && val) {
      close({ silentRoute: true });
      onEnterBuilding?.(val);
      return;
    }
    if (act === "open-pillar-portal" && val) {
      openPillarPortal(val, { pushHistory: true });
      return;
    }
    if (act === "open-sector" && val && currentBuildingId) {
      open(currentBuildingId, val, { pushHistory: true });
      return;
    }
    if (act === "build-at-plot") {
      const plot = currentPlotCreation;
      close();
      if (plot) {
        onBuildAtSpot?.(plot.x, plot.z, plot);
      }
      return;
    }
    if (act === "switch-station" && val) {
      currentStationId = val;
      onPulseRoom?.(0.8);
      render();
      emitRoute();
      return;
    }
    if (act === "presencia-tab" && val) {
      sim.presenciaTab = val;
      render();
      return;
    }
    if (act === "toggle-chatbot") {
      sim.convChatbotOn = !sim.convChatbotOn;
      sim.convChatReply = sim.convChatbotOn
        ? "Chatbot IA activo: calificación instantánea, agenda automática y enlace de pago directo."
        : "Modo manual: las solicitudes se procesan únicamente mediante formulario estándar.";
      onPulseRoom?.(0.9);
      render();
      return;
    }
    if (act === "fid-mode" && val) {
      sim.fidNfcAction = val;
      onPulseRoom?.(0.7);
      render();
      return;
    }
    if (act === "toggle-speed-opt") {
      sim.optSpeedDone = !sim.optSpeedDone;
      onPulseRoom?.(1.1);
      render();
      return;
    }
    if (act === "ai-domain" && val) {
      sim.aiBenchDomain = val;
      onPulseRoom?.(0.9);
      render();
      return;
    }
    if (act === "ai-pulse") {
      onPulseRoom?.(1.9);
      return;
    }
    if (act === "innova-pulse") {
      sim.accelPulses += 1;
      onPulseRoom?.(2.0);
      render();
      return;
    }
    if (act === "market-sym" && val) {
      sim.marketSymbol = val;
      onPulseRoom?.(0.9);
      render();
      return;
    }
    if (act === "numbers-pulse") {
      onPulseRoom?.(1.6);
    }
  });

  modalEl.addEventListener("input", (e) => {
    const t = e.target;
    if (t.matches("[data-range]")) {
      const key = t.dataset.range;
      sim[key] = Number(t.value);
      render();
    }
  });

  modalEl.addEventListener("change", (e) => {
    const t = e.target;
    if (t.matches("[data-check]")) {
      const key = t.dataset.check;
      sim.presenciaChecks[key] = Boolean(t.checked);
      render();
    }
  });

  return {
    isOpen: () => openState,
    open,
    openPillarPortal,
    openFountainPortal,
    openProjectPlot,
    goBack,
    close,
  };
}
