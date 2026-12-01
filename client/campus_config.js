// VAXUR HQ — Dynamic Campus Section & Work Desk ("Pupitres") Configuration Store.
// Backed by Cloud Firestore (`campusConfig/{officeId}`) with live onSnapshot sync
// and instant localStorage cache fallback so Admin edits immediately update all 3D interiors.

import {
  collection,
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
} from "firebase/firestore";
import { db } from "./firebase_profile.js";

const STORAGE_KEY = "vaxur_hq_campus_config_v1";

export const MAX_DESKS_PER_SECTION = 12;
export const MIN_DESKS_PER_SECTION = 1;

export const CAMPUS_SECTIONS = Object.freeze([
  {
    id: "c-vaxur-studio",
    slug: "studio",
    route: "/studio",
    name: "VAXUR Studio",
    shortName: "Studio",
    accent: "#10b981",
    subtitle: "Diseño, arquitectura web, conversión y optimización",
    defaultDeskCount: 6,
    defaultDesks: [
      { title: "Arquitectura Web", area: "01 Presencia", routePath: "/studio/presencia" },
      { title: "Identidad & Brand", area: "01 Presencia", routePath: "/studio/presencia" },
      { title: "Funnels & Reservas", area: "02 Conversión", routePath: "/studio/conversion" },
      { title: "Chatbots IA", area: "02 Conversión", routePath: "/studio/conversion" },
      { title: "Retención NFC", area: "03 Fidelización", routePath: "/studio/fidelizacion" },
      { title: "", area: "", routePath: "" }, // Example unassigned desk -> En obras
    ],
  },
  {
    id: "c-vaxur-ai",
    slug: "ai",
    route: "/ai",
    name: "VAXUR AI",
    shortName: "AI",
    accent: "#00e599",
    subtitle: "Modelos, agentes autónomos, entrenamiento e inferencia",
    defaultDeskCount: 6,
    defaultDesks: [
      { title: "Arquitectura Neural", area: "Core IA", routePath: "/ai/arquitectura" },
      { title: "Evaluación & Benchmarks", area: "Core IA", routePath: "/ai/arquitectura" },
      { title: "Entrenamiento & Datos", area: "Clúster", routePath: "/ai/entrenamiento" },
      { title: "Agentes MCP", area: "Autonomía", routePath: "/ai/razonamiento" },
      { title: "", area: "", routePath: "" },
      { title: "", area: "", routePath: "" },
    ],
  },
  {
    id: "c-vaxur-innova",
    slug: "innova",
    route: "/innova",
    name: "VAXUR Innova",
    shortName: "Innova",
    accent: "#10b981",
    subtitle: "Física de ondas, matemáticas IA e investigación aplicada",
    defaultDeskCount: 6,
    defaultDesks: [
      { title: "Física de Ondas", area: "Laboratorio", routePath: "/innova/fisica" },
      { title: "Álgebra & Geometría IA", area: "Matemáticas", routePath: "/innova/matematicas" },
      { title: "Simulación RK4", area: "Acelerador", routePath: "/innova/acelerador" },
      { title: "", area: "", routePath: "" },
      { title: "", area: "", routePath: "" },
      { title: "", area: "", routePath: "" },
    ],
  },
  {
    id: "c-vaxur-numbers",
    slug: "numbers",
    route: "/numbers",
    name: "VAXUR Numbers",
    shortName: "Numbers",
    accent: "#00e599",
    subtitle: "Radar bursátil, probabilidades y big data predictivo",
    defaultDeskCount: 6,
    defaultDesks: [
      { title: "Radar Bursátil", area: "Equities", routePath: "/numbers/bolsa" },
      { title: "Series Macro", area: "Equities", routePath: "/numbers/bolsa" },
      { title: "Probabilidades & Kelly", area: "Quant", routePath: "/numbers/probabilidades" },
      { title: "Big Data Predictivo", area: "Pipelines ML", routePath: "/numbers/bigdata" },
      { title: "", area: "", routePath: "" },
      { title: "", area: "", routePath: "" },
    ],
  },
]);

export const CAMPUS_SECTION_BY_ID = Object.freeze(
  Object.fromEntries(CAMPUS_SECTIONS.map((s) => [s.id, s])),
);

export const CAMPUS_SECTION_BY_SLUG = Object.freeze(
  Object.fromEntries(CAMPUS_SECTIONS.map((s) => [s.slug, s])),
);

function clampDeskCount(val, fallback = 6) {
  const n = Math.round(Number(val));
  if (!Number.isFinite(n)) return fallback;
  return Math.max(MIN_DESKS_PER_SECTION, Math.min(MAX_DESKS_PER_SECTION, n));
}

function normalizeDeskEntry(officeId, index, raw = null) {
  const prefix = officeId.replace(/^c-vaxur-/, "");
  const title = typeof raw?.title === "string" ? raw.title.trim().slice(0, 48) : "";
  const area = typeof raw?.area === "string" ? raw.area.trim().slice(0, 48) : "";
  const description = typeof raw?.description === "string" ? raw.description.trim().slice(0, 140) : "";
  const routePath = typeof raw?.routePath === "string" ? raw.routePath.trim().slice(0, 120) : "";
  const isUnderConstruction = title.length === 0;
  return {
    index,
    deskId: `${prefix}-desk-${index + 1}`,
    title,
    area,
    description,
    routePath,
    isUnderConstruction,
  };
}

function buildDefaultSectionConfig(meta) {
  const desks = [];
  for (let i = 0; i < MAX_DESKS_PER_SECTION; i++) {
    desks.push(normalizeDeskEntry(meta.id, i, meta.defaultDesks[i] || null));
  }
  return {
    officeId: meta.id,
    deskCount: clampDeskCount(meta.defaultDeskCount, 6),
    desks,
    updatedAtMs: 0,
  };
}

function normalizeSectionConfig(officeId, raw) {
  const meta = CAMPUS_SECTION_BY_ID[officeId];
  if (!meta) return null;
  const base = buildDefaultSectionConfig(meta);
  if (!raw || typeof raw !== "object") return base;
  const deskCount = clampDeskCount(raw.deskCount, base.deskCount);
  const rawList = Array.isArray(raw.desks) ? raw.desks : [];
  const desks = [];
  for (let i = 0; i < MAX_DESKS_PER_SECTION; i++) {
    const incoming = rawList[i] || null;
    desks.push(normalizeDeskEntry(officeId, i, incoming !== null ? incoming : base.desks[i]));
  }
  return {
    officeId,
    deskCount,
    desks,
    updatedAtMs: Number(raw.updatedAtMs) || 0,
  };
}

// In-memory live store initialized with defaults + localStorage cache
const configMap = new Map();
for (const s of CAMPUS_SECTIONS) {
  configMap.set(s.id, buildDefaultSectionConfig(s));
}

function loadFromLocalStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return;
    for (const s of CAMPUS_SECTIONS) {
      if (parsed[s.id]) {
        configMap.set(s.id, normalizeSectionConfig(s.id, parsed[s.id]));
      }
    }
  } catch {
    // ignore storage errors
  }
}

function persistToLocalStorage() {
  try {
    const obj = {};
    for (const [k, v] of configMap.entries()) {
      obj[k] = v;
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(obj));
  } catch {
    // ignore storage errors
  }
}

loadFromLocalStorage();

const listeners = new Set();

function notifyListeners(changedOfficeId = null) {
  const snap = getAllCampusConfigs();
  for (const fn of listeners) {
    try {
      fn(snap, changedOfficeId);
    } catch {
      // ignore subscriber errors
    }
  }
}

export function getCampusSectionConfig(officeId) {
  const cfg = configMap.get(String(officeId || ""));
  if (!cfg) return null;
  return {
    ...cfg,
    desks: cfg.desks.map((d) => ({ ...d })),
  };
}

export function getAllCampusConfigs() {
  const out = {};
  for (const s of CAMPUS_SECTIONS) {
    out[s.id] = getCampusSectionConfig(s.id);
  }
  return out;
}

let firestoreUnsub = null;

export function startCampusConfigSync() {
  if (firestoreUnsub) return firestoreUnsub;
  try {
    firestoreUnsub = onSnapshot(
      collection(db, "campusConfig"),
      (snap) => {
        let changed = false;
        snap.forEach((docSnap) => {
          const officeId = docSnap.id;
          if (!CAMPUS_SECTION_BY_ID[officeId]) return;
          const normalized = normalizeSectionConfig(officeId, docSnap.data());
          if (normalized) {
            configMap.set(officeId, normalized);
            changed = true;
          }
        });
        if (changed) {
          persistToLocalStorage();
          notifyListeners(null);
        }
      },
      (err) => {
        console.warn("campusConfig snapshot fallback to local cache:", err?.message || err);
      },
    );
  } catch {
    // keep local cache active
  }
  return () => {
    if (firestoreUnsub) {
      firestoreUnsub();
      firestoreUnsub = null;
    }
  };
}

export function subscribeCampusConfig(callback) {
  if (typeof callback !== "function") return () => {};
  listeners.add(callback);
  callback(getAllCampusConfigs(), null);
  return () => {
    listeners.delete(callback);
  };
}

export async function saveCampusSectionConfig(officeId, patch = {}) {
  const meta = CAMPUS_SECTION_BY_ID[officeId];
  if (!meta) return { ok: false, error: "Sección no válida." };

  const current = configMap.get(officeId) || buildDefaultSectionConfig(meta);
  const nextDeskCount = clampDeskCount(patch.deskCount ?? current.deskCount, current.deskCount);
  const rawDesks = Array.isArray(patch.desks) ? patch.desks : current.desks;
  const nextDesks = [];
  for (let i = 0; i < MAX_DESKS_PER_SECTION; i++) {
    nextDesks.push(normalizeDeskEntry(officeId, i, rawDesks[i] || current.desks[i]));
  }

  const nextConfig = {
    officeId,
    deskCount: nextDeskCount,
    desks: nextDesks,
    updatedAtMs: Date.now(),
  };

  configMap.set(officeId, nextConfig);
  persistToLocalStorage();
  notifyListeners(officeId);

  try {
    await setDoc(
      doc(db, "campusConfig", officeId),
      {
        officeId,
        deskCount: nextDeskCount,
        desks: nextDesks.map((d) => ({
          index: d.index,
          deskId: d.deskId,
          title: d.title,
          area: d.area,
          description: d.description,
          routePath: d.routePath,
        })),
        updatedAtMs: nextConfig.updatedAtMs,
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );
    return { ok: true, config: getCampusSectionConfig(officeId), syncedCloud: true };
  } catch (err) {
    console.warn("campusConfig cloud save fallback (saved locally):", err?.message || err);
    return { ok: true, config: getCampusSectionConfig(officeId), syncedCloud: false };
  }
}
