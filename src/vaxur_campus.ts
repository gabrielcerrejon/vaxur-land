import fs from "node:fs";
import path from "node:path";
import url from "node:url";
import type {
  RouteStop,
  VoxelBlueprint,
  WorldCreation,
  WorldPath,
  WorldProp,
  WorldTerrainZone,
  WorldVillager,
} from "./types";
import { getIslandInlandMargin } from "./town_planner";
import { getCreationFootprintRadius, normalizeAndGroundBlueprint } from "./voxel_dsl";

let cachedOrbitalSeedCreations: WorldCreation[] | null = null;
function loadBundledOrbitalCreations(): WorldCreation[] {
  if (cachedOrbitalSeedCreations) return cachedOrbitalSeedCreations;
  const currentDir = path.dirname(url.fileURLToPath(import.meta.url));
  const candidates = [
    path.join(currentDir, "vaxur_orbital_creations.json"),
    path.resolve(process.cwd(), "src", "vaxur_orbital_creations.json"),
  ];
  for (const p of candidates) {
    try {
      if (fs.existsSync(p)) {
        const parsed = JSON.parse(fs.readFileSync(p, "utf8"));
        if (Array.isArray(parsed)) {
          cachedOrbitalSeedCreations = parsed as WorldCreation[];
          return cachedOrbitalSeedCreations;
        }
      }
    } catch {
      // ignore and fall through
    }
  }
  cachedOrbitalSeedCreations = [];
  return cachedOrbitalSeedCreations;
}

export const VAXUR_FOUNTAIN_ID = "c-vaxur-central-fountain";
export const VAXUR_STUDIO_ID = "c-vaxur-studio";
export const VAXUR_AI_ID = "c-vaxur-ai";
export const VAXUR_INNOVA_ID = "c-vaxur-innova";
export const VAXUR_NUMBERS_ID = "c-vaxur-numbers";
export const VAXUR_MEETING_HALL_ID = "c-vaxur-meeting-hall";

export const VAXUR_CORE_IDS = new Set([
  VAXUR_FOUNTAIN_ID,
  VAXUR_STUDIO_ID,
  VAXUR_AI_ID,
  VAXUR_INNOVA_ID,
  VAXUR_NUMBERS_ID,
  VAXUR_MEETING_HALL_ID,
]);

export interface VaxurProjectPlotSpec {
  id: string;
  slot: string;
  name: string;
  division: string;
  angleDeg: number;
  x: number;
  z: number;
  yaw: number;
}

const PROJECT_PLOT_RADIUS = 74;

const RAW_PROJECT_SLOTS: { slot: string; division: string; angleDeg: number }[] = [
  { slot: "01", division: "Studio · Presencia", angleDeg: 22.5 },
  { slot: "02", division: "AI · Agentes", angleDeg: 67.5 },
  { slot: "03", division: "Innova · Física", angleDeg: 112.5 },
  { slot: "04", division: "Innova · Matemáticas", angleDeg: 157.5 },
  { slot: "05", division: "Numbers · Mercados", angleDeg: 202.5 },
  { slot: "06", division: "Numbers · Big Data", angleDeg: 247.5 },
  { slot: "07", division: "Studio · Conversión", angleDeg: 292.5 },
  { slot: "08", division: "Ecosistema VAXUR", angleDeg: 337.5 },
];

export const VAXUR_PROJECT_PLOTS: VaxurProjectPlotSpec[] = RAW_PROJECT_SLOTS.map((s) => {
  const rad = (s.angleDeg * Math.PI) / 180;
  const x = Number((Math.cos(rad) * PROJECT_PLOT_RADIUS).toFixed(1));
  const z = Number((Math.sin(rad) * PROJECT_PLOT_RADIUS).toFixed(1));
  const yaw = Number(Math.atan2(-x, -z).toFixed(3));
  return {
    id: `c-vaxur-project-plot-${s.slot}`,
    slot: s.slot,
    name: `Parcela VAXUR ${s.slot}`,
    division: s.division,
    angleDeg: s.angleDeg,
    x,
    z,
    yaw,
  };
});

export const VAXUR_PROJECT_PLOT_IDS = new Set(VAXUR_PROJECT_PLOTS.map((p) => p.id));

/**
 * Curated whitelist of prestigious technology, aerospace, science, architecture & culture landmarks
 * kept in the outer horizon ring. All cats, unicorns, Bigfoot, fast-food chains, and off-brand clutter
 * are removed from VAXUR LAND.
 */
export const VAXUR_CURATED_OUTER_IDS = new Set([
  // Technology, Cloud, AI & Aerospace
  "c-mvoo26uh-4e0810", // Las Vegas Emoji Sphere
  "c-mvm7qli8-4h2k",   // Hyperion Cloud Datacentre
  "c-mvnepky4-e46ba2", // Hyperscale Cloud Datacentre
  "c-mvsrthgc-5fc49b", // Orbital Cloud Datacentre
  "c-mw9u8enp-6e32e7", // Orbital Space Elevator
  "c-mvoi4jxh-b16cfb", // Interstellar Rocket Launchpad
  "c-mwa46tik-ffc3ec", // Ten-Second Rocket Factory
  "c-mwaj3ycb-8a89a4", // Health AI Evals Centre
  "c-mvpu64ee-2e484d", // Wardenclyffe Tesla Coil Tower
  "c-mvu6oa57-a2103d", // Artisanal Byte Foundry
  "c-mvpuc4zc-12a084", // 1984 Retro Desktop PC
  "c-mwa0jhmh-e8e264", // Neon Drone Circuit
  "c-mvnf2juk-326f62", // Modernist Glass Tower
  "c-mvr556jp-b0d5fb", // Hydro-Purification Plant
  "comp-3227ab04",     // Orbital & Cloud Campus Shuttle

  // Science, Architecture & Iconic Culture
  "c-safe-bld-02",     // Starlight Planetarium & Observatory
  "c-mvpw524z-31f571", // Celestial Astrolabe Spire
  "c-mvpv9mx2-537e85", // Clockwork Orrery Pavilion
  "c-mvpsdhgj-d5f815", // Escher Aqueduct Monument
  "c-mvpy86fh-11d600", // The Eiffel Tower
  "c-mwaj8iu7-423091", // Great Sphinx Monument
  "c-mvoiz95f-8d5336", // Wikipedia Print Archive
  "c-safe-bld-05",     // Meadowbrook Central Library
  "c-safe-bld-07",     // Whispering Pines Symphony Hall
  "c-safe-bld-16",     // Meadowland Natural History Museum
  "c-safe-bld-20",     // Starfall Weather & Aviation Hall
  "c-safe-bld-26",     // Quarryside Gem & Mineral Gallery
  "c-safe-bld-06",     // Quarryview Safety & Geology Academy
]);

/**
 * Timestamp boundary separating legacy bundled seed builds (<= 2026-11-28)
 * from any fresh real-user creations built inside VAXUR LAND going forward.
 */
const VAXUR_USER_CREATION_EPOCH_MS = 1795800000000;

/**
 * Radius up to the Las Vegas Emoji Sphere (`(72.9, -71.3)`, r ≈ 101.97m).
 */
export const VAXUR_CENTRAL_CLEAR_RADIUS = 101.0;

export const VAXUR_OUTER_RING_ROAD_POINTS: [number, number][] = Array.from({ length: 24 }, (_, i) => {
  const a = (i / 24) * Math.PI * 2;
  return [Number((Math.cos(a) * 110).toFixed(1)), Number((Math.sin(a) * 110).toFixed(1))] as [number, number];
});

/**
 * Structured radial placement tables for ALL curated outer landmarks so nothing floats loosely:
 * - Inner Ring (r = 128m): 12 iconic Technology, Cloud, AI & Aerospace landmarks spaced every 30°
 *   offset by 15° so the 4 cardinal avenues (0°, 90°, 180°, 270°) stay completely unobstructed.
 * - Outer Ring (r = 166m): 15 iconic Science, Architecture & Culture landmarks spaced symmetrically
 *   every 22.5° offset by 11.25° (never blocking the 4 cardinal radial spokes).
 */
const RADIAL_INNER_TECH_RING: readonly { id: string; angleDeg: number }[] = [
  { id: "c-mvm7qli8-4h2k", angleDeg: 15 },    // Hyperion Cloud Datacentre
  { id: "c-mw9u8enp-6e32e7", angleDeg: 45 },  // Orbital Space Elevator
  { id: "c-mvnepky4-e46ba2", angleDeg: 75 },  // Hyperscale Cloud Datacentre
  { id: "c-mvoi4jxh-b16cfb", angleDeg: 105 }, // Interstellar Rocket Launchpad
  { id: "c-mwa46tik-ffc3ec", angleDeg: 135 }, // Ten-Second Rocket Factory
  { id: "c-mwaj3ycb-8a89a4", angleDeg: 165 }, // Health AI Evals Centre
  { id: "c-mvpu64ee-2e484d", angleDeg: 195 }, // Wardenclyffe Tesla Coil Tower
  { id: "c-mvu6oa57-a2103d", angleDeg: 225 }, // Artisanal Byte Foundry
  { id: "c-mvpuc4zc-12a084", angleDeg: 255 }, // 1984 Retro Desktop PC
  { id: "c-mwa0jhmh-e8e264", angleDeg: 285 }, // Neon Drone Circuit
  { id: "c-mvoo26uh-4e0810", angleDeg: 315 }, // Las Vegas Emoji Sphere (NE signature quadrant)
  { id: "c-mvsrthgc-5fc49b", angleDeg: 345 }, // Orbital Cloud Datacentre
];

const RADIAL_OUTER_CULTURE_RING: readonly { id: string; angleDeg: number }[] = [
  { id: "c-mvnf2juk-326f62", angleDeg: 11.25 },  // Modernist Glass Tower
  { id: "c-mvr556jp-b0d5fb", angleDeg: 33.75 },  // Hydro-Purification Plant
  { id: "c-safe-bld-02", angleDeg: 56.25 },      // Starlight Planetarium & Observatory
  { id: "c-mvpw524z-31f571", angleDeg: 78.75 },  // Celestial Astrolabe Spire
  { id: "c-mvpv9mx2-537e85", angleDeg: 101.25 }, // Clockwork Orrery Pavilion
  { id: "c-mvpsdhgj-d5f815", angleDeg: 123.75 }, // Escher Aqueduct Monument
  { id: "c-mvpy86fh-11d600", angleDeg: 146.25 }, // The Eiffel Tower
  { id: "c-mwaj8iu7-423091", angleDeg: 168.75 }, // Great Sphinx Monument
  { id: "c-mvoiz95f-8d5336", angleDeg: 191.25 }, // Wikipedia Print Archive
  { id: "c-safe-bld-05", angleDeg: 213.75 },     // Meadowbrook Central Library
  { id: "c-safe-bld-07", angleDeg: 236.25 },     // Whispering Pines Symphony Hall
  { id: "c-safe-bld-16", angleDeg: 258.75 },     // Meadowland Natural History Museum
  { id: "c-safe-bld-20", angleDeg: 281.25 },     // Starfall Weather & Aviation Hall
  { id: "c-safe-bld-26", angleDeg: 303.75 },     // Quarryside Gem & Mineral Gallery
  { id: "c-safe-bld-06", angleDeg: 326.25 },     // Quarryview Safety & Geology Academy
];

// ============================================================================
// 1. CENTRAL MONUMENT: GRAN FUENTE ESMERALDA VAXUR (0, 0) -> PORTAL vaxur.es
// ============================================================================
export function buildVaxurCentralFountainBlueprint(): VoxelBlueprint {
  return normalizeAndGroundBlueprint(
    {
      name: "Gran Fuente Esmeralda VAXUR",
      description:
        "Fuente monumental de obsidiana con líquido esmeralda luminoso en el corazón de VAXUR LAND. Pulsa E o haz clic para abrir vaxur.es.",
      category: "prop",
      scaleClass: "colossal",
      palette: {
        obsidian: "#16201c",
        basalt: "#21302a",
        graphite: "#2f423a",
        titanium: "#94b0a4",
        silver: "#e1f2eb",
        emeraldDeep: "#066646",
        emeraldPool: "#09a670",
        emeraldLiquid: "#00e599",
        emeraldBright: "#42f8b8",
        emeraldCore: "#b2ffe4",
        magentaSpark: "#ec4899",
      },
      ops: [
        // Wide dark obsidian stepped terrace & brushed titanium rim (Y = 0..4)
        { op: "cylinder", axis: "y", cx: 0, y0: 0, y1: 1, cz: 0, radius: 22.5, color: "obsidian" },
        { op: "ring", axis: "y", cx: 0, y0: 1, y1: 3, cz: 0, outerR: 21.8, innerR: 18.6, color: "basalt" },
        { op: "ring", axis: "y", cx: 0, y0: 3, y1: 4, cz: 0, outerR: 21.2, innerR: 19.3, color: "graphite" },
        // Crisp luminous emerald hairline ring tracing the outer rim
        { op: "ring", axis: "y", cx: 0, y0: 3, y1: 4, cz: 0, outerR: 19.3, innerR: 18.7, color: "emeraldLiquid", emit: 1.05 },

        // Glowing luminous emerald liquid reflecting pool (Y = 1..3)
        { op: "cylinder", axis: "y", cx: 0, y0: 1, y1: 2, cz: 0, radius: 18.7, color: "emeraldDeep" },
        { op: "cylinder", axis: "y", cx: 0, y0: 2, y1: 3, cz: 0, radius: 18.4, color: "emeraldPool", emit: 0.72 },
        { op: "ring", axis: "y", cx: 0, y0: 2, y1: 3, cz: 0, outerR: 15.2, innerR: 12.6, color: "emeraldLiquid", emit: 1.05 },
        { op: "ring", axis: "y", cx: 0, y0: 2, y1: 3, cz: 0, outerR: 9.2, innerR: 6.8, color: "emeraldBright", emit: 1.2 },

        // 4 cardinal obsidian viewing bridges jutting toward Studio (N), AI (E), Innova (S), Numbers (W)
        { op: "roundedBox", x0: -4, y0: 0, z0: 18, x1: 4, y1: 3, z1: 23, radius: 1.0, color: "basalt" },
        { op: "box", x0: -2, y0: 3, z0: 19, x1: 2, y1: 4, z1: 22, color: "emeraldLiquid", emit: 0.9 },
        { op: "roundedBox", x0: -4, y0: 0, z0: -23, x1: 4, y1: 3, z1: -18, radius: 1.0, color: "basalt" },
        { op: "box", x0: -2, y0: 3, z0: -22, x1: 2, y1: 4, z1: -19, color: "emeraldLiquid", emit: 0.9 },
        { op: "roundedBox", x0: 18, y0: 0, z0: -4, x1: 23, y1: 3, z1: 4, radius: 1.0, color: "basalt" },
        { op: "box", x0: 19, y0: 3, z0: -2, x1: 22, y1: 4, z1: 2, color: "emeraldLiquid", emit: 0.9 },
        { op: "roundedBox", x0: -23, y0: 0, z0: -4, x1: -18, y1: 3, z1: 4, radius: 1.0, color: "basalt" },
        { op: "box", x0: -22, y0: 3, z0: -2, x1: -19, y1: 4, z1: 2, color: "emeraldLiquid", emit: 0.9 },

        // 4 diagonal obsidian & emerald beacon pylons
        { op: "cylinder", axis: "y", cx: 14.2, y0: 1, y1: 7, cz: 14.2, radius: 1.5, color: "obsidian", mirrorX: true },
        { op: "cylinder", axis: "y", cx: 14.2, y0: 7, y1: 9, cz: 14.2, radius: 1.1, color: "titanium", mirrorX: true },
        { op: "sphere", cx: 14.2, cy: 10.4, cz: 14.2, rx: 1.35, ry: 1.35, rz: 1.35, color: "emeraldBright", emit: 1.35, mirrorX: true },

        { op: "cylinder", axis: "y", cx: 14.2, y0: 1, y1: 7, cz: -14.2, radius: 1.5, color: "obsidian", mirrorX: true },
        { op: "cylinder", axis: "y", cx: 14.2, y0: 7, y1: 9, cz: -14.2, radius: 1.1, color: "titanium", mirrorX: true },
        { op: "sphere", cx: 14.2, cy: 10.4, cz: -14.2, rx: 1.35, ry: 1.35, rz: 1.35, color: "emeraldBright", emit: 1.35, mirrorX: true },

        // Tier 1: Sculpted dark obsidian & emerald bowl (Y = 2..10)
        { op: "cylinder", axis: "y", cx: 0, y0: 2, y1: 7, cz: 0, radius: 5.8, color: "obsidian" },
        { op: "cylinder", axis: "y", cx: 0, y0: 7, y1: 10, cz: 0, radius: 9.8, color: "basalt" },
        { op: "cylinder", axis: "y", cx: 0, y0: 9, y1: 11, cz: 0, radius: 8.6, color: "emeraldLiquid", emit: 1.15 },
        { op: "ring", axis: "y", cx: 0, y0: 10, y1: 11, cz: 0, outerR: 9.9, innerR: 8.5, color: "titanium" },

        // Cascading glowing emerald liquid curtain pouring from Tier 1 into the pool
        { op: "cylinder", axis: "y", cx: 0, y0: 3, y1: 9, cz: 0, radius: 7.5, color: "emeraldBright", emit: 1.05 },
        { op: "cylinder", axis: "y", cx: 0, y0: 3, y1: 8, cz: 0, radius: 6.0, color: "obsidian" },

        // Tier 2: Mid obsidian chalice filled with radiant emerald fluid (Y = 10..20)
        { op: "cylinder", axis: "y", cx: 0, y0: 10, y1: 16, cz: 0, radius: 3.8, color: "obsidian" },
        { op: "cylinder", axis: "y", cx: 0, y0: 16, y1: 19, cz: 0, radius: 6.4, color: "basalt" },
        { op: "cylinder", axis: "y", cx: 0, y0: 18, y1: 20, cz: 0, radius: 5.3, color: "emeraldBright", emit: 1.28 },
        { op: "ring", axis: "y", cx: 0, y0: 18, y1: 19, cz: 0, outerR: 6.6, innerR: 5.3, color: "silver" },

        // Tier 3: Central obsidian spire & glowing emerald emitter nozzle (Y = 19..31)
        { op: "cone", cx: 0, y0: 19, y1: 28, cz: 0, rBottom: 2.7, rTop: 1.1, color: "obsidian" },
        { op: "ring", axis: "y", cx: 0, y0: 23, y1: 25, cz: 0, outerR: 2.6, innerR: 1.4, color: "emeraldLiquid", emit: 1.2 },
        { op: "cylinder", axis: "y", cx: 0, y0: 27, y1: 31, cz: 0, radius: 1.25, color: "emeraldCore", emit: 1.45 },

        // 4 dramatic arched glowing emerald liquid jets curving toward the 4 cardinal avenues
        { op: "line", x0: 0, y0: 19, z0: 5, x1: 0, y1: 14, z1: 11, radius: 0.95, color: "emeraldBright", emit: 1.25 },
        { op: "line", x0: 0, y0: 14, z0: 11, x1: 0, y1: 3, z1: 14, radius: 0.9, color: "emeraldCore", emit: 1.35 },
        { op: "line", x0: 0, y0: 19, z0: -5, x1: 0, y1: 14, z1: -11, radius: 0.95, color: "emeraldBright", emit: 1.25 },
        { op: "line", x0: 0, y0: 14, z0: -11, x1: 0, y1: 3, z1: -14, radius: 0.9, color: "emeraldCore", emit: 1.35 },
        { op: "line", x0: 5, y0: 19, z0: 0, x1: 11, y1: 14, z1: 0, radius: 0.95, color: "emeraldBright", emit: 1.25 },
        { op: "line", x0: 11, y0: 14, z0: 0, x1: 14, y1: 3, z1: 0, radius: 0.9, color: "emeraldCore", emit: 1.35 },
        { op: "line", x0: -5, y0: 19, z0: 0, x1: -11, y1: 14, z1: 0, radius: 0.95, color: "emeraldBright", emit: 1.25 },
        { op: "line", x0: -11, y0: 14, z0: 0, x1: -14, y1: 3, z1: 0, radius: 0.9, color: "emeraldCore", emit: 1.35 },

        // Luminous emerald splash ripple rings where the 4 jets impact the pool
        { op: "ring", axis: "y", cx: 0, y0: 3, y1: 4, cz: 14, outerR: 2.6, innerR: 0.8, color: "emeraldCore", emit: 1.35 },
        { op: "ring", axis: "y", cx: 0, y0: 3, y1: 4, cz: -14, outerR: 2.6, innerR: 0.8, color: "emeraldCore", emit: 1.35 },
        { op: "ring", axis: "y", cx: 14, y0: 3, y1: 4, cz: 0, outerR: 2.6, innerR: 0.8, color: "emeraldCore", emit: 1.35 },
        { op: "ring", axis: "y", cx: -14, y0: 3, y1: 4, cz: 0, outerR: 2.6, innerR: 0.8, color: "emeraldCore", emit: 1.35 },
      ],
      parts: [
        {
          name: "fountain-emerald-plume",
          kind: "bob",
          speed: 2.25,
          amp: 0.6,
          phase: 0,
          pivot: [0, 35.5, 0],
          ops: [
            { op: "sphere", cx: 0, cy: 0, cz: 0, rx: 2.5, ry: 2.9, rz: 2.5, color: "emeraldBright", emit: 1.45 },
            { op: "sphere", cx: 0, cy: 2.4, cz: 0, rx: 1.5, ry: 1.9, rz: 1.5, color: "emeraldCore", emit: 1.5 },
          ],
        },
        {
          name: "fountain-emerald-halo",
          kind: "spinY",
          speed: 0.92,
          pivot: [0, 34.5, 0],
          ops: [
            { op: "sphere", cx: 4.8, cy: 0, cz: 0, rx: 1.15, ry: 1.15, rz: 1.15, color: "emeraldBright", emit: 1.35 },
            { op: "sphere", cx: -4.8, cy: 0, cz: 0, rx: 1.15, ry: 1.15, rz: 1.15, color: "emeraldBright", emit: 1.35 },
            { op: "sphere", cx: 0, cy: 0, cz: 4.8, rx: 1.05, ry: 1.05, rz: 1.05, color: "silver", emit: 1.1 },
            { op: "sphere", cx: 0, cy: 0, cz: -4.8, rx: 1.05, ry: 1.05, rz: 1.05, color: "magentaSpark", emit: 1.15 },
          ],
        },
      ],
    },
    "Gran Fuente Esmeralda VAXUR",
  );
}

// ============================================================================
// 2. PILLAR 1 (NORTH): VAXUR STUDIO — Obsidian & Emerald Crystal Architecture
// ============================================================================
export function buildVaxurStudioBlueprint(): VoxelBlueprint {
  return normalizeAndGroundBlueprint(
    {
      name: "Vaxur Studio",
      description:
        "Diseño web arquitectónico con 4 sectores independientes: 01 Presencia, 02 Conversión, 03 Fidelización y 04 Optimización.",
      category: "building",
      scaleClass: "colossal",
      palette: {
        obsidian: "#0d1210",
        basalt: "#151d1a",
        graphite: "#222e29",
        steel: "#394a43",
        whiteCrisp: "#f2f6f4",
        emeraldDark: "#065f46",
        emerald: "#10b981",
        emeraldGlow: "#00e599",
        emeraldIce: "#8ef7d0",
        magenta: "#ec4899",
      },
      ops: [
        // Obsidian plinth + luminous emerald entry threshold (+Z faces fountain)
        { op: "roundedBox", x0: -18, y0: 0, z0: -14, x1: 18, y1: 2, z1: 14, radius: 1.8, color: "obsidian" },
        { op: "box", x0: -7, y0: 0, z0: 13, x1: 7, y1: 2, z1: 17, color: "basalt" },
        { op: "box", x0: -6, y0: 1, z0: 16, x1: 6, y1: 2, z1: 17, color: "emeraldGlow", emit: 1.0 },

        // Main dark architectural studio shell (Y = 2..20)
        { op: "hollowBox", x0: -16, y0: 2, z0: -12, x1: 16, y1: 20, z1: 12, wall: 2, color: "basalt", trim: "graphite" },

        // Cantilevered obsidian & emerald glass entrance portico (+Z)
        { op: "box", x0: -6, y0: 2, z0: 11, x1: 6, y1: 11, z1: 13, color: "obsidian" },
        { op: "box", x0: -4, y0: 2, z0: 11, x1: 4, y1: 10, z1: 14, color: "emeraldGlow", emit: 0.92 },
        { op: "box", x0: -8, y0: 11, z0: 11, x1: 8, y1: 13, z1: 16, color: "graphite" },
        { op: "box", x0: -7, y0: 12, z0: 15, x1: 7, y1: 13, z1: 16, color: "whiteCrisp", emit: 0.5 },
        { op: "cylinder", axis: "y", cx: 6.5, y0: 2, y1: 11, cz: 14.5, radius: 0.85, color: "steel", mirrorX: true },

        // 4 DISTINCT ARCHITECTURAL SECTOR BAYS (01 Presencia, 02 Conversión, 03 Fidelización, 04 Optimización)
        { op: "box", x0: -15, y0: 4, z0: 11, x1: -9, y1: 11, z1: 13, color: "emeraldDark", emit: 0.48 },
        { op: "box", x0: -15, y0: 12, z0: 11, x1: -9, y1: 13, z1: 13, color: "emeraldGlow", emit: 1.05 },

        { op: "box", x0: -14, y0: 14, z0: 11, x1: -2, y1: 19, z1: 13, color: "emerald", emit: 0.65 },
        { op: "box", x0: -14, y0: 19, z0: 11, x1: -2, y1: 20, z1: 13, color: "whiteCrisp", emit: 0.72 },

        { op: "box", x0: 9, y0: 4, z0: 11, x1: 15, y1: 11, z1: 13, color: "emeraldDark", emit: 0.48 },
        { op: "box", x0: 9, y0: 12, z0: 11, x1: 15, y1: 13, z1: 13, color: "magenta", emit: 1.0 },

        { op: "box", x0: 2, y0: 14, z0: 11, x1: 14, y1: 19, z1: 13, color: "emerald", emit: 0.65 },
        { op: "box", x0: 2, y0: 19, z0: 11, x1: 14, y1: 20, z1: 13, color: "emeraldIce", emit: 0.9 },

        // Side & rear architectural curtain glass with emerald glow
        { op: "box", x0: -17, y0: 5, z0: -8, x1: -15, y1: 17, z1: 8, color: "emeraldDark", emit: 0.5, mirrorX: true },
        { op: "box", x0: -17, y0: 17, z0: -8, x1: -15, y1: 18, z1: 8, color: "emeraldGlow", emit: 0.9, mirrorX: true },
        { op: "box", x0: -12, y0: 5, z0: -13, x1: 12, y1: 17, z1: -11, color: "emeraldDark", emit: 0.45 },

        // Vertical brushed titanium & obsidian fins
        { op: "box", x0: -16, y0: 2, z0: 12, x1: -15, y1: 21, z1: 13, color: "steel", mirrorX: true },
        { op: "box", x0: -8, y0: 2, z0: 12, x1: -7, y1: 21, z1: 13, color: "steel", mirrorX: true },

        // Second-tier Executive Gallery & White-Trimmed Skylight Crown (Y = 20..28)
        { op: "box", x0: -17, y0: 20, z0: -13, x1: 17, y1: 22, z1: 13, color: "obsidian" },
        { op: "roundedBox", x0: -11, y0: 22, z0: -8, x1: 11, y1: 28, z1: 6, radius: 1.5, color: "graphite" },
        { op: "box", x0: -9, y0: 24, z0: 5, x1: 9, y1: 27, z1: 7, color: "emeraldIce", emit: 0.95 },
        { op: "box", x0: -10, y0: 28, z0: -7, x1: 10, y1: 29, z1: 5, color: "obsidian" },

        // Rooftop 4-sector emerald telemetry bars on -X & precision lens beacon on +X
        { op: "box", x0: -15, y0: 22, z0: 5, x1: -14, y1: 25, z1: 7, color: "emerald", emit: 0.9 },
        { op: "box", x0: -13, y0: 22, z0: 5, x1: -12, y1: 26, z1: 7, color: "emeraldGlow", emit: 1.0 },
        { op: "box", x0: -11, y0: 22, z0: 5, x1: -10, y1: 27, z1: 7, color: "magenta", emit: 0.95 },
        { op: "box", x0: 12, y0: 22, z0: 4, x1: 15, y1: 25, z1: 8, color: "obsidian" },
        { op: "box", x0: 12, y0: 25, z0: 8, x1: 15, y1: 26, z1: 9, color: "emeraldIce", emit: 1.2 },
      ],
      parts: [
        {
          // Iconic Studio Motif: Obsidian architectural shard floating inside a luminous emerald crystal prism!
          name: "studio-emerald-crystal-monolith",
          kind: "spinY",
          speed: 0.68,
          pivot: [0, 35.0, -1],
          ops: [
            { op: "box", x0: -4, y0: -3, z0: -4, x1: 4, y1: 3, z1: 4, color: "emeraldGlow", emit: 0.92 },
            { op: "box", x0: -2, y0: -4, z0: -2, x1: 2, y1: 4, z1: 2, color: "obsidian" },
            { op: "ring", axis: "y", cx: 0, y0: -1, y1: 1, cz: 0, outerR: 6.4, innerR: 5.3, color: "whiteCrisp", emit: 0.65 },
          ],
        },
      ],
    },
    "Vaxur Studio",
  );
}

// ============================================================================
// 3. PILLAR 2 (EAST): VAXUR AI — Obsidian, Emerald & Magenta Neural Core
// ============================================================================
export function buildVaxurAiBlueprint(): VoxelBlueprint {
  return normalizeAndGroundBlueprint(
    {
      name: "Vaxur AI",
      description:
        "Sistemas autónomos, orquestación de agentes distribuidos y núcleo del modelo de inteligencia artificial de VAXUR.",
      category: "building",
      scaleClass: "colossal",
      palette: {
        obsidian: "#0a0f0d",
        basalt: "#141c19",
        graphite: "#1f2b27",
        titanium: "#5e756c",
        whiteCrisp: "#eef7f3",
        emerald: "#10b981",
        emeraldGlow: "#00e599",
        emeraldCore: "#94ffda",
        magenta: "#ec4899",
        magentaBright: "#ff66b2",
      },
      ops: [
        { op: "cylinder", axis: "y", cx: 0, y0: 0, y1: 2, cz: 0, radius: 17.5, color: "obsidian" },
        { op: "box", x0: -6, y0: 0, z0: 13, x1: 6, y1: 2, z1: 18, color: "basalt" },
        { op: "box", x0: -5, y0: 1, z0: 17, x1: 5, y1: 2, z1: 18, color: "magenta", emit: 1.05 },

        // Cylindrical obsidian neural server drum with crisp silver-graphite louver bands (Y = 2..19)
        { op: "cylinder", axis: "y", cx: 0, y0: 2, y1: 19, cz: 0, radius: 14.2, color: "obsidian" },
        { op: "cylinder", axis: "y", cx: 0, y0: 4, y1: 17, cz: 0, radius: 14.5, color: "basalt" },
        { op: "ring", axis: "y", cx: 0, y0: 6, y1: 8, cz: 0, outerR: 15.2, innerR: 13.8, color: "graphite" },
        { op: "ring", axis: "y", cx: 0, y0: 11, y1: 13, cz: 0, outerR: 15.2, innerR: 13.8, color: "graphite" },
        { op: "ring", axis: "y", cx: 0, y0: 16, y1: 19, cz: 0, outerR: 15.4, innerR: 13.2, color: "titanium" },

        // Luminous emerald & magenta neural synaptic waveguides
        { op: "box", x0: -1, y0: 4, z0: -15, x1: 1, y1: 18, z1: -14, color: "emeraldGlow", emit: 1.2 },
        { op: "box", x0: 14, y0: 4, z0: -1, x1: 15, y1: 18, z1: 1, color: "emeraldGlow", emit: 1.2, mirrorX: true },
        { op: "box", x0: 10, y0: 4, z0: 10, x1: 11, y1: 18, z1: 11, color: "magenta", emit: 1.15, mirrorX: true },
        { op: "box", x0: 10, y0: 4, z0: -11, x1: 11, y1: 18, z1: -10, color: "magenta", emit: 1.15, mirrorX: true },

        // Entrance portal on +Z (faces central fountain once rotated)
        { op: "roundedBox", x0: -6, y0: 2, z0: 11, x1: 6, y1: 12, z1: 16, radius: 1.4, color: "obsidian" },
        { op: "box", x0: -4, y0: 2, z0: 12, x1: 4, y1: 10, z1: 17, color: "emeraldGlow", emit: 1.0 },
        { op: "box", x0: -5, y0: 11, z0: 15, x1: 5, y1: 12, z1: 17, color: "magentaBright", emit: 1.15 },

        // Upper compute crown & 4 obsidian buttress pylons (Y = 19..32)
        { op: "cylinder", axis: "y", cx: 0, y0: 19, y1: 23, cz: 0, radius: 10.5, color: "graphite" },
        { op: "ring", axis: "y", cx: 0, y0: 22, y1: 24, cz: 0, outerR: 11.4, innerR: 8.6, color: "emeraldGlow", emit: 1.1 },
        { op: "box", x0: 9, y0: 19, z0: -1, x1: 12, y1: 31, z1: 1, color: "basalt", mirrorX: true },
        { op: "box", x0: -1, y0: 19, z0: 9, x1: 1, y1: 31, z1: 12, color: "basalt" },
        { op: "box", x0: -1, y0: 19, z0: -12, x1: 1, y1: 31, z1: -9, color: "basalt" },
        { op: "box", x0: 9, y0: 30, z0: -1, x1: 11, y1: 32, z1: 1, color: "magentaBright", emit: 1.25, mirrorX: true },
      ],
      parts: [
        {
          name: "ai-outer-neural-ring",
          kind: "spinY",
          speed: 0.9,
          pivot: [0, 36.5, 0],
          ops: [
            { op: "ring", axis: "y", cx: 0, y0: -1, y1: 1, cz: 0, outerR: 9.2, innerR: 7.6, color: "emeraldGlow", emit: 1.15 },
            { op: "sphere", cx: 8.4, cy: 0, cz: 0, rx: 1.4, ry: 1.4, rz: 1.4, color: "magentaBright", emit: 1.3 },
            { op: "sphere", cx: -8.4, cy: 0, cz: 0, rx: 1.4, ry: 1.4, rz: 1.4, color: "magentaBright", emit: 1.3 },
            { op: "sphere", cx: 0, cy: 0, cz: 8.4, rx: 1.4, ry: 1.4, rz: 1.4, color: "emeraldCore", emit: 1.3 },
            { op: "sphere", cx: 0, cy: 0, cz: -8.4, rx: 1.4, ry: 1.4, rz: 1.4, color: "emeraldCore", emit: 1.3 },
          ],
        },
        {
          name: "ai-tensor-core",
          kind: "bob",
          speed: 1.85,
          amp: 0.65,
          phase: 0.4,
          pivot: [0, 36.5, 0],
          ops: [
            { op: "sphere", cx: 0, cy: 0, cz: 0, rx: 3.6, ry: 3.6, rz: 3.6, color: "emeraldCore", emit: 1.35 },
            { op: "ring", axis: "z", cx: 0, cy: 0, z0: -1, z1: 1, outerR: 5.2, innerR: 4.1, color: "magenta", emit: 1.2 },
          ],
        },
      ],
    },
    "Vaxur AI",
  );
}

// ============================================================================
// 4. PILLAR 3 (SOUTH): VAXUR INNOVA — Obsidian Quantum Observatory & Orbits
// ============================================================================
export function buildVaxurInnovaBlueprint(): VoxelBlueprint {
  return normalizeAndGroundBlueprint(
    {
      name: "Vaxur Innova",
      description:
        "Laboratorio de investigación científica en física teórica, modelado matemático y sistemas complejos potenciado por IA.",
      category: "building",
      scaleClass: "colossal",
      palette: {
        obsidian: "#0a0f0d",
        basalt: "#151e1b",
        graphite: "#23302b",
        titanium: "#748d83",
        whiteCrisp: "#edf7f3",
        emeraldDark: "#064e3b",
        emerald: "#10b981",
        emeraldGlow: "#00e599",
        emeraldCore: "#8cfcd6",
        magenta: "#ec4899",
        magentaBright: "#ff5ca8",
      },
      ops: [
        { op: "cylinder", axis: "y", cx: 0, y0: 0, y1: 2, cz: 0, radius: 17.5, color: "obsidian" },
        { op: "box", x0: -6, y0: 0, z0: 13, x1: 6, y1: 2, z1: 18, color: "basalt" },
        { op: "box", x0: -5, y0: 1, z0: 17, x1: 5, y1: 2, z1: 18, color: "emeraldGlow", emit: 1.0 },

        // Cruciform obsidian lab wings + central cylindrical rotunda (Y = 2..19)
        { op: "hollowBox", x0: -15, y0: 2, z0: -9, x1: 15, y1: 15, z1: 9, wall: 2, color: "basalt", trim: "titanium" },
        { op: "cylinder", axis: "y", cx: 0, y0: 2, y1: 19, cz: 0, radius: 11.8, color: "obsidian" },

        // Glowing emerald & magenta spectral slits on the lab wings
        { op: "box", x0: 14, y0: 5, z0: -5, x1: 16, y1: 12, z1: 5, color: "emeraldGlow", emit: 0.95, mirrorX: true },
        { op: "box", x0: -13, y0: 5, z0: 8, x1: -8, y1: 11, z1: 10, color: "emeraldDark", emit: 0.58, mirrorX: true },
        { op: "box", x0: -13, y0: 5, z0: -10, x1: -8, y1: 11, z1: -8, color: "emeraldDark", emit: 0.58, mirrorX: true },

        // Entrance arch on +Z (faces central fountain once rotated)
        { op: "arch", cx: 0, y0: 2, cz: 13, halfSpan: 4, height: 10, depth: 4, axis: "z", color: "graphite" },
        { op: "box", x0: -3, y0: 2, z0: 12, x1: 3, y1: 10, z1: 14, color: "emeraldGlow", emit: 0.95 },
        { op: "cylinder", axis: "y", cx: 4.5, y0: 2, y1: 12, cz: 15.2, radius: 0.9, color: "titanium", mirrorX: true },

        // Toroidal Quantum Accelerator Collar encircling the rotunda (Y = 17..20)
        { op: "ring", axis: "y", cx: 0, y0: 17, y1: 20, cz: 0, outerR: 14.8, innerR: 11.4, color: "graphite" },
        { op: "ring", axis: "y", cx: 0, y0: 18, y1: 19, cz: 0, outerR: 15.2, innerR: 13.6, color: "emeraldGlow", emit: 1.2 },

        // Dark Emerald Observatory Dome with brushed silver meridian ribs (Y = 20..30)
        { op: "dome", cx: 0, yBase: 20, cz: 0, radius: 10.6, color: "emeraldDark" },
        { op: "box", x0: -1, y0: 20, z0: -11, x1: 1, y1: 30, z1: 11, color: "titanium" },
        { op: "box", x0: -11, y0: 20, z0: -1, x1: 11, y1: 30, z1: 1, color: "titanium" },
        { op: "box", x0: -2, y0: 23, z0: 8, x1: 2, y1: 28, z1: 11, color: "magentaBright", emit: 1.05 },
        { op: "cylinder", axis: "y", cx: 0, y0: 29, y1: 32, cz: 0, radius: 2.2, color: "obsidian" },
      ],
      parts: [
        {
          // Iconic Innova Singularity Core with emerald & magenta quantum event-horizon rings
          name: "innova-singularity-gyro",
          kind: "spinY",
          speed: 0.78,
          pivot: [0, 38.0, 0],
          ops: [
            { op: "ring", axis: "z", cx: 0, cy: 0, z0: -1, z1: 1, outerR: 5.8, innerR: 4.6, color: "emeraldGlow", emit: 1.2 },
            { op: "ring", axis: "x", x0: -1, x1: 1, cy: 0, cz: 0, outerR: 5.8, innerR: 4.6, color: "magentaBright", emit: 1.15 },
            { op: "sphere", cx: 0, cy: 0, cz: 0, rx: 2.2, ry: 2.2, rz: 2.2, color: "obsidian" },
          ],
        },
        {
          name: "innova-particle-beam",
          kind: "spinY",
          speed: 1.65,
          pivot: [0, 22.2, 0],
          ops: [
            { op: "sphere", cx: 14.5, cy: 0, cz: 0, rx: 1.2, ry: 1.2, rz: 1.2, color: "emeraldCore", emit: 1.35 },
            { op: "sphere", cx: -14.5, cy: 0, cz: 0, rx: 1.2, ry: 1.2, rz: 1.2, color: "magentaBright", emit: 1.35 },
          ],
        },
      ],
    },
    "Vaxur Innova",
  );
}

// ============================================================================
// 5. PILLAR 4 (WEST): VAXUR NUMBERS — Quantitative Obsidian & Emerald Monolith
// ============================================================================
export function buildVaxurNumbersBlueprint(): VoxelBlueprint {
  return normalizeAndGroundBlueprint(
    {
      name: "Vaxur Numbers",
      description:
        "Inteligencia cuantitativa, bolsa, probabilidades y big data predictivo de ultra alta calidad potenciado por IA.",
      category: "building",
      scaleClass: "colossal",
      palette: {
        obsidian: "#0a0f0d",
        basalt: "#141d19",
        graphite: "#22302a",
        titanium: "#748d83",
        whiteCrisp: "#f2f7f5",
        emeraldDark: "#065f46",
        emerald: "#10b981",
        emeraldGlow: "#00e599",
        emeraldCore: "#8cfcd6",
        magenta: "#ec4899",
      },
      ops: [
        { op: "roundedBox", x0: -17, y0: 0, z0: -15, x1: 17, y1: 2, z1: 15, radius: 1.6, color: "obsidian" },
        { op: "box", x0: -7, y0: 0, z0: 14, x1: 7, y1: 2, z1: 18, color: "basalt" },
        { op: "box", x0: -6, y0: 1, z0: 17, x1: 6, y1: 2, z1: 18, color: "emeraldGlow", emit: 1.0 },

        // Main Obsidian Quantitative Hall (Y = 2..15)
        { op: "hollowBox", x0: -15, y0: 2, z0: -12, x1: 15, y1: 15, z1: 11, wall: 2, color: "obsidian", trim: "graphite" },

        // Architectural colonnade portico on +Z (faces central fountain once rotated)
        { op: "box", x0: -9, y0: 12, z0: 10, x1: 9, y1: 15, z1: 15, color: "graphite" },
        { op: "box", x0: -8, y0: 13, z0: 14, x1: 8, y1: 14, z1: 16, color: "emeraldGlow", emit: 1.1 },
        { op: "cylinder", axis: "y", cx: 7.5, y0: 2, y1: 12, cz: 14.0, radius: 1.0, color: "titanium", mirrorX: true },
        { op: "cylinder", axis: "y", cx: 4.0, y0: 2, y1: 12, cz: 14.0, radius: 1.0, color: "titanium", mirrorX: true },
        { op: "box", x0: -3, y0: 2, z0: 10, x1: 3, y1: 10, z1: 12, color: "emeraldGlow", emit: 0.95 },

        // Live quantitative emerald + white + magenta ticker ribbon at Y = 15..17
        { op: "box", x0: -16, y0: 15, z0: -13, x1: 16, y1: 17, z1: 12, color: "basalt" },
        { op: "box", x0: -15, y0: 15, z0: 12, x1: -6, y1: 17, z1: 13, color: "emeraldGlow", emit: 1.2 },
        { op: "box", x0: -4, y0: 15, z0: 12, x1: 4, y1: 17, z1: 13, color: "whiteCrisp", emit: 0.85 },
        { op: "box", x0: 6, y0: 15, z0: 12, x1: 15, y1: 17, z1: 13, color: "magenta", emit: 1.15 },

        // Upper Quantitative Tower (Y = 17..26)
        { op: "hollowBox", x0: -11, y0: 17, z0: -9, x1: 11, y1: 26, z1: 8, wall: 2, color: "basalt", trim: "titanium" },
        { op: "box", x0: -9, y0: 19, z0: 7, x1: 9, y1: 24, z1: 9, color: "emeraldDark", emit: 0.58 },
        { op: "box", x0: -12, y0: 19, z0: -6, x1: -10, y1: 24, z1: 5, color: "emeraldDark", emit: 0.52, mirrorX: true },

        // Ascending emerald, white & magenta predictive market bars on the roof crown (Y = 26..37)
        { op: "box", x0: -9, y0: 26, z0: -3, x1: -6, y1: 29, z1: 3, color: "graphite", emit: 0.2 },
        { op: "box", x0: -5, y0: 26, z0: -3, x1: -2, y1: 31, z1: 3, color: "emeraldDark", emit: 0.65 },
        { op: "box", x0: -1, y0: 26, z0: -3, x1: 2, y1: 33, z1: 3, color: "emerald", emit: 0.95 },
        { op: "box", x0: 3, y0: 26, z0: -3, x1: 6, y1: 35, z1: 3, color: "magenta", emit: 1.15 },
        { op: "box", x0: 7, y0: 26, z0: -3, x1: 10, y1: 37, z1: 3, color: "emeraldGlow", emit: 1.3 },

        // Flanking ground-floor telemetry bays
        { op: "box", x0: 10, y0: 4, z0: 10, x1: 14, y1: 11, z1: 12, color: "emeraldDark", emit: 0.55, mirrorX: true },
        { op: "box", x0: -16, y0: 4, z0: -8, x1: -14, y1: 12, z1: 7, color: "emeraldDark", emit: 0.55, mirrorX: true },
      ],
      parts: [
        {
          name: "numbers-predictive-halo",
          kind: "spinY",
          speed: 0.85,
          pivot: [0, 41.5, 0],
          ops: [
            { op: "ring", axis: "y", cx: 0, y0: -1, y1: 1, cz: 0, outerR: 7.4, innerR: 6.1, color: "emeraldGlow", emit: 1.1 },
            { op: "box", x0: -1, y0: -2, z0: -1, x1: 1, y1: 2, z1: 1, color: "emeraldCore", emit: 1.35 },
            { op: "sphere", cx: 6.8, cy: 0, cz: 0, rx: 1.1, ry: 1.1, rz: 1.1, color: "magenta", emit: 1.25 },
            { op: "sphere", cx: -6.8, cy: 0, cz: 0, rx: 1.1, ry: 1.1, rz: 1.1, color: "whiteCrisp", emit: 1.1 },
          ],
        },
      ],
    },
    "Vaxur Numbers",
  );
}

// ============================================================================
// 6. ILLUMINATED VAXUR PROJECT PLOTS (8 Ready-to-Inaugurate Pads at r = 74m)
// ============================================================================
export function buildVaxurProjectPlotBlueprint(spec: VaxurProjectPlotSpec): VoxelBlueprint {
  return normalizeAndGroundBlueprint(
    {
      name: spec.name,
      description: `Parcela iluminada lista para inaugurar un proyecto VAXUR (${spec.division}). Pulsa E o haz clic para construir aquí.`,
      category: "prop",
      scaleClass: "medium",
      palette: {
        obsidian: "#0b100e",
        basalt: "#141d19",
        graphite: "#22302a",
        titanium: "#748d83",
        emeraldGlow: "#00e599",
        emeraldCore: "#94ffda",
        magenta: "#ec4899",
      },
      ops: [
        // Sleek dark obsidian stepped foundation pad
        { op: "roundedBox", x0: -13, y0: 0, z0: -13, x1: 13, y1: 1, z1: 13, radius: 1.4, color: "obsidian" },
        { op: "roundedBox", x0: -11, y0: 1, z0: -11, x1: 11, y1: 2, z1: 11, radius: 1.0, color: "basalt" },

        // Glowing emerald architectural perimeter strips framing the buildable pad
        { op: "box", x0: -12, y0: 1, z0: -12, x1: 12, y1: 2, z1: -11, color: "emeraldGlow", emit: 1.2 },
        { op: "box", x0: -12, y0: 1, z0: 11, x1: 12, y1: 2, z1: 12, color: "emeraldGlow", emit: 1.2 },
        { op: "box", x0: -12, y0: 1, z0: -11, x1: -11, y1: 2, z1: 11, color: "emeraldGlow", emit: 1.2 },
        { op: "box", x0: 11, y0: 1, z0: -11, x1: 12, y1: 2, z1: 11, color: "emeraldGlow", emit: 1.2 },

        // 4 corner illuminated architectural pylons
        { op: "box", x0: 10, y0: 2, z0: 10, x1: 12, y1: 7, z1: 12, color: "graphite", mirrorX: true },
        { op: "box", x0: 10, y0: 7, z0: 10, x1: 12, y1: 8, z1: 12, color: "emeraldCore", emit: 1.35, mirrorX: true },
        { op: "box", x0: 10, y0: 2, z0: -12, x1: 12, y1: 7, z1: -10, color: "graphite", mirrorX: true },
        { op: "box", x0: 10, y0: 7, z0: -12, x1: 12, y1: 8, z1: -10, color: "emeraldCore", emit: 1.35, mirrorX: true },

        // Central inauguration pedestal with subtle emerald ring
        { op: "cylinder", axis: "y", cx: 0, y0: 2, y1: 5, cz: 0, radius: 2.6, color: "obsidian" },
        { op: "ring", axis: "y", cx: 0, y0: 2, y1: 3, cz: 0, outerR: 4.5, innerR: 3.4, color: "emeraldGlow", emit: 1.0 },
        { op: "cylinder", axis: "y", cx: 0, y0: 5, y1: 6, cz: 0, radius: 2.0, color: "titanium" },
      ],
      parts: [
        {
          name: `plot-beacon-${spec.slot}`,
          kind: "bob",
          speed: 1.75,
          amp: 0.45,
          phase: Number(spec.slot) * 0.6,
          pivot: [0, 9.8, 0],
          ops: [
            { op: "box", x0: -1, y0: -1, z0: -1, x1: 1, y1: 1, z1: 1, color: "emeraldCore", emit: 1.45 },
            { op: "ring", axis: "y", cx: 0, y0: 0, y1: 1, cz: 0, outerR: 2.6, innerR: 2.0, color: "magenta", emit: 1.1 },
          ],
        },
      ],
    },
    spec.name,
  );
}

// ============================================================================
// 7. VAXUR LAND ORCHESTRATOR: CLEANUP, CURATED OUTER RING & ZERO FAKE NPCs
// ============================================================================
function round1(v: number): number {
  return Number(v.toFixed(1));
}

function stableHash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function estimateRadius(c: WorldCreation): number {
  return getCreationFootprintRadius(
    c.scaleClass || c.blueprint?.scaleClass || "medium",
    c.blueprint?.stats?.footprintX ?? 14,
    c.blueprint?.stats?.footprintZ ?? 14,
  );
}

function rotateRingWaypoints(pts: [number, number][], startIdx: number): [number, number][] {
  const n = pts.length;
  const off = ((startIdx % n) + n) % n;
  return pts.map((_, i) => {
    const p = pts[(off + i) % n];
    return [p[0], p[1]];
  });
}

function buildVaxurCoreCreations(): WorldCreation[] {
  const fountainBp = buildVaxurCentralFountainBlueprint();
  const studioBp = buildVaxurStudioBlueprint();
  const aiBp = buildVaxurAiBlueprint();
  const innovaBp = buildVaxurInnovaBlueprint();
  const numbersBp = buildVaxurNumbersBlueprint();

  return [
    {
      id: VAXUR_FOUNTAIN_ID,
      name: fountainBp.name,
      description: fountainBp.description,
      creatorPrompt: "Gran fuente central de obsidiana con líquido brillante esmeralda portal a vaxur.es",
      category: "prop",
      scaleClass: "colossal",
      x: 0,
      z: 0,
      yaw: 0,
      blueprint: fountainBp,
      behavior: {
        type: "landmark",
        facingYaw: 0,
        activity: "central monumental emerald liquid fountain and portal to vaxur.es",
        statusLine: "Portal VAXUR · Pulsa E o haz clic para visitar vaxur.es",
      },
      integratedLevel: 2,
      createdAt: 1794500001000,
      isSeed: true,
    },
    {
      id: VAXUR_STUDIO_ID,
      name: studioBp.name,
      description: studioBp.description,
      creatorPrompt: "Edificio Vaxur Studio con 4 sectores independientes: Presencia, Conversión, Fidelización y Optimización",
      category: "building",
      scaleClass: "colossal",
      x: 0,
      z: -36,
      yaw: 0,
      blueprint: studioBp,
      behavior: {
        type: "landmark",
        facingYaw: 0,
        activity: "web architecture studio with 4 sectors: Presencia, Conversión, Fidelización, Optimización",
        statusLine: "Studio · Clic para vaxur.es/studio · Pulsa E para entrar",
      },
      integratedLevel: 2,
      createdAt: 1794500002000,
      isSeed: true,
    },
    {
      id: VAXUR_AI_ID,
      name: aiBp.name,
      description: aiBp.description,
      creatorPrompt: "Edificio Vaxur AI donde se desarrolla el modelo de inteligencia artificial autónomo",
      category: "building",
      scaleClass: "colossal",
      x: 36,
      z: 0,
      yaw: -Math.PI / 2,
      blueprint: aiBp,
      behavior: {
        type: "landmark",
        facingYaw: -Math.PI / 2,
        activity: "autonomous artificial intelligence core laboratory",
        statusLine: "AI · Clic para vaxur.es/ai · Pulsa E para entrar",
      },
      integratedLevel: 2,
      createdAt: 1794500003000,
      isSeed: true,
    },
    {
      id: VAXUR_INNOVA_ID,
      name: innovaBp.name,
      description: innovaBp.description,
      creatorPrompt: "Laboratorio Vaxur Innova de física y matemáticas potenciado por IA",
      category: "building",
      scaleClass: "colossal",
      x: 0,
      z: 36,
      yaw: Math.PI,
      blueprint: innovaBp,
      behavior: {
        type: "landmark",
        facingYaw: Math.PI,
        activity: "physics and mathematics AI research observatory",
        statusLine: "Innova · Clic para vaxur.es/innova · Pulsa E para entrar",
      },
      integratedLevel: 2,
      createdAt: 1794500004000,
      isSeed: true,
    },
    {
      id: VAXUR_NUMBERS_ID,
      name: numbersBp.name,
      description: numbersBp.description,
      creatorPrompt: "Edificio Vaxur Numbers de analítica cuantitativa, bolsa y big data predictivo IA",
      category: "building",
      scaleClass: "colossal",
      x: -36,
      z: 0,
      yaw: Math.PI / 2,
      blueprint: numbersBp,
      behavior: {
        type: "landmark",
        facingYaw: Math.PI / 2,
        activity: "quantitative markets, probabilities, and big data AI analytics",
        statusLine: "Numbers · Clic para vaxur.es/numbers · Pulsa E para entrar",
      },
      integratedLevel: 2,
      createdAt: 1794500005000,
      isSeed: true,
    },
    {
      id: VAXUR_MEETING_HALL_ID,
      name: "Vaxur Meet · Sala de Reuniones",
      description:
        "Gran auditorio y sala de videollamadas VAXUR Meet con cámara, micrófono, pantalla compartida y chat en directo. Aforo máximo: 8 personas.",
      creatorPrompt: "Gran sala de reuniones corporativa VAXUR Meet para videollamadas del equipo (máx. 8 personas)",
      category: "building",
      scaleClass: "colossal",
      x: 42,
      z: -42,
      yaw: -Math.PI / 4,
      blueprint: normalizeAndGroundBlueprint(
        {
          name: "Vaxur Meet · Sala de Reuniones",
          description:
            "Gran sala de videollamadas VAXUR Meet con acceso por código. Aforo máximo: 8 personas.",
          category: "building",
          scaleClass: "colossal",
          palette: {
            obsidian: "#141d1a",
            glass: "#84e8c4",
            concrete: "#e9edf2",
            emerald: "#10b981",
          },
          ops: [
            { op: "box", x0: -12, y0: 0, z0: -9, x1: 12, y1: 12, z1: 9, color: "concrete" },
            { op: "box", x0: -10, y0: 1, z0: 9, x1: 10, y1: 9, z1: 10, color: "glass" },
          ],
        },
        "Vaxur Meet · Sala de Reuniones",
      ),
      behavior: {
        type: "landmark",
        facingYaw: -Math.PI / 4,
        activity: "live video conference and team meeting auditorium (max 8 participants)",
        statusLine: "Sala de Reuniones · Pulsa E o acércate para entrar con código (Máx. 8)",
      },
      integratedLevel: 2,
      createdAt: 1794500006000,
      isSeed: true,
    },
  ];
}

function buildVaxurProjectPlotCreations(): WorldCreation[] {
  return VAXUR_PROJECT_PLOTS.map((spec, idx) => {
    const bp = buildVaxurProjectPlotBlueprint(spec);
    return {
      id: spec.id,
      name: spec.name,
      description: bp.description,
      creatorPrompt: `Parcela iluminada ${spec.slot} lista para inaugurar proyecto VAXUR (${spec.division})`,
      category: "prop",
      scaleClass: "medium",
      x: spec.x,
      z: spec.z,
      yaw: spec.yaw,
      blueprint: bp,
      behavior: {
        type: "landmark",
        facingYaw: spec.yaw,
        activity: `illuminated VAXUR project plot reserved for ${spec.division}`,
        statusLine: `Disponible · ${spec.division} — Haz clic o pulsa E para inaugurar`,
      },
      integratedLevel: 2,
      createdAt: 1794500010000 + idx * 1000,
      isSeed: true,
    };
  });
}

function needsBlueprintRefresh(cur: WorldCreation, spec: WorldCreation): boolean {
  if (Math.hypot(cur.x - spec.x, cur.z - spec.z) > 0.15) return true;
  if (Math.abs((cur.yaw || 0) - (spec.yaw || 0)) > 0.05) return true;
  if (cur.name !== spec.name || cur.description !== spec.description) return true;
  if (cur.behavior?.statusLine !== spec.behavior?.statusLine) return true;
  if (cur.blueprint?.ops?.length !== spec.blueprint?.ops?.length) return true;
  if (JSON.stringify(cur.blueprint?.palette || {}) !== JSON.stringify(spec.blueprint?.palette || {})) {
    return true;
  }
  return false;
}

/**
 * Idempotent VAXUR LAND transformation:
 * 1. Upserts the Obsidian-Emerald Central Fountain, 4 Pillars, and 8 Illuminated Project Plots.
 * 2. Purges all silly/off-brand creations (cats, unicorns, Bigfoot, fast-food, etc.), keeping ONLY
 *    curated tech/science/culture outer landmarks and newly built user creations.
 * 3. Relocates any kept outer landmark inside `r < 101m` into clean outer plots (`r = 124..210m`).
 * 4. Builds clean central avenues, project promenade ring, outer tech ring, and obsidian lamps/benches.
 * 5. Removes ALL fake NPC villagers so ONLY real live connected visitors appear in VAXUR LAND.
 */
export function applyVaxurLandTransformation(state: {
  creations: WorldCreation[];
  paths: WorldPath[];
  props: WorldProp[];
  terrainZones: WorldTerrainZone[];
  villagers: WorldVillager[];
}): boolean {
  let changed = false;

  // 1. Strictly filter creations: keep ONLY VAXUR core, 8 project plots, curated outer tech/culture
  //    landmarks, or fresh user creations added after the VAXUR overhaul.
  const filteredCreations = state.creations.filter((c) => {
    if (VAXUR_CORE_IDS.has(c.id)) return true;
    if (VAXUR_PROJECT_PLOT_IDS.has(c.id)) return true;
    if (VAXUR_CURATED_OUTER_IDS.has(c.id)) return true;
    if (!c.isSeed && !c.isCompanion && (c.createdAt || 0) >= VAXUR_USER_CREATION_EPOCH_MS) {
      return true;
    }
    return false;
  });

  if (filteredCreations.length !== state.creations.length) {
    state.creations.length = 0;
    state.creations.push(...filteredCreations);
    changed = true;
  }

  // 2. Upsert the 5 Vaxur core landmarks + 8 illuminated project plots (always refresh stale palettes/blueprints)
  const managedSpecs = [...buildVaxurCoreCreations(), ...buildVaxurProjectPlotCreations()];
  for (const spec of managedSpecs) {
    const idx = state.creations.findIndex((c) => c.id === spec.id);
    if (idx < 0) {
      state.creations.push(spec);
      changed = true;
    } else {
      const cur = state.creations[idx];
      if (needsBlueprintRefresh(cur, spec)) {
        state.creations[idx] = { ...spec, createdAt: cur.createdAt || spec.createdAt };
        changed = true;
      }
    }
  }

  // 2c. Guarantee the orbital GitHub Station spaceship (c-mvsrthgc-5fc49b) and Campus Shuttle (comp-3227ab04)
  //     always exist even when the legacy live_world_seed.json archive is absent.
  const orbitalSeeds = loadBundledOrbitalCreations();
  for (const seedObj of orbitalSeeds) {
    if (!seedObj || !seedObj.id) continue;
    const exists = state.creations.some((c) => c.id === seedObj.id);
    if (!exists) {
      state.creations.push(structuredClone(seedObj));
      changed = true;
    }
  }

  // 3. Structured Concentric Radial Masterplan for ALL 28 curated outer landmarks:
  //    - Orbital Shuttle cruises the smooth circular orbital road (r = 110m).
  //    - Ring A (r = 128m): 12 Tech/Cloud/AI/Aerospace landmarks evenly spaced every 30° (offset 15°).
  //    - Ring B (r = 166m): 15 Science/Architecture/Culture landmarks evenly spaced every 22.5° (offset 11.25°).
  const radialSlotById = new Map<string, { targetR: number; angleDeg: number }>();
  for (const s of RADIAL_INNER_TECH_RING) {
    radialSlotById.set(s.id, { targetR: 128, angleDeg: s.angleDeg });
  }
  for (const s of RADIAL_OUTER_CULTURE_RING) {
    radialSlotById.set(s.id, { targetR: 166, angleDeg: s.angleDeg });
  }

  let vehicleRingCursor = 0;

  for (const c of state.creations) {
    if (VAXUR_CORE_IDS.has(c.id) || VAXUR_PROJECT_PLOT_IDS.has(c.id)) continue;
    // Allow freshly created user projects placed intentionally on a project plot or anywhere valid
    if (!VAXUR_CURATED_OUTER_IDS.has(c.id) && (c.createdAt || 0) >= VAXUR_USER_CREATION_EPOCH_MS) {
      continue;
    }

    const h = stableHash(c.id);
    const bType = c.behavior?.type;

    if (bType === "vehicle_route" && c.behavior?.type === "vehicle_route") {
      const startIdx = (vehicleRingCursor * 6) % VAXUR_OUTER_RING_ROAD_POINTS.length;
      vehicleRingCursor += 1;
      const rotated = rotateRingWaypoints(VAXUR_OUTER_RING_ROAD_POINTS, startIdx);
      const [sx, sz] = rotated[0];
      const [nx, nz] = rotated[1];
      const yaw = Number(Math.atan2(nx - sx, nz - sz).toFixed(3));
      const newStops: RouteStop[] = [
        { id: `${c.id}-stop-n`, name: "Puerta Norte · Studio", x: 0, z: -110, dwellSec: 2.0 },
        { id: `${c.id}-stop-e`, name: "Puerta Este · AI", x: 110, z: 0, dwellSec: 2.0 },
        { id: `${c.id}-stop-s`, name: "Puerta Sur · Innova", x: 0, z: 110, dwellSec: 2.0 },
        { id: `${c.id}-stop-w`, name: "Puerta Oeste · Numbers", x: -110, z: 0, dwellSec: 2.0 },
      ];
      if (
        Math.hypot(c.x - sx, c.z - sz) > 0.25 ||
        c.behavior.waypoints.length !== rotated.length ||
        Math.hypot(
          (c.behavior.waypoints[0]?.[0] ?? 0) - sx,
          (c.behavior.waypoints[0]?.[1] ?? 0) - sz,
        ) > 0.25
      ) {
        c.x = sx;
        c.z = sz;
        c.yaw = yaw;
        c.behavior = { ...c.behavior, waypoints: rotated, stops: newStops };
        changed = true;
      }
      continue;
    }

    if (c.id === "c-mvsrthgc-5fc49b") {
      const linearName = "Estación GitHub";
      const linearDesc =
        "Estación orbital GitHub · Repositorios, issues, PRs y commits reales del equipo (solo Workers y Admins).";
      if (c.name !== linearName || c.description !== linearDesc) {
        c.name = linearName;
        c.description = linearDesc;
        changed = true;
      }
    }

    const slot = radialSlotById.get(c.id);
    const angleRad = slot
      ? (slot.angleDeg * Math.PI) / 180
      : (((h % 3600) / 3600) * Math.PI * 2);
    const desiredR = slot ? slot.targetR : 166;
    const fpR = estimateRadius(c);

    // Keep exact radial azimuth while ensuring generous inland clearance from coastline bays
    let placedR = desiredR;
    let tx = round1(Math.cos(angleRad) * placedR);
    let tz = round1(Math.sin(angleRad) * placedR);
    const minMargin = Math.max(8, fpR + 5.5);
    while (placedR > 122 && getIslandInlandMargin(tx, tz) < minMargin) {
      placedR -= 2;
      tx = round1(Math.cos(angleRad) * placedR);
      tz = round1(Math.sin(angleRad) * placedR);
    }

    const inwardYaw = Number(Math.atan2(-tx, -tz).toFixed(3));

    if (bType === "fly_circle" && c.behavior?.type === "fly_circle") {
      const orbitR = Math.min(18, Math.max(10, c.behavior.radius || 14));
      if (
        Math.hypot(c.x - tx, c.z - tz) > 0.25 ||
        Math.hypot((c.behavior.centerX ?? 0) - tx, (c.behavior.centerZ ?? 0) - tz) > 0.25
      ) {
        c.x = tx;
        c.z = tz;
        c.behavior = { ...c.behavior, centerX: tx, centerZ: tz, radius: orbitR };
        changed = true;
      }
      continue;
    }

    if (
      Math.hypot(c.x - tx, c.z - tz) > 0.25 ||
      Math.abs((c.yaw || 0) - inwardYaw) > 0.05
    ) {
      c.x = tx;
      c.z = tz;
      c.yaw = inwardYaw;
      if (c.behavior?.type === "landmark") {
        c.behavior = { ...c.behavior, facingYaw: inwardYaw };
      }
      changed = true;
    }
  }

  // 4. Clean Architectural Concentric & Radial Campus Network:
  //    - Plaza Ring (r = 14.5m) around the Central Emerald Fountain
  //    - Projects Promenade Ring (r = 63.5m) linking the 8 illuminated project plots
  //    - Outer Orbital Tech Boulevard (r = 110m) separating campus from outer tech ring
  //    - Outer Horizon Promenade Ring (r = 148m) dividing Inner Tech Ring (128m) & Outer Culture Ring (166m)
  //    - 4 Cardinal Inner Avenues (Fountain -> Pillars) + 4 Cardinal Radial Spokes (Pillars -> Horizon Ring)
  const makeCirclePts = (radius: number, count: number): [number, number][] =>
    Array.from({ length: count }, (_, i) => {
      const a = (i / count) * Math.PI * 2;
      return [round1(Math.cos(a) * radius), round1(Math.sin(a) * radius)] as [number, number];
    });

  const vaxurCorePaths: WorldPath[] = [
    {
      id: "path-outer-ring",
      kind: "road",
      points: VAXUR_OUTER_RING_ROAD_POINTS.map(([x, z]) => [x, z] as [number, number]),
      closed: true,
    },
    {
      id: "vaxur-horizon-ring",
      kind: "cobblestone",
      points: makeCirclePts(148, 32),
      closed: true,
    },
    {
      id: "vaxur-projects-ring",
      kind: "cobblestone",
      points: makeCirclePts(63.5, 24),
      closed: true,
    },
    {
      id: "vaxur-plaza-ring",
      kind: "cobblestone",
      points: makeCirclePts(14.5, 16),
      closed: true,
    },
    {
      id: "vaxur-avenue-studio",
      kind: "cobblestone",
      points: [
        [0, -14.5],
        [0, -27.5],
      ],
    },
    {
      id: "vaxur-avenue-ai",
      kind: "cobblestone",
      points: [
        [14.5, 0],
        [27.5, 0],
      ],
    },
    {
      id: "vaxur-avenue-innova",
      kind: "cobblestone",
      points: [
        [0, 14.5],
        [0, 27.5],
      ],
    },
    {
      id: "vaxur-avenue-numbers",
      kind: "cobblestone",
      points: [
        [-14.5, 0],
        [-27.5, 0],
      ],
    },
    {
      id: "vaxur-avenue-meet",
      kind: "cobblestone",
      points: [
        [10.3, -10.3],
        [31.5, -31.5],
      ],
    },
    {
      id: "vaxur-spoke-n",
      kind: "cobblestone",
      points: [
        [0, -47],
        [0, -148],
      ],
    },
    {
      id: "vaxur-spoke-e",
      kind: "cobblestone",
      points: [
        [47, 0],
        [148, 0],
      ],
    },
    {
      id: "vaxur-spoke-s",
      kind: "cobblestone",
      points: [
        [0, 47],
        [0, 148],
      ],
    },
    {
      id: "vaxur-spoke-w",
      kind: "cobblestone",
      points: [
        [-47, 0],
        [-148, 0],
      ],
    },
  ];

  if (JSON.stringify(state.paths) !== JSON.stringify(vaxurCorePaths)) {
    state.paths.length = 0;
    state.paths.push(...vaxurCorePaths);
    changed = true;
  }

  // 5. Clean Obsidian Campus Props (symmetrical plaza benches + emerald lamps; remove country ponds/flowers)
  const vaxurCoreProps: WorldProp[] = [
    { id: "prop-vaxur-bench-ne", kind: "bench", x: 11.4, z: -11.4, yaw: -2.356, label: "Banco Plaza Norte-Este" },
    { id: "prop-vaxur-bench-nw", kind: "bench", x: -11.4, z: -11.4, yaw: 2.356, label: "Banco Plaza Norte-Oeste" },
    { id: "prop-vaxur-bench-se", kind: "bench", x: 11.4, z: 11.4, yaw: -0.785, label: "Banco Plaza Sur-Este" },
    { id: "prop-vaxur-bench-sw", kind: "bench", x: -11.4, z: 11.4, yaw: 0.785, label: "Banco Plaza Sur-Oeste" },
    { id: "prop-vaxur-lamp-n", kind: "lamp_post", x: -3.6, z: -21.5, yaw: 0 },
    { id: "prop-vaxur-lamp-e", kind: "lamp_post", x: 21.5, z: -3.6, yaw: -Math.PI / 2 },
    { id: "prop-vaxur-lamp-s", kind: "lamp_post", x: 3.6, z: 21.5, yaw: Math.PI },
    { id: "prop-vaxur-lamp-w", kind: "lamp_post", x: -21.5, z: 3.6, yaw: Math.PI / 2 },
  ];

  if (JSON.stringify(state.props) !== JSON.stringify(vaxurCoreProps)) {
    state.props.length = 0;
    state.props.push(...vaxurCoreProps);
    changed = true;
  }

  // 6. Clean Architectural Obsidian Stone Plazas beneath Fountain, 4 Pillars, Meeting Hall, and 8 Project Plots
  const vaxurCoreZones: WorldTerrainZone[] = [
    { id: "zone-vaxur-fountain-plaza", biome: "stone_plaza", x: 0, z: 0, radius: 18.0, intensity: 0.94 },
    { id: "zone-vaxur-studio-pad", biome: "stone_plaza", x: 0, z: -36, radius: 12.0, intensity: 0.88 },
    { id: "zone-vaxur-ai-pad", biome: "stone_plaza", x: 36, z: 0, radius: 12.0, intensity: 0.88 },
    { id: "zone-vaxur-innova-pad", biome: "stone_plaza", x: 0, z: 36, radius: 12.0, intensity: 0.88 },
    { id: "zone-vaxur-numbers-pad", biome: "stone_plaza", x: -36, z: 0, radius: 12.0, intensity: 0.88 },
    { id: "zone-vaxur-meet-pad", biome: "stone_plaza", x: 42, z: -42, radius: 16.5, intensity: 0.92 },
    ...VAXUR_PROJECT_PLOTS.map((p) => ({
      id: `zone-vaxur-plot-${p.slot}`,
      biome: "stone_plaza" as const,
      x: p.x,
      z: p.z,
      radius: 8.5,
      intensity: 0.84,
    })),
  ];

  if (JSON.stringify(state.terrainZones) !== JSON.stringify(vaxurCoreZones)) {
    state.terrainZones.length = 0;
    state.terrainZones.push(...vaxurCoreZones);
    changed = true;
  }

  // 7. ZERO Fake NPCs: clear ALL villagers so ONLY real live players connected to the server appear!
  if (state.villagers.length > 0) {
    state.villagers.length = 0;
    changed = true;
  }

  return changed;
}
