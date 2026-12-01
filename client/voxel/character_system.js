// Articulated Voxel Player Avatar Rig, Appearance Schema/Storage, and Multiplayer Remote Avatar Manager.

import * as THREE from "three";
import { Vox, buildVoxelMesh } from "./vox.js";

export const AVATAR_STORAGE_KEY = "geminisland_avatar_v1";

export const AVATAR_OPTIONS = Object.freeze({
  skinColors: Object.freeze([
    "#fae0cb", // porcelain peach
    "#f4cba6", // warm fair
    "#eab586", // golden honey
    "#d99866", // warm tan
    "#c27d4c", // amber bronze
    "#9e5e36", // rich chestnut
    "#764226", // deep espresso
    "#522c1a", // warm cacao
    "#c5d3de", // robot chrome
    "#8fe0be", // voxel mint
  ]),
  hairStyles: Object.freeze([
    "short",
    "spiky",
    "parted",
    "long",
    "ponytail",
    "buns",
    "curly",
    "mohawk",
    "bob",
    "none",
  ]),
  hairColors: Object.freeze([
    "#242024", // jet black
    "#4a3121", // dark espresso
    "#7a4b2a", // warm chestnut
    "#c9823b", // ginger copper
    "#e8c468", // golden blonde
    "#b8432e", // auburn
    "#d8dce3", // silver frost
    "#4c82d4", // cobalt blue
    "#d95ca3", // berry pink
    "#47b0a3", // seafoam teal
  ]),
  hatStyles: Object.freeze([
    "none",
    "cap",
    "beanie",
    "sunhat",
    "wizard",
    "crown",
    "cowboy",
    "headphones",
    "hard_hat",
    "sprout",
    "party",
    "beret",
  ]),
  hatColors: Object.freeze([
    "#df5246",
    "#f5b82e",
    "#4c82d4",
    "#47b0a3",
    "#58ad52",
    "#7a56b8",
    "#2d323b",
    "#f2eadb",
    "#d9773b",
    "#ec8db0",
  ]),
  eyeStyles: Object.freeze([
    "classic",
    "happy",
    "wink",
    "shades",
    "glasses",
    "visor",
    "starry",
  ]),
  accessories: Object.freeze([
    "none",
    "backpack",
    "cape",
    "wings",
    "scarf",
    "bowtie",
    "guitar",
    "jetpack",
  ]),
  accessoryColors: Object.freeze([
    "#d9773b",
    "#df5246",
    "#4c82d4",
    "#f4c44e",
    "#58ad52",
    "#7a56b8",
    "#2d323b",
    "#fcfaf5",
    "#47b0a3",
    "#c86d49",
  ]),
  topStyles: Object.freeze([
    "tee",
    "hoodie",
    "jacket",
    "overalls",
    "striped",
    "suit",
    "tunic",
  ]),
  topColors: Object.freeze([
    "#1c2226", // matte obsidian
    "#164236", // deep studio emerald
    "#2f3940", // architectural graphite
    "#e5ebe8", // crisp studio white
    "#1f2e42", // midnight navy
    "#475359", // slate steel
    "#6b6054", // warm architectural taupe
    "#2a3a35", // pine charcoal
    "#111517", // carbon black
    "#3d4d47", // sage charcoal
    "#59666e", // cool concrete
    "#2c3e50", // slate blue
  ]),
  bottomStyles: Object.freeze([
    "jeans",
    "shorts",
    "cuffed",
    "skirt",
    "cargo",
  ]),
  bottomColors: Object.freeze([
    "#1b2024", // matte charcoal
    "#283038", // dark graphite
    "#3a434a", // concrete slate
    "#222c38", // deep indigo
    "#4a4640", // architectural stone
    "#14181a", // obsidian
    "#5c666b", // cool grey
    "#20332d", // dark pine
  ]),
  shoeColors: Object.freeze([
    "#f2f5f4", // crisp white sneakers
    "#1c2124", // carbon sneakers
    "#384248", // graphite leather
    "#d8e0dd", // stone matte
    "#164236", // studio emerald
    "#4a443e", // espresso suede
    "#2c3845", // dark slate
    "#0f1315", // obsidian
  ]),
});

export const AVATAR_LABELS = Object.freeze({
  none: "None",
  short: "Short",
  spiky: "Spiky",
  parted: "Parted",
  long: "Long",
  ponytail: "Ponytail",
  buns: "Buns",
  curly: "Curly",
  mohawk: "Mohawk",
  bob: "Bob",
  cap: "Cap",
  beanie: "Beanie",
  sunhat: "Sunhat",
  wizard: "Wizard",
  crown: "Crown",
  cowboy: "Cowboy",
  headphones: "Headphones",
  hard_hat: "Hard Hat",
  sprout: "Sprout",
  party: "Party",
  beret: "Beret",
  classic: "Classic",
  happy: "Happy",
  wink: "Wink",
  shades: "Shades",
  glasses: "Glasses",
  visor: "Visor",
  starry: "Starry",
  backpack: "Backpack",
  cape: "Cape",
  wings: "Wings",
  scarf: "Scarf",
  bowtie: "Bowtie",
  guitar: "Guitar",
  jetpack: "Jetpack",
  tee: "Tee",
  hoodie: "Hoodie",
  jacket: "Jacket",
  overalls: "Overalls",
  striped: "Striped",
  suit: "Suit",
  tunic: "Tunic",
  jeans: "Jeans",
  shorts: "Shorts",
  cuffed: "Cuffed",
  skirt: "Skirt",
  cargo: "Cargo",
});

function sanitizeName(val) {
  if (typeof val !== "string") return "";
  return val.replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 20);
}

function sanitizeHex(val, fallbackList, fallbackIndex = 0) {
  if (typeof val === "string") {
    const clean = val.replace(/[\u0000-\u001f\u007f]/g, "").trim().toLowerCase();
    if (/^#[0-9a-f]{6}$/.test(clean)) return clean;
    if (/^#[0-9a-f]{3}$/.test(clean)) {
      return `#${clean[1]}${clean[1]}${clean[2]}${clean[2]}${clean[3]}${clean[3]}`;
    }
  }
  return fallbackList[fallbackIndex % fallbackList.length];
}

function sanitizeEnum(val, allowed, fallbackIndex = 0) {
  if (typeof val === "string" && allowed.includes(val)) return val;
  return allowed[fallbackIndex % allowed.length];
}

export function sanitizeAppearance(raw) {
  const src = raw && typeof raw === "object" ? raw : {};
  return {
    name: sanitizeName(src.name),
    skin: sanitizeHex(src.skin, AVATAR_OPTIONS.skinColors, 2),
    hairStyle: sanitizeEnum(src.hairStyle, AVATAR_OPTIONS.hairStyles, 0),
    hairColor: sanitizeHex(src.hairColor, AVATAR_OPTIONS.hairColors, 0),
    hatStyle: sanitizeEnum(src.hatStyle, AVATAR_OPTIONS.hatStyles, 0),
    hatColor: sanitizeHex(src.hatColor, AVATAR_OPTIONS.hatColors, 6),
    eyeStyle: sanitizeEnum(src.eyeStyle, AVATAR_OPTIONS.eyeStyles, 0),
    accessory: sanitizeEnum(src.accessory, AVATAR_OPTIONS.accessories, 0),
    accessoryColor: sanitizeHex(src.accessoryColor, AVATAR_OPTIONS.accessoryColors, 6),
    topStyle: sanitizeEnum(src.topStyle, AVATAR_OPTIONS.topStyles, 2),
    topColor: sanitizeHex(src.topColor, AVATAR_OPTIONS.topColors, 0),
    bottomStyle: sanitizeEnum(src.bottomStyle, AVATAR_OPTIONS.bottomStyles, 0),
    bottomColor: sanitizeHex(src.bottomColor, AVATAR_OPTIONS.bottomColors, 0),
    shoeColor: sanitizeHex(src.shoeColor, AVATAR_OPTIONS.shoeColors, 0),
  };
}

function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function randomizeAppearance(keepName = true, currentName = "") {
  const naturalSkins = AVATAR_OPTIONS.skinColors.slice(0, 8);
  const skin = pickRandom(naturalSkins);

  const modernHairs = ["short", "parted", "long", "bob", "ponytail", "curly", "spiky"];
  const hairStyle = pickRandom(modernHairs);
  const hairColor = pickRandom(AVATAR_OPTIONS.hairColors.slice(0, 7));

  const hatStyle = Math.random() < 0.8 ? "none" : pickRandom(["headphones", "beanie", "cap"]);
  const hatColor = pickRandom(["#1c2226", "#2f3940", "#164236", "#d8e0dd"]);

  const eyeStyle = Math.random() < 0.72 ? "classic" : pickRandom(["glasses", "shades"]);
  const accessory = Math.random() < 0.72 ? "none" : pickRandom(["scarf", "backpack"]);
  const accessoryColor = pickRandom(["#1c2226", "#164236", "#475359", "#6b6054"]);

  const topStyle = pickRandom(["jacket", "suit", "hoodie", "tee", "tunic"]);
  const topColor = pickRandom(AVATAR_OPTIONS.topColors);
  const bottomStyle = pickRandom(["jeans", "cuffed", "cargo"]);

  let bottomColor = pickRandom(AVATAR_OPTIONS.bottomColors);
  if (bottomColor === topColor && topStyle !== "suit") {
    bottomColor = AVATAR_OPTIONS.bottomColors[0] === topColor
      ? AVATAR_OPTIONS.bottomColors[1]
      : AVATAR_OPTIONS.bottomColors[0];
  }
  const shoeColor = pickRandom(AVATAR_OPTIONS.shoeColors.slice(0, 4));

  return sanitizeAppearance({
    name: keepName ? sanitizeName(currentName) : "",
    skin,
    hairStyle,
    hairColor,
    hatStyle,
    hatColor,
    eyeStyle,
    accessory,
    accessoryColor,
    topStyle,
    topColor,
    bottomStyle,
    bottomColor,
    shoeColor,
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

  // 4. Crisp, High-Contrast Facial Features (ALWAYS sculpted last so nothing can overwrite eyes or mouth!)
  const darkEye = "#12141c";
  const whiteEye = "#ffffff";
  const mouthCol = skinLum < 0.34 ? "#100a0e" : "#26141a";
  const tongueCol = "#e25d5d";
  const browBase = a.hairStyle === "none" ? shadeHex(skin, 0.52) : shadeHex(hair, 0.76);
  const [br, bg, bb] = hexToRgb(browBase);
  const browLum = (0.2126 * br + 0.7152 * bg + 0.0722 * bb) / 255;
  const browCol =
    Math.abs(browLum - skinLum) < 0.14
      ? skinLum < 0.35
        ? "#14161e"
        : shadeHex(browBase, 0.62)
      : browBase;

  // Outer rosy cheek warmth (leaves mid-face row y = 3 crisp between eyes and mouth)
  v.put(-4, 3, 3, skinWarm);
  v.put(3, 3, 3, skinWarm);

  if (a.eyeStyle === "classic") {
    // Expressive eyebrows (y = 6)
    v.box(-3, 6, 3, -1, 7, 4, browCol);
    v.box(1, 6, 3, 3, 7, 4, browCol);
    // Bold 2x2 eyes with crisp white sclera + deep pupil (x[-3..-1] and x[1..3], y[4..6])
    v.box(-3, 4, 3, -2, 6, 4, whiteEye);
    v.box(-2, 4, 3, -1, 6, 4, darkEye);
    v.box(1, 4, 3, 2, 6, 4, darkEye);
    v.box(2, 4, 3, 3, 6, 4, whiteEye);
    // Clean, friendly curved smile with soft upturned dimple corners (y = 1..3)
    const cornerCol = skinLum < 0.34 ? "#181015" : mixHex(skin, mouthCol, 0.72);
    v.box(-2, 1, 3, 2, 2, 4, mouthCol);
    v.put(-3, 2, 3, cornerCol);
    v.put(2, 2, 3, cornerCol);
    if (skinLum < 0.34) {
      v.box(-1, 1, 3, 1, 2, 4, tongueCol);
    }
  } else if (a.eyeStyle === "happy") {
    // Symmetric joyful ^ ^ arches (clear on both fair and deep espresso skin tones)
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
    // Big cheerful open toothy grin (y = 1..3)
    v.box(-2, 2, 3, 2, 3, 4, whiteEye);
    v.box(-2, 1, 3, 2, 2, 4, mouthCol);
    v.box(-1, 1, 3, 1, 2, 4, tongueCol);
  } else if (a.eyeStyle === "wink") {
    // Winking left eye (-X) + raised brow, open 2x2 right eye (+X)
    v.box(-3, 6, 3, -1, 7, 4, browCol);
    v.box(-3, 4, 3, -1, 5, 4, darkEye);
    v.put(-3, 5, 3, darkEye);
    v.box(1, 6, 3, 3, 7, 4, browCol);
    v.box(1, 4, 3, 2, 6, 4, darkEye);
    v.box(2, 4, 3, 3, 6, 4, whiteEye);
    // Cheeky asymmetric smirk with tooth gleam
    v.box(-2, 1, 3, 2, 2, 4, mouthCol);
    v.put(1, 2, 3, whiteEye);
    v.put(2, 2, 3, mouthCol);
  } else if (a.eyeStyle === "shades") {
    // Cool 3D wrap-around sunglasses (y = 4..6, z = 4..5)
    v.box(-4, 5, 4, 4, 6, 5, "#15171d");
    v.box(-4, 4, 4, -1, 6, 5, "#232730");
    v.box(1, 4, 4, 4, 6, 5, "#232730");
    v.put(-3, 5, 4, "#6fb7f0");
    v.put(2, 5, 4, "#6fb7f0");
    v.box(-5, 5, 0, -4, 6, 5, "#15171d");
    v.box(4, 5, 0, 5, 6, 5, "#15171d");
    // Confident cool smirk with tooth glint
    v.box(-2, 1, 3, 2, 2, 4, mouthCol);
    v.put(1, 2, 3, whiteEye);
    v.put(2, 2, 3, mouthCol);
  } else if (a.eyeStyle === "glasses") {
    // Unobstructed 2x2 eyes on face + sleek 3D glasses frames around them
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
    // Warm friendly smile
    const cornerCol = skinLum < 0.34 ? "#181015" : mixHex(skin, mouthCol, 0.72);
    v.box(-2, 1, 3, 2, 2, 4, mouthCol);
    v.put(-3, 2, 3, cornerCol);
    v.put(2, 2, 3, cornerCol);
    if (skinLum < 0.34) {
      v.box(-1, 1, 3, 1, 2, 4, tongueCol);
    }
  } else if (a.eyeStyle === "visor") {
    // Glowing cyber visor (y = 4..6, z = 4..5)
    v.box(-5, 4, 2, 5, 6, 5, "#232730");
    v.box(-4, 4, 4, 4, 6, 5, "#5ce6db", 1.15);
    v.box(-3, 5, 4, 2, 6, 5, "#ffffff", 1.25);
    // Crisp cyber grin
    v.box(-2, 1, 3, 2, 2, 4, mouthCol);
    v.box(-1, 2, 3, 1, 3, 4, whiteEye);
    v.put(-2, 2, 3, mouthCol);
    v.put(1, 2, 3, mouthCol);
  } else if (a.eyeStyle === "starry") {
    // Big sparkly anime-voxel eyes + brows + excited smile
    v.box(-3, 6, 3, -1, 7, 4, browCol);
    v.box(1, 6, 3, 3, 7, 4, browCol);
    v.box(-3, 4, 3, -1, 6, 4, "#1b1f33");
    v.box(1, 4, 3, 3, 6, 4, "#1b1f33");
    v.put(-2, 5, 3, "#f6d55c", 0.9);
    v.put(-3, 4, 3, whiteEye, 0.85);
    v.put(1, 5, 3, "#f6d55c", 0.9);
    v.put(2, 4, 3, whiteEye, 0.85);
    v.box(-2, 2, 3, 2, 3, 4, whiteEye);
    v.box(-2, 1, 3, 2, 2, 4, mouthCol);
    v.box(-1, 1, 3, 1, 2, 4, tongueCol);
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

// ---------------- Articulated Modern Architectural-Figurine 3D Avatar Rig ----------------

function disposeObjectGeometries(group) {
  group.traverse((obj) => {
    if (obj.isMesh) {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material && obj.material !== SHARED_OUTLINE_MAT && !obj.userData?.sharedMat) {
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    }
  });
  while (group.children.length > 0) {
    group.remove(group.children[0]);
  }
}

const SHARED_OUTLINE_MAT = new THREE.MeshBasicMaterial({
  color: 0x34d399,
  side: THREE.BackSide,
  transparent: true,
  opacity: 0.85,
  depthWrite: false,
});

let cachedAuraGlowTex = null;
function getAuraGlowTexture() {
  if (cachedAuraGlowTex || typeof document === "undefined") return cachedAuraGlowTex;
  const size = 128;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d");
  if (!ctx) return null;
  const g = ctx.createRadialGradient(size * 0.5, size * 0.5, size * 0.14, size * 0.5, size * 0.5, size * 0.5);
  g.addColorStop(0, "rgba(255,255,255,0.42)");
  g.addColorStop(0.62, "rgba(255,255,255,0.14)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  cachedAuraGlowTex = new THREE.CanvasTexture(c);
  cachedAuraGlowTex.colorSpace = THREE.SRGBColorSpace;
  return cachedAuraGlowTex;
}

function makeMatteMat(hex, roughness = 0.68, metalness = 0.06) {
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color(hex),
    roughness,
    metalness,
  });
}

function shadeHexColor(hex, factor = 0.82) {
  const col = new THREE.Color(hex);
  col.multiplyScalar(factor);
  return col;
}

function buildModernTorsoGroup(app, s, castShadow) {
  const g = new THREE.Group();
  const outerMat = makeMatteMat(app.topColor, 0.72, 0.05);
  const innerTone = new THREE.Color(app.topColor).getHSL({ h: 0, s: 0, l: 0 }).l < 0.35 ? "#e5ebe8" : "#181d20";
  const innerMat = makeMatteMat(innerTone, 0.65, 0.04);
  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: shadeHexColor(app.topColor, 0.68),
    roughness: 0.76,
    metalness: 0.06,
  });
  const accMat = makeMatteMat(app.accessoryColor, 0.6, 0.12);
  const pantsMat = makeMatteMat(app.bottomColor, 0.75, 0.04);

  const isCoatOrJacket = app.topStyle === "jacket" || app.topStyle === "suit" || app.topStyle === "tunic";
  const isHoodie = app.topStyle === "hoodie";

  // Smooth sculpted inner torso core (crewneck/shirt visible at chest for jackets/coats)
  const chest = new THREE.Mesh(new THREE.CylinderGeometry(1.62 * s, 1.42 * s, 4.7 * s, 16), isCoatOrJacket ? innerMat : outerMat);
  chest.scale.set(1.06, 1, 0.72);
  chest.position.set(0, 2.45 * s, 0);
  chest.castShadow = castShadow;
  chest.receiveShadow = true;
  g.add(chest);

  // Rounded shoulders cap
  const shoulders = new THREE.Mesh(new THREE.SphereGeometry(1.72 * s, 16, 12), outerMat);
  shoulders.scale.set(1.14, 0.56, 0.74);
  shoulders.position.set(0, 4.45 * s, 0);
  shoulders.castShadow = castShadow;
  g.add(shoulders);

  // Pelvis / belt transition
  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(1.44 * s, 1.38 * s, 1.15 * s, 14), pantsMat);
  pelvis.scale.set(1.04, 1, 0.72);
  pelvis.position.set(0, 0.28 * s, 0);
  pelvis.castShadow = castShadow;
  g.add(pelvis);

  if (isCoatOrJacket) {
    // Architectural tailored urban coat / blazer side panels + open front + lapel collar
    const coatH = app.topStyle === "tunic" || app.topStyle === "suit" ? 5.65 * s : 4.85 * s;
    const coatY = app.topStyle === "tunic" || app.topStyle === "suit" ? 1.85 * s : 2.35 * s;

    // Back coat shell
    const backShell = new THREE.Mesh(new THREE.CylinderGeometry(1.76 * s, 1.68 * s, coatH, 16, 1, false, Math.PI * 0.32, Math.PI * 1.36), outerMat);
    backShell.scale.set(1.08, 1, 0.78);
    backShell.position.set(0, coatY, -0.04 * s);
    backShell.castShadow = castShadow;
    g.add(backShell);

    // Left & right tailored front coat flaps
    for (const side of [-1, 1]) {
      const flap = new THREE.Mesh(new THREE.BoxGeometry(0.95 * s, coatH * 0.96, 0.42 * s), outerMat);
      flap.position.set(side * 1.12 * s, coatY, 0.92 * s);
      flap.rotation.y = -side * 0.14;
      flap.castShadow = castShadow;
      g.add(flap);

      // Lapel fold
      const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.46 * s, 1.75 * s, 0.24 * s), darkTrimMat);
      lapel.position.set(side * 0.74 * s, 3.85 * s, 1.08 * s);
      lapel.rotation.z = side * 0.18;
      g.add(lapel);
    }

    // Tailored collar stand
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.96 * s, 0.22 * s, 8, 18, Math.PI * 1.25), darkTrimMat);
    collar.rotation.x = Math.PI * 0.5;
    collar.rotation.z = Math.PI * 0.88;
    collar.position.set(0, 4.78 * s, -0.08 * s);
    g.add(collar);
  } else if (isHoodie) {
    // Relaxed architectural hoodie collar drape + minimal front pocket
    const hood = new THREE.Mesh(new THREE.TorusGeometry(1.05 * s, 0.34 * s, 10, 18), darkTrimMat);
    hood.rotation.x = Math.PI * 0.46;
    hood.position.set(0, 4.72 * s, -0.22 * s);
    g.add(hood);

    const pocket = new THREE.Mesh(new THREE.BoxGeometry(1.9 * s, 1.05 * s, 0.24 * s), darkTrimMat);
    pocket.position.set(0, 1.28 * s, 1.04 * s);
    g.add(pocket);
  } else if (app.topStyle === "striped") {
    const stripe = new THREE.Mesh(new THREE.CylinderGeometry(1.66 * s, 1.56 * s, 0.65 * s, 16), innerMat);
    stripe.scale.set(1.06, 1, 0.74);
    stripe.position.set(0, 2.95 * s, 0);
    g.add(stripe);
  }

  // Subtle modern accessories
  if (app.accessory === "backpack" || app.accessory === "jetpack") {
    const pack = new THREE.Mesh(new THREE.BoxGeometry(2.1 * s, 2.9 * s, 1.05 * s), accMat);
    pack.position.set(0, 2.75 * s, -1.48 * s);
    pack.castShadow = castShadow;
    g.add(pack);
    const packTop = new THREE.Mesh(new THREE.CylinderGeometry(1.02 * s, 1.02 * s, 2.08 * s, 10), accMat);
    packTop.rotation.z = Math.PI * 0.5;
    packTop.scale.set(0.55, 1, 0.52);
    packTop.position.set(0, 4.15 * s, -1.48 * s);
    g.add(packTop);
  } else if (app.accessory === "scarf") {
    const scarfRing = new THREE.Mesh(new THREE.TorusGeometry(1.02 * s, 0.3 * s, 10, 18), accMat);
    scarfRing.rotation.x = Math.PI * 0.5;
    scarfRing.position.set(0, 4.82 * s, 0);
    g.add(scarfRing);
    const scarfTail = new THREE.Mesh(new THREE.BoxGeometry(0.64 * s, 2.15 * s, 0.22 * s), accMat);
    scarfTail.position.set(0.56 * s, 3.62 * s, 1.18 * s);
    g.add(scarfTail);
  } else if (app.accessory === "cape") {
    const cape = new THREE.Mesh(new THREE.BoxGeometry(2.85 * s, 4.9 * s, 0.16 * s), accMat);
    cape.position.set(0, 2.15 * s, -1.32 * s);
    cape.rotation.x = 0.08;
    cape.castShadow = castShadow;
    g.add(cape);
  } else if (app.accessory === "bowtie") {
    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.95 * s, 0.42 * s, 0.22 * s), accMat);
    tie.position.set(0, 4.46 * s, 1.18 * s);
    g.add(tie);
  }

  return g;
}

function buildModernHeadGroup(app, s, castShadow) {
  const g = new THREE.Group();
  const skinMat = makeMatteMat(app.skin, 0.64, 0.03);
  const hairMat = makeMatteMat(app.hairColor, 0.72, 0.06);
  const darkMat = makeMatteMat("#13171a", 0.38, 0.18);
  const hatMat = makeMatteMat(app.hatColor, 0.66, 0.08);
  const glassFrameMat = makeMatteMat("#1b2125", 0.28, 0.68);

  // Tapered natural neck
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.56 * s, 0.66 * s, 1.05 * s, 12), skinMat);
  neck.position.set(0, 0.25 * s, 0);
  g.add(neck);

  // Smooth sculpted architectural figurine head
  const head = new THREE.Mesh(new THREE.SphereGeometry(1.52 * s, 20, 16), skinMat);
  head.scale.set(0.94, 1.08, 0.96);
  head.position.set(0, 2.02 * s, 0.04 * s);
  head.castShadow = castShadow;
  head.receiveShadow = true;
  g.add(head);

  // Subtle ears
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.3 * s, 10, 8), skinMat);
    ear.scale.set(0.52, 1.15, 0.8);
    ear.position.set(side * 1.42 * s, 1.96 * s, 0);
    g.add(ear);
  }

  // Minimalist refined eyes (clean figurine dots — zero blocky pixel eyes)
  const eyeGeo = new THREE.SphereGeometry(0.14 * s, 10, 8);
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(eyeGeo, darkMat);
    eye.position.set(side * 0.48 * s, 2.05 * s, 1.38 * s);
    eye.scale.set(0.85, app.eyeStyle === "wink" && side === 1 ? 0.35 : 1.05, 0.5);
    g.add(eye);
  }

  // Optional sleek architectural glasses / shades / visor
  if (app.eyeStyle === "glasses" || app.eyeStyle === "shades") {
    const lensMat =
      app.eyeStyle === "shades"
        ? makeMatteMat("#0d1215", 0.14, 0.45)
        : new THREE.MeshPhysicalMaterial({
            color: 0xbefae0,
            transparent: true,
            opacity: 0.28,
            roughness: 0.1,
            metalness: 0.2,
          });
    for (const side of [-1, 1]) {
      const frame = new THREE.Mesh(new THREE.TorusGeometry(0.42 * s, 0.06 * s, 8, 16), glassFrameMat);
      frame.position.set(side * 0.54 * s, 2.08 * s, 1.46 * s);
      g.add(frame);
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.38 * s, 16), lensMat);
      lens.position.set(side * 0.54 * s, 2.08 * s, 1.47 * s);
      g.add(lens);
    }
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.32 * s, 0.07 * s, 0.07 * s), glassFrameMat);
    bridge.position.set(0, 2.12 * s, 1.47 * s);
    g.add(bridge);
  } else if (app.eyeStyle === "visor") {
    const visorMat = new THREE.MeshStandardMaterial({
      color: 0x34d399,
      emissive: 0x10b981,
      emissiveIntensity: 1.1,
      roughness: 0.15,
      metalness: 0.3,
    });
    const visor = new THREE.Mesh(new THREE.CylinderGeometry(1.54 * s, 1.54 * s, 0.48 * s, 18, 1, true, -0.78, 1.56), visorMat);
    visor.position.set(0, 2.1 * s, 0.04 * s);
    g.add(visor);
  }

  // Sculpted modern stylized hair
  if (app.hairStyle !== "none") {
    const crown = new THREE.Mesh(new THREE.SphereGeometry(1.62 * s, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat);
    crown.scale.set(0.96, 1.06, 0.99);
    crown.position.set(0, 2.14 * s, -0.04 * s);
    crown.castShadow = castShadow;
    g.add(crown);

    // Back hair volume
    const backHair = new THREE.Mesh(new THREE.SphereGeometry(1.48 * s, 16, 12), hairMat);
    backHair.scale.set(0.92, 0.96, 0.65);
    backHair.position.set(0, 2.0 * s, -0.68 * s);
    g.add(backHair);

    if (app.hairStyle === "parted" || app.hairStyle === "short" || app.hairStyle === "spiky") {
      const sweep = new THREE.Mesh(new THREE.CapsuleGeometry(0.46 * s, 1.25 * s, 8, 12), hairMat);
      sweep.rotation.z = app.hairStyle === "parted" ? 1.22 : 1.48;
      sweep.rotation.y = 0.18;
      sweep.position.set(0.18 * s, 3.24 * s, 0.72 * s);
      g.add(sweep);
    } else if (app.hairStyle === "long" || app.hairStyle === "bob") {
      const dropH = app.hairStyle === "long" ? 3.2 * s : 1.7 * s;
      const dropY = app.hairStyle === "long" ? 0.55 * s : 1.25 * s;
      const drapeBack = new THREE.Mesh(new THREE.CylinderGeometry(1.42 * s, 1.56 * s, dropH, 16, 1, false, Math.PI * 0.42, Math.PI * 1.16), hairMat);
      drapeBack.position.set(0, dropY, -0.15 * s);
      drapeBack.castShadow = castShadow;
      g.add(drapeBack);
    } else if (app.hairStyle === "ponytail") {
      const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.42 * s, 1.9 * s, 8, 12), hairMat);
      tail.position.set(0, 1.5 * s, -1.65 * s);
      tail.rotation.x = 0.25;
      tail.castShadow = castShadow;
      g.add(tail);
    } else if (app.hairStyle === "buns") {
      for (const side of [-1, 1]) {
        const bun = new THREE.Mesh(new THREE.SphereGeometry(0.58 * s, 12, 10), hairMat);
        bun.position.set(side * 1.15 * s, 3.35 * s, -0.35 * s);
        g.add(bun);
      }
    } else if (app.hairStyle === "curly") {
      for (let i = 0; i < 7; i++) {
        const ang = (i / 7) * Math.PI * 2;
        const puff = new THREE.Mesh(new THREE.SphereGeometry(0.68 * s, 10, 8), hairMat);
        puff.position.set(Math.cos(ang) * 0.95 * s, 3.15 * s + (i % 2) * 0.22 * s, Math.sin(ang) * 0.85 * s - 0.1 * s);
        g.add(puff);
      }
    } else if (app.hairStyle === "mohawk") {
      const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.55 * s, 1.1 * s, 2.2 * s), hairMat);
      ridge.position.set(0, 3.55 * s, 0.05 * s);
      g.add(ridge);
    }
  }

  // Refined optional headwear (headphones, minimalist cap, beanie)
  if (app.hatStyle === "headphones") {
    const band = new THREE.Mesh(new THREE.TorusGeometry(1.66 * s, 0.14 * s, 8, 22, Math.PI), hatMat);
    band.position.set(0, 2.15 * s, 0);
    g.add(band);
    for (const side of [-1, 1]) {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.54 * s, 0.54 * s, 0.36 * s, 14), hatMat);
      cup.rotation.z = Math.PI * 0.5;
      cup.position.set(side * 1.62 * s, 2.02 * s, 0);
      g.add(cup);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.46 * s, 0.05 * s, 6, 16), makeMatteMat("#34d399", 0.3, 0.2));
      ring.rotation.y = Math.PI * 0.5;
      ring.position.set(side * 1.8 * s, 2.02 * s, 0);
      g.add(ring);
    }
  } else if (app.hatStyle === "cap" || app.hatStyle === "beanie" || app.hatStyle === "beret") {
    const capDome = new THREE.Mesh(new THREE.SphereGeometry(1.66 * s, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.54), hatMat);
    capDome.scale.set(0.98, 1.0, 1.02);
    capDome.position.set(0, 2.32 * s, -0.02 * s);
    capDome.castShadow = castShadow;
    g.add(capDome);
    if (app.hatStyle === "cap") {
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(1.52 * s, 1.56 * s, 0.12 * s, 16, 1, false, -0.68, 1.36), hatMat);
      brim.position.set(0, 2.52 * s, 0.55 * s);
      g.add(brim);
    }
  }

  return g;
}

function buildModernArmGroup(app, s, castShadow) {
  const g = new THREE.Group();
  const isShortSleeve = app.topStyle === "tee";
  const sleeveMat = makeMatteMat(app.topColor, 0.72, 0.05);
  const skinMat = makeMatteMat(app.skin, 0.64, 0.03);

  // Upper arm / shoulder sleeve
  const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.48 * s, 1.75 * s, 8, 12), sleeveMat);
  upper.position.set(0, -1.15 * s, 0);
  upper.castShadow = castShadow;
  g.add(upper);

  // Forearm (sleeve or bare skin for tee)
  const lower = new THREE.Mesh(new THREE.CapsuleGeometry(0.41 * s, 1.75 * s, 8, 12), isShortSleeve ? skinMat : sleeveMat);
  lower.position.set(0, -3.1 * s, 0.05 * s);
  lower.castShadow = castShadow;
  g.add(lower);

  // Clean sculpted hand
  const hand = new THREE.Mesh(new THREE.SphereGeometry(0.44 * s, 12, 10), skinMat);
  hand.scale.set(0.86, 1.12, 0.78);
  hand.position.set(0, -4.45 * s, 0.08 * s);
  g.add(hand);

  return g;
}

function buildModernLegGroup(app, s, castShadow) {
  const g = new THREE.Group();
  const pantsMat = makeMatteMat(app.bottomColor, 0.76, 0.04);
  const skinMat = makeMatteMat(app.skin, 0.64, 0.03);
  const shoeMat = makeMatteMat(app.shoeColor, 0.56, 0.06);
  const soleMat = makeMatteMat("#f4f7f6", 0.45, 0.04);

  const isShort = app.bottomStyle === "shorts";

  // Smooth tapered trousers
  const upperLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.64 * s, 0.56 * s, 2.0 * s, 14), pantsMat);
  upperLeg.position.set(0, -1.0 * s, 0);
  upperLeg.castShadow = castShadow;
  g.add(upperLeg);

  const lowerLeg = new THREE.Mesh(
    new THREE.CylinderGeometry(0.54 * s, 0.44 * s, 1.75 * s, 14),
    isShort ? skinMat : pantsMat,
  );
  lowerLeg.position.set(0, -2.75 * s, 0);
  lowerLeg.castShadow = castShadow;
  g.add(lowerLeg);

  // Modern urban architectural sneaker with crisp white sole (matches image.png!)
  const sneakerUpper = new THREE.Mesh(new THREE.BoxGeometry(0.96 * s, 0.54 * s, 1.56 * s), shoeMat);
  sneakerUpper.position.set(0, -3.62 * s, 0.24 * s);
  sneakerUpper.castShadow = castShadow;
  g.add(sneakerUpper);

  const toeCap = new THREE.Mesh(new THREE.SphereGeometry(0.48 * s, 12, 8), shoeMat);
  toeCap.scale.set(0.98, 0.55, 1.1);
  toeCap.position.set(0, -3.68 * s, 0.92 * s);
  g.add(toeCap);

  const sneakerSole = new THREE.Mesh(new THREE.BoxGeometry(1.04 * s, 0.24 * s, 1.88 * s), soleMat);
  sneakerSole.position.set(0, -3.98 * s, 0.32 * s);
  g.add(sneakerSole);

  return g;
}

export function buildCharacterAvatarRig(appearance, options = {}) {
  const {
    isLocalPlayer = false,
    scale = 0.145,
    castShadow = true,
    enableOutline = !isLocalPlayer,
    showBaseAura = true,
  } = options;

  const s = scale;

  const root = new THREE.Group();
  root.name = isLocalPlayer ? "local-avatar-rig" : "remote-avatar-rig";

  const bodyPivot = new THREE.Group();
  bodyPivot.name = "bodyPivot";
  root.add(bodyPivot);

  const torsoPivot = new THREE.Group();
  torsoPivot.name = "torsoPivot";
  torsoPivot.position.set(0, 4.15 * s, 0);
  bodyPivot.add(torsoPivot);

  const headPivot = new THREE.Group();
  headPivot.name = "headPivot";
  headPivot.position.set(0, 9.15 * s, 0);
  bodyPivot.add(headPivot);

  const leftArm = new THREE.Group();
  leftArm.name = "leftArm";
  leftArm.position.set(2.12 * s, 8.65 * s, 0);
  bodyPivot.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.name = "rightArm";
  rightArm.position.set(-2.12 * s, 8.65 * s, 0);
  bodyPivot.add(rightArm);

  const leftLeg = new THREE.Group();
  leftLeg.name = "leftLeg";
  leftLeg.position.set(0.84 * s, 4.1 * s, 0);
  bodyPivot.add(leftLeg);

  const rightLeg = new THREE.Group();
  rightLeg.name = "rightLeg";
  rightLeg.position.set(-0.84 * s, 4.1 * s, 0);
  bodyPivot.add(rightLeg);

  // Subtle architectural base pedestal / luminous aura ring (emerald or crisp white, matching image.png!)
  let baseAuraGroup = null;
  let auraRingMat = null;
  let auraDiscMat = null;
  let auraMode = isLocalPlayer ? "emerald" : "white";
  let auraPulsePhase = Math.random() * Math.PI * 2;

  if (showBaseAura) {
    baseAuraGroup = new THREE.Group();
    baseAuraGroup.name = "avatar-base-aura";
    baseAuraGroup.position.y = 0.025;

    const scaleRatio = s / 0.145;
    const basePlinth = new THREE.Mesh(
      new THREE.CylinderGeometry(0.56 * scaleRatio, 0.62 * scaleRatio, 0.04, 32),
      new THREE.MeshStandardMaterial({
        color: 0x0d1215,
        roughness: 0.45,
        metalness: 0.6,
      }),
    );
    basePlinth.receiveShadow = true;
    basePlinth.raycast = () => {};
    baseAuraGroup.add(basePlinth);

    const ringGeo = new THREE.RingGeometry(0.54 * scaleRatio, 0.64 * scaleRatio, 40);
    ringGeo.rotateX(-Math.PI * 0.5);
    auraRingMat = new THREE.MeshBasicMaterial({
      color: auraMode === "emerald" ? 0x34d399 : 0xeef4f2,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ringMesh = new THREE.Mesh(ringGeo, auraRingMat);
    ringMesh.position.y = 0.03;
    ringMesh.raycast = () => {};
    baseAuraGroup.add(ringMesh);

    const glowTex = getAuraGlowTexture();
    const discGeo = new THREE.CircleGeometry(0.95 * scaleRatio, 32);
    discGeo.rotateX(-Math.PI * 0.5);
    auraDiscMat = new THREE.MeshBasicMaterial({
      color: auraMode === "emerald" ? 0x34d399 : 0xdbe6e3,
      map: glowTex || null,
      transparent: true,
      opacity: auraMode === "emerald" ? 0.55 : 0.34,
      depthWrite: false,
    });
    const discMesh = new THREE.Mesh(discGeo, auraDiscMat);
    discMesh.position.y = 0.015;
    discMesh.raycast = () => {};
    baseAuraGroup.add(discMesh);

    root.add(baseAuraGroup);
  }

  let currentAppearance = sanitizeAppearance(appearance);
  let currentSig = "";
  let fpMode = false;
  let highlighted = false;
  let inCallActive = false;
  let remotePeerIdTag = "";
  const outlineMeshes = [];
  let gaitPhase = 0;
  let smoothBodyLift = 0;
  let smoothTorsoRx = 0;
  let smoothLeftLegRx = 0;
  let smoothRightLegRx = 0;
  let smoothLeftArmRx = 0;
  let smoothLeftArmRz = 0;
  let smoothRightArmRx = 0;
  let smoothRightArmRy = 0;
  let smoothRightArmRz = 0;

  function syncAuraColor() {
    if (!auraRingMat || !auraDiscMat) return;
    const useEmerald = auraMode === "emerald" || inCallActive || highlighted;
    auraRingMat.color.setHex(useEmerald ? 0x34d399 : 0xeef4f2);
    auraRingMat.opacity = highlighted ? 1.0 : useEmerald ? 0.94 : 0.84;
    auraDiscMat.color.setHex(useEmerald ? 0x34d399 : 0xdbe6e3);
    auraDiscMat.opacity = highlighted ? 0.72 : useEmerald ? 0.52 : 0.3;
  }

  function setAuraMode(nextMode = "emerald") {
    auraMode = nextMode === "white" ? "white" : "emerald";
    syncAuraColor();
  }

  function setInCallState(active) {
    inCallActive = Boolean(active);
    syncAuraColor();
  }

  function tagAndAttachPart(pivot, subGroup) {
    if (remotePeerIdTag) {
      subGroup.traverse((obj) => {
        if (obj.isMesh) obj.userData.remotePeerId = remotePeerIdTag;
      });
    }
    pivot.add(subGroup);
    if (enableOutline) {
      const meshes = [];
      subGroup.traverse((obj) => {
        if (obj.isMesh) meshes.push(obj);
      });
      for (const m of meshes) {
        const outline = new THREE.Mesh(m.geometry, SHARED_OUTLINE_MAT);
        outline.position.copy(m.position);
        outline.rotation.copy(m.rotation);
        outline.scale.copy(m.scale).multiplyScalar(1.08);
        outline.visible = highlighted;
        outline.raycast = () => {};
        m.parent.add(outline);
        outlineMeshes.push(outline);
      }
    }
  }

  function rebuildParts(cleanApp) {
    outlineMeshes.length = 0;
    disposeObjectGeometries(torsoPivot);
    disposeObjectGeometries(headPivot);
    disposeObjectGeometries(leftArm);
    disposeObjectGeometries(rightArm);
    disposeObjectGeometries(leftLeg);
    disposeObjectGeometries(rightLeg);

    const limbCast = Boolean(castShadow && isLocalPlayer);
    tagAndAttachPart(torsoPivot, buildModernTorsoGroup(cleanApp, s, Boolean(castShadow)));
    tagAndAttachPart(headPivot, buildModernHeadGroup(cleanApp, s, Boolean(castShadow)));
    tagAndAttachPart(leftArm, buildModernArmGroup(cleanApp, s, limbCast));
    tagAndAttachPart(rightArm, buildModernArmGroup(cleanApp, s, limbCast));
    tagAndAttachPart(leftLeg, buildModernLegGroup(cleanApp, s, limbCast));
    tagAndAttachPart(rightLeg, buildModernLegGroup(cleanApp, s, limbCast));
  }

  function setHighlighted(active) {
    const next = Boolean(active);
    if (next === highlighted) return;
    highlighted = next;
    for (const m of outlineMeshes) {
      m.visible = next;
    }
    syncAuraColor();
  }

  function setRemotePeerId(id) {
    remotePeerIdTag = String(id || "");
    root.userData.remotePeerId = remotePeerIdTag;
    root.traverse((obj) => {
      if (obj.isMesh && !outlineMeshes.includes(obj) && (!baseAuraGroup || !baseAuraGroup.children.includes(obj))) {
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
    isFirstPerson,
  } = {}) {
    const safeDt = Math.max(0.0005, Math.min(0.1, Number(dt) || 0.016));
    if (typeof isFirstPerson === "boolean" && isFirstPerson !== fpMode) {
      setFirstPersonMode(isFirstPerson);
    }

    // Characters face local +Z; fpCamera looks along -Z, so add PI!
    root.rotation.y = (Number(yaw) || 0) + Math.PI;

    if (!fpMode) {
      headPivot.rotation.x = Math.max(-0.55, Math.min(0.55, -(Number(pitch) || 0) * 0.65));
    } else {
      headPivot.rotation.x = 0;
    }

    const isSeated = anim === "sit" || anim === "ride";
    const isCrouching = !isSeated && anim === "crouch";
    const isJumping = !isSeated && (anim === "jump" || jumpY > 0.03);
    const isWaving = waveTimer > 0 || anim === "wave";
    const effSpeed = isSeated
      ? 0
      : Math.max(
          0,
          Number(speed) || (anim === "run" ? 8.6 : anim === "crouch" ? 3.2 : anim === "walk" ? 5.6 : 0),
        );
    const moveFactor = Math.min(1.45, effSpeed / 5.4);
    const isSprinting = !isSeated && !isCrouching && (anim === "run" || effSpeed > 6.8);

    if (moveFactor > 0.04 && !isJumping) {
      gaitPhase += safeDt * (6.8 + effSpeed * 0.85);
    }

    let goalBodyLift = 0;
    let goalTorsoRx = 0;
    let goalLLegRx = 0;
    let goalRLegRx = 0;
    let goalLArmRx = 0;
    let goalLArmRz = 0.04;
    let goalRArmRx = 0;
    let goalRArmRy = 0;
    let goalRArmRz = -0.04;

    if (isSeated) {
      goalBodyLift = -1.15 * s;
      goalLLegRx = -1.35;
      goalRLegRx = -1.35;
      goalLArmRx = -0.42;
      goalRArmRx = -0.42;
      goalLArmRz = 0.06;
      goalRArmRz = -0.06;
    } else if (isJumping) {
      goalBodyLift = 0.02;
      goalTorsoRx = 0.06;
      goalLLegRx = -0.58;
      goalRLegRx = 0.34;
      goalLArmRx = -0.95;
      goalRArmRx = -0.95;
      goalLArmRz = 0.22;
      goalRArmRz = -0.22;
    } else if (isCrouching) {
      const sWave = moveFactor > 0.04 ? Math.sin(gaitPhase * 0.9) * 0.36 * Math.min(1, moveFactor) : 0;
      goalBodyLift = fpMode ? -0.18 : -2.25 * s;
      goalTorsoRx = 0.32;
      goalLLegRx = -0.52 + sWave;
      goalRLegRx = -0.52 - sWave;
      goalLArmRx = -0.24 - sWave * 0.65;
      goalRArmRx = -0.24 + sWave * 0.65;
      goalLArmRz = 0.1;
      goalRArmRz = -0.1;
    } else if (moveFactor > 0.04) {
      const strideAmp = (isSprinting ? 0.86 : 0.64) * Math.min(1.15, moveFactor);
      const sWave = Math.sin(gaitPhase);
      goalLLegRx = sWave * strideAmp;
      goalRLegRx = -sWave * strideAmp;

      const armSwing = -sWave * strideAmp * (isSprinting ? 0.96 : 0.82);
      goalLArmRx = armSwing;
      goalRArmRx = -armSwing;
      goalLArmRz = 0.06;
      goalRArmRz = -0.06;
      goalTorsoRx = isSprinting ? 0.09 : 0.03 * moveFactor;
      goalBodyLift = fpMode ? 0 : Math.abs(Math.cos(gaitPhase)) * 0.055 * Math.min(1, moveFactor);
    } else {
      const breathe = Math.sin(t * 2.1);
      goalBodyLift = fpMode ? 0 : breathe * 0.008;
      goalLArmRz = 0.05 + breathe * 0.02;
      goalRArmRz = -0.05 - breathe * 0.02;
      goalLArmRx = Math.sin(t * 1.4) * 0.025;
      goalRArmRx = -Math.sin(t * 1.4) * 0.025;
    }

    if (isWaving) {
      const waveOsc = Math.sin(t * 11.5);
      goalRArmRx = -2.55;
      goalRArmRz = -0.3 + waveOsc * 0.32;
    }

    const blend = 1 - Math.exp(-safeDt * 17);
    smoothBodyLift += (goalBodyLift - smoothBodyLift) * blend;
    smoothTorsoRx += (goalTorsoRx - smoothTorsoRx) * blend;
    smoothLeftLegRx += (goalLLegRx - smoothLeftLegRx) * blend;
    smoothRightLegRx += (goalRLegRx - smoothRightLegRx) * blend;
    smoothLeftArmRx += (goalLArmRx - smoothLeftArmRx) * blend;
    smoothLeftArmRz += (goalLArmRz - smoothLeftArmRz) * blend;
    smoothRightArmRx += (goalRArmRx - smoothRightArmRx) * blend;
    smoothRightArmRy += (goalRArmRy - smoothRightArmRy) * blend;
    smoothRightArmRz += (goalRArmRz - smoothRightArmRz) * blend;

    torsoPivot.rotation.x = smoothTorsoRx;
    leftLeg.rotation.x = smoothLeftLegRx;
    rightLeg.rotation.x = smoothRightLegRx;
    leftArm.rotation.set(smoothLeftArmRx, 0, smoothLeftArmRz);
    rightArm.rotation.set(smoothRightArmRx, smoothRightArmRy, smoothRightArmRz);

    const legZ = fpMode ? 0.05 * (s / 0.145) : 0;
    leftLeg.position.z = legZ;
    rightLeg.position.z = legZ;
    if (fpMode) {
      bodyPivot.position.set(0, -0.05 + smoothBodyLift, -0.22);
    } else {
      bodyPivot.position.set(0, smoothBodyLift, 0);
    }

    if (baseAuraGroup) {
      baseAuraGroup.visible = !fpMode && !isSeated;
      if (baseAuraGroup.visible && auraDiscMat) {
        const pulse = 1 + Math.sin(t * 2.6 + auraPulsePhase) * 0.04;
        baseAuraGroup.scale.set(pulse, 1, pulse);
      }
    }
  }

  let localNameplate = null;
  function setNameplate(name, role = "") {
    if (!localNameplate) {
      localNameplate = createNameplateSprite(name, role);
      if (localNameplate) {
        localNameplate.position.set(0, computeNameplateHeight(currentAppearance, s), 0);
        root.add(localNameplate);
      }
    } else {
      localNameplate.userData?.setLabel?.(name, role);
      localNameplate.position.set(0, computeNameplateHeight(currentAppearance, s), 0);
    }
  }

  function setNameplateVisible(visible) {
    if (localNameplate) localNameplate.visible = Boolean(visible);
  }

  let speechBubble = null;
  function showSpeechBubble(text) {
    if (!speechBubble) {
      speechBubble = createSpeechBubbleSprite();
      if (speechBubble) {
        speechBubble.position.set(0, computeNameplateHeight(currentAppearance, s) + 0.34, 0);
        root.add(speechBubble);
      }
    }
    if (speechBubble) {
      speechBubble.position.set(0, computeNameplateHeight(currentAppearance, s) + 0.34, 0);
      speechBubble.userData.showText(text);
    }
  }

  function stepSpeechBubble(dt = 0.016) {
    speechBubble?.userData?.step?.(dt);
  }

  function dispose() {
    outlineMeshes.length = 0;
    if (baseAuraGroup) {
      disposeObjectGeometries(baseAuraGroup);
      root.remove(baseAuraGroup);
      baseAuraGroup = null;
    }
    if (localNameplate) {
      root.remove(localNameplate);
      localNameplate.userData?.dispose?.();
      localNameplate = null;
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
    setAppearance,
    setFirstPersonMode,
    setHighlighted,
    setAuraMode,
    setInCallState,
    setNameplate,
    setNameplateVisible,
    setRemotePeerId,
    showSpeechBubble,
    stepSpeechBubble,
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

function formatRoleTag(rawRole) {
  const clean = String(rawRole || "")
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .trim();
  if (!clean || clean.toLowerCase() === "explorer") return "HQ";
  return clean.slice(0, 14).toUpperCase();
}

function createNameplateSprite(rawName, rawRole = "") {
  if (typeof document === "undefined") {
    return null;
  }
  const canvas = document.createElement("canvas");
  canvas.width = 240;
  canvas.height = 56;
  const ctx = canvas.getContext("2d");
  const nameFont = "500 24px 'Inter', -apple-system, BlinkMacSystemFont, 'SF Pro Text', sans-serif";
  const roleFont = "600 21px 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace";

  let tex = null;
  const mat = new THREE.SpriteMaterial({
    transparent: true,
    depthTest: true,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.center.set(0.5, 0.0);
  sprite.raycast = () => {};

  let currentVoice = { speaking: false, muted: false };
  let currentRole = formatRoleTag(rawRole);

  function renderLabel(nameStr, roleStr = currentRole, voiceState = currentVoice) {
    const clean = sanitizeName(nameStr);
    const label = clean || "Miembro";
    const roleTag = formatRoleTag(roleStr);
    const isSpeaking = Boolean(voiceState?.speaking);
    const isMuted = Boolean(voiceState?.muted);

    ctx.font = nameFont;
    const nameW = Math.ceil(ctx.measureText(label).width);
    const sepText = " • ";
    const sepW = Math.ceil(ctx.measureText(sepText).width);
    ctx.font = roleFont;
    const roleW = Math.ceil(ctx.measureText(roleTag).width);

    const padX = 20;
    const voiceDotW = isSpeaking || isMuted ? 18 : 0;
    const pillW = Math.min(460, Math.max(120, padX * 2 + voiceDotW + nameW + sepW + roleW));
    const pillH = 48;
    const nextW = Math.ceil(pillW + 8);
    const nextH = pillH + 8;
    const dimsChanged = canvas.width !== nextW || canvas.height !== nextH || !tex;

    if (canvas.width !== nextW) canvas.width = nextW;
    if (canvas.height !== nextH) canvas.height = nextH;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const pillX = 4;
    const pillY = 4;

    drawRoundedPill(ctx, pillX, pillY, pillW, pillH, 12);
    ctx.fillStyle = isSpeaking ? "rgba(8, 22, 17, 0.94)" : "rgba(10, 14, 16, 0.88)";
    ctx.fill();
    ctx.lineWidth = isSpeaking ? 2.2 : 1.5;
    ctx.strokeStyle = isSpeaking ? "#34d399" : "rgba(255, 255, 255, 0.14)";
    ctx.stroke();

    let cursorX = pillX + padX;
    const cy = pillY + pillH * 0.5 + 1;

    if (isSpeaking || isMuted) {
      ctx.beginPath();
      ctx.arc(cursorX + 4, cy - 1, 5.2, 0, Math.PI * 2);
      ctx.fillStyle = isSpeaking ? "#34d399" : "#ef4444";
      ctx.fill();
      cursorX += voiceDotW;
    }

    ctx.textBaseline = "middle";
    ctx.textAlign = "left";

    ctx.font = nameFont;
    ctx.fillStyle = "#f1f5f4";
    ctx.fillText(label, cursorX, cy);
    cursorX += nameW;

    ctx.fillStyle = "rgba(148, 163, 160, 0.72)";
    ctx.fillText(sepText, cursorX, cy);
    cursorX += sepW;

    ctx.font = roleFont;
    ctx.fillStyle = "#34d399";
    ctx.fillText(roleTag, cursorX, cy + 0.5);

    if (dimsChanged) {
      if (tex) tex.dispose();
      tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      mat.map = tex;
      mat.needsUpdate = true;
    } else {
      tex.needsUpdate = true;
    }

    const worldH = 0.25;
    const worldW = worldH * (canvas.width / canvas.height);
    sprite.scale.set(worldW, worldH, 1);
  }

  let currentRendered = null;
  sprite.userData.setLabel = (nextName, nextRole) => {
    const key = sanitizeName(nextName);
    const rTag = typeof nextRole === "string" ? formatRoleTag(nextRole) : currentRole;
    if (key === currentRendered && rTag === currentRole) return;
    currentRendered = key;
    currentRole = rTag;
    renderLabel(key, currentRole, currentVoice);
  };
  sprite.userData.setVoiceState = (nextVoice) => {
    const speaking = Boolean(nextVoice?.speaking);
    const muted = Boolean(nextVoice?.muted);
    if (currentVoice.speaking === speaking && currentVoice.muted === muted) return;
    currentVoice = { speaking, muted };
    renderLabel(currentRendered ?? rawName, currentRole, currentVoice);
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
  const hair = app?.hairStyle || "short";
  if (hat === "wizard" || hat === "party") {
    return 2.76 * ratio;
  }
  if (
    hat === "sprout" ||
    hat === "crown" ||
    hat === "cowboy" ||
    hat === "sunhat" ||
    hat === "hard_hat" ||
    hat === "beanie" ||
    hat === "beret" ||
    (hat === "none" &&
      (hair === "mohawk" || hair === "buns" || hair === "spiky" || hair === "curly"))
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
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext("2d");
  const font = "600 24px -apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Inter', sans-serif";

  let tex = null;
  const mat = new THREE.SpriteMaterial({
    transparent: true,
    depthTest: true,
    depthWrite: false,
    opacity: 0,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.center.set(0.5, 0.0);
  sprite.visible = false;
  sprite.raycast = () => {};

  let remainingSec = 0;
  const TOTAL_SEC = 6.5;

  function showText(rawText) {
    const clean = String(rawText ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 140);
    if (!clean) return;

    ctx.font = font;
    const maxTextW = 360;
    const lines = wrapSpeechLines(ctx, clean, maxTextW, 3);
    if (!lines.length) return;

    let widest = 0;
    for (const ln of lines) {
      widest = Math.max(widest, Math.ceil(ctx.measureText(ln).width));
    }

    const padX = 24;
    const padY = 16;
    const lineH = 30;
    const tailH = 14;
    const bubbleW = Math.max(96, Math.min(maxTextW + padX * 2, widest + padX * 2));
    const bubbleH = lines.length * lineH + padY * 2;
    const nextW = bubbleW + 12;
    const nextH = bubbleH + tailH + 12;
    const dimsChanged = canvas.width !== nextW || canvas.height !== nextH || !tex;

    if (canvas.width !== nextW) canvas.width = nextW;
    if (canvas.height !== nextH) canvas.height = nextH;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const bx = 6;
    const by = 6;
    const r = 18;
    const cx = bx + bubbleW * 0.5;

    ctx.beginPath();
    ctx.moveTo(bx + r, by);
    ctx.arcTo(bx + bubbleW, by, bx + bubbleW, by + bubbleH, r);
    ctx.arcTo(bx + bubbleW, by + bubbleH, bx, by + bubbleH, r);
    ctx.lineTo(cx + 10, by + bubbleH);
    ctx.lineTo(cx, by + bubbleH + tailH);
    ctx.lineTo(cx - 10, by + bubbleH);
    ctx.arcTo(bx, by + bubbleH, bx, by, r);
    ctx.arcTo(bx, by, bx + bubbleW, by, r);
    ctx.closePath();

    ctx.fillStyle = "rgba(10, 18, 15, 0.94)";
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#00e599";
    ctx.stroke();

    ctx.font = font;
    ctx.fillStyle = "#f4fbf8";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (let i = 0; i < lines.length; i++) {
      ctx.fillText(lines[i], cx, by + padY + lineH * (i + 0.5));
    }

    if (dimsChanged) {
      if (tex) tex.dispose();
      tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      mat.map = tex;
      mat.needsUpdate = true;
    } else {
      tex.needsUpdate = true;
    }

    const worldH = 0.145 * (canvas.height / 44);
    const worldW = worldH * (canvas.width / canvas.height);
    sprite.scale.set(worldW, worldH, 1);
    remainingSec = TOTAL_SEC;
    mat.opacity = 1;
    sprite.visible = true;
  }

  function step(dt = 0.016) {
    if (!sprite.visible) return;
    remainingSec = Math.max(0, remainingSec - dt);
    if (remainingSec <= 0) {
      sprite.visible = false;
      mat.opacity = 0;
    } else if (remainingSec < 0.85) {
      mat.opacity = Math.max(0, remainingSec / 0.85);
    } else {
      mat.opacity = 1;
    }
  }

  sprite.userData.showText = showText;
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
      const division = typeof peerData.division === "string" ? peerData.division : "HQ";
      const rig = buildCharacterAvatarRig(cleanApp, {
        isLocalPlayer: false,
        scale,
        castShadow: true,
        enableOutline: true,
        showBaseAura: true,
      });
      rig.setRemotePeerId(id);

      const nameplate = createNameplateSprite(cleanName, division);
      if (nameplate) {
        nameplate.position.set(0, computeNameplateHeight(cleanApp, scale), 0);
        rig.root.add(nameplate);
      }

      const speechBubble = createSpeechBubbleSprite();
      if (speechBubble) {
        speechBubble.position.set(0, computeNameplateHeight(cleanApp, scale) + 0.34, 0);
        rig.root.add(speechBubble);
      }

      peer = {
        id,
        uid: typeof peerData.uid === "string" ? peerData.uid : "",
        division,
        level: Number.isFinite(peerData.level) ? Math.max(1, Math.trunc(peerData.level)) : 1,
        scale,
        name: cleanName,
        appearance: cleanApp,
        rig,
        nameplate,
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

  updatePeerPose(poseMsg) {
    if (!poseMsg || !poseMsg.id) return;
    const id = String(poseMsg.id);
    let peer = this.peers.get(id);
    if (!peer) {
      this.upsertPeer(poseMsg);
      return;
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
    peer.vx = Number.isFinite(poseMsg.vx) ? Number(poseMsg.vx) : 0;
    peer.vz = Number.isFinite(poseMsg.vz) ? Number(poseMsg.vz) : 0;
    if (typeof poseMsg.anim === "string") peer.anim = poseMsg.anim;
    peer.ride = nextRide;
    peer.seat = Number.isInteger(poseMsg.seat) ? poseMsg.seat : 0;
    peer.room = nextRoom;
    peer.packetAge = 0;

    if (peer.anim === "wave" && peer.waveTimer <= 0.1) {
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
      if (peer.nameplate) {
        peer.nameplate.position.y = npH;
      }
      if (peer.speechBubble) {
        peer.speechBubble.position.y = npH + 0.34;
      }
    }
  }

  setPeerVoiceState(id, voiceState = {}) {
    const peer = this.peers.get(String(id || ""));
    if (!peer) return;
    peer.nameplate?.userData?.setVoiceState?.(voiceState);
    peer.rig?.setInCallState?.(Boolean(voiceState?.speaking || voiceState?.inCall));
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
      name: peer.name || "Explorer",
      division: peer.division || "Explorer",
      level: peer.level || 1,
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
    if (!peer) return;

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

  step(dt = 0.016, t = 0, ctx = {}) {
    const safeDt = Math.max(0.0005, Math.min(0.1, Number(dt) || 0.016));
    const localRoomId = ctx.localRoomId || null;
    const io = ctx.interiorOrigin || { x: 0, y: 520, z: 0 };
    const resolveRidePose = ctx.resolveRidePose || null;
    const getGroundHeight = ctx.getGroundHeight || null;

    for (const peer of this.peers.values()) {
      peer.packetAge = Math.min(2.0, peer.packetAge + safeDt);
      peer.waveTimer = Math.max(0, peer.waveTimer - safeDt);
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
        if (!vis) continue;
      } else {
        const vis = localRoomId === null;
        peer.rig.root.visible = vis;
        if (!vis) continue;
      }

      // 1. Riding an island transit vehicle
      if (!peer.room && peer.ride && typeof resolveRidePose === "function") {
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
          continue;
        }
      }

      // 2. Short dead-reckoning velocity projection (<= 0.14s) + exponential smoothing
      const projSec = Math.min(0.14, peer.packetAge) * Math.exp(-peer.packetAge * 2.4);
      let goalX = peer.tx + peer.vx * projSec;
      let goalY = peer.ty;
      let goalZ = peer.tz + peer.vz * projSec;

      if (peer.room) {
        // Support both room-local [-5..5, 0, -5..5] and already-offset interior world coords
        if (Math.abs(goalY - io.y) > 40) {
          goalX += io.x;
          goalY += io.y;
          goalZ += io.z;
        }
      } else if (typeof getGroundHeight === "function") {
        const gy = getGroundHeight(goalX, goalZ);
        if (peer.mode === "aerial") {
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
        const posAlpha = 1 - Math.exp(-safeDt * 15);
        const rotAlpha = 1 - Math.exp(-safeDt * 16);
        peer.curX += (goalX - peer.curX) * posAlpha;
        peer.curY += (goalY - peer.curY) * posAlpha;
        peer.curZ += (goalZ - peer.curZ) * posAlpha;
        peer.curYaw = lerpAngle(peer.curYaw, peer.tyaw, rotAlpha);
        peer.curPitch += (peer.tpitch - peer.curPitch) * rotAlpha;
      }

      const movedSpeed = Math.hypot(peer.curX - prevX, peer.curZ - prevZ) / safeDt;
      const netSpeed = Math.hypot(peer.vx, peer.vz);
      const effSpeed = peer.mode === "aerial" ? 0 : Math.max(movedSpeed * 0.7 + netSpeed * 0.3, 0);

      let effAnim = peer.mode === "aerial" ? "idle" : peer.anim;
      if (peer.emoteJumpY > 0.03 && effAnim !== "sit" && effAnim !== "ride") {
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

      peer.rig.root.position.set(peer.curX, peer.curY + peer.emoteJumpY, peer.curZ);
      peer.rig.applyPose({
        dt: safeDt,
        t: t + peer.phaseOffset,
        yaw: peer.curYaw,
        pitch: peer.curPitch,
        speed: effSpeed,
        anim: effAnim,
        jumpY: Math.max(0, peer.emoteJumpY),
        waveTimer: peer.waveTimer,
        isFirstPerson: false,
      });
    }
  }

  dispose() {
    this.clear();
  }
}
