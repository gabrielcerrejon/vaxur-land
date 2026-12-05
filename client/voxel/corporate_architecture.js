// VAXUR HQ — Sunlit Smooth Modern Corporate Architectural Builders (Non-Blocky 3D)
// Replaces blocky voxel-cube buildings and foliage across the open sunlit island
// with sleek architectural concrete, curtain-wall glass, brushed titanium, and emerald accents.

import * as THREE from "three";

let sharedMats = null;

function makeSubtleConcreteTexture(baseHex = "#eef2f4", gridAlpha = 0.06) {
  if (typeof document === "undefined") return null;
  const size = 256;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d");
  if (!ctx) return null;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  let s = 4219;
  const rnd = () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
  for (let i = 0; i < 650; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    ctx.fillStyle = rnd() > 0.5 ? "rgba(255,255,255,0.06)" : "rgba(15,23,42,0.035)";
    ctx.fillRect(x, y, 2, 2);
  }

  ctx.strokeStyle = `rgba(15, 23, 42, ${gridAlpha})`;
  ctx.lineWidth = 1;
  const step = size / 4;
  for (let i = 1; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(i * step, 0);
    ctx.lineTo(i * step, size);
    ctx.moveTo(0, i * step);
    ctx.lineTo(size, i * step);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

function makeCorporateSignTexture(title, subtitle = "", accent = "#10b981", darkBg = true) {
  if (typeof document === "undefined") return null;
  const w = 1024;
  const h = 224;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) return null;

  if (darkBg) {
    ctx.fillStyle = "#11161b";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "rgba(255,255,255,0.14)";
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, w - 8, h - 8);
    ctx.fillStyle = accent;
    ctx.fillRect(4, h - 12, w - 8, 8);
  } else {
    ctx.clearRect(0, 0, w, h);
  }

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "800 84px 'Inter', -apple-system, BlinkMacSystemFont, 'SF Pro Display', sans-serif";
  ctx.fillStyle = darkBg ? "#f4f7f8" : "#11161b";
  ctx.fillText(title, w * 0.5, subtitle ? h * 0.42 : h * 0.5);

  if (subtitle) {
    ctx.font = "600 32px 'JetBrains Mono', ui-monospace, monospace";
    ctx.fillStyle = accent;
    ctx.fillText(subtitle, w * 0.5, h * 0.76);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeDataWallTexture(title = "VAXUR // ANALYTICS") {
  if (typeof document === "undefined") return null;
  const w = 512;
  const h = 256;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) return null;

  ctx.fillStyle = "rgba(12, 24, 24, 0.88)";
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = "rgba(52, 211, 153, 0.45)";
  ctx.lineWidth = 3;
  ctx.strokeRect(6, 6, w - 12, h - 12);

  ctx.font = "700 18px 'JetBrains Mono', monospace";
  ctx.fillStyle = "#d1fae5";
  ctx.fillText(title, 22, 34);

  // Smooth data line chart
  ctx.strokeStyle = "#34d399";
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let x = 24; x < w - 24; x += 8) {
    const t = (x - 24) / (w - 48);
    const y = 175 - Math.sin(t * Math.PI * 3.5) * 44 - t * 48;
    if (x === 24) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  // Subtle bar metrics
  for (let i = 0; i < 12; i++) {
    const bh = 22 + ((i * 23) % 58);
    ctx.fillStyle = i % 3 === 0 ? "rgba(52, 211, 153, 0.65)" : "rgba(226, 232, 240, 0.22)";
    ctx.fillRect(28 + i * 38, 228 - bh, 22, bh);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function getCorporateMaterials() {
  if (sharedMats) return sharedMats;
  const whiteConcreteTex = makeSubtleConcreteTexture("#eef2f5", 0.055);
  const warmStoneTex = makeSubtleConcreteTexture("#e4e6e4", 0.05);
  const darkConcreteTex = makeSubtleConcreteTexture("#2b333a", 0.1);

  sharedMats = {
    whiteConcrete: new THREE.MeshStandardMaterial({
      color: 0xf4f7f9,
      map: whiteConcreteTex || null,
      roughness: 0.72,
      metalness: 0.05,
    }),
    travertine: new THREE.MeshStandardMaterial({
      color: 0xe6e8e6,
      map: warmStoneTex || null,
      roughness: 0.78,
      metalness: 0.04,
    }),
    slatePlinth: new THREE.MeshStandardMaterial({
      color: 0x353e46,
      map: darkConcreteTex || null,
      roughness: 0.78,
      metalness: 0.14,
    }),
    darkSteel: new THREE.MeshStandardMaterial({
      color: 0x1a2127,
      roughness: 0.34,
      metalness: 0.76,
    }),
    titanium: new THREE.MeshStandardMaterial({
      color: 0x9aa6b2,
      roughness: 0.3,
      metalness: 0.68,
    }),
    copper: new THREE.MeshStandardMaterial({
      color: 0xb87344,
      roughness: 0.34,
      metalness: 0.72,
    }),
    glass: new THREE.MeshPhysicalMaterial({
      color: 0x8bc0d4,
      roughness: 0.09,
      metalness: 0.16,
      transparent: true,
      opacity: 0.68,
      reflectivity: 0.92,
      side: THREE.DoubleSide,
    }),
    glassClear: new THREE.MeshPhysicalMaterial({
      color: 0xbfe7ea,
      roughness: 0.08,
      metalness: 0.1,
      transparent: true,
      opacity: 0.36,
      reflectivity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
    warmInterior: new THREE.MeshStandardMaterial({
      color: 0xf4efe4,
      emissive: 0xffe8c2,
      emissiveIntensity: 0.28,
      roughness: 0.6,
      metalness: 0.05,
    }),
    emerald: new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x059669,
      emissiveIntensity: 0.85,
      roughness: 0.24,
      metalness: 0.18,
    }),
    emeraldBright: new THREE.MeshStandardMaterial({
      color: 0x6ee7b7,
      emissive: 0x10b981,
      emissiveIntensity: 1.45,
      roughness: 0.18,
      metalness: 0.1,
    }),
    water: new THREE.MeshPhysicalMaterial({
      color: 0x2ec4a6,
      emissive: 0x0a4d3f,
      emissiveIntensity: 0.25,
      roughness: 0.08,
      metalness: 0.08,
      transparent: true,
      opacity: 0.82,
    }),
    wood: new THREE.MeshStandardMaterial({
      color: 0x8f6f52,
      emissive: 0x22160c,
      emissiveIntensity: 0.16,
      roughness: 0.78,
      metalness: 0.03,
    }),
    foliageA: new THREE.MeshStandardMaterial({
      color: 0x4fb36e,
      emissive: 0x164225,
      emissiveIntensity: 0.3,
      roughness: 0.68,
      metalness: 0.02,
    }),
    foliageB: new THREE.MeshStandardMaterial({
      color: 0x67cc82,
      emissive: 0x1d4f2d,
      emissiveIntensity: 0.32,
      roughness: 0.64,
      metalness: 0.02,
    }),
    foliageC: new THREE.MeshStandardMaterial({
      color: 0x3b9659,
      emissive: 0x12381f,
      emissiveIntensity: 0.26,
      roughness: 0.72,
      metalness: 0.02,
    }),
    rock: new THREE.MeshStandardMaterial({
      color: 0x879096,
      roughness: 0.84,
      metalness: 0.05,
    }),
  };
  return sharedMats;
}

function addBox(parent, w, h, d, x, y, z, mat, cast = true, receive = true) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = cast;
  m.receiveShadow = receive;
  parent.add(m);
  return m;
}

function addCyl(parent, rt, rb, h, segs, x, y, z, mat, cast = true, receive = true) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, segs), mat);
  m.position.set(x, y, z);
  m.castShadow = cast;
  m.receiveShadow = receive;
  parent.add(m);
  return m;
}

const PIXEL_FONT_5X7 = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
  D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01110", "10001", "10000", "10111", "10001", "10001", "01110"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["11111", "00100", "00100", "00100", "00100", "00100", "11111"],
  J: ["00111", "00010", "00010", "00010", "10010", "10010", "01100"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
  X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  0: ["01110", "10011", "10101", "10101", "11001", "10001", "01110"],
  1: ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  2: ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
  3: ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
  4: ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  5: ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  6: ["01110", "10000", "11110", "10001", "10001", "10001", "01110"],
  7: ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  8: ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  9: ["01110", "10001", "10001", "01111", "00001", "00001", "01110"],
  "/": ["00001", "00010", "00010", "00100", "01000", "01000", "10000"],
  "-": ["00000", "00000", "00000", "11111", "00000", "00000", "00000"],
  ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
  " ": ["000", "000", "000", "000", "000", "000", "000"],
};

function normalizePixelText(raw) {
  return String(raw || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase();
}

/**
 * Builds borderless 3D extruded pixel typography with real physical thickness (depth),
 * dual-layer crisp architectural face + darker solid backing extrusion for legibility
 * from every angle with zero rectangular border or backing frame.
 */
function buildPixelText3D(
  text,
  {
    pixelSize = 0.24,
    depth = 0.44,
    faceColor = 0xf8fafc,
    sideColor = 0x111827,
    accentChar = null,
    accentColor = 0x10b981,
    castShadow = true,
  } = {},
) {
  const clean = normalizePixelText(text);
  const cells = [];
  let cursorX = 0;
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    const glyph = PIXEL_FONT_5X7[ch] || PIXEL_FONT_5X7[" "];
    const w = glyph[0].length;
    const isAccent = accentChar && ch === accentChar;
    for (let row = 0; row < glyph.length; row++) {
      const line = glyph[row];
      for (let col = 0; col < w; col++) {
        if (line[col] === "1") {
          cells.push({
            x: cursorX + col,
            y: glyph.length - 1 - row,
            isAccent,
          });
        }
      }
    }
    cursorX += w + 1;
  }

  const group = new THREE.Group();
  if (cells.length === 0) return group;

  const totalCols = Math.max(1, cursorX - 1);
  const offsetX = (totalCols - 1) * 0.5;
  const offsetY = 3.0;

  // Front crisp face layer + back solid dark thickness extrusion (no border box!)
  const faceDepth = depth * 0.36;
  const bodyDepth = depth * 0.64;

  const faceGeo = new THREE.BoxGeometry(pixelSize * 0.99, pixelSize * 0.99, faceDepth);
  const bodyGeo = new THREE.BoxGeometry(pixelSize * 0.99, pixelSize * 0.99, bodyDepth);

  const faceMat = new THREE.MeshStandardMaterial({
    color: faceColor,
    emissive: new THREE.Color(faceColor),
    emissiveIntensity: 0.22,
    roughness: 0.32,
    metalness: 0.08,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive: new THREE.Color(accentColor),
    emissiveIntensity: 0.55,
    roughness: 0.28,
    metalness: 0.12,
  });
  const bodyMat = new THREE.MeshStandardMaterial({
    color: sideColor,
    roughness: 0.52,
    metalness: 0.32,
  });

  const normalCells = cells.filter((c) => !c.isAccent);
  const accentCells = cells.filter((c) => c.isAccent);
  const dummy = new THREE.Object3D();

  // Solid 3D thickness body (all pixels)
  const bodyInst = new THREE.InstancedMesh(bodyGeo, bodyMat, cells.length);
  bodyInst.castShadow = castShadow;
  bodyInst.receiveShadow = false;
  cells.forEach((c, idx) => {
    dummy.position.set(
      (c.x - offsetX) * pixelSize,
      (c.y - offsetY) * pixelSize,
      -faceDepth * 0.5,
    );
    dummy.updateMatrix();
    bodyInst.setMatrixAt(idx, dummy.matrix);
  });
  bodyInst.instanceMatrix.needsUpdate = true;
  group.add(bodyInst);

  // Crisp front & rear faces (visible cleanly from both front and back when orbiting!)
  if (normalCells.length > 0) {
    const faceInst = new THREE.InstancedMesh(faceGeo, faceMat, normalCells.length * 2);
    faceInst.castShadow = false;
    faceInst.receiveShadow = false;
    let k = 0;
    for (const c of normalCells) {
      const px = (c.x - offsetX) * pixelSize;
      const py = (c.y - offsetY) * pixelSize;
      dummy.position.set(px, py, bodyDepth * 0.5);
      dummy.updateMatrix();
      faceInst.setMatrixAt(k++, dummy.matrix);
      dummy.position.set(px, py, -(bodyDepth * 0.5 + faceDepth));
      dummy.updateMatrix();
      faceInst.setMatrixAt(k++, dummy.matrix);
    }
    faceInst.instanceMatrix.needsUpdate = true;
    group.add(faceInst);
  }

  if (accentCells.length > 0) {
    const accInst = new THREE.InstancedMesh(faceGeo, accentMat, accentCells.length * 2);
    accInst.castShadow = false;
    accInst.receiveShadow = false;
    let k = 0;
    for (const c of accentCells) {
      const px = (c.x - offsetX) * pixelSize;
      const py = (c.y - offsetY) * pixelSize;
      dummy.position.set(px, py, bodyDepth * 0.5);
      dummy.updateMatrix();
      accInst.setMatrixAt(k++, dummy.matrix);
      dummy.position.set(px, py, -(bodyDepth * 0.5 + faceDepth));
      dummy.updateMatrix();
      accInst.setMatrixAt(k++, dummy.matrix);
    }
    accInst.instanceMatrix.needsUpdate = true;
    group.add(accInst);
  }

  group.traverse((o) => {
    o.raycast = () => {};
  });
  return group;
}

function addSignPlaque(parent, title, _subtitle, _w, _h, x, y, z, rotY = 0) {
  // Borderless 3D pixel lettering mounted directly on the architectural rim with real depth
  const signGroup = buildPixelText3D(title, {
    pixelSize: 0.088,
    depth: 0.16,
    faceColor: 0xf8fafc,
    sideColor: 0x0f172a,
    accentChar: "X",
    accentColor: 0x10b981,
    castShadow: false,
  });
  signGroup.position.set(x, y, z);
  signGroup.rotation.y = rotY;
  parent.add(signGroup);
  return signGroup;
}

function addElevatedBuildingBanner(
  parent,
  title,
  _subtitle,
  { y = 15.2, scaleW = 14.5, accent = "#10b981" } = {},
) {
  const cleanTitle = normalizePixelText(title);
  const charCount = Math.max(4, cleanTitle.length);
  // Fit cleanly to desired span while keeping chunky legible pixel size & real 3D thickness
  const pixelSize = Math.max(0.11, Math.min(0.28, scaleW / (charCount * 6.1)));
  const depth = Math.max(0.26, pixelSize * 2.15);
  const accentHex = new THREE.Color(accent || "#10b981").getHex();

  const textGroup = buildPixelText3D(cleanTitle, {
    pixelSize,
    depth,
    faceColor: 0xffffff,
    sideColor: 0x111827,
    accentChar: "X",
    accentColor: accentHex,
    castShadow: true,
  });
  textGroup.position.set(0, y, 0);
  parent.add(textGroup);
  return textGroup;
}

// ── 1. Central Sunlit 3-Tier Architectural Water Fountain ("VAXUR // HQ") ────

function createFlowingLiquidTexture() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d");

  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, "rgba(186, 255, 240, 0.92)");
  grad.addColorStop(0.35, "rgba(52, 224, 194, 0.82)");
  grad.addColorStop(0.7, "rgba(16, 185, 165, 0.88)");
  grad.addColorStop(1, "rgba(186, 255, 240, 0.92)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Flowing vertical liquid streaks & aerated foam trails (seamless vertically)
  for (let i = 0; i < 42; i++) {
    const x = ((i * 37) % 256);
    const y = ((i * 73) % 256);
    const h = 38 + (i % 5) * 18;
    const w = 2.5 + (i % 3) * 1.8;
    ctx.fillStyle = i % 3 === 0 ? "rgba(255,255,255,0.68)" : "rgba(167,243,208,0.48)";
    ctx.fillRect(x, y, w, h);
    if (y + h > 256) {
      ctx.fillRect(x, y - 256, w, h);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 1.4);
  return tex;
}

function createPoolSurfaceTexture() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d");

  const rg = ctx.createRadialGradient(128, 128, 12, 128, 128, 126);
  rg.addColorStop(0, "#7bf5dc");
  rg.addColorStop(0.45, "#1ad1ae");
  rg.addColorStop(0.82, "#0d9488");
  rg.addColorStop(1, "#0f766e");
  ctx.fillStyle = rg;
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = "rgba(230, 255, 250, 0.34)";
  ctx.lineWidth = 2.5;
  for (let r = 24; r <= 114; r += 22) {
    ctx.beginPath();
    ctx.arc(128, 128, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildCorporateCentralFountain() {
  const M = getCorporateMaterials();
  const group = new THREE.Group();
  group.name = "corp-vaxur-fountain";

  const flowTexLow = createFlowingLiquidTexture();
  flowTexLow.repeat.set(7, 1.8);

  const flowTexMid = flowTexLow.clone();
  flowTexMid.needsUpdate = true;
  flowTexMid.repeat.set(5, 1.5);

  const flowTexTop = flowTexLow.clone();
  flowTexTop.needsUpdate = true;
  flowTexTop.repeat.set(3.5, 1.3);

  const flowTexPlume = flowTexLow.clone();
  flowTexPlume.needsUpdate = true;
  flowTexPlume.repeat.set(2, 2.2);

  const poolTex = createPoolSurfaceTexture();

  // Opaque glossy teal-emerald pools eliminate transparent draw-order flickering completely
  const waterPoolMat = new THREE.MeshStandardMaterial({
    color: 0x38e2c4,
    map: poolTex,
    emissive: 0x0a6e5a,
    emissiveIntensity: 0.36,
    roughness: 0.14,
    metalness: 0.14,
  });

  // Single-sided FrontSide flowing waterfall sheets with clean depthWrite: false & fixed renderOrder
  const cascadeLowMat = new THREE.MeshStandardMaterial({
    color: 0xa2fcef,
    map: flowTexLow,
    emissive: 0x10b981,
    emissiveIntensity: 0.42,
    roughness: 0.14,
    metalness: 0.06,
    transparent: true,
    opacity: 0.72,
    side: THREE.FrontSide,
    depthWrite: false,
  });

  const cascadeMidMat = new THREE.MeshStandardMaterial({
    color: 0xbafff3,
    map: flowTexMid,
    emissive: 0x14b8a6,
    emissiveIntensity: 0.46,
    roughness: 0.12,
    metalness: 0.06,
    transparent: true,
    opacity: 0.76,
    side: THREE.FrontSide,
    depthWrite: false,
  });

  const cascadeTopMat = new THREE.MeshStandardMaterial({
    color: 0xd2fff7,
    map: flowTexTop,
    emissive: 0x2dd4bf,
    emissiveIntensity: 0.5,
    roughness: 0.1,
    metalness: 0.06,
    transparent: true,
    opacity: 0.78,
    side: THREE.FrontSide,
    depthWrite: false,
  });

  const plumeMat = new THREE.MeshStandardMaterial({
    color: 0xe2fff9,
    map: flowTexPlume,
    emissive: 0x34d399,
    emissiveIntensity: 0.62,
    roughness: 0.1,
    metalness: 0.05,
    transparent: true,
    opacity: 0.84,
    side: THREE.FrontSide,
    depthWrite: false,
  });

  // Opaque luminous liquid arcs & droplets — zero depth-sorting flicker!
  const jetStreamMat = new THREE.MeshStandardMaterial({
    color: 0x8efae4,
    map: flowTexPlume,
    emissive: 0x10b981,
    emissiveIntensity: 0.48,
    roughness: 0.12,
    metalness: 0.08,
  });

  const dropletMat = new THREE.MeshStandardMaterial({
    color: 0xeafffa,
    emissive: 0x5eead4,
    emissiveIntensity: 0.75,
    roughness: 0.08,
    metalness: 0.06,
  });

  const foamMat = new THREE.MeshStandardMaterial({
    color: 0xe6fffa,
    emissive: 0x5eead4,
    emissiveIntensity: 0.42,
    roughness: 0.25,
    metalness: 0.02,
  });

  // ── Main Stepped Circular Basin (y = 0 .. 1.15) ──────────────────────────
  addCyl(group, 8.3, 8.75, 0.26, 48, 0, 0.13, 0, M.travertine, false, true);
  addCyl(group, 6.8, 7.12, 0.76, 48, 0, 0.64, 0, M.slatePlinth, true, true);
  const outerRim = new THREE.Mesh(new THREE.TorusGeometry(6.55, 0.34, 16, 56), M.whiteConcrete);
  outerRim.rotation.x = Math.PI * 0.5;
  outerRim.position.y = 1.04;
  outerRim.castShadow = true;
  outerRim.receiveShadow = true;
  group.add(outerRim);

  // Subtle emerald architectural light band on outer plinth
  const accentRing = new THREE.Mesh(new THREE.TorusGeometry(6.98, 0.06, 10, 56), M.emerald);
  accentRing.rotation.x = Math.PI * 0.5;
  accentRing.position.y = 0.62;
  group.add(accentRing);

  // Main opaque luminous water pool cleanly separated below rim top (y = 0.92)
  const waterDisc = addCyl(group, 6.24, 6.24, 0.18, 48, 0, 0.85, 0, waterPoolMat, false, true);

  // ── Tier 1 Sculpted Column & Wide Bowl (y = 3.85) ────────────────────────
  addCyl(group, 1.55, 2.25, 2.65, 36, 0, 2.22, 0, M.slatePlinth, true, true);
  addCyl(group, 1.72, 1.72, 0.1, 36, 0, 1.85, 0, M.emerald, false, false);
  addCyl(group, 4.15, 2.35, 0.68, 44, 0, 3.68, 0, M.whiteConcrete, true, true);
  const tier1Rim = new THREE.Mesh(new THREE.TorusGeometry(4.12, 0.2, 14, 48), M.whiteConcrete);
  tier1Rim.rotation.x = Math.PI * 0.5;
  tier1Rim.position.y = 4.02;
  group.add(tier1Rim);
  const tier1Water = addCyl(group, 3.92, 3.92, 0.12, 44, 0, 3.98, 0, waterPoolMat, false, true);

  // Waterfall curtain Tier 1 -> Main Pool (strictly clear of stone rims)
  const cascadeLow = new THREE.Mesh(
    new THREE.CylinderGeometry(4.24, 4.56, 3.04, 44, 1, true),
    cascadeLowMat,
  );
  cascadeLow.position.y = 2.48;
  cascadeLow.renderOrder = 2;
  group.add(cascadeLow);

  const foamLow = new THREE.Mesh(new THREE.TorusGeometry(4.56, 0.13, 10, 48), foamMat);
  foamLow.rotation.x = Math.PI * 0.5;
  foamLow.position.y = 0.98;
  group.add(foamLow);

  // ── Tier 2 Sculpted Column & Mid Bowl (y = 6.7) ──────────────────────────
  addCyl(group, 1.08, 1.48, 2.35, 32, 0, 5.18, 0, M.slatePlinth, true, true);
  addCyl(group, 1.24, 1.24, 0.08, 32, 0, 4.95, 0, M.emerald, false, false);
  addCyl(group, 2.85, 1.52, 0.56, 40, 0, 6.46, 0, M.whiteConcrete, true, true);
  const tier2Rim = new THREE.Mesh(new THREE.TorusGeometry(2.82, 0.16, 14, 44), M.whiteConcrete);
  tier2Rim.rotation.x = Math.PI * 0.5;
  tier2Rim.position.y = 6.74;
  group.add(tier2Rim);
  const tier2Water = addCyl(group, 2.66, 2.66, 0.1, 40, 0, 6.72, 0, waterPoolMat, false, true);

  // Waterfall curtain Tier 2 -> Tier 1 Bowl
  const cascadeMid = new THREE.Mesh(
    new THREE.CylinderGeometry(2.92, 3.16, 2.68, 40, 1, true),
    cascadeMidMat,
  );
  cascadeMid.position.y = 5.38;
  cascadeMid.renderOrder = 3;
  group.add(cascadeMid);

  const foamMid = new THREE.Mesh(new THREE.TorusGeometry(3.16, 0.1, 10, 40), foamMat);
  foamMid.rotation.x = Math.PI * 0.5;
  foamMid.position.y = 4.07;
  group.add(foamMid);

  // ── Tier 3 Sculpted Column & Upper Crown Bowl (y = 9.05) ─────────────────
  addCyl(group, 0.68, 0.96, 1.95, 28, 0, 7.72, 0, M.slatePlinth, true, true);
  addCyl(group, 1.68, 0.92, 0.44, 34, 0, 8.82, 0, M.whiteConcrete, true, true);
  const tier3Rim = new THREE.Mesh(new THREE.TorusGeometry(1.66, 0.12, 12, 36), M.whiteConcrete);
  tier3Rim.rotation.x = Math.PI * 0.5;
  tier3Rim.position.y = 9.04;
  group.add(tier3Rim);
  const tier3Water = addCyl(group, 1.54, 1.54, 0.08, 34, 0, 9.02, 0, waterPoolMat, false, true);

  // Waterfall curtain Tier 3 -> Tier 2 Bowl
  const cascadeTop = new THREE.Mesh(
    new THREE.CylinderGeometry(1.74, 1.94, 2.24, 34, 1, true),
    cascadeTopMat,
  );
  cascadeTop.position.y = 7.9;
  cascadeTop.renderOrder = 4;
  group.add(cascadeTop);

  const foamTop = new THREE.Mesh(new THREE.TorusGeometry(1.94, 0.08, 10, 34), foamMat);
  foamTop.rotation.x = Math.PI * 0.5;
  foamTop.position.y = 6.8;
  group.add(foamTop);

  // ── Tall Sparkling Central Spire Nozzle & Vertical Liquid Plume (y -> 12.6m) ──
  addCyl(group, 0.28, 0.5, 0.95, 24, 0, 9.52, 0, M.titanium, true, true);
  const centralPlume = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.15, 2.75, 24, 1, true),
    plumeMat,
  );
  centralPlume.position.y = 11.25;
  centralPlume.renderOrder = 5;
  group.add(centralPlume);

  const plumeCrown = new THREE.Mesh(new THREE.SphereGeometry(0.68, 20, 16), foamMat);
  plumeCrown.scale.set(1.22, 0.56, 1.22);
  plumeCrown.position.y = 12.62;
  group.add(plumeCrown);

  // ── 12 Tall Graceful Arched Outer Liquid Jets + Flowing Droplets ─────────
  const dropletGeo = new THREE.SphereGeometry(0.115, 10, 8);
  const arcDroplets = [];
  for (let i = 0; i < 12; i++) {
    const ang = (i / 12) * Math.PI * 2;
    const jx = Math.cos(ang) * 5.65;
    const jz = Math.sin(ang) * 5.65;
    addCyl(group, 0.13, 0.18, 0.28, 12, jx, 1.0, jz, M.darkSteel, false, false);

    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(jx, 1.12, jz),
      new THREE.Vector3(Math.cos(ang) * 4.55, 4.45, Math.sin(ang) * 4.55),
      new THREE.Vector3(Math.cos(ang) * 3.15, 3.96, Math.sin(ang) * 3.15),
    );
    const arcGeo = new THREE.TubeGeometry(curve, 20, 0.072, 8, false);
    const arcMesh = new THREE.Mesh(arcGeo, jetStreamMat);
    group.add(arcMesh);

    for (let d = 0; d < 2; d++) {
      const drop = new THREE.Mesh(dropletGeo, dropletMat);
      group.add(drop);
      arcDroplets.push({ mesh: drop, curve, offset: (i * 0.13 + d * 0.5) % 1 });
    }
  }

  // Sparkling crown droplets arcing from top plume (y = 12.5 -> y = 9.05)
  const crownDrops = [];
  for (let i = 0; i < 10; i++) {
    const ang = (i / 10) * Math.PI * 2;
    const drop = new THREE.Mesh(dropletGeo, dropletMat);
    group.add(drop);
    crownDrops.push({ mesh: drop, ang, phase: i * 0.1 });
  }

  const tmpPt = new THREE.Vector3();
  group.userData.animate = (t) => {
    const time = Number(t) || 0;
    // Continuous flowing liquid UV scroll (downward waterfalls, upward central plume)
    flowTexLow.offset.y = (time * 1.15) % 1;
    flowTexMid.offset.y = (time * 1.28) % 1;
    flowTexTop.offset.y = (time * 1.42) % 1;
    flowTexPlume.offset.y = -(time * 1.95) % 1;

    // Gentle pool rotation (no vertical jitter -> zero z-fighting!)
    waterDisc.rotation.y = time * 0.14;
    tier1Water.rotation.y = -time * 0.2;
    tier2Water.rotation.y = time * 0.26;
    tier3Water.rotation.y = -time * 0.34;

    // Plume & foam pulse
    const plumePulse = 1 + Math.sin(time * 5.2) * 0.06;
    centralPlume.scale.set(1, plumePulse, 1);
    plumeCrown.position.y = 12.6 + Math.sin(time * 5.2) * 0.14;
    plumeCrown.scale.set(
      1.22 + Math.sin(time * 4.1) * 0.08,
      0.56 + Math.cos(time * 4.5) * 0.04,
      1.22 + Math.cos(time * 4.1) * 0.08,
    );
    foamLow.scale.setScalar(1 + Math.sin(time * 4.6) * 0.015);
    foamMid.scale.setScalar(1 + Math.cos(time * 5.1) * 0.018);
    foamTop.scale.setScalar(1 + Math.sin(time * 5.6) * 0.02);

    // Animated droplets flying along all 12 arched liquid streams
    for (let i = 0; i < arcDroplets.length; i++) {
      const ad = arcDroplets[i];
      const u = (time * 0.78 + ad.offset) % 1;
      ad.curve.getPoint(u, tmpPt);
      ad.mesh.position.copy(tmpPt);
      ad.mesh.scale.setScalar(0.75 + Math.sin(u * Math.PI) * 0.5);
    }

    // Sparkling droplets arching from top plume down into the crown bowl
    for (let i = 0; i < crownDrops.length; i++) {
      const cd = crownDrops[i];
      const u = (time * 0.92 + cd.phase) % 1;
      const r = 0.22 + u * 1.18;
      const y = 12.55 + Math.sin(u * Math.PI) * 0.95 - u * u * 3.45;
      cd.mesh.position.set(
        Math.cos(cd.ang + time * 0.3) * r,
        Math.max(9.08, y),
        Math.sin(cd.ang + time * 0.3) * r,
      );
      cd.mesh.scale.setScalar(0.65 + Math.sin(u * Math.PI) * 0.5);
    }
  };

  return group;
}

// ── 2. Flagship Sunlit Corporate Headquarters: VAXUR Studio ──────────────────

function buildCorporateStudioHQ() {
  const M = getCorporateMaterials();
  const group = new THREE.Group();
  group.name = "corp-vaxur-studio";

  // Stepped architectural travertine plaza podium
  addBox(group, 19.2, 0.36, 16.4, 0, 0.18, 0, M.travertine, false, true);
  addBox(group, 17.6, 0.3, 14.8, 0, 0.5, 0, M.slatePlinth, true, true);

  // Warm illuminated interior core + 3 crisp cantilevered white-concrete floor plates
  addBox(group, 13.8, 9.6, 10.6, 0, 5.4, -0.4, M.warmInterior, false, true);
  addBox(group, 15.2, 9.8, 11.8, 0, 5.5, -0.4, M.glass, true, false);

  const floorHeights = [0.7, 3.9, 7.1, 10.45];
  floorHeights.forEach((fy, idx) => {
    const overhang = idx === 3 ? 1.4 : 0.6;
    addBox(group, 16.4 + overhang, 0.42, 12.8 + overhang, 0, fy, -0.2, M.whiteConcrete, true, true);
    addBox(group, 16.48 + overhang, 0.08, 12.88 + overhang, 0, fy + 0.22, -0.2, M.darkSteel, false, false);
  });

  // Vertical dark-steel curtain wall mullions & architectural brise-soleil fins
  for (let mx = -7.2; mx <= 7.2; mx += 2.4) {
    addBox(group, 0.16, 9.6, 0.24, mx, 5.5, 5.52, M.darkSteel, true, false);
    addBox(group, 0.16, 9.6, 0.24, mx, 5.5, -6.32, M.darkSteel, true, false);
  }
  for (let mz = -5.6; mz <= 4.8; mz += 2.6) {
    addBox(group, 0.24, 9.6, 0.16, -7.62, 5.5, mz, M.darkSteel, true, false);
    addBox(group, 0.24, 9.6, 0.16, 7.62, 5.5, mz, M.darkSteel, true, false);
  }

  // Sculptural concrete side shear wall + vertical glowing emerald brand blade
  addBox(group, 1.35, 10.6, 9.4, -8.35, 5.8, -0.5, M.whiteConcrete, true, true);
  addBox(group, 0.22, 10.2, 0.72, -8.95, 5.7, 3.8, M.emerald, false, false);

  // Double-height glass entrance canopy & illuminated corporate lobby portal facing +Z
  addBox(group, 6.2, 0.28, 3.2, 0, 3.9, 6.9, M.darkSteel, true, true);
  addBox(group, 0.22, 3.4, 0.22, -2.7, 2.2, 8.2, M.titanium, true, false);
  addBox(group, 0.22, 3.4, 0.22, 2.7, 2.2, 8.2, M.titanium, true, false);
  addBox(group, 4.4, 3.2, 0.16, 0, 2.2, 5.65, M.darkSteel, false, false);
  addBox(group, 3.8, 2.9, 0.18, 0, 2.1, 5.7, M.glassClear, false, false);
  addBox(group, 4.2, 0.08, 0.28, 0, 0.7, 6.2, M.emeraldBright, false, false);

  // Rooftop architectural glass skylight atrium
  addBox(group, 9.2, 1.4, 6.2, 0, 11.35, -0.3, M.glass, true, false);
  addBox(group, 9.6, 0.24, 6.6, 0, 12.15, -0.3, M.darkSteel, true, true);

  // Large high-visibility elevated building title
  addElevatedBuildingBanner(group, "VAXUR STUDIO", "DISEÑO · PRODUCTO · ARQUITECTURA", {
    y: 15.6,
    scaleW: 15.2,
    scaleH: 3.4,
    accent: "#10b981",
  });

  return group;
}

// ── 3. Cylindrical Glass AI Innovation Hub: VAXUR AI ─────────────────────────

function buildCorporateAiHub() {
  const M = getCorporateMaterials();
  const group = new THREE.Group();
  group.name = "corp-vaxur-ai";

  // Circular travertine & slate campus plaza
  addCyl(group, 9.8, 10.2, 0.36, 48, 0, 0.18, 0, M.travertine, false, true);
  addCyl(group, 8.6, 8.9, 0.32, 48, 0, 0.5, 0, M.slatePlinth, true, true);

  // Smooth circular glass atrium drum + warm recessed core
  addCyl(group, 6.6, 6.6, 9.2, 36, 0, 5.2, 0, M.warmInterior, false, true);
  addCyl(group, 7.9, 7.9, 9.4, 48, 0, 5.3, 0, M.glass, true, false);

  // Sweeping cantilevered white-concrete architectural ring decks (3 tiers)
  [0.72, 4.0, 7.2, 10.2].forEach((ry, idx) => {
    const r = idx === 3 ? 9.1 : 8.45;
    addCyl(group, r, r, 0.42, 48, 0, ry, 0, M.whiteConcrete, true, true);
    const trimRing = new THREE.Mesh(new THREE.TorusGeometry(r, 0.07, 10, 48), M.darkSteel);
    trimRing.rotation.x = Math.PI * 0.5;
    trimRing.position.y = ry + 0.22;
    group.add(trimRing);
  });

  // Radial dark-steel facade ribs around the glass drum
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const rib = addBox(group, 0.16, 9.5, 0.36, Math.sin(a) * 8.02, 5.35, Math.cos(a) * 8.02, M.darkSteel, true, false);
    rib.rotation.y = a;
  }

  // Rooftop sculptural glass rotunda & animated glowing emerald neural core
  addCyl(group, 4.8, 5.2, 1.9, 36, 0, 11.3, 0, M.glassClear, false, false);
  const neuralCore = new THREE.Mesh(new THREE.IcosahedronGeometry(1.55, 1), M.emeraldBright);
  neuralCore.position.set(0, 11.55, 0);
  group.add(neuralCore);

  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(2.45, 0.08, 10, 40), M.emerald);
  ring1.position.set(0, 11.55, 0);
  ring1.rotation.x = Math.PI * 0.38;
  group.add(ring1);

  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(3.0, 0.06, 10, 40), M.titanium);
  ring2.position.set(0, 11.55, 0);
  ring2.rotation.y = Math.PI * 0.25;
  ring2.rotation.x = Math.PI * 0.58;
  group.add(ring2);

  // Cantilevered glass entry vestibule facing +Z
  addBox(group, 5.2, 3.6, 2.8, 0, 2.5, 8.2, M.glass, true, false);
  addBox(group, 5.8, 0.32, 3.4, 0, 4.4, 8.4, M.whiteConcrete, true, true);
  addBox(group, 4.0, 0.08, 0.28, 0, 0.7, 9.65, M.emeraldBright, false, false);

  // Large high-visibility elevated building title
  addElevatedBuildingBanner(group, "VAXUR AI", "AGENTES · MODELOS · NEURAL LAB", {
    y: 16.4,
    scaleW: 14.8,
    scaleH: 3.4,
    accent: "#00e599",
  });

  group.userData.animate = (t) => {
    const time = Number(t) || 0;
    neuralCore.rotation.y = time * 0.65;
    neuralCore.position.y = 11.55 + Math.sin(time * 2.1) * 0.14;
    ring1.rotation.z = time * 0.5;
    ring2.rotation.z = -time * 0.36;
  };

  return group;
}

// ── 4. Cantilevered Stepped R&D Pavilion: VAXUR Innova ───────────────────────

function buildCorporateInnovaHQ() {
  const M = getCorporateMaterials();
  const group = new THREE.Group();
  group.name = "corp-vaxur-innova";

  // Wide terraced concrete plaza
  addBox(group, 19.0, 0.36, 16.0, 0, 0.18, 0, M.travertine, false, true);
  addBox(group, 17.4, 0.3, 14.4, 0, 0.5, 0, M.slatePlinth, true, true);

  // Lower architectural volume
  addBox(group, 15.0, 4.4, 11.6, -0.6, 2.85, -0.2, M.warmInterior, false, true);
  addBox(group, 15.8, 4.5, 12.2, -0.6, 2.9, -0.2, M.glass, true, false);
  addBox(group, 16.8, 0.44, 13.2, -0.4, 5.25, -0.2, M.whiteConcrete, true, true);

  // Dramatic offset cantilevered upper R&D glass-and-concrete wing
  addBox(group, 15.6, 4.6, 10.6, 1.2, 7.75, -0.6, M.warmInterior, false, true);
  addBox(group, 16.4, 4.7, 11.4, 1.2, 7.8, -0.6, M.glass, true, false);
  addBox(group, 17.6, 0.48, 12.4, 1.2, 10.3, -0.6, M.whiteConcrete, true, true);

  // Sculptural diagonal architectural steel struts supporting the cantilever
  for (const dx of [-5.8, 0, 5.8]) {
    const strut = addBox(group, 0.28, 5.2, 0.28, dx + 2.2, 2.9, 5.7, M.darkSteel, true, false);
    strut.rotation.z = -0.22;
  }

  // Exterior terrace glass balustrades on the stepped roof deck
  addBox(group, 5.2, 1.05, 0.08, -5.8, 5.95, 5.9, M.glassClear, false, false);
  addBox(group, 0.08, 1.05, 11.2, -8.3, 5.95, -0.2, M.glassClear, false, false);

  // Vertical titanium & emerald structural fins
  for (let fx = -6.0; fx <= 8.4; fx += 2.4) {
    addBox(group, 0.16, 4.8, 0.45, fx, 7.8, 5.15, M.titanium, true, false);
  }
  addBox(group, 0.24, 9.6, 0.85, 8.9, 5.4, 3.6, M.emerald, false, false);

  // Entrance portal facing +Z
  addBox(group, 5.2, 0.26, 2.6, 0, 4.3, 6.8, M.darkSteel, true, true);
  addBox(group, 4.0, 0.08, 0.28, 0, 0.7, 6.4, M.emeraldBright, false, false);

  // Large high-visibility elevated building title
  addElevatedBuildingBanner(group, "VAXUR INNOVA", "I+D · FÍSICA · INGENIERÍA AVANZADA", {
    y: 14.8,
    scaleW: 15.2,
    scaleH: 3.4,
    accent: "#10b981",
  });

  return group;
}

// ── 5. Twin-Wing Quant HQ & Amphitheater Terrace: VAXUR Numbers ──────────────

function buildCorporateNumbersHQ() {
  const M = getCorporateMaterials();
  const group = new THREE.Group();
  group.name = "corp-vaxur-numbers";

  // Architectural podium
  addBox(group, 19.6, 0.36, 17.2, 0, 0.18, 0, M.travertine, false, true);
  addBox(group, 18.0, 0.3, 15.6, 0, 0.5, 0, M.slatePlinth, true, true);

  // Twin sleek modern glass-and-titanium wings connected by an elevated glass skybridge
  for (const side of [-1, 1]) {
    const wx = side * 4.9;
    addBox(group, 6.2, 10.6, 9.8, wx, 5.9, -1.8, M.warmInterior, false, true);
    addBox(group, 6.8, 10.8, 10.4, wx, 6.0, -1.8, M.glass, true, false);
    // Horizontal white concrete floor bands
    for (let fy = 3.8; fy <= 11.4; fy += 3.8) {
      addBox(group, 7.2, 0.36, 10.9, wx, fy, -1.8, M.whiteConcrete, true, true);
    }
    // Vertical brushed titanium facade fins
    for (let fz = -6.2; fz <= 2.6; fz += 2.2) {
      addBox(group, 0.16, 10.8, 0.32, wx + side * 3.45, 6.0, fz, M.titanium, true, false);
    }
  }

  // Elevated glass skybridge spanning the twin wings
  addBox(group, 4.2, 3.2, 6.4, 0, 8.6, -1.8, M.glass, true, false);
  addBox(group, 4.4, 0.36, 6.8, 0, 10.35, -1.8, M.whiteConcrete, true, true);
  addBox(group, 4.4, 0.36, 6.8, 0, 6.85, -1.8, M.whiteConcrete, true, true);

  // Open sunlit stepped concrete amphitheater terrace at the front plaza (+Z)
  for (let s = 0; s < 4; s++) {
    const r = 3.2 + s * 0.95;
    const h = 0.28 + s * 0.22;
    const segs = 10;
    for (let i = 0; i < segs; i++) {
      const a0 = Math.PI * 0.08 + (i / segs) * Math.PI * 0.84;
      const a1 = Math.PI * 0.08 + ((i + 1) / segs) * Math.PI * 0.84;
      const am = (a0 + a1) * 0.5;
      const sw = r * (a1 - a0) * 1.04;
      const step = addBox(
        group,
        sw,
        h,
        0.92,
        Math.cos(am) * r,
        0.65 + h * 0.5,
        3.6 + Math.sin(am) * r * 0.65,
        s % 2 === 0 ? M.whiteConcrete : M.travertine,
        true,
        true,
      );
      step.rotation.y = -am + Math.PI * 0.5;
    }
  }

  // Translucent corporate data display wall mounted cleanly at atrium front
  const dataTex = makeDataWallTexture("VAXUR NUMBERS // LIVE QUANT");
  if (dataTex) {
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(5.6, 2.7),
      new THREE.MeshBasicMaterial({ map: dataTex, transparent: true, opacity: 0.94 }),
    );
    screen.position.set(0, 4.2, 2.65);
    group.add(screen);
  }
  addBox(group, 5.9, 2.95, 0.22, 0, 4.2, 2.5, M.darkSteel, true, true);
  addBox(group, 4.2, 0.08, 0.28, 0, 0.7, 7.6, M.emeraldBright, false, false);

  // Large high-visibility elevated building title well above twin wings (never clipped!)
  addElevatedBuildingBanner(group, "VAXUR NUMBERS", "QUANT · BIG DATA · ANALÍTICA", {
    y: 15.6,
    scaleW: 15.6,
    scaleH: 3.4,
    accent: "#00e599",
  });

  return group;
}

// ── 6. Corporate Glass Project Pavilions (Project Plots 01..08) ──────────────

function buildCorporateProjectPavilion(creation) {
  const M = getCorporateMaterials();
  const group = new THREE.Group();
  group.name = `corp-project-pod-${creation.id}`;

  const W = 5.4;
  const D = 5.4;
  const H = 3.8;

  // Crisp sunlit travertine plinth + dark steel frame
  addBox(group, W + 0.8, 0.28, D + 0.8, 0, 0.14, 0, M.travertine, false, true);
  addBox(group, W, 0.1, D, 0, 0.32, 0, M.slatePlinth, false, true);

  // Cantilevered white concrete flat roof canopy
  addBox(group, W + 1.0, 0.3, D + 1.0, 0, 0.32 + H + 0.15, 0, M.whiteConcrete, true, true);
  addBox(group, W + 1.06, 0.06, D + 1.06, 0, 0.32 + H + 0.32, 0, M.darkSteel, false, false);

  // Corner dark steel columns + translucent glass walls
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addBox(group, 0.16, H, 0.16, sx * (W * 0.5 - 0.12), 0.32 + H * 0.5, sz * (D * 0.5 - 0.12), M.darkSteel, true, false);
    }
  }
  addBox(group, W - 0.3, H - 0.1, 0.06, 0, 0.32 + H * 0.5, -D * 0.5 + 0.12, M.glassClear, false, false);
  addBox(group, 0.06, H - 0.1, D - 0.3, -W * 0.5 + 0.12, 0.32 + H * 0.5, 0, M.glassClear, false, false);
  addBox(group, 0.06, H - 0.1, D - 0.3, W * 0.5 - 0.12, 0.32 + H * 0.5, 0, M.glassClear, false, false);

  // Minimalist interior workstation + emerald showcase pedestal
  addBox(group, 2.4, 0.08, 1.05, 0, 1.15, -0.7, M.whiteConcrete, true, true);
  addBox(group, 0.1, 0.78, 0.9, -1.0, 0.74, -0.7, M.darkSteel, true, false);
  addBox(group, 0.1, 0.78, 0.9, 1.0, 0.74, -0.7, M.darkSteel, true, false);
  addBox(group, 1.1, 0.56, 0.06, 0, 1.56, -0.95, M.darkSteel, false, false);
  addBox(group, 1.0, 0.48, 0.04, 0, 1.56, -0.91, M.emeraldBright, false, false);
  addBox(group, 2.4, 0.06, 0.18, 0, 0.38, D * 0.5 - 0.1, M.emerald, false, false);

  const shortTitle = String(creation.name || "PARCELA").toUpperCase().slice(0, 18);
  addElevatedBuildingBanner(group, shortTitle, "PARCELA DISPONIBLE", {
    y: 6.4,
    scaleW: 7.4,
    scaleH: 1.75,
    accent: "#10b981",
  });

  return group;
}

// ── 7. Smooth Corporate Architectural Landmarks for ALL Outer-Island Buildings ─

function buildSmoothOuterBuilding(creation) {
  const M = getCorporateMaterials();
  const group = new THREE.Group();
  const name = String(creation?.name || "");
  const id = String(creation?.id || "");
  const lower = name.toLowerCase();
  group.name = `corp-landmark-${id}`;

  // A. Smooth Illuminated Corporate Sphere (Las Vegas Sphere)
  if (/sphere/.test(lower)) {
    addCyl(group, 9.6, 10.2, 0.5, 40, 0, 0.25, 0, M.travertine, false, true);
    addCyl(group, 6.2, 7.4, 1.4, 36, 0, 1.15, 0, M.slatePlinth, true, true);
    const globe = new THREE.Mesh(
      new THREE.SphereGeometry(6.8, 36, 24),
      new THREE.MeshPhysicalMaterial({
        color: 0x16242b,
        emissive: 0x0b3a2e,
        emissiveIntensity: 0.45,
        roughness: 0.16,
        metalness: 0.35,
        reflectivity: 0.9,
      }),
    );
    globe.position.set(0, 7.6, 0);
    globe.castShadow = true;
    group.add(globe);
    const eqRing = new THREE.Mesh(new THREE.TorusGeometry(7.25, 0.14, 12, 48), M.emeraldBright);
    eqRing.position.set(0, 7.6, 0);
    eqRing.rotation.x = Math.PI * 0.44;
    group.add(eqRing);
    const merRing = new THREE.Mesh(new THREE.TorusGeometry(7.05, 0.08, 10, 48), M.titanium);
    merRing.position.set(0, 7.6, 0);
    merRing.rotation.y = 0.6;
    group.add(merRing);
    group.userData.animate = (t) => {
      const time = Number(t) || 0;
      eqRing.rotation.z = time * 0.35;
      merRing.rotation.y = 0.6 + time * 0.22;
    };
    return group;
  }

  // B. Smooth Architectural Eiffel Spire
  if (/eiffel/.test(lower)) {
    addBox(group, 11.4, 0.4, 11.4, 0, 0.2, 0, M.travertine, false, true);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const leg = addBox(group, 0.9, 10.5, 0.9, sx * 3.1, 4.9, sz * 3.1, M.darkSteel, true, true);
        leg.rotation.z = sx * 0.24;
        leg.rotation.x = -sz * 0.24;
      }
    }
    addBox(group, 6.2, 0.65, 6.2, 0, 7.8, 0, M.slatePlinth, true, true);
    addCyl(group, 1.35, 2.8, 9.2, 4, 0, 12.6, 0, M.darkSteel, true, true);
    addBox(group, 3.2, 0.55, 3.2, 0, 17.2, 0, M.titanium, true, true);
    addCyl(group, 0.18, 1.15, 8.6, 8, 0, 21.8, 0, M.darkSteel, true, false);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 12), M.emeraldBright);
    beacon.position.set(0, 26.3, 0);
    group.add(beacon);
    return group;
  }

  // C. Smooth Modernist Glass Skyscraper / Tower / Space Elevator
  if (/tower|elevator/.test(lower) && !/tesla/.test(lower)) {
    addBox(group, 13.6, 0.45, 13.6, 0, 0.22, 0, M.travertine, false, true);
    addBox(group, 10.2, 11.5, 10.2, 0, 6.1, 0, M.glass, true, true);
    addBox(group, 9.2, 11.2, 9.2, 0, 6.0, 0, M.warmInterior, false, true);
    for (let y = 3.2; y <= 12.0; y += 2.9) {
      addBox(group, 10.6, 0.3, 10.6, 0, y, 0, M.whiteConcrete, true, true);
    }
    addBox(group, 7.6, 10.4, 7.6, 0, 17.0, 0, M.glass, true, true);
    for (let y = 14.8; y <= 22.2; y += 2.8) {
      addBox(group, 8.0, 0.28, 8.0, 0, y, 0, M.titanium, true, true);
    }
    addCyl(group, 0.14, 0.45, 5.8, 12, 0, 25.1, 0, M.titanium, true, false);
    addBox(group, 0.2, 21.6, 0.42, 5.35, 11.2, 0, M.emerald, false, false);
    return group;
  }

  // D. Smooth Geodesic Dome Observatory / Planetarium / Orrery
  if (/planetarium|observatory|orrery/.test(lower)) {
    addCyl(group, 9.2, 9.6, 0.45, 44, 0, 0.22, 0, M.travertine, false, true);
    addCyl(group, 7.4, 7.8, 4.4, 40, 0, 2.6, 0, M.whiteConcrete, true, true);
    addCyl(group, 7.55, 7.55, 1.4, 40, 0, 2.6, 0, M.glass, false, false);
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(7.2, 32, 18, 0, Math.PI * 2, 0, Math.PI * 0.5),
      M.titanium,
    );
    dome.position.set(0, 4.8, 0);
    dome.castShadow = true;
    dome.receiveShadow = true;
    group.add(dome);
    const domeBand = new THREE.Mesh(new THREE.TorusGeometry(7.25, 0.1, 10, 44), M.emerald);
    domeBand.rotation.x = Math.PI * 0.5;
    domeBand.position.y = 4.85;
    group.add(domeBand);
    return group;
  }

  // E. Smooth Aerospace Launchpad / Rocket Complex
  if (/rocket|launchpad/.test(lower)) {
    addBox(group, 14.4, 0.5, 14.4, 0, 0.25, 0, M.slatePlinth, false, true);
    addCyl(group, 4.4, 5.0, 1.1, 32, 0, 1.0, 0, M.whiteConcrete, true, true);
    // Smooth modern aerospace launch vehicle
    addCyl(group, 1.35, 1.55, 13.5, 24, 0, 8.2, 0, M.whiteConcrete, true, true);
    const nose = new THREE.Mesh(new THREE.ConeGeometry(1.35, 3.6, 24), M.darkSteel);
    nose.position.set(0, 16.75, 0);
    nose.castShadow = true;
    group.add(nose);
    addCyl(group, 1.42, 1.42, 0.55, 24, 0, 12.2, 0, M.emerald, false, false);
    // Sleek gantry service tower
    addBox(group, 1.8, 15.2, 1.8, -4.4, 8.1, -1.6, M.darkSteel, true, true);
    addBox(group, 3.6, 0.45, 0.7, -2.5, 12.4, -0.8, M.titanium, true, false);
    return group;
  }

  // F. Smooth Spire / Tesla Coil / Astrolabe Monument
  if (/tesla|astrolabe|spire/.test(lower)) {
    addCyl(group, 7.2, 7.6, 0.45, 36, 0, 0.22, 0, M.travertine, false, true);
    addCyl(group, 2.2, 4.4, 11.5, 24, 0, 6.2, 0, M.slatePlinth, true, true);
    addCyl(group, 0.42, 1.35, 7.4, 20, 0, 15.4, 0, M.copper, true, false);
    const crown = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.45, 16, 36), M.titanium);
    crown.rotation.x = Math.PI * 0.5;
    crown.position.y = 18.8;
    group.add(crown);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(1.1, 20, 14), M.emeraldBright);
    orb.position.set(0, 19.3, 0);
    group.add(orb);
    group.userData.animate = (t) => {
      const time = Number(t) || 0;
      crown.rotation.z = time * 0.6;
      orb.position.y = 19.3 + Math.sin(time * 2.4) * 0.16;
    };
    return group;
  }

  // G. Smooth Datacentres & Technical Campus Facilities
  if (/datacentre|data|cloud|foundry|circuit|hydro/.test(lower)) {
    addBox(group, 16.2, 0.4, 13.4, 0, 0.2, 0, M.travertine, false, true);
    addBox(group, 14.4, 6.8, 10.6, 0, 3.8, 0, M.slatePlinth, true, true);
    addBox(group, 14.8, 0.45, 11.2, 0, 7.35, 0, M.whiteConcrete, true, true);
    addBox(group, 12.8, 4.4, 10.9, 0, 3.8, 0, M.glass, false, false);
    for (let x = -5.6; x <= 5.6; x += 1.6) {
      addBox(group, 0.18, 6.6, 0.4, x, 3.8, 5.5, M.titanium, true, false);
      addBox(group, 0.18, 6.6, 0.4, x, 3.8, -5.5, M.titanium, true, false);
    }
    addBox(group, 13.8, 0.16, 0.2, 0, 6.8, 5.55, M.emeraldBright, false, false);
    return group;
  }

  // H. Smooth Modern Aqueduct / Archway Monument
  if (/aqueduct/.test(lower)) {
    addBox(group, 18.0, 0.4, 6.4, 0, 0.2, 0, M.travertine, false, true);
    for (const px of [-6.8, -2.3, 2.3, 6.8]) {
      addBox(group, 1.6, 7.8, 2.8, px, 4.3, 0, M.whiteConcrete, true, true);
    }
    addBox(group, 16.4, 1.4, 3.2, 0, 8.6, 0, M.whiteConcrete, true, true);
    addBox(group, 15.8, 0.25, 1.8, 0, 9.4, 0, M.water, false, false);
    return group;
  }

  // I. Default: Smooth Sunlit Contemporary Corporate / Cultural Pavilion (Library, Museum, Hall, Academy, Clinic, Sphinx, Archive)
  addBox(group, 15.8, 0.4, 13.6, 0, 0.2, 0, M.travertine, false, true);
  addBox(group, 13.6, 6.8, 10.4, 0, 3.8, -0.2, M.warmInterior, false, true);
  addBox(group, 14.2, 7.0, 11.0, 0, 3.9, -0.2, M.glass, true, false);
  // Cantilevered white concrete cornice + lower slab
  addBox(group, 15.4, 0.46, 12.2, 0, 7.55, -0.2, M.whiteConcrete, true, true);
  addBox(group, 15.0, 0.34, 11.8, 0, 3.9, -0.2, M.whiteConcrete, true, true);
  // Classical-modern slim colonnade pillars along front facade
  for (let cx = -6.0; cx <= 6.0; cx += 2.4) {
    addCyl(group, 0.22, 0.24, 7.2, 12, cx, 3.9, 5.55, M.whiteConcrete, true, true);
  }
  addBox(group, 3.6, 0.1, 0.24, 0, 0.5, 5.8, M.emerald, false, false);
  return group;
}

// ── 6. Grand Conference Auditorium: VAXUR MEET (Max 8 Live Video Call Hall) ──

function buildCorporateMeetingHall() {
  const M = getCorporateMaterials();
  const group = new THREE.Group();
  group.name = "corp-vaxur-meeting-hall";

  // Grand stepped monumental podium (larger than the 4 division buildings: 24.4m × 18.8m)
  addBox(group, 24.4, 0.42, 18.8, 0, 0.21, 0, M.travertine, false, true);
  addBox(group, 22.6, 0.34, 17.0, 0, 0.58, 0, M.slatePlinth, true, true);

  // Double-height panoramic conference auditorium core + curtain glass wall
  addBox(group, 18.8, 10.8, 12.2, 0, 6.1, -0.5, M.warmInterior, false, true);
  addBox(group, 20.4, 11.0, 13.6, 0, 6.2, -0.5, M.glass, true, false);

  // Architectural white-concrete cantilevered horizontal slabs + dramatic sweeping wing roof
  addBox(group, 21.8, 0.46, 15.0, 0, 0.85, -0.3, M.whiteConcrete, true, true);
  addBox(group, 21.4, 0.36, 14.4, 0, 5.4, -0.3, M.whiteConcrete, true, true);
  addBox(group, 23.6, 0.56, 16.4, 0, 11.75, -0.2, M.whiteConcrete, true, true);
  addBox(group, 23.8, 0.14, 16.6, 0, 12.08, -0.2, M.darkSteel, false, false);

  // Sculptural flanking concrete buttress wings with vertical emerald broadcast blades
  for (const sx of [-10.7, 10.7]) {
    addBox(group, 1.5, 11.6, 11.4, sx, 6.4, -0.5, M.whiteConcrete, true, true);
    addBox(group, 0.24, 10.8, 0.65, sx + Math.sign(sx) * 0.72, 6.4, 4.4, M.emeraldBright, false, false);
  }

  // Panoramic dark-steel facade mullions front & back
  for (let mx = -9.6; mx <= 9.6; mx += 2.4) {
    addBox(group, 0.18, 10.8, 0.26, mx, 6.2, 6.32, M.darkSteel, true, false);
    addBox(group, 0.18, 10.8, 0.26, mx, 6.2, -7.32, M.darkSteel, true, false);
  }

  // Grand double-height glass lobby entrance canopy facing +Z toward the central fountain
  addBox(group, 8.6, 0.34, 4.2, 0, 4.75, 8.2, M.darkSteel, true, true);
  addBox(group, 8.8, 0.12, 0.26, 0, 4.95, 10.25, M.emeraldBright, false, false);
  for (const px of [-3.8, 3.8]) {
    addCyl(group, 0.24, 0.26, 4.2, 12, px, 2.7, 9.7, M.titanium, true, false);
  }
  addBox(group, 5.8, 3.9, 0.2, 0, 2.6, 6.45, M.darkSteel, false, false);
  addBox(group, 5.1, 3.5, 0.22, 0, 2.55, 6.5, M.glassClear, false, false);
  addBox(group, 5.6, 0.1, 0.34, 0, 0.88, 7.1, M.emeraldBright, false, false);

  // Rooftop cylindrical conference skylight dome + glowing emerald LIVE halo ring
  addCyl(group, 5.2, 5.8, 2.1, 24, 0, 13.05, -0.4, M.glass, true, false);
  addCyl(group, 5.5, 5.5, 0.28, 24, 0, 14.18, -0.4, M.darkSteel, true, true);
  const haloRing = new THREE.Mesh(
    new THREE.TorusGeometry(6.1, 0.14, 10, 48),
    M.emeraldBright,
  );
  haloRing.rotation.x = Math.PI / 2;
  haloRing.position.set(0, 14.18, -0.4);
  group.add(haloRing);

  // Huge elevated pixel title sign visible across the entire campus
  addElevatedBuildingBanner(group, "VAXUR MEET", "SALA DE REUNIONES · MÁX. 8 PERSONAS", {
    y: 18.2,
    scaleW: 17.6,
    scaleH: 3.8,
    accent: "#10b981",
  });

  group.userData.animate = (t) => {
    const time = Number(t) || 0;
    haloRing.position.y = 14.18 + Math.sin(time * 2.2) * 0.12;
  };

  return group;
}

// ── Public Building Dispatch ─────────────────────────────────────────────────

export function buildCorporateArchitectureGroup(creation) {
  if (!creation || !creation.id) return null;
  const id = String(creation.id);

  if (id === "c-vaxur-central-fountain") return buildCorporateCentralFountain();
  if (id === "c-vaxur-studio") return buildCorporateStudioHQ();
  if (id === "c-vaxur-ai") return buildCorporateAiHub();
  if (id === "c-vaxur-innova") return buildCorporateInnovaHQ();
  if (id === "c-vaxur-numbers") return buildCorporateNumbersHQ();
  if (id === "c-vaxur-meeting-hall") return buildCorporateMeetingHall();
  if (id.startsWith("c-vaxur-project-plot-")) return buildCorporateProjectPavilion(creation);

  // Convert all outer-island buildings & monumental architectural props from blocky cubes to smooth corporate structures
  if (creation.category === "building" || (creation.category === "prop" && creation.isSeed)) {
    return buildSmoothOuterBuilding(creation);
  }
  return null;
}

// ── Smooth Architectural Landscape Foliage & Coastal Stones (Non-Blocky!) ────

export function buildSmoothCorporateTreeGroup(variant = 0) {
  const M = getCorporateMaterials();
  const g = new THREE.Group();

  // Smooth tapered warm timber trunk with subtle grounded root flare
  const trunkH = 2.15 + (variant % 3) * 0.35;
  addCyl(g, 0.18, 0.32, trunkH, 12, 0, trunkH * 0.5, 0, M.wood, true, true);
  addCyl(g, 0.28, 0.44, 0.36, 12, 0, 0.18, 0, M.wood, false, true);

  if (variant % 3 === 1) {
    // Layered sunlit architectural cypress (3 bright distinct cones)
    const c1 = new THREE.Mesh(new THREE.ConeGeometry(1.32, 3.2, 14), M.foliageC);
    c1.position.y = trunkH + 1.15;
    c1.castShadow = true;
    c1.receiveShadow = true;
    g.add(c1);

    const c2 = new THREE.Mesh(new THREE.ConeGeometry(1.04, 2.75, 14), M.foliageA);
    c2.position.y = trunkH + 2.35;
    c2.castShadow = true;
    c2.receiveShadow = true;
    g.add(c2);

    const c3 = new THREE.Mesh(new THREE.ConeGeometry(0.68, 2.0, 14), M.foliageB);
    c3.position.y = trunkH + 3.45;
    c3.castShadow = true;
    g.add(c3);
  } else {
    // Rich multi-cloud sunlit modern campus tree canopy (bright & readable)
    const base = new THREE.Mesh(new THREE.IcosahedronGeometry(1.48, 2), M.foliageA);
    base.scale.set(1.12, 0.84, 1.12);
    base.position.y = trunkH + 0.95;
    base.castShadow = true;
    base.receiveShadow = true;
    g.add(base);

    const sideA = new THREE.Mesh(new THREE.IcosahedronGeometry(1.06, 2), M.foliageB);
    sideA.scale.set(1.08, 0.88, 1.04);
    sideA.position.set(0.84, trunkH + 0.72, 0.42);
    sideA.castShadow = true;
    sideA.receiveShadow = true;
    g.add(sideA);

    const sideB = new THREE.Mesh(new THREE.IcosahedronGeometry(0.98, 2), M.foliageC);
    sideB.scale.set(1.05, 0.86, 1.05);
    sideB.position.set(-0.78, trunkH + 0.68, -0.34);
    sideB.castShadow = true;
    g.add(sideB);

    const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(0.96, 2), M.foliageB);
    crown.scale.set(1.1, 0.82, 1.1);
    crown.position.set(0.08, trunkH + 1.62, -0.08);
    crown.castShadow = true;
    g.add(crown);
  }

  return g;
}

export function buildSmoothCorporateBushGroup(variant = 0) {
  const M = getCorporateMaterials();
  const g = new THREE.Group();
  const mat = variant === 0 ? M.foliageA : variant === 1 ? M.foliageB : M.foliageC;

  const s1 = new THREE.Mesh(new THREE.IcosahedronGeometry(0.76, 2), mat);
  s1.scale.set(1.26, 0.74, 1.12);
  s1.position.y = 0.44;
  s1.castShadow = true;
  s1.receiveShadow = true;
  g.add(s1);

  const s2 = new THREE.Mesh(new THREE.IcosahedronGeometry(0.54, 2), M.foliageB);
  s2.position.set(0.52, 0.36, 0.24);
  s2.castShadow = true;
  g.add(s2);

  return g;
}

export function buildSmoothCoastalBoulderGroup(variant = 0) {
  const M = getCorporateMaterials();
  const g = new THREE.Group();
  const b1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95 + (variant % 3) * 0.16, 1), M.rock);
  b1.scale.set(1.3, 0.62, 1.08);
  b1.position.y = 0.36;
  b1.castShadow = true;
  b1.receiveShadow = true;
  g.add(b1);
  return g;
}
