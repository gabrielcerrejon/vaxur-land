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

const PIXEL_SIGN_FONT =
  "'Silkscreen', 'Press Start 2P', ui-monospace, 'SF Mono', monospace";

/**
 * Generates crisp procedural 3D architectural signage with pixel typography,
 * physical 3D thickness, and zero border outline.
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

  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 640, 176);

  ctx.fillStyle = fg;
  ctx.font = `700 32px ${PIXEL_SIGN_FONT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(String(title || "").toUpperCase(), 320, subtitle ? 66 : 92, 600);

  if (subtitle) {
    ctx.fillStyle = accent;
    ctx.font = `600 18px ${PIXEL_SIGN_FONT}`;
    ctx.fillText(String(subtitle || "").toUpperCase(), 320, 126, 600);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;

  const thickness = 0.12;
  const geo = new THREE.BoxGeometry(width, height, thickness);
  const sideMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(bg),
    roughness: 0.55,
    metalness: 0.16,
  });
  const frontMat = new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.42,
    metalness: 0.06,
    emissive: new THREE.Color(bg),
    emissiveMap: tex,
    emissiveIntensity: 0.45,
  });
  const mats = [sideMat, sideMat, sideMat, sideMat, frontMat, sideMat];

  const mesh = new THREE.Mesh(geo, mats);
  return { mesh, geo, mat: frontMat, tex };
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
      bannerTitle: "VAXUR STUDIO",
      bannerSub: "ESPACIO DE TRABAJO · VAXUR HQ",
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
      bannerTitle: "VAXUR AI",
      bannerSub: "ESPACIO DE TRABAJO · VAXUR HQ",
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
      bannerTitle: "VAXUR INNOVA",
      bannerSub: "ESPACIO DE TRABAJO · VAXUR HQ",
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
      bannerTitle: "VAXUR NUMBERS",
      bannerSub: "ESPACIO DE TRABAJO · VAXUR HQ",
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
      return ((x >> 3) + (z >> 3)) & 1 ? cfg.floorA : cfg.floorB;
    }
    if (id === "c-vaxur-ai") {
      const r = Math.hypot(x, z + 4);
      if (Math.abs(r - 16) < 0.95) return "#00e599";
      if ((x & 7) === 0 || (z & 7) === 0) return "#09100d";
      return ((x >> 3) + (z >> 3)) & 1 ? cfg.floorA : cfg.floorB;
    }
    if (id === "c-vaxur-innova") {
      const r = Math.hypot(x, z + 3);
      if (Math.abs(r - 15) < 0.9) return "#10b981";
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

  // Corner structural pilasters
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

  // Grand Front Exit Doorway on +Z
  vox.box(-10, 0, H - 3, 10, 9, H, cfg.rafter);
  vox.box(-8, 0, H - 2, 8, 9, H, "#0d1613");
  wallSouthVox.box(-10, 9, H - 3, 10, 26, H, cfg.rafter);
  wallSouthVox.box(-8, 9, H - 2, 8, 24, H, "#0d1613");
  wallSouthVox.box(-6, 12, H - 2, 6, 22, H, "#00e599", 1.15);
  wallSouthVox.box(-7, 26, H - 3, 7, 28, H - 1, cfg.bannerAccent, 0.95);

  // Coffered High Ceiling with Wide Skylight Lantern
  ceilingVox.box(-H, CEIL, -H, H, CEIL + 2, H, cfg.wainscot);
  ceilingVox.box(-18, CEIL, -18, 18, CEIL + 2, 18, "#b8ffe8", 1.12);
  for (const rx of [-36, -18, 18, 36]) {
    ceilingVox.box(rx - 1, CEIL - 1, -H + 2, rx + 1, CEIL, H - 2, cfg.rafter);
  }
  for (const rz of [-24, 24]) {
    ceilingVox.box(-H + 2, CEIL - 1, rz - 1, H - 2, CEIL, rz + 1, cfg.rafter);
  }

  // Main overhead welcome header plaque on Rear Wall (-Z)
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

  // ── 3. Clean Architectural Centerpiece (No sci-fi particle accelerators or mock stations) ──
  vox.cylinder("y", 0, 0, 3, 0, 4.6, "#101915");
  vox.ring("y", 0, 3, 4, 0, 4.8, 3.6, cfg.bannerAccent, 0.85);
  circleObstacles.push({ x: 0, z: 0, r: 0.95 });

  // ── 4. Build Dynamic Admin-Configured Work Desks (1..12 pupitres; unassigned = En obras) ──
  const DESK_SLOTS_12 = [
    { gx: -38, gz: -36, facing: "-z", accent: "#00e599" },
    { gx: 38, gz: -36, facing: "-z", accent: "#00e599" },
    { gx: -42, gz: -12, facing: "-x", accent: "#34d399" },
    { gx: 42, gz: -12, facing: "+x", accent: "#34d399" },
    { gx: -42, gz: 14, facing: "-x", accent: "#00e599" },
    { gx: 42, gz: 14, facing: "+x", accent: "#00e599" },
    { gx: -42, gz: 36, facing: "-x", accent: "#34d399" },
    { gx: 42, gz: 36, facing: "+x", accent: "#34d399" },
    { gx: -18, gz: -38, facing: "-z", accent: "#00e599" },
    { gx: 18, gz: -38, facing: "-z", accent: "#00e599" },
    { gx: -22, gz: 38, facing: "+z", accent: "#34d399" },
    { gx: 22, gz: 38, facing: "+z", accent: "#34d399" },
  ];

  const liveSectionCfg = getCampusSectionConfig(id);
  const deskCount = Math.max(1, Math.min(12, liveSectionCfg?.deskCount || 6));
  const configuredDesks = Array.isArray(liveSectionCfg?.desks) ? liveSectionCfg.desks : [];

  for (let i = 0; i < deskCount; i++) {
    const slot = DESK_SLOTS_12[i];
    const cfgDesk = configuredDesks[i] || null;
    const numStr = String(i + 1).padStart(2, "0");
    const prefix = id.replace(/^c-vaxur-/, "");
    const deskId = cfgDesk?.deskId || `${prefix}-desk-${i + 1}`;
    const hasTitle = Boolean(cfgDesk && cfgDesk.title && cfgDesk.title.trim().length > 0);
    const isUnderConstruction = !hasTitle;
    const assignedTopic = hasTitle ? cfgDesk.title.trim() : "";
    const deskLabel = isUnderConstruction
      ? `Puesto ${numStr}`
      : `Puesto ${numStr} · ${assignedTopic}`;
    const sectorLabel = isUnderConstruction
      ? "En obras"
      : cfgDesk?.area || cfgDesk?.routePath || "Espacio activo";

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
