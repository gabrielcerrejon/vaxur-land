// Articulated Voxel Player Avatar Rig, Appearance Schema/Storage, and Multiplayer Remote Avatar Manager.

import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { Vox, buildVoxelMesh } from "./vox.js";

export const AVATAR_STORAGE_KEY = "geminisland_avatar_v1";

export const AVATAR_OPTIONS = Object.freeze({
  // Matte sculptural ceramic base finishes (default pure white like IMG_3475)
  skinColors: Object.freeze([
    "#f4f5f7", // blanco cerámica (base clásica)
    "#efeae2", // marfil cálido
    "#dcdfe4", // gris perla
    "#2b2e35", // grafito mate
  ]),
  // Sculptural hair & headband styles (default "none" = pure smooth ceramic head)
  hairStyles: Object.freeze([
    "none",
    "short_crop",
    "side_part",
    "quiff",
    "curly",
    "bob",
    "long_waves",
    "sleek_bun",
    "ponytail",
    "headband",
  ]),
  hairColors: Object.freeze([
    "#181a20", // negro obsidiana
    "#3d2b20", // castaño oscuro
    "#6b442a", // castaño cálido
    "#b88746", // rubio dorado
    "#7c2d23", // cobrizo
    "#cbd5e1", // plata
    "#1e3a5f", // azul marino
    "#6e2230", // burdeos
    "#d6cfc2", // marfil
    "#c99a3b", // dorado
  ]),
  // Caps, hats & corporate head complements
  hatStyles: Object.freeze([
    "none",
    "cap",
    "cap_back",
    "beanie",
    "beret",
    "fedora",
    "visor",
    "headphones",
    "headset",
    "earrings",
  ]),
  hatColors: Object.freeze([
    "#181a20", // negro mate
    "#f8fafc", // blanco perla
    "#1e293b", // azul marino
    "#374151", // grafito
    "#059669", // esmeralda VAXUR
    "#ff1e8e", // rosa VAXUR
    "#6e2230", // burdeos
    "#a87e52", // camel
    "#c99a3b", // dorado
    "#d4d4d8", // plata / perla
  ]),
  // Executive eyewear (no cartoon faces — pure sculptural frames)
  eyeStyles: Object.freeze([
    "none",
    "round",
    "executive",
    "cat_eye",
    "shades",
  ]),
  // Corporate neckwear & carried executive accessories (all color-customizable)
  accessories: Object.freeze([
    "none",
    "tie",
    "bowtie",
    "silk_scarf",
    "pearls",
    "lanyard",
    "briefcase",
    "tote_bag",
  ]),
  accessoryColors: Object.freeze([
    "#00a8e8", // azul corporativo (IMG_3476)
    "#1e3a8a", // azul marino
    "#181a20", // negro
    "#8f1d2c", // burdeos
    "#0f6b5e", // esmeralda oscuro
    "#c99a3b", // dorado
    "#e5e7eb", // perla / plata
    "#be185d", // frambuesa elegante
    "#5b3a8c", // ciruela
    "#9a5b32", // cuero cognac
    "#f8fafc", // blanco
  ]),
  // Formal & corporate tops (IMG_3476–IMG_3479 + female executive options)
  topStyles: Object.freeze([
    "none",
    "suit",
    "shirt",
    "sweater",
    "blazer_fem",
    "turtleneck",
    "vest",
    "blouse",
  ]),
  topColors: Object.freeze([
    "#1e2633", // marino ejecutivo (IMG_3477)
    "#181a20", // negro obsidiana
    "#334155", // gris antracita
    "#cfe4f7", // celeste camisa (IMG_3478)
    "#f8fafc", // blanco puro
    "#c83b32", // rojo minimal (IMG_3479)
    "#2c4a70", // azul pizarra
    "#6e2230", // burdeos
    "#1e463a", // verde bosque
    "#d6cfc2", // beige piedra
    "#a87e52", // camel
    "#d6a5b0", // rosa empolvado
  ]),
  // Formal bottoms (trousers + female executive skirts)
  bottomStyles: Object.freeze([
    "none",
    "trousers",
    "pencil_skirt",
    "midi_skirt",
  ]),
  bottomColors: Object.freeze([
    "#1e2633", // marino ejecutivo
    "#181a20", // negro sastre
    "#374151", // gris antracita (IMG_3479)
    "#525a66", // gris medio
    "#bcae96", // beige sastre
    "#4a372a", // marrón expreso
    "#5c1f2b", // burdeos
    "#2a3f38", // verde oscuro
    "#eceae4", // marfil
  ]),
  // Formal polished shoes ("none" = pure white ceramic feet)
  shoeColors: Object.freeze([
    "none",
    "#14161a", // negro charol (IMG_3477 / IMG_3478)
    "#4a2c1d", // marrón cuero
    "#5c1d28", // burdeos
    "#1f2d42", // marino
    "#c8baa6", // nude / beige
    "#f4f5f7", // blanco
  ]),
  // Body silhouette gender (subtle sculptural proportions)
  bodyGenders: Object.freeze(["neutral", "male", "female"]),
});

export const AVATAR_LABELS = Object.freeze({
  none: "Ninguno",
  neutral: "Neutro",
  male: "Masculino",
  female: "Femenino",
  // Hair / Headband
  short_crop: "Corto",
  side_part: "Clásico",
  quiff: "Tupé",
  curly: "Rizado",
  bob: "Media melena",
  long_waves: "Melena larga",
  sleek_bun: "Moño",
  ponytail: "Coleta",
  headband: "Diadema",
  // Caps, hats & head complements
  cap: "Gorra",
  cap_back: "Gorra atrás",
  beanie: "Gorro",
  beret: "Boina",
  fedora: "Sombrero",
  visor: "Visera",
  headphones: "Cascos",
  headset: "Auricular Pro",
  earrings: "Pendientes",
  // Eyewear
  round: "Redondas",
  executive: "Ejecutivas",
  cat_eye: "Cat-Eye",
  shades: "Sol minimal",
  // Corporate accessories
  tie: "Corbata",
  bowtie: "Pajarita",
  silk_scarf: "Pañuelo seda",
  pearls: "Collar perlas",
  lanyard: "Acreditación",
  briefcase: "Maletín",
  tote_bag: "Bolso tote",
  // Tops
  suit: "Traje",
  shirt: "Camisa",
  sweater: "Jersey",
  blazer_fem: "Blazer fem.",
  turtleneck: "Cuello alto",
  vest: "Chaleco",
  blouse: "Blusa",
  // Bottoms
  trousers: "Pantalón",
  pencil_skirt: "Falda lápiz",
  midi_skirt: "Falda midi",
});

function sanitizeName(val) {
  if (typeof val !== "string") return "";
  return val.replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 24);
}

function sanitizeHex(val, fallbackList, fallbackIndex = 0, { allowNone = false, strictList = false } = {}) {
  if (typeof val === "string") {
    const clean = val.replace(/[\u0000-\u001f\u007f]/g, "").trim().toLowerCase();
    if (allowNone && clean === "none") return "none";
    let hex = null;
    if (/^#[0-9a-f]{6}$/.test(clean)) hex = clean;
    else if (/^#[0-9a-f]{3}$/.test(clean)) {
      hex = `#${clean[1]}${clean[1]}${clean[2]}${clean[2]}${clean[3]}${clean[3]}`;
    }
    if (hex) {
      if (!strictList || fallbackList.includes(hex)) return hex;
    }
  }
  return fallbackList[fallbackIndex % fallbackList.length];
}

function sanitizeEnum(val, allowed, fallbackIndex = 0, legacyMap = null) {
  if (typeof val === "string") {
    if (allowed.includes(val)) return val;
    if (legacyMap && legacyMap[val] && allowed.includes(legacyMap[val])) {
      return legacyMap[val];
    }
  }
  return allowed[fallbackIndex % allowed.length];
}

const LEGACY_TOP_MAP = {
  hoodie: "sweater",
  tee: "none",
  jacket: "suit",
  blazer: "blazer_fem",
  overalls: "vest",
  striped: "shirt",
  tunic: "blouse",
};

const LEGACY_BOTTOM_MAP = {
  jeans: "trousers",
  shorts: "none",
  cuffed: "trousers",
  skirt: "pencil_skirt",
  cargo: "trousers",
};

const LEGACY_EYE_MAP = {
  classic: "none",
  happy: "none",
  wink: "none",
  glasses: "executive",
  glasses_round: "round",
  glasses_cat: "cat_eye",
  visor: "shades",
  starry: "none",
};

const LEGACY_ACC_MAP = {
  scarf: "silk_scarf",
  backpack: "briefcase",
  cape: "none",
  wings: "none",
  guitar: "none",
  jetpack: "none",
};

const LEGACY_HAT_MAP = {
  cowboy: "fedora",
  sunhat: "fedora",
  hard_hat: "cap",
};

const LEGACY_HAIR_MAP = {
  short: "short_crop",
  spiky: "quiff",
  parted: "side_part",
  long: "long_waves",
  curly: "curly",
  mohawk: "quiff",
  buns: "sleek_bun",
};

function clampBodyMetric(val, min, max, fallback = 1.0) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.round(Math.max(min, Math.min(max, n)) * 100) / 100;
}

export function sanitizeAppearance(raw) {
  const src = raw && typeof raw === "object" ? raw : {};
  return {
    name: sanitizeName(src.name),
    // Keep figurine base in curated sculptural ceramic finishes (auto-migrates legacy voxel peach skins to pure white)
    skin: sanitizeHex(src.skin, AVATAR_OPTIONS.skinColors, 0, { strictList: true }),
    hairStyle: sanitizeEnum(src.hairStyle, AVATAR_OPTIONS.hairStyles, 0, LEGACY_HAIR_MAP),
    hairColor: sanitizeHex(src.hairColor, AVATAR_OPTIONS.hairColors, 0),
    hatStyle: sanitizeEnum(src.hatStyle, AVATAR_OPTIONS.hatStyles, 0, LEGACY_HAT_MAP),
    hatColor: sanitizeHex(src.hatColor, AVATAR_OPTIONS.hatColors, 0),
    eyeStyle: sanitizeEnum(src.eyeStyle, AVATAR_OPTIONS.eyeStyles, 0, LEGACY_EYE_MAP),
    accessory: sanitizeEnum(src.accessory, AVATAR_OPTIONS.accessories, 1, LEGACY_ACC_MAP),
    accessoryColor: sanitizeHex(src.accessoryColor, AVATAR_OPTIONS.accessoryColors, 0),
    topStyle: sanitizeEnum(src.topStyle, AVATAR_OPTIONS.topStyles, 0, LEGACY_TOP_MAP),
    topColor: sanitizeHex(src.topColor, AVATAR_OPTIONS.topColors, 0),
    bottomStyle: sanitizeEnum(src.bottomStyle, AVATAR_OPTIONS.bottomStyles, 0, LEGACY_BOTTOM_MAP),
    bottomColor: sanitizeHex(src.bottomColor, AVATAR_OPTIONS.bottomColors, 0),
    shoeColor: sanitizeHex(src.shoeColor, AVATAR_OPTIONS.shoeColors, 0, { allowNone: true }),
    bodyGender: sanitizeEnum(src.bodyGender, AVATAR_OPTIONS.bodyGenders, 0),
    bodyHeight: clampBodyMetric(src.bodyHeight, 0.84, 1.16, 1.0),
    bodyBuild: clampBodyMetric(src.bodyBuild, 0.82, 1.28, 1.0),
  };
}

function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

// Curated corporate & studio presets (unisex, male & female executive) for tasteful Randomize
const CORPORATE_PRESETS = [
  // Executive navy suit + tie + black shoes + side part
  { topStyle: "suit", topColor: "#1e2633", bottomStyle: "trousers", bottomColor: "#1e2633", shoeColor: "#14161a", accessory: "tie", accessoryColor: "#1e3a8a", eyeStyle: "none", hairStyle: "side_part", hairColor: "#181a20", hatStyle: "none" },
  // Tech lead: turtleneck + trousers + minimalist cap + short crop
  { topStyle: "turtleneck", topColor: "#181a20", bottomStyle: "trousers", bottomColor: "#374151", shoeColor: "#14161a", accessory: "lanyard", accessoryColor: "#059669", eyeStyle: "none", hairStyle: "short_crop", hairColor: "#3d2b20", hatStyle: "cap", hatColor: "#181a20" },
  // Light blue dress shirt + tie + dark trousers + quiff
  { topStyle: "shirt", topColor: "#cfe4f7", bottomStyle: "trousers", bottomColor: "#1e2633", shoeColor: "#14161a", accessory: "tie", accessoryColor: "#1e3a8a", eyeStyle: "executive", hairStyle: "quiff", hairColor: "#3d2b20", hatStyle: "none" },
  // Minimal studio creative: sweater + trousers + beanie + headphones
  { topStyle: "sweater", topColor: "#c83b32", bottomStyle: "trousers", bottomColor: "#374151", shoeColor: "#14161a", accessory: "none", accessoryColor: "#181a20", eyeStyle: "round", hairStyle: "short_crop", hairColor: "#181a20", hatStyle: "beanie", hatColor: "#181a20" },
  // Female executive: tailored blazer + pencil skirt + pearls + sleek bun + earrings
  { topStyle: "blazer_fem", topColor: "#181a20", bottomStyle: "pencil_skirt", bottomColor: "#18181b", shoeColor: "#14161a", accessory: "pearls", accessoryColor: "#f8fafc", eyeStyle: "cat_eye", hairStyle: "sleek_bun", hairColor: "#3d2b20", hatStyle: "earrings", hatColor: "#c99a3b" },
  // Female corporate: blouse + midi skirt + silk scarf + bob + beret
  { topStyle: "blouse", topColor: "#f8fafc", bottomStyle: "midi_skirt", bottomColor: "#5c1f2b", shoeColor: "#5c1d28", accessory: "silk_scarf", accessoryColor: "#8f1d2c", eyeStyle: "none", hairStyle: "bob", hairColor: "#181a20", hatStyle: "beret", hatColor: "#6e2230" },
  // Modern architect: black turtleneck + trousers + round glasses + briefcase + fedora
  { topStyle: "turtleneck", topColor: "#181a20", bottomStyle: "trousers", bottomColor: "#374151", shoeColor: "#14161a", accessory: "briefcase", accessoryColor: "#9a5b32", eyeStyle: "round", hairStyle: "side_part", hairColor: "#cbd5e1", hatStyle: "fedora", hatColor: "#1e293b" },
  // Corporate waistcoat + lanyard + headphones + curly
  { topStyle: "vest", topColor: "#334155", bottomStyle: "trousers", bottomColor: "#181a20", shoeColor: "#4a2c1d", accessory: "lanyard", accessoryColor: "#0f6b5e", eyeStyle: "none", hairStyle: "curly", hairColor: "#3d2b20", hatStyle: "headphones", hatColor: "#181a20" },
  // Female modern studio: blouse + trousers + ponytail + emerald cap + tote
  { topStyle: "blouse", topColor: "#f8fafc", bottomStyle: "trousers", bottomColor: "#1e2633", shoeColor: "#14161a", accessory: "tote_bag", accessoryColor: "#9a5b32", eyeStyle: "none", hairStyle: "ponytail", hairColor: "#6b442a", hatStyle: "cap", hatColor: "#059669" },
  // Pure minimalist ceramic figurine + blue tie
  { topStyle: "none", topColor: "#1e2633", bottomStyle: "none", bottomColor: "#1e2633", shoeColor: "none", accessory: "tie", accessoryColor: "#00a8e8", eyeStyle: "none", hairStyle: "none", hatStyle: "none" },
];

export function randomizeAppearance(keepName = true, currentName = "") {
  const preset = pickRandom(CORPORATE_PRESETS);
  return sanitizeAppearance({
    name: keepName ? sanitizeName(currentName) : "",
    skin: "#f4f5f7",
    hairStyle: preset.hairStyle || "none",
    hairColor: preset.hairColor || pickRandom(AVATAR_OPTIONS.hairColors),
    hatStyle: preset.hatStyle || "none",
    hatColor: preset.hatColor || pickRandom(AVATAR_OPTIONS.hatColors),
    eyeStyle: preset.eyeStyle || "none",
    accessory: preset.accessory || "none",
    accessoryColor: preset.accessoryColor || pickRandom(AVATAR_OPTIONS.accessoryColors),
    topStyle: preset.topStyle || "none",
    topColor: preset.topColor || pickRandom(AVATAR_OPTIONS.topColors),
    bottomStyle: preset.bottomStyle || "none",
    bottomColor: preset.bottomColor || pickRandom(AVATAR_OPTIONS.bottomColors),
    shoeColor: preset.shoeColor ?? "none",
  });
}

export function appearanceSignature(appearance) {
  const a = sanitizeAppearance(appearance);
  return [
    a.skin,
    a.hairStyle,
    a.hairColor,
    a.hatStyle,
    a.hatColor,
    a.eyeStyle,
    a.accessory,
    a.accessoryColor,
    a.topStyle,
    a.topColor,
    a.bottomStyle,
    a.bottomColor,
    a.shoeColor,
    a.bodyGender,
    a.bodyHeight,
    a.bodyBuild,
  ].join("|");
}

export function saveAppearance(appearance) {
  const clean = sanitizeAppearance(appearance);
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(AVATAR_STORAGE_KEY, JSON.stringify(clean));
    }
  } catch {
    // Ignore storage quota or private mode failures
  }
  return clean;
}

export function loadSavedAppearance() {
  try {
    if (typeof localStorage !== "undefined") {
      const raw = localStorage.getItem(AVATAR_STORAGE_KEY);
      if (raw) {
        return sanitizeAppearance(JSON.parse(raw));
      }
    }
  } catch {
    // Fall through to fresh randomized profile
  }
  const fresh = randomizeAppearance(false, "");
  saveAppearance(fresh);
  return fresh;
}

// ---------------- Hex Color Helpers ----------------

function hexToRgb(hex) {
  const h = hex.startsWith("#") ? hex.slice(1) : hex;
  const n = parseInt(h, 16);
  if (Number.isNaN(n)) return [220, 210, 200];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToHex(r, g, b) {
  const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)));
  return (
    "#" +
    ((1 << 24) | (clamp(r) << 16) | (clamp(g) << 8) | clamp(b))
      .toString(16)
      .slice(1)
  );
}

function shadeHex(hex, factor) {
  const [r, g, b] = hexToRgb(hex);
  return rgbToHex(r * factor, g * factor, b * factor);
}

function mixHex(hexA, hexB, t) {
  const [r1, g1, b1] = hexToRgb(hexA);
  const [r2, g2, b2] = hexToRgb(hexB);
  return rgbToHex(r1 + (r2 - r1) * t, g1 + (g2 - g1) * t, b1 + (b2 - b1) * t);
}

const FULL_COVER_HATS = new Set([
  "cap",
  "beanie",
  "sunhat",
  "wizard",
  "cowboy",
  "hard_hat",
  "beret",
]);

const TOP_CROWN_HATS = new Set(["crown", "party"]);

// ---------------- Micro-Voxel Sculpting ----------------

function sculptTorsoVox(a) {
  const v = new Vox(311);
  const top = a.topColor;
  const topDark = shadeHex(top, 0.82);
  const topLight = shadeHex(top, 1.14);
  const acc = a.accessoryColor;
  const accDark = shadeHex(acc, 0.8);
  const accLight = shadeHex(acc, 1.16);
  const skinNeck = shadeHex(a.skin, 0.92);
  const bottom = a.bottomColor;

  // Base torso block: x[-4..4], y[0..10], z[-2..3] (chest faces +Z)
  v.box(-4, 0, -2, 4, 10, 3, top);
  // Subtle side/hem shading
  v.box(-4, 0, -2, 4, 1, 3, topDark);

  // Top-specific tailoring (front chest details kept flush at z <= 3 for clean FP downward sightlines)
  if (a.topStyle === "tee") {
    // Crew-neck collar + skin collarbone peek
    v.box(-2, 9, 1, 2, 10, 3, shadeHex(top, 0.88));
    v.box(-1, 9, 2, 1, 10, 3, skinNeck);
  } else if (a.topStyle === "hoodie") {
    // Kangaroo front pocket + drawstrings (flush z <= 3) + cozy rolled back hood (y <= 10)
    v.box(-3, 1, 2, 3, 4, 3, topDark);
    v.put(-3, 3, 2, top);
    v.put(2, 3, 2, top);
    v.box(-2, 6, 2, -1, 9, 3, "#fcfaf5");
    v.box(1, 6, 2, 2, 9, 3, "#fcfaf5");
    v.box(-3, 8, -4, 3, 10, -1, topDark);
    v.box(-2, 9, -3, 2, 10, -1, topLight);
  } else if (a.topStyle === "jacket") {
    // Inner cream tee + zip placket + lapels (flush z <= 3)
    v.box(-2, 1, 2, 2, 10, 3, "#f7f3e8");
    v.box(-4, 0, 2, -1, 10, 3, top);
    v.box(1, 0, 2, 4, 10, 3, top);
    v.box(-2, 6, 2, -1, 10, 3, topDark);
    v.box(1, 6, 2, 2, 10, 3, topDark);
    v.box(0, 1, 2, 1, 9, 3, "#b4c0cc");
  } else if (a.topStyle === "overalls") {
    // Undershirt uses topColor; overalls bib/straps/waist match bottomColor seamlessly into legs!
    const shirtUnder =
      top.toLowerCase() === bottom.toLowerCase() ? "#fcfaf5" : top;
    const bibDark = shadeHex(bottom, 0.82);
    v.box(-4, 4, -2, 4, 10, 3, shirtUnder);
    v.box(-4, 0, -2, 4, 4, 3, bottom);
    // Front bib + pocket + straps + brass buttons (flush z <= 3)
    v.box(-3, 4, 2, 3, 8, 3, bottom);
    v.box(-2, 4, 2, 2, 6, 3, bibDark);
    v.box(-3, 7, -2, -2, 10, 3, bottom);
    v.box(2, 7, -2, 3, 10, 3, bottom);
    v.box(-3, 4, -3, -2, 10, -2, bottom);
    v.box(2, 4, -3, 3, 10, -2, bottom);
    v.put(-3, 7, 2, "#f4c44e");
    v.put(2, 7, 2, "#f4c44e");
  } else if (a.topStyle === "striped") {
    const stripeAlt = top === "#fcfaf5" ? "#2f5696" : "#fcfaf5";
    for (let y = 1; y < 9; y += 2) {
      v.box(-4, y, -2, 4, y + 1, 3, stripeAlt);
    }
    v.box(-2, 9, 1, 2, 10, 3, topDark);
  } else if (a.topStyle === "suit") {
    // Crisp white dress shirt V-front + necktie + blazer lapels + pocket square (flush z <= 3)
    v.box(-2, 3, 2, 2, 10, 3, "#fcfaf5");
    const tieCol = a.accessory === "bowtie" ? acc : "#be3438";
    v.box(-1, 3, 2, 1, 9, 3, tieCol);
    v.box(-4, 0, 2, -2, 10, 3, top);
    v.box(2, 0, 2, 4, 10, 3, top);
    v.box(-2, 0, 2, 2, 3, 3, top);
    v.box(-3, 5, 2, -2, 10, 3, topDark);
    v.box(2, 5, 2, 3, 10, 3, topDark);
    v.put(2, 7, 2, "#fcfaf5");
  } else if (a.topStyle === "tunic") {
    // Belted adventurer tunic + gold buckle + V-collar trim (flush z <= 3)
    v.box(-2, 8, 2, 2, 10, 3, topLight);
    v.box(-1, 7, 2, 1, 10, 3, skinNeck);
    v.box(-4, 2, -3, 4, 4, 3, "#5c3b22");
    v.box(-1, 2, 2, 1, 4, 3, "#f4c44e");
  }

  // Pleated skirt waist flare so skirt looks seamless across hip joint
  if (a.bottomStyle === "skirt") {
    v.box(-4, -1, -2, 4, 1, 3, bottom);
  }

  // Accessories (front chest harness/straps/ties kept flush at z <= 3)
  if (a.accessory === "backpack") {
    v.box(-3, 2, -6, 3, 9, -2, acc);
    v.box(-3, 6, -6, 3, 9, -2, accLight);
    v.box(-2, 2, -7, 2, 5, -6, accDark);
    v.put(0, 6, -6, "#f4c44e");
    // Shoulder straps
    v.box(-4, 4, 2, -3, 10, 3, accDark);
    v.box(3, 4, 2, 4, 10, 3, accDark);
    v.box(-4, 9, -3, -3, 10, 3, accDark);
    v.box(3, 9, -3, 4, 10, 3, accDark);
  } else if (a.accessory === "cape") {
    v.box(-4, 9, -3, 4, 10, 3, accDark);
    v.box(-4, 3, -4, 4, 9, -2, acc);
    v.box(-5, -4, -4, 5, 3, -2, acc);
    v.box(-5, -4, -4, 5, -3, -2, accLight);
  } else if (a.accessory === "wings") {
    const featherInner = "#fcfaf5";
    // Right wing (-X) & Left wing (+X)
    for (const dir of [-1, 1]) {
      const bx = (x0, x1) => (dir === 1 ? [x0, x1] : [-x1, -x0]);
      {
        const [x0, x1] = bx(2, 5);
        v.box(x0, 4, -4, x1, 9, -2, featherInner);
      }
      {
        const [x0, x1] = bx(5, 8);
        v.box(x0, 5, -4, x1, 10, -3, acc);
        v.box(x0, 3, -4, x1 - dir, 5, -3, featherInner);
      }
      {
        const [x0, x1] = bx(8, 10);
        v.box(x0, 6, -4, x1, 11, -3, accLight);
      }
    }
  } else if (a.accessory === "scarf") {
    v.box(-4, 8, -3, 4, 10, 3, acc);
    v.box(-4, 9, -3, 4, 10, 3, accLight);
    // Hanging knit tail on front left chest (flush z <= 3)
    v.box(1, 3, 2, 3, 9, 3, acc);
    v.box(1, 3, 2, 3, 4, 3, accLight);
  } else if (a.accessory === "bowtie") {
    v.box(-3, 8, 2, -1, 10, 3, acc);
    v.box(1, 8, 2, 3, 10, 3, acc);
    v.box(-1, 8, 2, 1, 9, 3, accDark);
  } else if (a.accessory === "guitar") {
    // Diagonal strap across chest (flush z <= 3)
    for (let i = 0; i < 7; i++) {
      v.box(-3 + i, 3 + i, 2, -2 + i, 4 + i, 3, "#4a3121");
    }
    // Guitar body on back + angled neck
    v.roundedBox(-4, 1, -5, 2, 7, -2, 1.2, acc);
    v.box(-2, 3, -5, 0, 5, -4, "#1e2026");
    v.box(-1, 6, -4, 1, 9, -3, "#c9935b");
    v.box(0, 8, -4, 3, 11, -3, "#8f5e36");
    v.box(1, 10, -4, 3, 12, -3, accDark);
  } else if (a.accessory === "jetpack") {
    // Twin cylinders + center core + glowing thruster nozzles
    v.box(-4, 3, -6, -1, 9, -2, acc);
    v.box(1, 3, -6, 4, 9, -2, acc);
    v.box(-1, 4, -5, 1, 8, -2, "#b4c0cc");
    v.box(-4, 7, -6, -1, 8, -2, "#d8e2eb");
    v.box(1, 7, -6, 4, 8, -2, "#d8e2eb");
    v.box(-3, 2, -5, -2, 3, -3, "#3b4048");
    v.box(2, 2, -5, 3, 3, -3, "#3b4048");
    v.box(-3, 1, -5, -2, 2, -3, "#ff7426", 1.25);
    v.box(2, 1, -5, 3, 2, -3, "#ff7426", 1.25);
    // Harness straps (flush z <= 3)
    v.box(-4, 4, 2, -3, 10, 3, "#3b4048");
    v.box(3, 4, 2, 4, 10, 3, "#3b4048");
  }

  return v;
}

function sculptHeadVox(a) {
  const v = new Vox(419);
  const skin = a.skin;
  const [sr, sg, sb] = hexToRgb(skin);
  const skinLum = (0.2126 * sr + 0.7152 * sg + 0.0722 * sb) / 255;
  const skinWarm = mixHex(skin, "#e86e62", skinLum < 0.36 ? 0.28 : 0.22);
  const hair = a.hairColor;
  const hairLight = shadeHex(hair, 1.14);
  const hairDark = shadeHex(hair, 0.82);
  const hat = a.hatColor;
  const hatDark = shadeHex(hat, 0.8);
  const hatLight = shadeHex(hat, 1.16);

  // 1. Neck post inside headPivot (y = -1..0) so hiding headPivot in FP hides neck cleanly with zero stump
  v.box(-2, -1, -2, 2, 0, 1, shadeHex(skin, 0.92));

  // Base 8x8x8 head skull: x[-4..4), y[0..8), z[-4..4) (faces +Z)
  v.box(-4, 0, -4, 4, 8, 4, skin);
  // Subtle voxel ears
  v.box(-5, 2, -1, -4, 5, 1, skinWarm);
  v.box(4, 2, -1, 5, 5, 1, skinWarm);

  // 2. Hair sculpting (runs BEFORE facial features and keeps front face x[-3..3), y[0..7) completely open!)
  const fullCover = FULL_COVER_HATS.has(a.hatStyle);
  const topCrownHat = TOP_CROWN_HATS.has(a.hatStyle);
  const hasHeadphones = a.hatStyle === "headphones";

  if (a.hairStyle !== "none") {
    const capTopY = fullCover ? 7 : 9;

    if (a.hairStyle === "mohawk") {
      // Shaved sides, bold central crest — never touches facial plane!
      v.box(-1, 3, -5, 1, 8, -4, hair);
      v.box(-1, 7, -4, 1, capTopY, 4, hair);
      if (!fullCover) {
        v.box(-1, 7, 3, 1, 9, 5, hairLight);
      }
      if (!fullCover && !topCrownHat && !hasHeadphones) {
        v.box(-1, 8, -4, 1, 12, 4, hair);
        v.box(-1, 11, -3, 1, 13, 3, hairLight);
      }
    } else {
      // Base hairline shell around back, crown & sides (front hairline sits at y >= 7)
      v.box(-4, 6, -5, 4, capTopY, 2, hair);
      v.box(-4, 7, 2, 4, capTopY, 4, hair);
      v.box(-5, 4, -4, -4, capTopY - 1, 2, hair);
      v.box(4, 4, -4, 5, capTopY - 1, 2, hair);
      v.box(-4, 2, -5, 4, 6, -4, hairDark);

      if (a.hairStyle === "short") {
        if (!fullCover) {
          v.box(-4, 8, -4, 4, 9, 4, hairLight);
          v.box(-3, 7, 3, 3, 8, 5, hair);
        }
      } else if (a.hairStyle === "spiky") {
        if (!fullCover) {
          v.box(-4, 7, 3, 4, 8, 5, hair);
          v.put(-3, 7, 5, hairLight);
          v.put(1, 7, 5, hairLight);
        }
        if (!fullCover && !topCrownHat) {
          v.box(-3, 8, -3, 3, 10, 3, hair);
          v.box(-3, 10, 1, -1, 11, 3, hairLight);
          v.box(1, 10, -1, 3, 11, 2, hairLight);
          v.box(-1, 10, -3, 1, 11, -1, hairLight);
        }
      } else if (a.hairStyle === "parted") {
        if (!fullCover) {
          v.box(-4, 7, 3, 1, 9, 5, hairLight);
          v.box(2, 7, 3, 4, 8, 5, hair);
          v.box(-4, 8, -4, 2, 10, 4, hairLight);
          v.box(2, 8, -4, 4, 9, 4, hair);
        }
      } else if (a.hairStyle === "long") {
        // Flowing back & side-framing locks (kept outside x[-3..3) so eyes & mouth stay 100% unobstructed)
        v.box(-4, -3, -5, 4, 6, -4, hair);
        v.box(-5, -2, -4, -4, 6, 3, hair);
        v.box(4, -2, -4, 5, 6, 3, hair);
        v.box(-5, -1, 1, -4, 6, 3, hairLight);
        v.box(4, -1, 1, 5, 6, 3, hairLight);
        if (!fullCover) {
          v.box(-4, 7, 3, 4, 8, 5, hair);
          v.box(-4, 8, -4, 4, 10, 4, hairLight);
        }
      } else if (a.hairStyle === "ponytail") {
        if (fullCover) {
          v.box(-1, 3, -6, 1, 5, -4, hat);
          v.box(-2, -1, -7, 2, 4, -5, hair);
          v.box(-1, -2, -7, 1, 0, -5, hairLight);
        } else {
          v.box(-3, 7, 3, 3, 8, 5, hair);
          v.box(-4, 8, -4, 4, 9, 4, hairLight);
          v.box(-1, 6, -6, 1, 8, -4, hat);
          v.box(-2, 1, -7, 2, 8, -5, hair);
          v.box(-1, 0, -7, 1, 2, -5, hairLight);
        }
      } else if (a.hairStyle === "buns") {
        if (fullCover || hasHeadphones) {
          v.box(-6, 1, -4, -4, 4, -1, hairLight);
          v.box(4, 1, -4, 6, 4, -1, hairLight);
        } else {
          v.box(-3, 7, 3, 3, 8, 5, hair);
          v.box(-4, 8, -4, 4, 9, 4, hair);
          v.box(-6, 7, -2, -3, 11, 1, hairLight);
          v.box(3, 7, -2, 6, 11, 1, hairLight);
        }
      } else if (a.hairStyle === "curly") {
        v.box(-5, 3, -5, 5, 7, -3, hair);
        v.box(-5, 4, -3, -4, 7, 3, hairLight);
        v.box(4, 4, -3, 5, 7, 3, hairLight);
        if (!fullCover) {
          v.box(-4, 7, 3, 4, 8, 5, hair);
          v.box(-5, 7, -5, 5, 10, 4, hair);
          v.box(-4, 10, -4, 4, 11, 3, hairLight);
        }
      } else if (a.hairStyle === "bob") {
        v.box(-5, 1, -4, -4, 7, 3, hair);
        v.box(4, 1, -4, 5, 7, 3, hair);
        v.box(-4, 1, -5, 4, 7, -4, hairDark);
        if (!fullCover) {
          v.box(-4, 7, 3, 4, 8, 5, hairLight);
          v.box(-4, 8, -4, 4, 10, 4, hairLight);
        }
      }
    }
  }

  // 3. Hats & Headgear (all sit cleanly at y >= 7 on the front so y[0..6] face stays clear)
  if (a.hatStyle === "cap") {
    v.box(-4, 7, -4, 4, 10, 4, hat);
    v.box(-3, 10, -3, 3, 11, 3, hatLight);
    v.box(-4, 7, 4, 4, 8, 7, hatDark);
    v.box(-1, 8, 4, 1, 9, 5, "#fcfaf5");
  } else if (a.hatStyle === "beanie") {
    v.box(-5, 7, -5, 5, 9, 5, hatDark);
    v.box(-4, 9, -4, 4, 11, 4, hat);
    v.box(-1, 11, -1, 1, 13, 1, "#fcfaf5");
  } else if (a.hatStyle === "sunhat") {
    v.cylinderAxis("y", 0, 0, 7, 8, 7.2, "#ead39c");
    v.cylinderAxis("y", 0, 0, 8, 10, 4.4, "#deb07c");
    v.cylinderAxis("y", 0, 0, 8, 9, 4.6, hat);
    v.cylinderAxis("y", 0, 0, 10, 11, 3.8, "#ead39c");
  } else if (a.hatStyle === "wizard") {
    v.cylinderAxis("y", 0, 0, 7, 8, 6.8, hatDark);
    v.cylinderAxis("y", 0, 0, 8, 9, 4.5, "#f4c44e");
    v.cone(0, 9, 16, 0, 4.2, 0.7, hat);
    v.box(-1, 15, -2, 1, 17, 0, hatLight);
  } else if (a.hatStyle === "crown") {
    const gold = "#f4c44e";
    const goldDark = "#c79428";
    v.box(-4, 8, -4, 4, 10, 4, gold);
    v.clear(-3, 9, -3, 3, 12, 3);
    for (const x of [-4, -1, 3]) {
      v.put(x, 10, 3, gold);
      v.put(x, 10, -4, gold);
    }
    for (const z of [-2, 1]) {
      v.put(-4, 10, z, gold);
      v.put(3, 10, z, gold);
    }
    v.box(-1, 8, 4, 1, 10, 5, hat);
    v.put(-3, 9, 4, goldDark);
    v.put(2, 9, 4, goldDark);
  } else if (a.hatStyle === "cowboy") {
    v.box(-7, 7, -6, 7, 8, 6, hat);
    v.box(-7, 8, -5, -6, 9, 5, hatLight);
    v.box(6, 8, -5, 7, 9, 5, hatLight);
    v.box(-4, 8, -4, 4, 9, 4, "#4a3121");
    v.box(-4, 9, -4, 4, 11, 4, hat);
    v.box(-4, 11, -3, -1, 12, 3, hatLight);
    v.box(1, 11, -3, 4, 12, 3, hatLight);
  } else if (a.hatStyle === "headphones") {
    v.box(-5, 8, -1, 5, 10, 1, "#2d323b");
    v.box(-6, 4, -1, -5, 9, 1, "#2d323b");
    v.box(5, 4, -1, 6, 9, 1, "#2d323b");
    v.box(-7, 1, -2, -5, 6, 2, hat);
    v.box(5, 1, -2, 7, 6, 2, hat);
    v.box(-7, 2, -1, -6, 5, 1, hatLight);
    v.box(6, 2, -1, 7, 5, 1, hatLight);
  } else if (a.hatStyle === "hard_hat") {
    v.box(-5, 7, -5, 5, 9, 5, hat);
    v.box(-4, 9, -4, 4, 11, 4, hatLight);
    v.box(-1, 9, -4, 1, 12, 5, hat);
    v.box(-4, 7, 5, 4, 8, 6, hatDark);
    v.box(-1, 8, 4, 1, 10, 6, "#ffe29a", 0.9);
  } else if (a.hatStyle === "sprout") {
    const baseY = a.hairStyle === "none" ? 8 : 9;
    v.box(0, baseY, 0, 1, baseY + 4, 1, "#3e853b");
    v.box(1, baseY + 3, 0, 4, baseY + 5, 1, "#78c86c");
    v.box(-3, baseY + 2, 0, 0, baseY + 4, 1, "#58ad52");
  } else if (a.hatStyle === "party") {
    v.cone(0, 8, 15, 0, 3.2, 0.6, hat);
    v.put(1, 10, 2, "#fcfaf5");
    v.put(-2, 11, 1, "#f6d55c");
    v.put(0, 12, -2, "#fcfaf5");
    v.box(-1, 15, -1, 1, 17, 1, "#f6d55c");
  } else if (a.hatStyle === "beret") {
    v.box(-4, 7, -4, 4, 8, 4, hatDark);
    v.box(-5, 8, -4, 4, 10, 4, hat);
    v.box(-4, 10, -3, 2, 11, 3, hatLight);
    v.put(-1, 11, 0, hatDark);
  }

  // 4. Clean, Minimalist Facial Features (crisp eyes & eyewear, generally no mouth)
  const darkEye = "#12141c";
  const whiteEye = "#ffffff";
  const browBase = a.hairStyle === "none" ? shadeHex(skin, 0.52) : shadeHex(hair, 0.76);
  const [br, bg, bb] = hexToRgb(browBase);
  const browLum = (0.2126 * br + 0.7152 * bg + 0.0722 * bb) / 255;
  const browCol =
    Math.abs(browLum - skinLum) < 0.14
      ? skinLum < 0.35
        ? "#14161e"
        : shadeHex(browBase, 0.62)
      : browBase;

  if (a.eyeStyle === "classic") {
    // Clean eyebrows + crisp 2x2 eyes, no mouth
    v.box(-3, 6, 3, -1, 7, 4, browCol);
    v.box(1, 6, 3, 3, 7, 4, browCol);
    v.box(-3, 4, 3, -2, 6, 4, whiteEye);
    v.box(-2, 4, 3, -1, 6, 4, darkEye);
    v.box(1, 4, 3, 2, 6, 4, darkEye);
    v.box(2, 4, 3, 3, 6, 4, whiteEye);
  } else if (a.eyeStyle === "happy") {
    // Symmetric gentle ^ ^ eyes, no toothy mouth
    const happyEyeCol = skinLum < 0.34 ? "#0b0d13" : darkEye;
    if (skinLum < 0.36) {
      const lidHighlight = shadeHex(skin, 1.36);
      v.box(-3, 6, 3, -1, 7, 4, lidHighlight);
      v.box(1, 6, 3, 3, 7, 4, lidHighlight);
    }
    v.box(-3, 5, 3, -1, 6, 4, happyEyeCol);
    v.put(-4, 4, 3, happyEyeCol);
    v.put(-1, 4, 3, mixHex(skin, happyEyeCol, 0.55));
    v.box(1, 5, 3, 3, 6, 4, happyEyeCol);
    v.put(0, 4, 3, mixHex(skin, happyEyeCol, 0.55));
    v.put(3, 4, 3, happyEyeCol);
  } else if (a.eyeStyle === "wink") {
    // Winking left eye + open right eye, no mouth
    v.box(-3, 6, 3, -1, 7, 4, browCol);
    v.box(-3, 4, 3, -1, 5, 4, darkEye);
    v.put(-3, 5, 3, darkEye);
    v.box(1, 6, 3, 3, 7, 4, browCol);
    v.box(1, 4, 3, 2, 6, 4, darkEye);
    v.box(2, 4, 3, 3, 6, 4, whiteEye);
  } else if (a.eyeStyle === "shades") {
    // Sleek 3D wrap-around sunglasses, no mouth
    v.box(-4, 5, 4, 4, 6, 5, "#15171d");
    v.box(-4, 4, 4, -1, 6, 5, "#232730");
    v.box(1, 4, 4, 4, 6, 5, "#232730");
    v.put(-3, 5, 4, "#6fb7f0");
    v.put(2, 5, 4, "#6fb7f0");
    v.box(-5, 5, 0, -4, 6, 5, "#15171d");
    v.box(4, 5, 0, 5, 6, 5, "#15171d");
  } else if (a.eyeStyle === "glasses") {
    // Crisp 2x2 eyes + sleek 3D glasses frames, no mouth
    v.box(-3, 4, 3, -2, 6, 4, whiteEye);
    v.box(-2, 4, 3, -1, 6, 4, darkEye);
    v.box(1, 4, 3, 2, 6, 4, darkEye);
    v.box(2, 4, 3, 3, 6, 4, whiteEye);
    const frameCol = "#2c313b";
    v.box(-4, 6, 4, -1, 7, 5, frameCol);
    v.box(1, 6, 4, 4, 7, 5, frameCol);
    v.box(-1, 5, 4, 1, 6, 5, frameCol);
    v.box(-4, 4, 4, -3, 6, 5, frameCol);
    v.box(3, 4, 4, 4, 6, 5, frameCol);
    v.box(-5, 5, 0, -4, 6, 5, frameCol);
    v.box(4, 5, 0, 5, 6, 5, frameCol);
  } else if (a.eyeStyle === "visor") {
    // Glowing cyber visor, no mouth
    v.box(-5, 4, 2, 5, 6, 5, "#232730");
    v.box(-4, 4, 4, 4, 6, 5, "#5ce6db", 1.15);
    v.box(-3, 5, 4, 2, 6, 5, "#ffffff", 1.25);
  } else if (a.eyeStyle === "starry") {
    // Crisp starry eyes + brows, no mouth
    v.box(-3, 6, 3, -1, 7, 4, browCol);
    v.box(1, 6, 3, 3, 7, 4, browCol);
    v.box(-3, 4, 3, -1, 6, 4, "#1b1f33");
    v.box(1, 4, 3, 3, 6, 4, "#1b1f33");
    v.put(-2, 5, 3, "#f6d55c", 0.9);
    v.put(-3, 4, 3, whiteEye, 0.85);
    v.put(1, 5, 3, "#f6d55c", 0.9);
    v.put(2, 4, 3, whiteEye, 0.85);
  }

  return v;
}

function sculptArmVox(a, isLeft) {
  const v = new Vox(isLeft ? 503 : 509);
  const top = a.topColor;
  const topDark = shadeHex(top, 0.84);
  const skin = a.skin;
  const x0 = isLeft ? -1 : -2;
  const x1 = isLeft ? 2 : 1;

  if (a.topStyle === "tee" || a.topStyle === "overalls") {
    const sleeveCol =
      a.topStyle === "overalls" && top.toLowerCase() === a.bottomColor.toLowerCase()
        ? "#fcfaf5"
        : top;
    v.box(x0, -4, -1, x1, 1, 2, sleeveCol);
    v.box(x0, -8, -1, x1, -4, 2, skin);
  } else if (a.topStyle === "striped") {
    const stripeAlt = top === "#fcfaf5" ? "#2f5696" : "#fcfaf5";
    v.box(x0, -5, -1, x1, 1, 2, top);
    v.box(x0, -4, -1, x1, -3, 2, stripeAlt);
    v.box(x0, -2, -1, x1, -1, 2, stripeAlt);
    v.box(x0, -8, -1, x1, -5, 2, skin);
  } else if (a.topStyle === "suit") {
    v.box(x0, -5, -1, x1, 1, 2, top);
    v.box(x0, -6, -1, x1, -5, 2, "#fcfaf5");
    v.box(x0, -8, -1, x1, -6, 2, skin);
  } else if (a.topStyle === "tunic") {
    v.box(x0, -5, -1, x1, 1, 2, top);
    v.box(x0, -6, -1, x1, -5, 2, topDark);
    v.box(x0, -8, -1, x1, -6, 2, skin);
  } else {
    // hoodie & jacket
    v.box(x0, -5, -1, x1, 1, 2, top);
    v.box(x0, -6, -1, x1, -5, 2, topDark);
    v.box(x0, -8, -1, x1, -6, 2, skin);
  }

  return v;
}

function sculptLegVox(a, isLeft) {
  const v = new Vox(isLeft ? 607 : 613);
  const pants = a.bottomColor;
  const pantsDark = shadeHex(pants, 0.84);
  const pantsLight = shadeHex(pants, 1.18);
  const shoe = a.shoeColor;
  const shoeSole = shoe === "#fcfaf5" ? "#2d323b" : "#f2eadb";

  // Leg spans x[-1..2] (width 3), y[-8..0], z[-2..2]
  if (a.bottomStyle === "shorts") {
    v.box(-1, -3, -2, 2, 0, 2, pants);
    v.box(-1, -5, -1, 2, -3, 2, a.skin);
    v.box(-1, -6, -1, 2, -5, 2, "#fcfaf5");
  } else if (a.bottomStyle === "skirt") {
    v.box(-2, -3, -2, 3, 0, 3, pants);
    v.box(-1, -6, -1, 2, -3, 2, a.skin);
  } else if (a.bottomStyle === "cuffed") {
    v.box(-1, -4, -2, 2, 0, 2, pants);
    v.box(-1, -6, -2, 2, -4, 2, pantsLight);
  } else if (a.bottomStyle === "cargo") {
    v.box(-1, -6, -2, 2, 0, 2, pants);
    if (isLeft) {
      v.box(2, -4, -1, 3, -1, 1, pantsDark);
    } else {
      v.box(-2, -4, -1, -1, -1, 1, pantsDark);
    }
  } else {
    // jeans
    v.box(-1, -6, -2, 2, 0, 2, pants);
    v.box(-1, -1, -2, 2, 0, 2, pantsDark);
  }

  // Crisp sneaker/boot extending forward (+Z)
  v.box(-1, -7, -2, 2, -5, 3, shoe);
  v.put(0, -6, 2, "#fcfaf5");
  v.box(-1, -8, -2, 2, -7, 4, shoeSole);

  return v;
}

// ---------------- Articulated Voxel Character Rig ----------------

function disposeObjectGeometries(group) {
  group.traverse((obj) => {
    if (obj.isMesh && obj.geometry) {
      obj.geometry.dispose();
    }
  });
  while (group.children.length > 0) {
    group.remove(group.children[0]);
  }
}

const SHARED_OUTLINE_MAT = new THREE.MeshBasicMaterial({
  color: 0x00e599,
  side: THREE.BackSide,
  transparent: true,
  opacity: 0.9,
  depthWrite: false,
});

const CORP_MATERIAL_CACHE = new Map();

let SHARED_PHONE_SCREEN_MAT = null;
function getSharedPhoneScreenMat() {
  if (!SHARED_PHONE_SCREEN_MAT) {
    SHARED_PHONE_SCREEN_MAT = new THREE.MeshStandardMaterial({
      color: 0xdcfce7,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.85,
      roughness: 0.2,
      metalness: 0.05,
    });
  }
  return SHARED_PHONE_SCREEN_MAT;
}

function getCorpMat(hex, { roughness = 0.48, metalness = 0.04, transparent = false, opacity = 1, side = THREE.FrontSide } = {}) {
  const key = `${hex}|${roughness}|${metalness}|${transparent ? 1 : 0}|${opacity}|${side}`;
  let mat = CORP_MATERIAL_CACHE.get(key);
  if (!mat) {
    // Bound the cache so remote appearance updates cannot leak materials unboundedly
    if (CORP_MATERIAL_CACHE.size >= 512) CORP_MATERIAL_CACHE.clear();
    mat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(hex),
      roughness,
      metalness,
      transparent,
      opacity,
      side,
    });
    CORP_MATERIAL_CACHE.set(key, mat);
  }
  return mat;
}

// Exact sculptural tapered teardrop-capsule arm matching reference figurine (IMG_3475)
function createFigurineArmGeometry(length, rTop, rBot) {
  const pts = [];
  const capSteps = 10;
  const shaftSteps = 8;

  // Bottom hemispherical mitten cap (tip at y = -length)
  const yBotCenter = -length + rBot;
  for (let i = 0; i <= capSteps; i++) {
    const a = -Math.PI * 0.5 + (Math.PI * 0.5 * i) / capSteps;
    const r = Math.max(0.0001, Math.cos(a) * rBot);
    const y = yBotCenter + Math.sin(a) * rBot;
    pts.push(new THREE.Vector2(r, y));
  }

  // Smooth gently tapered forearm -> shoulder shaft
  const yTopCenter = -rTop * 0.35;
  for (let i = 1; i < shaftSteps; i++) {
    const u = i / shaftSteps;
    const smoothU = u * u * (3 - 2 * u);
    const y = yBotCenter + (yTopCenter - yBotCenter) * u;
    const r = rBot + (rTop - rBot) * smoothU;
    pts.push(new THREE.Vector2(r, y));
  }

  // Top hemispherical shoulder cap
  for (let i = 0; i <= capSteps; i++) {
    const a = (Math.PI * 0.5 * i) / capSteps;
    const r = Math.max(0.0001, Math.cos(a) * rTop);
    const y = yTopCenter + Math.sin(a) * rTop;
    pts.push(new THREE.Vector2(r, y));
  }

  const geo = new THREE.LatheGeometry(pts, 28);
  geo.scale(1.0, 1.0, 0.94);
  geo.computeVertexNormals();
  return geo;
}

// Exposed bare forearm + hand tip only (used when wearing sleeves so zero bare upper-arm skin can ever Z-fight through sleeves!)
function createFigurineHandGeometry(armLen, rTop, rBot, coverFrac = 0.74) {
  const handStart = -armLen * Math.max(0.45, coverFrac - 0.045);
  const yBotCenter = -armLen + rBot;
  const yTopCenter = -rTop * 0.35;
  const pts = [];
  const capSteps = 10;

  // Bottom hemispherical mitten hand tip
  for (let i = 0; i <= capSteps; i++) {
    const a = -Math.PI * 0.5 + (Math.PI * 0.5 * i) / capSteps;
    const r = Math.max(0.0001, Math.cos(a) * rBot);
    const y = yBotCenter + Math.sin(a) * rBot;
    pts.push(new THREE.Vector2(r, y));
  }

  // Short wrist shaft tucked cleanly inside sleeve cuff
  const wristSteps = 4;
  for (let i = 1; i <= wristSteps; i++) {
    const f = i / wristSteps;
    const y = yBotCenter + (handStart - yBotCenter) * f;
    const u = Math.max(0, Math.min(1, (y - yBotCenter) / (yTopCenter - yBotCenter)));
    const smoothU = u * u * (3 - 2 * u);
    const r = (rBot + (rTop - rBot) * smoothU) * (i === wristSteps ? 0.88 : 1.0);
    pts.push(new THREE.Vector2(Math.max(0.0001, r), y));
  }
  pts.push(new THREE.Vector2(0.0001, handStart));

  const geo = new THREE.LatheGeometry(pts, 24);
  geo.scale(1.0, 1.0, 0.94);
  geo.computeVertexNormals();
  return geo;
}

// Tailored sleeve following exact arm profile from shoulder down to wrist, leaving ceramic hand exposed
function createFigurineSleeveGeometry(armLen, rTop, rBot, coverFrac = 0.74, radialPad = 0.0065) {
  const sleeveEnd = -armLen * coverFrac;
  const yBotRef = -armLen + rBot;
  const yTopCenter = -rTop * 0.35;
  const pts = [];

  // Slightly rolled hem/cuff lip closing cleanly inward around the wrist
  const uEnd = Math.max(0, Math.min(1, (sleeveEnd - yBotRef) / (yTopCenter - yBotRef)));
  const smoothEnd = uEnd * uEnd * (3 - 2 * uEnd);
  const rInner = rBot + (rTop - rBot) * smoothEnd;
  const rEnd = rInner + radialPad;
  pts.push(new THREE.Vector2(Math.max(0.0001, rInner * 0.82), sleeveEnd + radialPad * 0.15));
  pts.push(new THREE.Vector2(Math.max(0.0001, rEnd - radialPad * 0.35), sleeveEnd));
  pts.push(new THREE.Vector2(rEnd, sleeveEnd + radialPad * 0.55));

  const shaftSteps = 8;
  for (let i = 1; i <= shaftSteps; i++) {
    const f = i / shaftSteps;
    const y = sleeveEnd + radialPad * 0.55 + (yTopCenter - (sleeveEnd + radialPad * 0.55)) * f;
    const u = Math.max(0, Math.min(1, (y - yBotRef) / (yTopCenter - yBotRef)));
    const smoothU = u * u * (3 - 2 * u);
    const r = rBot + (rTop - rBot) * smoothU + radialPad;
    pts.push(new THREE.Vector2(r, y));
  }

  const capSteps = 8;
  const rCap = rTop + radialPad;
  for (let i = 1; i <= capSteps; i++) {
    const a = (Math.PI * 0.5 * i) / capSteps;
    const r = Math.max(0.0001, Math.cos(a) * rCap);
    const y = yTopCenter + Math.sin(a) * rCap;
    pts.push(new THREE.Vector2(r, y));
  }

  const geo = new THREE.LatheGeometry(pts, 26);
  geo.scale(1.0, 1.0, 0.94);
  geo.computeVertexNormals();
  return geo;
}

// Single-source-of-truth analytical torso contour evaluator (used by torso mesh, vest, tie, lapels, buttons & bottoms)
function evalTorsoSurface(
  uRaw,
  ux,
  uz,
  width,
  height,
  depth,
  { waistTaper = 0.9, chestFull = 1.05, gender = "neutral", tuckBottom = false } = {},
) {
  const u = Math.max(0, Math.min(1, uRaw));
  const isMale = gender === "male";
  const isFemale = gender === "female";
  const shoulderScale = isMale ? 1.08 : isFemale ? 0.92 : 1.0;
  const hipScale = isMale ? 0.93 : isFemale ? 1.1 : 1.0;
  const effWaistTaper = isMale
    ? Math.min(0.97, waistTaper + 0.045)
    : isFemale
      ? Math.max(0.72, waistTaper - 0.115)
      : waistTaper;
  const effChestFull = isMale ? chestFull * 1.03 : isFemale ? chestFull * 1.02 : chestFull;
  const halfW = width * 0.5;
  const halfD = depth * 0.5;

  let envX = 1.0;
  let envZ = 1.0;
  let zShift = 0;

  if (u < 0.14) {
    const b = Math.sin((u / 0.14) * Math.PI * 0.5);
    envX = 0.96 * hipScale * b;
    envZ = 0.94 * (isFemale ? 1.04 : 1.0) * b;
  } else if (u < 0.78) {
    const t = (u - 0.14) / 0.64;
    const hipBlend = Math.max(0, 1 - t * 2.1);
    const upperBlend = Math.max(0, (t - 0.48) / 0.52);
    const waistDip = Math.exp(-Math.pow((t - 0.42) / 0.27, 2));
    const chestBulge = Math.exp(-Math.pow((t - 0.82) / 0.3, 2));
    const widthBias = 1 + (hipScale - 1) * hipBlend + (shoulderScale - 1) * upperBlend;
    envX = (0.97 - (1.0 - effWaistTaper) * waistDip + 0.05 * chestBulge) * widthBias;
    envZ = 0.95 - (1.0 - effWaistTaper) * 0.62 * waistDip + (effChestFull - 0.95) * chestBulge;
    let frontCurve = 0.045 * chestBulge - 0.015 * waistDip;
    if (isFemale && uz > 0.15) {
      const bustPeak = Math.exp(-Math.pow((t - 0.74) / 0.22, 2));
      const twinContour = 0.78 + 0.22 * Math.sin(Math.min(1, Math.abs(ux) * 1.8) * Math.PI);
      frontCurve += 0.105 * bustPeak * Math.pow(uz, 1.15) * twinContour;
    } else if (isMale && uz > 0.2) {
      const pecPeak = Math.exp(-Math.pow((t - 0.8) / 0.22, 2));
      frontCurve += 0.042 * pecPeak * uz;
    }
    zShift = frontCurve * depth;
  } else {
    const s = (u - 0.78) / 0.22;
    const domeX = Math.pow(Math.max(0, Math.cos(s * Math.PI * 0.5)), 0.72);
    const domeZ = Math.pow(Math.max(0, Math.cos(s * Math.PI * 0.5)), 0.68);
    envX = 1.01 * shoulderScale * domeX;
    envZ = effChestFull * domeZ;
    zShift = 0.03 * (1 - s) * depth;
  }

  // Smoothly tuck lower torso hem inward when wearing trousers or skirts so zero Z-fighting occurs at hips/waist
  if (tuckBottom && u < 0.26) {
    const f = Math.max(0, Math.min(1, (u - 0.08) / 0.18));
    const tuckScale = 0.82 + 0.18 * (f * f * (3 - 2 * f));
    envX *= tuckScale;
    envZ *= tuckScale;
  }

  const ang = Math.atan2(uz, ux);
  const ca = Math.cos(ang);
  const sa = Math.sin(ang);
  const sx = Math.sign(ca) * Math.pow(Math.abs(ca), 0.9);
  const sz = Math.sign(sa) * Math.pow(Math.abs(sa), 0.9);

  return {
    x: sx * halfW * envX,
    y: u * height,
    z: sz * halfD * envZ + zShift,
    halfW: halfW * envX,
    halfD: halfD * envZ,
  };
}

function sampleTorsoFront(yLocal, xLocal, spec) {
  const yRel = yLocal - (spec.yOffset || 0);
  const u = Math.max(0.02, Math.min(0.98, yRel / spec.height));
  const centerPt = evalTorsoSurface(u, 0, 1, spec.width, spec.height, spec.depth, spec);
  const sidePt = evalTorsoSurface(u, 1, 0, spec.width, spec.height, spec.depth, spec);
  const maxX = Math.max(0.0001, sidePt.x);
  const clampedNorm = Math.max(-0.96, Math.min(0.96, xLocal / maxX));
  const ux = clampedNorm;
  const uz = Math.sqrt(Math.max(0.04, 1 - ux * ux));
  const surf = evalTorsoSurface(u, ux, uz, spec.width, spec.height, spec.depth, spec);
  return {
    zFront: surf.z,
    halfW: sidePt.x,
    halfD: centerPt.halfD,
    centerZ: centerPt.z,
  };
}

function createSculptedTorsoGeometry(
  width,
  height,
  depth,
  { waistTaper = 0.9, chestFull = 1.05, gender = "neutral", tuckBottom = false } = {},
) {
  const geo = new THREE.SphereGeometry(1, 36, 26);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const u = Math.max(0, Math.min(1, (y + 1) * 0.5));
    const rHoriz = Math.hypot(x, z);
    const ux = rHoriz > 1e-6 ? x / rHoriz : 0;
    const uz = rHoriz > 1e-6 ? z / rHoriz : 0;
    const p = evalTorsoSurface(u, ux, uz, width, height, depth, { waistTaper, chestFull, gender, tuckBottom });
    pos.setXYZ(i, rHoriz > 1e-4 ? p.x : 0, p.y, rHoriz > 1e-4 ? p.z : 0);
  }
  geo.computeVertexNormals();
  return geo;
}

// Tailored waistcoat shell built in the EXACT vertical u-space of the inner shirt so it NEVER clips at shoulders/chest/back!
function createSculptedVestGeometry(shirtW, shirtH, shirtD, spec, pad = 0.011) {
  const uMin = 0.04;
  const uMax = 0.805;
  const radialSegs = 40;
  const heightSegs = 18;
  const geo = new THREE.CylinderGeometry(1, 1, 1, radialSegs, heightSegs, false);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const f = Math.max(0, Math.min(1, y + 0.5)); // 0 bottom, 1 top
    const u = uMin + (uMax - uMin) * f;
    const rOrig = Math.hypot(x, z);
    const ux = rOrig > 1e-5 ? x / rOrig : 0;
    const uz = rOrig > 1e-5 ? z / rOrig : 0;
    const p = evalTorsoSurface(u, ux, uz, shirtW + pad * 2, shirtH, shirtD + pad * 2, spec);
    if (rOrig < 0.05) {
      // Top/bottom cap center cleanly recessed inside the shell
      pos.setXYZ(i, 0, p.y, 0);
    } else {
      // Slight rounded lip inward at top & bottom hem
      const edgeSoft = f > 0.95 ? 0.965 : f < 0.04 ? 0.96 : 1.0;
      pos.setXYZ(i, p.x * edgeSoft, p.y, p.z * edgeSoft);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

// Contoured minimalist corporate tie conforming smoothly to ANY chest/bust/waist silhouette (zero clipping!)
function createContouredTieGeometry(H, torsoSpec, knotY) {
  const bladeLen = 0.258 * H;
  const steps = 14;
  const thickness = 0.009 * H;
  const padZ = 0.005 * H;
  const positions = [];
  const indices = [];

  for (let i = 0; i <= steps; i++) {
    const f = i / steps;
    const y = knotY - f * bladeLen;
    // Tie blade width profile: narrow below knot, widest at 82%, tapering sharply to pointed tip
    let halfW;
    if (f < 0.82) {
      halfW = (0.0145 + (0.0315 - 0.0145) * (f / 0.82)) * H;
    } else {
      halfW = Math.max(0.001, 0.0315 * (1 - (f - 0.82) / 0.18)) * H;
    }
    const zBack = sampleTorsoFront(y, 0, torsoSpec).zFront + padZ;
    const zFront = zBack + thickness;
    // 4 vertices per cross-section row: [left-front, right-front, right-back, left-back]
    positions.push(-halfW, y, zFront);
    positions.push(halfW, y, zFront);
    positions.push(halfW * 0.92, y, zBack);
    positions.push(-halfW * 0.92, y, zBack);
  }

  for (let i = 0; i < steps; i++) {
    const a = i * 4;
    const b = (i + 1) * 4;
    // Front face
    indices.push(a + 0, b + 0, b + 1, a + 0, b + 1, a + 1);
    // Right bevel side
    indices.push(a + 1, b + 1, b + 2, a + 1, b + 2, a + 2);
    // Back face
    indices.push(a + 2, b + 2, b + 3, a + 2, b + 3, a + 3);
    // Left bevel side
    indices.push(a + 3, b + 3, b + 0, a + 3, b + 0, a + 0);
  }
  // Top & bottom caps
  indices.push(0, 1, 2, 0, 2, 3);
  const last = steps * 4;
  indices.push(last + 0, last + 2, last + 1, last + 0, last + 3, last + 2);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createTieKnotGeometry(H) {
  const shape = new THREE.Shape();
  shape.moveTo(-0.024 * H, 0.022 * H);
  shape.lineTo(0.024 * H, 0.022 * H);
  shape.lineTo(0.015 * H, -0.014 * H);
  shape.lineTo(-0.015 * H, -0.014 * H);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.014 * H,
    bevelEnabled: true,
    bevelThickness: 0.005 * H,
    bevelSize: 0.004 * H,
    bevelSegments: 3,
  });
  geo.computeVertexNormals();
  return geo;
}

// Contoured shirt V-panel hugging the exact front surface of suit/blazer/vest (zero chest poke-through!)
function createContouredVPanelGeometry(H, torsoSpec, yTop, topHalfW, depthH, padZ = 0.0035 * H) {
  const steps = 10;
  const cols = 6;
  const positions = [];
  const indices = [];
  for (let r = 0; r <= steps; r++) {
    const f = r / steps;
    const y = yTop - f * depthH;
    const hw = Math.max(0.001, topHalfW * (1 - f));
    for (let c = 0; c <= cols; c++) {
      const t = (c / cols) * 2 - 1;
      const x = t * hw;
      const z = sampleTorsoFront(y, x, torsoSpec).zFront + padZ;
      positions.push(x, y, z);
    }
  }
  const stride = cols + 1;
  for (let r = 0; r < steps; r++) {
    for (let c = 0; c < cols; c++) {
      const a = r * stride + c;
      const b = a + 1;
      const d = a + stride;
      const e = d + 1;
      indices.push(a, d, e, a, e, b);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// Contoured sculpted jacket lapel hugging the exact torso chest curvature on neutral, male & female bodies
function createContouredLapelGeometry(H, torsoSpec, side = 1, yTop = 0.355 * H, depthH = 0.16 * H, slim = false) {
  const s = side;
  const steps = 10;
  const padZ = 0.0055 * H;
  const thick = 0.0065 * H;
  const positions = [];
  const indices = [];

  for (let i = 0; i <= steps; i++) {
    const f = i / steps;
    const y = yTop - f * depthH;
    const innerW = ((slim ? 0.058 : 0.054) * (1 - f) + 0.006 * f) * H;
    // Notch flair near upper-mid chest (f ~ 0.28)
    const flair = Math.sin(Math.pow(f, 0.72) * Math.PI) * (slim ? 0.024 : 0.032) * H;
    const outerW = innerW + (slim ? 0.024 : 0.030) * H * (1 - f * 0.55) + flair;
    const xIn = s * innerW;
    const xOut = s * outerW;
    const zIn = sampleTorsoFront(y, xIn, torsoSpec).zFront + padZ;
    const zOut = sampleTorsoFront(y, xOut, torsoSpec).zFront + padZ;
    positions.push(xIn, y, zIn + thick);
    positions.push(xOut, y, zOut + thick);
    positions.push(xOut, y, zOut - 0.001 * H);
    positions.push(xIn, y, zIn - 0.001 * H);
  }

  for (let i = 0; i < steps; i++) {
    const a = i * 4;
    const b = (i + 1) * 4;
    if (s > 0) {
      indices.push(a + 0, b + 0, b + 1, a + 0, b + 1, a + 1);
      indices.push(a + 1, b + 1, b + 2, a + 1, b + 2, a + 2);
      indices.push(a + 3, b + 0, a + 0, a + 3, b + 3, b + 0);
    } else {
      indices.push(a + 0, b + 1, b + 0, a + 0, a + 1, b + 1);
      indices.push(a + 1, b + 2, b + 1, a + 1, a + 2, b + 2);
      indices.push(a + 3, a + 0, b + 0, a + 3, b + 0, b + 3);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// Sculpted curved baseball-cap / visor brim (minimalist clean double-thickness curve)
function createCapVisorGeometry(H, width = 0.255 * H, depth = 0.145 * H) {
  const cols = 16;
  const rows = 6;
  const thick = 0.011 * H;
  const positions = [];
  const indices = [];

  for (let r = 0; r <= rows; r++) {
    const v = r / rows; // 0 = attached to forehead rim, 1 = front tip
    const z = v * depth;
    const rowWidth = width * Math.sqrt(Math.max(0.06, 1 - v * v * 0.72));
    for (let c = 0; c <= cols; c++) {
      const u = (c / cols) * 2 - 1; // -1..1 left to right
      const x = u * rowWidth * 0.5;
      // Gentle modern cap arch across X and crisp forward slope
      const archY = -u * u * 0.013 * H * (0.25 + 0.75 * v) - v * 0.008 * H;
      const zCurve = z - u * u * 0.028 * H * (1 - v * 0.45);
      positions.push(x, archY, zCurve);
    }
  }
  // Underside vertices
  const topCount = (rows + 1) * (cols + 1);
  for (let i = 0; i < topCount; i++) {
    positions.push(positions[i * 3], positions[i * 3 + 1] - thick, positions[i * 3 + 2]);
  }

  const stride = cols + 1;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const a = r * stride + c;
      const b = a + 1;
      const d = a + stride;
      const e = d + 1;
      // Top surface
      indices.push(a, d, e, a, e, b);
      // Bottom surface
      const ab = a + topCount;
      const bb = b + topCount;
      const db = d + topCount;
      const eb = e + topCount;
      indices.push(ab, eb, db, ab, bb, eb);
    }
  }
  // Front rim stitch
  for (let c = 0; c < cols; c++) {
    const a = rows * stride + c;
    const b = a + 1;
    const ab = a + topCount;
    const bb = b + topCount;
    indices.push(a, ab, bb, a, bb, b);
  }
  // Left & right side rim stitch
  for (let r = 0; r < rows; r++) {
    const l0 = r * stride;
    const l1 = (r + 1) * stride;
    indices.push(l0, l0 + topCount, l1 + topCount, l0, l1 + topCount, l1);
    const r0 = r * stride + cols;
    const r1 = (r + 1) * stride + cols;
    indices.push(r0, r1 + topCount, r0 + topCount, r0, r1, r1 + topCount);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createSculptedPelvisGeometry(width, height, depth) {
  const geo = new THREE.SphereGeometry(1, 32, 18);
  const pos = geo.attributes.position;
  const halfW = width * 0.5;
  const halfD = depth * 0.5;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const u = Math.max(0, Math.min(1, (y + 1) * 0.5));
    const rHoriz = Math.hypot(x, z);
    const ux = rHoriz > 1e-6 ? x / rHoriz : 0;
    const uz = rHoriz > 1e-6 ? z / rHoriz : 0;

    let env = 1.0;
    if (u < 0.25) {
      env = Math.sin((u / 0.25) * Math.PI * 0.5);
    } else if (u > 0.78) {
      env = Math.cos(((u - 0.78) / 0.22) * Math.PI * 0.5);
    }
    const ang = Math.atan2(uz, ux);
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    const sx = Math.sign(ca) * Math.pow(Math.abs(ca), 0.88);
    const sz = Math.sign(sa) * Math.pow(Math.abs(sa), 0.88);
    pos.setXYZ(i, sx * halfW * env, u * height, sz * halfD * env);
  }
  geo.computeVertexNormals();
  return geo;
}

function createSculptedLimbSegment(length, rTopX, rTopZ, rBotX, rBotZ) {
  // Smooth tapered oval capsule whose top hemisphere is centered at y = 0 (joint pivot)
  // and whose bottom hemisphere is centered at y = -length (next joint pivot)
  const geo = new THREE.SphereGeometry(1, 24, 22);
  const pos = geo.attributes.position;
  const topCapH = Math.max(rTopX, rTopZ) * 0.88;
  const botCapH = Math.max(rBotX, rBotZ) * 0.72;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const rHoriz = Math.hypot(x, z);
    const ux = rHoriz > 1e-6 ? x / rHoriz : 0;
    const uz = rHoriz > 1e-6 ? z / rHoriz : 0;

    let py = 0;
    let rx = rTopX;
    let rz = rTopZ;

    if (y > 0.55) {
      // Top spherical joint cap centered at y = 0
      const capA = ((y - 0.55) / 0.45) * (Math.PI * 0.5);
      const rad = Math.cos(capA);
      py = Math.sin(capA) * topCapH;
      rx = rTopX * rad;
      rz = rTopZ * rad;
    } else if (y < -0.55) {
      // Bottom spherical joint cap centered at y = -length
      const capA = ((-0.55 - y) / 0.45) * (Math.PI * 0.5);
      const rad = Math.cos(capA);
      py = -length - Math.sin(capA) * botCapH;
      rx = rBotX * rad;
      rz = rBotZ * rad;
    } else {
      // Smoothly tapered shaft between y = 0 and y = -length
      const f = (0.55 - y) / 1.1; // 0 at top, 1 at bottom
      const sf = f * f * (3 - 2 * f);
      py = -f * length;
      rx = rTopX + (rBotX - rTopX) * sf;
      rz = rTopZ + (rBotZ - rTopZ) * sf;
    }

    pos.setXYZ(i, ux * rx, py, uz * rz);
  }
  geo.computeVertexNormals();
  return geo;
}

function createSculptedShoeGeometry(H, { hasSkirt = false, isSole = false } = {}) {
  // Sleek, rounded minimalist dress shoe/loafer resting with flat sole at y = 0
  const shoeH = (hasSkirt ? 0.048 : 0.054) * H;
  const shoeW = (hasSkirt ? 0.092 : 0.102) * H;
  const shoeLen = (hasSkirt ? 0.156 : 0.168) * H;
  const geo = new THREE.SphereGeometry(1, 28, 18);
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);

    // tz: 0 at back heel, 1 at rounded front toe tip
    const tz = Math.max(0, Math.min(1, (z + 1) * 0.5));
    const rHoriz = Math.hypot(x, z);
    const sxNorm = rHoriz > 1e-6 ? x / Math.max(0.001, Math.sqrt(Math.max(0, 1 - z * z))) : 0;
    const clampedX = Math.max(-1, Math.min(1, Number.isFinite(sxNorm) ? sxNorm : 0));

    // Sleek almond shoe last width profile (narrower heel, comfortable forefoot, rounded toe)
    const heelToToeEnvelope = Math.sin(Math.pow(tz, 0.78) * Math.PI);
    const forefootBoost = 0.88 + 0.18 * Math.exp(-Math.pow((tz - 0.62) / 0.28, 2));
    const halfW = shoeW * 0.5 * heelToToeEnvelope * forefootBoost * (isSole ? 1.03 : 1.0);

    // Instep height curve: fuller at ankle/heel, sleekly tapering toward rounded toe box
    const instepCurve =
      tz < 0.36
        ? 0.96 + 0.06 * Math.sin((tz / 0.36) * Math.PI * 0.5)
        : 0.48 + 0.54 * Math.pow(Math.max(0, Math.cos(((tz - 0.36) / 0.64) * Math.PI * 0.5)), 0.72);

    let py;
    if (isSole) {
      // Crisp thin outsole hugging y = 0..0.009*H
      const soleH = 0.0095 * H;
      py = Math.max(0, ((y + 1) * 0.5) * soleH);
    } else {
      // Flat bottom sole transition + smooth domed leather upper
      if (y < 0) {
        py = (1 + y) * 0.14 * shoeH;
      } else {
        py = (0.14 + Math.pow(y, 0.82) * 0.86 * instepCurve) * shoeH;
      }
    }

    const px = clampedX * halfW * Math.sqrt(Math.max(0, 1 - Math.max(0, y) * Math.max(0, y) * 0.58));
    // Shift forward so ankle enters cleanly at back third of shoe
    const pz = (tz - 0.33) * shoeLen;
    pos.setXYZ(i, px, py, pz);
  }
  geo.computeVertexNormals();
  return geo;
}

function createSkirtGeometry(H, { topW, botW, topD, botD, height }) {
  // Smooth superelliptical skirt lofted vertically so pencil & midi skirts drape naturally
  const radialSegs = 40;
  const heightSegs = 12;
  const geo = new THREE.CylinderGeometry(1, 1, height, radialSegs, heightSegs, false);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    // u = 0 at top waist, 1 at bottom hem
    const u = Math.max(0, Math.min(1, 0.5 - y / height));
    const rx = (topW + (botW - topW) * u) * 0.5;
    const rz = (topD + (botD - topD) * u) * 0.5;
    const ang = Math.atan2(z, x);
    const rOrig = Math.hypot(x, z);
    // Superellipse exponent matches the contoured figurine torso cross-section
    const c = Math.cos(ang);
    const sn = Math.sin(ang);
    const sx = Math.sign(c) * Math.pow(Math.abs(c), 0.88);
    const sz = Math.sign(sn) * Math.pow(Math.abs(sn), 0.88);
    pos.setXYZ(i, sx * rx * rOrig, y, sz * rz * rOrig);
  }
  geo.computeVertexNormals();
  return geo;
}

function createGlassesFrameShape(w, h, r, catEye = false) {
  const outer = new THREE.Shape();
  const hw = w * 0.5;
  const hh = h * 0.5;
  const topLift = catEye ? h * 0.22 : 0;
  outer.moveTo(-hw + r, hh);
  outer.lineTo(hw - r, hh + topLift);
  outer.quadraticCurveTo(hw + (catEye ? w * 0.07 : 0), hh + topLift, hw, hh - r);
  outer.lineTo(hw * 0.94, -hh + r);
  outer.quadraticCurveTo(hw * 0.94, -hh, hw * 0.94 - r, -hh);
  outer.lineTo(-hw + r, -hh);
  outer.quadraticCurveTo(-hw, -hh, -hw, -hh + r);
  outer.lineTo(-hw, hh - r);
  outer.quadraticCurveTo(-hw, hh, -hw + r, hh);
  return outer;
}

function createGlassesHollowRimShape(w, h, r, border, catEye = false) {
  const outer = createGlassesFrameShape(w, h, r, catEye);
  const iw = Math.max(0.002, w - border * 2);
  const ih = Math.max(0.002, h - border * 2);
  const ir = Math.max(0.001, r - border * 0.6);
  const hole = new THREE.Path();
  const hw = iw * 0.5;
  const hh = ih * 0.5;
  const topLift = catEye ? ih * 0.18 : 0;
  hole.moveTo(-hw + ir, hh);
  hole.lineTo(hw - ir, hh + topLift);
  hole.quadraticCurveTo(hw, hh + topLift, hw, hh - ir);
  hole.lineTo(hw * 0.94, -hh + ir);
  hole.quadraticCurveTo(hw * 0.94, -hh, hw * 0.94 - ir, -hh);
  hole.lineTo(-hw + ir, -hh);
  hole.quadraticCurveTo(-hw, -hh, -hw, -hh + ir);
  hole.lineTo(-hw, hh - ir);
  hole.quadraticCurveTo(-hw, hh, -hw + ir, hh);
  outer.holes.push(hole);
  return outer;
}

export function buildCharacterAvatarRig(appearance, options = {}) {
  const {
    isLocalPlayer = false,
    scale = 0.145,
    castShadow = true,
    enableOutline = !isLocalPlayer,
  } = options;

  const s = scale;
  // Total sculptural figurine height H = 15.0 * s (matches world doorways, chairs, cameras & nameplates)
  const H = 15.0 * s;

  const root = new THREE.Group();
  root.name = isLocalPlayer ? "local-avatar-rig" : "remote-avatar-rig";

  const bodyPivot = new THREE.Group();
  bodyPivot.name = "bodyPivot";
  root.add(bodyPivot);

  // Torso spans y = 0.290*H (pelvis) to y = 0.676*H (sloped shoulders/neck base)
  const torsoPivot = new THREE.Group();
  torsoPivot.name = "torsoPivot";
  torsoPivot.position.set(0, 0.29 * H, 0);
  bodyPivot.add(torsoPivot);

  // Articulated waist skirt pivot inside torsoPivot so skirts drape cleanly when walking, crouching, or sitting
  const skirtPivot = new THREE.Group();
  skirtPivot.name = "skirtPivot";
  skirtPivot.position.set(0, 0.098 * H, 0);
  torsoPivot.add(skirtPivot);

  // Head sits naturally over the tapered neck & sloped shoulders (y = 0.680*H to 1.008*H)
  const headPivot = new THREE.Group();
  headPivot.name = "headPivot";
  headPivot.position.set(0, 0.68 * H, 0);
  bodyPivot.add(headPivot);

  // Arms emerge smoothly tucked into rounded deltoid shoulders
  const leftArm = new THREE.Group();
  leftArm.name = "leftArm";
  leftArm.position.set(0.136 * H, 0.614 * H, 0);
  bodyPivot.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.name = "rightArm";
  rightArm.position.set(-0.136 * H, 0.614 * H, 0);
  bodyPivot.add(rightArm);

  // Articulated 2-segment legs: hip -> knee -> foot (total standing reach = 0.33*H to ground y = 0)
  const THIGH_LEN = 0.165 * H;
  const SHIN_LEN = 0.165 * H;

  const leftLeg = new THREE.Group();
  leftLeg.name = "leftLeg";
  leftLeg.position.set(0.076 * H, THIGH_LEN + SHIN_LEN, 0);
  bodyPivot.add(leftLeg);

  const leftKnee = new THREE.Group();
  leftKnee.name = "leftKnee";
  leftKnee.position.set(0, -THIGH_LEN, 0);
  leftLeg.add(leftKnee);

  const leftFoot = new THREE.Group();
  leftFoot.name = "leftFoot";
  leftFoot.position.set(0, -SHIN_LEN, 0);
  leftKnee.add(leftFoot);

  const rightLeg = new THREE.Group();
  rightLeg.name = "rightLeg";
  rightLeg.position.set(-0.076 * H, THIGH_LEN + SHIN_LEN, 0);
  bodyPivot.add(rightLeg);

  const rightKnee = new THREE.Group();
  rightKnee.name = "rightKnee";
  rightKnee.position.set(0, -THIGH_LEN, 0);
  rightLeg.add(rightKnee);

  const rightFoot = new THREE.Group();
  rightFoot.name = "rightFoot";
  rightFoot.position.set(0, -SHIN_LEN, 0);
  rightKnee.add(rightFoot);

  let highlightRing = null;
  if (enableOutline) {
    const ringGeo = new THREE.RingGeometry(0.46, 0.6, 32);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x00e599,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    highlightRing = new THREE.Mesh(ringGeo, ringMat);
    highlightRing.position.y = 0.04;
    highlightRing.visible = false;
    highlightRing.raycast = () => {};
    root.add(highlightRing);
  }

  let currentAppearance = sanitizeAppearance(appearance);
  let currentSig = "";
  let fpMode = false;
  let highlighted = false;
  let remotePeerIdTag = "";
  const outlineMeshes = [];
  let gaitPhase = 0;
  let smoothBodyLift = 0;
  let smoothBodyRx = 0;
  let smoothBodyRz = 0;
  let smoothHeadRz = 0;
  let smoothHeadRy = 0;
  let smoothHeadRxOffset = 0;
  let smoothTorsoRx = 0;
  let smoothSkirtRx = 0;
  let smoothSkirtSz = 1;
  let smoothSkirtSy = 1;
  let smoothLeftLegRx = 0;
  let smoothRightLegRx = 0;
  let smoothLeftKneeRx = 0;
  let smoothRightKneeRx = 0;
  let smoothLeftFootRx = 0;
  let smoothRightFootRx = 0;
  let smoothLeftArmRx = 0;
  let smoothLeftArmRy = 0;
  let smoothLeftArmRz = 0.14;
  let smoothRightArmRx = 0;
  let smoothRightArmRy = 0;
  let smoothRightArmRz = -0.14;
  let smoothVisualYaw = null;

  let phoneProp = null;
  let bookProp = null;
  let coffeeProp = null;

  const partMeshes = [];
  let offlineMode = false;

  function applyMeshOfflineMaterial(mesh, isOff) {
    if (!mesh || !mesh.isMesh) return;
    if (!mesh.userData.baseMaterial) {
      mesh.userData.baseMaterial = mesh.material;
    }
    if (isOff) {
      if (!mesh.userData.offlineMaterial) {
        const cloned = mesh.userData.baseMaterial.clone();
        cloned.transparent = true;
        cloned.opacity = 0.42;
        cloned.depthWrite = false;
        if (cloned.color) {
          cloned.color = cloned.color.clone().lerp(new THREE.Color(0x94a3b8), 0.35);
        }
        mesh.userData.offlineMaterial = cloned;
      }
      mesh.material = mesh.userData.offlineMaterial;
      mesh.castShadow = false;
    } else {
      mesh.material = mesh.userData.baseMaterial;
      mesh.castShadow = Boolean(mesh.userData.baseCastShadow);
    }
  }

  function disposePartOfflineMaterials() {
    for (const m of partMeshes) {
      if (m?.userData?.offlineMaterial) {
        m.userData.offlineMaterial.dispose();
        m.userData.offlineMaterial = null;
      }
    }
    partMeshes.length = 0;
  }

  function attachPartMesh(pivot, mesh, posX = 0, posY = 0, posZ = 0, withOutline = false) {
    mesh.position.set(posX, posY, posZ);
    mesh.receiveShadow = true;
    mesh.userData.baseCastShadow = Boolean(mesh.castShadow);
    if (remotePeerIdTag) {
      mesh.userData.remotePeerId = remotePeerIdTag;
    }
    partMeshes.push(mesh);
    if (offlineMode) {
      applyMeshOfflineMaterial(mesh, true);
    }
    pivot.add(mesh);
    if (enableOutline && withOutline) {
      const outline = new THREE.Mesh(mesh.geometry, SHARED_OUTLINE_MAT);
      outline.position.set(posX, posY, posZ);
      outline.scale.setScalar(1.06);
      outline.visible = highlighted;
      outline.raycast = () => {};
      pivot.add(outline);
      outlineMeshes.push(outline);
    }
    return mesh;
  }

  function addDetail(pivot, geo, mat, x = 0, y = 0, z = 0, { rx = 0, ry = 0, rz = 0, shadow = false } = {}) {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = Boolean(castShadow && shadow);
    m.rotation.set(rx, ry, rz);
    return attachPartMesh(pivot, m, x, y, z, false);
  }

  function clearDirectChildMeshes(group) {
    for (let i = group.children.length - 1; i >= 0; i--) {
      const child = group.children[i];
      if (child.isMesh) {
        child.geometry?.dispose?.();
        group.remove(child);
      }
    }
  }

  function rebuildParts(cleanApp = currentAppearance) {
    outlineMeshes.length = 0;
    disposePartOfflineMaterials();
    disposeObjectGeometries(skirtPivot);
    disposeObjectGeometries(torsoPivot);
    torsoPivot.add(skirtPivot);
    skirtPivot.rotation.set(0, 0, 0);
    skirtPivot.scale.set(1, 1, 1);
    disposeObjectGeometries(headPivot);
    disposeObjectGeometries(leftArm);
    disposeObjectGeometries(rightArm);
    clearDirectChildMeshes(leftLeg);
    clearDirectChildMeshes(leftKnee);
    clearDirectChildMeshes(leftFoot);
    clearDirectChildMeshes(rightLeg);
    clearDirectChildMeshes(rightKnee);
    clearDirectChildMeshes(rightFoot);

    const app = sanitizeAppearance(cleanApp);
    const limbCast = Boolean(castShadow);
    const bodyGender = app.bodyGender || "neutral";
    const bodyHeight = clampBodyMetric(app.bodyHeight, 0.84, 1.16, 1.0);
    const bodyBuild = clampBodyMetric(app.bodyBuild, 0.82, 1.28, 1.0);
    const bodyDepthScale = 0.34 + bodyBuild * 0.66;

    // Apply user height & build to bodyPivot while counter-scaling headPivot so head stays a natural sphere!
    bodyPivot.scale.set(bodyBuild, bodyHeight, bodyDepthScale);
    const naturalHeadScale = Math.max(0.88, Math.min(1.12, 1.0 + (bodyHeight - 1.0) * 0.35 + (bodyBuild - 1.0) * 0.14));
    headPivot.scale.set(
      naturalHeadScale / bodyBuild,
      naturalHeadScale / bodyHeight,
      naturalHeadScale / bodyDepthScale,
    );

    const skinMat = getCorpMat(app.skin || "#f4f5f7", { roughness: 0.44, metalness: 0.02 });
    const whiteShirtMat = getCorpMat("#f8fafc", { roughness: 0.5, metalness: 0.02 });
    const darkButtonMat = getCorpMat("#14161a", { roughness: 0.35, metalness: 0.12 });
    const metalSilverMat = getCorpMat("#d8dde6", { roughness: 0.24, metalness: 0.8 });
    const beltLeatherMat = getCorpMat("#16181d", { roughness: 0.38, metalness: 0.08 });

    const topStyle = app.topStyle || "none";
    const bottomStyle = app.bottomStyle || "none";
    const hasShoes = Boolean(app.shoeColor && app.shoeColor !== "none");
    const hasSkirt = bottomStyle === "pencil_skirt" || bottomStyle === "midi_skirt";
    const hasTrousers = bottomStyle === "trousers";
    const isUntuckedTop = topStyle === "suit" || topStyle === "blazer_fem" || topStyle === "sweater";
    const tuckBottom = hasSkirt || (hasTrousers && !isUntuckedTop);

    const topMat = getCorpMat(app.topColor, {
      roughness: topStyle === "sweater" || topStyle === "turtleneck" ? 0.68 : topStyle === "blouse" ? 0.42 : 0.56,
      metalness: 0.03,
    });
    const bottomMat = getCorpMat(app.bottomColor, { roughness: 0.58, metalness: 0.03 });

    // =========================================================================
    // A. SCULPTED CONTOURED BASE FIGURINE (NATURAL SHOULDERS, NECK, 3D TORSO)
    // =========================================================================
    const torsoW = 0.312 * H;
    const torsoH = 0.394 * H;
    const torsoD = 0.198 * H;

    // Active torso geometry spec (updated by each top garment so collars, lapels, buttons, ties & bottoms NEVER clip!)
    let activeTorsoSpec = {
      width: torsoW,
      height: torsoH,
      depth: torsoD,
      yOffset: 0,
      waistTaper: 0.9,
      chestFull: 1.05,
      gender: bodyGender,
      tuckBottom,
    };

    // Subtle sculpted neck bridging sloped shoulders smoothly into head
    const neckGeo = new THREE.CylinderGeometry(0.052 * H, 0.064 * H, 0.058 * H, 24);
    addDetail(torsoPivot, neckGeo, skinMat, 0, torsoH - 0.002 * H, 0);

    // Only render bare-skin torso when wearing no top garment (prevents white bleed-through)
    if (topStyle === "none") {
      const torsoGeo = createSculptedTorsoGeometry(torsoW, torsoH, torsoD, activeTorsoSpec);
      const torsoMesh = new THREE.Mesh(torsoGeo, skinMat);
      torsoMesh.castShadow = Boolean(castShadow);
      attachPartMesh(torsoPivot, torsoMesh, 0, 0, 0, true);
    }

    const headGeo = new THREE.SphereGeometry(1, 36, 28);
    headGeo.scale(0.164 * H, 0.162 * H, 0.163 * H);
    headGeo.computeVertexNormals();
    const headMesh = new THREE.Mesh(headGeo, skinMat);
    headMesh.castShadow = Boolean(castShadow);
    attachPartMesh(headPivot, headMesh, 0, 0.162 * H, 0, true);

    const armLen = 0.316 * H;
    const armRTop = 0.043 * H;
    const armRBot = 0.044 * H;

    // When wearing sleeves, ONLY render the exposed lower wrist/hand so bare skin NEVER Z-fights through sleeves!
    if (topStyle === "none") {
      const lArmMesh = new THREE.Mesh(createFigurineArmGeometry(armLen, armRTop, armRBot), skinMat);
      lArmMesh.castShadow = limbCast;
      attachPartMesh(leftArm, lArmMesh, 0.012 * H, 0.006 * H, 0, true);

      const rArmMesh = new THREE.Mesh(createFigurineArmGeometry(armLen, armRTop, armRBot), skinMat);
      rArmMesh.castShadow = limbCast;
      attachPartMesh(rightArm, rArmMesh, -0.012 * H, 0.006 * H, 0, true);
    }

    // Articulated 2-segment tapered legs (thigh + shin)
    // When wearing trousers, use bottomMat directly on the legs so zero white skin can ever clip through!
    const legMat = hasTrousers ? bottomMat : skinMat;
    const thighRX = (hasTrousers ? 0.064 : 0.056) * H;
    const thighRZ = (hasTrousers ? 0.072 : 0.062) * H;
    const kneeRX = (hasTrousers ? 0.055 : 0.048) * H;
    const kneeRZ = (hasTrousers ? 0.06 : 0.052) * H;
    const ankleRX = (hasTrousers ? 0.047 : 0.041) * H;
    const ankleRZ = (hasTrousers ? 0.051 : 0.044) * H;
    const shinSegLen = hasShoes ? SHIN_LEN - 0.018 * H : SHIN_LEN - 0.014 * H;

    const lThighMesh = new THREE.Mesh(
      createSculptedLimbSegment(THIGH_LEN, thighRX, thighRZ, kneeRX, kneeRZ),
      legMat,
    );
    lThighMesh.castShadow = limbCast;
    attachPartMesh(leftLeg, lThighMesh, 0, 0, 0, true);

    const rThighMesh = new THREE.Mesh(
      createSculptedLimbSegment(THIGH_LEN, thighRX, thighRZ, kneeRX, kneeRZ),
      legMat,
    );
    rThighMesh.castShadow = limbCast;
    attachPartMesh(rightLeg, rThighMesh, 0, 0, 0, true);

    const lShinMesh = new THREE.Mesh(
      createSculptedLimbSegment(shinSegLen, kneeRX, kneeRZ, ankleRX, ankleRZ),
      legMat,
    );
    lShinMesh.castShadow = limbCast;
    attachPartMesh(leftKnee, lShinMesh, 0, 0, 0, true);

    const rShinMesh = new THREE.Mesh(
      createSculptedLimbSegment(shinSegLen, kneeRX, kneeRZ, ankleRX, ankleRZ),
      legMat,
    );
    rShinMesh.castShadow = limbCast;
    attachPartMesh(rightKnee, rShinMesh, 0, 0, 0, true);

    // =========================================================================
    // B. CORPORATE TOP GARMENTS (topStyle + topColor)
    // =========================================================================
    const addSleeves = (mat, { coverFrac = 0.74, whiteCuff = false, cuffButtons = false } = {}) => {
      const radialPad = 0.0065 * H;
      // Exposed hand-only mesh tucked cleanly inside sleeve cuff (zero sleeve Z-fighting!)
      const lHandMesh = new THREE.Mesh(createFigurineHandGeometry(armLen, armRTop, armRBot, coverFrac), skinMat);
      lHandMesh.castShadow = limbCast;
      attachPartMesh(leftArm, lHandMesh, 0.012 * H, 0.006 * H, 0, true);

      const rHandMesh = new THREE.Mesh(createFigurineHandGeometry(armLen, armRTop, armRBot, coverFrac), skinMat);
      rHandMesh.castShadow = limbCast;
      attachPartMesh(rightArm, rHandMesh, -0.012 * H, 0.006 * H, 0, true);

      // Tailored full sleeve wrapping shoulder cap down to cuff
      addDetail(leftArm, createFigurineSleeveGeometry(armLen, armRTop, armRBot, coverFrac, radialPad), mat, 0.012 * H, 0.006 * H, 0, { shadow: true });
      addDetail(rightArm, createFigurineSleeveGeometry(armLen, armRTop, armRBot, coverFrac, radialPad), mat, -0.012 * H, 0.006 * H, 0, { shadow: true });

      const cuffY = -armLen * coverFrac + 0.006 * H;
      if (whiteCuff) {
        const cuffGeoL = new THREE.CylinderGeometry(0.0445 * H, 0.0455 * H, 0.022 * H, 20);
        cuffGeoL.scale(1, 1, 0.94);
        addDetail(leftArm, cuffGeoL, whiteShirtMat, 0.012 * H, cuffY - 0.01 * H, 0);
        const cuffGeoR = new THREE.CylinderGeometry(0.0445 * H, 0.0455 * H, 0.022 * H, 20);
        cuffGeoR.scale(1, 1, 0.94);
        addDetail(rightArm, cuffGeoR, whiteShirtMat, -0.012 * H, cuffY - 0.01 * H, 0);
      }
      if (cuffButtons) {
        const btnGeo = new THREE.SphereGeometry(0.0055 * H, 10, 8);
        addDetail(leftArm, btnGeo, darkButtonMat, 0.012 * H, cuffY + 0.018 * H, 0.047 * H);
        addDetail(leftArm, btnGeo.clone(), darkButtonMat, 0.012 * H, cuffY + 0.032 * H, 0.047 * H);
        addDetail(rightArm, btnGeo.clone(), darkButtonMat, -0.012 * H, cuffY + 0.018 * H, 0.047 * H);
        addDetail(rightArm, btnGeo.clone(), darkButtonMat, -0.012 * H, cuffY + 0.032 * H, 0.047 * H);
      }
    };

    const addShirtCollar = (collarMat) => {
      const bandGeo = new THREE.CylinderGeometry(0.063 * H, 0.077 * H, 0.034 * H, 24);
      addDetail(torsoPivot, bandGeo, collarMat, 0, torsoH - 0.014 * H, 0.004 * H);
      const colY = torsoH - 0.032 * H;
      const colZ = sampleTorsoFront(colY, 0.034 * H, activeTorsoSpec).zFront + 0.005 * H;
      const wingGeo = new RoundedBoxGeometry(0.052 * H, 0.028 * H, 0.011 * H, 3, 0.004 * H);
      addDetail(torsoPivot, wingGeo, collarMat, 0.034 * H, colY, colZ, { rx: -0.24, ry: 0.34, rz: -0.28 });
      addDetail(torsoPivot, wingGeo.clone(), collarMat, -0.034 * H, colY, colZ, { rx: -0.24, ry: -0.34, rz: 0.28 });
    };

    if (topStyle === "suit" || topStyle === "blazer_fem") {
      const isFem = topStyle === "blazer_fem";
      const jW = (isFem ? 0.318 : 0.328) * H;
      const jH = (isFem ? 0.382 : 0.396) * H;
      const jD = (isFem ? 0.208 : 0.214) * H;
      const jYOff = isFem ? 0.012 * H : 0;
      activeTorsoSpec = {
        width: jW,
        height: jH,
        depth: jD,
        yOffset: jYOff,
        waistTaper: isFem ? 0.84 : 0.9,
        chestFull: isFem ? 1.07 : 1.06,
        gender: bodyGender,
        tuckBottom: hasSkirt,
      };
      const jacketMesh = new THREE.Mesh(
        createSculptedTorsoGeometry(jW, jH, jD, activeTorsoSpec),
        topMat,
      );
      jacketMesh.castShadow = Boolean(castShadow);
      attachPartMesh(torsoPivot, jacketMesh, 0, jYOff, 0, true);

      // Contoured white shirt V-opening & tailored lapels hugging exact chest surface (zero clipping on all genders!)
      const vTopY = torsoH - 0.026 * H;
      const vTopW = (isFem ? 0.062 : 0.056) * H;
      const vDepth = (isFem ? 0.162 : 0.146) * H;
      const vMat = getCorpMat("#f8fafc", { roughness: 0.5, metalness: 0.02, side: THREE.DoubleSide });
      addDetail(torsoPivot, createContouredVPanelGeometry(H, activeTorsoSpec, vTopY, vTopW, vDepth, 0.0038 * H), vMat, 0, 0, 0);

      const lapelMat = getCorpMat(app.topColor, { roughness: 0.44, metalness: 0.05, side: THREE.DoubleSide });
      addDetail(torsoPivot, createContouredLapelGeometry(H, activeTorsoSpec, 1, vTopY - 0.004 * H, vDepth + 0.012 * H, isFem), lapelMat, 0, 0, 0);
      addDetail(torsoPivot, createContouredLapelGeometry(H, activeTorsoSpec, -1, vTopY - 0.004 * H, vDepth + 0.012 * H, isFem), lapelMat, 0, 0, 0);

      if (!isFem) {
        addShirtCollar(whiteShirtMat);
        const btnGeo = new THREE.CylinderGeometry(0.0085 * H, 0.0085 * H, 0.006 * H, 12);
        btnGeo.rotateX(Math.PI * 0.5);
        for (const by of [0.175, 0.118]) {
          const bz = sampleTorsoFront(by * H, 0, activeTorsoSpec).zFront + 0.0035 * H;
          addDetail(torsoPivot, btnGeo.clone(), darkButtonMat, 0, by * H, bz);
        }
        const pocketGeo = new RoundedBoxGeometry(0.06 * H, 0.015 * H, 0.008 * H, 2, 0.003 * H);
        const pkZ = sampleTorsoFront(0.116 * H, 0.078 * H, activeTorsoSpec).zFront + 0.0035 * H;
        addDetail(torsoPivot, pocketGeo, lapelMat, 0.078 * H, 0.116 * H, pkZ, { ry: 0.28 });
        addDetail(torsoPivot, pocketGeo.clone(), lapelMat, -0.078 * H, 0.116 * H, pkZ, { ry: -0.28 });
      } else {
        const btnGeo = new THREE.CylinderGeometry(0.008 * H, 0.008 * H, 0.006 * H, 12);
        btnGeo.rotateX(Math.PI * 0.5);
        const bz = sampleTorsoFront(0.158 * H, 0, activeTorsoSpec).zFront + 0.0035 * H;
        addDetail(torsoPivot, btnGeo, darkButtonMat, 0, 0.158 * H, bz);
      }
      addSleeves(topMat, { coverFrac: isFem ? 0.71 : 0.74, whiteCuff: !isFem });
    } else if (topStyle === "shirt") {
      const shW = 0.318 * H;
      const shH = 0.392 * H;
      const shD = 0.204 * H;
      activeTorsoSpec = {
        width: shW,
        height: shH,
        depth: shD,
        yOffset: 0.002 * H,
        waistTaper: 0.89,
        chestFull: 1.05,
        gender: bodyGender,
        tuckBottom,
      };
      const shirtMesh = new THREE.Mesh(
        createSculptedTorsoGeometry(shW, shH, shD, activeTorsoSpec),
        topMat,
      );
      shirtMesh.castShadow = Boolean(castShadow);
      attachPartMesh(torsoPivot, shirtMesh, 0, 0.002 * H, 0, true);
      addShirtCollar(topMat);
      const btnGeo = new THREE.CylinderGeometry(0.0072 * H, 0.0072 * H, 0.006 * H, 12);
      btnGeo.rotateX(Math.PI * 0.5);
      for (const by of [0.295, 0.23, 0.165, 0.108]) {
        const bz = sampleTorsoFront(by * H, 0, activeTorsoSpec).zFront + 0.0035 * H;
        addDetail(torsoPivot, btnGeo.clone(), darkButtonMat, 0, by * H, bz);
      }
      addSleeves(topMat, { coverFrac: 0.74, cuffButtons: true });
    } else if (topStyle === "sweater") {
      const swW = 0.328 * H;
      const swH = 0.398 * H;
      const swD = 0.214 * H;
      activeTorsoSpec = {
        width: swW,
        height: swH,
        depth: swD,
        yOffset: 0,
        waistTaper: 0.92,
        chestFull: 1.06,
        gender: bodyGender,
        tuckBottom: hasSkirt,
      };
      const swMesh = new THREE.Mesh(
        createSculptedTorsoGeometry(swW, swH, swD, activeTorsoSpec),
        topMat,
      );
      swMesh.castShadow = Boolean(castShadow);
      attachPartMesh(torsoPivot, swMesh, 0, 0, 0, true);
      const swNeckGeo = new THREE.TorusGeometry(0.064 * H, 0.015 * H, 12, 28);
      swNeckGeo.rotateX(Math.PI * 0.5);
      addDetail(torsoPivot, swNeckGeo, topMat, 0, torsoH - 0.014 * H, 0.002 * H);
      addSleeves(topMat, { coverFrac: 0.74 });
    } else if (topStyle === "turtleneck") {
      const tnW = 0.32 * H;
      const tnH = 0.396 * H;
      const tnD = 0.206 * H;
      activeTorsoSpec = {
        width: tnW,
        height: tnH,
        depth: tnD,
        yOffset: 0,
        waistTaper: 0.89,
        chestFull: 1.05,
        gender: bodyGender,
        tuckBottom,
      };
      const tnMesh = new THREE.Mesh(
        createSculptedTorsoGeometry(tnW, tnH, tnD, activeTorsoSpec),
        topMat,
      );
      tnMesh.castShadow = Boolean(castShadow);
      attachPartMesh(torsoPivot, tnMesh, 0, 0, 0, true);
      const tnCollar = new THREE.CylinderGeometry(0.064 * H, 0.076 * H, 0.056 * H, 28);
      addDetail(torsoPivot, tnCollar, topMat, 0, torsoH - 0.002 * H, 0);
      addSleeves(topMat, { coverFrac: 0.75 });
    } else if (topStyle === "vest") {
      const shW = 0.312 * H;
      const shH = 0.392 * H;
      const shD = 0.202 * H;
      const vestPad = 0.01 * H;
      const baseShirtSpec = {
        width: shW,
        height: shH,
        depth: shD,
        yOffset: 0.002 * H,
        waistTaper: 0.89,
        chestFull: 1.04,
        gender: bodyGender,
        tuckBottom,
      };
      const baseShirtMesh = new THREE.Mesh(
        createSculptedTorsoGeometry(shW, shH, shD, baseShirtSpec),
        whiteShirtMat,
      );
      baseShirtMesh.castShadow = Boolean(castShadow);
      attachPartMesh(torsoPivot, baseShirtMesh, 0, 0.002 * H, 0, true);
      addSleeves(whiteShirtMat, { coverFrac: 0.74, cuffButtons: true });

      // Contoured waistcoat shell built strictly outside the shirt in identical u-space (ZERO poke-through!)
      activeTorsoSpec = {
        width: shW + vestPad * 2,
        height: shH,
        depth: shD + vestPad * 2,
        yOffset: 0.002 * H,
        waistTaper: 0.89,
        chestFull: 1.04,
        gender: bodyGender,
        tuckBottom,
      };
      addDetail(
        torsoPivot,
        createSculptedVestGeometry(shW, shH, shD, baseShirtSpec, vestPad),
        topMat,
        0,
        0.002 * H,
        0,
        { shadow: true },
      );
      // Tailored shoulder straps bridging upper vest smoothly around shirt collar
      const strapGeo = new RoundedBoxGeometry(0.056 * H, 0.072 * H, 0.132 * H, 4, 0.016 * H);
      addDetail(torsoPivot, strapGeo, topMat, 0.088 * H, 0.34 * H, 0.004 * H, { rz: 0.24 });
      addDetail(torsoPivot, strapGeo.clone(), topMat, -0.088 * H, 0.34 * H, 0.004 * H, { rz: -0.24 });
      addShirtCollar(whiteShirtMat);

      const vMat = getCorpMat("#f8fafc", { roughness: 0.5, metalness: 0.02, side: THREE.DoubleSide });
      addDetail(torsoPivot, createContouredVPanelGeometry(H, activeTorsoSpec, 0.326 * H, 0.064 * H, 0.128 * H, 0.0038 * H), vMat, 0, 0, 0);

      const btnGeo = new THREE.CylinderGeometry(0.0075 * H, 0.0075 * H, 0.006 * H, 12);
      btnGeo.rotateX(Math.PI * 0.5);
      for (const by of [0.185, 0.135, 0.088]) {
        const bz = sampleTorsoFront(by * H, 0, activeTorsoSpec).zFront + 0.0035 * H;
        addDetail(torsoPivot, btnGeo.clone(), darkButtonMat, 0, by * H, bz);
      }
    } else if (topStyle === "blouse") {
      const blW = 0.316 * H;
      const blH = 0.392 * H;
      const blD = 0.204 * H;
      activeTorsoSpec = {
        width: blW,
        height: blH,
        depth: blD,
        yOffset: 0.002 * H,
        waistTaper: 0.85,
        chestFull: 1.07,
        gender: bodyGender,
        tuckBottom,
      };
      const blMesh = new THREE.Mesh(
        createSculptedTorsoGeometry(blW, blH, blD, activeTorsoSpec),
        topMat,
      );
      blMesh.castShadow = Boolean(castShadow);
      attachPartMesh(torsoPivot, blMesh, 0, 0.002 * H, 0, true);
      const trimGeo = new THREE.TorusGeometry(0.07 * H, 0.011 * H, 10, 26);
      trimGeo.rotateX(Math.PI * 0.5);
      trimGeo.scale(1.12, 1, 0.88);
      addDetail(torsoPivot, trimGeo, topMat, 0, torsoH - 0.02 * H, 0.006 * H);
      addSleeves(topMat, { coverFrac: 0.7 });
    }

    // Align shoulder pivots smoothly to the active torso shoulder width so arms never clip into chest/ribs
    const shoulderSample = sampleTorsoFront(0.322 * H, 0, activeTorsoSpec);
    const armOffsetX = Math.max(0.126 * H, shoulderSample.halfW - 0.018 * H);
    leftArm.position.x = armOffsetX;
    rightArm.position.x = -armOffsetX;

    // =========================================================================
    // C. CORPORATE BOTTOMS (bottomStyle + bottomColor) — ZERO HIP/LEG CLIPPING
    // =========================================================================
    const waistSample = sampleTorsoFront(0.095 * H, 0, { ...activeTorsoSpec, tuckBottom: false });
    const hipSample = sampleTorsoFront(0.052 * H, 0, { ...activeTorsoSpec, tuckBottom: false });

    if (hasTrousers) {
      if (isUntuckedTop) {
        // Untucked jacket/sweater drapes cleanly OVER the trousers: keep pelvis slightly tucked inside jacket hem (zero Z-fighting!)
        const hipW = Math.max(0.285 * H, hipSample.halfW * 1.82);
        const hipD = Math.max(0.184 * H, hipSample.halfD * 1.78);
        addDetail(
          torsoPivot,
          createSculptedPelvisGeometry(hipW, 0.092 * H, hipD),
          bottomMat,
          0,
          -0.028 * H,
          0,
          { shadow: true },
        );
      } else {
        // Tucked top: pelvis cleanly wraps hips & leg sockets over the tucked top hem
        const hipW = Math.max(0.318 * H, hipSample.halfW * 2.02 + 0.012 * H);
        const hipD = Math.max(0.212 * H, hipSample.halfD * 2.02 + 0.012 * H);
        addDetail(
          torsoPivot,
          createSculptedPelvisGeometry(hipW, 0.132 * H, hipD),
          bottomMat,
          0,
          -0.024 * H,
          0,
          { shadow: true },
        );

        // Tailored leather belt + brushed silver buckle sized dynamically to the active waist
        const beltW = Math.max(0.308 * H, waistSample.halfW * 2.02 + 0.014 * H);
        const beltD = Math.max(0.206 * H, waistSample.halfD * 2.02 + 0.014 * H);
        const beltGeo = createSculptedPelvisGeometry(beltW, 0.035 * H, beltD);
        addDetail(torsoPivot, beltGeo, beltLeatherMat, 0, 0.064 * H, 0);
        const buckleGeo = new RoundedBoxGeometry(0.048 * H, 0.029 * H, 0.013 * H, 3, 0.005 * H);
        addDetail(torsoPivot, buckleGeo, metalSilverMat, 0, 0.081 * H, beltD * 0.5 + 0.002 * H);
      }
    } else if (bottomStyle === "pencil_skirt" || bottomStyle === "midi_skirt") {
      const isMidi = bottomStyle === "midi_skirt";
      const skH = (isMidi ? 0.268 : 0.232) * H;
      const topW = Math.max(0.318 * H, Math.max(waistSample.halfW, hipSample.halfW) * 2.02 + 0.016 * H);
      const topD = Math.max(0.214 * H, Math.max(waistSample.halfD, hipSample.halfD) * 2.02 + 0.018 * H);
      const botW = isMidi ? Math.max(0.39 * H, topW * 1.18) : Math.max(0.312 * H, topW * 0.96);
      const botD = isMidi ? Math.max(0.26 * H, topD * 1.2) : Math.max(0.212 * H, topD * 0.98);
      const skGeo = createSkirtGeometry(H, { topW, botW, topD, botD, height: skH });
      const skirtMat = getCorpMat(app.bottomColor, { roughness: 0.58, metalness: 0.03, side: THREE.DoubleSide });
      // Attach skirt to articulated skirtPivot (origin at waist y = 0.098*H) so it tilts smoothly when sitting/crouching!
      addDetail(skirtPivot, skGeo, skirtMat, 0, -skH * 0.5 + 0.004 * H, 0, { shadow: true });

      const beltW = topW + 0.006 * H;
      const beltD = topD + 0.006 * H;
      addDetail(torsoPivot, createSculptedPelvisGeometry(beltW, 0.03 * H, beltD), beltLeatherMat, 0, 0.078 * H, 0);
      if (!isMidi) {
        addDetail(
          torsoPivot,
          new RoundedBoxGeometry(0.034 * H, 0.024 * H, 0.012 * H, 2, 0.004 * H),
          metalSilverMat,
          0,
          0.093 * H,
          beltD * 0.5 + 0.002 * H,
        );
      }
    }

    // =========================================================================
    // D. SLEEK SCULPTED SHOES OR ORGANIC FEET (attached to leftFoot / rightFoot)
    // =========================================================================
    if (hasShoes) {
      const shoeMat = getCorpMat(app.shoeColor, { roughness: 0.22, metalness: 0.1 });
      const soleMat = getCorpMat("#14161a", { roughness: 0.62, metalness: 0.04 });

      addDetail(leftFoot, createSculptedShoeGeometry(H, { hasSkirt }), shoeMat, 0, 0, 0, { shadow: true });
      addDetail(leftFoot, createSculptedShoeGeometry(H, { hasSkirt, isSole: true }), soleMat, 0, 0, 0);

      addDetail(rightFoot, createSculptedShoeGeometry(H, { hasSkirt }), shoeMat, 0, 0, 0, { shadow: true });
      addDetail(rightFoot, createSculptedShoeGeometry(H, { hasSkirt, isSole: true }), soleMat, 0, 0, 0);
    } else {
      addDetail(leftFoot, createSculptedShoeGeometry(H, { hasSkirt: true }), skinMat, 0, 0, 0, { shadow: true });
      addDetail(rightFoot, createSculptedShoeGeometry(H, { hasSkirt: true }), skinMat, 0, 0, 0, { shadow: true });
    }

    // =========================================================================
    // E. CORPORATE ACCESSORIES (accessory + accessoryColor) — CONTOUR-ALIGNED
    // =========================================================================
    const acc = app.accessory || "none";
    const accMat = getCorpMat(app.accessoryColor, {
      roughness: acc === "pearls" ? 0.18 : acc === "silk_scarf" ? 0.3 : acc === "briefcase" || acc === "tote_bag" ? 0.42 : 0.36,
      metalness: acc === "pearls" ? 0.14 : 0.05,
    });

    if (acc === "tie") {
      const knotY = torsoH - 0.038 * H;
      const knotZ = sampleTorsoFront(knotY, 0, activeTorsoSpec).zFront + 0.005 * H;
      addDetail(torsoPivot, createTieKnotGeometry(H), accMat, 0, knotY, knotZ, { rx: -0.14, shadow: true });
      addDetail(torsoPivot, createContouredTieGeometry(H, activeTorsoSpec, knotY - 0.01 * H), accMat, 0, 0, 0, { shadow: true });
    } else if (acc === "bowtie") {
      const bowY = torsoH - 0.034 * H;
      const bowZ = sampleTorsoFront(bowY, 0, activeTorsoSpec).zFront + 0.008 * H;
      const wingShape = new THREE.Shape();
      wingShape.moveTo(0, 0.008 * H);
      wingShape.lineTo(0.052 * H, 0.026 * H);
      wingShape.lineTo(0.052 * H, -0.026 * H);
      wingShape.lineTo(0, -0.008 * H);
      wingShape.closePath();
      const wingGeo = new THREE.ExtrudeGeometry(wingShape, { depth: 0.012 * H, bevelEnabled: true, bevelThickness: 0.004 * H, bevelSize: 0.003 * H, bevelSegments: 2 });
      addDetail(torsoPivot, wingGeo, accMat, 0.004 * H, bowY, bowZ, { rx: -0.14, ry: -0.14 });
      const wingGeoL = wingGeo.clone();
      wingGeoL.scale(-1, 1, 1);
      addDetail(torsoPivot, wingGeoL, accMat, -0.004 * H, bowY, bowZ, { rx: -0.14, ry: 0.14 });
      addDetail(torsoPivot, new RoundedBoxGeometry(0.024 * H, 0.024 * H, 0.022 * H, 3, 0.006 * H), accMat, 0, bowY, bowZ + 0.004 * H);
    } else if (acc === "silk_scarf") {
      const neckRing = new THREE.TorusGeometry(0.073 * H, 0.017 * H, 12, 28);
      neckRing.rotateX(Math.PI * 0.5);
      neckRing.scale(1.08, 1, 0.94);
      addDetail(torsoPivot, neckRing, accMat, 0, torsoH - 0.018 * H, 0.004 * H, { shadow: true });
      const knotY = torsoH - 0.038 * H;
      const knotZ = sampleTorsoFront(knotY, 0.038 * H, activeTorsoSpec).zFront + 0.009 * H;
      addDetail(torsoPivot, new THREE.SphereGeometry(0.022 * H, 14, 12), accMat, 0.038 * H, knotY, knotZ);
      const midZ = sampleTorsoFront(knotY - 0.075 * H, 0.038 * H, activeTorsoSpec).zFront + 0.008 * H;
      const tailPitch = Math.atan2(midZ - knotZ, 0.075 * H);
      const tailShape = new THREE.Shape();
      tailShape.moveTo(-0.018 * H, 0);
      tailShape.lineTo(0.018 * H, 0);
      tailShape.lineTo(0.028 * H, -0.135 * H);
      tailShape.lineTo(-0.006 * H, -0.155 * H);
      tailShape.lineTo(-0.024 * H, -0.125 * H);
      tailShape.closePath();
      const tailGeo = new THREE.ExtrudeGeometry(tailShape, { depth: 0.007 * H, bevelEnabled: true, bevelThickness: 0.003 * H, bevelSize: 0.003 * H, bevelSegments: 2 });
      addDetail(torsoPivot, tailGeo, accMat, 0.042 * H, knotY - 0.004 * H, knotZ + 0.002 * H, { rx: -tailPitch - 0.04, rz: -0.1 });
      addDetail(torsoPivot, tailGeo.clone(), accMat, 0.026 * H, knotY - 0.008 * H, knotZ + 0.007 * H, { rx: -tailPitch - 0.04, rz: 0.16 });
    } else if (acc === "pearls") {
      const pearlCount = 16;
      const pearlGeo = new THREE.SphereGeometry(0.0115 * H, 12, 10);
      for (let i = 0; i < pearlCount; i++) {
        const theta = (i / pearlCount) * Math.PI * 2;
        const frontDip = Math.max(0, Math.cos(theta));
        const py = torsoH - 0.022 * H - frontDip * 0.042 * H;
        const px = Math.sin(theta) * 0.082 * H;
        const surfZ = Math.cos(theta) >= 0
          ? sampleTorsoFront(py, px, activeTorsoSpec).zFront + 0.008 * H
          : Math.cos(theta) * 0.082 * H;
        addDetail(torsoPivot, i === 0 ? pearlGeo : pearlGeo.clone(), accMat, px, py, surfZ);
      }
    } else if (acc === "lanyard") {
      const topStrapY = torsoH - 0.032 * H;
      const clipY = torsoH - 0.184 * H;
      const topZ = sampleTorsoFront(topStrapY, 0.056 * H, activeTorsoSpec).zFront + 0.007 * H;
      const clipZ = sampleTorsoFront(clipY, 0, activeTorsoSpec).zFront + 0.01 * H;
      const midZ = Math.max(topZ, clipZ, sampleTorsoFront((topStrapY + clipY) * 0.5, 0.028 * H, activeTorsoSpec).zFront + 0.008 * H);
      const strapPitch = Math.atan2(clipZ - topZ, topStrapY - clipY);
      const strapL = new RoundedBoxGeometry(0.014 * H, 0.17 * H, 0.006 * H, 2, 0.002 * H);
      addDetail(torsoPivot, strapL, accMat, 0.034 * H, (topStrapY + clipY) * 0.5, midZ, { rx: -strapPitch, rz: -0.34 });
      addDetail(torsoPivot, strapL.clone(), accMat, -0.034 * H, (topStrapY + clipY) * 0.5, midZ, { rx: -strapPitch, rz: 0.34 });

      const badgeY = torsoH - 0.232 * H;
      const badgeZ = Math.max(clipZ, sampleTorsoFront(badgeY, 0, activeTorsoSpec).zFront + 0.01 * H);
      addDetail(torsoPivot, new RoundedBoxGeometry(0.016 * H, 0.018 * H, 0.01 * H, 2, 0.003 * H), metalSilverMat, 0, clipY, badgeZ);
      addDetail(torsoPivot, new RoundedBoxGeometry(0.068 * H, 0.086 * H, 0.008 * H, 2, 0.003 * H), whiteShirtMat, 0, badgeY, badgeZ, { shadow: true });
      addDetail(torsoPivot, new RoundedBoxGeometry(0.068 * H, 0.018 * H, 0.0095 * H, 2, 0.002 * H), accMat, 0, torsoH - 0.199 * H, badgeZ + 0.0008 * H);
      addDetail(torsoPivot, new RoundedBoxGeometry(0.024 * H, 0.026 * H, 0.0095 * H, 2, 0.002 * H), darkButtonMat, -0.014 * H, torsoH - 0.234 * H, badgeZ + 0.0008 * H);
    } else if (acc === "briefcase") {
      const bx = -0.024 * H;
      const by = -armLen - 0.062 * H;
      addDetail(rightArm, new RoundedBoxGeometry(0.052 * H, 0.142 * H, 0.205 * H, 5, 0.012 * H), accMat, bx, by, 0, { shadow: true });
      const handleGeo = new THREE.TorusGeometry(0.036 * H, 0.007 * H, 8, 16, Math.PI);
      handleGeo.rotateY(Math.PI * 0.5);
      addDetail(rightArm, handleGeo, accMat, bx, by + 0.068 * H, 0);
      const claspGeo = new RoundedBoxGeometry(0.056 * H, 0.018 * H, 0.016 * H, 2, 0.003 * H);
      addDetail(rightArm, claspGeo, metalSilverMat, bx, by + 0.038 * H, 0.052 * H);
      addDetail(rightArm, claspGeo.clone(), metalSilverMat, bx, by + 0.038 * H, -0.052 * H);
    } else if (acc === "tote_bag") {
      const bx = -0.026 * H;
      const by = -armLen - 0.072 * H;
      const toteGeo = new RoundedBoxGeometry(0.068 * H, 0.165 * H, 0.185 * H, 5, 0.014 * H);
      addDetail(rightArm, toteGeo, accMat, bx, by, 0, { shadow: true });
      const strapGeo = new THREE.TorusGeometry(0.048 * H, 0.0065 * H, 8, 18, Math.PI);
      strapGeo.rotateY(Math.PI * 0.5);
      addDetail(rightArm, strapGeo, accMat, bx + 0.018 * H, by + 0.076 * H, 0);
      addDetail(rightArm, strapGeo.clone(), accMat, bx - 0.018 * H, by + 0.076 * H, 0);
      addDetail(rightArm, new RoundedBoxGeometry(0.072 * H, 0.01 * H, 0.042 * H, 2, 0.002 * H), metalSilverMat, bx, by + 0.052 * H, 0);
    }

    // =========================================================================
    // F. EXECUTIVE EYEWEAR (eyeStyle — no cartoon faces, pure sleek frames)
    // =========================================================================
    const eyeStyle = app.eyeStyle || "none";
    if (eyeStyle !== "none") {
      const frameMat = getCorpMat("#181a20", { roughness: 0.25, metalness: 0.45 });
      const lensMat = getCorpMat(eyeStyle === "shades" ? "#111318" : "#dce8f5", {
        roughness: 0.08,
        metalness: 0.12,
        transparent: true,
        opacity: eyeStyle === "shades" ? 0.86 : 0.22,
      });
      const gy = 0.172 * H;
      const gz = 0.168 * H;
      const sepX = 0.056 * H;

      if (eyeStyle === "round") {
        const rimGeo = new THREE.TorusGeometry(0.04 * H, 0.005 * H, 10, 28);
        const diskGeo = new THREE.CircleGeometry(0.037 * H, 24);
        addDetail(headPivot, rimGeo, frameMat, sepX, gy, gz, { ry: 0.18 });
        addDetail(headPivot, rimGeo.clone(), frameMat, -sepX, gy, gz, { ry: -0.18 });
        addDetail(headPivot, diskGeo, lensMat, sepX, gy, gz, { ry: 0.18 });
        addDetail(headPivot, diskGeo.clone(), lensMat, -sepX, gy, gz, { ry: -0.18 });
      } else {
        const isCat = eyeStyle === "cat_eye";
        const isShades = eyeStyle === "shades";
        const fw = (isShades ? 0.092 : 0.086) * H;
        const fh = (isShades ? 0.054 : 0.05) * H;
        const fr = 0.012 * H;
        const border = 0.009 * H;
        const lensGeo = new THREE.ExtrudeGeometry(
          createGlassesFrameShape(fw - border * 1.4, fh - border * 1.4, Math.max(0.002, fr - border * 0.4), isCat),
          { depth: 0.003 * H, bevelEnabled: false },
        );
        const rimGeo = new THREE.ExtrudeGeometry(
          createGlassesHollowRimShape(fw, fh, fr, border, isCat),
          { depth: 0.007 * H, bevelEnabled: true, bevelThickness: 0.002 * H, bevelSize: 0.0018 * H, bevelSegments: 2 },
        );
        addDetail(headPivot, rimGeo, frameMat, sepX, gy, gz - 0.005 * H, { ry: 0.18 });
        addDetail(headPivot, lensGeo, lensMat, sepX, gy, gz - 0.003 * H, { ry: 0.18 });

        const rimGeoL = rimGeo.clone();
        rimGeoL.scale(-1, 1, 1);
        const lensGeoL = lensGeo.clone();
        lensGeoL.scale(-1, 1, 1);
        addDetail(headPivot, rimGeoL, frameMat, -sepX, gy, gz - 0.005 * H, { ry: -0.18 });
        addDetail(headPivot, lensGeoL, lensMat, -sepX, gy, gz - 0.003 * H, { ry: -0.18 });
      }
      addDetail(headPivot, new RoundedBoxGeometry(0.032 * H, 0.007 * H, 0.007 * H, 2, 0.0025 * H), frameMat, 0, gy + 0.006 * H, gz + 0.004 * H);
      const templeGeo = new RoundedBoxGeometry(0.006 * H, 0.007 * H, 0.155 * H, 2, 0.002 * H);
      addDetail(headPivot, templeGeo, frameMat, 0.146 * H, gy + 0.005 * H, 0.078 * H, { ry: -0.26 });
      addDetail(headPivot, templeGeo.clone(), frameMat, -0.146 * H, gy + 0.005 * H, 0.078 * H, { ry: 0.26 });
    }

    // =========================================================================
    // G. SCULPTURAL HAIR & HEADBAND (hairStyle + hairColor) — HAT-COMPATIBLE!
    // =========================================================================
    const hairStyle = app.hairStyle || "none";
    const hatStyle = app.hatStyle || "none";
    const CROWN_HATS = new Set(["cap", "cap_back", "beanie", "beret", "fedora"]);
    const hasCrownHat = CROWN_HATS.has(hatStyle);
    const hasWideHair = hairStyle === "bob" || hairStyle === "long_waves" || hairStyle === "curly";
    const hcY = 0.162 * H;

    if (hairStyle !== "none") {
      const hairMat = getCorpMat(app.hairColor, { roughness: 0.48, metalness: 0.04, side: THREE.DoubleSide });
      const hairSolidMat = getCorpMat(app.hairColor, { roughness: 0.48, metalness: 0.04 });

      if (hairStyle === "headband") {
        if (!hasCrownHat) {
          const bandGeo = new THREE.TorusGeometry(0.171 * H, 0.014 * H, 12, 36, Math.PI * 1.12);
          addDetail(headPivot, bandGeo, hairSolidMat, 0, hcY + 0.004 * H, -0.008 * H, { rx: -0.18, rz: -0.06 * Math.PI });
        }
      } else if (hairStyle === "short_crop") {
        // Clean modern short crop: contoured crown + crisp sideburns + back nape
        const capGeo = new THREE.SphereGeometry(1, 32, 24, 0, Math.PI * 2, 0, Math.PI * (hasCrownHat ? 0.56 : 0.52));
        capGeo.scale(0.174 * H, 0.171 * H, 0.173 * H);
        addDetail(headPivot, capGeo, hairMat, 0, hcY + 0.004 * H, -0.007 * H, { rx: -0.24, shadow: true });
        // Sideburn trims
        const sbGeo = new RoundedBoxGeometry(0.016 * H, 0.068 * H, 0.044 * H, 3, 0.006 * H);
        addDetail(headPivot, sbGeo, hairSolidMat, 0.16 * H, hcY - 0.006 * H, -0.012 * H, { rz: -0.08 });
        addDetail(headPivot, sbGeo.clone(), hairSolidMat, -0.16 * H, hcY - 0.006 * H, -0.012 * H, { rz: 0.08 });
        if (!hasCrownHat) {
          const fringeGeo = new RoundedBoxGeometry(0.168 * H, 0.032 * H, 0.056 * H, 4, 0.014 * H);
          addDetail(headPivot, fringeGeo, hairSolidMat, 0, hcY + 0.125 * H, 0.092 * H, { rx: 0.36 });
        }
      } else if (hairStyle === "side_part") {
        const capGeo = new THREE.SphereGeometry(1, 32, 22, 0, Math.PI * 2, 0, Math.PI * 0.5);
        capGeo.scale(0.175 * H, 0.171 * H, 0.173 * H);
        addDetail(headPivot, capGeo, hairMat, 0, hcY + 0.006 * H, -0.006 * H, { rx: -0.18, shadow: true });
        if (!hasCrownHat) {
          const waveGeo = new RoundedBoxGeometry(0.145 * H, 0.04 * H, 0.092 * H, 5, 0.018 * H);
          addDetail(headPivot, waveGeo, hairSolidMat, 0.024 * H, hcY + 0.142 * H, 0.046 * H, { rx: 0.14, rz: -0.14 });
        }
      } else if (hairStyle === "quiff") {
        // Tapered short sides + sculpted modern swept-up quiff volume on top
        const capGeo = new THREE.SphereGeometry(1, 32, 22, 0, Math.PI * 2, 0, Math.PI * 0.52);
        capGeo.scale(0.173 * H, 0.17 * H, 0.172 * H);
        addDetail(headPivot, capGeo, hairMat, 0, hcY + 0.004 * H, -0.008 * H, { rx: -0.22, shadow: true });
        if (!hasCrownHat) {
          const quiffMain = new THREE.SphereGeometry(1, 24, 18);
          quiffMain.scale(0.088 * H, 0.06 * H, 0.116 * H);
          addDetail(headPivot, quiffMain, hairSolidMat, 0.008 * H, hcY + 0.168 * H, 0.042 * H, { rx: -0.24, rz: -0.1, shadow: true });
          const quiffCrest = new THREE.SphereGeometry(1, 20, 14);
          quiffCrest.scale(0.062 * H, 0.042 * H, 0.072 * H);
          addDetail(headPivot, quiffCrest, hairSolidMat, -0.012 * H, hcY + 0.176 * H, 0.078 * H, { rx: -0.18, rz: 0.12 });
        }
      } else if (hairStyle === "curly") {
        // Sculpted modern curly crown built from smooth interlocking minimal spheres
        const baseCap = new THREE.SphereGeometry(1, 28, 20, 0, Math.PI * 2, 0, Math.PI * 0.58);
        baseCap.scale(0.176 * H, 0.172 * H, 0.175 * H);
        addDetail(headPivot, baseCap, hairMat, 0, hcY + 0.002 * H, -0.006 * H, { rx: -0.18, shadow: true });
        const puffGeo = new THREE.SphereGeometry(0.056 * H, 16, 12);
        const ringAngles = [-2.4, -1.85, -1.3, -0.75, 0.75, 1.3, 1.85, 2.4, Math.PI];
        for (let i = 0; i < ringAngles.length; i++) {
          const a = ringAngles[i];
          const py = hcY + (hasCrownHat ? 0.036 : 0.078) * H;
          const rRing = (hasCrownHat ? 0.166 : 0.16) * H;
          addDetail(headPivot, i === 0 ? puffGeo : puffGeo.clone(), hairSolidMat, Math.sin(a) * rRing, py, Math.cos(a) * rRing, { shadow: true });
        }
        if (!hasCrownHat) {
          const topPuffs = [
            [0, 0.168, 0.075],
            [0.082, 0.155, 0.052],
            [-0.082, 0.155, 0.052],
            [0.095, 0.145, -0.042],
            [-0.095, 0.145, -0.042],
            [0, 0.176, -0.02],
            [0, 0.135, -0.12],
          ];
          for (const [px, py, pz] of topPuffs) {
            addDetail(headPivot, puffGeo.clone(), hairSolidMat, px * H, hcY + py * H, pz * H, { shadow: true });
          }
        }
      } else if (hairStyle === "bob") {
        // Sleek sculpted architectural bob framing sides & back of head (DoubleSide = zero hollow gaps!)
        const bobGeo = new THREE.SphereGeometry(1, 32, 24, -Math.PI * 0.14, Math.PI * 1.28, 0, Math.PI * 0.78);
        bobGeo.scale(0.182 * H, 0.177 * H, 0.18 * H);
        addDetail(headPivot, bobGeo, hairMat, 0, hcY + 0.002 * H, -0.008 * H, { ry: Math.PI, shadow: true });
        if (!hasCrownHat) {
          const sweepGeo = new THREE.SphereGeometry(1, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.42);
          sweepGeo.scale(0.176 * H, 0.172 * H, 0.174 * H);
          addDetail(headPivot, sweepGeo, hairMat, 0, hcY + 0.005 * H, 0, { rx: -0.18 });
        }
      } else if (hairStyle === "long_waves") {
        // Smooth flowing sculpted long hair clearing neck & shoulders cleanly (never clips torso!)
        const crownGeo = new THREE.SphereGeometry(1, 32, 24, -Math.PI * 0.12, Math.PI * 1.24, 0, Math.PI * 0.68);
        crownGeo.scale(0.182 * H, 0.176 * H, 0.18 * H);
        addDetail(headPivot, crownGeo, hairMat, 0, hcY + 0.002 * H, -0.008 * H, { ry: Math.PI, shadow: true });
        // Flowing contoured back hair curtain angled cleanly behind neck & upper back
        const backCurtain = new RoundedBoxGeometry(0.245 * H, 0.285 * H, 0.068 * H, 6, 0.028 * H);
        addDetail(headPivot, backCurtain, hairSolidMat, 0, hcY - 0.158 * H, -0.148 * H, { rx: 0.15, shadow: true });
        // Soft sculpted twin front-side locks hugging close to jaw
        const sideLock = createFigurineArmGeometry(0.195 * H, 0.034 * H, 0.024 * H);
        addDetail(headPivot, sideLock, hairSolidMat, 0.142 * H, hcY - 0.014 * H, 0.006 * H, { rx: -0.04, rz: 0.06, shadow: true });
        addDetail(headPivot, sideLock.clone(), hairSolidMat, -0.142 * H, hcY - 0.014 * H, 0.006 * H, { rx: -0.04, rz: -0.06, shadow: true });
      } else if (hairStyle === "sleek_bun") {
        const capGeo = new THREE.SphereGeometry(1, 32, 24, 0, Math.PI * 2, 0, Math.PI * 0.56);
        capGeo.scale(0.175 * H, 0.171 * H, 0.173 * H);
        addDetail(headPivot, capGeo, hairMat, 0, hcY + 0.004 * H, -0.006 * H, { rx: -0.22, shadow: true });
        // Automatically tuck bun neatly at nape if wearing a crown hat so they never collide!
        const bunY = hcY + (hasCrownHat ? -0.032 : 0.025) * H;
        const bunZ = hasCrownHat ? -0.186 * H : -0.188 * H;
        const bunGeo = new THREE.SphereGeometry(0.064 * H, 22, 18);
        addDetail(headPivot, bunGeo, hairSolidMat, 0, bunY, bunZ, { shadow: true });
        const tieRing = new THREE.TorusGeometry(0.044 * H, 0.008 * H, 8, 20);
        addDetail(headPivot, tieRing, getCorpMat(app.hatColor || "#c99a3b", { roughness: 0.28, metalness: 0.55 }), 0, bunY - 0.004 * H, bunZ + 0.032 * H);
      } else if (hairStyle === "ponytail") {
        const capGeo = new THREE.SphereGeometry(1, 32, 24, 0, Math.PI * 2, 0, Math.PI * 0.56);
        capGeo.scale(0.175 * H, 0.171 * H, 0.173 * H);
        addDetail(headPivot, capGeo, hairMat, 0, hcY + 0.004 * H, -0.006 * H, { rx: -0.22, shadow: true });
        // When wearing a cap, ponytail emerges smoothly right through the rear cap opening!
        const tailY = hcY + (hasCrownHat ? -0.008 : 0.028) * H;
        const tailZ = hasCrownHat ? -0.176 * H : -0.168 * H;
        const tailGeo = createFigurineArmGeometry(0.215 * H, 0.04 * H, 0.022 * H);
        addDetail(headPivot, tailGeo, hairSolidMat, 0, tailY, tailZ, { rx: hasCrownHat ? 0.5 : 0.42, shadow: true });
      }
    }

    // =========================================================================
    // H. CAPS, HATS & CORPORATE HEAD COMPLEMENTS (hatStyle + hatColor)
    // =========================================================================
    if (hatStyle !== "none") {
      const isMetallic = hatStyle === "earrings";
      const isAudio = hatStyle === "headset" || hatStyle === "headphones";
      const hatMat = getCorpMat(app.hatColor, {
        roughness: isMetallic ? 0.2 : isAudio ? 0.34 : hatStyle === "beanie" ? 0.78 : 0.56,
        metalness: isMetallic ? 0.72 : isAudio ? 0.22 : 0.04,
        side: THREE.DoubleSide,
      });
      const hatSolidMat = getCorpMat(app.hatColor, {
        roughness: isMetallic ? 0.2 : isAudio ? 0.34 : hatStyle === "beanie" ? 0.78 : 0.56,
        metalness: isMetallic ? 0.72 : isAudio ? 0.22 : 0.04,
      });
      // Slight radial clearance when wearing hair so hair NEVER clips through caps, beanies, berets, or fedoras
      const hairPad = hairStyle !== "none" ? 0.009 * H : 0.0;

      if (hatStyle === "cap" || hatStyle === "cap_back") {
        const capGroup = new THREE.Group();
        capGroup.position.set(0, hcY + 0.022 * H, 0);
        if (hatStyle === "cap_back") {
          capGroup.rotation.y = Math.PI;
        }
        headPivot.add(capGroup);

        const capR = 0.175 * H + hairPad;
        const crownGeo = new THREE.SphereGeometry(1, 32, 22, 0, Math.PI * 2, 0, Math.PI * 0.5);
        crownGeo.scale(capR, capR * 0.94, capR * 1.02);
        addDetail(capGroup, crownGeo, hatMat, 0, 0.002 * H, 0, { rx: -0.08, shadow: true });

        // Top crown squatchee button
        addDetail(capGroup, new THREE.SphereGeometry(0.014 * H, 12, 10), hatSolidMat, 0, capR * 0.94, -0.008 * H);

        // Sleek curved front visor brim seamlessly joined to front rim
        const visorGeo = createCapVisorGeometry(H, capR * 1.4, 0.14 * H);
        addDetail(capGroup, visorGeo, hatSolidMat, 0, 0.02 * H, capR * 0.76, { shadow: true });

        // Subtle structured front rim welt
        const rimArc = new THREE.TorusGeometry(capR * 0.99, 0.007 * H, 8, 28, Math.PI * 1.15);
        rimArc.rotateX(Math.PI * 0.5);
        addDetail(capGroup, rimArc, hatSolidMat, 0, 0.008 * H, 0, { ry: -Math.PI * 0.075 });
      } else if (hatStyle === "beanie") {
        const bR = 0.177 * H + hairPad;
        // Softly domed knit crown slightly slouched back above hairline/curls
        const domeGeo = new THREE.SphereGeometry(1, 32, 24, 0, Math.PI * 2, 0, Math.PI * 0.56);
        domeGeo.scale(bR, bR * 1.12, bR * 1.04);
        addDetail(headPivot, domeGeo, hatMat, 0, hcY + 0.026 * H, -0.01 * H, { rx: -0.22, shadow: true });
        // Thick folded ribbed knit cuff hugging forehead & temples cleanly
        const cuffGeo = new THREE.TorusGeometry(bR * 0.96, 0.025 * H, 14, 34);
        cuffGeo.rotateX(Math.PI * 0.5);
        cuffGeo.scale(1.0, 1.0, 1.03);
        addDetail(headPivot, cuffGeo, hatSolidMat, 0, hcY + 0.032 * H, -0.006 * H, { rx: -0.22, shadow: true });
      } else if (hatStyle === "beret") {
        const beretGeo = new THREE.SphereGeometry(0.172 * H + hairPad * 0.6, 28, 18);
        beretGeo.scale(1.08, 0.31, 1.05);
        addDetail(headPivot, beretGeo, hatSolidMat, -0.014 * H, hcY + 0.146 * H + hairPad * 0.4, -0.008 * H, { rx: -0.1, rz: 0.16, shadow: true });
        addDetail(headPivot, new THREE.CylinderGeometry(0.005 * H, 0.007 * H, 0.018 * H, 10), hatSolidMat, -0.024 * H, hcY + 0.194 * H + hairPad * 0.4, -0.012 * H, { rz: 0.16 });
      } else if (hatStyle === "fedora") {
        const fR = 0.173 * H + hairPad;
        // Structured wraparound brim
        const brimGeo = new THREE.CylinderGeometry(fR * 1.46, fR * 1.48, 0.013 * H, 36);
        brimGeo.scale(1.0, 1.0, 1.08);
        addDetail(headPivot, brimGeo, hatSolidMat, 0, hcY + 0.088 * H, 0.004 * H, { rx: -0.06, shadow: true });
        // Tapered architectural crown
        const crownGeo = new THREE.CylinderGeometry(fR * 0.78, fR * 0.96, 0.125 * H, 32);
        addDetail(headPivot, crownGeo, hatSolidMat, 0, hcY + 0.152 * H, -0.002 * H, { rx: -0.06, shadow: true });
        // Rounded top cap
        const topDome = new THREE.SphereGeometry(fR * 0.78, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.45);
        topDome.scale(1.0, 0.32, 1.02);
        addDetail(headPivot, topDome, hatSolidMat, 0, hcY + 0.21 * H, -0.004 * H, { rx: -0.06 });
        // Sleek contrast ribbon band
        const ribbonColor = String(app.hatColor || "").toLowerCase() === "#181a20" ? "#059669" : "#181a20";
        const ribbonMat = getCorpMat(ribbonColor, { roughness: 0.35, metalness: 0.08 });
        const bandGeo = new THREE.CylinderGeometry(fR * 0.955, fR * 0.985, 0.026 * H, 32);
        addDetail(headPivot, bandGeo, ribbonMat, 0, hcY + 0.104 * H, 0, { rx: -0.06 });
      } else if (hatStyle === "visor") {
        // Open-top sleek minimalist visor seamlessly joining band and peak
        const vR = 0.173 * H + hairPad;
        const bandGeo = new THREE.CylinderGeometry(vR, vR * 1.01, 0.042 * H, 32, 1, true);
        addDetail(headPivot, bandGeo, hatMat, 0, hcY + 0.058 * H, 0, { rx: -0.06 });
        const visorGeo = createCapVisorGeometry(H, vR * 1.38, 0.138 * H);
        addDetail(headPivot, visorGeo, hatSolidMat, 0, hcY + 0.052 * H, vR * 0.76, { shadow: true });
      } else if (hatStyle === "headphones") {
        // Clean studio over-ear headphones clearing hair volume
        const archR = 0.184 * H + (hasWideHair ? 0.012 * H : hairPad * 0.7);
        const cushionMat = getCorpMat("#14161a", { roughness: 0.72, metalness: 0.05 });
        const bandGeo = new THREE.TorusGeometry(archR, 0.012 * H, 12, 36, Math.PI);
        addDetail(headPivot, bandGeo, hatSolidMat, 0, hcY + 0.012 * H, 0, { shadow: true });
        const cupX = archR - 0.004 * H;
        const cupGeo = new THREE.CylinderGeometry(0.052 * H, 0.048 * H, 0.028 * H, 24);
        cupGeo.rotateZ(Math.PI * 0.5);
        cupGeo.scale(1.0, 1.15, 0.95);
        addDetail(headPivot, cupGeo, hatSolidMat, cupX, hcY - 0.006 * H, 0, { shadow: true });
        addDetail(headPivot, cupGeo.clone(), hatSolidMat, -cupX, hcY - 0.006 * H, 0, { shadow: true });
        const padGeo = new THREE.TorusGeometry(0.042 * H, 0.012 * H, 10, 24);
        padGeo.rotateY(Math.PI * 0.5);
        padGeo.scale(1.0, 1.12, 0.92);
        addDetail(headPivot, padGeo, cushionMat, cupX - 0.014 * H, hcY - 0.006 * H, 0);
        addDetail(headPivot, padGeo.clone(), cushionMat, -cupX + 0.014 * H, hcY - 0.006 * H, 0);
      } else if (hatStyle === "headset") {
        const archR = 0.178 * H + (hasWideHair ? 0.01 * H : hairPad * 0.6);
        const bandGeo = new THREE.TorusGeometry(archR, 0.008 * H, 10, 32, Math.PI);
        addDetail(headPivot, bandGeo, hatSolidMat, 0, hcY + 0.008 * H, 0);
        const cupGeo = new THREE.CylinderGeometry(0.036 * H, 0.036 * H, 0.022 * H, 20);
        cupGeo.rotateZ(Math.PI * 0.5);
        addDetail(headPivot, cupGeo, hatSolidMat, -archR + 0.003 * H, hcY - 0.004 * H, 0, { shadow: true });
        addDetail(headPivot, new THREE.CylinderGeometry(0.02 * H, 0.02 * H, 0.014 * H, 16), hatSolidMat, archR - 0.003 * H, hcY - 0.004 * H, 0, { rz: Math.PI * 0.5 });
        const micBoom = new RoundedBoxGeometry(0.007 * H, 0.007 * H, 0.145 * H, 2, 0.002 * H);
        addDetail(headPivot, micBoom, hatSolidMat, -(archR - 0.03 * H), hcY - 0.046 * H, 0.072 * H, { rx: 0.2, ry: 0.42 });
        addDetail(headPivot, new THREE.SphereGeometry(0.011 * H, 10, 8), darkButtonMat, -0.108 * H, hcY - 0.06 * H, 0.142 * H);
      } else if (hatStyle === "earrings") {
        const earX = (hasWideHair ? 0.184 : 0.172) * H;
        const hoopGeo = new THREE.TorusGeometry(0.018 * H, 0.0055 * H, 10, 20);
        hoopGeo.rotateY(Math.PI * 0.5);
        addDetail(headPivot, hoopGeo, hatSolidMat, earX, hcY - 0.024 * H, 0);
        addDetail(headPivot, hoopGeo.clone(), hatSolidMat, -earX, hcY - 0.024 * H, 0);
      }
    }

    // =========================================================================
    // E. INTERACTIVE ACTIVITY PROPS (Smartphone, Open Book, Coffee Cup)
    // =========================================================================
    const handY = -0.295 * H;
    const phoneBodyMat = getCorpMat("#111318", { roughness: 0.3, metalness: 0.48 });
    const phoneScreenMat = getSharedPhoneScreenMat();
    phoneProp = new THREE.Group();
    phoneProp.name = "activityPhoneProp";
    const pChassis = new THREE.Mesh(
      new RoundedBoxGeometry(0.056 * H, 0.104 * H, 0.01 * H, 2, 0.003 * H),
      phoneBodyMat,
    );
    const pScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.048 * H, 0.092 * H),
      phoneScreenMat,
    );
    pScreen.position.set(0, 0, -0.0056 * H);
    pScreen.rotation.y = Math.PI;
    phoneProp.add(pChassis, pScreen);
    phoneProp.position.set(0.022 * H, handY - 0.01 * H, 0.052 * H);
    phoneProp.rotation.set(-0.42, 0.24, 0.08);
    phoneProp.visible = false;
    rightArm.add(phoneProp);

    const bookCoverMat = getCorpMat("#1e3a5f", { roughness: 0.62, metalness: 0.04 });
    const bookPageMat = getCorpMat("#f6f1e4", { roughness: 0.88, metalness: 0.0 });
    bookProp = new THREE.Group();
    bookProp.name = "activityBookProp";
    const coverL = new THREE.Mesh(new THREE.BoxGeometry(0.115 * H, 0.01 * H, 0.155 * H), bookCoverMat);
    coverL.position.set(-0.056 * H, 0, 0);
    coverL.rotation.z = -0.26;
    const coverR = new THREE.Mesh(new THREE.BoxGeometry(0.115 * H, 0.01 * H, 0.155 * H), bookCoverMat);
    coverR.position.set(0.056 * H, 0, 0);
    coverR.rotation.z = 0.26;
    const pageL = new THREE.Mesh(new THREE.BoxGeometry(0.105 * H, 0.012 * H, 0.145 * H), bookPageMat);
    pageL.position.set(-0.053 * H, 0.008 * H, 0);
    pageL.rotation.z = -0.24;
    const pageR = new THREE.Mesh(new THREE.BoxGeometry(0.105 * H, 0.012 * H, 0.145 * H), bookPageMat);
    pageR.position.set(0.053 * H, 0.008 * H, 0);
    pageR.rotation.z = 0.24;
    bookProp.add(coverL, coverR, pageL, pageR);
    bookProp.position.set(0, 0.155 * H, 0.245 * H);
    bookProp.rotation.set(0.42, 0, 0);
    bookProp.visible = false;
    torsoPivot.add(bookProp);

    const cupCeramicMat = getCorpMat("#f8fafc", { roughness: 0.35, metalness: 0.05 });
    const cupSleeveMat = getCorpMat("#059669", { roughness: 0.72, metalness: 0.02 });
    const cupLidMat = getCorpMat("#18181b", { roughness: 0.45, metalness: 0.08 });
    coffeeProp = new THREE.Group();
    coffeeProp.name = "activityCoffeeProp";
    const cupBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032 * H, 0.024 * H, 0.095 * H, 14),
      cupCeramicMat,
    );
    const cupSleeve = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0315 * H, 0.028 * H, 0.042 * H, 14),
      cupSleeveMat,
    );
    const cupLid = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0345 * H, 0.0335 * H, 0.014 * H, 14),
      cupLidMat,
    );
    cupLid.position.y = 0.052 * H;
    coffeeProp.add(cupBody, cupSleeve, cupLid);
    coffeeProp.position.set(0.006 * H, handY - 0.01 * H, 0.044 * H);
    coffeeProp.rotation.set(0.88, 0, 0);
    coffeeProp.visible = false;
    rightArm.add(coffeeProp);
  }

  function setOffline(isOff) {
    const next = Boolean(isOff);
    if (next === offlineMode) return;
    offlineMode = next;
    for (const m of partMeshes) {
      applyMeshOfflineMaterial(m, next);
    }
  }

  function setHighlighted(active) {
    const next = Boolean(active);
    if (next === highlighted) return;
    highlighted = next;
    for (const m of outlineMeshes) {
      m.visible = next;
    }
    if (highlightRing) {
      highlightRing.visible = next;
    }
  }

  function setRemotePeerId(id) {
    remotePeerIdTag = String(id || "");
    root.userData.remotePeerId = remotePeerIdTag;
    root.traverse((obj) => {
      if (obj.isMesh && !outlineMeshes.includes(obj) && obj !== highlightRing) {
        obj.userData.remotePeerId = remotePeerIdTag;
      }
    });
  }

  function setAppearance(nextAppearance) {
    const clean = sanitizeAppearance(nextAppearance);
    currentAppearance = clean;
    const nextSig = appearanceSignature(clean);
    if (nextSig !== currentSig) {
      currentSig = nextSig;
      rebuildParts(clean);
    }
    return clean;
  }

  function setFirstPersonMode(isFp) {
    fpMode = Boolean(isFp);
    headPivot.visible = !fpMode;
    const legZ = fpMode ? 0.05 * (s / 0.145) : 0;
    leftLeg.position.z = legZ;
    rightLeg.position.z = legZ;
    if (fpMode) {
      bodyPivot.position.set(0, -0.05 + smoothBodyLift, -0.22);
    } else {
      bodyPivot.position.set(0, smoothBodyLift, 0);
    }
  }

  function applyPose({
    dt = 0.016,
    t = 0,
    yaw = 0,
    pitch = 0,
    speed = 0,
    anim = "idle",
    jumpY = 0,
    waveTimer = 0,
    vx = 0,
    vz = 0,
    shakeX = null,
    shakeZ = null,
    isFirstPerson,
    snapYaw = false,
  } = {}) {
    const safeDt = Math.max(0.0005, Math.min(0.1, Number(dt) || 0.016));
    if (typeof isFirstPerson === "boolean" && isFirstPerson !== fpMode) {
      setFirstPersonMode(isFirstPerson);
    }

    // Characters face local +Z; fpCamera looks along -Z, so add PI.
    // Smoothly cap visual yaw rate so sudden state changes (e.g. sitting or packet jumps)
    // pivot briskly instead of teleporting body direction in a single frame.
    const targetYaw = Number(yaw) || 0;
    if (snapYaw || smoothVisualYaw === null || !Number.isFinite(smoothVisualYaw)) {
      smoothVisualYaw = targetYaw;
    } else {
      const yawDiff = wrapPi(targetYaw - smoothVisualYaw);
      const maxVisualStep = 13.5 * Math.min(safeDt, 0.05);
      if (Math.abs(yawDiff) <= maxVisualStep) {
        smoothVisualYaw = targetYaw;
      } else {
        smoothVisualYaw = wrapPi(smoothVisualYaw + Math.sign(yawDiff) * maxVisualStep);
      }
    }
    root.rotation.y = smoothVisualYaw + Math.PI;

    if (!fpMode) {
      headPivot.rotation.x = Math.max(-0.55, Math.min(0.55, -(Number(pitch) || 0) * 0.65));
    } else {
      headPivot.rotation.x = 0;
    }

    const isSeated =
      anim === "sit" ||
      anim === "ride" ||
      anim === "sit_phone" ||
      anim === "sit_read" ||
      anim === "sit_sky" ||
      anim === "sit_work" ||
      anim === "sit_coffee" ||
      anim === "sit_admire" ||
      anim === "sit_talk";
    const isPhone = anim === "phone" || anim === "sit_phone";
    const isReading = anim === "read" || anim === "sit_read";
    const isSkyGaze = anim === "sky" || anim === "sit_sky";
    const isWorking = anim === "work" || anim === "sit_work";
    const isCoffee = anim === "coffee" || anim === "sit_coffee";
    const isAdmiring = anim === "admire" || anim === "sit_admire";
    const isTalking = anim === "talk" || anim === "sit_talk";
    const isGrabbed = !isSeated && anim === "grabbed";
    const isCrouching = !isSeated && !isGrabbed && anim === "crouch";
    const isJumping = !isSeated && !isGrabbed && (anim === "jump" || jumpY > 0.03);
    const isWaving = !isGrabbed && (waveTimer > 0 || anim === "wave");
    const effSpeed = isSeated || isGrabbed
      ? 0
      : Math.max(
          0,
          Number(speed) || (anim === "run" ? 8.6 : anim === "crouch" ? 3.2 : anim === "walk" ? 5.6 : 0),
        );
    const moveFactor = Math.min(1.45, effSpeed / 5.4);
    const isSprinting = !isSeated && !isGrabbed && !isCrouching && (anim === "run" || effSpeed > 6.8);

    if (moveFactor > 0.04 && !isJumping) {
      gaitPhase += safeDt * (6.8 + effSpeed * 0.85);
    }

    let goalBodyLift = 0;
    let goalBodyRx = 0;
    let goalBodyRz = 0;
    let goalHeadRz = 0;
    let goalHeadRy = 0;
    let goalHeadRxOffset = 0;
    let goalTorsoRx = 0;
    let goalLLegRx = 0;
    let goalRLegRx = 0;
    let goalLKneeRx = 0;
    let goalRKneeRx = 0;
    let goalLFootRx = 0;
    let goalRFootRx = 0;
    let goalLArmRx = 0;
    let goalLArmRy = 0;
    let goalLArmRz = 0.14;
    let goalRArmRx = 0;
    let goalRArmRy = 0;
    let goalRArmRz = -0.14;

    const bottomSt = currentAppearance?.bottomStyle || "none";
    const wearingSkirt = bottomSt === "pencil_skirt" || bottomSt === "midi_skirt";
    let goalSkirtRx = 0;
    let goalSkirtSz = 1;
    let goalSkirtSy = 1;

    if (isSeated) {
      // Natural seated pose: thighs horizontal forward (-1.42 rad), shins hanging straight down (+1.38 rad)
      goalBodyLift = -0.135 * H;
      goalLLegRx = -1.42;
      goalRLegRx = -1.42;
      goalLKneeRx = 1.38;
      goalRKneeRx = 1.38;
      goalLFootRx = 0.04;
      goalRFootRx = 0.04;
      goalLArmRx = -0.42;
      goalRArmRx = -0.42;
      goalLArmRz = 0.14;
      goalRArmRz = -0.14;
      if (wearingSkirt) {
        // Drape skirt naturally over seated lap while letting shins and shoes emerge cleanly underneath
        goalSkirtRx = -0.82;
        goalSkirtSz = 1.08;
        goalSkirtSy = 0.86;
      }
    } else if (isGrabbed) {
      // Dangling/shaking physics driven by drag velocity & spring sway (local + remote sync)
      const numVx = Number(vx) || 0;
      const numVz = Number(vz) || 0;
      const driveX = shakeX !== null && shakeX !== undefined ? Number(shakeX) || 0 : numVx * 0.055;
      const driveZ = shakeZ !== null && shakeZ !== undefined ? Number(shakeZ) || 0 : numVz * 0.055;
      const rotY = root.rotation.y;
      const cY = Math.cos(rotY);
      const sY = Math.sin(rotY);
      const localDriveX = driveX * cY - driveZ * sY;
      const localDriveZ = driveX * sY + driveZ * cY;
      const dragSpeed = Math.hypot(numVx, numVz);
      const shakeIntensity = Math.min(1.8, Math.hypot(driveX, driveZ) * 1.15 + dragSpeed * 0.055);

      goalBodyLift = Math.sin(t * 8.5) * 0.045;
      goalBodyRz = Math.max(
        -0.86,
        Math.min(0.86, -localDriveX * 0.88 + Math.sin(t * 15.5) * (0.06 + shakeIntensity * 0.14)),
      );
      goalBodyRx = Math.max(
        -0.82,
        Math.min(0.82, localDriveZ * 0.88 + Math.cos(t * 13.5) * (0.05 + shakeIntensity * 0.12)),
      );
      goalHeadRz = Math.max(
        -0.52,
        Math.min(0.52, -goalBodyRz * 0.45 + Math.sin(t * 21.5) * (0.05 + shakeIntensity * 0.13)),
      );
      goalTorsoRx = Math.max(-0.24, Math.min(0.28, goalBodyRx * 0.35));

      const kickFreq = 13.5 + Math.min(14, dragSpeed * 0.65);
      const kickWave = Math.sin(t * kickFreq);
      const kickAmp = (wearingSkirt ? 0.32 : 0.48) + Math.min(0.45, shakeIntensity * 0.28);
      goalLLegRx = 0.22 + kickWave * kickAmp;
      goalRLegRx = 0.22 - kickWave * kickAmp;
      goalLKneeRx = 0.32 + Math.max(0, kickWave) * 0.45;
      goalRKneeRx = 0.32 + Math.max(0, -kickWave) * 0.45;
      if (wearingSkirt) {
        goalSkirtSz = 1.18;
      }

      const flailWave = Math.sin(t * (kickFreq * 1.15) + 0.85);
      const flailAmp = 0.34 + Math.min(0.42, shakeIntensity * 0.26);
      goalLArmRx = -2.18 + flailWave * flailAmp;
      goalRArmRx = -2.18 - flailWave * flailAmp;
      goalLArmRz = 0.42 + Math.cos(t * 16.5) * (0.16 + Math.min(0.28, shakeIntensity * 0.18));
      goalRArmRz = -0.42 - Math.cos(t * 16.5) * (0.16 + Math.min(0.28, shakeIntensity * 0.18));
    } else if (isJumping) {
      goalBodyLift = 0.02;
      goalTorsoRx = 0.06;
      goalLLegRx = wearingSkirt ? -0.34 : -0.58;
      goalRLegRx = wearingSkirt ? 0.14 : 0.22;
      goalLKneeRx = 0.72;
      goalRKneeRx = 0.44;
      if (wearingSkirt) {
        goalSkirtRx = -0.22;
        goalSkirtSz = 1.18;
      }
      if (fpMode) {
        goalLArmRx = -1.08;
        goalRArmRx = -1.08;
        goalLArmRz = 0.18;
        goalRArmRz = -0.18;
      } else {
        goalLArmRx = -0.95;
        goalRArmRx = -0.95;
        goalLArmRz = 0.26;
        goalRArmRz = -0.26;
      }
    } else if (isCrouching) {
      // Ground-locked anatomical crouch: real knee bend + exact vertical compensation so shoes stay planted on y = 0
      const stride = moveFactor > 0.04 ? Math.sin(gaitPhase * 0.9) * 0.24 * Math.min(1, moveFactor) : 0;
      const baseHip = -0.76;
      const baseKnee = 1.3;
      const standingReach = THIGH_LEN + SHIN_LEN;
      const crouchedReach = THIGH_LEN * Math.cos(baseHip) + SHIN_LEN * Math.cos(baseHip + baseKnee);
      goalBodyLift = fpMode ? -0.18 : crouchedReach - standingReach;
      goalTorsoRx = 0.22;
      goalHeadRxOffset = -0.16;
      goalLLegRx = baseHip + stride;
      goalRLegRx = baseHip - stride;
      goalLKneeRx = Math.max(0.2, baseKnee - stride * 0.55);
      goalRKneeRx = Math.max(0.2, baseKnee + stride * 0.55);
      goalLFootRx = -(goalLLegRx + goalLKneeRx) * 0.85;
      goalRFootRx = -(goalRLegRx + goalRKneeRx) * 0.85;
      goalLArmRx = -0.22 - stride * 0.65;
      goalRArmRx = -0.22 + stride * 0.65;
      goalLArmRz = 0.16;
      goalRArmRz = -0.16;
      if (wearingSkirt) {
        goalSkirtRx = -0.58;
        goalSkirtSz = 1.16;
        goalSkirtSy = 0.95;
      }
    } else if (moveFactor > 0.04) {
      const skirtStrideMult = bottomSt === "pencil_skirt" ? 0.56 : bottomSt === "midi_skirt" ? 0.74 : 1.0;
      const strideAmp = (isSprinting ? 0.8 : 0.58) * Math.min(1.15, moveFactor) * skirtStrideMult;
      const sWave = Math.sin(gaitPhase);
      const cWave = Math.cos(gaitPhase);
      goalLLegRx = sWave * strideAmp;
      goalRLegRx = -sWave * strideAmp;
      // Natural backward knee bend during leg recovery/lift phase
      const kneeAmp = (isSprinting ? 0.58 : 0.36) * Math.min(1.1, moveFactor);
      goalLKneeRx = Math.max(0.04, (0.5 - 0.5 * cWave) * kneeAmp + Math.max(0, sWave) * 0.18);
      goalRKneeRx = Math.max(0.04, (0.5 + 0.5 * cWave) * kneeAmp + Math.max(0, -sWave) * 0.18);
      if (wearingSkirt) {
        goalSkirtSz = 1.04 + Math.abs(sWave) * (bottomSt === "pencil_skirt" ? 0.18 : 0.24);
      }

      const armSwing = -sWave * ((isSprinting ? 0.8 : 0.58) * Math.min(1.15, moveFactor)) * (isSprinting ? 0.92 : 0.78);
      const fpForwardBias = fpMode && isSprinting ? -0.44 : fpMode ? -0.14 : 0;
      goalLArmRx = armSwing + fpForwardBias;
      goalRArmRx = -armSwing + fpForwardBias;
      goalLArmRz = 0.14;
      goalRArmRz = -0.14;
      goalTorsoRx = isSprinting ? 0.08 : 0.03 * moveFactor;
      goalBodyLift = fpMode ? 0 : Math.abs(cWave) * 0.038 * Math.min(1, moveFactor);
    } else {
      const breathe = Math.sin(t * 2.1);
      goalBodyLift = fpMode ? 0 : breathe * 0.006;
      goalLArmRz = 0.14 + breathe * 0.012;
      goalRArmRz = -0.14 - breathe * 0.012;
      goalLArmRx = Math.sin(t * 1.4) * 0.022;
      goalRArmRx = -Math.sin(t * 1.4) * 0.022;
    }

    // Upper-body interactive activity overlays (work both standing and seated!)
    if (!isGrabbed && !isWaving && !isJumping && moveFactor <= 0.12) {
      if (isPhone) {
        const tap = Math.sin(t * 7.5) * 0.035;
        goalHeadRxOffset = 0.34 + Math.sin(t * 1.4) * 0.025;
        goalTorsoRx = Math.max(goalTorsoRx, 0.04);
        goalRArmRx = -1.08 + tap;
        goalRArmRy = 0.24;
        goalRArmRz = 0.16;
        goalLArmRx = -0.82 - tap * 0.6;
        goalLArmRy = -0.28;
        goalLArmRz = -0.12;
      } else if (isReading) {
        const readSway = Math.sin(t * 1.15);
        goalHeadRxOffset = 0.34 + Math.cos(t * 0.9) * 0.02;
        goalHeadRy = readSway * 0.12;
        goalTorsoRx = Math.max(goalTorsoRx, 0.05);
        goalLArmRx = -0.86 + readSway * 0.02;
        goalLArmRy = -0.22;
        goalLArmRz = -0.1;
        goalRArmRx = -0.86 - readSway * 0.02;
        goalRArmRy = 0.22;
        goalRArmRz = 0.1;
      } else if (isSkyGaze) {
        goalHeadRxOffset = -0.44 + Math.sin(t * 0.85) * 0.06;
        goalHeadRy = Math.sin(t * 0.48) * 0.36;
        goalHeadRz = Math.sin(t * 0.48) * 0.06;
        goalTorsoRx = -0.05;
        if (!isSeated) {
          goalLArmRx = 0.16;
          goalRArmRx = 0.16;
          goalLArmRz = 0.2;
          goalRArmRz = -0.2;
        }
      } else if (isWorking) {
        const typeL = Math.sin(t * 13.5) * 0.07;
        const typeR = Math.sin(t * 13.5 + 2.2) * 0.07;
        goalTorsoRx = 0.08;
        goalHeadRxOffset = 0.16 + Math.sin(t * 1.3) * 0.04;
        goalHeadRy = Math.sin(t * 0.7) * 0.14;
        goalLArmRx = -0.96 + typeL;
        goalLArmRy = -0.14;
        goalLArmRz = 0.04;
        goalRArmRx = -0.96 + typeR;
        goalRArmRy = 0.14;
        goalRArmRz = -0.04;
      } else if (isCoffee) {
        const sipWave = Math.max(0, Math.sin(t * 0.65 - 0.8));
        const sip = sipWave * sipWave;
        goalRArmRx = -0.78 - sip * 0.56;
        goalRArmRy = 0.18 + sip * 0.12;
        goalRArmRz = 0.06;
        goalHeadRxOffset = -sip * 0.14;
        goalHeadRy = Math.sin(t * 0.45) * 0.18 * (1 - sip);
      } else if (isAdmiring) {
        // Looking up gently at campus architecture & scanning facade
        goalHeadRxOffset = -0.26 + Math.sin(t * 0.7) * 0.04;
        goalHeadRy = Math.sin(t * 0.55) * 0.28;
        goalTorsoRx = -0.03;
        if (!isSeated) {
          goalLArmRx = 0.08;
          goalRArmRx = -0.24;
          goalLArmRz = 0.16;
          goalRArmRz = -0.14;
        }
      } else if (isTalking) {
        // Expressive friendly conversational gestures & subtle nodding
        const talkBeat = Math.sin(t * 4.4);
        const talkBeat2 = Math.cos(t * 3.1);
        goalHeadRxOffset = Math.sin(t * 2.8) * 0.07;
        goalHeadRy = talkBeat2 * 0.11;
        goalRArmRx = -0.58 + talkBeat * 0.24;
        goalRArmRy = 0.18;
        goalRArmRz = -0.12 - talkBeat * 0.09;
        goalLArmRx = -0.44 - talkBeat2 * 0.18;
        goalLArmRy = -0.14;
        goalLArmRz = 0.12 + talkBeat2 * 0.07;
      }
    }

    if (phoneProp) phoneProp.visible = Boolean(isPhone && !isWaving && !isGrabbed && moveFactor <= 0.12);
    if (bookProp) bookProp.visible = Boolean(isReading && !isWaving && !isGrabbed && moveFactor <= 0.12);
    if (coffeeProp) coffeeProp.visible = Boolean(isCoffee && !isWaving && !isGrabbed && moveFactor <= 0.12);

    if (isWaving) {
      const waveOsc = Math.sin(t * 11.5);
      if (fpMode) {
        const pitchFollow = Math.max(-0.45, Math.min(0.45, Number(pitch) || 0)) * 0.65;
        goalRArmRx = -1.92 - pitchFollow + Math.cos(t * 11.5) * 0.06;
        goalRArmRy = 0.28 + waveOsc * 0.22;
        goalRArmRz = -0.08 + waveOsc * 0.22;
      } else {
        goalRArmRx = -2.55;
        goalRArmRz = -0.3 + waveOsc * 0.32;
      }
    }

    const blend = 1 - Math.exp(-safeDt * (isGrabbed ? 22 : 17));
    smoothBodyLift += (goalBodyLift - smoothBodyLift) * blend;
    smoothBodyRx += (goalBodyRx - smoothBodyRx) * blend;
    smoothBodyRz += (goalBodyRz - smoothBodyRz) * blend;
    smoothHeadRz += (goalHeadRz - smoothHeadRz) * blend;
    smoothHeadRy += (goalHeadRy - smoothHeadRy) * blend;
    smoothHeadRxOffset += (goalHeadRxOffset - smoothHeadRxOffset) * blend;
    smoothTorsoRx += (goalTorsoRx - smoothTorsoRx) * blend;
    smoothSkirtRx += (goalSkirtRx - smoothSkirtRx) * blend;
    smoothSkirtSz += (goalSkirtSz - smoothSkirtSz) * blend;
    smoothSkirtSy += (goalSkirtSy - smoothSkirtSy) * blend;
    smoothLeftLegRx += (goalLLegRx - smoothLeftLegRx) * blend;
    smoothRightLegRx += (goalRLegRx - smoothRightLegRx) * blend;
    smoothLeftKneeRx += (goalLKneeRx - smoothLeftKneeRx) * blend;
    smoothRightKneeRx += (goalRKneeRx - smoothRightKneeRx) * blend;
    smoothLeftFootRx += (goalLFootRx - smoothLeftFootRx) * blend;
    smoothRightFootRx += (goalRFootRx - smoothRightFootRx) * blend;
    smoothLeftArmRx += (goalLArmRx - smoothLeftArmRx) * blend;
    smoothLeftArmRy += (goalLArmRy - smoothLeftArmRy) * blend;
    smoothLeftArmRz += (goalLArmRz - smoothLeftArmRz) * blend;
    smoothRightArmRx += (goalRArmRx - smoothRightArmRx) * blend;
    smoothRightArmRy += (goalRArmRy - smoothRightArmRy) * blend;
    smoothRightArmRz += (goalRArmRz - smoothRightArmRz) * blend;

    bodyPivot.rotation.x = fpMode ? 0 : smoothBodyRx;
    bodyPivot.rotation.z = fpMode ? 0 : smoothBodyRz;
    headPivot.rotation.z = fpMode ? 0 : smoothHeadRz;
    headPivot.rotation.y = fpMode ? 0 : smoothHeadRy;
    if (!fpMode) {
      headPivot.rotation.x =
        Math.max(-0.62, Math.min(0.62, -(Number(pitch) || 0) * 0.65 + smoothHeadRxOffset));
    }
    torsoPivot.rotation.x = smoothTorsoRx;
    skirtPivot.rotation.x = smoothSkirtRx;
    skirtPivot.scale.set(1, smoothSkirtSy, smoothSkirtSz);
    leftLeg.rotation.x = smoothLeftLegRx;
    rightLeg.rotation.x = smoothRightLegRx;
    leftKnee.rotation.x = smoothLeftKneeRx;
    rightKnee.rotation.x = smoothRightKneeRx;
    leftFoot.rotation.x = smoothLeftFootRx;
    rightFoot.rotation.x = smoothRightFootRx;
    leftArm.rotation.set(smoothLeftArmRx, smoothLeftArmRy, smoothLeftArmRz);
    rightArm.rotation.set(smoothRightArmRx, smoothRightArmRy, smoothRightArmRz);

    const legZ = fpMode ? 0.05 * (s / 0.145) : 0;
    leftLeg.position.z = legZ;
    rightLeg.position.z = legZ;
    if (fpMode) {
      bodyPivot.position.set(0, -0.05 + smoothBodyLift, -0.22);
    } else {
      bodyPivot.position.set(0, smoothBodyLift, 0);
    }
  }

  let speechBubble = null;
  function showSpeechBubble(text, durationSec) {
    if (!speechBubble) {
      speechBubble = createSpeechBubbleSprite();
      if (speechBubble) {
        speechBubble.position.set(0, computeNameplateHeight(currentAppearance, s) + 0.42, 0);
        root.add(speechBubble);
      }
    }
    if (speechBubble) {
      speechBubble.position.set(0, computeNameplateHeight(currentAppearance, s) + 0.42, 0);
      speechBubble.userData.showText(text, durationSec);
    }
  }

  function stepSpeechBubble(dt = 0.016) {
    speechBubble?.userData?.step?.(dt);
  }

  function updateSpeechBubbleScale(activeCam, viewPxH, baseY) {
    speechBubble?.userData?.updateScaleForCamera?.(activeCam, viewPxH, baseY);
  }

  function dispose() {
    outlineMeshes.length = 0;
    if (highlightRing) {
      highlightRing.geometry.dispose();
      highlightRing.material.dispose();
      root.remove(highlightRing);
    }
    if (speechBubble) {
      root.remove(speechBubble);
      speechBubble.userData?.dispose?.();
      speechBubble = null;
    }
    disposeObjectGeometries(torsoPivot);
    disposeObjectGeometries(headPivot);
    disposeObjectGeometries(leftArm);
    disposeObjectGeometries(rightArm);
    disposeObjectGeometries(leftLeg);
    disposePartOfflineMaterials();
    disposeObjectGeometries(rightLeg);
  }

  setAppearance(currentAppearance);
  root.userData.dispose = dispose;

  return {
    root,
    bodyPivot,
    torsoPivot,
    headPivot,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    getAppearance: () => ({ ...currentAppearance }),
    getHeadTopY: () => H * (Number(currentAppearance?.bodyHeight) || 1.0) * 1.04,
    setAppearance,
    setFirstPersonMode,
    setOffline,
    setHighlighted,
    setRemotePeerId,
    showSpeechBubble,
    stepSpeechBubble,
    updateSpeechBubbleScale,
    applyPose,
    dispose,
  };
}

// ---------------- Multiplayer Remote Avatar Manager ----------------

function wrapPi(angle) {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function lerpAngle(from, to, alpha) {
  return from + wrapPi(to - from) * alpha;
}

function drawRoundedPill(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function formatPeerRoleTag(rawRole) {
  const clean = String(rawRole || "")
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .trim();
  if (!clean || clean.toLowerCase() === "explorer") return "HQ";
  return clean.slice(0, 12).toUpperCase();
}

export const PROXIMITY_NAME_NEAR = 8.5;
export const PROXIMITY_NAME_FAR = 20.0;
export const PROXIMITY_ROOM_NAME_NEAR = 4.5;
export const PROXIMITY_ROOM_NAME_FAR = 11.5;
export const PROXIMITY_CHAT_RADIUS = 24.0;

function createNameplateSprite(rawName, rawRole = "") {
  if (typeof document === "undefined") {
    return null;
  }
  const canvas = document.createElement("canvas");
  canvas.width = 240;
  canvas.height = 68;
  const ctx = canvas.getContext("2d");
  const labelFont = "600 30px -apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Plus Jakarta Sans', 'Inter', sans-serif";
  const roleFont = "700 24px ui-monospace, 'SF Mono', Menlo, monospace";

  let tex = null;
  const mat = new THREE.SpriteMaterial({
    transparent: true,
    opacity: 0,
    toneMapped: false,
    depthTest: false,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.center.set(0.5, 0.0);
  sprite.visible = false;
  sprite.renderOrder = 26;
  sprite.raycast = () => {};

  let currentVoice = { speaking: false, muted: false };
  let currentRole = formatPeerRoleTag(rawRole);
  let currentOffline = false;
  let baseScaleX = 0.96;
  let baseScaleY = 0.28;
  let currentProximityAlpha = 0;

  function applyProximityVisual(alpha, baseY) {
    const clamped = Math.max(0, Math.min(1, Number(alpha) || 0));
    currentProximityAlpha = clamped;
    const eased = clamped * clamped * (3 - 2 * clamped);
    mat.opacity = eased;
    sprite.visible = eased > 0.015;
    const scaleMul = 0.9 + 0.1 * eased;
    sprite.scale.set(baseScaleX * scaleMul, baseScaleY * scaleMul, 1);
    if (typeof baseY === "number" && Number.isFinite(baseY)) {
      sprite.position.y = baseY - (1 - eased) * 0.14;
    }
  }

  function renderLabel(nameStr, roleStr = currentRole, voiceState = currentVoice, isOff = currentOffline) {
    const clean = sanitizeName(nameStr);
    const label = clean || "Miembro";
    const roleTag = isOff ? "OFFLINE" : formatPeerRoleTag(roleStr);
    const isSpeaking = !isOff && Boolean(voiceState?.speaking);
    const isMuted = !isOff && Boolean(voiceState?.muted);

    ctx.font = labelFont;
    const textWidth = Math.ceil(ctx.measureText(label).width);
    const sepText = " · ";
    const sepW = Math.ceil(ctx.measureText(sepText).width);
    ctx.font = roleFont;
    const roleW = Math.ceil(ctx.measureText(roleTag).width);

    const dotSpace = 24;
    const padX = 22;
    const pillW = Math.min(540, Math.max(140, textWidth + sepW + roleW + dotSpace + padX * 2));
    const pillH = 56;
    const nextW = Math.ceil(pillW + 10);
    const nextH = pillH + 10;
    const dimsChanged = canvas.width !== nextW || canvas.height !== nextH || !tex;

    if (canvas.width !== nextW) canvas.width = nextW;
    if (canvas.height !== nextH) canvas.height = nextH;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const pillX = 5;
    const pillY = 5;

    drawRoundedPill(ctx, pillX, pillY, pillW, pillH, 6);
    ctx.fillStyle = isOff ? "rgba(245, 245, 243, 0.92)" : "rgba(255, 255, 255, 0.96)";
    ctx.fill();
    ctx.lineWidth = isSpeaking ? 3.2 : 2;
    ctx.strokeStyle = isOff
      ? "rgba(113, 113, 122, 0.45)"
      : isSpeaking
        ? "#0b0b0c"
        : "rgba(11, 11, 12, 0.24)";
    ctx.stroke();

    const dotX = pillX + padX + 5;
    const dotY = pillY + pillH * 0.5;
    if (isOff) {
      ctx.beginPath();
      ctx.arc(dotX, dotY, 6.5, 0, Math.PI * 2);
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = "#71717a";
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(dotX, dotY, isSpeaking ? 7 : 5.5, 0, Math.PI * 2);
      ctx.fillStyle = isSpeaking ? "#16a34a" : isMuted ? "#dc2626" : "#16a34a";
      ctx.fill();
    }

    let cx = dotX + 16;
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.font = labelFont;
    ctx.fillStyle = isOff ? "#52525b" : "#0b0b0c";
    ctx.fillText(label, cx, dotY + 1);
    cx += textWidth;

    ctx.fillStyle = "#a1a1aa";
    ctx.fillText(sepText, cx, dotY + 1);
    cx += sepW;

    ctx.font = roleFont;
    ctx.fillStyle = isOff ? "#71717a" : "#52525b";
    ctx.fillText(roleTag, cx, dotY + 1);

    if (dimsChanged) {
      if (tex) tex.dispose();
      tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.generateMipmaps = false;
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      mat.map = tex;
      mat.needsUpdate = true;
    } else {
      tex.needsUpdate = true;
    }

    baseScaleY = 0.28;
    baseScaleX = baseScaleY * (canvas.width / canvas.height);
    applyProximityVisual(currentProximityAlpha);
  }

  let currentRendered = null;
  sprite.userData.setLabel = (nextName, nextRole) => {
    const key = sanitizeName(nextName);
    const rTag = typeof nextRole === "string" ? formatPeerRoleTag(nextRole) : currentRole;
    if (key === currentRendered && rTag === currentRole) return;
    currentRendered = key;
    currentRole = rTag;
    renderLabel(key, currentRole, currentVoice, currentOffline);
  };
  sprite.userData.setVoiceState = (nextVoice) => {
    const speaking = Boolean(nextVoice?.speaking);
    const muted = Boolean(nextVoice?.muted);
    if (currentVoice.speaking === speaking && currentVoice.muted === muted) return;
    currentVoice = { speaking, muted };
    renderLabel(currentRendered ?? rawName, currentRole, currentVoice, currentOffline);
  };
  sprite.userData.setOfflineState = (isOff) => {
    const nextOff = Boolean(isOff);
    if (nextOff === currentOffline) return;
    currentOffline = nextOff;
    renderLabel(currentRendered ?? rawName, currentRole, currentVoice, currentOffline);
  };
  sprite.userData.setProximityFactor = (alpha, baseY) => {
    applyProximityVisual(alpha, baseY);
  };
  sprite.userData.dispose = () => {
    if (tex) {
      tex.dispose();
      tex = null;
    }
    mat.dispose();
  };

  sprite.userData.setLabel(rawName, rawRole);
  return sprite;
}

function computeNameplateHeight(app, scale = 0.145) {
  const ratio = scale / 0.145;
  const hat = app?.hatStyle || "none";
  const hair = app?.hairStyle || "none";
  if (hat === "wizard" || hat === "party" || hat === "fedora") {
    return 2.68 * ratio;
  }
  if (
    hat === "sprout" ||
    hat === "crown" ||
    hat === "cowboy" ||
    hat === "sunhat" ||
    hat === "hard_hat" ||
    hat === "cap" ||
    hat === "cap_back" ||
    hat === "beanie" ||
    hat === "beret" ||
    hat === "headphones" ||
    (hat === "none" &&
      (hair === "mohawk" || hair === "buns" || hair === "spiky" || hair === "quiff" || hair === "curly"))
  ) {
    return 2.58 * ratio;
  }
  return 2.44 * ratio;
}

function wrapSpeechLines(ctx, text, maxWidth, maxLines = 3) {
  const words = String(text || "").trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const lines = [];
  let cur = "";
  for (const word of words) {
    const candidate = cur ? `${cur} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      cur = candidate;
    } else {
      if (cur) {
        lines.push(cur);
        if (lines.length >= maxLines) break;
      }
      if (ctx.measureText(word).width > maxWidth) {
        let sliced = "";
        for (const ch of word) {
          if (ctx.measureText(sliced + ch + "…").width > maxWidth) break;
          sliced += ch;
        }
        cur = sliced + (sliced.length < word.length ? "…" : "");
      } else {
        cur = word;
      }
    }
  }
  if (cur && lines.length < maxLines) {
    lines.push(cur);
  } else if (cur && lines.length === maxLines) {
    const last = lines[maxLines - 1];
    if (!last.endsWith("…")) {
      lines[maxLines - 1] = last.slice(0, Math.max(1, last.length - 1)) + "…";
    }
  }
  return lines;
}

export function createSpeechBubbleSprite() {
  if (typeof document === "undefined") {
    return null;
  }
  const canvas = document.createElement("canvas");
  canvas.width = 320;
  canvas.height = 120;
  const ctx = canvas.getContext("2d");
  const font = "600 32px -apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Plus Jakarta Sans', 'Inter', sans-serif";

  let tex = null;
  const mat = new THREE.SpriteMaterial({
    transparent: true,
    toneMapped: false,
    depthTest: false,
    depthWrite: false,
    opacity: 0,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.center.set(0.5, 0.0);
  sprite.visible = false;
  sprite.renderOrder = 36;
  sprite.raycast = () => {};

  let remainingSec = 0;
  let lineCount = 1;
  let bubbleAspect = 2.6;
  const DEFAULT_SEC = 5.5;
  const tmpWorldPos = new THREE.Vector3();

  function showText(rawText, durationSec) {
    const clean = String(rawText ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 140);
    if (!clean) return;

    ctx.font = font;
    const maxTextW = 500;
    const lines = wrapSpeechLines(ctx, clean, maxTextW, 3);
    if (!lines.length) return;
    lineCount = lines.length;

    let widest = 0;
    for (const ln of lines) {
      widest = Math.max(widest, Math.ceil(ctx.measureText(ln).width));
    }

    const padX = 28;
    const padY = 18;
    const lineH = 42;
    const tailH = 16;
    const bubbleW = Math.max(140, Math.min(maxTextW + padX * 2, widest + padX * 2));
    const bubbleH = lines.length * lineH + padY * 2;
    const nextW = bubbleW + 24;
    const nextH = bubbleH + tailH + 24;
    const dimsChanged = canvas.width !== nextW || canvas.height !== nextH || !tex;

    if (canvas.width !== nextW) canvas.width = nextW;
    if (canvas.height !== nextH) canvas.height = nextH;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const bx = 12;
    const by = 10;
    const r = 6;
    const cx = bx + bubbleW * 0.5;

    ctx.save();
    ctx.shadowColor = "rgba(11, 11, 12, 0.18)";
    ctx.shadowBlur = 12;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 4;

    ctx.beginPath();
    ctx.moveTo(bx + r, by);
    ctx.arcTo(bx + bubbleW, by, bx + bubbleW, by + bubbleH, r);
    ctx.arcTo(bx + bubbleW, by + bubbleH, bx, by + bubbleH, r);
    ctx.lineTo(cx + 12, by + bubbleH);
    ctx.lineTo(cx, by + bubbleH + tailH);
    ctx.lineTo(cx - 12, by + bubbleH);
    ctx.arcTo(bx, by + bubbleH, bx, by, r);
    ctx.arcTo(bx, by, bx + bubbleW, by, r);
    ctx.closePath();

    ctx.fillStyle = "rgba(255, 255, 255, 0.98)";
    ctx.fill();
    ctx.restore();

    ctx.lineWidth = 3;
    ctx.strokeStyle = "#0b0b0c";
    ctx.stroke();

    ctx.font = font;
    ctx.fillStyle = "#0b0b0c";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (let i = 0; i < lines.length; i++) {
      ctx.fillText(lines[i], cx, by + padY + lineH * (i + 0.5));
    }

    if (dimsChanged) {
      if (tex) tex.dispose();
      tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.generateMipmaps = false;
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      mat.map = tex;
      mat.needsUpdate = true;
    } else {
      tex.needsUpdate = true;
    }

    bubbleAspect = canvas.width / Math.max(1, canvas.height);
    const defaultWorldH = 0.24 * (canvas.height / 70);
    sprite.scale.set(defaultWorldH * bubbleAspect, defaultWorldH, 1);
    remainingSec = typeof durationSec === "number" && durationSec > 0 ? durationSec : DEFAULT_SEC;
    mat.opacity = 1;
    sprite.visible = true;
  }

  function updateScaleForCamera(activeCam, viewPxH = 720, baseY = null) {
    if (!sprite.visible || !activeCam) return;
    if (typeof baseY === "number" && Number.isFinite(baseY)) {
      sprite.position.y = baseY;
    }
    const safePxH = Math.max(340, Number(viewPxH) || 720);
    // Target crisp screen-pixel height proportional to number of wrapped lines
    const targetPxH = 26 + lineCount * 20;
    let worldH = 0.56;
    if (activeCam.isOrthographicCamera) {
      const frustumH = Math.max(1, activeCam.top - activeCam.bottom);
      const viewWorldH = frustumH / Math.max(0.25, activeCam.zoom || 1);
      worldH = Math.max(0.55, Math.min(2.6, (targetPxH / safePxH) * viewWorldH));
    } else {
      sprite.getWorldPosition(tmpWorldPos);
      const dist = Math.max(1.0, activeCam.position.distanceTo(tmpWorldPos));
      const tanHalf = Math.tan(THREE.MathUtils.degToRad((activeCam.fov || 62) * 0.5));
      const viewWorldH = 2 * dist * tanHalf;
      worldH = Math.max(0.32, Math.min(1.65, (targetPxH / safePxH) * viewWorldH));
    }
    sprite.scale.set(worldH * bubbleAspect, worldH, 1);
  }

  function step(dt = 0.016) {
    if (!sprite.visible) return;
    remainingSec = Math.max(0, remainingSec - dt);
    if (remainingSec <= 0) {
      sprite.visible = false;
      mat.opacity = 0;
    } else if (remainingSec < 0.75) {
      mat.opacity = Math.max(0, remainingSec / 0.75);
    } else {
      mat.opacity = 1;
    }
  }

  sprite.userData.isSpeechBubble = true;
  sprite.userData.showText = showText;
  sprite.userData.updateScaleForCamera = updateScaleForCamera;
  sprite.userData.step = step;
  sprite.userData.dispose = () => {
    if (tex) {
      tex.dispose();
      tex = null;
    }
    mat.dispose();
  };

  return sprite;
}

export class RemotePlayerManager {
  constructor(options = {}) {
    this.options = options;
    this.group = new THREE.Group();
    this.group.name = "remote-player-group";
    this.peers = new Map();
    this.hoveredPeerId = null;
  }

  upsertPeer(peerData) {
    if (!peerData || !peerData.id) return null;
    const id = String(peerData.id);
    let peer = this.peers.get(id);

    const cleanName = sanitizeName(peerData.name ?? peerData.appearance?.name ?? "");
    const cleanApp = sanitizeAppearance({
      ...(peerData.appearance || {}),
      name: cleanName,
    });

    const tx = Number.isFinite(peerData.x) ? Number(peerData.x) : 0;
    const ty = Number.isFinite(peerData.y) ? Number(peerData.y) : 0;
    const tz = Number.isFinite(peerData.z) ? Number(peerData.z) : 0;
    const tyaw = Number.isFinite(peerData.yaw) ? Number(peerData.yaw) : 0;
    const tpitch = Number.isFinite(peerData.pitch) ? Number(peerData.pitch) : 0;
    const vx = Number.isFinite(peerData.vx) ? Number(peerData.vx) : 0;
    const vz = Number.isFinite(peerData.vz) ? Number(peerData.vz) : 0;

    if (!peer) {
      const scale = this.options.scale ?? 0.145;
      const rig = buildCharacterAvatarRig(cleanApp, {
        isLocalPlayer: false,
        scale,
        castShadow: true,
        enableOutline: true,
      });
      rig.setRemotePeerId(id);

      const isOffline = Boolean(peerData.isOffline);
      rig.setOffline(isOffline);

      const division = typeof peerData.division === "string" ? peerData.division : "Explorer";
      const baseNameplateY = computeNameplateHeight(cleanApp, scale);
      const nameplate = createNameplateSprite(cleanName, division);
      if (nameplate) {
        nameplate.userData?.setOfflineState?.(isOffline);
        nameplate.position.set(0, baseNameplateY, 0);
        nameplate.userData?.setProximityFactor?.(0, baseNameplateY);
        rig.root.add(nameplate);
      }

      const speechBubble = createSpeechBubbleSprite();
      if (speechBubble) {
        speechBubble.position.set(0, baseNameplateY + 0.34, 0);
        rig.root.add(speechBubble);
      }

      peer = {
        id,
        uid: typeof peerData.uid === "string" ? peerData.uid : "",
        division,
        level: Number.isFinite(peerData.level) ? Math.max(1, Math.trunc(peerData.level)) : 1,
        isOffline,
        scale,
        name: cleanName,
        appearance: cleanApp,
        rig,
        nameplate,
        baseNameplateY,
        nameplateAlpha: 0,
        distanceToLocal: Infinity,
        inProximityChat: false,
        voiceSpeaking: false,
        speechBubble,
        mode: peerData.mode === "aerial" ? "aerial" : "walk",
        tx,
        ty,
        tz,
        tyaw,
        tpitch,
        vx,
        vz,
        anim: typeof peerData.anim === "string" ? peerData.anim : "idle",
        ride: peerData.ride || null,
        seat: Number.isInteger(peerData.seat) ? peerData.seat : 0,
        room: peerData.room || null,
        curX: tx,
        curY: ty,
        curZ: tz,
        curYaw: tyaw,
        curPitch: tpitch,
        packetAge: 0,
        waveTimer: 0,
        emoteJumpY: 0,
        emoteJumpVy: 0,
        needsSnap: true,
        phaseOffset: (this.peers.size * 1.618) % (Math.PI * 2),
      };

      rig.root.position.set(tx, ty, tz);
      this.group.add(rig.root);
      this.peers.set(id, peer);
      return peer;
    }

    if (typeof peerData.uid === "string" && peerData.uid) peer.uid = peerData.uid;
    if (typeof peerData.isOffline === "boolean") {
      this.setPeerOffline(id, peerData.isOffline);
    }
    if (typeof peerData.division === "string" && peerData.division) {
      peer.division = peerData.division;
      peer.nameplate?.userData?.setLabel?.(peer.name, peer.division);
    }
    if (Number.isFinite(peerData.level)) peer.level = Math.max(1, Math.trunc(peerData.level));
    if (peerData.appearance || typeof peerData.name === "string") {
      this.updatePeerProfile(id, cleanName, cleanApp, peerData);
    }
    this.updatePeerPose(peerData);
    return peer;
  }

  setPeerOffline(id, isOffline) {
    const peer = this.peers.get(String(id || ""));
    if (!peer) return;
    const next = Boolean(isOffline);
    if (peer.isOffline === next) return;
    peer.isOffline = next;
    if (next) {
      peer.vx = 0;
      peer.vz = 0;
      peer.waveTimer = 0;
    }
    peer.rig?.setOffline?.(next);
    peer.nameplate?.userData?.setOfflineState?.(next);
  }

  updatePeerPose(poseMsg) {
    if (!poseMsg || !poseMsg.id) return;
    const id = String(poseMsg.id);
    let peer = this.peers.get(id);
    if (!peer) {
      this.upsertPeer(poseMsg);
      return;
    }

    if (typeof poseMsg.isOffline === "boolean") {
      this.setPeerOffline(id, poseMsg.isOffline);
    }

    const nextRoom = poseMsg.room || null;
    const nextRide = poseMsg.ride || null;
    const nextMode = poseMsg.mode === "aerial" ? "aerial" : "walk";
    const nx = Number.isFinite(poseMsg.x) ? Number(poseMsg.x) : peer.tx;
    const ny = Number.isFinite(poseMsg.y) ? Number(poseMsg.y) : peer.ty;
    const nz = Number.isFinite(poseMsg.z) ? Number(poseMsg.z) : peer.tz;

    const jumpedFar = Math.hypot(nx - peer.tx, nz - peer.tz) > 18;
    if (nextRoom !== peer.room || nextRide !== peer.ride || nextMode !== peer.mode || jumpedFar) {
      peer.needsSnap = true;
    }

    peer.mode = nextMode;
    peer.tx = nx;
    peer.ty = ny;
    peer.tz = nz;
    if (Number.isFinite(poseMsg.yaw)) peer.tyaw = Number(poseMsg.yaw);
    if (Number.isFinite(poseMsg.pitch)) peer.tpitch = Number(poseMsg.pitch);
    peer.vx = peer.isOffline ? 0 : (Number.isFinite(poseMsg.vx) ? Number(poseMsg.vx) : 0);
    peer.vz = peer.isOffline ? 0 : (Number.isFinite(poseMsg.vz) ? Number(poseMsg.vz) : 0);
    if (typeof poseMsg.anim === "string") peer.anim = poseMsg.anim;
    peer.ride = nextRide;
    peer.seat = Number.isInteger(poseMsg.seat) ? poseMsg.seat : 0;
    peer.room = nextRoom;
    peer.packetAge = 0;

    if (!peer.isOffline && peer.anim === "wave" && peer.waveTimer <= 0.1) {
      peer.waveTimer = 0.35;
    }
  }

  updatePeerProfile(idOrObj, name, appearance, extra = null) {
    const isObj = idOrObj && typeof idOrObj === "object";
    const id = String(isObj ? idOrObj.id : idOrObj || "");
    if (!id) return;
    const nextName = isObj ? idOrObj.name : name;
    const nextApp = isObj ? idOrObj.appearance : appearance;
    const meta = isObj ? idOrObj : extra;

    const peer = this.peers.get(id);
    if (!peer) {
      this.upsertPeer({ id, name: nextName, appearance: nextApp, ...(meta || {}) });
      return;
    }

    if (typeof meta?.uid === "string" && meta.uid) peer.uid = meta.uid;
    if (typeof meta?.division === "string" && meta.division) peer.division = meta.division;
    if (Number.isFinite(meta?.level)) peer.level = Math.max(1, Math.trunc(meta.level));
    if (typeof meta?.isOffline === "boolean") this.setPeerOffline(id, meta.isOffline);

    if (typeof nextName === "string") {
      peer.name = sanitizeName(nextName);
    }
    peer.nameplate?.userData?.setLabel?.(peer.name, peer.division);
    if (nextApp && typeof nextApp === "object") {
      peer.appearance = peer.rig.setAppearance({
        ...peer.appearance,
        ...nextApp,
        name: peer.name,
      });
      const npH = computeNameplateHeight(
        peer.appearance,
        peer.scale ?? this.options.scale ?? 0.145,
      );
      peer.baseNameplateY = npH;
      if (peer.nameplate) {
        peer.nameplate.userData?.setProximityFactor?.(peer.nameplateAlpha || 0, npH);
      }
      if (peer.speechBubble) {
        peer.speechBubble.position.y = npH + 0.34;
      }
    }
  }

  setPeerVoiceState(id, voiceState = {}) {
    const peer = this.peers.get(String(id || ""));
    if (!peer) return;
    peer.voiceSpeaking = Boolean(voiceState?.speaking);
    if (!peer.nameplate) return;
    peer.nameplate.userData?.setVoiceState?.(voiceState);
  }

  showPeerChat(id, text) {
    const peer = this.peers.get(String(id || ""));
    if (!peer || !peer.speechBubble) return;
    peer.speechBubble.userData?.showText?.(text);
  }

  setHoveredPeer(peerId) {
    const nextId = peerId ? String(peerId) : null;
    if (nextId === this.hoveredPeerId) return;
    if (this.hoveredPeerId) {
      const prev = this.peers.get(this.hoveredPeerId);
      prev?.rig?.setHighlighted?.(false);
    }
    this.hoveredPeerId = nextId;
    if (nextId) {
      const next = this.peers.get(nextId);
      next?.rig?.setHighlighted?.(true);
    }
  }

  getPickableRoots(localRoomId = null) {
    const out = [];
    for (const peer of this.peers.values()) {
      const vis = peer.room ? localRoomId === peer.room : localRoomId === null;
      if (vis && peer.rig?.root?.visible) {
        out.push(peer.rig.root);
      }
    }
    return out;
  }

  getPeerInfo(id) {
    const peer = this.peers.get(String(id || ""));
    if (!peer) return null;
    return {
      id: peer.id,
      uid: peer.uid || "",
      name: peer.name || "Miembro HQ",
      division: peer.division || "Explorer",
      level: peer.level || 1,
      isOffline: Boolean(peer.isOffline),
      room: peer.room || null,
      mode: peer.mode,
      x: peer.curX,
      y: peer.curY,
      z: peer.curZ,
    };
  }

  findNearestPeer(worldX, worldZ, localRoomId = null, maxDist = 4.2, lookDir = null) {
    let best = null;
    let bestScore = Infinity;
    for (const peer of this.peers.values()) {
      const vis = peer.room ? localRoomId === peer.room : localRoomId === null;
      if (!vis || !peer.rig?.root?.visible) continue;
      const px = peer.curX;
      const pz = peer.curZ;
      const dx = px - worldX;
      const dz = pz - worldZ;
      const d = Math.hypot(dx, dz);
      if (d > maxDist) continue;
      let score = d;
      if (lookDir && d > 0.2) {
        const dot = (dx * lookDir.x + dz * lookDir.z) / d;
        if (dot < 0.25) continue;
        score = d * (1.25 - dot * 0.45);
      }
      if (score < bestScore) {
        bestScore = score;
        best = this.getPeerInfo(peer.id);
      }
    }
    return best;
  }

  triggerPeerEmote(idOrObj, kindArg) {
    const isObj = idOrObj && typeof idOrObj === "object";
    const id = String(isObj ? idOrObj.id : idOrObj || "");
    const kind = isObj ? idOrObj.kind : kindArg;
    const peer = this.peers.get(id);
    if (!peer || peer.isOffline) return;

    if (kind === "wave") {
      peer.waveTimer = 2.2;
    } else if (kind === "jump") {
      peer.emoteJumpVy = 5.4;
      peer.emoteJumpY = Math.max(peer.emoteJumpY, 0.02);
    } else if (kind === "cheer") {
      peer.waveTimer = 2.4;
      peer.emoteJumpVy = 5.0;
      peer.emoteJumpY = Math.max(peer.emoteJumpY, 0.02);
    }
  }

  removePeer(idOrObj) {
    const key = String(idOrObj && typeof idOrObj === "object" ? idOrObj.id : idOrObj || "");
    const peer = this.peers.get(key);
    if (!peer) return;
    if (this.hoveredPeerId === key) {
      this.hoveredPeerId = null;
    }
    if (peer.nameplate) {
      peer.rig.root.remove(peer.nameplate);
      peer.nameplate.userData?.dispose?.();
    }
    if (peer.speechBubble) {
      peer.rig.root.remove(peer.speechBubble);
      peer.speechBubble.userData?.dispose?.();
    }
    this.group.remove(peer.rig.root);
    peer.rig.dispose();
    this.peers.delete(key);
  }

  clear() {
    this.hoveredPeerId = null;
    for (const id of Array.from(this.peers.keys())) {
      this.removePeer(id);
    }
  }

  getPeerCount() {
    return this.peers.size;
  }

  getPeerProximity(idOrUid, localRoomId = null) {
    const key = String(idOrUid || "");
    if (!key) return null;
    let peer = this.peers.get(key) || null;
    if (!peer) {
      for (const p of this.peers.values()) {
        if (p.uid && p.uid === key) {
          peer = p;
          break;
        }
      }
    }
    if (!peer) return null;
    const sameRoom = (peer.room || null) === (localRoomId || null);
    return {
      id: peer.id,
      uid: peer.uid,
      name: peer.name,
      room: peer.room || null,
      sameRoom,
      isOffline: Boolean(peer.isOffline),
      distance: peer.distanceToLocal,
      inProximityChat: sameRoom && Boolean(peer.inProximityChat),
      x: peer.curX,
      z: peer.curZ,
    };
  }

  getProximitySummary(localRoomId = null) {
    const room = localRoomId || null;
    const nearbyPeers = [];
    let sameScopeOnline = 0;
    for (const peer of this.peers.values()) {
      const sameRoom = (peer.room || null) === room;
      if (!sameRoom || peer.isOffline) continue;
      sameScopeOnline += 1;
      if (peer.inProximityChat) {
        nearbyPeers.push({
          id: peer.id,
          uid: peer.uid,
          name: peer.name,
          distance: Number.isFinite(peer.distanceToLocal) ? Math.round(peer.distanceToLocal * 10) / 10 : 0,
        });
      }
    }
    nearbyPeers.sort((a, b) => a.distance - b.distance);
    return {
      room,
      radius: PROXIMITY_CHAT_RADIUS,
      nearbyPeers,
      nearbyCount: nearbyPeers.length,
      sameScopeOnline,
    };
  }

  step(dt = 0.016, t = 0, ctx = {}) {
    const safeDt = Math.max(0.0005, Math.min(0.1, Number(dt) || 0.016));
    const localRoomId = ctx.localRoomId || null;
    const localPos = ctx.localPos || null;
    const io = ctx.interiorOrigin || { x: 0, y: 520, z: 0 };
    const resolveRidePose = ctx.resolveRidePose || null;
    const getGroundHeight = ctx.getGroundHeight || null;

    const updatePeerProximityNameplate = (peer) => {
      if (!localPos || !Number.isFinite(localPos.x) || !Number.isFinite(localPos.z)) {
        peer.distanceToLocal = Infinity;
        peer.inProximityChat = Boolean(peer.room && peer.room === localRoomId);
        return;
      }
      const dist = Math.hypot(peer.curX - localPos.x, peer.curZ - localPos.z);
      peer.distanceToLocal = dist;
      peer.inProximityChat = peer.room ? peer.room === localRoomId : dist <= PROXIMITY_CHAT_RADIUS;

      const near = peer.room ? PROXIMITY_ROOM_NAME_NEAR : PROXIMITY_NAME_NEAR;
      const far = peer.room ? PROXIMITY_ROOM_NAME_FAR : PROXIMITY_NAME_FAR;
      let targetAlpha = Math.max(0, Math.min(1, (far - dist) / Math.max(0.5, far - near)));
      if (this.hoveredPeerId === peer.id || peer.voiceSpeaking) {
        targetAlpha = Math.max(targetAlpha, 0.96);
      }
      const fadeRate = targetAlpha > peer.nameplateAlpha ? 7.5 : 6.0;
      peer.nameplateAlpha += (targetAlpha - peer.nameplateAlpha) * (1 - Math.exp(-safeDt * fadeRate));
      if (peer.nameplateAlpha < 0.004 && targetAlpha === 0) {
        peer.nameplateAlpha = 0;
      }
      peer.nameplate?.userData?.setProximityFactor?.(peer.nameplateAlpha, peer.baseNameplateY);
    };

    for (const peer of this.peers.values()) {
      peer.packetAge = Math.min(2.0, peer.packetAge + safeDt);
      peer.waveTimer = peer.isOffline ? 0 : Math.max(0, peer.waveTimer - safeDt);
      peer.speechBubble?.userData?.step?.(safeDt);

      if (peer.emoteJumpY > 0 || peer.emoteJumpVy > 0) {
        peer.emoteJumpY += peer.emoteJumpVy * safeDt;
        peer.emoteJumpVy -= 15.5 * safeDt;
        if (peer.emoteJumpY <= 0) {
          peer.emoteJumpY = 0;
          peer.emoteJumpVy = 0;
        }
      }

      // Visibility gating by room vs exterior
      if (peer.room) {
        const vis = localRoomId === peer.room;
        peer.rig.root.visible = vis;
        if (!vis) {
          peer.distanceToLocal = Infinity;
          peer.inProximityChat = false;
          continue;
        }
      } else {
        const vis = localRoomId === null;
        peer.rig.root.visible = vis;
        if (!vis) {
          peer.distanceToLocal = Infinity;
          peer.inProximityChat = false;
          continue;
        }
      }

      // 1. Riding an island transit vehicle (online peers only; offline stays fixed at last position)
      if (!peer.isOffline && !peer.room && peer.ride && typeof resolveRidePose === "function") {
        const rPose = resolveRidePose(peer.ride, peer.seat || 0);
        if (rPose && Number.isFinite(rPose.x) && Number.isFinite(rPose.z)) {
          const ry = Number.isFinite(rPose.y) ? rPose.y : 0.45;
          const rideBlend = peer.needsSnap ? 1 : 1 - Math.exp(-safeDt * 28);
          peer.curX += (rPose.x - peer.curX) * rideBlend;
          peer.curY += (ry - peer.curY) * rideBlend;
          peer.curZ += (rPose.z - peer.curZ) * rideBlend;
          const targetYaw = Number.isFinite(peer.tyaw) ? peer.tyaw : (rPose.yaw || 0);
          peer.curYaw = peer.needsSnap
            ? targetYaw
            : lerpAngle(peer.curYaw, targetYaw, 1 - Math.exp(-safeDt * 18));
          peer.curPitch += (peer.tpitch - peer.curPitch) * (1 - Math.exp(-safeDt * 16));
          peer.needsSnap = false;

          peer.rig.root.position.set(peer.curX, peer.curY, peer.curZ);
          peer.rig.applyPose({
            dt: safeDt,
            t: t + peer.phaseOffset,
            yaw: peer.curYaw,
            pitch: peer.curPitch,
            speed: 0,
            anim: "ride",
            jumpY: 0,
            waveTimer: peer.waveTimer,
            isFirstPerson: false,
          });
          updatePeerProximityNameplate(peer);
          continue;
        }
      }

      // 2. Short dead-reckoning velocity projection (<= 0.14s, tighter while grabbed) + exponential smoothing
      const isPeerGrabbed = !peer.isOffline && peer.anim === "grabbed";
      const projCap = isPeerGrabbed ? 0.05 : 0.14;
      const projSec = peer.isOffline ? 0 : Math.min(projCap, peer.packetAge) * Math.exp(-peer.packetAge * 2.4);
      let goalX = peer.tx + peer.vx * projSec;
      let goalY = peer.ty;
      let goalZ = peer.tz + peer.vz * projSec;

      if (peer.room) {
        if (Math.abs(goalY - io.y) > 40) {
          goalX += io.x;
          goalY += io.y;
          goalZ += io.z;
        }
      } else if (typeof getGroundHeight === "function") {
        const gy = getGroundHeight(goalX, goalZ);
        if (peer.mode === "aerial" && !isPeerGrabbed) {
          goalY = gy;
        } else if (peer.anim !== "sit" && peer.anim !== "ride") {
          goalY = Math.max(gy, goalY);
        }
      }

      const prevX = peer.curX;
      const prevZ = peer.curZ;

      if (peer.needsSnap) {
        peer.curX = goalX;
        peer.curY = goalY;
        peer.curZ = goalZ;
        peer.curYaw = peer.tyaw;
        peer.curPitch = peer.tpitch;
        peer.needsSnap = false;
      } else {
        const posAlpha = 1 - Math.exp(-safeDt * (isPeerGrabbed ? 22 : 15));
        const rotAlpha = 1 - Math.exp(-safeDt * 14);
        peer.curX += (goalX - peer.curX) * posAlpha;
        peer.curY += (goalY - peer.curY) * posAlpha;
        peer.curZ += (goalZ - peer.curZ) * posAlpha;
        const yawDiff = wrapPi(peer.tyaw - peer.curYaw);
        const absYaw = Math.abs(yawDiff);
        const urgency = Math.min(1, absYaw / 1.85);
        const maxRate = 5.0 + urgency * urgency * 6.8;
        const maxStep = maxRate * Math.min(safeDt, 0.05);
        const desiredStep = yawDiff * (1 - Math.exp(-safeDt * (7.5 + urgency * 5.0)));
        const clampedStep = Math.max(-maxStep, Math.min(maxStep, desiredStep));
        peer.curYaw = Math.abs(clampedStep) >= absYaw ? peer.tyaw : wrapPi(peer.curYaw + clampedStep);
        peer.curPitch += (peer.tpitch - peer.curPitch) * rotAlpha;
      }

      const movedSpeed = peer.isOffline ? 0 : Math.hypot(peer.curX - prevX, peer.curZ - prevZ) / safeDt;
      const netSpeed = peer.isOffline ? 0 : Math.hypot(peer.vx, peer.vz);
      const effSpeed =
        peer.isOffline || (peer.mode === "aerial" && !isPeerGrabbed)
          ? 0
          : Math.max(movedSpeed * 0.7 + netSpeed * 0.3, 0);

      let effAnim = peer.isOffline
        ? (peer.anim === "sit" ? "sit" : "idle")
        : isPeerGrabbed
          ? "grabbed"
          : (peer.mode === "aerial" ? "idle" : peer.anim);
      if (!peer.isOffline) {
        if (effAnim === "grabbed") {
          // Keep grabbed dangling/shaking animation intact
        } else if (peer.emoteJumpY > 0.03 && effAnim !== "sit" && effAnim !== "ride") {
          effAnim = "jump";
        } else if (
          effAnim !== "sit" &&
          effAnim !== "ride" &&
          effAnim !== "jump" &&
          effAnim !== "crouch"
        ) {
          if (effSpeed > 7.2) effAnim = "run";
          else if (effSpeed > 0.35) effAnim = "walk";
          else if (effAnim === "walk" || effAnim === "run") effAnim = "idle";
        }
      }

      peer.rig.root.position.set(peer.curX, peer.curY + (peer.isOffline ? 0 : peer.emoteJumpY), peer.curZ);
      peer.rig.applyPose({
        dt: safeDt,
        t: peer.isOffline ? 0 : t + peer.phaseOffset,
        yaw: peer.curYaw,
        pitch: peer.curPitch,
        speed: effSpeed,
        anim: effAnim,
        jumpY: peer.isOffline ? 0 : Math.max(0, peer.emoteJumpY),
        waveTimer: peer.waveTimer,
        vx: peer.isOffline ? 0 : peer.vx,
        vz: peer.isOffline ? 0 : peer.vz,
        isFirstPerson: false,
      });
      updatePeerProximityNameplate(peer);
    }
  }

  dispose() {
    this.clear();
  }
}
