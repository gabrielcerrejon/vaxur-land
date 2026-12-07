// VAXUR HQ — Spacious Bright Architectural 4-Room Modern Offices + Reception + Static Guide NPCs
// Clean daylight architectural aesthetic with Reception lobby, 4 glass-partitioned rooms,
// configurable task desks, boardroom seating, lounge, and interactive welcome/navigation NPCs.

import * as THREE from "three";
import { buildCharacterAvatarRig } from "./character_system.js";

const HALF_X = 18.0;
const HALF_Z = 17.0;
const WALL_H = 5.2;
const WALL_T = 0.34;
const PART_H = 3.55;
const PART_T = 0.22;

const WALK_HALF_X = HALF_X - 0.9;
const WALK_HALF_Z = HALF_Z - 0.9;

const DIVISION_PROFILES = {
  "c-vaxur-studio": {
    name: "VAXUR Studio",
    code: "VAXUR STUDIO",
    subtitle: "DISEÑO · PRODUCTO · ARQUITECTURA DIGITAL",
    accentHex: "#059669",
    accentInt: 0x059669,
    rooms: [
      { id: "recepcion", name: "Recepción", x: 0, z: 13.6, yaw: Math.PI },
      { id: "sala-1", name: "Sala 1 · Estudio de Diseño", x: -9.8, z: -8.6, yaw: 0 },
      { id: "sala-2", name: "Sala 2 · Producto y Web", x: 9.8, z: -8.6, yaw: 0 },
      { id: "sala-3", name: "Sala 3 · Sala de Reuniones", x: -9.6, z: 5.5, yaw: 0 },
      { id: "sala-4", name: "Sala 4 · Focus & Lounge", x: 9.6, z: 5.5, yaw: 0 },
    ],
    npcs: {
      reception: {
        id: "npc-studio-rec",
        name: "Prism",
        role: "Recepción · VAXUR Studio",
        outfit: { topStyle: "blazer_fem", topColor: "#1f2937", bottomStyle: "pencil_skirt", bottomColor: "#18181b", shoeColor: "#14161a", accessory: "silk_scarf", accessoryColor: "#059669", hairStyle: "sleek_bun", hairColor: "#181a20", bodyGender: "female" },
      },
      work: {
        id: "npc-studio-work",
        name: "Grid",
        role: "Coordinador de Estudio",
        outfit: { topStyle: "shirt", topColor: "#e2e8f0", bottomStyle: "trousers", bottomColor: "#1e293b", shoeColor: "#14161a", accessory: "lanyard", accessoryColor: "#059669", hairStyle: "short_crop", hairColor: "#3d2b20", bodyGender: "male" },
      },
      lounge: {
        id: "npc-studio-lounge",
        name: "Halo",
        role: "Anfitriona de Salas",
        outfit: { topStyle: "turtleneck", topColor: "#14532d", bottomStyle: "trousers", bottomColor: "#1f2937", shoeColor: "#14161a", eyeStyle: "round", hairStyle: "bob", hairColor: "#181a20", bodyGender: "female" },
      },
    },
  },
  "c-vaxur-ai": {
    name: "VAXUR AI",
    code: "VAXUR AI",
    subtitle: "AGENTES AUTÓNOMOS · RAZONAMIENTO · MODELOS",
    accentHex: "#0d9488",
    accentInt: 0x0d9488,
    rooms: [
      { id: "recepcion", name: "Recepción", x: 0, z: 13.6, yaw: Math.PI },
      { id: "sala-1", name: "Sala 1 · Laboratorio IA", x: -9.8, z: -8.6, yaw: 0 },
      { id: "sala-2", name: "Sala 2 · Ingeniería de Agentes", x: 9.8, z: -8.6, yaw: 0 },
      { id: "sala-3", name: "Sala 3 · Sala de Reuniones", x: -9.6, z: 5.5, yaw: 0 },
      { id: "sala-4", name: "Sala 4 · Focus & Lounge", x: 9.6, z: 5.5, yaw: 0 },
    ],
    npcs: {
      reception: {
        id: "npc-ai-rec",
        name: "Nova",
        role: "Recepción · VAXUR AI",
        outfit: { topStyle: "blazer_fem", topColor: "#0f172a", bottomStyle: "trousers", bottomColor: "#1e293b", shoeColor: "#14161a", accessory: "lanyard", accessoryColor: "#0d9488", hairStyle: "ponytail", hairColor: "#181a20", bodyGender: "female" },
      },
      work: {
        id: "npc-ai-work",
        name: "Tensor",
        role: "Guía de Laboratorio IA",
        outfit: { topStyle: "sweater", topColor: "#334155", bottomStyle: "trousers", bottomColor: "#0f172a", shoeColor: "#14161a", eyeStyle: "round", hairStyle: "short_crop", hairColor: "#181a20", hatStyle: "beanie", hatColor: "#181a20", bodyGender: "male" },
      },
      lounge: {
        id: "npc-ai-lounge",
        name: "Echo",
        role: "Anfitriona de Salas",
        outfit: { topStyle: "blouse", topColor: "#f8fafc", bottomStyle: "midi_skirt", bottomColor: "#1e293b", shoeColor: "#14161a", accessory: "pearls", accessoryColor: "#e2e8f0", hairStyle: "long_waves", hairColor: "#3d2b20", bodyGender: "female" },
      },
    },
  },
  "c-vaxur-innova": {
    name: "VAXUR Innova",
    code: "VAXUR INNOVA",
    subtitle: "I+D · MODELADO MATEMÁTICO · ACELERACIÓN",
    accentHex: "#0284c7",
    accentInt: 0x0284c7,
    rooms: [
      { id: "recepcion", name: "Recepción", x: 0, z: 13.6, yaw: Math.PI },
      { id: "sala-1", name: "Sala 1 · Investigación I+D", x: -9.8, z: -8.6, yaw: 0 },
      { id: "sala-2", name: "Sala 2 · Prototipado", x: 9.8, z: -8.6, yaw: 0 },
      { id: "sala-3", name: "Sala 3 · Sala de Reuniones", x: -9.6, z: 5.5, yaw: 0 },
      { id: "sala-4", name: "Sala 4 · Focus & Lounge", x: 9.6, z: 5.5, yaw: 0 },
    ],
    npcs: {
      reception: {
        id: "npc-innova-rec",
        name: "Flux",
        role: "Recepción · VAXUR Innova",
        outfit: { topStyle: "blazer_fem", topColor: "#1e3a5f", bottomStyle: "trousers", bottomColor: "#1e293b", shoeColor: "#14161a", accessory: "silk_scarf", accessoryColor: "#0284c7", hairStyle: "bob", hairColor: "#6b442a", bodyGender: "female" },
      },
      work: {
        id: "npc-innova-work",
        name: "Helix",
        role: "Coordinador de I+D",
        outfit: { topStyle: "shirt", topColor: "#f1f5f9", bottomStyle: "trousers", bottomColor: "#334155", shoeColor: "#4a2c1d", accessory: "tie", accessoryColor: "#0284c7", hairStyle: "side_part", hairColor: "#181a20", bodyGender: "male" },
      },
      lounge: {
        id: "npc-innova-lounge",
        name: "Vega",
        role: "Anfitriona de Salas",
        outfit: { topStyle: "vest", topColor: "#1e293b", bottomStyle: "trousers", bottomColor: "#0f172a", shoeColor: "#14161a", accessory: "lanyard", accessoryColor: "#0284c7", hairStyle: "sleek_bun", hairColor: "#3d2b20", bodyGender: "female" },
      },
    },
  },
  "c-vaxur-numbers": {
    name: "VAXUR Numbers",
    code: "VAXUR NUMBERS",
    subtitle: "ANALÍTICA CUANTITATIVA · BIG DATA · MERCADOS",
    accentHex: "#16a34a",
    accentInt: 0x16a34a,
    rooms: [
      { id: "recepcion", name: "Recepción", x: 0, z: 13.6, yaw: Math.PI },
      { id: "sala-1", name: "Sala 1 · Mesa Cuantitativa", x: -9.8, z: -8.6, yaw: 0 },
      { id: "sala-2", name: "Sala 2 · Analítica & Datos", x: 9.8, z: -8.6, yaw: 0 },
      { id: "sala-3", name: "Sala 3 · Sala de Reuniones", x: -9.6, z: 5.5, yaw: 0 },
      { id: "sala-4", name: "Sala 4 · Focus & Lounge", x: 9.6, z: 5.5, yaw: 0 },
    ],
    npcs: {
      reception: {
        id: "npc-numbers-rec",
        name: "Index",
        role: "Recepción · VAXUR Numbers",
        outfit: { topStyle: "suit", topColor: "#18181b", bottomStyle: "trousers", bottomColor: "#18181b", shoeColor: "#14161a", accessory: "lanyard", accessoryColor: "#16a34a", hairStyle: "short_crop", hairColor: "#181a20", bodyGender: "neutral" },
      },
      work: {
        id: "npc-numbers-work",
        name: "Theta",
        role: "Guía de Analítica",
        outfit: { topStyle: "shirt", topColor: "#dbeafe", bottomStyle: "trousers", bottomColor: "#1e293b", shoeColor: "#14161a", accessory: "tie", accessoryColor: "#16a34a", hairStyle: "quiff", hairColor: "#3d2b20", bodyGender: "male" },
      },
      lounge: {
        id: "npc-numbers-lounge",
        name: "Zeta",
        role: "Anfitriona de Salas",
        outfit: { topStyle: "turtleneck", topColor: "#3f3f46", bottomStyle: "pencil_skirt", bottomColor: "#18181b", shoeColor: "#14161a", eyeStyle: "cat_eye", hairStyle: "ponytail", hairColor: "#181a20", bodyGender: "female" },
      },
    },
  },
};

function createTerrazzoTexture() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d");

  ctx.fillStyle = "#f2f0eb";
  ctx.fillRect(0, 0, 512, 512);

  // Subtle architectural stone tile grid (2x2 large tiles)
  ctx.strokeStyle = "rgba(180, 175, 165, 0.42)";
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, 254, 254);
  ctx.strokeRect(257, 1, 254, 254);
  ctx.strokeRect(1, 257, 254, 254);
  ctx.strokeRect(257, 257, 254, 254);

  // Light mineral terrazzo flecks
  const flecks = ["#e2ddd3", "#d8d3c8", "#c9c4ba", "#ffffff", "#d5dfd9"];
  for (let i = 0; i < 340; i++) {
    const x = (i * 197 + 31) % 512;
    const y = (i * 313 + 73) % 512;
    const r = 1.2 + (i % 4) * 0.9;
    ctx.fillStyle = flecks[i % flecks.length];
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(9, 8.5);
  return tex;
}

function createLightOakTexture() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d");

  ctx.fillStyle = "#e6d8c3";
  ctx.fillRect(0, 0, 512, 512);

  const plankH = 64;
  const tones = ["#e8dac6", "#e2d2ba", "#eadcc9", "#dfd0b8"];
  for (let row = 0; row < 8; row++) {
    const y = row * plankH;
    ctx.fillStyle = tones[row % tones.length];
    ctx.fillRect(0, y, 512, plankH - 1);

    // Subtle soft woodgrain streaks
    ctx.fillStyle = "rgba(165, 138, 102, 0.14)";
    for (let s = 0; s < 6; s++) {
      ctx.fillRect(0, y + 7 + s * 9, 512, 1.5);
    }

    // Plank seam
    ctx.fillStyle = "rgba(150, 126, 94, 0.34)";
    ctx.fillRect(0, y + plankH - 1, 512, 1.5);

    // Staggered vertical plank joint
    const jx = ((row * 173 + 90) % 420) + 40;
    ctx.fillRect(jx, y, 1.5, plankH);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 5);
  return tex;
}

function makeArchitecturalSign(title, subtitle, widthM, heightM, accentHex = "#059669", dark = false) {
  const c = document.createElement("canvas");
  c.width = 2048;
  c.height = 512;
  const ctx = c.getContext("2d");

  ctx.fillStyle = dark ? "#14171d" : "#ffffff";
  ctx.fillRect(0, 0, 2048, 512);

  ctx.strokeStyle = dark ? "rgba(255,255,255,0.16)" : "#e4e4e7";
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 2032, 496);

  // Left vertical architectural accent bar
  ctx.fillStyle = accentHex;
  ctx.fillRect(56, 76, 18, 360);

  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillStyle = dark ? "#ffffff" : "#111827";
  ctx.font = "600 128px 'Space Grotesk', 'Inter', -apple-system, sans-serif";
  ctx.fillText(title, 128, subtitle ? 204 : 256);

  if (subtitle) {
    ctx.fillStyle = dark ? "#a1a1aa" : "#64748b";
    ctx.font = "500 46px 'Inter', -apple-system, sans-serif";
    ctx.fillText(subtitle, 132, 342);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.32,
    metalness: 0.04,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(widthM, heightM), mat);
  return { mesh, tex, mat };
}

function makeReceptionDeskPlaque(code, accentHex = "#059669", widthM = 3.6, heightM = 0.54) {
  const c = document.createElement("canvas");
  c.width = 2048;
  c.height = 320;
  const ctx = c.getContext("2d");

  ctx.fillStyle = "#181a1f";
  ctx.fillRect(0, 0, 2048, 320);

  ctx.strokeStyle = "rgba(255, 255, 255, 0.14)";
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 2032, 304);

  // Sleek left emerald accent stripe
  ctx.fillStyle = accentHex;
  ctx.fillRect(46, 56, 16, 208);

  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#94a3b8";
  ctx.font = "500 50px 'Inter', -apple-system, sans-serif";
  ctx.fillText("RECEPCIÓN", 104, 108);

  ctx.fillStyle = "#ffffff";
  ctx.font = "600 92px 'Space Grotesk', 'Inter', -apple-system, sans-serif";
  ctx.fillText(String(code || "VAXUR HUB"), 102, 214);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.36,
    metalness: 0.12,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(widthM, heightM), mat);
  return { mesh, tex, mat };
}

function makeFloorRoomPlaque(roomNum, label, accentHex = "#059669", widthM = 3.55, heightM = 0.68) {
  const c = document.createElement("canvas");
  c.width = 2048;
  c.height = 384;
  const ctx = c.getContext("2d");

  // Clean recessed architectural stone/metal threshold plate
  ctx.fillStyle = "rgba(255, 255, 255, 0.94)";
  ctx.fillRect(0, 0, 2048, 384);

  ctx.strokeStyle = "#cbd5e1";
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 2032, 368);

  // Accent bar on left
  ctx.fillStyle = accentHex;
  ctx.fillRect(36, 48, 18, 288);

  // Room number index
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillStyle = accentHex;
  ctx.font = "600 112px 'Space Grotesk', 'Inter', -apple-system, sans-serif";
  ctx.fillText(String(roomNum), 88, 196);

  // Subtle vertical divider
  ctx.fillStyle = "#e2e8f0";
  ctx.fillRect(256, 76, 5, 232);

  // Clean room title (strip duplicate "Sala X · " prefix for ultra-clean architectural legibility)
  const cleanTitle = String(label || "").replace(/^Sala\s+\d+\s*[·\-–]\s*/i, "").trim() || String(label || "");
  ctx.fillStyle = "#0f172a";
  ctx.font = "600 84px 'Space Grotesk', 'Inter', -apple-system, sans-serif";
  ctx.fillText(cleanTitle, 298, 152);

  ctx.fillStyle = "#64748b";
  ctx.font = "500 44px 'Inter', -apple-system, sans-serif";
  ctx.fillText(`SALA ${roomNum}`, 300, 260);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.42,
    metalness: 0.06,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(widthM, heightM), mat);
  mesh.rotation.x = -Math.PI * 0.5;
  return { mesh, tex, mat };
}

function makeNpcNameplateSprite(name, { seated = false } = {}) {
  const cleanName = String(name || "Guía").trim();
  const c = document.createElement("canvas");
  const ctx = c.getContext("2d");
  const font = "600 44px -apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Plus Jakarta Sans', 'Inter', sans-serif";
  ctx.font = font;
  const tw = Math.ceil(ctx.measureText(cleanName).width);
  const padX = 28;
  const boxW = Math.max(120, tw + padX * 2);
  const boxH = 74;
  c.width = boxW + 16;
  c.height = boxH + 16;

  ctx.clearRect(0, 0, c.width, c.height);
  const bx = 8;
  const by = 8;
  const r = 6;

  ctx.save();
  ctx.shadowColor = "rgba(11, 11, 12, 0.16)";
  ctx.shadowBlur = 10;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 3;
  ctx.beginPath();
  ctx.moveTo(bx + r, by);
  ctx.arcTo(bx + boxW, by, bx + boxW, by + boxH, r);
  ctx.arcTo(bx + boxW, by + boxH, bx, by + boxH, r);
  ctx.arcTo(bx, by + boxH, bx, by, r);
  ctx.arcTo(bx, by, bx + boxW, by, r);
  ctx.closePath();
  ctx.fillStyle = "rgba(255, 255, 255, 0.96)";
  ctx.fill();
  ctx.restore();

  ctx.lineWidth = 2.6;
  ctx.strokeStyle = "rgba(11, 11, 12, 0.28)";
  ctx.stroke();

  ctx.font = font;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#0b0b0c";
  ctx.fillText(cleanName, bx + boxW * 0.5, by + boxH * 0.52);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    toneMapped: false,
    depthTest: false,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(mat);
  const aspect = c.width / c.height;
  const baseH = 0.28;
  sprite.center.set(0.5, 0);
  sprite.scale.set(baseH * aspect, baseH, 1);
  sprite.position.set(0, seated ? 2.18 : 2.52, 0);
  sprite.renderOrder = 26;
  sprite.userData.isFloatingNameLabel = true;
  sprite.userData.labelAspect = aspect;
  return { sprite, tex, mat };
}

function makeScreenTexture(title, lines, accentHex = "#059669") {
  const c = document.createElement("canvas");
  c.width = 1536;
  c.height = 864;
  const ctx = c.getContext("2d");

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, 1536, 864);
  ctx.fillStyle = "#f8fafc";
  ctx.fillRect(0, 0, 1536, 162);
  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 0, 1536, 20);

  ctx.fillStyle = "#0f172a";
  ctx.font = "600 60px 'Space Grotesk', 'Inter', sans-serif";
  ctx.fillText(title, 66, 108);

  // Clean architectural dashboard bars / chart
  const bars = [110, 165, 138, 196, 178, 222];
  bars.forEach((h, i) => {
    ctx.fillStyle = i === bars.length - 1 ? accentHex : "#cbd5e1";
    ctx.fillRect(90 + i * 114, 738 - h * 1.95, 72, h * 1.95);
  });

  ctx.fillStyle = "#334155";
  ctx.font = "500 46px 'Inter', sans-serif";
  lines.forEach((ln, idx) => {
    ctx.fillText(`•  ${ln}`, 820, 300 + idx * 112);
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export function isVaxurPillarId(creationId) {
  return (
    creationId === "c-vaxur-studio" ||
    creationId === "c-vaxur-ai" ||
    creationId === "c-vaxur-innova" ||
    creationId === "c-vaxur-numbers"
  );
}

/**
 * Builds a spacious, bright, modern 4-room + Reception architectural office interior
 * for any of the 4 VAXUR HQ pillar buildings, including 3 static welcoming/guide NPCs.
 */
export function buildVaxurPillarRoom(creation, opts = {}) {
  const id = String(creation?.id || "c-vaxur-studio");
  const profile = DIVISION_PROFILES[id] || DIVISION_PROFILES["c-vaxur-studio"];
  const roomCfg = opts?.roomConfig || {};
  const deskCount = Math.max(1, Math.min(12, Math.round(Number(roomCfg.deskCount) || 6)));
  const deskMap = new Map();
  if (Array.isArray(roomCfg.desks)) {
    for (const d of roomCfg.desks) {
      if (d && Number.isFinite(Number(d.slot))) {
        deskMap.set(Number(d.slot), d);
      }
    }
  }

  const group = new THREE.Group();
  group.name = `vaxur-office-${id}`;

  const boxObstacles = [];
  const circleObstacles = [];
  const hotspots = [];
  const animHooks = [];
  const npcs = [];
  const disposableGeos = [];
  const disposableMats = [];
  const disposableTexs = [];

  const trackGeo = (g) => {
    disposableGeos.push(g);
    return g;
  };
  const trackMat = (m) => {
    disposableMats.push(m);
    return m;
  };
  const trackTex = (t) => {
    disposableTexs.push(t);
    return t;
  };

  // ── Bright Clean Modern Office Materials ─────────────────────────────────
  const terrazzoTex = trackTex(createTerrazzoTexture());
  const oakFloorTex = trackTex(createLightOakTexture());

  const M = {
    terrazzo: trackMat(
      new THREE.MeshStandardMaterial({
        map: terrazzoTex,
        color: 0xe2e6ec,
        roughness: 0.78,
        metalness: 0.02,
      }),
    ),
    oakFloor: trackMat(
      new THREE.MeshStandardMaterial({
        map: oakFloorTex,
        color: 0xe6d3b8,
        roughness: 0.72,
        metalness: 0.02,
      }),
    ),
    plaster: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe7eaef,
        roughness: 0.88,
        metalness: 0.01,
      }),
    ),
    plasterWarm: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe2dfd8,
        roughness: 0.86,
        metalness: 0.01,
      }),
    ),
    oak: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xc9ab84,
        roughness: 0.64,
        metalness: 0.03,
      }),
    ),
    oakDark: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x9c7f5d,
        roughness: 0.68,
        metalness: 0.04,
      }),
    ),
    whiteMatte: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf1f3f6,
        roughness: 0.48,
        metalness: 0.03,
      }),
    ),
    mullion: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x252b34,
        roughness: 0.36,
        metalness: 0.42,
      }),
    ),
    chrome: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xd4d8de,
        roughness: 0.24,
        metalness: 0.68,
      }),
    ),
    glass: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xdcf1f7,
        roughness: 0.12,
        metalness: 0.08,
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
      }),
    ),
    accent: trackMat(
      new THREE.MeshStandardMaterial({
        color: profile.accentInt,
        emissive: profile.accentInt,
        emissiveIntensity: 0.16,
        roughness: 0.38,
        metalness: 0.1,
      }),
    ),
    sofaFabric: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe9e6df,
        roughness: 0.92,
        metalness: 0.0,
      }),
    ),
    chairSeat: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x3b424c,
        roughness: 0.76,
        metalness: 0.05,
      }),
    ),
    rug: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe6e8ec,
        roughness: 0.95,
        metalness: 0.0,
      }),
    ),
    planterPot: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.48,
        metalness: 0.04,
      }),
    ),
    foliage: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x4da668,
        emissive: 0x163820,
        emissiveIntensity: 0.16,
        roughness: 0.7,
        metalness: 0.02,
      }),
    ),
    foliageLight: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x67be7d,
        emissive: 0x1b4528,
        emissiveIntensity: 0.18,
        roughness: 0.66,
        metalness: 0.02,
      }),
    ),
    ceilingLight: trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
      }),
    ),
    monitorScreen: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xeef5f9,
        emissive: 0xdbeafe,
        emissiveIntensity: 0.35,
        roughness: 0.22,
        metalness: 0.06,
      }),
    ),
  };

  function addBox(parent, w, h, d, x, y, z, mat, optsBox = {}) {
    const mesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = Boolean(optsBox.cast);
    mesh.receiveShadow = optsBox.receive !== false;
    parent.add(mesh);
    if (optsBox.collide) {
      const pad = optsBox.pad || 0;
      boxObstacles.push({
        minX: x - w * 0.5 - pad,
        maxX: x + w * 0.5 + pad,
        minZ: z - d * 0.5 - pad,
        maxZ: z + d * 0.5 + pad,
      });
    }
    return mesh;
  }

  function addCyl(parent, rt, rb, h, segs, x, y, z, mat) {
    const mesh = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(rt, rb, h, segs)), mat);
    mesh.position.set(x, y, z);
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  // ── 1. Floor Slabs (Terrazzo Reception/Corridors + Warm Pale Oak inside the 4 Rooms) ──
  const floorGroup = new THREE.Group();
  group.add(floorGroup);

  // Main architectural foundation plinth & terrazzo floor
  addBox(floorGroup, HALF_X * 2 + 1.2, 0.48, HALF_Z * 2 + 1.2, 0, -0.52, 0, M.mullion);
  addBox(floorGroup, HALF_X * 2 + 0.8, 0.32, HALF_Z * 2 + 0.8, 0, -0.16, 0, M.terrazzo);

  // Warm light-oak flooring inlays inside each of the 4 dedicated rooms
  const roomFloors = [
    { x: -10.35, z: -9.1, w: 14.1, d: 14.4 }, // Sala 1 (NW)
    { x: 10.35, z: -9.1, w: 14.1, d: 14.4 }, // Sala 2 (NE)
    { x: -10.35, z: 5.55, w: 14.1, d: 7.5 }, // Sala 3 (SW)
    { x: 10.35, z: 5.55, w: 14.1, d: 7.5 }, // Sala 4 (SE)
  ];
  for (const rf of roomFloors) {
    addBox(floorGroup, rf.w, 0.03, rf.d, rf.x, 0.015, rf.z, M.oakFloor);
  }

  // Clean subtle brass/oak walkway guide strips down central promenade
  addBox(floorGroup, 0.07, 0.02, 26.0, -2.85, 0.012, -1.6, M.oakDark);
  addBox(floorGroup, 0.07, 0.02, 26.0, 2.85, 0.012, -1.6, M.oakDark);

  // ── 2. Outer Walls (With Dynamic Overhead Cutaway Support) ───────────────
  const wallGroups = {
    north: new THREE.Group(),
    south: new THREE.Group(),
    east: new THREE.Group(),
    west: new THREE.Group(),
    ceiling: new THREE.Group(),
  };
  Object.values(wallGroups).forEach((wg) => group.add(wg));

  // North wall (z = -HALF_Z)
  addBox(wallGroups.north, HALF_X * 2 + WALL_T, WALL_H, WALL_T, 0, WALL_H * 0.5, -HALF_Z, M.plaster);
  addBox(wallGroups.north, HALF_X * 2, 0.22, 0.08, 0, 0.11, -HALF_Z + WALL_T * 0.5 + 0.03, M.oak);
  // Wide daylight architectural windows along north facade
  for (const wx of [-12.5, -6.5, 6.5, 12.5]) {
    addBox(wallGroups.north, 4.2, 2.5, 0.08, wx, 2.75, -HALF_Z + WALL_T * 0.5 + 0.02, M.glass);
    addBox(wallGroups.north, 4.3, 0.08, 0.12, wx, 4.02, -HALF_Z + WALL_T * 0.5 + 0.03, M.mullion);
    addBox(wallGroups.north, 4.3, 0.08, 0.12, wx, 1.48, -HALF_Z + WALL_T * 0.5 + 0.03, M.mullion);
  }

  // South wall (z = +HALF_Z) with wide glass Reception entrance doors (x ∈ [-2.6, +2.6])
  addBox(wallGroups.south, 15.4, WALL_H, WALL_T, -10.3, WALL_H * 0.5, HALF_Z, M.plaster);
  addBox(wallGroups.south, 15.4, WALL_H, WALL_T, 10.3, WALL_H * 0.5, HALF_Z, M.plaster);
  addBox(wallGroups.south, 5.2, 1.4, WALL_T, 0, WALL_H - 0.7, HALF_Z, M.plaster);
  // Glass entrance portal frames
  const exitInteraction = {
    id: `${id}-exit-door`,
    kind: "exit_building",
    label: "Salir de la oficina",
    keyHint: "E",
  };
  addBox(wallGroups.south, 0.14, 3.8, 0.36, -2.55, 1.9, HALF_Z, M.mullion);
  addBox(wallGroups.south, 0.14, 3.8, 0.36, 2.55, 1.9, HALF_Z, M.mullion);
  addBox(wallGroups.south, 5.2, 0.14, 0.36, 0, 3.8, HALF_Z, M.mullion);
  const entranceDoorGlass = addBox(wallGroups.south, 4.9, 3.65, 0.06, 0, 1.88, HALF_Z, M.glass);
  entranceDoorGlass.userData.interiorInteraction = exitInteraction;
  // Welcome entrance doormat
  const doormat = addBox(floorGroup, 4.4, 0.025, 1.65, 0, 0.014, HALF_Z - 1.15, M.mullion);
  doormat.userData.interiorInteraction = exitInteraction;

  // West & East outer walls with sunlit window bays
  addBox(wallGroups.west, WALL_T, WALL_H, HALF_Z * 2, -HALF_X, WALL_H * 0.5, 0, M.plaster);
  addBox(wallGroups.west, 0.08, 0.22, HALF_Z * 2, -HALF_X + WALL_T * 0.5 + 0.03, 0.11, 0, M.oak);
  addBox(wallGroups.east, WALL_T, WALL_H, HALF_Z * 2, HALF_X, WALL_H * 0.5, 0, M.plaster);
  addBox(wallGroups.east, 0.08, 0.22, HALF_Z * 2, HALF_X - WALL_T * 0.5 - 0.03, 0.11, 0, M.oak);
  for (const wz of [-11.5, -5.5, 5.5, 12.8]) {
    addBox(wallGroups.west, 0.08, 2.5, 3.8, -HALF_X + WALL_T * 0.5 + 0.02, 2.75, wz, M.glass);
    addBox(wallGroups.east, 0.08, 2.5, 3.8, HALF_X - WALL_T * 0.5 - 0.02, 2.75, wz, M.glass);
  }

  // Ceiling + bright architectural skylight light panels (hidden in Pan cutaway)
  addBox(wallGroups.ceiling, HALF_X * 2 + 0.4, 0.24, HALF_Z * 2 + 0.4, 0, WALL_H + 0.12, 0, M.plaster);
  const lightPositions = [
    [0, 13.0],
    [-10.2, -9.0],
    [10.2, -9.0],
    [-10.2, 5.6],
    [10.2, 5.6],
    [0, -4.5],
  ];
  for (const [lx, lz] of lightPositions) {
    addBox(wallGroups.ceiling, 4.4, 0.06, 2.2, lx, WALL_H - 0.03, lz, M.ceilingLight);
  }

  // ── 3. Glass & Plaster Partition Walls Dividing the 4 Large Rooms + Reception ──
  const partitionsGroup = new THREE.Group();
  group.add(partitionsGroup);
  const glassPanelsForCutaway = [];

  function addGlassPartitionSegment(x1, z1, x2, z2, optsPart = {}) {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    if (len < 0.1) return;
    const isHorizontal = Math.abs(dx) >= Math.abs(dz);
    const cx = (x1 + x2) * 0.5;
    const cz = (z1 + z2) * 0.5;
    const w = isHorizontal ? len : PART_T;
    const d = isHorizontal ? PART_T : len;

    // Low sleek white-plaster knee wall (0.95m tall) so room zones read crisply from Pan view
    addBox(partitionsGroup, w, 0.96, d, cx, 0.48, cz, M.plasterWarm, { collide: true, pad: 0.06 });
    // Oak cap rail along top of knee wall
    addBox(partitionsGroup, isHorizontal ? len : PART_T + 0.05, 0.07, isHorizontal ? PART_T + 0.05 : len, cx, 0.99, cz, M.oak);

    // Upper transparent glass pane & sleek charcoal frame (toggled slightly lower opacity in cutaway)
    const upperGroup = new THREE.Group();
    const glassW = isHorizontal ? Math.max(0.1, len - 0.12) : 0.06;
    const glassD = isHorizontal ? 0.06 : Math.max(0.1, len - 0.12);
    addBox(upperGroup, glassW, PART_H - 1.08, glassD, cx, 1.02 + (PART_H - 1.08) * 0.5, cz, M.glass);
    // Top charcoal mullion header + end posts
    addBox(upperGroup, w, 0.08, d, cx, PART_H, cz, M.mullion);
    addBox(upperGroup, 0.1, PART_H, 0.1, x1, PART_H * 0.5, z1, M.mullion);
    addBox(upperGroup, 0.1, PART_H, 0.1, x2, PART_H * 0.5, z2, M.mullion);
    partitionsGroup.add(upperGroup);
    glassPanelsForCutaway.push(upperGroup);

    if (optsPart.solid) {
      addBox(upperGroup, w, PART_H - 1.04, d, cx, 1.02 + (PART_H - 1.04) * 0.5, cz, M.plaster);
    }
  }

  // Reception boundary wall at z = +9.45 (separating Reception from Salas 3 & 4, open central promenade x ∈ [-3.1, +3.1])
  addGlassPartitionSegment(-17.8, 9.45, -3.1, 9.45);
  addGlassPartitionSegment(3.1, 9.45, 17.8, 9.45);

  // Horizontal divider between South rooms (Salas 3 & 4) and North rooms (Salas 1 & 2) along cross corridor (z = +1.7 and z = -1.7)
  // South edge of cross corridor (z = +1.7): solid/glass north wall of Salas 3 & 4
  addGlassPartitionSegment(-17.8, 1.7, -3.1, 1.7);
  addGlassPartitionSegment(3.1, 1.7, 17.8, 1.7);

  // North edge of cross corridor (z = -1.7): south wall of Salas 1 & 2
  addGlassPartitionSegment(-17.8, -1.7, -3.1, -1.7);
  addGlassPartitionSegment(3.1, -1.7, 17.8, -1.7);

  // Central promenade glass corridor walls at x = -3.1 and x = +3.1, each with WIDE 3.6m open doorways!
  // Sala 1 (NW, x = -3.1): doorway at z ∈ [-10.8, -7.2]
  addGlassPartitionSegment(-3.1, -16.8, -3.1, -10.8);
  addGlassPartitionSegment(-3.1, -7.2, -3.1, -1.7);

  // Sala 2 (NE, x = +3.1): doorway at z ∈ [-10.8, -7.2]
  addGlassPartitionSegment(3.1, -16.8, 3.1, -10.8);
  addGlassPartitionSegment(3.1, -7.2, 3.1, -1.7);

  // Sala 3 (SW, x = -3.1): doorway at z ∈ [+3.8, +7.3]
  addGlassPartitionSegment(-3.1, 1.7, -3.1, 3.8);
  addGlassPartitionSegment(-3.1, 7.3, -3.1, 9.45);

  // Sala 4 (SE, x = +3.1): doorway at z ∈ [+3.8, +7.3]
  addGlassPartitionSegment(3.1, 1.7, 3.1, 3.8);
  addGlassPartitionSegment(3.1, 7.3, 3.1, 9.45);

  // ── 4. Architectural Signage (North Brand Wall + Desk Plaque + Ultra-Crisp Threshold Floor Inlays) ──
  addBox(wallGroups.north, 6.42, 1.72, 0.06, 0, 3.2, -HALF_Z + WALL_T * 0.5 + 0.03, M.mullion);
  const mainSign = makeArchitecturalSign(profile.code, profile.subtitle, 6.3, 1.6, profile.accentHex, false);
  mainSign.mesh.position.set(0, 3.2, -HALF_Z + WALL_T * 0.5 + 0.075);
  wallGroups.north.add(mainSign.mesh);
  disposableTexs.push(mainSign.tex);
  disposableMats.push(mainSign.mat);
  disposableGeos.push(mainSign.mesh.geometry);

  // Sleek dark-slate reception plaque mounted flush on front of counter (zero mid-air floating clutter!)
  const recPlaque = makeReceptionDeskPlaque(profile.code, profile.accentHex, 3.2, 0.54);
  recPlaque.mesh.position.set(-6.0, 0.6, 11.99);
  group.add(recPlaque.mesh);
  disposableTexs.push(recPlaque.tex);
  disposableMats.push(recPlaque.mat);
  disposableGeos.push(recPlaque.mesh.geometry);

  // Ultra-crisp recessed architectural threshold inlays on the floor at each of the 4 room entrances
  // Always right-side-up, never mirrored backwards, never obstructing characters!
  const roomFloorInlays = [
    { num: "01", label: profile.rooms[1].name, x: -5.3, z: -9.0 },
    { num: "02", label: profile.rooms[2].name, x: 5.3, z: -9.0 },
    { num: "03", label: profile.rooms[3].name, x: -5.3, z: 5.55 },
    { num: "04", label: profile.rooms[4].name, x: 5.3, z: 5.55 },
  ];
  for (const rf of roomFloorInlays) {
    const inlay = makeFloorRoomPlaque(rf.num, rf.label, profile.accentHex, 3.6, 0.68);
    inlay.mesh.position.set(rf.x, 0.022, rf.z);
    floorGroup.add(inlay.mesh);
    disposableTexs.push(inlay.tex);
    disposableMats.push(inlay.mat);
    disposableGeos.push(inlay.mesh.geometry);
  }

  // ── 5. Reusable Modern Architectural Furniture Builders ──────────────────
  const decorGroup = new THREE.Group();
  group.add(decorGroup);

  function addIndoorPlant(x, z, scale = 1.0) {
    const pg = new THREE.Group();
    pg.position.set(x, 0, z);
    addCyl(pg, 0.36 * scale, 0.28 * scale, 0.62 * scale, 14, 0, 0.31 * scale, 0, M.planterPot);
    addCyl(pg, 0.06 * scale, 0.08 * scale, 0.9 * scale, 8, 0, 0.88 * scale, 0, M.oakDark);

    const leafGeo1 = trackGeo(new THREE.IcosahedronGeometry(0.46 * scale, 1));
    const l1 = new THREE.Mesh(leafGeo1, M.foliage);
    l1.position.set(0, 1.38 * scale, 0);
    l1.scale.set(1.05, 0.92, 1.05);
    pg.add(l1);

    const leafGeo2 = trackGeo(new THREE.IcosahedronGeometry(0.32 * scale, 1));
    const l2 = new THREE.Mesh(leafGeo2, M.foliageLight);
    l2.position.set(0.24 * scale, 1.62 * scale, 0.16 * scale);
    pg.add(l2);

    const l3 = new THREE.Mesh(leafGeo2, M.foliageLight);
    l3.position.set(-0.22 * scale, 1.54 * scale, -0.14 * scale);
    pg.add(l3);

    decorGroup.add(pg);
    circleObstacles.push({ x, z, r: 0.44 * scale });
  }

  function addLoungeSofa(x, z, yaw = 0, sitConfig = null) {
    const sg = new THREE.Group();
    sg.position.set(x, 0, z);
    sg.rotation.y = yaw;
    // Sleek oak plinth + plush warm cream cushions
    addBox(sg, 2.8, 0.16, 1.02, 0, 0.18, 0, M.oak);
    addBox(sg, 2.74, 0.28, 0.94, 0, 0.4, 0.02, M.sofaFabric);
    addBox(sg, 2.74, 0.52, 0.22, 0, 0.72, -0.36, M.sofaFabric);
    addBox(sg, 0.2, 0.42, 0.96, -1.28, 0.56, 0, M.sofaFabric);
    addBox(sg, 0.2, 0.42, 0.96, 1.28, 0.56, 0, M.sofaFabric);
    decorGroup.add(sg);

    const isZ = Math.abs(Math.sin(yaw)) > 0.7;
    boxObstacles.push({
      minX: x - (isZ ? 0.56 : 1.44),
      maxX: x + (isZ ? 0.56 : 1.44),
      minZ: z - (isZ ? 1.44 : 0.56),
      maxZ: z + (isZ ? 1.44 : 0.56),
    });

    if (sitConfig) {
      const seatOffsets = Array.isArray(sitConfig.offsets) ? sitConfig.offsets : [-0.66, 0.66];
      const fwdX = Math.sin(yaw);
      const fwdZ = Math.cos(yaw);
      const rightX = Math.cos(yaw);
      const rightZ = -Math.sin(yaw);
      const sitYaw = yaw + Math.PI;
      seatOffsets.forEach((lx, idx) => {
        const sx = x + rightX * lx + fwdX * 0.06;
        const sz = z + rightZ * lx + fwdZ * 0.06;
        const standX = x + rightX * lx + fwdX * 0.84;
        const standZ = z + rightZ * lx + fwdZ * 0.84;
        const seatId = `${sitConfig.idPrefix || "sofa"}-${idx + 1}`;
        const seatHotspot = {
          id: seatId,
          kind: "sit",
          x: sx,
          y: 0.9,
          z: sz,
          label: sitConfig.label || "Sentarse en el sofá",
          seatTarget: {
            id: `${id}:${seatId}`,
            label: sitConfig.label || "Sentarse en el sofá",
            isInterior: true,
            x: sx,
            y: 0.44,
            z: sz,
            yaw: sitYaw,
            standX,
            standZ,
          },
        };
        hotspots.push(seatHotspot);
        if (idx === 0) {
          sg.userData.interiorInteraction = seatHotspot;
        }
      });
    }
  }

  function addCoffeeTable(x, z) {
    addBox(decorGroup, 1.6, 0.08, 0.9, x, 0.42, z, M.oak, { collide: true, pad: 0.06 });
    for (const [lx, lz] of [
      [-0.65, -0.34],
      [0.65, -0.34],
      [-0.65, 0.34],
      [0.65, 0.34],
    ]) {
      addCyl(decorGroup, 0.03, 0.03, 0.4, 8, x + lx, 0.2, z + lz, M.mullion);
    }
  }

  function addChair(parent, x, z, yaw = 0, sitSpec = null) {
    const cg = new THREE.Group();
    cg.position.set(x, 0, z);
    cg.rotation.y = yaw;

    // Modern ergonomic light-office swivel chair
    addCyl(cg, 0.04, 0.26, 0.08, 10, 0, 0.04, 0, M.chrome);
    addCyl(cg, 0.035, 0.035, 0.42, 8, 0, 0.26, 0, M.chrome);
    addBox(cg, 0.56, 0.09, 0.54, 0, 0.48, 0, M.chairSeat);
    addBox(cg, 0.52, 0.54, 0.08, 0, 0.78, -0.24, M.chairSeat);
    addBox(cg, 0.06, 0.22, 0.38, -0.27, 0.62, -0.02, M.mullion);
    addBox(cg, 0.06, 0.22, 0.38, 0.27, 0.62, -0.02, M.mullion);
    parent.add(cg);

    let seatHotspot = null;
    if (sitSpec) {
      seatHotspot = {
        id: sitSpec.id,
        kind: "sit",
        x,
        y: 0.95,
        z,
        label: sitSpec.label,
        seatTarget: {
          id: `${id}:${sitSpec.id}`,
          label: sitSpec.label,
          isInterior: true,
          x,
          y: 0.46,
          z,
          yaw: sitSpec.sitYaw,
          standX: sitSpec.standX,
          standZ: sitSpec.standZ,
          officeId: id,
          deskId: sitSpec.slot ? `${id}-desk-${sitSpec.slot}` : null,
          isWorkDesk: Boolean(sitSpec.slot),
          deskSlot: sitSpec.slot || null,
          deskLabel: sitSpec.deskLabel || null,
          sectorLabel: profile.name,
          assignedUid: sitSpec.assignedUid || null,
          assignedName: sitSpec.assignedName || null,
        },
      };
      hotspots.push(seatHotspot);
      cg.userData.interiorInteraction = seatHotspot;
    }
    return seatHotspot;
  }

  function addWorkDesk(x, z, facingYaw, slot, deskTitle, assignedName, assignedUid) {
    const dg = new THREE.Group();
    dg.position.set(x, 0, z);
    dg.rotation.y = facingYaw;

    // Clean Scandinavian oak + matte-white desk (2.2m × 0.95m)
    addBox(dg, 2.25, 0.07, 0.98, 0, 0.78, 0, M.whiteMatte);
    addBox(dg, 2.27, 0.03, 1.0, 0, 0.74, 0, M.oak);
    // Sleek angled oak legs
    for (const [lx, lz] of [
      [-0.98, -0.38],
      [0.98, -0.38],
      [-0.98, 0.38],
      [0.98, 0.38],
    ]) {
      addBox(dg, 0.08, 0.73, 0.08, lx, 0.365, lz, M.oakDark);
    }

    // Slim modern widescreen display + aluminum stand + keyboard + desk accent lamp
    addBox(dg, 0.14, 0.28, 0.08, 0, 0.95, -0.22, M.chrome);
    addBox(dg, 0.34, 0.03, 0.2, 0, 0.825, -0.22, M.chrome);
    addBox(dg, 0.96, 0.54, 0.045, 0, 1.18, -0.2, M.mullion);
    addBox(dg, 0.9, 0.48, 0.015, 0, 1.18, -0.172, M.monitorScreen);
    addBox(dg, 0.46, 0.025, 0.16, 0, 0.825, 0.14, M.mullion);
    addBox(dg, 0.09, 0.025, 0.13, 0.34, 0.825, 0.14, M.mullion);
    // Tiny potted succulent on desk corner
    addCyl(dg, 0.07, 0.06, 0.12, 8, -0.82, 0.87, -0.22, M.planterPot);
    addCyl(dg, 0.08, 0.05, 0.1, 8, -0.82, 0.97, -0.22, M.foliageLight);

    decorGroup.add(dg);

    // Desk collision footprint (oriented)
    const sinY = Math.sin(facingYaw);
    const cosY = Math.cos(facingYaw);
    const rotZ = Math.abs(sinY) > 0.7;
    boxObstacles.push({
      minX: x - (rotZ ? 0.56 : 1.18),
      maxX: x + (rotZ ? 0.56 : 1.18),
      minZ: z - (rotZ ? 1.18 : 0.56),
      maxZ: z + (rotZ ? 1.18 : 0.56),
    });

    // Ergonomic chair positioned cleanly in front (+localZ) of desk, facing the monitor
    const chairDist = 0.82;
    const chairX = x + sinY * chairDist;
    const chairZ = z + cosY * chairDist;
    const standDist = 1.48;
    const standX = x + sinY * standDist;
    const standZ = z + cosY * standDist;
    const sitYaw = facingYaw; // avatar faces -localZ (toward monitor)

    const deskLabel = assignedName ? `${deskTitle} (${assignedName})` : deskTitle;
    const deskHotspot = addChair(decorGroup, chairX, chairZ, facingYaw + Math.PI, {
      id: `desk-slot-${slot}`,
      label: `Sentarse en PC · ${deskLabel}`,
      sitYaw,
      standX,
      standZ,
      slot,
      deskLabel: deskTitle,
      assignedUid,
      assignedName,
    });
    if (deskHotspot) {
      dg.userData.interiorInteraction = deskHotspot;
    }
  }

  // ── 6. Furnish RECEPCIÓN (z ∈ [+9.6, +16.6]) ────────────────────────────
  // Sculptural Reception Counter positioned cleanly on the West side (x = -6.0, z = 11.45)
  // keeping the entire 6.2m central promenade (x ∈ [-3.1, +3.1]) 100% open to the offices!
  const receptionCounterGroup = new THREE.Group();
  decorGroup.add(receptionCounterGroup);
  addBox(receptionCounterGroup, 4.2, 1.08, 1.05, -6.0, 0.54, 11.45, M.whiteMatte, { collide: true, pad: 0.08 });
  addBox(receptionCounterGroup, 4.36, 0.1, 1.18, -6.0, 1.12, 11.45, M.oak);
  addBox(receptionCounterGroup, 3.9, 0.08, 0.08, -6.0, 0.14, 11.98, M.accent);
  // Reception slim display
  addBox(receptionCounterGroup, 0.68, 0.42, 0.04, -4.7, 1.44, 11.3, M.mullion);
  addBox(receptionCounterGroup, 0.62, 0.36, 0.02, -4.7, 1.44, 11.27, M.monitorScreen);

  // Reception West Lounge (spacious 2.4m aisle between reception counter and lounge)
  addBox(floorGroup, 5.4, 0.02, 4.9, -13.2, 0.015, 13.35, M.rug);
  addLoungeSofa(-13.2, 11.45, 0, {
    idPrefix: "rec-west-north",
    label: "Sentarse en el sofá de recepción",
  });
  addLoungeSofa(-13.2, 15.25, Math.PI, {
    idPrefix: "rec-west-south",
    label: "Sentarse en el sofá de recepción",
  });
  addCoffeeTable(-13.2, 13.35);

  // Reception East Lounge (generous wide-open east lobby + all sofas sittable!)
  addBox(floorGroup, 6.0, 0.02, 4.9, 11.6, 0.015, 13.35, M.rug);
  addLoungeSofa(11.6, 11.45, 0, {
    idPrefix: "rec-east-north",
    label: "Sentarse en el sofá de recepción",
  });
  addLoungeSofa(11.6, 15.25, Math.PI, {
    idPrefix: "rec-east-south",
    label: "Sentarse en el sofá de recepción",
  });
  addCoffeeTable(11.6, 13.35);

  // Reception Potted Greenery (framing walls cleanly without ever obstructing walkways)
  addIndoorPlant(-8.8, 10.45, 1.12);
  addIndoorPlant(5.2, 10.45, 1.15);
  addIndoorPlant(-16.4, 15.6, 1.2);
  addIndoorPlant(16.4, 15.6, 1.2);

  // ── 7. Furnish SALA 1 (NW) & SALA 2 (NE) + Optional SALA 4 Task Desks ───
  // 12 spacious well-spaced workstation slots across Sala 1 (NW), Sala 2 (NE), and Sala 4 (SE)
  const deskSlotSpecs = [
    // Sala 1 — NW Workspace (Slots 1, 2, 3, 7, 8)
    { slot: 1, x: -13.6, z: -13.2, yaw: 0 },
    { slot: 2, x: -7.8, z: -13.2, yaw: 0 },
    { slot: 3, x: -13.6, z: -6.4, yaw: 0 },
    // Sala 2 — NE Workspace / Lab (Slots 4, 5, 6, 9, 10)
    { slot: 4, x: 7.8, z: -13.2, yaw: 0 },
    { slot: 5, x: 13.6, z: -13.2, yaw: 0 },
    { slot: 6, x: 13.6, z: -6.4, yaw: 0 },
    // Extended capacity (Admin deskCount 7–12)
    { slot: 7, x: -7.8, z: -6.4, yaw: 0 },
    { slot: 8, x: -13.6, z: -9.8, yaw: Math.PI * 0.5 },
    { slot: 9, x: 7.8, z: -6.4, yaw: 0 },
    { slot: 10, x: 13.6, z: -9.8, yaw: -Math.PI * 0.5 },
    // Sala 4 Focus Desks (Slots 11–12)
    { slot: 11, x: 14.2, z: 3.4, yaw: 0 },
    { slot: 12, x: 9.2, z: 3.4, yaw: 0 },
  ];

  for (let i = 0; i < deskCount && i < deskSlotSpecs.length; i++) {
    const sp = deskSlotSpecs[i];
    const cfg = deskMap.get(sp.slot);
    const deskTitle = cfg?.label ? String(cfg.label) : `Puesto ${sp.slot}`;
    const assignedName = cfg?.assignedName ? String(cfg.assignedName) : "";
    const assignedUid = cfg?.assignedUid ? String(cfg.assignedUid) : "";
    addWorkDesk(sp.x, sp.z, sp.yaw, sp.slot, deskTitle, assignedName, assignedUid);
  }

  // Sala 1 & Sala 2 Wall Display Whiteboards + Corner Plants
  const stationScreenInteraction = {
    id: `${id}-station-screen`,
    kind: "station_panel",
    buildingId: id,
    stationId: null,
    label: `Abrir panel de ${profile.name}`,
    keyHint: "E",
  };
  const screenTex1 = trackTex(
    makeScreenTexture(
      profile.rooms[1].name,
      ["Sprint semanal activo", "Diseño & entregables", "Revisión con equipo"],
      profile.accentHex,
    ),
  );
  const screenMat1 = trackMat(new THREE.MeshStandardMaterial({ map: screenTex1, roughness: 0.3 }));
  const wb1Frame = addBox(wallGroups.west, 0.1, 2.0, 3.6, -HALF_X + 0.24, 2.3, -9.2, M.mullion);
  const wb1 = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(3.4, 1.82)), screenMat1);
  wb1.position.set(-HALF_X + 0.31, 2.3, -9.2);
  wb1.rotation.y = Math.PI * 0.5;
  wb1.userData.interiorInteraction = stationScreenInteraction;
  wb1Frame.userData.interiorInteraction = stationScreenInteraction;
  wallGroups.west.add(wb1);

  const screenTex2 = trackTex(
    makeScreenTexture(
      profile.rooms[2].name,
      ["Métricas en directo", "Arquitectura & QA", "Estado: Operativo"],
      profile.accentHex,
    ),
  );
  const screenMat2 = trackMat(new THREE.MeshStandardMaterial({ map: screenTex2, roughness: 0.3 }));
  const wb2Frame = addBox(wallGroups.east, 0.1, 2.0, 3.6, HALF_X - 0.24, 2.3, -9.2, M.mullion);
  const wb2 = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(3.4, 1.82)), screenMat2);
  wb2.position.set(HALF_X - 0.31, 2.3, -9.2);
  wb2.rotation.y = -Math.PI * 0.5;
  wb2.userData.interiorInteraction = stationScreenInteraction;
  wb2Frame.userData.interiorInteraction = stationScreenInteraction;
  wallGroups.east.add(wb2);

  addIndoorPlant(-16.4, -15.4, 1.12);
  addIndoorPlant(-4.4, -15.4, 1.0);
  addIndoorPlant(16.4, -15.4, 1.12);
  addIndoorPlant(4.4, -15.4, 1.0);

  // ── 8. Furnish SALA 3 (SW — Sala de Reuniones / Boardroom) ──────────────
  // Large sleek oak conference table centered at (-10.4, 5.6)
  const boardTableGroup = new THREE.Group();
  decorGroup.add(boardTableGroup);
  addBox(boardTableGroup, 5.6, 0.1, 2.15, -10.4, 0.78, 5.6, M.oak, { collide: true, pad: 0.08 });
  addBox(boardTableGroup, 4.2, 0.72, 0.55, -10.4, 0.37, 5.6, M.whiteMatte);
  // Subtle table centerpiece console
  addBox(boardTableGroup, 1.2, 0.04, 0.34, -10.4, 0.85, 5.6, M.mullion);

  // 6 ergonomic conference chairs around the boardroom table (all sittable!)
  const boardSeats = [
    { id: "meet-1", x: -12.1, z: 4.05, yaw: 0, sitYaw: Math.PI, standX: -12.1, standZ: 3.15 },
    { id: "meet-2", x: -10.4, z: 4.05, yaw: 0, sitYaw: Math.PI, standX: -10.4, standZ: 3.15 },
    { id: "meet-3", x: -8.7, z: 4.05, yaw: 0, sitYaw: Math.PI, standX: -8.7, standZ: 3.15 },
    { id: "meet-4", x: -12.1, z: 7.15, yaw: Math.PI, sitYaw: 0, standX: -12.1, standZ: 8.05 },
    { id: "meet-5", x: -10.4, z: 7.15, yaw: Math.PI, sitYaw: 0, standX: -10.4, standZ: 8.05 },
    { id: "meet-6", x: -8.7, z: 7.15, yaw: Math.PI, sitYaw: 0, standX: -8.7, standZ: 8.05 },
  ];
  let firstBoardSeatHotspot = null;
  for (const bs of boardSeats) {
    const hs = addChair(decorGroup, bs.x, bs.z, bs.yaw, {
      id: bs.id,
      label: "Sentarse en Sala de Reuniones",
      sitYaw: bs.sitYaw,
      standX: bs.standX,
      standZ: bs.standZ,
    });
    if (!firstBoardSeatHotspot) firstBoardSeatHotspot = hs;
  }
  if (firstBoardSeatHotspot) {
    boardTableGroup.userData.interiorInteraction = firstBoardSeatHotspot;
  }

  // Boardroom presentation screen on West Wall
  const screenTex3 = trackTex(
    makeScreenTexture(
      `REUNIONES · ${profile.code}`,
      ["Agenda del día", "Presentación de equipo", "Voz activa por sala"],
      profile.accentHex,
    ),
  );
  const screenMat3 = trackMat(new THREE.MeshStandardMaterial({ map: screenTex3, roughness: 0.28 }));
  const wb3Frame = addBox(wallGroups.west, 0.1, 2.05, 3.8, -HALF_X + 0.24, 2.35, 5.6, M.mullion);
  const wb3 = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(3.6, 1.88)), screenMat3);
  wb3.position.set(-HALF_X + 0.31, 2.35, 5.6);
  wb3.rotation.y = Math.PI * 0.5;
  wb3.userData.interiorInteraction = stationScreenInteraction;
  wb3Frame.userData.interiorInteraction = stationScreenInteraction;
  wallGroups.west.add(wb3);
  addIndoorPlant(-16.2, 2.9, 1.05);
  addIndoorPlant(-16.2, 8.3, 1.05);

  // ── 9. Furnish SALA 4 (SE — Sala Focus & Lounge / Coffee Bar) ───────────
  addBox(floorGroup, 6.4, 0.02, 4.4, 10.6, 0.015, 6.4, M.rug);
  addLoungeSofa(10.6, 7.85, Math.PI, {
    idPrefix: "sala4-lounge",
    label: "Sentarse en el sofá del Lounge",
    offsets: [0.66], // Left side facing -Z is x = 9.94 (right side x = 11.26 hosts seated NPC)
  });
  addCoffeeTable(10.6, 6.0);

  // Sleek Coffee Bar Counter along East Wall of Sala 4
  addBox(decorGroup, 0.95, 0.98, 4.2, 16.5, 0.49, 5.8, M.whiteMatte, { collide: true, pad: 0.06 });
  addBox(decorGroup, 1.02, 0.08, 4.3, 16.5, 1.02, 5.8, M.oak);
  // Espresso machine & cups on coffee bar
  addBox(decorGroup, 0.46, 0.48, 0.58, 16.45, 1.3, 5.2, M.mullion);
  addBox(decorGroup, 0.32, 0.18, 0.42, 16.45, 1.15, 6.4, M.chrome);
  addIndoorPlant(4.6, 8.2, 1.08);
  addIndoorPlant(16.2, 2.7, 1.0);

  // ── 10. Living Interactive NPCs (Reception + Roaming Host + Seated Lounge Colleague) ──
  const INTERIOR_BANTER = [
    ["¿Todo listo para la reunión de Sala 3?", "Sí, acabo de revisar las notas."],
    ["¿Qué tal va la mañana en la oficina?", "Súper tranquila, avanzando muy bien."],
    ["¿Te apetece luego un café en el lounge?", "¡Claro! En cuanto termine esta revisión."],
    ["Los puestos de Sala 1 y 2 están impecables.", "Genial, así el equipo entra directo a trabajar."],
  ];
  let interiorBanterIdx = 0;

  function addLivingInteriorNpc(spec) {
    const rig = buildCharacterAvatarRig(spec.outfit);
    const startY = Number(spec.y) || 0;
    rig.root.position.set(spec.x, startY, spec.z);
    rig.root.rotation.y = spec.yaw;
    group.add(rig.root);

    const plate = makeNpcNameplateSprite(spec.name, { seated: Boolean(spec.seated) });
    rig.root.add(plate.sprite);
    disposableTexs.push(plate.tex);
    disposableMats.push(plate.mat);

    const npcData = {
      id: spec.id,
      name: spec.name,
      role: spec.role,
      location: "interior",
      buildingId: id,
      buildingName: profile.name,
      activity: spec.activityLabel || "trabajando en la oficina",
      introBubbles: spec.introBubbles || [spec.greeting || "¡Hola!"],
      greeting: spec.greeting,
      roomDestinations: profile.rooms,
    };

    rig.root.traverse((obj) => {
      if (obj.isMesh) {
        obj.userData.npcData = npcData;
      }
    });

    const waypoints = Array.isArray(spec.waypoints) && spec.waypoints.length >= 2 ? spec.waypoints : null;
    const activities = Array.isArray(spec.activities) && spec.activities.length ? spec.activities : ["idle"];

    const npcState = {
      id: spec.id,
      rig,
      nameSprite: plate.sprite,
      baseYaw: spec.yaw,
      currentYaw: spec.yaw,
      x: spec.x,
      y: startY,
      z: spec.z,
      seated: Boolean(spec.seated),
      waypoints,
      wpIndex: 0,
      pauseTimer: waypoints ? 4.5 + Math.random() * 4 : 0,
      activities,
      actIndex: 0,
      actTimer: 7 + Math.random() * 6,
      waveTimer: 0,
      talkLockTimer: 0,
      peerChatTimer: 0,
      peerChatCooldown: 10 + Math.random() * 12,
      peerChatPartner: null,
      peerReplyDelay: 0,
      peerReplyText: "",
      currentLookAt: null,
      currentStopAct: null,
      npcData,
      triggerWave() {
        this.waveTimer = 1.65;
        this.talkLockTimer = 6.0;
        this.peerChatTimer = 0;
        this.peerChatPartner = null;
      },
    };
    npcs.push(npcState);

    if (!waypoints && !spec.seated) {
      circleObstacles.push({ x: spec.x, z: spec.z, r: 0.55 });
    }

    const hs = {
      id: `npc-${spec.id}`,
      kind: "talk_npc",
      x: spec.x,
      y: startY + 1.35,
      z: spec.z,
      label: `Hablar con ${spec.name}`,
      npc: npcData,
      onTrigger: () => npcState.triggerWave(),
    };
    hotspots.push(hs);
    if (String(spec.id || "").endsWith("-rec")) {
      receptionCounterGroup.userData.interiorInteraction = hs;
    }

    animHooks.push((t, dt, playerLocal) => {
      if (npcState.waveTimer > 0) npcState.waveTimer = Math.max(0, npcState.waveTimer - dt);
      if (npcState.talkLockTimer > 0) npcState.talkLockTimer = Math.max(0, npcState.talkLockTimer - dt);
      if (npcState.peerChatCooldown > 0) npcState.peerChatCooldown = Math.max(0, npcState.peerChatCooldown - dt);
      if (npcState.peerChatTimer > 0) {
        npcState.peerChatTimer = Math.max(0, npcState.peerChatTimer - dt);
        if (npcState.peerReplyDelay > 0) {
          npcState.peerReplyDelay -= dt;
          if (npcState.peerReplyDelay <= 0 && npcState.peerReplyText) {
            rig.showSpeechBubble?.(npcState.peerReplyText, 3.3);
            npcState.peerReplyText = "";
          }
        }
        if (npcState.peerChatTimer <= 0) {
          npcState.peerChatPartner = null;
        }
      }

      let playerNear = false;
      let yawToPlayer = npcState.baseYaw;
      if (playerLocal && Number.isFinite(playerLocal.x) && Number.isFinite(playerLocal.z)) {
        const dx = playerLocal.x - npcState.x;
        const dz = playerLocal.z - npcState.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 4.5 && dist > 0.25) {
          playerNear = true;
          yawToPlayer = Math.atan2(dx, dz);
        }
      }

      // Organic NPC-to-NPC conversation when roaming coordinator passes near another NPC
      if (
        npcState.waypoints &&
        !playerNear &&
        npcState.talkLockTimer <= 0 &&
        npcState.peerChatTimer <= 0 &&
        npcState.peerChatCooldown <= 0
      ) {
        for (const other of npcs) {
          if (other === npcState || other.peerChatTimer > 0 || other.talkLockTimer > 0) continue;
          const d = Math.hypot(other.x - npcState.x, other.z - npcState.z);
          if (d < 4.2 && d > 0.6) {
            const pair = INTERIOR_BANTER[interiorBanterIdx % INTERIOR_BANTER.length];
            interiorBanterIdx += 1;
            npcState.peerChatTimer = 5.6;
            npcState.peerChatCooldown = 26;
            npcState.peerChatPartner = other;
            other.peerChatTimer = 5.6;
            other.peerChatCooldown = 26;
            other.peerChatPartner = npcState;
            rig.showSpeechBubble?.(pair[0], 3.1);
            other.peerReplyDelay = 2.1;
            other.peerReplyText = pair[1];
            break;
          }
        }
      }

      let isMoving = false;
      let desiredYaw = npcState.baseYaw;

      if (npcState.peerChatTimer > 0 && npcState.peerChatPartner) {
        if (!npcState.seated) {
          desiredYaw = Math.atan2(npcState.peerChatPartner.x - npcState.x, npcState.peerChatPartner.z - npcState.z);
        }
      } else if (npcState.waypoints && !playerNear && npcState.talkLockTimer <= 0) {
        if (npcState.pauseTimer > 0) {
          npcState.pauseTimer -= dt;
          if (npcState.currentLookAt) {
            desiredYaw = Math.atan2(npcState.currentLookAt.x - npcState.x, npcState.currentLookAt.z - npcState.z);
          }
        } else {
          const targetWp = npcState.waypoints[npcState.wpIndex];
          const dx = targetWp.x - npcState.x;
          const dz = targetWp.z - npcState.z;
          const dist = Math.hypot(dx, dz);
          if (dist < 0.24) {
            npcState.currentLookAt = targetWp.lookAt || null;
            npcState.currentStopAct = targetWp.act || null;
            npcState.wpIndex = (npcState.wpIndex + 1) % npcState.waypoints.length;
            npcState.pauseTimer = 5.2 + (npcState.wpIndex % 3) * 2.2;
            npcState.actIndex = (npcState.actIndex + 1) % npcState.activities.length;
          } else {
            const stepDist = Math.min(dist, dt * 1.55);
            npcState.x += (dx / dist) * stepDist;
            npcState.z += (dz / dist) * stepDist;
            rig.root.position.set(npcState.x, npcState.y, npcState.z);
            hs.x = npcState.x;
            hs.z = npcState.z;
            desiredYaw = Math.atan2(dx, dz);
            isMoving = true;
          }
        }
      } else {
        npcState.actTimer -= dt;
        if (npcState.actTimer <= 0) {
          npcState.actTimer = 8.5 + Math.abs(Math.sin(t + npcState.x)) * 6;
          npcState.actIndex = (npcState.actIndex + 1) % npcState.activities.length;
        }
      }

      if (playerNear && !npcState.seated) {
        desiredYaw = yawToPlayer;
      }

      let diff = desiredYaw - npcState.currentYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      npcState.currentYaw += diff * Math.min(1, dt * 5.0);

      let activeAnim = npcState.currentStopAct || npcState.activities[npcState.actIndex] || "idle";
      if (isMoving) {
        activeAnim = "walk";
      } else if (npcState.waveTimer > 0) {
        activeAnim = npcState.seated ? "sit" : "wave";
      } else if (npcState.peerChatTimer > 0) {
        activeAnim = npcState.seated ? "sit_talk" : "talk";
      } else if (playerNear && !npcState.seated) {
        activeAnim = "idle";
      }

      rig.applyPose({
        dt,
        t,
        yaw: npcState.currentYaw - Math.PI,
        speed: isMoving ? 2.4 : 0,
        anim: activeAnim,
        waveTimer: npcState.waveTimer,
        snapYaw: true,
      });
      rig.stepSpeechBubble?.(dt);
    });
  }

  // NPC 1: Fixed Recepcionista working behind the Reception counter (west side, central corridor wide open!)
  addLivingInteriorNpc({
    ...profile.npcs.reception,
    x: -6.0,
    z: 10.35,
    yaw: 0,
    activities: ["work", "phone", "idle"],
    activityLabel: "atendiendo la recepción",
    introBubbles: [
      `¡Hola! Te doy la bienvenida a la recepción de ${profile.name}.`,
      `Este edificio tiene 4 salas amplias: ${profile.rooms[1].name}, ${profile.rooms[2].name}, ${profile.rooms[3].name} y ${profile.rooms[4].name}.`,
      "Me encargo de coordinar visitas, salas y accesos del edificio. También puedes sentarte en los sofás de recepción si lo prefieres.",
    ],
  });

  // NPC 2: Roaming Workspace Coordinator touring the full corridor, reception & room entrances
  addLivingInteriorNpc({
    ...profile.npcs.work,
    x: -1.4,
    z: -6.5,
    yaw: 0.45,
    waypoints: [
      { x: -1.6, z: -9.4, lookAt: { x: -12, z: -9.2 }, act: "admire" },
      { x: 1.6, z: -9.2, lookAt: { x: 12, z: -9.2 }, act: "read" },
      { x: 1.4, z: -0.2, act: "phone" },
      { x: 5.6, z: 5.5, lookAt: { x: 11.4, z: 7.25 }, act: "admire" },
      { x: -2.6, z: 12.2, lookAt: { x: -6.0, z: 10.35 }, act: "phone" },
      { x: -1.6, z: 5.5, lookAt: { x: -10.4, z: 5.6 }, act: "read" },
    ],
    activities: ["phone", "read", "admire"],
    activityLabel: "recorriendo las salas y revisando pantallas",
    introBubbles: [
      `¡Buenas! Estoy recorriendo ${profile.rooms[1].name}, ${profile.rooms[2].name} y el pasillo central.`,
      "Puedes acercarte a cualquier escritorio o sofá y pulsar E para sentarte y abrir tu panel de trabajo.",
      `Conozco bien los proyectos de ${profile.name}. ¿Tienes alguna pregunta sobre esta división?`,
    ],
  });

  // NPC 3: Seated Colleague relaxing & reading on the Sala 4 Lounge sofa
  addLivingInteriorNpc({
    ...profile.npcs.lounge,
    x: 11.26,
    y: 0.22,
    z: 7.72,
    yaw: Math.PI,
    seated: true,
    activities: ["sit_read", "sit_phone", "sit_coffee"],
    activityLabel: "leyendo en el sofá del lounge",
    introBubbles: [
      `¡Ey! Qué bien verte por ${profile.rooms[4].name}. Aquí desconectamos con un café o leemos notas de proyecto.`,
      `Justo al otro lado del pasillo tienes ${profile.rooms[3].name} y dentro de la oficina el chat y voz son privados para el equipo.`,
      "Si quieres preguntarme cómo trabajamos aquí o dónde encontrar a otro equipo del campus, dime.",
    ],
  });

  // ── 11. Balanced Crisp Daylight Office Lighting Rig (Zero Glare) ─────────
  const roomHemi = new THREE.HemisphereLight(0xf8fafc, 0xcbd5e1, 0.72);
  roomHemi.position.set(0, WALL_H + 3, 0);
  group.add(roomHemi);

  const ceilingLights = [
    new THREE.PointLight(0xfffdf8, 4.2, 26, 1.5), // Reception
    new THREE.PointLight(0xf8fbff, 4.0, 26, 1.5), // Sala 1 NW
    new THREE.PointLight(0xf8fbff, 4.0, 26, 1.5), // Sala 2 NE
    new THREE.PointLight(0xfffaf2, 3.8, 24, 1.5), // Sala 3 SW
    new THREE.PointLight(0xfffaf2, 3.8, 24, 1.5), // Sala 4 SE
  ];
  const clCoords = [
    [0, 4.5, 12.8],
    [-10.2, 4.5, -9.0],
    [10.2, 4.5, -9.0],
    [-10.2, 4.5, 5.6],
    [10.2, 4.5, 5.6],
  ];
  ceilingLights.forEach((lt, idx) => {
    lt.position.set(clCoords[idx][0], clCoords[idx][1], clCoords[idx][2]);
    group.add(lt);
  });

  // ── 12. Dynamic Overhead Cutaway (Clear Architectural Floorplan in Pan View) ──
  function setOverheadCutaway(enabled, camAz = 0) {
    if (!enabled) {
      wallGroups.north.visible = true;
      wallGroups.south.visible = true;
      wallGroups.east.visible = true;
      wallGroups.west.visible = true;
      wallGroups.ceiling.visible = true;
      for (const gp of glassPanelsForCutaway) gp.visible = true;
      return;
    }
    wallGroups.ceiling.visible = false;
    const vx = Math.sin(camAz);
    const vz = Math.cos(camAz);
    wallGroups.south.visible = vz <= 0.15;
    wallGroups.north.visible = vz >= -0.15;
    wallGroups.east.visible = vx <= 0.15;
    wallGroups.west.visible = vx >= -0.15;
    // Keep sleek low knee walls visible while hiding tall glass tops in overhead Pan so all 4 rooms are ultra-clear!
    for (const gp of glassPanelsForCutaway) gp.visible = false;
  }

  let pulseEnergy = 0;
  function triggerKineticPulse(strength = 1.0) {
    pulseEnergy = Math.min(2.0, pulseEnergy + Math.max(0.3, Number(strength) || 1.0));
  }

  function step(dt, t, playerLocal = null) {
    if (pulseEnergy > 0.001) {
      pulseEnergy = Math.max(0, pulseEnergy - dt * 2.2);
    }
    for (let i = 0; i < animHooks.length; i++) {
      animHooks[i](t, dt, playerLocal);
    }
  }

  function dispose() {
    for (const g of disposableGeos) g.dispose?.();
    for (const m of disposableMats) m.dispose?.();
    for (const t of disposableTexs) t.dispose?.();
    for (const n of npcs) {
      n.rig?.root?.traverse?.((o) => {
        if (o.isMesh) {
          o.geometry?.dispose?.();
        }
      });
    }
  }

  return {
    roomId: id,
    theme: "vaxur_modern_office",
    walkHalfX: WALK_HALF_X,
    walkHalfZ: WALK_HALF_Z,
    exitDoorZ: HALF_Z - 0.55,
    spawnZ: 14.2,
    ceilingY: WALL_H,
    rooms: profile.rooms,
    npcs,
    group,
    boxObstacles,
    circleObstacles,
    hotspots,
    setOverheadCutaway,
    triggerKineticPulse,
    step,
    dispose,
  };
}
