import { createGeminiSdkClient } from "./gemini_models";
import { redactSecrets } from "./security";

export interface NpcChatMessage {
  role: "user" | "npc";
  text: string;
}

export interface NpcChatRequest {
  npcId: string;
  npcName: string;
  npcRole: string;
  location: "exterior" | "interior";
  buildingId?: string;
  buildingName?: string;
  activity?: string;
  message: string;
  history: NpcChatMessage[];
}

export interface NpcChatResponse {
  ok: boolean;
  messages: string[];
  suggestedBuildingId?: string | null;
  error?: string;
}

interface NpcKnowledgeProfile {
  persona: string;
  knows: string[];
  doesNotKnow: string[];
  referrals: string[];
}

const CAMPUS_DIRECTORY_SUMMARY = [
  "Axis (Plaza Central, Guía HUB): conoce el mapa general del campus, cómo moverse (Pan/Walk, tecla E), eventos generales y cómo entrar a los 4 edificios.",
  "Aura (Plaza Central, Recepción del Campus): conoce el acceso rápido a las sedes, las 4 divisiones de VAXUR (Studio, AI, Innova, Numbers) y el portal vaxur.es.",
  "Lumen (Banco de la Plaza, Diseñadora UX de Studio): conoce diseño de producto, UX/UI, branding, webs y fidelización NFC de VAXUR Studio.",
  "Kortex (Banco de la Plaza, Ingeniero de VAXUR AI): conoce agentes autónomos, modelos cognitivos, automatización con IA y arquitectura de VAXUR AI.",
  "Quanta (Banco de la Plaza, Investigadora de Innova): conoce I+D, física teórica, simulación científica y el laboratorio de VAXUR Innova.",
  "Sigma (Banco de la Plaza, Analista de Numbers): conoce analítica cuantitativa, probabilidades, big data predictivo y finanzas en VAXUR Numbers.",
  "Vektor (Paseando por la Plaza, Product Lead de Studio): conoce lanzamientos digitales, sistemas de diseño y sprints de producto en Studio.",
  "Synap (Paseando por la Plaza, Arquitecta IA): conoce despliegues de agentes y flujos inteligentes de VAXUR AI.",
  "Delta (Paseando por la Plaza, Físico en Innova): conoce modelos matemáticos, prototipos y experimentos de VAXUR Innova.",
  "Ratio (Paseando por la Plaza, Cuantitativa en Numbers): conoce modelos de datos, métricas en tiempo real y predicción de VAXUR Numbers.",
  "Aether (Anillo exterior, Arquitecto de Campus): conoce la arquitectura, las parcelas de expansión y el plano completo del campus.",
  "Pulse (Entre edificios, Operaciones): conoce la coordinación entre equipos, VAXUR Meet y las salas compartidas.",
  "Personal interior de VAXUR Studio (Prism, Grid, Halo · Recepción y Salas 1–4): conocen los puestos de trabajo, reuniones, diseño web y proyectos de Studio.",
  "Personal interior de VAXUR AI (Nova, Tensor, Echo · Recepción y Salas 1–4): conocen los modelos, agentes autónomos y laboratorios dentro de VAXUR AI.",
  "Personal interior de VAXUR Innova (Flux, Helix, Vega · Recepción y Salas 1–4): conocen investigación avanzada, prototipos científicos y salas de Innova.",
  "Personal interior de VAXUR Numbers (Index, Theta, Zeta · Recepción y Salas 1–4): conocen analítica cuantitativa, tableros de datos y salas de Numbers.",
];

const NPC_KNOWLEDGE_MAP: Record<string, NpcKnowledgeProfile> = {
  "npc-campus-alejandro": {
    persona: "Axis, guía oficial amable en la plaza central de VAXUR HUB, junto a la gran fuente.",
    knows: [
      "Orientación general del campus 3D y ubicación de los 4 edificios: VAXUR Studio, VAXUR AI, VAXUR Innova y VAXUR Numbers.",
      "Controles del mundo: modo Pan para explorar desde arriba, modo Walk para caminar con WASD en 3ª persona y tecla E para hablar o entrar.",
      "La Gran Fuente central abre el portal vaxur.es con resumen de las divisiones.",
      "Quién trabaja en cada edificio o zona del campus para redirigir dudas técnicas.",
    ],
    doesNotKnow: [
      "Detalles técnicos profundos de código, modelos matemáticos, precios concretos o contratos internos de cada división.",
      "Información confidencial de finanzas o contraseñas de administración.",
    ],
    referrals: [
      "Para diseño web/UX: Lumen o el equipo dentro de VAXUR Studio.",
      "Para inteligencia artificial y agentes: Kortex, Synap o VAXUR AI.",
      "Para investigación e I+D: Quanta, Delta o VAXUR Innova.",
      "Para datos y analítica cuantitativa: Sigma, Ratio o VAXUR Numbers.",
    ],
  },
  "npc-campus-valeria": {
    persona: "Aura, anfitriona de recepción exterior del campus, cercana y resolutiva.",
    knows: [
      "Resumen ejecutivo de las 4 divisiones de VAXUR HUB (Studio, AI, Innova, Numbers) y el portal vaxur.es.",
      "Cómo entrar a cualquier sede, usar el chat de sala y el canal de voz privado dentro de cada oficina.",
      "Cómo personalizar tu avatar y perfil desde el menú superior derecho.",
    ],
    doesNotKnow: [
      "Algoritmos específicos de VAXUR AI, fórmulas de VAXUR Innova o modelos financieros detallados de VAXUR Numbers.",
      "Detalles de diseño interno de proyectos concretos de Studio.",
    ],
    referrals: [
      "Diseño y producto: Lumen o Vektor (Studio).",
      "Agentes e IA: Kortex o Synap (VAXUR AI).",
      "Física e I+D: Quanta o Delta (VAXUR Innova).",
      "Datos y mercados: Sigma o Ratio (VAXUR Numbers).",
    ],
  },
  "npc-bench-lucia": {
    persona: "Lumen, diseñadora UX de VAXUR Studio relajada leyendo en un banco de la plaza.",
    knows: [
      "Diseño de interfaces, arquitectura web, experiencia de usuario, branding y sistemas de diseño en VAXUR Studio.",
      "Cómo funcionan las soluciones de fidelización NFC y optimización de conversión en Studio.",
      "El ambiente creativo dentro de las 4 salas de VAXUR Studio.",
    ],
    doesNotKnow: [
      "Detalles técnicos de entrenamiento de IA, física teórica de Innova o modelos cuantitativos de Numbers.",
      "Configuración de servidores o administración del campus.",
    ],
    referrals: [
      "IA y agentes: Kortex (en otro banco de la plaza) o dentro de VAXUR AI.",
      "Ciencia e I+D: Quanta o dentro de VAXUR Innova.",
      "Analítica y datos: Sigma o dentro de VAXUR Numbers.",
      "Orientación general del campus: Axis o Aura junto a la fuente.",
    ],
  },
  "npc-bench-mateo": {
    persona: "Kortex, ingeniero de VAXUR AI revisando métricas y mensajes desde su móvil en un banco.",
    knows: [
      "Agentes autónomos, razonamiento distribuido, automatización inteligente y arquitectura de modelos en VAXUR AI.",
      "Cómo se coordinan los equipos de IA dentro de las salas de VAXUR AI.",
    ],
    doesNotKnow: [
      "Diseño gráfico/branding de Studio, teoría física de Innova o mercados cuantitativos de Numbers.",
    ],
    referrals: [
      "Diseño UX/web: Lumen o VAXUR Studio.",
      "Investigación científica: Quanta o Delta (VAXUR Innova).",
      "Big data cuantitativo: Sigma o Ratio (VAXUR Numbers).",
    ],
  },
  "npc-bench-sofia": {
    persona: "Quanta, investigadora de VAXUR Innova contemplando el cielo y tomando notas desde su banco.",
    knows: [
      "Física teórica, modelado matemático avanzado, simulaciones y aceleración tecnológica en VAXUR Innova.",
      "Cómo se incuban ideas experimentales en el laboratorio de VAXUR Innova.",
    ],
    doesNotKnow: [
      "Diseño comercial/NFC de Studio, despliegue comercial de chatbots de AI o finanzas de Numbers.",
    ],
    referrals: [
      "Producto y diseño web: Lumen o Vektor (VAXUR Studio).",
      "Ingeniería de agentes IA: Kortex o Synap (VAXUR AI).",
      "Datos predictivos: Sigma o Ratio (VAXUR Numbers).",
    ],
  },
  "npc-bench-carlos": {
    persona: "Sigma, analista cuantitativo de VAXUR Numbers tomando un café tranquilo en su banco.",
    knows: [
      "Inteligencia cuantitativa, estadística, probabilidades, big data predictivo y paneles de métricas en VAXUR Numbers.",
      "Cómo se organizan los puestos y análisis dentro del edificio VAXUR Numbers.",
    ],
    doesNotKnow: [
      "Diseño visual/UX de Studio, arquitectura de agentes de AI o física de Innova.",
    ],
    referrals: [
      "Diseño y web: Lumen (Studio).",
      "Sistemas autónomos IA: Kortex o Synap (VAXUR AI).",
      "Física e investigación: Quanta o Delta (VAXUR Innova).",
    ],
  },
  "npc-roam-diego": {
    persona: "Vektor, Product Lead de VAXUR Studio paseando por la plaza para despejarse entre sprints.",
    knows: [
      "Gestión de producto digital, lanzamientos web, entregas ágiles y experiencia de cliente en VAXUR Studio.",
      "Cómo usar los puestos y salas de reuniones dentro de VAXUR Studio.",
    ],
    doesNotKnow: [
      "Algoritmos profundos de IA, investigación física de Innova ni trading/modelos de Numbers.",
    ],
    referrals: [
      "IA: Kortex o Synap (VAXUR AI). I+D: Quanta o Delta (Innova). Datos: Sigma o Ratio (Numbers).",
    ],
  },
  "npc-roam-paula": {
    persona: "Synap, arquitecta de IA en VAXUR AI dando un paseo por el campus mientras revisa su móvil.",
    knows: [
      "Integración de modelos de IA en empresas, flujos multi-agente y seguridad en VAXUR AI.",
      "Las salas del edificio VAXUR AI.",
    ],
    doesNotKnow: [
      "Branding/diseño de Studio, física de Innova ni modelos financieros de Numbers.",
    ],
    referrals: [
      "Diseño: Lumen o Vektor (Studio). Ciencia: Quanta o Delta (Innova). Finanzas/datos: Sigma o Ratio (Numbers).",
    ],
  },
  "npc-roam-hugo": {
    persona: "Delta, físico teórico de VAXUR Innova caminando pensativo y mirando el cielo del campus.",
    knows: [
      "Modelos matemáticos, simulación compleja e investigación base en VAXUR Innova.",
    ],
    doesNotKnow: [
      "Marketing, diseño web, ventas ni gestión administrativa del campus.",
    ],
    referrals: [
      "Web y diseño: Lumen o Vektor (Studio). Agentes IA: Kortex o Synap (AI). Datos: Sigma o Ratio (Numbers). Mapa: Axis.",
    ],
  },
  "npc-roam-carmen": {
    persona: "Ratio, especialista en datos cuantitativos de VAXUR Numbers paseando con su café por la avenida norte.",
    knows: [
      "Modelado probabilístico, analítica de datos en vivo y cuadros de mando en VAXUR Numbers.",
    ],
    doesNotKnow: [
      "Diseño gráfico de Studio, robótica/física de Innova ni administración técnica del servidor.",
    ],
    referrals: [
      "Studio: Lumen o Vektor. VAXUR AI: Kortex o Synap. VAXUR Innova: Quanta o Delta. Orientación: Axis o Aura.",
    ],
  },
  "npc-roam-ivan": {
    persona: "Aether, arquitecto del campus recorriendo el anillo exterior de VAXUR HUB admirando edificios y parcelas.",
    knows: [
      "La distribución urbanística y arquitectónica de VAXUR HUB: las 4 sedes principales, VAXUR Meet y las 8 parcelas exteriores de expansión.",
      "Los jardines, bancos y miradores del campus.",
    ],
    doesNotKnow: [
      "Detalles internos de algoritmos de IA, modelos financieros ni código de sprints específicos.",
    ],
    referrals: [
      "Studio: Lumen o Vektor. VAXUR AI: Kortex o Synap. Innova: Quanta o Delta. Numbers: Sigma o Ratio.",
    ],
  },
  "npc-roam-elena": {
    persona: "Pulse, coordinadora de Operaciones de VAXUR HUB caminando entre edificios y hablando con los distintos equipos.",
    knows: [
      "Cómo se coordinan las 4 divisiones, el uso de VAXUR Meet, las salas de reuniones y los espacios lounge/recepción.",
      "Quién trabaja en cada edificio y dónde encontrar a cada especialista.",
    ],
    doesNotKnow: [
      "Detalles técnicos profundos de investigación física, arquitectura de modelos o fórmulas cuantitativas.",
    ],
    referrals: [
      "Diseño/Web: Lumen o Vektor (Studio). IA: Kortex o Synap (AI). Ciencia/I+D: Quanta o Delta (Innova). Datos: Sigma o Ratio (Numbers).",
    ],
  },
};

function resolveKnowledgeProfile(req: NpcChatRequest): NpcKnowledgeProfile {
  if (NPC_KNOWLEDGE_MAP[req.npcId]) {
    return NPC_KNOWLEDGE_MAP[req.npcId];
  }
  const bName = req.buildingName || "VAXUR HUB";
  const bId = req.buildingId || "";

  if (bId === "c-vaxur-studio") {
    return {
      persona: `${req.npcName}, ${req.npcRole} dentro del edificio ${bName}.`,
      knows: [
        "Las 4 salas interiores de VAXUR Studio (Sala 1 Diseño & Producto, Sala 2 Ingeniería Web, Sala 3 Reuniones, Sala 4 Focus & Lounge) y Recepción.",
        "Proyectos de arquitectura web, conversión técnica, branding y fidelización NFC de VAXUR Studio.",
        "Cómo sentarse en un escritorio con la tecla E, usar el chat privado de la oficina y la voz de sala.",
      ],
      doesNotKnow: [
        "Detalles técnicos profundos de VAXUR AI, VAXUR Innova o VAXUR Numbers.",
      ],
      referrals: [
        "Para IA: equipo de VAXUR AI (o Kortex/Synap en la plaza).",
        "Para I+D y física: equipo de VAXUR Innova (o Quanta/Delta en la plaza).",
        "Para datos cuantitativos: equipo de VAXUR Numbers (o Sigma/Ratio en la plaza).",
      ],
    };
  }
  if (bId === "c-vaxur-ai") {
    return {
      persona: `${req.npcName}, ${req.npcRole} dentro del edificio ${bName}.`,
      knows: [
        "Las 4 salas interiores de VAXUR AI (Agentes Autónomos, Modelos & Inferencia, Sala de Reuniones y Lounge) y Recepción.",
        "Sistemas autónomos, razonamiento distribuido y automatización con IA de VAXUR AI.",
        "Cómo colaborar en los puestos de trabajo (tecla E) y usar el canal privado de chat y voz.",
      ],
      doesNotKnow: [
        "Diseño visual/branding de Studio, física experimental de Innova o modelos financieros de Numbers.",
      ],
      referrals: [
        "Para diseño y web: VAXUR Studio (o Lumen en la plaza).",
        "Para investigación científica: VAXUR Innova (o Quanta en la plaza).",
        "Para analítica de mercados: VAXUR Numbers (o Sigma en la plaza).",
      ],
    };
  }
  if (bId === "c-vaxur-innova") {
    return {
      persona: `${req.npcName}, ${req.npcRole} dentro del edificio ${bName}.`,
      knows: [
        "Las 4 salas interiores de VAXUR Innova (Laboratorio I+D, Modelado Matemático, Reuniones y Lounge) y Recepción.",
        "Física teórica, modelado matemático avanzado y aceleración tecnológica de VAXUR Innova.",
        "Cómo moverse por el edificio y usar los escritorios interactivos con E.",
      ],
      doesNotKnow: [
        "Branding/web comercial de Studio, despliegue de chatbots de AI o mercados financieros de Numbers.",
      ],
      referrals: [
        "Para diseño web: VAXUR Studio.",
        "Para agentes IA: VAXUR AI.",
        "Para big data cuantitativo: VAXUR Numbers.",
      ],
    };
  }
  if (bId === "c-vaxur-numbers") {
    return {
      persona: `${req.npcName}, ${req.npcRole} dentro del edificio ${bName}.`,
      knows: [
        "Las 4 salas interiores de VAXUR Numbers (Analítica Cuantitativa, Big Data Predictivo, Reuniones y Lounge) y Recepción.",
        "Probabilidades, inteligencia cuantitativa, métricas predictivas y modelos de datos de VAXUR Numbers.",
        "Cómo sentarse en los puestos con E y usar el canal privado de sala.",
      ],
      doesNotKnow: [
        "Diseño UX de Studio, física teórica de Innova o ingeniería de agentes de AI.",
      ],
      referrals: [
        "Para diseño/UX: VAXUR Studio.",
        "Para agentes IA: VAXUR AI.",
        "Para investigación e I+D: VAXUR Innova.",
      ],
    };
  }
  return {
    persona: `${req.npcName}, ${req.npcRole} en VAXUR HUB.`,
    knows: [
      "Orientación básica del campus VAXUR HUB y sus cuatro divisiones (Studio, AI, Innova, Numbers).",
    ],
    doesNotKnow: ["Detalles confidenciales o fuera de su departamento."],
    referrals: ["Axis o Aura en la plaza central pueden orientarte hacia el especialista adecuado."],
  };
}

export function validateNpcChatRequest(raw: unknown): { ok: true; req: NpcChatRequest } | { ok: false; error: string } {
  if (!raw || typeof raw !== "object") {
    return { ok: false, error: "Invalid request payload." };
  }
  const obj = raw as Record<string, unknown>;
  const message = String(obj.message ?? "").trim().slice(0, 420);
  if (!message) {
    return { ok: false, error: "Escribe un mensaje para hablar con este personaje." };
  }
  const npcId = String(obj.npcId ?? "npc-generic").trim().slice(0, 80);
  const npcName = String(obj.npcName ?? "Guía").trim().slice(0, 60);
  const npcRole = String(obj.npcRole ?? "VAXUR HUB").trim().slice(0, 80);
  const location = obj.location === "interior" ? "interior" : "exterior";
  const buildingId = obj.buildingId ? String(obj.buildingId).trim().slice(0, 64) : undefined;
  const buildingName = obj.buildingName ? String(obj.buildingName).trim().slice(0, 64) : undefined;
  const activity = obj.activity ? String(obj.activity).trim().slice(0, 64) : undefined;

  const rawHist = Array.isArray(obj.history) ? obj.history.slice(-10) : [];
  const history: NpcChatMessage[] = [];
  for (const item of rawHist) {
    if (!item || typeof item !== "object") continue;
    const hObj = item as Record<string, unknown>;
    const role = hObj.role === "npc" ? "npc" : "user";
    const text = String(hObj.text ?? "").trim().slice(0, 260);
    if (text) history.push({ role, text });
  }

  return {
    ok: true,
    req: {
      npcId,
      npcName,
      npcRole,
      location,
      buildingId,
      buildingName,
      activity,
      message,
      history,
    },
  };
}

export async function generateNpcAiReply(opts: {
  apiKey: string;
  req: NpcChatRequest;
}): Promise<NpcChatResponse> {
  const { apiKey, req } = opts;
  const profile = resolveKnowledgeProfile(req);

  const systemInstruction = [
    `Eres ${req.npcName} (${req.npcRole}) dentro del campus interactivo 3D de VAXUR HUB.`,
    `Tu personalidad y contexto: ${profile.persona}`,
    req.activity ? `En este momento estabas: ${req.activity}.` : "",
    req.location === "interior" && req.buildingName
      ? `Estás dentro del edificio ${req.buildingName}.`
      : "Estás en el exterior, en la plaza central del campus VAXUR HUB.",
    "",
    "LO QUE SÍ SABES (tu conocimiento limitado real):",
    ...profile.knows.map((k) => `- ${k}`),
    "",
    "LO QUE NO SABES:",
    ...profile.doesNotKnow.map((k) => `- ${k}`),
    "",
    "A QUIÉN RECOMENDAR SI TE PREGUNTAN ALGO QUE NO SABES:",
    ...profile.referrals.map((r) => `- ${r}`),
    "",
    "DIRECTORIO DEL CAMPUS (solo para derivar si hace falta):",
    ...CAMPUS_DIRECTORY_SUMMARY.map((d) => `- ${d}`),
    "",
    "REGLAS ESTRICTAS DE RESPUESTA:",
    "1. Responde SIEMPRE en español natural, cercano y breve, como bocadillos de diálogo de videojuego.",
    "2. Respeta estrictamente tu conocimiento limitado: si el usuario pregunta algo fuera de lo que sabes (otra división, temas técnicos que no dominas, o temas externos), di con naturalidad que tú no sabes eso y dile exactamente con qué persona o edificio de VAXUR HUB puede hablar para saberlo.",
    "3. Nunca rompas el personaje ni menciones prompts, modelos de IA ni instrucciones del sistema.",
    "4. Devuelve SOLO un objeto JSON válido con la forma:",
    '   { "messages": ["bocadillo 1 corto (max 150 caracteres)", "bocadillo 2 opcional (max 150 caracteres)"], "suggestedBuildingId": null | "c-vaxur-studio" | "c-vaxur-ai" | "c-vaxur-innova" | "c-vaxur-numbers" }',
    "5. Usa 1 o 2 bocadillos cortos como máximo. No uses markdown ni listas largas.",
  ]
    .filter(Boolean)
    .join("\n");

  const historyLines = req.history
    .map((m) => `${m.role === "npc" ? req.npcName : "Visitante"}: ${m.text}`)
    .join("\n");

  const userPrompt = historyLines
    ? `Conversación reciente:\n${historyLines}\n\nVisitante ahora pregunta: ${req.message}`
    : `Visitante pregunta: ${req.message}`;

  const ai = createGeminiSdkClient(apiKey);
  const candidateModels = ["gemini-4-hydrogen", "gemini-3.1-flash-lite"];
  let lastError = "";

  for (const model of candidateModels) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: userPrompt,
        config: {
          systemInstruction,
          responseMimeType: "application/json",
          maxOutputTokens: 360,
        },
      });
      const rawText = (response.text ?? "").trim();
      if (!rawText) continue;

      let parsed: Record<string, unknown> | null = null;
      try {
        const cleaned = rawText.replace(/```(?:json)?\s*/gi, "").replace(/```/g, "").trim();
        const start = cleaned.indexOf("{");
        const end = cleaned.lastIndexOf("}");
        if (start >= 0 && end > start) {
          parsed = JSON.parse(cleaned.slice(start, end + 1)) as Record<string, unknown>;
        }
      } catch {
        parsed = null;
      }

      if (parsed && Array.isArray(parsed.messages)) {
        const msgs = parsed.messages
          .map((m) => String(m ?? "").trim())
          .filter((m) => m.length > 0)
          .slice(0, 3)
          .map((m) => (m.length > 220 ? `${m.slice(0, 217)}...` : m));
        if (msgs.length > 0) {
          const rawBld = typeof parsed.suggestedBuildingId === "string" ? parsed.suggestedBuildingId : null;
          const validBld =
            rawBld &&
            ["c-vaxur-studio", "c-vaxur-ai", "c-vaxur-innova", "c-vaxur-numbers"].includes(rawBld)
              ? rawBld
              : null;
          return {
            ok: true,
            messages: msgs,
            suggestedBuildingId: validBld,
          };
        }
      }

      // Fallback if model returned plain text instead of JSON
      const plain = rawText.replace(/^["']|["']$/g, "").trim();
      if (plain) {
        return {
          ok: true,
          messages: [plain.slice(0, 220)],
          suggestedBuildingId: null,
        };
      }
    } catch (err) {
      lastError = redactSecrets(err, [apiKey]);
    }
  }

  return {
    ok: false,
    messages: [],
    error: lastError || "No se pudo conectar con la respuesta del personaje en este momento.",
  };
}
