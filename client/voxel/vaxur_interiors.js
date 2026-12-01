// VAXUR LAND — Bespoke Spacious 3D Micro-Voxel Executive Offices for the 4 Central Pillars:
//   1. Vaxur Studio  (4 sectors + 6 collaborative work desks)
//   2. Vaxur AI      (Neural Tensor Core + 3 AI stations + 6 research desks)
//   3. Vaxur Innova  (Toroidal Accelerator + 3 lab stations + 6 R&D desks)
//   4. Vaxur Numbers (Holographic Market Deck + 3 quant stations + 6 quant desks)

import * as THREE from "three";
import { Vox, buildVoxelMesh } from "./vox.js";
import { getCampusSectionConfig } from "../campus_config.js";

export const VAXUR_PILLAR_IDS = new Set([
  "c-vaxur-studio",
  "c-vaxur-ai",
  "c-vaxur-innova",
  "c-vaxur-numbers",
]);

export function isVaxurPillarId(id) {
  return VAXUR_PILLAR_IDS.has(String(id || ""));
}

const ROOM_VOX_SCALE = 0.16;
const FINE_VOX_SCALE = 0.08;
const ROOM_HALF = 58; // 116 voxels * 0.16m = 18.56m x 18.56m spacious office hall
const ROOM_CEIL_Y = 40; // 6.4m ceiling height for airy 3rd-person & 1st-person presence

const SF_FONT_STACK =
  "-apple-system, BlinkMacSystemFont, 'SF Pro Display', 'SF Pro Text', 'Helvetica Neue', sans-serif";

/**
 * Generates crisp procedural 3D architectural signage plaques with Apple SF typography.
 */
function makeWallSignMesh(
  { title, subtitle = "", accent = "#00e599", bg = "#0b120f", fg = "#f6f8fa" },
  width = 2.6,
  height = 0.72,
) {
  const canvas = document.createElement("canvas");
  canvas.width = 640;
  canvas.height = 176;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 640, 176);

  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, 640, 9);

  ctx.strokeStyle = "rgba(255,255,255,0.12)";
  ctx.lineWidth = 3;
  ctx.strokeRect(2, 2, 636, 172);

  ctx.fillStyle = fg;
  ctx.font = `700 44px ${SF_FONT_STACK}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(title, 320, subtitle ? 68 : 92);

  if (subtitle) {
    ctx.fillStyle = accent;
    ctx.font = `600 22px ${SF_FONT_STACK}`;
    ctx.fillText(subtitle, 320, 128);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;

  const geo = new THREE.PlaneGeometry(width, height);
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.42,
    metalness: 0.06,
    emissive: new THREE.Color(bg),
    emissiveMap: tex,
    emissiveIntensity: 0.42,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const mesh = new THREE.Mesh(geo, mat);
  return { mesh, geo, mat, tex };
}

/**
 * Adds a gleaming voxel interactive station podium with glowing screen.
 */
function addStationConsole(vox, fineVox, gx, gz, { bodyCol, trimCol, screenCol, facing = "+z" }) {
  vox.box(gx - 3, 0, gz - 2, gx + 3, 5, gz + 2, bodyCol);
  vox.box(gx - 3, 5, gz - 2, gx + 3, 6, gz + 2, trimCol);

  const fx = gx * 2;
  const fz = gz * 2;
  if (facing === "+z" || facing === "-z") {
    const dir = facing === "+z" ? 1 : -1;
    fineVox.box(fx - 4, 12, fz - 1, fx + 4, 18, fz + 1, "#1a2220");
    fineVox.box(fx - 3, 13, fz + dir, fx + 3, 17, fz + dir + (dir > 0 ? 1 : 0), screenCol, 1.05);
    fineVox.box(fx - 3, 12, fz - dir * 2, fx + 3, 13, fz - dir, trimCol);
  } else {
    const dir = facing === "+x" ? 1 : -1;
    fineVox.box(fx - 1, 12, fz - 4, fx + 1, 18, fz + 4, "#1a2220");
    fineVox.box(fx + dir, 13, fz - 3, fx + dir + (dir > 0 ? 1 : 0), 17, fz + 3, screenCol, 1.05);
  }
}

/**
 * Adds a spacious executive work desk with dual glowing monitors, ergonomic voxel chair,
 * overhead desk plaque, collision box, and an interactive `sit` hotspot linked to GitHub/Linear.
 *
 * `facing` indicates which direction the SEATED USER looks toward the desk:
 *   "-z": chair is on +Z side, user looks toward -Z (yaw = 0)
 *   "+z": chair is on -Z side, user looks toward +Z (yaw = Math.PI)
 *   "-x": chair is on +X side, user looks toward -X (yaw = Math.PI / 2)
 *   "+x": chair is on -X side, user looks toward +X (yaw = -Math.PI / 2)
 */
function addWorkDesk({
  vox,
  fineVox,
  boxObstacles,
  hotspots,
  addSign,
  officeId,
  deskId,
  deskLabel,
  sectorLabel,
  gx,
  gz,
  facing = "-z",
  accentCol = "#00e599",
  screenCol = "#00e599",
  isUnderConstruction = false,
  assignedTopic = "",
  routePath = "",
  playChime,
}) {
  const s = ROOM_VOX_SCALE;
  const deskBody = isUnderConstruction ? "#262118" : "#121a17";
  const deskTop = isUnderConstruction ? "#332b1e" : "#1c2823";
  const chairCol = "#0e1512";
  const effAccent = isUnderConstruction ? "#f59e0b" : accentCol;
  const effScreen = isUnderConstruction ? "#d97706" : screenCol;
  const signTitle = isUnderConstruction ? `${deskLabel} · EN OBRAS` : deskLabel;
  const signSubtitle = isUnderConstruction
    ? "Sin área asignada · Configurar en Admin"
    : assignedTopic || sectorLabel;

  const isHorizontal = facing === "-z" || facing === "+z";
  const fx = gx * 2;
  const fz = gz * 2;

  let chairGx = gx;
  let chairGz = gz;
  let standGx = gx;
  let standGz = gz;
  let seatYaw = 0;

  if (isHorizontal) {
    // Desk slab: 10 wide (-5..5) x 4 deep (-2..2)
    vox.box(gx - 5, 0, gz - 2, gx - 4, 4, gz + 2, deskBody);
    vox.box(gx + 4, 0, gz - 2, gx + 5, 4, gz + 2, deskBody);
    vox.box(gx - 5, 4, gz - 2, gx + 5, 5, gz + 2, deskTop);
    vox.box(gx - 5, 4, gz + (facing === "-z" ? 2 : -2), gx + 5, 5, gz + (facing === "-z" ? 2 : -2), effAccent, isUnderConstruction ? 0.9 : 0.72);

    const screenOff = facing === "-z" ? -2 : 2;
    const keyOff = facing === "-z" ? 1 : -1;
    // Dual ultrawide monitors on fine voxel grid (or amber construction beacon when unassigned)
    fineVox.box(fx - 7, 10, fz + screenOff, fx - 1, 16, fz + screenOff + 1, "#0d1311");
    fineVox.box(fx - 6, 11, fz + screenOff + (facing === "-z" ? 1 : -1), fx - 2, 15, fz + screenOff + (facing === "-z" ? 1 : -1), effScreen, isUnderConstruction ? 0.55 : 1.05);
    fineVox.box(fx + 1, 10, fz + screenOff, fx + 7, 16, fz + screenOff + 1, "#0d1311");
    fineVox.box(fx + 2, 11, fz + screenOff + (facing === "-z" ? 1 : -1), fx + 6, 15, fz + screenOff + (facing === "-z" ? 1 : -1), effAccent, isUnderConstruction ? 0.55 : 0.95);
    // Keyboard & trackpad
    fineVox.box(fx - 3, 10, fz + keyOff, fx + 3, 11, fz + keyOff + 1, isUnderConstruction ? "#4b3e28" : "#2a3530");
    if (isUnderConstruction) {
      // Subtle amber-dark construction cones on desk corners
      fineVox.box(fx - 9, 10, fz, fx - 8, 13, fz + 1, "#f59e0b", 0.85);
      fineVox.box(fx + 8, 10, fz, fx + 9, 13, fz + 1, "#f59e0b", 0.85);
    }

    const side = facing === "-z" ? 1 : -1;
    chairGx = gx;
    chairGz = gz + side * 5;
    standGx = gx;
    standGz = gz + side * 9;
    seatYaw = facing === "-z" ? 0 : Math.PI;

    // Ergonomic chair voxel silhouette
    vox.box(chairGx - 1, 0, chairGz - 1, chairGx + 1, 2, chairGz + 1, chairCol);
    vox.box(chairGx - 2, 2, chairGz - 2, chairGx + 2, 3, chairGz + 2, "#192520");
    vox.box(chairGx - 2, 3, chairGz + side * 2, chairGx + 2, 7, chairGz + side * 2, "#141e1a");
    vox.box(chairGx - 1, 6, chairGz + side * 2, chairGx + 1, 7, chairGz + side * 2, effAccent, 0.65);

    boxObstacles.push({
      minX: (gx - 5.2) * s,
      maxX: (gx + 5.2) * s,
      minZ: (gz - 2.3) * s,
      maxZ: (gz + 2.3) * s,
    });

    addSign(
      {
        title: signTitle,
        subtitle: signSubtitle,
        accent: effAccent,
        bg: isUnderConstruction ? "#1c1509" : "#09110e",
      },
      gx * s,
      1.72,
      (gz + (facing === "-z" ? -2.2 : 2.2)) * s,
      facing === "-z" ? 0 : Math.PI,
      1.62,
      0.44,
    );
  } else {
    // Desk slab rotated 90deg: 4 wide (-2..2) x 10 deep (-5..5)
    vox.box(gx - 2, 0, gz - 5, gx + 2, 4, gz - 4, deskBody);
    vox.box(gx - 2, 0, gz + 4, gx + 2, 4, gz + 5, deskBody);
    vox.box(gx - 2, 4, gz - 5, gx + 2, 5, gz + 5, deskTop);
    vox.box(gx + (facing === "-x" ? 2 : -2), 4, gz - 5, gx + (facing === "-x" ? 2 : -2), 5, gz + 5, effAccent, isUnderConstruction ? 0.9 : 0.72);

    const screenOff = facing === "-x" ? -2 : 2;
    const keyOff = facing === "-x" ? 1 : -1;
    fineVox.box(fx + screenOff, 10, fz - 7, fx + screenOff + 1, 16, fz - 1, "#0d1311");
    fineVox.box(fx + screenOff + (facing === "-x" ? 1 : -1), 11, fz - 6, fx + screenOff + (facing === "-x" ? 1 : -1), 15, fz - 2, effScreen, isUnderConstruction ? 0.55 : 1.05);
    fineVox.box(fx + screenOff, 10, fz + 1, fx + screenOff + 1, 16, fz + 7, "#0d1311");
    fineVox.box(fx + screenOff + (facing === "-x" ? 1 : -1), 11, fz + 2, fx + screenOff + (facing === "-x" ? 1 : -1), 15, fz + 6, effAccent, isUnderConstruction ? 0.55 : 0.95);
    fineVox.box(fx + keyOff, 10, fz - 3, fx + keyOff + 1, 11, fz + 3, isUnderConstruction ? "#4b3e28" : "#2a3530");
    if (isUnderConstruction) {
      fineVox.box(fx, 10, fz - 9, fx + 1, 13, fz - 8, "#f59e0b", 0.85);
      fineVox.box(fx, 10, fz + 8, fx + 1, 13, fz + 9, "#f59e0b", 0.85);
    }

    const side = facing === "-x" ? 1 : -1;
    chairGx = gx + side * 5;
    chairGz = gz;
    standGx = gx + side * 9;
    standGz = gz;
    seatYaw = facing === "-x" ? Math.PI / 2 : -Math.PI / 2;

    vox.box(chairGx - 1, 0, chairGz - 1, chairGx + 1, 2, chairGz + 1, chairCol);
    vox.box(chairGx - 2, 2, chairGz - 2, chairGx + 2, 3, chairGz + 2, "#192520");
    vox.box(chairGx + side * 2, 3, chairGz - 2, chairGx + side * 2, 7, chairGz + 2, "#141e1a");
    vox.box(chairGx + side * 2, 6, chairGz - 1, chairGx + side * 2, 7, chairGz + 1, effAccent, 0.65);

    boxObstacles.push({
      minX: (gx - 2.3) * s,
      maxX: (gx + 2.3) * s,
      minZ: (gz - 5.2) * s,
      maxZ: (gz + 5.2) * s,
    });

    addSign(
      {
        title: signTitle,
        subtitle: signSubtitle,
        accent: effAccent,
        bg: isUnderConstruction ? "#1c1509" : "#09110e",
      },
      (gx + (facing === "-x" ? -2.2 : 2.2)) * s,
      1.72,
      gz * s,
      facing === "-x" ? Math.PI / 2 : -Math.PI / 2,
      1.62,
      0.44,
    );
  }

  hotspots.push({
    id: deskId,
    kind: "sit",
    label: isUnderConstruction
      ? `${deskLabel} · En obras`
      : `Trabajar en ${deskLabel}${assignedTopic ? ` (${assignedTopic})` : ""}`,
    x: chairGx * s,
    y: 0.95,
    z: chairGz * s,
    seatTarget: {
      id: deskId,
      deskId,
      officeId,
      deskLabel,
      sectorLabel: assignedTopic || sectorLabel,
      assignedTopic,
      routePath,
      isUnderConstruction,
      x: chairGx * s,
      y: 0.24,
      z: chairGz * s,
      eyeY: 1.38,
      yaw: seatYaw,
      isInterior: true,
      standX: standGx * s,
      standZ: standGz * s,
    },
    onTrigger: () => {
      playChime?.([523.25, 659.25], 0.045, 0.12, "sine", 0.04);
    },
  });
}

export function buildVaxurPillarRoom(creation, { playChime }) {
  const id = String(creation?.id || "");
  const s = ROOM_VOX_SCALE;
  const sf = FINE_VOX_SCALE;
  const H = ROOM_HALF;
  const CEIL = ROOM_CEIL_Y;

  const group = new THREE.Group();
  group.name = `interior-room-${id}`;

  const vox = new Vox(id.length * 97 + 41);
  const fineVox = new Vox(id.length * 131 + 19);

  const boxObstacles = [];
  const circleObstacles = [];
  const hotspots = [];
  const animHooks = [];
  const disposableGeos = [];
  const disposableMats = [];
  const disposableTexs = [];

  const kineticState = { pulse: 0 };

  const registerMesh = (m, ownsMat = false) => {
    if (m?.geometry) disposableGeos.push(m.geometry);
    if (ownsMat && m?.material) disposableMats.push(m.material);
    return m;
  };

  const addSign = (opts, x, y, z, rotY = 0, w = 2.6, h = 0.72) => {
    const { mesh, geo, mat, tex } = makeWallSignMesh(opts, w, h);
    mesh.position.set(x, y, z);
    mesh.rotation.y = rotY;
    group.add(mesh);
    disposableGeos.push(geo);
    disposableMats.push(mat);
    disposableTexs.push(tex);
    return mesh;
  };

  const themes = {
    "c-vaxur-studio": {
      wall: "#151e1a",
      wainscot: "#0b110e",
      floorA: "#111a16",
      floorB: "#0d1512",
      rafter: "#080d0b",
      lightHex: 0xe6fff5,
      bannerTitle: "VAXUR STUDIO · SEDE",
      bannerSub: "01 Presencia · 02 Conversión · 03 Fidelización · 04 Optimización",
      bannerAccent: "#00e599",
      bannerBg: "#080f0c",
    },
    "c-vaxur-ai": {
      wall: "#131c18",
      wainscot: "#090f0c",
      floorA: "#101915",
      floorB: "#0c1310",
      rafter: "#070b09",
      lightHex: 0xe2fff4,
      bannerTitle: "VAXUR AI · LABORATORIO",
      bannerSub: "Núcleo Neural · Entrenamiento · Despachos de Ingeniería IA",
      bannerAccent: "#00e599",
      bannerBg: "#070d0a",
    },
    "c-vaxur-innova": {
      wall: "#141d1a",
      wainscot: "#0b110f",
      floorA: "#111a17",
      floorB: "#0d1513",
      rafter: "#080d0b",
      lightHex: 0xe6fff6,
      bannerTitle: "VAXUR INNOVA · I+D",
      bannerSub: "Física Teórica · Matemáticas Aplicadas · Despachos de Investigación",
      bannerAccent: "#10b981",
      bannerBg: "#080f0c",
    },
    "c-vaxur-numbers": {
      wall: "#131c19",
      wainscot: "#0a100d",
      floorA: "#101815",
      floorB: "#0c1310",
      rafter: "#070b09",
      lightHex: 0xe4fff4,
      bannerTitle: "VAXUR NUMBERS · QUANT",
      bannerSub: "Bolsa · Probabilidades · Big Data Predictivo IA",
      bannerAccent: "#00e599",
      bannerBg: "#070d0a",
    },
  };

  const cfg = themes[id] || themes["c-vaxur-studio"];

  // ── 1. Grand Floor Slab (-58..58 => 18.56m x 18.56m) ──────────────────────
  vox.box(-H, -2, -H, H, -1, H, "#070b09");
  vox.box(-H, -1, -H, H, 0, H, (x, _y, z) => {
    if (id === "c-vaxur-studio") {
      if (Math.abs(x) === 4 || Math.abs(z) === 4) return "#10b981";
      if (Math.abs(x) < 4 || Math.abs(z) < 4) return "#090e0c";
      if (x < 0 && z < 0) return ((x >> 3) + (z >> 3)) & 1 ? "#121f1a" : "#0e1915";
      if (x > 0 && z < 0) return ((x >> 3) + (z >> 3)) & 1 ? "#141e1a" : "#101815";
      if (x < 0 && z > 0) return ((x >> 3) + (z >> 3)) & 1 ? "#17181d" : "#121418";
      return ((x >> 3) + (z >> 3)) & 1 ? "#101e1e" : "#0c1717";
    }
    if (id === "c-vaxur-ai") {
      const r = Math.hypot(x, z + 4);
      if (Math.abs(r - 16) < 0.95) return "#00e599";
      if (Math.abs(r - 28) < 0.7) return "#cbd5d1";
      if ((x & 7) === 0 || (z & 7) === 0) return "#09100d";
      return ((x >> 3) + (z >> 3)) & 1 ? cfg.floorA : cfg.floorB;
    }
    if (id === "c-vaxur-innova") {
      const r = Math.hypot(x, z + 3);
      if (Math.abs(r - 15) < 0.9) return "#00e599";
      if (Math.abs(r - 27) < 0.7) return "#cbd5d1";
      if (r < 14.5) return "#12211b";
      return ((x >> 3) + (z >> 3)) & 1 ? cfg.floorA : cfg.floorB;
    }
    if (Math.abs(x) === 44 || Math.abs(z) === 44) return "#00e599";
    if ((x & 7) === 0 || (z & 7) === 0) return "#09100d";
    return ((x >> 3) + (z >> 3)) & 1 ? cfg.floorA : cfg.floorB;
  });

  // Welcome threshold mat at Exit Door (+Z)
  vox.box(-9, -1, H - 9, 9, 0, H - 2, cfg.wainscot);
  vox.box(-8, -1, H - 8, 8, 0, H - 3, "#10b981");

  // ── 2. Grand Architectural Shell (gy = 0..40) ─────────────────────────────
  // Keep lower wainscoting + accent rail (gy = 0..9) always visible, while upper walls & ceiling
  // live in dedicated cutaway meshes so Interior Pan/Orbit view stays completely unobstructed!
  const wallNorthVox = new Vox(id.length * 41 + 3);
  const wallSouthVox = new Vox(id.length * 43 + 5);
  const wallWestVox = new Vox(id.length * 47 + 7);
  const wallEastVox = new Vox(id.length * 53 + 11);
  const ceilingVox = new Vox(id.length * 59 + 13);

  const wallSpecs = [
    { v: wallNorthVox, x0: -H, z0: -H, x1: H, z1: -H + 2 },           // Rear (-Z)
    { v: wallSouthVox, x0: -H, z0: H - 2, x1: H, z1: H },             // Front (+Z)
    { v: wallWestVox, x0: -H, z0: -H + 2, x1: -H + 2, z1: H - 2 },    // Left (-X)
    { v: wallEastVox, x0: H - 2, z0: -H + 2, x1: H, z1: H - 2 },      // Right (+X)
  ];
  for (const { v, x0, z0, x1, z1 } of wallSpecs) {
    vox.box(x0, 0, z0, x1, 8, z1, cfg.wainscot);
    vox.box(x0, 8, z0, x1, 9, z1, cfg.bannerAccent, 0.75);
    v.box(x0, 9, z0, x1, CEIL - 2, z1, cfg.wall);
    v.box(x0, CEIL - 2, z0, x1, CEIL, z1, cfg.rafter);
  }

  // Corner structural pilasters (lower part on main vox, upper part on north/south cutaway walls)
  for (const cx of [-H + 2, H - 4]) {
    for (const cz of [-H + 2, H - 4]) {
      vox.box(cx, 0, cz, cx + 2, 9, cz + 2, cfg.rafter);
      const targetUpper = cz < 0 ? wallNorthVox : wallSouthVox;
      targetUpper.box(cx, 9, cz, cx + 2, CEIL - 1, cz + 2, cfg.rafter);
    }
  }

  // Panoramic tall emerald-tinted architectural windows along side upper walls
  for (const wz of [-36, -12, 12]) {
    wallWestVox.box(-H, 12, wz, -H + 2, 30, wz + 16, "#0d2e24", 0.58);
    wallEastVox.box(H - 2, 12, wz, H, 30, wz + 16, "#0d2e24", 0.58);
  }

  // Grand Front Exit Doorway on +Z (threshold lower frame always visible, upper portal on South wall)
  vox.box(-10, 0, H - 3, 10, 9, H, cfg.rafter);
  vox.box(-8, 0, H - 2, 8, 9, H, "#0d1613");
  wallSouthVox.box(-10, 9, H - 3, 10, 26, H, cfg.rafter);
  wallSouthVox.box(-8, 9, H - 2, 8, 24, H, "#0d1613");
  wallSouthVox.box(-6, 12, H - 2, 6, 22, H, "#00e599", 1.15);
  wallSouthVox.box(-7, 26, H - 3, 7, 28, H - 1, cfg.bannerAccent, 0.95);

  // Coffered High Ceiling with Wide Emerald-White Skylight Lantern (hidden in overhead Pan view)
  ceilingVox.box(-H, CEIL, -H, H, CEIL + 2, H, cfg.wainscot);
  ceilingVox.box(-18, CEIL, -18, 18, CEIL + 2, 18, "#b8ffe8", 1.12);
  for (const rx of [-36, -18, 18, 36]) {
    ceilingVox.box(rx - 1, CEIL - 1, -H + 2, rx + 1, CEIL, H - 2, cfg.rafter);
  }
  for (const rz of [-24, 24]) {
    ceilingVox.box(-H + 2, CEIL - 1, rz - 1, H - 2, CEIL, rz + 1, cfg.rafter);
  }

  // Main overhead welcome header plaque on Rear Wall (-Z) — hides cleanly if camera views from -Z
  const rearBannerMesh = addSign(
    {
      title: cfg.bannerTitle,
      subtitle: cfg.bannerSub,
      accent: cfg.bannerAccent,
      bg: cfg.bannerBg,
    },
    0,
    4.65,
    (-H + 2.2) * s,
    0,
    6.2,
    1.32,
  );

  // ── 3. Pillar-Specific Architecture, Kinetic Centerpieces, Stations & 6 Desks ──

  const deskSpecsByOffice = {
    "c-vaxur-studio": [
      { deskId: "studio-desk-1", deskLabel: "Despacho 01 · Web", sectorLabel: "01 Presencia · GitHub / Linear", gx: -40, gz: -36, facing: "-z", accent: "#00e599" },
      { deskId: "studio-desk-2", deskLabel: "Despacho 02 · Brand", sectorLabel: "01 Presencia · GitHub / Linear", gx: -40, gz: -12, facing: "-x", accent: "#00e599" },
      { deskId: "studio-desk-3", deskLabel: "Despacho 03 · Funnel", sectorLabel: "02 Conversión · GitHub / Linear", gx: 40, gz: -36, facing: "-z", accent: "#34d399" },
      { deskId: "studio-desk-4", deskLabel: "Despacho 04 · Bots IA", sectorLabel: "02 Conversión · GitHub / Linear", gx: 40, gz: -12, facing: "+x", accent: "#34d399" },
      { deskId: "studio-desk-5", deskLabel: "Despacho 05 · Retención", sectorLabel: "03 Fidelización · GitHub / Linear", gx: -40, gz: 26, facing: "-x", accent: "#cbd5d1" },
      { deskId: "studio-desk-6", deskLabel: "Despacho 06 · Perf", sectorLabel: "04 Optimización · GitHub / Linear", gx: 40, gz: 26, facing: "+x", accent: "#00e599" },
    ],
    "c-vaxur-ai": [
      { deskId: "ai-desk-1", deskLabel: "Puesto AI-01 · Core", sectorLabel: "Arquitectura Neural · GitHub / Linear", gx: -40, gz: -38, facing: "-z", accent: "#00e599" },
      { deskId: "ai-desk-2", deskLabel: "Puesto AI-02 · Eval", sectorLabel: "Benchmarks IA · GitHub / Linear", gx: 40, gz: -38, facing: "-z", accent: "#00e599" },
      { deskId: "ai-desk-3", deskLabel: "Puesto AI-03 · Train", sectorLabel: "Clúster & Datos · GitHub / Linear", gx: -42, gz: -4, facing: "-x", accent: "#cbd5d1" },
      { deskId: "ai-desk-4", deskLabel: "Puesto AI-04 · Agents", sectorLabel: "Agentes Autónomos · GitHub / Linear", gx: 42, gz: -4, facing: "+x", accent: "#cbd5d1" },
      { deskId: "ai-desk-5", deskLabel: "Puesto AI-05 · Vision", sectorLabel: "Multimodalidad · GitHub / Linear", gx: -40, gz: 28, facing: "-x", accent: "#34d399" },
      { deskId: "ai-desk-6", deskLabel: "Puesto AI-06 · Infra", sectorLabel: "Inferencia · GitHub / Linear", gx: 40, gz: 28, facing: "+x", accent: "#34d399" },
    ],
    "c-vaxur-innova": [
      { deskId: "innova-desk-1", deskLabel: "Lab 01 · Ondas", sectorLabel: "Física Teórica · GitHub / Linear", gx: -40, gz: -38, facing: "-z", accent: "#00e599" },
      { deskId: "innova-desk-2", deskLabel: "Lab 02 · Álgebra", sectorLabel: "Matemáticas IA · GitHub / Linear", gx: 40, gz: -38, facing: "-z", accent: "#00e599" },
      { deskId: "innova-desk-3", deskLabel: "Lab 03 · Simulación", sectorLabel: "Motor Cuántico · GitHub / Linear", gx: -42, gz: -4, facing: "-x", accent: "#10b981" },
      { deskId: "innova-desk-4", deskLabel: "Lab 04 · Geometría", sectorLabel: "Topología · GitHub / Linear", gx: 42, gz: -4, facing: "+x", accent: "#10b981" },
      { deskId: "innova-desk-5", deskLabel: "Lab 05 · Papers", sectorLabel: "Publicaciones · GitHub / Linear", gx: -40, gz: 28, facing: "-x", accent: "#cbd5d1" },
      { deskId: "innova-desk-6", deskLabel: "Lab 06 · Control", sectorLabel: "Acelerador · GitHub / Linear", gx: 40, gz: 28, facing: "+x", accent: "#cbd5d1" },
    ],
    "c-vaxur-numbers": [
      { deskId: "numbers-desk-1", deskLabel: "Desk Q1 · Equities", sectorLabel: "Radar Bursátil · GitHub / Linear", gx: -40, gz: -38, facing: "-z", accent: "#00e599" },
      { deskId: "numbers-desk-2", deskLabel: "Desk Q2 · Macro", sectorLabel: "Series Temporales · GitHub / Linear", gx: 40, gz: -38, facing: "-z", accent: "#00e599" },
      { deskId: "numbers-desk-3", deskLabel: "Desk Q3 · Odds", sectorLabel: "Probabilidad & Edge · GitHub / Linear", gx: -42, gz: -4, facing: "-x", accent: "#cbd5d1" },
      { deskId: "numbers-desk-4", deskLabel: "Desk Q4 · Kelly", sectorLabel: "Gestión de Riesgo · GitHub / Linear", gx: 42, gz: -4, facing: "+x", accent: "#cbd5d1" },
      { deskId: "numbers-desk-5", deskLabel: "Desk Q5 · Big Data", sectorLabel: "Pipelines ML · GitHub / Linear", gx: -40, gz: 28, facing: "-x", accent: "#34d399" },
      { deskId: "numbers-desk-6", deskLabel: "Desk Q6 · Signals", sectorLabel: "Backtesting · GitHub / Linear", gx: 40, gz: 28, facing: "+x", accent: "#34d399" },
    ],
  };

  if (id === "c-vaxur-studio") {
    // Architectural emerald-glass sector dividers framing the 4 wings while keeping broad open avenues
    vox.box(-1, 0, -48, 1, 4, -22, "#0b120f");
    vox.box(-1, 4, -48, 1, 9, -22, "#00e599", 0.5);
    vox.box(-48, 0, -1, -24, 4, 1, "#0b120f");
    vox.box(-48, 4, -1, -24, 9, 1, "#00e599", 0.5);
    vox.box(24, 0, -1, 48, 4, 1, "#0b120f");
    vox.box(24, 4, -1, 48, 9, 1, "#00e599", 0.5);

    // Central sculptural rotating 4-sector emerald prism pedestal at (0, 0)
    vox.cylinder("y", 0, 0, 4, 0, 4.8, "#121c18");
    vox.ring("y", 0, 4, 5, 0, 5.0, 3.8, "#00e599", 0.92);
    circleObstacles.push({ x: 0, z: 0, r: 1.05 });

    const prismGroup = new THREE.Group();
    const pv = new Vox(771);
    pv.box(-4, -3, -4, 0, 3, 0, "#00e599", 0.95);
    pv.box(0, -3, -4, 4, 3, 0, "#10b981", 0.85);
    pv.box(-4, -3, 0, 0, 3, 4, "#cbd5d1", 0.9);
    pv.box(0, -3, 0, 4, 3, 4, "#34d399", 0.9);
    const prismMesh = registerMesh(buildVoxelMesh(pv, { scale: sf, castShadow: false }));
    prismGroup.add(prismMesh);
    prismGroup.position.set(0, 1.85, 0);
    group.add(prismGroup);
    animHooks.push((t, dt) => {
      kineticState.pulse = Math.max(0, kineticState.pulse - dt * 1.4);
      prismGroup.rotation.y += dt * (0.65 + kineticState.pulse * 2.6);
      prismGroup.position.y = 1.85 + Math.sin(t * 2.1) * 0.09;
    });

    const studioStations = [
      {
        id: "studio-presencia",
        label: "Explorar 01 · Presencia",
        signTitle: "01 · Presencia",
        signSub: "Web · Maps · Identidad · Foto & Vídeo",
        accent: "#00e599",
        gx: -18,
        gz: -22,
        facing: "+z",
        signPos: [-3.4, 2.75, (-H + 2.3) * s, 0],
        chime: [523.25, 659.25, 783.99],
      },
      {
        id: "studio-conversion",
        label: "Explorar 02 · Conversión",
        signTitle: "02 · Conversión",
        signSub: "Reservas · Pagos · Chatbots IA · Funnels",
        accent: "#34d399",
        gx: 18,
        gz: -22,
        facing: "+z",
        signPos: [3.4, 2.75, (-H + 2.3) * s, 0],
        chime: [587.33, 739.99, 880],
      },
      {
        id: "studio-fidelizacion",
        label: "Explorar 03 · Fidelización",
        signTitle: "03 · Fidelización",
        signSub: "NFC Local · Email · Feedback · Membresías",
        accent: "#cbd5d1",
        gx: -18,
        gz: 20,
        facing: "-z",
        signPos: [(-H + 2.3) * s, 2.75, 3.2, Math.PI / 2],
        chime: [493.88, 622.25, 739.99],
      },
      {
        id: "studio-optimizacion",
        label: "Explorar 04 · Optimización",
        signTitle: "04 · Optimización",
        signSub: "Analista IA · Velocidad · Continuidad · Flujos",
        accent: "#00e599",
        gx: 18,
        gz: 20,
        facing: "-z",
        signPos: [(H - 2.3) * s, 2.75, 3.2, -Math.PI / 2],
        chime: [659.25, 783.99, 987.77],
      },
    ];

    for (const st of studioStations) {
      addStationConsole(vox, fineVox, st.gx, st.gz, {
        bodyCol: "#101a16",
        trimCol: st.accent,
        screenCol: st.accent,
        facing: st.facing,
      });
      addSign(
        { title: st.signTitle, subtitle: st.signSub, accent: st.accent, bg: "#08100d" },
        st.signPos[0],
        st.signPos[1],
        st.signPos[2],
        st.signPos[3],
        2.6,
        0.68,
      );
      boxObstacles.push({
        minX: (st.gx - 3.2) * s,
        maxX: (st.gx + 3.2) * s,
        minZ: (st.gz - 2.2) * s,
        maxZ: (st.gz + 2.2) * s,
      });
      hotspots.push({
        id: st.id,
        kind: "station_panel",
        stationId: st.id,
        buildingId: id,
        label: st.label,
        x: st.gx * s,
        y: 1.15,
        z: st.gz * s,
        onTrigger: () => {
          kineticState.pulse = 1.0;
          playChime(st.chime, 0.05, 0.14, "triangle", 0.05);
        },
      });
    }
  } else if (id === "c-vaxur-ai") {
    vox.cylinder("y", 0, 0, 4, -4, 7.2, "#0d1613");
    vox.ring("y", 0, 4, 5, -4, 7.4, 6.0, "#00e599", 1.05);
    circleObstacles.push({ x: 0, z: -4 * s, r: 1.35 });

    const outerRingGroup = new THREE.Group();
    const orv = new Vox(811);
    orv.ring("y", 0, -1, 1, 0, 12.5, 10.8, "#00e599", 1.1);
    orv.sphere(11.6, 0, 0, 1.7, 1.7, 1.7, "#cbd5d1", 1.35);
    orv.sphere(-11.6, 0, 0, 1.7, 1.7, 1.7, "#cbd5d1", 1.35);
    outerRingGroup.add(registerMesh(buildVoxelMesh(orv, { scale: sf, castShadow: false })));
    outerRingGroup.position.set(0, 2.35, -4 * s);
    group.add(outerRingGroup);

    const innerCoreGroup = new THREE.Group();
    const icv = new Vox(812);
    icv.sphere(0, 0, 0, 5.0, 5.0, 5.0, "#6ee7b7", 1.3);
    icv.ring("z", 0, 0, -1, 1, 7.8, 6.4, "#cbd5d1", 1.15);
    innerCoreGroup.add(registerMesh(buildVoxelMesh(icv, { scale: sf, castShadow: false })));
    innerCoreGroup.position.set(0, 2.35, -4 * s);
    group.add(innerCoreGroup);

    animHooks.push((t, dt) => {
      kineticState.pulse = Math.max(0, kineticState.pulse - dt * 0.8);
      const boost = 1 + kineticState.pulse * 3.8;
      outerRingGroup.rotation.y += dt * 0.72 * boost;
      outerRingGroup.rotation.z = Math.sin(t * 0.8) * 0.22;
      innerCoreGroup.rotation.y -= dt * 1.15 * boost;
      innerCoreGroup.rotation.x += dt * 0.48 * boost;
      innerCoreGroup.position.y = 2.35 + Math.sin(t * 2.2) * 0.12;
    });

    // Twin High-Density Compute Monoliths tucked along the rear corners
    for (const sx of [-24, 20]) {
      vox.box(sx, 0, -52, sx + 4, 24, -44, "#0d1512");
      vox.box(sx + 1, 3, -44, sx + 3, 21, -43, "#00e599", 0.95);
      boxObstacles.push({
        minX: sx * s,
        maxX: (sx + 4) * s,
        minZ: -52 * s,
        maxZ: -43 * s,
      });
    }

    const aiStations = [
      {
        id: "ai-arquitectura",
        label: "Arquitectura del Modelo IA",
        signTitle: "Arquitectura Neural",
        signSub: "Capas · Atención · Contexto",
        gx: 0,
        gz: -34,
        facing: "+z",
        signPos: [0, 2.75, (-H + 2.3) * s, 0],
      },
      {
        id: "ai-entrenamiento",
        label: "Entrenamiento & Escala",
        signTitle: "Entrenamiento & Escala",
        signSub: "Clúster · Convergencia · Cómputo",
        gx: -19,
        gz: 16,
        facing: "+x",
        signPos: [(-H + 2.3) * s, 2.75, 2.6, Math.PI / 2],
      },
      {
        id: "ai-razonamiento",
        label: "Razonamiento Multimodal",
        signTitle: "Razonamiento & Ecosistema",
        signSub: "Motor para Studio, Innova & Numbers",
        gx: 19,
        gz: 16,
        facing: "-x",
        signPos: [(H - 2.3) * s, 2.75, 2.6, -Math.PI / 2],
      },
    ];

    for (const st of aiStations) {
      addStationConsole(vox, fineVox, st.gx, st.gz, {
        bodyCol: "#0f1714",
        trimCol: "#10b981",
        screenCol: "#00e599",
        facing: st.facing,
      });
      addSign(
        { title: st.signTitle, subtitle: st.signSub, accent: "#00e599", bg: "#070d0a" },
        st.signPos[0],
        st.signPos[1],
        st.signPos[2],
        st.signPos[3],
        2.5,
        0.66,
      );
      boxObstacles.push({
        minX: (st.gx - 3.2) * s,
        maxX: (st.gx + 3.2) * s,
        minZ: (st.gz - 2.2) * s,
        maxZ: (st.gz + 2.2) * s,
      });
      hotspots.push({
        id: st.id,
        kind: "station_panel",
        stationId: st.id,
        buildingId: id,
        label: st.label,
        x: st.gx * s,
        y: 1.15,
        z: st.gz * s,
        onTrigger: () => {
          kineticState.pulse = 1.4;
          playChime([440, 659.25, 880], 0.05, 0.16, "sine", 0.05);
        },
      });
    }
  } else if (id === "c-vaxur-innova") {
    vox.cylinder("y", 0, 0, 4, -3, 7.2, "#0d1613");
    vox.ring("y", 0, 4, 6, -3, 7.5, 5.6, "#10b981", 0.9);
    vox.ring("y", 0, 5, 6, -3, 6.0, 5.0, "#00e599", 1.15);
    circleObstacles.push({ x: 0, z: -3 * s, r: 1.38 });

    const gyroGroup = new THREE.Group();
    const gv = new Vox(831);
    gv.ring("z", 0, 0, -1, 1, 11.0, 9.4, "#00e599", 0.95);
    gv.ring("x", -1, 1, 0, 0, 8.6, 7.2, "#cbd5d1", 0.92);
    gv.sphere(0, 0, 0, 3.2, 3.2, 3.2, "#0b110f");
    gyroGroup.add(registerMesh(buildVoxelMesh(gv, { scale: sf, castShadow: false })));
    gyroGroup.position.set(0, 2.35, -3 * s);
    group.add(gyroGroup);

    const beamGroup = new THREE.Group();
    const bv = new Vox(832);
    bv.sphere(13.2, 0, 0, 1.6, 1.6, 1.6, "#00e599", 1.35);
    bv.sphere(-13.2, 0, 0, 1.6, 1.6, 1.6, "#cbd5d1", 1.35);
    beamGroup.add(registerMesh(buildVoxelMesh(bv, { scale: sf, castShadow: false })));
    beamGroup.position.set(0, 1.35, -3 * s);
    group.add(beamGroup);

    animHooks.push((t, dt) => {
      kineticState.pulse = Math.max(0, kineticState.pulse - dt * 0.75);
      const boost = 1 + kineticState.pulse * 4.5;
      gyroGroup.rotation.y += dt * 0.58 * boost;
      gyroGroup.rotation.x = Math.sin(t * 0.9) * 0.3;
      beamGroup.rotation.y -= dt * 1.9 * boost;
    });

    const innovaStations = [
      {
        id: "innova-fisica",
        label: "Física de Ondas & Campos",
        signTitle: "Física Teórica IA",
        signSub: "Ondas · Interferencia · Campos",
        gx: -19,
        gz: -24,
        facing: "+z",
        signPos: [-3.4, 2.75, (-H + 2.3) * s, 0],
      },
      {
        id: "innova-matematicas",
        label: "Matemáticas & Geometría IA",
        signTitle: "Matemáticas & Simetría",
        signSub: "Atractores · Demostración Asistida",
        gx: 19,
        gz: -24,
        facing: "+z",
        signPos: [3.4, 2.75, (-H + 2.3) * s, 0],
      },
      {
        id: "innova-acelerador",
        label: "Control del Acelerador Cuántico",
        signTitle: "Acelerador Toroidal",
        signSub: "Energía TeV · Resonancia en Sala",
        gx: 0,
        gz: 22,
        facing: "-z",
        signPos: [0, 2.75, (H - 2.3) * s, Math.PI],
      },
    ];

    for (const st of innovaStations) {
      addStationConsole(vox, fineVox, st.gx, st.gz, {
        bodyCol: "#0f1916",
        trimCol: "#10b981",
        screenCol: "#00e599",
        facing: st.facing,
      });
      addSign(
        { title: st.signTitle, subtitle: st.signSub, accent: "#00e599", bg: "#080f0c" },
        st.signPos[0],
        st.signPos[1],
        st.signPos[2],
        st.signPos[3],
        2.5,
        0.66,
      );
      boxObstacles.push({
        minX: (st.gx - 3.2) * s,
        maxX: (st.gx + 3.2) * s,
        minZ: (st.gz - 2.2) * s,
        maxZ: (st.gz + 2.2) * s,
      });
      hotspots.push({
        id: st.id,
        kind: "station_panel",
        stationId: st.id,
        buildingId: id,
        label: st.label,
        x: st.gx * s,
        y: 1.15,
        z: st.gz * s,
        onTrigger: () => {
          kineticState.pulse = 1.6;
          playChime([523.25, 659.25, 987.77], 0.045, 0.16, "triangle", 0.05);
        },
      });
    }
  } else if (id === "c-vaxur-numbers") {
    vox.roundedBox(-9, 0, -8, 9, 5, 4, 1.2, "#0d1512");
    vox.box(-8, 5, -7, 8, 6, 3, "#10b981");
    boxObstacles.push({ minX: -9.5 * s, maxX: 9.5 * s, minZ: -8.5 * s, maxZ: 4.5 * s });

    const barsGroup = new THREE.Group();
    const barMeshes = [];
    const barSpecs = [
      { x: -0.92, col: "#cbd5d1", baseH: 0.48 },
      { x: -0.46, col: "#34d399", baseH: 0.66 },
      { x: 0.0, col: "#00e599", baseH: 0.86 },
      { x: 0.46, col: "#cbd5d1", baseH: 0.7 },
      { x: 0.92, col: "#00e599", baseH: 1.02 },
    ];
    barSpecs.forEach((bs, idx) => {
      const bv = new Vox(860 + idx);
      bv.box(-1, 0, -1, 1, 9, 1, bs.col, 1.08);
      const bm = registerMesh(buildVoxelMesh(bv, { scale: sf, castShadow: false }));
      bm.position.set(bs.x, 1.02, -2 * s);
      barsGroup.add(bm);
      barMeshes.push({ mesh: bm, baseH: bs.baseH, phase: idx * 0.95 });
    });
    group.add(barsGroup);

    animHooks.push((t, dt) => {
      kineticState.pulse = Math.max(0, kineticState.pulse - dt * 1.1);
      const amp = 0.22 + kineticState.pulse * 0.38;
      for (const b of barMeshes) {
        const sy = Math.max(0.32, b.baseH + Math.sin(t * 2.1 + b.phase) * amp);
        b.mesh.scale.set(1, sy, 1);
      }
    });

    const numbersStations = [
      {
        id: "numbers-bolsa",
        label: "Radar Bursátil IA",
        signTitle: "Mercados & Bolsa IA",
        signSub: "Series · Tendencia · Volatilidad",
        gx: -19,
        gz: -24,
        facing: "+z",
        signPos: [-3.4, 2.75, (-H + 2.3) * s, 0],
      },
      {
        id: "numbers-probabilidades",
        label: "Probabilidades y Apuestas",
        signTitle: "Probabilidades & Valor Esperado",
        signSub: "Cuotas · Edge · Criterio Kelly",
        gx: 19,
        gz: -24,
        facing: "+z",
        signPos: [3.4, 2.75, (-H + 2.3) * s, 0],
      },
      {
        id: "numbers-bigdata",
        label: "Motor Predictivo Big Data",
        signTitle: "Big Data Predictivo IA",
        signSub: "Señales · Correlación · Escenarios",
        gx: 0,
        gz: 22,
        facing: "-z",
        signPos: [0, 2.75, (H - 2.3) * s, Math.PI],
      },
    ];

    for (const st of numbersStations) {
      addStationConsole(vox, fineVox, st.gx, st.gz, {
        bodyCol: "#0e1714",
        trimCol: "#10b981",
        screenCol: "#00e599",
        facing: st.facing,
      });
      addSign(
        { title: st.signTitle, subtitle: st.signSub, accent: "#00e599", bg: "#070d0a" },
        st.signPos[0],
        st.signPos[1],
        st.signPos[2],
        st.signPos[3],
        2.5,
        0.66,
      );
      boxObstacles.push({
        minX: (st.gx - 3.2) * s,
        maxX: (st.gx + 3.2) * s,
        minZ: (st.gz - 2.2) * s,
        maxZ: (st.gz + 2.2) * s,
      });
      hotspots.push({
        id: st.id,
        kind: "station_panel",
        stationId: st.id,
        buildingId: id,
        label: st.label,
        x: st.gx * s,
        y: 1.15,
        z: st.gz * s,
        onTrigger: () => {
          kineticState.pulse = 1.3;
          playChime([392, 523.25, 659.25], 0.045, 0.14, "triangle", 0.05);
        },
      });
    }
  }

  // ── 4. Build Dynamic Admin-Configured Work Desks (1..12 pupitres; unassigned = En obras) ──
  const DESK_SLOTS_12 = [
    { gx: -40, gz: -40, facing: "-z", accent: "#00e599" },
    { gx: 40, gz: -40, facing: "-z", accent: "#00e599" },
    { gx: -44, gz: -16, facing: "-x", accent: "#34d399" },
    { gx: 44, gz: -16, facing: "+x", accent: "#34d399" },
    { gx: -44, gz: 12, facing: "-x", accent: "#00e599" },
    { gx: 44, gz: 12, facing: "+x", accent: "#00e599" },
    { gx: -44, gz: 34, facing: "-x", accent: "#34d399" },
    { gx: 44, gz: 34, facing: "+x", accent: "#34d399" },
    { gx: -22, gz: -42, facing: "-z", accent: "#00e599" },
    { gx: 22, gz: -42, facing: "-z", accent: "#00e599" },
    { gx: -26, gz: 42, facing: "+z", accent: "#34d399" },
    { gx: 26, gz: 42, facing: "+z", accent: "#34d399" },
  ];

  const liveSectionCfg = getCampusSectionConfig(id);
  const deskCount = Math.max(1, Math.min(12, liveSectionCfg?.deskCount || 6));
  const configuredDesks = Array.isArray(liveSectionCfg?.desks) ? liveSectionCfg.desks : [];
  const legacyDesks = deskSpecsByOffice[id] || deskSpecsByOffice["c-vaxur-studio"];

  for (let i = 0; i < deskCount; i++) {
    const slot = DESK_SLOTS_12[i];
    const cfgDesk = configuredDesks[i] || null;
    const legacy = legacyDesks[i] || null;
    const numStr = String(i + 1).padStart(2, "0");
    const prefix = id.replace(/^c-vaxur-/, "");
    const deskId = cfgDesk?.deskId || legacy?.deskId || `${prefix}-desk-${i + 1}`;
    const hasTitle = Boolean(cfgDesk && cfgDesk.title && cfgDesk.title.trim().length > 0);
    const isUnderConstruction = cfgDesk ? !hasTitle : false;
    const assignedTopic = hasTitle ? cfgDesk.title.trim() : "";
    const deskLabel = isUnderConstruction
      ? `Puesto ${numStr} · EN OBRAS`
      : `Puesto ${numStr} · ${assignedTopic || legacy?.deskLabel || "Trabajo"}`;
    const sectorLabel = isUnderConstruction
      ? "Sin asignar · Configurar en Admin"
      : cfgDesk?.area || cfgDesk?.routePath || legacy?.sectorLabel || "Espacio activo";

    addWorkDesk({
      vox,
      fineVox,
      boxObstacles,
      hotspots,
      addSign,
      officeId: id,
      deskId,
      deskLabel,
      sectorLabel,
      gx: slot.gx,
      gz: slot.gz,
      facing: slot.facing,
      accentCol: slot.accent,
      screenCol: slot.accent,
      isUnderConstruction,
      assignedTopic,
      routePath: cfgDesk?.routePath || "",
      playChime,
    });
  }

  // Bake coarse + fine interior voxel meshes + cutaway upper shell meshes
  const mainMesh = registerMesh(
    buildVoxelMesh(vox, { scale: s, castShadow: false, receiveShadow: true }),
  );
  group.add(mainMesh);

  const wallNorthMesh = registerMesh(
    buildVoxelMesh(wallNorthVox, { scale: s, castShadow: false, receiveShadow: true }),
  );
  const wallSouthMesh = registerMesh(
    buildVoxelMesh(wallSouthVox, { scale: s, castShadow: false, receiveShadow: true }),
  );
  const wallWestMesh = registerMesh(
    buildVoxelMesh(wallWestVox, { scale: s, castShadow: false, receiveShadow: true }),
  );
  const wallEastMesh = registerMesh(
    buildVoxelMesh(wallEastVox, { scale: s, castShadow: false, receiveShadow: true }),
  );
  const ceilingMesh = registerMesh(
    buildVoxelMesh(ceilingVox, { scale: s, castShadow: false, receiveShadow: true }),
  );
  group.add(wallNorthMesh, wallSouthMesh, wallWestMesh, wallEastMesh, ceilingMesh);

  if (fineVox.size > 0) {
    const fineMesh = registerMesh(
      buildVoxelMesh(fineVox, { scale: sf, castShadow: false, receiveShadow: true, depthLayer: 1 }),
    );
    group.add(fineMesh);
  }

  // Balanced architectural lighting rig for the expanded 18.5m x 18.5m office hall
  const hemiLight = new THREE.HemisphereLight(0xe4fff5, 0x1a2c24, 1.25);
  group.add(hemiLight);

  const mainLight = new THREE.PointLight(cfg.lightHex, 5.2, 34, 1.25);
  mainLight.position.set(0, 5.4, 0);
  group.add(mainLight);

  const wingLightL = new THREE.PointLight(0x00e599, 2.2, 24, 1.4);
  wingLightL.position.set(-5.8, 4.2, -1.5);
  group.add(wingLightL);

  const wingLightR = new THREE.PointLight(0x00e599, 2.2, 24, 1.4);
  wingLightR.position.set(5.8, 4.2, -1.5);
  group.add(wingLightR);

  return {
    roomId: id,
    theme: `vaxur_${id}`,
    walkHalfX: 8.45,
    walkHalfZ: 8.45,
    exitDoorZ: 8.92,
    spawnZ: 7.45,
    ceilingY: 6.1,
    group,
    boxObstacles,
    circleObstacles,
    hotspots,
    setOverheadCutaway(enabled, camAz = 0) {
      if (!enabled) {
        ceilingMesh.visible = true;
        wallNorthMesh.visible = true;
        wallSouthMesh.visible = true;
        wallWestMesh.visible = true;
        wallEastMesh.visible = true;
        if (rearBannerMesh) rearBannerMesh.visible = true;
        return;
      }
      ceilingMesh.visible = false;
      const sinA = Math.sin(camAz);
      const cosA = Math.cos(camAz);
      wallEastMesh.visible = sinA <= 0.12;
      wallWestMesh.visible = sinA >= -0.12;
      wallSouthMesh.visible = cosA <= 0.12;
      const showNorth = cosA >= -0.12;
      wallNorthMesh.visible = showNorth;
      if (rearBannerMesh) rearBannerMesh.visible = showNorth;
    },
    triggerKineticPulse(strength = 1.2) {
      kineticState.pulse = Math.min(2.2, Math.max(kineticState.pulse, strength));
    },
    step(t, dt) {
      for (const fn of animHooks) fn(t, dt);
    },
    dispose() {
      for (const g of disposableGeos) g.dispose?.();
      for (const m of disposableMats) m.dispose?.();
      for (const tx of disposableTexs) tx.dispose?.();
    },
  };
}
