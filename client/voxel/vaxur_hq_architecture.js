// VAXUR HQ — Brutalist Concrete, Tempered Glass & Holographic 3D Architectural Campus
// Replaces legacy voxel toys/grass with a mature isometric dark-graphite CAD maquette HQ.

import * as THREE from "three";

export const HQ_SLAB_HALF = 56;
export const HQ_WALK_BOUND = 52.5;
export const HQ_SLAB_DEPTH = 18;

export const HQ_CORE_IDS = new Set([
  "c-vaxur-central-fountain",
  "c-vaxur-studio",
  "c-vaxur-ai",
  "c-vaxur-innova",
  "c-vaxur-numbers",
]);

export function isHqProjectPodId(id) {
  return typeof id === "string" && id.startsWith("c-vaxur-project-plot-");
}

export function shouldKeepHqCreation(creation) {
  if (!creation || !creation.id) return false;
  if (HQ_CORE_IDS.has(creation.id)) return true;
  if (isHqProjectPodId(creation.id)) return true;
  if (creation.isSeed || creation.isCompanion) return false;
  // Drop legacy outer-island voxel buildings/toys sitting outside the 112m x 112m HQ plinth
  const x = Number(creation.x);
  const z = Number(creation.z);
  if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
  return Math.max(Math.abs(x), Math.abs(z)) <= HQ_SLAB_HALF - 2;
}

// Curated architectural campus layout framed inside the 112m x 112m concrete CAD deck
export const HQ_LAYOUT_OVERRIDES = Object.freeze({
  "c-vaxur-central-fountain": {
    x: 0,
    z: 0,
    yaw: 0,
    footprintRadius: 5.4,
    topY: 13.8,
    name: "VAXUR // HQ Monolith",
    description: "Monolito central arquitectónico de VAXUR HQ · Portal directo a vaxur.es",
  },
  "c-vaxur-numbers": {
    x: -24,
    z: -4,
    yaw: Math.PI * 0.5,
    footprintRadius: 10.6,
    topY: 9.2,
    name: "Anfiteatro · VAXUR Numbers",
    description: "Anfiteatro abierto con gradas de hormigón, pantalla holográfica de datos y sede Numbers",
  },
  "c-vaxur-studio": {
    x: 2,
    z: -26,
    yaw: 0,
    footprintRadius: 9.6,
    topY: 7.4,
    name: "Pabellón · VAXUR Studio",
    description: "Pabellón acristalado de reuniones ejecutivas, diseño de producto y arquitectura digital",
  },
  "c-vaxur-ai": {
    x: 26,
    z: -3,
    yaw: -Math.PI * 0.5,
    footprintRadius: 9.8,
    topY: 7.8,
    name: "Laboratorio · VAXUR AI",
    description: "Estudio brutalista de cristal y acero con proyecciones holográficas neuronales e IA",
  },
  "c-vaxur-innova": {
    x: -18,
    z: 22,
    yaw: 0.36,
    footprintRadius: 9.4,
    topY: 6.4,
    name: "Estudio Técnico · VAXUR Innova",
    description: "Zona colaborativa abierta con mesas de diseño técnico, pantallas CAD e I+D",
  },
  "c-vaxur-project-plot-01": { x: 20, z: 21, yaw: -0.4, footprintRadius: 3.1, topY: 3.8, name: "Cabina Focus 01" },
  "c-vaxur-project-plot-02": { x: 33, z: 16, yaw: -Math.PI * 0.5, footprintRadius: 3.1, topY: 3.8, name: "Cabina Focus 02" },
  "c-vaxur-project-plot-03": { x: 4, z: 33, yaw: Math.PI, footprintRadius: 3.1, topY: 3.8, name: "Cabina Focus 03" },
  "c-vaxur-project-plot-04": { x: -35, z: 17, yaw: Math.PI * 0.5, footprintRadius: 3.1, topY: 3.8, name: "Cabina Focus 04" },
  "c-vaxur-project-plot-05": { x: -35, z: -22, yaw: 0.5, footprintRadius: 3.1, topY: 3.8, name: "Cabina Focus 05" },
  "c-vaxur-project-plot-06": { x: -16, z: -35, yaw: 0, footprintRadius: 3.1, topY: 3.8, name: "Cabina Focus 06" },
  "c-vaxur-project-plot-07": { x: 25, z: -26, yaw: -0.5, footprintRadius: 3.1, topY: 3.8, name: "Cabina Focus 07" },
  "c-vaxur-project-plot-08": { x: 36, z: -18, yaw: -Math.PI * 0.5, footprintRadius: 3.1, topY: 3.8, name: "Cabina Focus 08" },
});

export function getHqLayoutOverride(id) {
  return HQ_LAYOUT_OVERRIDES[id] || null;
}

// ── Shared Procedural Textures & Architectural Materials ──────────────────────

function makeConcreteCanvasTexture(seed = 1, baseRgb = [30, 35, 38], size = 512) {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.fillStyle = `rgb(${baseRgb[0]},${baseRgb[1]},${baseRgb[2]})`;
  ctx.fillRect(0, 0, size, size);

  let s = (seed * 9301 + 49297) % 233280;
  const rnd = () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };

  // Subtle architectural cast-concrete mottling
  for (let i = 0; i < 420; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const r = 10 + rnd() * 58;
    const delta = (rnd() - 0.5) * 14;
    const lum = Math.max(8, Math.min(82, baseRgb[0] + delta));
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, `rgba(${lum | 0},${(lum + 3) | 0},${(lum + 5) | 0},0.16)`);
    grad.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = grad;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // Fine mineral grain + formwork seams
  for (let i = 0; i < 1800; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const bright = rnd() > 0.5;
    ctx.fillStyle = bright ? "rgba(255,255,255,0.032)" : "rgba(0,0,0,0.065)";
    ctx.fillRect(x, y, 1 + rnd() * 2, 1 + rnd() * 2);
  }

  // Subtle panel joints
  ctx.strokeStyle = "rgba(0,0,0,0.22)";
  ctx.lineWidth = 1;
  const step = size / 4;
  for (let i = 1; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(i * step, 0);
    ctx.lineTo(i * step, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i * step);
    ctx.lineTo(size, i * step);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

function makeCadDeckTexture() {
  if (typeof document === "undefined") return null;
  const size = 2048;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  // Matte dark graphite architectural concrete base
  ctx.fillStyle = "#1c2124";
  ctx.fillRect(0, 0, size, size);

  let s = 13379;
  const rnd = () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };

  // Subtle tonal depth & poured concrete clouding
  for (let i = 0; i < 720; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const r = 24 + rnd() * 140;
    const v = 22 + Math.floor(rnd() * 24);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${v},${v + 4},${v + 6},0.16)`);
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // Subtle ambient emerald wash around central monolith & main corridors
  const centerGlow = ctx.createRadialGradient(size * 0.5, size * 0.5, 16, size * 0.5, size * 0.5, size * 0.24);
  centerGlow.addColorStop(0, "rgba(16, 185, 129, 0.11)");
  centerGlow.addColorStop(0.55, "rgba(16, 185, 129, 0.035)");
  centerGlow.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = centerGlow;
  ctx.fillRect(0, 0, size, size);

  // Subtle concrete grain
  for (let i = 0; i < 6500; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    ctx.fillStyle = rnd() > 0.45 ? "rgba(255,255,255,0.028)" : "rgba(0,0,0,0.055)";
    ctx.fillRect(x, y, 1.5, 1.5);
  }

  // Helper: map world [-56..56] to canvas [0..2048]
  const wx = (x) => ((x + HQ_SLAB_HALF) / (HQ_SLAB_HALF * 2)) * size;
  const wz = (z) => ((z + HQ_SLAB_HALF) / (HQ_SLAB_HALF * 2)) * size;
  const ws = (m) => (m / (HQ_SLAB_HALF * 2)) * size;

  // Fine minor 2m architectural CAD grid
  ctx.strokeStyle = "rgba(215, 232, 226, 0.055)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let g = -54; g <= 54; g += 2) {
    const px = wx(g);
    const pz = wz(g);
    ctx.moveTo(px, ws(2));
    ctx.lineTo(px, size - ws(2));
    ctx.moveTo(ws(2), pz);
    ctx.lineTo(size - ws(2), pz);
  }
  ctx.stroke();

  // Primary 8m CAD drafting grid
  ctx.strokeStyle = "rgba(220, 238, 232, 0.145)";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let g = -48; g <= 48; g += 8) {
    const px = wx(g);
    const pz = wz(g);
    ctx.moveTo(px, ws(2));
    ctx.lineTo(px, size - ws(2));
    ctx.moveTo(ws(2), pz);
    ctx.lineTo(size - ws(2), pz);
  }
  ctx.stroke();

  // CAD crosshairs (+) at 16m structural intersections
  ctx.strokeStyle = "rgba(180, 245, 222, 0.34)";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let gx = -48; gx <= 48; gx += 16) {
    for (let gz = -48; gz <= 48; gz += 16) {
      const px = wx(gx);
      const pz = wz(gz);
      ctx.moveTo(px - 7, pz);
      ctx.lineTo(px + 7, pz);
      ctx.moveTo(px, pz - 7);
      ctx.lineTo(px, pz + 7);
    }
  }
  ctx.stroke();

  // Crisp outer perimeter CAD double frame
  ctx.strokeStyle = "rgba(225, 240, 235, 0.28)";
  ctx.lineWidth = 2.2;
  ctx.strokeRect(ws(2.2), ws(2.2), size - ws(4.4), size - ws(4.4));
  ctx.strokeStyle = "rgba(52, 211, 153, 0.22)";
  ctx.lineWidth = 1.2;
  ctx.strokeRect(ws(3.6), ws(3.6), size - ws(7.2), size - ws(7.2));

  // Architectural zone drafting footprints & technical blueprints etched into deck
  const drawCadZone = (cx, cz, w, d, label, sub) => {
    const x0 = wx(cx - w * 0.5);
    const z0 = wz(cz - d * 0.5);
    const rw = ws(w);
    const rd = ws(d);

    ctx.fillStyle = "rgba(12, 16, 18, 0.28)";
    ctx.fillRect(x0, z0, rw, rd);

    ctx.strokeStyle = "rgba(225, 242, 236, 0.24)";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x0, z0, rw, rd);

    // Corner brackets
    const b = 12;
    ctx.strokeStyle = "rgba(52, 211, 153, 0.55)";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(x0, z0 + b); ctx.lineTo(x0, z0); ctx.lineTo(x0 + b, z0);
    ctx.moveTo(x0 + rw - b, z0); ctx.lineTo(x0 + rw, z0); ctx.lineTo(x0 + rw, z0 + b);
    ctx.moveTo(x0, z0 + rd - b); ctx.lineTo(x0, z0 + rd); ctx.lineTo(x0 + b, z0 + rd);
    ctx.moveTo(x0 + rw - b, z0 + rd); ctx.lineTo(x0 + rw, z0 + rd); ctx.lineTo(x0 + rw, z0 + rd - b);
    ctx.stroke();

    ctx.font = "600 13px 'JetBrains Mono', ui-monospace, monospace";
    ctx.fillStyle = "rgba(210, 232, 224, 0.42)";
    ctx.fillText(label, x0 + 10, z0 + rd + 18);
    if (sub) {
      ctx.font = "500 10px 'JetBrains Mono', ui-monospace, monospace";
      ctx.fillStyle = "rgba(52, 211, 153, 0.42)";
      ctx.fillText(sub, x0 + 10, z0 + rd + 32);
    }
  };

  drawCadZone(0, 0, 14, 14, "SEC-00 // MONOLITH", "VAXUR HQ CORE");
  drawCadZone(-24, -4, 20, 20, "SEC-01 // AMPHITHEATER", "NUMBERS · DATA");
  drawCadZone(2, -26, 18, 15, "SEC-02 // PAVILION STUDIO", "EXEC MEETINGS");
  drawCadZone(26, -3, 18, 17, "SEC-03 // NEURAL LAB", "VAXUR AI");
  drawCadZone(-18, 22, 18, 15, "SEC-04 // TECH STUDIO", "VAXUR INNOVA");

  // Blueprint schematic micro-details near South & East open plaza (matches image.png foreground CAD details)
  const drawBlueprintChart = (x, z, w, h, title) => {
    const px = wx(x);
    const pz = wz(z);
    const pw = ws(w);
    const ph = ws(h);
    ctx.strokeStyle = "rgba(220, 238, 232, 0.22)";
    ctx.lineWidth = 1.2;
    ctx.strokeRect(px, pz, pw, ph);
    // Internal subdivided grid
    ctx.strokeStyle = "rgba(220, 238, 232, 0.12)";
    ctx.beginPath();
    for (let i = 1; i < 4; i++) {
      ctx.moveTo(px + (pw * i) / 4, pz);
      ctx.lineTo(px + (pw * i) / 4, pz + ph);
    }
    for (let j = 1; j < 3; j++) {
      ctx.moveTo(px, pz + (ph * j) / 3);
      ctx.lineTo(px + pw, pz + (ph * j) / 3);
    }
    ctx.stroke();
    ctx.font = "500 10px 'JetBrains Mono', ui-monospace, monospace";
    ctx.fillStyle = "rgba(220, 238, 232, 0.34)";
    ctx.fillText(title, px + 6, pz - 6);
  };

  drawBlueprintChart(6, 12, 10, 8, "SYS-GRID // 04.A");
  drawBlueprintChart(-6, 38, 14, 7, "CAD-ELEV // +00.00M");
  drawBlueprintChart(26, 32, 16, 8, "DATA-FLOW // 99.98%");
  drawBlueprintChart(-42, 34, 14, 7, "MOD-UNIT // REV.09");

  // Clean subtle white dashed circulation lanes
  ctx.save();
  ctx.setLineDash([8, 8]);
  ctx.strokeStyle = "rgba(235, 245, 242, 0.20)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(wx(-44), wz(0)); ctx.lineTo(wx(44), wz(0));
  ctx.moveTo(wx(0), wz(-44)); ctx.lineTo(wx(0), wz(44));
  ctx.stroke();
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function makeHologramScreenTexture(variant = "amphitheater") {
  if (typeof document === "undefined") return null;
  const w = 1024;
  const h = 512;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  // Translucent dark-emerald glass backing
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, "rgba(8, 28, 24, 0.86)");
  bg.addColorStop(0.5, "rgba(12, 42, 35, 0.78)");
  bg.addColorStop(1, "rgba(6, 22, 19, 0.88)");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Fine holographic scanline grid
  ctx.strokeStyle = "rgba(52, 211, 153, 0.11)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= w; x += 32) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
  }
  for (let y = 0; y <= h; y += 32) {
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
  }
  ctx.stroke();

  // Outer 2px hairline frame
  ctx.strokeStyle = "rgba(110, 231, 183, 0.72)";
  ctx.lineWidth = 3;
  ctx.strokeRect(12, 12, w - 24, h - 24);

  // Header metadata bar
  ctx.fillStyle = "rgba(52, 211, 153, 0.16)";
  ctx.fillRect(14, 14, w - 28, 46);
  ctx.font = "700 22px 'JetBrains Mono', ui-monospace, monospace";
  ctx.fillStyle = "#d1fae5";
  const titles = {
    amphitheater: "VAXUR // HQ TELEMETRY · LIVE ANALYTICS",
    studio: "VAXUR STUDIO // PRODUCT ARCHITECTURE",
    ai: "VAXUR AI // NEURAL CORE MATRIX",
    innova: "VAXUR INNOVA // CAD TOPOLOGY & R&D",
    pod: "FOCUS POD // ACTIVE SESSION",
  };
  ctx.fillText(titles[variant] || titles.amphitheater, 34, 44);
  ctx.textAlign = "right";
  ctx.fillStyle = "#34d399";
  ctx.font = "600 18px 'JetBrains Mono', ui-monospace, monospace";
  ctx.fillText("STATUS: NOMINAL · 60 FPS", w - 34, 44);
  ctx.textAlign = "left";

  if (variant === "ai") {
    // Circular holographic neural node network
    const cx = w * 0.5;
    const cy = h * 0.56;
    const rings = [65, 118, 168];
    rings.forEach((r, idx) => {
      ctx.strokeStyle = idx === 1 ? "rgba(52, 211, 153, 0.75)" : "rgba(167, 243, 208, 0.35)";
      ctx.lineWidth = idx === 1 ? 2.5 : 1.5;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    });
    const nodes = [];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const r = i % 2 === 0 ? 118 : 168;
      nodes.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
    ctx.strokeStyle = "rgba(52, 211, 153, 0.34)";
    ctx.lineWidth = 1.4;
    for (let i = 0; i < nodes.length; i++) {
      const [x1, y1] = nodes[i];
      const [x2, y2] = nodes[(i + 3) % nodes.length];
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.fillStyle = "#6ee7b7";
      ctx.beginPath();
      ctx.arc(x1, y1, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    // Side telemetry columns
    ctx.font = "500 15px 'JetBrains Mono', monospace";
    ctx.fillStyle = "rgba(209, 250, 229, 0.75)";
    ["AGENTS: 14 ACTIVE", "INFERENCE: 18ms", "CLUSTER: EU-MAD-01", "SYNC: REALTIME"].forEach((line, i) => {
      ctx.fillText(line, 40, 120 + i * 32);
    });
  } else if (variant === "innova") {
    // Isometric wireframe terrain / pyramid mesh + data bars (matches image.png bottom-left screen)
    const cx = w * 0.54;
    const cy = h * 0.62;
    ctx.strokeStyle = "rgba(110, 231, 183, 0.72)";
    ctx.lineWidth = 2;
    for (let i = -5; i <= 5; i++) {
      const x1 = cx + i * 24 - 90;
      const y1 = cy + i * 11 + 45;
      const x2 = cx + i * 24 + 90;
      const y2 = cy + i * 11 - 45;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
    // Wireframe peak
    ctx.strokeStyle = "#d1fae5";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(cx - 110, cy + 40);
    ctx.lineTo(cx, cy - 115);
    ctx.lineTo(cx + 125, cy + 28);
    ctx.lineTo(cx - 110, cy + 40);
    ctx.moveTo(cx, cy - 115);
    ctx.lineTo(cx + 10, cy + 62);
    ctx.stroke();

    // Left metrics list
    ctx.font = "600 16px 'JetBrains Mono', monospace";
    ctx.fillStyle = "#a7f3d0";
    ["CAD MODEL // V4.2", "MESH DENSITY: 99.4%", "STRESS DELTA: 0.012", "BUILD QUEUE: READY"].forEach((t, i) => {
      ctx.fillText(t, 42, 118 + i * 36);
    });
    for (let i = 0; i < 8; i++) {
      const bh = 30 + ((i * 29) % 110);
      ctx.fillStyle = i % 2 === 0 ? "rgba(52, 211, 153, 0.68)" : "rgba(209, 250, 229, 0.42)";
      ctx.fillRect(42 + i * 28, 430 - bh, 18, bh);
    }
  } else {
    // Amphitheater / Studio executive telemetry wall: waveform + wireframe sphere + structured specs
    ctx.strokeStyle = "rgba(110, 231, 183, 0.88)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let x = 44; x < 640; x += 8) {
      const t = (x - 44) / 596;
      const y = 260 - Math.sin(t * Math.PI * 5) * 58 - Math.cos(t * Math.PI * 11) * 24 - t * 55;
      if (x === 44) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Area fill under curve
    ctx.lineTo(632, 360);
    ctx.lineTo(44, 360);
    ctx.closePath();
    const fillGrad = ctx.createLinearGradient(0, 140, 0, 360);
    fillGrad.addColorStop(0, "rgba(52, 211, 153, 0.34)");
    fillGrad.addColorStop(1, "rgba(52, 211, 153, 0.02)");
    ctx.fillStyle = fillGrad;
    ctx.fill();

    // Wireframe globe on right
    const gx = 815;
    const gy = 250;
    const gr = 104;
    ctx.strokeStyle = "rgba(167, 243, 208, 0.68)";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(gx, gy, gr, 0, Math.PI * 2);
    ctx.stroke();
    for (let k = -2; k <= 2; k++) {
      ctx.beginPath();
      ctx.ellipse(gx, gy, gr * Math.cos(k * 0.42), gr, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(gx, gy, gr, gr * Math.cos(k * 0.42) * 0.45, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Bottom readout strip
    ctx.font = "600 16px 'JetBrains Mono', monospace";
    ctx.fillStyle = "#d1fae5";
    ctx.fillText("NODE CLUSTER: MADRID-HQ   ·   UPTIME: 99.99%   ·   WORKSPACES: 04 ONLINE", 44, 442);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeMonolithSignTexture() {
  if (typeof document === "undefined") return null;
  const w = 1024;
  const h = 256;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.clearRect(0, 0, w, h);

  // Subtle dark architectural mounting plaque shadow
  ctx.font = "800 132px 'Inter', -apple-system, BlinkMacSystemFont, 'SF Pro Display', sans-serif";
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";

  const leftPart = "VAXUR";
  const sepPart = " // ";
  const rightPart = "HQ";

  const w1 = ctx.measureText(leftPart).width;
  const w2 = ctx.measureText(sepPart).width;
  const w3 = ctx.measureText(rightPart).width;
  const totalW = w1 + w2 + w3;
  const startX = (w - totalW) * 0.5;
  const cy = h * 0.52;

  // Crisp architectural drop depth
  ctx.shadowColor = "rgba(0, 0, 0, 0.85)";
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  ctx.fillStyle = "#f4f7f6";
  ctx.fillText(leftPart, startX, cy);

  // Luminous emerald "// HQ"
  ctx.shadowColor = "rgba(52, 211, 153, 0.72)";
  ctx.shadowBlur = 26;
  ctx.shadowOffsetY = 0;
  ctx.fillStyle = "#34d399";
  ctx.fillText(sepPart + rightPart, startX + w1, cy);

  // Thin crisp underline highlight
  ctx.shadowBlur = 10;
  ctx.fillStyle = "rgba(52, 211, 153, 0.85)";
  ctx.fillRect(startX + w1 + 16, h * 0.86, w2 + w3 - 16, 4);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function makeSoftMistTexture() {
  if (typeof document === "undefined") return null;
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const g = ctx.createRadialGradient(size * 0.5, size * 0.5, 10, size * 0.5, size * 0.5, size * 0.5);
  g.addColorStop(0, "rgba(180, 206, 200, 0.24)");
  g.addColorStop(0.45, "rgba(120, 148, 142, 0.10)");
  g.addColorStop(1, "rgba(12, 18, 20, 0.0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Shared architectural material palette (created lazily & reused across the HQ for fast FPS)
let sharedPalette = null;

function getHqMaterials() {
  if (sharedPalette) return sharedPalette;
  const concreteTex = makeConcreteCanvasTexture(7, [38, 43, 46], 512);
  if (concreteTex) concreteTex.repeat.set(2, 2);
  const darkConcreteTex = makeConcreteCanvasTexture(19, [22, 26, 29], 512);
  if (darkConcreteTex) darkConcreteTex.repeat.set(2, 2);

  sharedPalette = {
    concrete: new THREE.MeshStandardMaterial({
      color: 0x3a4145,
      map: concreteTex || null,
      roughness: 0.84,
      metalness: 0.08,
    }),
    concreteLight: new THREE.MeshStandardMaterial({
      color: 0x525a5e,
      map: concreteTex || null,
      roughness: 0.8,
      metalness: 0.06,
    }),
    concreteDark: new THREE.MeshStandardMaterial({
      color: 0x1e2326,
      map: darkConcreteTex || null,
      roughness: 0.86,
      metalness: 0.14,
    }),
    steel: new THREE.MeshStandardMaterial({
      color: 0x13171a,
      roughness: 0.36,
      metalness: 0.78,
    }),
    steelTrim: new THREE.MeshStandardMaterial({
      color: 0x262d31,
      roughness: 0.32,
      metalness: 0.72,
    }),
    obsidian: new THREE.MeshStandardMaterial({
      color: 0x0b0e10,
      roughness: 0.28,
      metalness: 0.55,
    }),
    deskTop: new THREE.MeshStandardMaterial({
      color: 0x9aa4a6,
      roughness: 0.42,
      metalness: 0.1,
    }),
    glass: new THREE.MeshPhysicalMaterial({
      color: 0x7aa39a,
      roughness: 0.08,
      metalness: 0.12,
      transmission: 0.0,
      transparent: true,
      opacity: 0.24,
      reflectivity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
    glassEdge: new THREE.MeshBasicMaterial({
      color: 0xa7f3d0,
      transparent: true,
      opacity: 0.26,
    }),
    emeraldGlow: new THREE.MeshStandardMaterial({
      color: 0x34d399,
      emissive: 0x10b981,
      emissiveIntensity: 1.8,
      roughness: 0.2,
      metalness: 0.1,
    }),
    emeraldCore: new THREE.MeshStandardMaterial({
      color: 0xd1fae5,
      emissive: 0x34d399,
      emissiveIntensity: 2.3,
      roughness: 0.12,
      metalness: 0.05,
    }),
    whiteGlow: new THREE.MeshStandardMaterial({
      color: 0xf1f5f4,
      emissive: 0xd1fae5,
      emissiveIntensity: 0.65,
      roughness: 0.3,
      metalness: 0.1,
    }),
    foliageDark: new THREE.MeshStandardMaterial({
      color: 0x19382d,
      roughness: 0.76,
      metalness: 0.06,
    }),
    foliageMid: new THREE.MeshStandardMaterial({
      color: 0x214c3c,
      roughness: 0.72,
      metalness: 0.06,
    }),
  };
  return sharedPalette;
}

// Helper to add a box mesh cleanly
function addBox(parent, w, h, d, x, y, z, mat, cast = true, receive = true) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = cast;
  m.receiveShadow = receive;
  parent.add(m);
  return m;
}

// Helper: framed tempered glass panel with razor-thin matte-black steel mullions
function addGlassWall(parent, width, height, x, y, z, rotY = 0, mullions = 2) {
  const M = getHqMaterials();
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;

  const pane = new THREE.Mesh(new THREE.BoxGeometry(width - 0.12, height - 0.12, 0.06), M.glass);
  pane.castShadow = false;
  pane.receiveShadow = false;
  g.add(pane);

  // Top and bottom steel tracks
  addBox(g, width, 0.12, 0.14, 0, height * 0.5 - 0.06, 0, M.steel, true, true);
  addBox(g, width, 0.1, 0.14, 0, -height * 0.5 + 0.05, 0, M.steel, false, true);

  // Vertical mullions
  const count = Math.max(1, mullions);
  for (let i = 0; i <= count; i++) {
    const mx = -width * 0.5 + (width * i) / count;
    addBox(g, 0.1, height, 0.14, mx, 0, 0, M.steel, true, true);
  }

  parent.add(g);
  return g;
}

// Helper: minimalist executive technical workstation desk + dual monitors + chair
function addTechnicalDesk(parent, x, y, z, rotY = 0, length = 3.2) {
  const M = getHqMaterials();
  const d = new THREE.Group();
  d.position.set(x, y, z);
  d.rotation.y = rotY;

  // Tabletop & dark steel legs
  addBox(d, length, 0.08, 1.15, 0, 0.78, 0, M.deskTop, true, true);
  addBox(d, 0.08, 0.76, 1.05, -length * 0.45, 0.38, 0, M.steel, true, true);
  addBox(d, 0.08, 0.76, 1.05, length * 0.45, 0.38, 0, M.steel, true, true);
  addBox(d, length * 0.88, 0.06, 0.08, 0, 0.52, -0.35, M.steel, false, false);

  // Dual slim monitors with subtle emerald-tinted glow screens
  const monPositions = length >= 2.8 ? [-0.65, 0.65] : [0];
  for (const mx of monPositions) {
    addBox(d, 0.06, 0.32, 0.06, mx, 0.96, -0.28, M.steel, false, false);
    addBox(d, 0.82, 0.48, 0.05, mx, 1.16, -0.26, M.obsidian, true, false);
    addBox(d, 0.76, 0.42, 0.02, mx, 1.16, -0.23, M.emeraldGlow, false, false);
    // Keyboard pad
    addBox(d, 0.44, 0.02, 0.16, mx, 0.83, 0.14, M.steel, false, false);
  }

  // Ergonomic minimalist swivel chair
  const chairZ = 0.76;
  addBox(d, 0.56, 0.08, 0.54, 0, 0.48, chairZ, M.obsidian, true, true);
  addBox(d, 0.52, 0.62, 0.08, 0, 0.8, chairZ + 0.26, M.obsidian, true, true);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.44, 10), M.steel);
  stem.position.set(0, 0.24, chairZ);
  d.add(stem);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.05, 10), M.steel);
  base.position.set(0, 0.04, chairZ);
  d.add(base);

  parent.add(d);
  return d;
}

// Helper: stylized geometric low-poly architectural pine tree (matches top-left of image.png)
function buildGeometricTree(scale = 1.0, seed = 0) {
  const M = getHqMaterials();
  const g = new THREE.Group();

  // Minimalist dark concrete square planter
  addBox(g, 1.45 * scale, 0.34 * scale, 1.45 * scale, 0, 0.17 * scale, 0, M.concreteDark, true, true);
  addBox(g, 1.2 * scale, 0.1 * scale, 1.2 * scale, 0, 0.34 * scale, 0, M.obsidian, false, true);

  // Dark slim trunk
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11 * scale, 0.15 * scale, 1.4 * scale, 6),
    M.steel,
  );
  trunk.position.y = 0.9 * scale;
  trunk.castShadow = true;
  g.add(trunk);

  // Stacked faceted geometric conifer tiers (4–6 sided clean architectural cones)
  const tiers = [
    { r: 1.08, h: 1.75, y: 2.15, mat: M.foliageDark },
    { r: 0.84, h: 1.55, y: 3.15, mat: M.foliageMid },
    { r: 0.56, h: 1.35, y: 4.08, mat: M.foliageDark },
  ];
  tiers.forEach((tier, i) => {
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(tier.r * scale, tier.h * scale, 6),
      tier.mat,
    );
    cone.position.y = tier.y * scale;
    cone.rotation.y = seed * 0.7 + i * 0.52;
    cone.castShadow = true;
    cone.receiveShadow = true;
    g.add(cone);
  });

  return g;
}

// ── 1. Elevated Dark Concrete & Steel CAD Technical Platform ──────────────────

export function buildVaxurHqPlatform() {
  const M = getHqMaterials();
  const group = new THREE.Group();
  group.name = "vaxur-hq-platform";

  const W = HQ_SLAB_HALF * 2; // 112m
  const cadTex = makeCadDeckTexture();
  const deckMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: cadTex || null,
    roughness: 0.82,
    metalness: 0.14,
  });

  // Main elevated CAD deck surface (top at y = 0)
  const topSlab = new THREE.Mesh(new THREE.BoxGeometry(W, 1.4, W), [
    M.concreteDark,
    M.concreteDark,
    deckMat,
    M.obsidian,
    M.concreteDark,
    M.concreteDark,
  ]);
  topSlab.position.set(0, -0.7, 0);
  topSlab.receiveShadow = true;
  topSlab.castShadow = false;
  group.add(topSlab);

  // Crisp beveled brushed-steel perimeter lip around the slab edge
  const edgeT = 0.55;
  const edgeH = 0.42;
  addBox(group, W + edgeT * 2, edgeH, edgeT, 0, -0.15, HQ_SLAB_HALF + edgeT * 0.5, M.steelTrim, false, true);
  addBox(group, W + edgeT * 2, edgeH, edgeT, 0, -0.15, -HQ_SLAB_HALF - edgeT * 0.5, M.steelTrim, false, true);
  addBox(group, edgeT, edgeH, W, HQ_SLAB_HALF + edgeT * 0.5, -0.15, 0, M.steelTrim, false, true);
  addBox(group, edgeT, edgeH, W, -HQ_SLAB_HALF - edgeT * 0.5, -0.15, 0, M.steelTrim, false, true);

  // Recessed shadow reveal + deep brutalist structural plinth chassis (visible at bottom of isometric view!)
  addBox(group, W - 1.6, 1.2, W - 1.6, 0, -2.0, 0, M.obsidian, false, false);
  addBox(group, W - 0.6, HQ_SLAB_DEPTH - 2.6, W - 0.6, 0, -2.6 - (HQ_SLAB_DEPTH - 2.6) * 0.5, 0, M.steel, false, true);

  // Structural vertical buttress ribs along all 4 sides of the elevated slab (exact brutalist cutaway detail)
  for (let i = -48; i <= 48; i += 12) {
    addBox(group, 1.1, HQ_SLAB_DEPTH - 1.6, 1.35, i, -1.6 - (HQ_SLAB_DEPTH - 1.6) * 0.5, HQ_SLAB_HALF - 0.1, M.concreteDark, false, true);
    addBox(group, 1.1, HQ_SLAB_DEPTH - 1.6, 1.35, i, -1.6 - (HQ_SLAB_DEPTH - 1.6) * 0.5, -HQ_SLAB_HALF + 0.1, M.concreteDark, false, true);
    addBox(group, 1.35, HQ_SLAB_DEPTH - 1.6, 1.1, HQ_SLAB_HALF - 0.1, -1.6 - (HQ_SLAB_DEPTH - 1.6) * 0.5, i, M.concreteDark, false, true);
    addBox(group, 1.35, HQ_SLAB_DEPTH - 1.6, 1.1, -HQ_SLAB_HALF + 0.1, -1.6 - (HQ_SLAB_DEPTH - 1.6) * 0.5, i, M.concreteDark, false, true);
  }

  // Horizontal steel girder band along slab underside
  addBox(group, W + 0.4, 0.75, 0.75, 0, -5.8, HQ_SLAB_HALF + 0.1, M.steelTrim, false, false);
  addBox(group, 0.75, 0.75, W + 0.4, HQ_SLAB_HALF + 0.1, -5.8, 0, M.steelTrim, false, false);
  addBox(group, W + 0.4, 0.75, 0.75, 0, -5.8, -HQ_SLAB_HALF - 0.1, M.steelTrim, false, false);
  addBox(group, 0.75, 0.75, W + 0.4, -HQ_SLAB_HALF - 0.1, -5.8, 0, M.steelTrim, false, false);

  // Luminous emerald optical fiber conduits embedded flush in the CAD concrete deck
  const conduitMat = new THREE.MeshBasicMaterial({
    color: 0x34d399,
    transparent: true,
    opacity: 0.72,
  });
  const conduitLines = [
    { x: -12, z: -2, w: 12, d: 0.14 },
    { x: 13, z: -2, w: 14, d: 0.14 },
    { x: 1, z: -13, w: 0.14, d: 14 },
    { x: -9, z: 11, w: 0.14, d: 12 },
    { x: -9, z: 17, w: 10, d: 0.14 },
    { x: 11, z: 11, w: 0.14, d: 12 },
    { x: 15, z: 17, w: 9, d: 0.14 },
  ];
  for (const c of conduitLines) {
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(c.w, c.d), conduitMat);
    strip.rotation.x = -Math.PI * 0.5;
    strip.position.set(c.x, 0.015, c.z);
    strip.raycast = () => {};
    group.add(strip);
  }

  // Animated traveling data pulses gliding along the emerald floor conduits
  const pulses = [];
  const pulseGeo = new THREE.BoxGeometry(0.95, 0.06, 0.22);
  const pulseMat = new THREE.MeshBasicMaterial({ color: 0xa7f3d0 });
  const pulseTracks = [
    { ax: -6, az: -2, bx: -18, bz: -2, phase: 0.0, rotY: 0 },
    { ax: 6, az: -2, bx: 20, bz: -2, phase: 0.35, rotY: 0 },
    { ax: 1, az: -6, bx: 1, bz: -20, phase: 0.65, rotY: Math.PI * 0.5 },
    { ax: -9, az: 5, bx: -9, bz: 17, phase: 0.2, rotY: Math.PI * 0.5 },
    { ax: 11, az: 5, bx: 11, bz: 17, phase: 0.8, rotY: Math.PI * 0.5 },
  ];
  for (const tr of pulseTracks) {
    const p = new THREE.Mesh(pulseGeo, pulseMat);
    p.rotation.y = tr.rotY;
    p.position.y = 0.03;
    p.raycast = () => {};
    group.add(p);
    pulses.push({ mesh: p, ...tr });
  }

  // Stylized geometric architectural conifers & minimalist emerald monolith hedges (matches image.png upper-left)
  const treeSpots = [
    [-39, -37, 1.12],
    [-33, -41, 0.94],
    [-26, -42, 1.18],
    [-19, -44, 0.88],
    [-44, -29, 1.0],
    [-46, -15, 0.92],
    [16, -42, 1.05],
    [24, -41, 0.9],
    [43, -33, 1.08],
    [45, -24, 0.88],
    [44, 28, 1.02],
    [-44, 31, 0.96],
  ];
  treeSpots.forEach(([tx, tz, sc], idx) => {
    const tree = buildGeometricTree(sc, idx + 1);
    tree.position.set(tx, 0, tz);
    group.add(tree);
  });

  // Architectural stepped emerald-slate hedge sculptures (seen beside amphitheater in image.png)
  const hedgeSpots = [
    [-15, -20, 0],
    [-13, -18, 0.4],
    [14, 14, 0],
    [-4, -14, 0],
  ];
  hedgeSpots.forEach(([hx, hz, rot]) => {
    const hg = new THREE.Group();
    hg.position.set(hx, 0, hz);
    hg.rotation.y = rot;
    addBox(hg, 2.2, 0.28, 1.1, 0, 0.14, 0, M.concreteDark, true, true);
    addBox(hg, 0.95, 2.2, 0.72, -0.42, 1.24, 0, M.foliageDark, true, true);
    addBox(hg, 0.82, 1.45, 0.68, 0.46, 0.86, 0.05, M.foliageMid, true, true);
    group.add(hg);
  });

  // Soft atmospheric volumetric mist planes drifting around the northern/outer rim (matches image.png moody fog)
  const mistTex = makeSoftMistTexture();
  const mistLayers = [];
  if (mistTex) {
    const mistGeo = new THREE.PlaneGeometry(52, 52);
    const mistCoords = [
      [-48, 3.5, -58, 1.15],
      [-12, 4.2, -62, 1.35],
      [30, 3.8, -58, 1.2],
      [-60, 3.0, -18, 1.25],
      [60, 3.2, -22, 1.15],
      [-58, 2.8, 28, 1.1],
      [58, 3.0, 26, 1.05],
    ];
    mistCoords.forEach(([mx, my, mz, sc], idx) => {
      const mMat = new THREE.MeshBasicMaterial({
        map: mistTex,
        transparent: true,
        opacity: 0.48,
        depthWrite: false,
      });
      const plane = new THREE.Mesh(mistGeo, mMat);
      plane.rotation.x = -Math.PI * 0.5;
      plane.position.set(mx, my, mz);
      plane.scale.setScalar(sc);
      plane.raycast = () => {};
      group.add(plane);
      mistLayers.push({ mesh: plane, baseX: mx, baseZ: mz, phase: idx * 1.15 });
    });
  }

  return {
    group,
    step(t) {
      for (const p of pulses) {
        const u = (t * 0.34 + p.phase) % 1;
        p.mesh.position.x = p.ax + (p.bx - p.ax) * u;
        p.mesh.position.z = p.az + (p.bz - p.az) * u;
      }
      for (const m of mistLayers) {
        m.mesh.position.x = m.baseX + Math.sin(t * 0.14 + m.phase) * 3.8;
        m.mesh.position.z = m.baseZ + Math.cos(t * 0.11 + m.phase) * 2.4;
      }
    },
  };
}

// ── 2. Central Monolith Sculpture & Integrated 3D "VAXUR // HQ" Signage ───────

function buildCentralMonolith() {
  const M = getHqMaterials();
  const group = new THREE.Group();
  group.name = "hq-central-monolith";

  // 2-tier dark brutalist plinth
  addBox(group, 10.6, 0.62, 10.6, 0, 0.31, 0, M.obsidian, true, true);
  addBox(group, 10.72, 0.08, 10.72, 0, 0.64, 0, M.steelTrim, false, false);

  addBox(group, 8.4, 0.88, 8.4, 0, 1.06, 0, M.concreteDark, true, true);
  // Crisp luminous emerald hairline accent along front-right & upper perimeter
  addBox(group, 8.48, 0.06, 0.08, 0, 1.52, 4.22, M.emeraldGlow, false, false);
  addBox(group, 0.08, 0.06, 8.48, 4.22, 1.52, 0, M.emeraldGlow, false, false);
  addBox(group, 8.48, 0.06, 0.08, 0, 1.52, -4.22, M.emeraldGlow, false, false);
  addBox(group, 0.08, 0.06, 8.48, -4.22, 1.52, 0, M.emeraldGlow, false, false);

  // Towering sculptural brutalist split-monolith (angular concrete/obsidian slabs + glowing light core)
  const leftSlab = addBox(group, 2.35, 10.2, 2.6, -1.15, 6.55, -0.35, M.concrete, true, true);
  leftSlab.rotation.y = 0.06;

  const rightSlab = addBox(group, 2.15, 11.4, 2.4, 1.25, 7.15, 0.25, M.concreteDark, true, true);
  rightSlab.rotation.y = -0.05;

  // Angular sheared architectural crown bevel
  const topBlade = addBox(group, 3.8, 3.4, 1.9, 0.3, 10.6, -0.1, M.concreteLight, true, true);
  topBlade.rotation.z = -0.34;
  topBlade.rotation.y = 0.14;

  // Faceted glowing emerald/white geometric light prisms slicing diagonally through the monolith
  const prismGroup = new THREE.Group();
  prismGroup.position.set(0, 6.4, 0.1);

  const coreBeam = new THREE.Mesh(new THREE.OctahedronGeometry(2.15, 0), M.emeraldCore);
  coreBeam.scale.set(0.75, 2.35, 0.65);
  coreBeam.rotation.set(0.18, 0.42, -0.26);
  prismGroup.add(coreBeam);

  const shardA = new THREE.Mesh(new THREE.BoxGeometry(0.28, 6.8, 2.25), M.emeraldCore);
  shardA.rotation.set(0.1, 0.28, -0.36);
  shardA.position.set(-0.25, -0.4, 0.45);
  prismGroup.add(shardA);

  const shardB = new THREE.Mesh(new THREE.BoxGeometry(0.22, 5.2, 1.95), M.whiteGlow);
  shardB.rotation.set(-0.12, -0.25, 0.42);
  shardB.position.set(0.45, 1.15, 0.35);
  prismGroup.add(shardB);

  // Frosted diagonal glass deflector fins
  const finMat = new THREE.MeshPhysicalMaterial({
    color: 0xd1fae5,
    emissive: 0x34d399,
    emissiveIntensity: 0.55,
    transparent: true,
    opacity: 0.55,
    roughness: 0.12,
    metalness: 0.1,
    side: THREE.DoubleSide,
  });
  const fin1 = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 5.8), finMat);
  fin1.position.set(0.05, 0.25, 1.38);
  fin1.rotation.set(0, 0.18, -0.28);
  prismGroup.add(fin1);

  group.add(prismGroup);

  // Integrated high-end 3D "VAXUR // HQ" signage mounted prominently on front & right plinth aprons
  const signTex = makeMonolithSignTexture();
  if (signTex) {
    const signMat = new THREE.MeshBasicMaterial({
      map: signTex,
      transparent: true,
      depthWrite: false,
    });
    // Front (+Z) architectural signage
    addBox(group, 7.2, 1.25, 0.42, 0, 1.12, 4.46, M.obsidian, true, true);
    const frontSign = new THREE.Mesh(new THREE.PlaneGeometry(6.9, 1.72), signMat);
    frontSign.position.set(0, 1.24, 4.7);
    group.add(frontSign);

    // East (+X) mirrored architectural signage so isometric view from either angle reads clearly
    addBox(group, 0.42, 1.25, 7.2, 4.46, 1.12, 0, M.obsidian, true, true);
    const eastSign = new THREE.Mesh(new THREE.PlaneGeometry(6.9, 1.72), signMat);
    eastSign.rotation.y = Math.PI * 0.5;
    eastSign.position.set(4.7, 1.24, 0);
    group.add(eastSign);
  }

  group.userData.hqAnimStep = (t) => {
    const pulse = 1.75 + Math.sin(t * 2.1) * 0.35;
    M.emeraldCore.emissiveIntensity = pulse;
    prismGroup.position.y = 6.4 + Math.sin(t * 1.4) * 0.08;
  };

  return group;
}

// ── 3. Open Brutalist Amphitheater + Giant Holographic Wall (VAXUR Numbers) ──

function buildAmphitheaterPavilion() {
  const M = getHqMaterials();
  const group = new THREE.Group();
  group.name = "hq-amphitheater";

  // Raised concrete foundation apron
  addBox(group, 19.6, 0.36, 18.4, 0, 0.18, 0, M.concreteDark, true, true);

  // Semicircular tiered brutalist concrete gradas (6 stepped arcs opening toward the stage at -Z)
  const stepCount = 6;
  const segments = 18;
  for (let s = 0; s < stepCount; s++) {
    const r = 4.6 + s * 1.05;
    const h = 0.42 + s * 0.36;
    const stepMat = s % 2 === 0 ? M.concrete : M.concreteLight;
    for (let i = 0; i < segments; i++) {
      const a0 = -Math.PI * 0.08 + (i / segments) * Math.PI * 1.16;
      const a1 = -Math.PI * 0.08 + ((i + 1) / segments) * Math.PI * 1.16;
      const am = (a0 + a1) * 0.5;
      const segW = Math.max(0.9, r * (a1 - a0) * 1.06);
      const sx = Math.cos(am) * r;
      const sz = -2.2 + Math.sin(am) * r;
      const block = addBox(group, segW, h, 1.08, sx, 0.36 + h * 0.5, sz, stepMat, true, true);
      block.rotation.y = -am + Math.PI * 0.5;
    }
  }

  // Outer curved retaining wall flanking wings
  addBox(group, 1.1, 3.2, 8.2, -9.2, 1.75, 1.2, M.concreteDark, true, true);
  addBox(group, 1.1, 3.2, 8.2, 9.2, 1.75, 1.2, M.concreteDark, true, true);

  // Monumental brutalist concrete frame holding the Giant Holographic Screen at -Z
  addBox(group, 14.8, 7.2, 1.1, 0, 3.9, -7.2, M.concreteDark, true, true);
  addBox(group, 15.2, 0.42, 1.6, 0, 7.62, -7.0, M.concreteLight, true, true);
  addBox(group, 13.6, 5.6, 0.24, 0, 4.1, -6.58, M.obsidian, false, true);

  const screenTex = makeHologramScreenTexture("amphitheater");
  const screenMat = new THREE.MeshBasicMaterial({
    map: screenTex || null,
    color: 0xe6fff5,
    transparent: true,
    opacity: 0.92,
  });
  const screenMesh = new THREE.Mesh(new THREE.PlaneGeometry(13.2, 5.2), screenMat);
  screenMesh.position.set(0, 4.1, -6.42);
  group.add(screenMesh);

  // Glowing emerald frame trim on the holographic wall
  addBox(group, 13.4, 0.07, 0.08, 0, 6.72, -6.45, M.emeraldGlow, false, false);
  addBox(group, 13.4, 0.07, 0.08, 0, 1.48, -6.45, M.emeraldGlow, false, false);

  // Circular holographic presenter podium at stage center (exact match to image.png!)
  const podium = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.6, 0.34, 24), M.obsidian);
  podium.position.set(0, 0.52, -2.1);
  podium.receiveShadow = true;
  group.add(podium);

  const podiumRing = new THREE.Mesh(new THREE.RingGeometry(1.36, 1.56, 32), M.emeraldCore);
  podiumRing.rotation.x = -Math.PI * 0.5;
  podiumRing.position.set(0, 0.71, -2.1);
  group.add(podiumRing);

  // Floating rotating holographic data cone/wireframe above the presenter podium
  const holoObj = new THREE.Group();
  holoObj.position.set(0, 1.85, -2.1);
  const holoWire = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.76, 1),
    new THREE.MeshBasicMaterial({ color: 0x6ee7b7, wireframe: true, transparent: true, opacity: 0.75 }),
  );
  holoObj.add(holoWire);
  const holoCone = new THREE.Mesh(
    new THREE.ConeGeometry(1.15, 1.35, 20, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  holoCone.rotation.x = Math.PI;
  holoCone.position.y = -0.52;
  holoObj.add(holoCone);
  group.add(holoObj);

  group.userData.hqAnimStep = (t) => {
    holoWire.rotation.y = t * 0.85;
    holoWire.rotation.x = Math.sin(t * 0.7) * 0.25;
    holoObj.position.y = 1.85 + Math.sin(t * 2.2) * 0.12;
  };

  return group;
}

// ── 4. Executive Glass Meeting & Design Pavilion (VAXUR Studio) ──────────────

function buildGlassMeetingPavilion() {
  const M = getHqMaterials();
  const group = new THREE.Group();
  group.name = "hq-studio-pavilion";

  const W = 16.4;
  const D = 12.8;
  const H = 5.4;

  // Raised dark concrete architectural plinth
  addBox(group, W + 1.2, 0.42, D + 1.2, 0, 0.21, 0, M.concreteDark, true, true);
  addBox(group, W, 0.08, D, 0, 0.46, 0, M.obsidian, false, true);

  // Brutalist raw-concrete left shear wall & rear anchor core
  addBox(group, 0.85, H, D, -W * 0.5 + 0.42, 0.46 + H * 0.5, 0, M.concrete, true, true);
  addBox(group, W * 0.44, H, 0.85, -W * 0.28, 0.46 + H * 0.5, -D * 0.5 + 0.42, M.concreteDark, true, true);

  // Cantilevered slim brutalist roof perimeter frame (open skylight center so interior shines in isometric view!)
  const roofY = 0.46 + H;
  addBox(group, W + 0.9, 0.44, 1.5, 0, roofY + 0.22, -D * 0.5 + 0.6, M.concreteDark, true, true);
  addBox(group, W + 0.9, 0.44, 1.1, 0, roofY + 0.22, D * 0.5 - 0.35, M.steel, true, true);
  addBox(group, 1.5, 0.44, D, -W * 0.5 + 0.6, roofY + 0.22, 0, M.concreteDark, true, true);
  addBox(group, 1.1, 0.44, D, W * 0.5 - 0.35, roofY + 0.22, 0, M.steel, true, true);
  // Subtle roof glass louvers
  for (let lx = -4.5; lx <= 4.5; lx += 3.0) {
    addBox(group, 0.14, 0.26, D - 2.2, lx, roofY + 0.14, 0, M.steelTrim, true, false);
  }

  // Translucent tempered glass curtain walls (East, North-East, and Front with central wide architectural doorway)
  addGlassWall(group, D - 0.4, H, W * 0.5 - 0.12, 0.46 + H * 0.5, 0, Math.PI * 0.5, 3);
  addGlassWall(group, W * 0.54, H, W * 0.22, 0.46 + H * 0.5, -D * 0.5 + 0.12, 0, 2);
  addGlassWall(group, 5.2, H, -W * 0.5 + 3.4, 0.46 + H * 0.5, D * 0.5 - 0.12, 0, 2);
  addGlassWall(group, 5.2, H, W * 0.5 - 2.7, 0.46 + H * 0.5, D * 0.5 - 0.12, 0, 2);
  // Glowing emerald architectural doorway threshold
  addBox(group, 4.2, 0.05, 0.22, 0.2, 0.52, D * 0.5 - 0.1, M.emeraldGlow, false, false);

  // Executive meeting table visible cleanly through the tempered glass
  addBox(group, 6.8, 0.12, 2.5, 0.6, 1.24, 0.4, M.deskTop, true, true);
  addBox(group, 0.22, 0.78, 1.9, -1.8, 0.85, 0.4, M.steel, true, true);
  addBox(group, 0.22, 0.78, 1.9, 3.0, 0.85, 0.4, M.steel, true, true);
  // Tabletop minimalist glowing architectural model strip
  addBox(group, 2.6, 0.05, 0.7, 0.6, 1.33, 0.4, M.emeraldGlow, false, false);

  // Minimalist conference chairs around the table
  for (let cx = -1.6; cx <= 2.8; cx += 1.45) {
    addBox(group, 0.56, 0.52, 0.54, cx, 0.74, -1.35, M.obsidian, true, true);
    addBox(group, 0.54, 0.56, 0.08, cx, 1.15, -1.6, M.obsidian, true, true);
    addBox(group, 0.56, 0.52, 0.54, cx, 0.74, 2.15, M.obsidian, true, true);
    addBox(group, 0.54, 0.56, 0.08, cx, 1.15, 2.4, M.obsidian, true, true);
  }

  // Interior translucent holographic wall board on back concrete wall
  const boardTex = makeHologramScreenTexture("studio");
  const boardMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(5.6, 2.8),
    new THREE.MeshBasicMaterial({ map: boardTex || null, transparent: true, opacity: 0.9 }),
  );
  boardMesh.position.set(-2.6, 3.1, -D * 0.5 + 0.92);
  group.add(boardMesh);

  return group;
}

// ── 5. Tech & Neural AI Glass Pavilion (VAXUR AI) ────────────────────────────

function buildTechAiPavilion() {
  const M = getHqMaterials();
  const group = new THREE.Group();
  group.name = "hq-ai-pavilion";

  const W = 16.8;
  const D = 14.2;
  const H = 5.8;

  // Stepped dark concrete plinth
  addBox(group, W + 1.2, 0.42, D + 1.2, 0, 0.21, 0, M.concreteDark, true, true);
  addBox(group, W, 0.08, D, 0, 0.46, 0, M.obsidian, false, true);

  // Structural corner & central dark-steel columns + back concrete core
  addBox(group, W, H, 0.9, 0, 0.46 + H * 0.5, -D * 0.5 + 0.45, M.concreteDark, true, true);
  addBox(group, 0.8, H, 0.8, -W * 0.5 + 0.4, 0.46 + H * 0.5, D * 0.5 - 0.4, M.steel, true, true);
  addBox(group, 0.8, H, 0.8, W * 0.5 - 0.4, 0.46 + H * 0.5, D * 0.5 - 0.4, M.steel, true, true);

  // Open-frame architectural steel roof ring (clear visibility inside from isometric Pan view)
  const roofY = 0.46 + H;
  addBox(group, W + 0.6, 0.36, 0.9, 0, roofY + 0.18, -D * 0.5 + 0.45, M.steelTrim, true, true);
  addBox(group, W + 0.6, 0.36, 0.9, 0, roofY + 0.18, D * 0.5 - 0.45, M.steelTrim, true, true);
  addBox(group, 0.9, 0.36, D, -W * 0.5 + 0.45, roofY + 0.18, 0, M.steelTrim, true, true);
  addBox(group, 0.9, 0.36, D, W * 0.5 - 0.45, roofY + 0.18, 0, M.steelTrim, true, true);
  addBox(group, 0.28, 0.28, D - 1.2, 0, roofY + 0.14, 0, M.steel, true, false);

  // Tempered glass curtain facades
  addGlassWall(group, D - 0.8, H, -W * 0.5 + 0.16, 0.46 + H * 0.5, 0, Math.PI * 0.5, 3);
  addGlassWall(group, D - 0.8, H, W * 0.5 - 0.16, 0.46 + H * 0.5, 0, Math.PI * 0.5, 3);
  addGlassWall(group, 5.4, H, -W * 0.5 + 3.1, 0.46 + H * 0.5, D * 0.5 - 0.16, 0, 2);
  addGlassWall(group, 5.4, H, W * 0.5 - 3.1, 0.46 + H * 0.5, D * 0.5 - 0.16, 0, 2);

  // Glowing emerald entrance threshold
  addBox(group, 4.6, 0.05, 0.22, 0, 0.52, D * 0.5 - 0.14, M.emeraldGlow, false, false);

  // Interior AI compute workstations
  addTechnicalDesk(group, -4.4, 0.46, -1.8, 0, 3.6);
  addTechnicalDesk(group, 4.4, 0.46, -1.8, 0, 3.6);
  addTechnicalDesk(group, -4.4, 0.46, 2.5, Math.PI, 3.2);
  addTechnicalDesk(group, 4.4, 0.46, 2.5, Math.PI, 3.2);

  // Prominent floating translucent Emerald Neural Hologram projection (visible on exterior approach like image.png!)
  const holoTex = makeHologramScreenTexture("ai");
  const holoMat = new THREE.MeshBasicMaterial({
    map: holoTex || null,
    transparent: true,
    opacity: 0.86,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const extHolo = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 3.2), holoMat);
  extHolo.position.set(0, 3.2, D * 0.5 + 1.35);
  group.add(extHolo);

  // Sleek floor projector bar under the floating exterior hologram
  addBox(group, 4.2, 0.14, 0.42, 0, 0.07, D * 0.5 + 1.35, M.obsidian, true, true);
  addBox(group, 3.8, 0.05, 0.12, 0, 0.16, D * 0.5 + 1.35, M.emeraldCore, false, false);

  // Back interior neural display wall
  const backHolo = new THREE.Mesh(new THREE.PlaneGeometry(8.2, 3.6), holoMat);
  backHolo.position.set(0, 3.4, -D * 0.5 + 1.02);
  group.add(backHolo);

  group.userData.hqAnimStep = (t) => {
    extHolo.position.y = 3.2 + Math.sin(t * 1.9) * 0.12;
  };

  return group;
}

// ── 6. Open Collaborative Tech Design Studio (VAXUR Innova) ──────────────────

function buildCollaborativeStudioPavilion() {
  const M = getHqMaterials();
  const group = new THREE.Group();
  group.name = "hq-innova-studio";

  const W = 16.6;
  const D = 13.4;
  const H = 4.6;

  // Raised architectural matte-graphite stage deck (matches lower-left open studio in image.png!)
  addBox(group, W + 1.4, 0.54, D + 1.4, 0, 0.27, 0, M.concreteDark, true, true);
  addBox(group, W, 0.08, D, 0, 0.58, 0, M.obsidian, false, true);

  // Open-top minimalist dark-steel & tempered-glass partition walls (no roof blocking isometric view!)
  addGlassWall(group, W, H, 0, 0.58 + H * 0.5, -D * 0.5 + 0.14, 0, 4);
  addGlassWall(group, D - 0.4, H, -W * 0.5 + 0.14, 0.58 + H * 0.5, 0, Math.PI * 0.5, 3);
  addGlassWall(group, D * 0.56, H, W * 0.5 - 0.14, 0.58 + H * 0.5, -D * 0.22, Math.PI * 0.5, 2);
  addGlassWall(group, W * 0.46, H, W * 0.27, 0.58 + H * 0.5, D * 0.5 - 0.14, 0, 2);

  // Architectural concrete accent pillar & emerald threshold strip
  addBox(group, 0.72, H + 0.3, 0.72, -W * 0.5 + 0.36, 0.58 + H * 0.5, -D * 0.5 + 0.36, M.concrete, true, true);
  addBox(group, 4.4, 0.05, 0.22, -3.2, 0.64, D * 0.5 - 0.14, M.emeraldGlow, false, false);

  // Precision technical drafting & design workstations (exact open studio work tables from image.png!)
  addTechnicalDesk(group, -4.2, 0.58, -2.0, 0, 4.0);
  addTechnicalDesk(group, -4.2, 0.58, 2.6, 0, 4.0);
  addTechnicalDesk(group, 3.6, 0.58, 2.2, -Math.PI * 0.5, 3.6);

  // Large translucent glass holographic CAD wireframe display mounted along back glass wall
  const cadScreenTex = makeHologramScreenTexture("innova");
  const cadScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(7.8, 3.4),
    new THREE.MeshBasicMaterial({
      map: cadScreenTex || null,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  cadScreen.position.set(1.8, 2.85, -D * 0.5 + 0.34);
  group.add(cadScreen);

  return group;
}

// ── 7. Individual Acoustic Tempered-Glass Focus Cabin (Project Pods 01..08) ──

function buildGlassFocusCabin(index = 0) {
  const M = getHqMaterials();
  const group = new THREE.Group();
  group.name = `hq-glass-cabin-${index}`;

  const W = 4.6;
  const D = 4.6;
  const H = 3.5;

  // Crisp matte black base pad
  addBox(group, W + 0.5, 0.24, D + 0.5, 0, 0.12, 0, M.concreteDark, true, true);
  addBox(group, W, 0.06, D, 0, 0.27, 0, M.obsidian, false, true);

  // Matte-black steel cube frame + translucent tempered glass walls (3 sides + half front)
  addGlassWall(group, W, H, 0, 0.27 + H * 0.5, -D * 0.5 + 0.1, 0, 2);
  addGlassWall(group, D, H, -W * 0.5 + 0.1, 0.27 + H * 0.5, 0, Math.PI * 0.5, 2);
  addGlassWall(group, D, H, W * 0.5 - 0.1, 0.27 + H * 0.5, 0, Math.PI * 0.5, 2);
  addGlassWall(group, 1.5, H, -W * 0.5 + 0.85, 0.27 + H * 0.5, D * 0.5 - 0.1, 0, 1);
  addGlassWall(group, 1.5, H, W * 0.5 - 0.85, 0.27 + H * 0.5, D * 0.5 - 0.1, 0, 1);

  // Slim dark steel top frame (open glass skylight)
  const topY = 0.27 + H;
  addBox(group, W + 0.16, 0.16, 0.16, 0, topY, -D * 0.5 + 0.1, M.steel, true, false);
  addBox(group, W + 0.16, 0.16, 0.16, 0, topY, D * 0.5 - 0.1, M.steel, true, false);
  addBox(group, 0.16, 0.16, D, -W * 0.5 + 0.1, topY, 0, M.steel, true, false);
  addBox(group, 0.16, 0.16, D, W * 0.5 - 0.1, topY, 0, M.steel, true, false);

  // Subtle emerald floor accent line at doorway
  addBox(group, 1.5, 0.04, 0.14, 0, 0.31, D * 0.5 - 0.1, M.emeraldGlow, false, false);

  // Minimalist single focus workstation inside the glass pod
  addTechnicalDesk(group, 0, 0.27, -0.75, 0, 2.2);

  return group;
}

// ── Public Builder Dispatch ──────────────────────────────────────────────────

export function buildVaxurHqCreationGroup(creation) {
  const id = String(creation?.id || "");
  if (id === "c-vaxur-central-fountain") return buildCentralMonolith();
  if (id === "c-vaxur-numbers") return buildAmphitheaterPavilion();
  if (id === "c-vaxur-studio") return buildGlassMeetingPavilion();
  if (id === "c-vaxur-ai") return buildTechAiPavilion();
  if (id === "c-vaxur-innova") return buildCollaborativeStudioPavilion();
  if (isHqProjectPodId(id)) {
    const num = Number(id.slice(-2)) || 1;
    return buildGlassFocusCabin(num);
  }
  return null;
}
