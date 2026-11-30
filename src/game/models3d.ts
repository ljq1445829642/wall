import * as THREE from 'three';
import { BrickKind, EnemyKind, PowerUpKind } from './types';

export const WORLD_SCALE = 0.025;
export const ARENA_CENTER_X = 480;
export const ARENA_CENTER_Y = 349;

export function toWorldX(logicalX: number): number {
  return (logicalX - ARENA_CENTER_X) * WORLD_SCALE;
}

export function toWorldZ(logicalY: number): number {
  return (logicalY - ARENA_CENTER_Y) * WORLD_SCALE;
}

export interface PbrTextureSet {
  albedoMap: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

export interface MaterialSuite {
  stone: PbrTextureSet;
  metal: PbrTextureSet;
  deck: PbrTextureSet;
}

function makePrng(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Computes a seamless tangent-space RGB normalMap from a grayscale height canvas using a Sobel kernel.
 */
function heightCanvasToNormalTexture(
  heightCanvas: HTMLCanvasElement,
  strength: number,
  maxAnisotropy: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const hCtx = heightCanvas.getContext('2d')!;
  const src = hCtx.getImageData(0, 0, w, h).data;

  const normalCanvas = document.createElement('canvas');
  normalCanvas.width = w;
  normalCanvas.height = h;
  const nCtx = normalCanvas.getContext('2d')!;
  const out = nCtx.createImageData(w, h);
  const dst = out.data;

  const sample = (x: number, y: number): number => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return src[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dX = tr + 2 * r + br - (tl + 2 * l + bl);
      const dY = bl + 2 * b + br - (tl + 2 * t + tr);

      let nx = -dX * strength;
      let ny = -dY * strength;
      let nz = 1.0;
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len;
      ny /= len;
      nz /= len;

      const idx = (y * w + x) * 4;
      dst[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }

  nCtx.putImageData(out, 0, 0);
  const tex = new THREE.CanvasTexture(normalCanvas);
  // Linear data texture — never SRGBColorSpace
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  maxAnisotropy: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createCarvedStoneSet(maxAnisotropy: number): PbrTextureSet {
  const size = 512;
  const albedo = document.createElement('canvas');
  albedo.width = size;
  albedo.height = size;
  const aCtx = albedo.getContext('2d')!;

  const height = document.createElement('canvas');
  height.width = size;
  height.height = size;
  const hCtx = height.getContext('2d')!;

  const rough = document.createElement('canvas');
  rough.width = size;
  rough.height = size;
  const rCtx = rough.getContext('2d')!;

  // Neutral warm alabaster-gray base so tinted materials stay faithful without washing out
  aCtx.fillStyle = '#ddd7cd';
  aCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#848484';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#dedede'; // ~0.87 matte mineral baseline
  rCtx.fillRect(0, 0, size, size);

  const rand = makePrng(2026);

  // Broad mineral blotches (weathered limestone / basalt pockets)
  for (let i = 0; i < 220; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rad = 14 + rand() * 36;
    const darker = rand() < 0.58;
    const gradA = aCtx.createRadialGradient(x, y, 2, x, y, rad);
    gradA.addColorStop(0, darker ? 'rgba(92, 84, 76, 0.16)' : 'rgba(255, 248, 236, 0.14)');
    gradA.addColorStop(1, 'rgba(0,0,0,0)');
    aCtx.fillStyle = gradA;
    aCtx.fillRect(x - rad, y - rad, rad * 2, rad * 2);

    const gradH = hCtx.createRadialGradient(x, y, 2, x, y, rad);
    gradH.addColorStop(0, darker ? 'rgba(42, 42, 42, 0.28)' : 'rgba(220, 220, 220, 0.24)');
    gradH.addColorStop(1, 'rgba(128,128,128,0)');
    hCtx.fillStyle = gradH;
    hCtx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }

  // Diagonal stonemason chisel tool striations
  for (let i = 0; i < 380; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 8 + rand() * 20;
    const angle = -0.38 + (rand() - 0.5) * 0.25;
    const dx = Math.cos(angle) * len;
    const dy = Math.sin(angle) * len;

    hCtx.strokeStyle = rand() < 0.5 ? 'rgba(38,38,38,0.34)' : 'rgba(218,218,218,0.22)';
    hCtx.lineWidth = 1.2 + rand() * 1.4;
    hCtx.beginPath();
    hCtx.moveTo(x, y);
    hCtx.lineTo(x + dx, y + dy);
    hCtx.stroke();

    aCtx.strokeStyle = 'rgba(72, 65, 58, 0.12)';
    aCtx.lineWidth = 1.1;
    aCtx.beginPath();
    aCtx.moveTo(x, y);
    aCtx.lineTo(x + dx, y + dy);
    aCtx.stroke();
  }

  // Fine mineral quartz/mica grit & pitted pores
  for (let i = 0; i < 4200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const sz = 1 + rand() * 2.4;
    const dark = rand() < 0.6;
    aCtx.fillStyle = dark ? 'rgba(58, 52, 46, 0.15)' : 'rgba(255, 250, 240, 0.14)';
    aCtx.fillRect(x, y, sz, sz);
    hCtx.fillStyle = dark ? 'rgba(30, 30, 30, 0.34)' : 'rgba(226, 226, 226, 0.25)';
    hCtx.fillRect(x, y, sz, sz);
    rCtx.fillStyle = dark ? 'rgba(246, 246, 246, 0.25)' : 'rgba(182, 182, 182, 0.2)';
    rCtx.fillRect(x, y, sz, sz);
  }

  // Deep ancient weathered hairline cracks
  for (let i = 0; i < 32; i++) {
    let x = rand() * size;
    let y = rand() * size;
    aCtx.strokeStyle = 'rgba(42, 36, 32, 0.32)';
    aCtx.lineWidth = 1.3;
    hCtx.strokeStyle = 'rgba(18, 18, 18, 0.62)';
    hCtx.lineWidth = 1.8;
    aCtx.beginPath();
    hCtx.beginPath();
    aCtx.moveTo(x, y);
    hCtx.moveTo(x, y);
    for (let seg = 0; seg < 6; seg++) {
      x += (rand() - 0.5) * 34;
      y += (rand() - 0.5) * 34;
      aCtx.lineTo(x, y);
      hCtx.lineTo(x, y);
    }
    aCtx.stroke();
    hCtx.stroke();
  }

  return {
    albedoMap: finalizeTexture(albedo, true, maxAnisotropy),
    normalMap: heightCanvasToNormalTexture(height, 2.2, maxAnisotropy),
    roughnessMap: finalizeTexture(rough, false, maxAnisotropy),
  };
}

function createForgedMetalSet(maxAnisotropy: number): PbrTextureSet {
  const size = 512;
  const albedo = document.createElement('canvas');
  albedo.width = size;
  albedo.height = size;
  const aCtx = albedo.getContext('2d')!;

  const height = document.createElement('canvas');
  height.width = size;
  height.height = size;
  const hCtx = height.getContext('2d')!;

  const rough = document.createElement('canvas');
  rough.width = size;
  rough.height = size;
  const rCtx = rough.getContext('2d')!;

  aCtx.fillStyle = '#eae6de';
  aCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#585858'; // ~0.34 forged satin metal
  rCtx.fillRect(0, 0, size, size);

  const rand = makePrng(9001);

  // Anisotropic brushed grain lines
  for (let i = 0; i < 1400; i++) {
    const y = rand() * size;
    const x = rand() * size;
    const w = 18 + rand() * 72;
    const bright = rand() < 0.5;
    aCtx.fillStyle = bright ? 'rgba(255,255,255,0.08)' : 'rgba(65,68,78,0.09)';
    aCtx.fillRect(x, y, w, 1.2);
    hCtx.fillStyle = bright ? 'rgba(175,175,175,0.18)' : 'rgba(85,85,85,0.2)';
    hCtx.fillRect(x, y, w, 1.2);
    rCtx.fillStyle = bright ? 'rgba(62,62,62,0.24)' : 'rgba(135,135,135,0.22)';
    rCtx.fillRect(x, y, w, 1.4);
  }

  // Hand-hammered anvil dimples (gives forged armor unmistakable craft)
  for (let i = 0; i < 160; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rad = 8 + rand() * 14;
    const grad = hCtx.createRadialGradient(x, y, 1, x, y, rad);
    grad.addColorStop(0, 'rgba(35,35,35,0.42)');
    grad.addColorStop(0.75, 'rgba(105,105,105,0.15)');
    grad.addColorStop(1, 'rgba(128,128,128,0)');
    hCtx.fillStyle = grad;
    hCtx.fillRect(x - rad, y - rad, rad * 2, rad * 2);

    const aGrad = aCtx.createRadialGradient(x, y, 1, x, y, rad);
    aGrad.addColorStop(0, 'rgba(40,42,50,0.12)');
    aGrad.addColorStop(1, 'rgba(0,0,0,0)');
    aCtx.fillStyle = aGrad;
    aCtx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }

  // Fine sword scratches / battle wear
  for (let i = 0; i < 36; i++) {
    const x1 = rand() * size;
    const y1 = rand() * size;
    const ang = rand() * Math.PI * 2;
    const len = 12 + rand() * 28;
    hCtx.strokeStyle = 'rgba(20, 20, 20, 0.5)';
    hCtx.lineWidth = 1;
    hCtx.beginPath();
    hCtx.moveTo(x1, y1);
    hCtx.lineTo(x1 + Math.cos(ang) * len, y1 + Math.sin(ang) * len);
    hCtx.stroke();

    rCtx.strokeStyle = 'rgba(45, 45, 45, 0.45)';
    rCtx.lineWidth = 1;
    rCtx.beginPath();
    rCtx.moveTo(x1, y1);
    rCtx.lineTo(x1 + Math.cos(ang) * len, y1 + Math.sin(ang) * len);
    rCtx.stroke();
  }

  return {
    albedoMap: finalizeTexture(albedo, true, maxAnisotropy),
    normalMap: heightCanvasToNormalTexture(height, 1.5, maxAnisotropy),
    roughnessMap: finalizeTexture(rough, false, maxAnisotropy),
  };
}

function createBasaltCourtyardSet(maxAnisotropy: number): PbrTextureSet {
  const size = 512;
  const albedo = document.createElement('canvas');
  albedo.width = size;
  albedo.height = size;
  const ctx = albedo.getContext('2d')!;

  const height = document.createElement('canvas');
  height.width = size;
  height.height = size;
  const hCtx = height.getContext('2d')!;

  const rough = document.createElement('canvas');
  rough.width = size;
  rough.height = size;
  const rCtx = rough.getContext('2d')!;

  ctx.fillStyle = '#090b11';
  ctx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#202020';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#e0e0e0';
  rCtx.fillRect(0, 0, size, size);

  const rand = makePrng(4242);
  const rowH = 64;
  const colW = 128;

  // Running-bond basalt ashlar flagstones with beveled borders
  for (let row = 0; row < size / rowH; row++) {
    const y = row * rowH;
    const xOffset = (row % 2) * (colW * 0.5);
    for (let col = -1; col <= size / colW; col++) {
      const x = col * colW + xOffset;
      const tone = 20 + Math.floor(rand() * 11);
      const rTone = 196 + Math.floor(rand() * 44);

      // Slab face
      ctx.fillStyle = `rgb(${tone}, ${tone + 3}, ${tone + 10})`;
      ctx.fillRect(x + 3, y + 3, colW - 6, rowH - 6);

      // Subtle inner carved border highlight
      ctx.strokeStyle = 'rgba(130, 145, 175, 0.08)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x + 5, y + 5, colW - 10, rowH - 10);

      // Heightfield raised slab plateau with beveled slope
      hCtx.fillStyle = '#9e9e9e';
      hCtx.fillRect(x + 5, y + 5, colW - 10, rowH - 10);
      hCtx.strokeStyle = '#686868';
      hCtx.lineWidth = 4;
      hCtx.strokeRect(x + 3, y + 3, colW - 6, rowH - 6);

      rCtx.fillStyle = `rgb(${rTone}, ${rTone}, ${rTone})`;
      rCtx.fillRect(x + 3, y + 3, colW - 6, rowH - 6);
    }
  }

  // Stone grain, weathered scuffs & warm sand settling in crevices
  for (let i = 0; i < 3000; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const sz = 1 + rand() * 2.5;
    const isDust = rand() < 0.35;
    ctx.fillStyle = isDust ? 'rgba(186, 148, 96, 0.055)' : 'rgba(6, 8, 12, 0.28)';
    ctx.fillRect(x, y, sz, sz);
    hCtx.fillStyle = isDust ? 'rgba(195, 195, 195, 0.16)' : 'rgba(55, 55, 55, 0.25)';
    hCtx.fillRect(x, y, sz, sz);
  }

  // Recessed bronze corner filigree studs
  ctx.fillStyle = 'rgba(176, 137, 84, 0.48)';
  rCtx.fillStyle = '#5c5c5c';
  for (let row = 0; row <= size / rowH; row += 2) {
    const y = row * rowH;
    for (let x = 0; x <= size; x += colW) {
      ctx.fillRect(x - 3, y - 3, 6, 6);
      hCtx.fillStyle = '#dcdcdc';
      hCtx.fillRect(x - 2, y - 2, 4, 4);
      rCtx.fillRect(x - 3, y - 3, 6, 6);
    }
  }

  return {
    albedoMap: finalizeTexture(albedo, true, maxAnisotropy, 5, 3.5),
    normalMap: heightCanvasToNormalTexture(height, 2.7, maxAnisotropy, 5, 3.5),
    roughnessMap: finalizeTexture(rough, false, maxAnisotropy, 5, 3.5),
  };
}

export function createMaterialSuite(maxAnisotropy: number): MaterialSuite {
  return {
    stone: createCarvedStoneSet(maxAnisotropy),
    metal: createForgedMetalSet(maxAnisotropy),
    deck: createBasaltCourtyardSet(maxAnisotropy),
  };
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.78)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.34)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeForgedBronzeMat(suite: MaterialSuite, tint = 0xb89054): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: tint,
    map: suite.metal.albedoMap,
    normalMap: suite.metal.normalMap,
    normalScale: new THREE.Vector2(0.8, 0.8),
    roughnessMap: suite.metal.roughnessMap,
    roughness: 0.72,
    metalness: 0.88,
    anisotropy: 0.55,
  });
}

function makeForgedSteelMat(suite: MaterialSuite, tint = 0x525b6e): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: tint,
    map: suite.metal.albedoMap,
    normalMap: suite.metal.normalMap,
    normalScale: new THREE.Vector2(0.7, 0.7),
    roughnessMap: suite.metal.roughnessMap,
    roughness: 0.65,
    metalness: 0.86,
    anisotropy: 0.65,
  });
}

function makeVelvetClothMat(tint: number, sheenTint = 0xd98a6c): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: tint,
    roughness: 0.92,
    metalness: 0.02,
    sheen: 0.85,
    sheenRoughness: 0.55,
    sheenColor: new THREE.Color(sheenTint),
  });
}

function makeTubeHorn(
  points: Array<[number, number, number]>,
  radius: number,
  mat: THREE.Material
): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
  const geo = new THREE.TubeGeometry(curve, 14, radius, 7, false);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  return mesh;
}

export interface PaddleAssembly {
  group: THREE.Group;
  coreMat: THREE.MeshStandardMaterial;
  capeMat: THREE.MeshPhysicalMaterial;
  bronzeMat: THREE.MeshPhysicalMaterial;
  warriorBody: THREE.Group;
  shieldArm: THREE.Group;
  swordArm: THREE.Group;
  guardDome: THREE.Mesh;
  laserWings: THREE.Group;
  parryArc: THREE.Mesh;
  parryMat: THREE.MeshStandardMaterial;
  chargeRing: THREE.Mesh;
  chargeRingMat: THREE.MeshBasicMaterial;
  strikeArc: THREE.Mesh;
  strikeArcMat: THREE.MeshBasicMaterial;
  shadowMesh: THREE.Mesh;
}

/**
 * Sculpted Armored Vanguard Warrior standing on a carved stone-and-bronze rebound dais.
 */
export function createPaddleAssembly(
  shadowTex: THREE.CanvasTexture,
  suite: MaterialSuite
): PaddleAssembly {
  const group = new THREE.Group();

  const ironMat = makeForgedSteelMat(suite, 0x454c5c);
  const bronzeMat = makeForgedBronzeMat(suite, 0xbd9355);
  const capeMat = makeVelvetClothMat(0x7c2321, 0xd46a52);
  const stoneSledMat = new THREE.MeshStandardMaterial({
    color: 0x323744,
    map: suite.stone.albedoMap,
    normalMap: suite.stone.normalMap,
    normalScale: new THREE.Vector2(1.0, 1.0),
    roughnessMap: suite.stone.roughnessMap,
    roughness: 0.88,
    metalness: 0.14,
  });
  const coreMat = new THREE.MeshPhysicalMaterial({
    color: 0xf4b653,
    emissive: 0xe09f3e,
    emissiveIntensity: 1.45,
    metalness: 0.15,
    roughness: 0.16,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });
  const bladeMat = makeForgedSteelMat(suite, 0xdbe2ee);
  bladeMat.roughness = 0.42;
  bladeMat.metalness = 0.94;

  // 1. Carved stone-and-bronze rebound dais (exact visual cue for catch width)
  const sledShape = new THREE.Shape();
  sledShape.moveTo(-1.42, -0.15);
  sledShape.lineTo(1.42, -0.15);
  sledShape.lineTo(1.65, 0);
  sledShape.lineTo(1.42, 0.17);
  sledShape.lineTo(-1.42, 0.17);
  sledShape.lineTo(-1.65, 0);
  sledShape.closePath();

  const sledGeo = new THREE.ExtrudeGeometry(sledShape, {
    depth: 0.12,
    bevelEnabled: true,
    bevelThickness: 0.035,
    bevelSize: 0.035,
    bevelSegments: 3,
  });
  sledGeo.center();
  sledGeo.rotateX(Math.PI / 2);
  const sled = new THREE.Mesh(sledGeo, stoneSledMat);
  sled.position.y = 0.11;
  sled.castShadow = true;
  sled.receiveShadow = true;
  group.add(sled);

  // Bronze wing bumpers + inlaid front rune rail
  for (const side of [-1, 1]) {
    const bumper = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 0.19, 8), bronzeMat);
    bumper.position.set(side * 1.54, 0.12, 0);
    group.add(bumper);
  }
  const frontEnergyBar = new THREE.Mesh(new THREE.BoxGeometry(2.74, 0.055, 0.065), coreMat);
  frontEnergyBar.position.set(0, 0.17, -0.15);
  group.add(frontEnergyBar);

  // 2. Sculpted Armored Knight Body
  const warriorBody = new THREE.Group();
  warriorBody.position.set(0, 0.18, 0.04);

  // Tapered Greaves & Knee Poleyns
  const legGeo = new THREE.CylinderGeometry(0.12, 0.15, 0.34, 8);
  const legL = new THREE.Mesh(legGeo, ironMat);
  legL.position.set(-0.2, 0.17, 0);
  const legR = new THREE.Mesh(legGeo, ironMat);
  legR.position.set(0.2, 0.17, 0);

  // Sculpted Lathe Cuirass + Tasset Skirt
  const torsoProfile = [
    new THREE.Vector2(0.01, 0.0),
    new THREE.Vector2(0.32, 0.04),
    new THREE.Vector2(0.26, 0.22),
    new THREE.Vector2(0.37, 0.44),
    new THREE.Vector2(0.31, 0.56),
    new THREE.Vector2(0.16, 0.6),
  ];
  const torsoGeo = new THREE.LatheGeometry(torsoProfile, 10);
  const torso = new THREE.Mesh(torsoGeo, ironMat);
  torso.scale.set(1.08, 1, 0.72);
  torso.position.set(0, 0.28, 0);
  torso.castShadow = true;

  // Armored Bronze Belt & Chest Emblem Gem
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.31, 0.1, 10), bronzeMat);
  belt.scale.set(1.08, 1, 0.76);
  belt.position.set(0, 0.42, 0);

  const chestGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), coreMat);
  chestGem.position.set(0, 0.64, -0.25);

  // Draped Flowing Crimson Velvet Cape (Extruded curve + sheen)
  const capeShape = new THREE.Shape();
  capeShape.moveTo(-0.26, 0.36);
  capeShape.lineTo(0.26, 0.36);
  capeShape.lineTo(0.42, -0.34);
  capeShape.quadraticCurveTo(0, -0.44, -0.42, -0.34);
  capeShape.closePath();
  const capeGeo = new THREE.ExtrudeGeometry(capeShape, {
    depth: 0.045,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.015,
    bevelSegments: 2,
  });
  const cape = new THREE.Mesh(capeGeo, capeMat);
  cape.position.set(0, 0.5, 0.24);
  cape.rotation.x = 0.24;
  cape.castShadow = true;

  // Curved Domed Shoulder Pauldrons
  const pauldronGeo = new THREE.SphereGeometry(0.24, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.58);
  const pauldronL = new THREE.Mesh(pauldronGeo, bronzeMat);
  pauldronL.position.set(-0.44, 0.78, 0);
  pauldronL.rotation.z = 0.38;
  pauldronL.castShadow = true;

  const pauldronR = new THREE.Mesh(pauldronGeo, bronzeMat);
  pauldronR.position.set(0.44, 0.78, 0);
  pauldronR.rotation.z = -0.38;
  pauldronR.castShadow = true;

  // Sculpted Lathe Armet Knight Helm + Glowing Slit Visor + Curved Crest Plume
  const helmProfile = [
    new THREE.Vector2(0.01, 0.0),
    new THREE.Vector2(0.19, 0.05),
    new THREE.Vector2(0.22, 0.2),
    new THREE.Vector2(0.19, 0.34),
    new THREE.Vector2(0.09, 0.42),
    new THREE.Vector2(0.0, 0.44),
  ];
  const helm = new THREE.Mesh(new THREE.LatheGeometry(helmProfile, 12), ironMat);
  helm.position.set(0, 0.88, 0);
  helm.castShadow = true;

  const visor = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.06, 10, 1, false, -0.7, 1.4), coreMat);
  visor.position.set(0, 1.08, -0.02);
  visor.rotation.y = Math.PI;

  const crestShape = new THREE.Shape();
  crestShape.moveTo(0, 0);
  crestShape.quadraticCurveTo(0.08, 0.22, -0.18, 0.24);
  crestShape.quadraticCurveTo(-0.34, 0.16, -0.36, -0.04);
  crestShape.lineTo(-0.08, 0.02);
  crestShape.closePath();
  const crestGeo = new THREE.ExtrudeGeometry(crestShape, {
    depth: 0.06,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.015,
    bevelSegments: 2,
  });
  crestGeo.center();
  crestGeo.rotateY(Math.PI / 2);
  const crest = new THREE.Mesh(crestGeo, capeMat);
  crest.position.set(0, 1.32, 0.05);

  warriorBody.add(
    legL,
    legR,
    torso,
    belt,
    chestGem,
    cape,
    pauldronL,
    pauldronR,
    helm,
    visor,
    crest
  );

  // 3. Left Arm + Beveled Gothic Heater Shield
  const shieldArm = new THREE.Group();
  shieldArm.position.set(-0.56, 0.62, -0.18);

  const shieldShape = new THREE.Shape();
  shieldShape.moveTo(-0.32, 0.34);
  shieldShape.lineTo(0.32, 0.34);
  shieldShape.lineTo(0.32, -0.06);
  shieldShape.quadraticCurveTo(0.24, -0.32, 0, -0.44);
  shieldShape.quadraticCurveTo(-0.24, -0.32, -0.32, -0.06);
  shieldShape.closePath();

  const shieldGeo = new THREE.ExtrudeGeometry(shieldShape, {
    depth: 0.065,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.025,
    bevelSegments: 3,
  });
  shieldGeo.center();
  const shieldPlate = new THREE.Mesh(shieldGeo, ironMat);
  shieldPlate.castShadow = true;

  const shieldRimGeo = new THREE.ExtrudeGeometry(shieldShape, {
    depth: 0.04,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.035,
    bevelSegments: 2,
  });
  shieldRimGeo.center();
  const shieldRim = new THREE.Mesh(shieldRimGeo, bronzeMat);
  shieldRim.scale.set(1.06, 1.05, 0.8);
  shieldRim.position.z = 0.01;

  const shieldBoss = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), coreMat);
  shieldBoss.scale.set(1, 1.25, 0.7);
  shieldBoss.position.set(0, 0.04, -0.06);
  shieldArm.add(shieldRim, shieldPlate, shieldBoss);
  warriorBody.add(shieldArm);

  // 4. Right Arm + Swept-Guard Beveled Greatsword
  const swordArm = new THREE.Group();
  swordArm.position.set(0.56, 0.62, -0.1);

  const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.28, 8), bronzeMat);
  hilt.rotation.x = Math.PI / 2;
  const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.075, 0), bronzeMat);
  pommel.position.z = 0.16;

  const guardShape = new THREE.Shape();
  guardShape.moveTo(-0.2, 0);
  guardShape.quadraticCurveTo(0, -0.06, 0.2, 0);
  guardShape.lineTo(0.16, 0.05);
  guardShape.quadraticCurveTo(0, 0.01, -0.16, 0.05);
  guardShape.closePath();
  const guardGeo = new THREE.ExtrudeGeometry(guardShape, {
    depth: 0.05,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.012,
    bevelSegments: 2,
  });
  guardGeo.center();
  guardGeo.rotateX(Math.PI / 2);
  const crossguard = new THREE.Mesh(guardGeo, bronzeMat);
  crossguard.position.z = -0.14;

  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(-0.07, 0);
  bladeShape.lineTo(0.07, 0);
  bladeShape.lineTo(0.045, 0.78);
  bladeShape.lineTo(0, 0.98);
  bladeShape.lineTo(-0.045, 0.78);
  bladeShape.closePath();
  const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
    depth: 0.026,
    bevelEnabled: true,
    bevelThickness: 0.014,
    bevelSize: 0.012,
    bevelSegments: 2,
  });
  bladeGeo.rotateX(-Math.PI / 2);
  const blade = new THREE.Mesh(bladeGeo, bladeMat);
  blade.position.set(0, 0.01, -0.16);
  blade.castShadow = true;

  swordArm.add(hilt, pommel, crossguard, blade);
  warriorBody.add(swordArm);

  group.add(warriorBody);

  // 5. Twin Crossbow / Sword-Wave Emitters (when Laser buff active)
  const laserWings = new THREE.Group();
  const barrelTipMat = new THREE.MeshPhysicalMaterial({
    color: 0xf4605c,
    emissive: 0xd9534f,
    emissiveIntensity: 1.75,
    roughness: 0.2,
    clearcoat: 1.0,
  });
  for (const side of [-1, 1]) {
    const mount = new THREE.Group();
    mount.position.set(side * 1.28, 0.42, -0.05);
    const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.34, 8), bronzeMat);
    housing.rotation.x = Math.PI / 2;
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.07, 0.48, 10), ironMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.02, -0.28);
    const muzzle = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.022, 8, 16), barrelTipMat);
    muzzle.position.set(0, 0.02, -0.5);
    mount.add(housing, barrel, muzzle);
    laserWings.add(mount);
  }
  laserWings.visible = false;
  group.add(laserWings);

  // 6. Active Guard Ward Shield Barrier (crisp runic arc crest instead of flat bubble dome)
  const guardMat = new THREE.MeshPhysicalMaterial({
    color: 0x93c5fd,
    emissive: 0x3b82f6,
    emissiveIntensity: 1.4,
    transparent: true,
    opacity: 0.42,
    roughness: 0.15,
    clearcoat: 1.0,
    side: THREE.DoubleSide,
  });
  const guardDome = new THREE.Mesh(
    new THREE.CylinderGeometry(1.58, 1.72, 0.78, 22, 1, true, Math.PI * 0.68, Math.PI * 0.64),
    guardMat
  );
  guardDome.scale.set(1.05, 1, 0.48);
  guardDome.position.set(0, 0.48, 0.28);
  guardDome.visible = false;
  group.add(guardDome);

  // 7. Arcane Parry Shield Arc
  const parryMat = new THREE.MeshStandardMaterial({
    color: 0xfde047,
    emissive: 0xe09f3e,
    emissiveIntensity: 2.2,
    transparent: true,
    opacity: 0.88,
    roughness: 0.15,
  });
  const parryArc = new THREE.Mesh(
    new THREE.TorusGeometry(1.74, 0.085, 8, 30, Math.PI * 0.72),
    parryMat
  );
  parryArc.rotation.x = Math.PI / 2;
  parryArc.rotation.z = Math.PI * 1.14;
  parryArc.position.set(0, 0.38, 0.35);
  parryArc.visible = false;
  group.add(parryArc);

  // 7b. Charge-Up Aura Ring + Active Sword-Strike Crescent (visible cue for click-to-catch & charge level)
  const chargeRingMat = new THREE.MeshBasicMaterial({
    color: 0xe09f3e,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const chargeRing = new THREE.Mesh(new THREE.RingGeometry(1.18, 1.42, 36), chargeRingMat);
  chargeRing.rotation.x = -Math.PI / 2;
  chargeRing.position.set(0, 0.16, 0);
  chargeRing.visible = false;
  group.add(chargeRing);

  const strikeArcMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 0.85,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const strikeArc = new THREE.Mesh(
    new THREE.RingGeometry(1.38, 1.86, 28, 1, Math.PI * 0.12, Math.PI * 0.76),
    strikeArcMat
  );
  strikeArc.rotation.x = -Math.PI / 2;
  strikeArc.position.set(0, 0.28, 0.08);
  strikeArc.visible = false;
  group.add(strikeArc);

  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity: 0.56,
    depthWrite: false,
  });
  const shadowMesh = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 1.3), shadowMat);
  shadowMesh.rotation.x = -Math.PI / 2;
  shadowMesh.position.y = 0.015;
  group.add(shadowMesh);

  return {
    group,
    coreMat,
    capeMat,
    bronzeMat,
    warriorBody,
    shieldArm,
    swordArm,
    guardDome,
    laserWings,
    parryArc,
    parryMat,
    chargeRing,
    chargeRingMat,
    strikeArc,
    strikeArcMat,
    shadowMesh,
  };
}

export interface BallAssembly {
  group: THREE.Group;
  gyroRing: THREE.Mesh;
  cage: THREE.Mesh;
  coreMat: THREE.MeshStandardMaterial;
}

/**
 * Relic Astrolabe Star-Core Sphere (faceted clearcoat gem inside crossed chamfered rings).
 */
export function createBallAssembly(shadowTex: THREE.CanvasTexture): BallAssembly {
  const group = new THREE.Group();

  const coreMat = new THREE.MeshPhysicalMaterial({
    color: 0xfef3c7,
    emissive: 0x5b9bd5,
    emissiveIntensity: 2.0,
    roughness: 0.12,
    metalness: 0.1,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
  });
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.18, 1), coreMat);
  core.position.y = 0.28;
  core.castShadow = true;
  group.add(core);

  const cageMat = new THREE.MeshPhysicalMaterial({
    color: 0xc29b5b,
    emissive: 0x5b9bd5,
    emissiveIntensity: 0.45,
    metalness: 0.9,
    roughness: 0.22,
  });
  const cage = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.024, 8, 22), cageMat);
  cage.position.y = 0.28;
  group.add(cage);

  const ringMat = new THREE.MeshPhysicalMaterial({
    color: 0xdce2ec,
    emissive: 0xe09f3e,
    emissiveIntensity: 0.3,
    metalness: 0.92,
    roughness: 0.2,
  });
  const gyroRing = new THREE.Mesh(new THREE.TorusGeometry(0.275, 0.026, 8, 24), ringMat);
  gyroRing.position.y = 0.28;
  gyroRing.rotation.x = Math.PI / 2;
  group.add(gyroRing);

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.62, 0.62),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.48, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.016;
  group.add(shadow);

  return { group, gyroRing, cage, coreMat };
}

/**
 * Chiseled Multi-Tiered Ashlar Runestones & Forged Bastion Blocks.
 */
export function createBrickAssembly(
  kind: BrickKind,
  colorHex: string,
  worldW: number,
  worldD: number,
  shadowTex: THREE.CanvasTexture,
  suite: MaterialSuite
): {
  group: THREE.Group;
  bodyMat: THREE.MeshStandardMaterial;
  coreMesh?: THREE.Mesh;
} {
  const group = new THREE.Group();
  const baseColor = new THREE.Color(colorHex);

  // Octagonal chamfered stone plinth silhouette
  const shape = new THREE.Shape();
  const hw = worldW * 0.48;
  const hd = worldD * 0.46;
  const c = 0.08;
  shape.moveTo(-hw + c, -hd);
  shape.lineTo(hw - c, -hd);
  shape.lineTo(hw, -hd + c);
  shape.lineTo(hw, hd - c);
  shape.lineTo(hw - c, hd);
  shape.lineTo(-hw + c, hd);
  shape.lineTo(-hw, hd - c);
  shape.lineTo(-hw, -hd + c);
  shape.closePath();

  const height = kind === 'steel' ? 0.56 : kind === 'armored' ? 0.48 : 0.36;
  const baseGeo = new THREE.ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: true,
    bevelThickness: 0.045,
    bevelSize: 0.04,
    bevelSegments: 3,
  });
  baseGeo.rotateX(-Math.PI / 2);

  const isMetal = kind === 'armored' || kind === 'steel';
  const texSet = isMetal ? suite.metal : suite.stone;

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: kind === 'steel' ? 0x3f4554 : baseColor,
    map: texSet.albedoMap,
    normalMap: texSet.normalMap,
    normalScale: new THREE.Vector2(isMetal ? 0.85 : 1.25, isMetal ? 0.85 : 1.25),
    roughnessMap: texSet.roughnessMap,
    roughness: isMetal ? 0.7 : 0.96, // Calibrated matte stone vs hammered metal
    metalness: isMetal ? 0.82 : 0.04,
    emissive: kind === 'steel' ? 0x000000 : baseColor,
    emissiveIntensity: kind === 'steel' ? 0 : 0.03,
  });

  const baseMesh = new THREE.Mesh(baseGeo, bodyMat);
  baseMesh.position.y = 0.04;
  baseMesh.castShadow = true;
  baseMesh.receiveShadow = true;
  group.add(baseMesh);

  let coreMesh: THREE.Mesh | undefined;

  if (kind === 'standard') {
    // Stepped dark slate crown + recessed carved diamond rune sigil
    const frameMat = new THREE.MeshStandardMaterial({
      color: 0x1b1e28,
      map: suite.stone.albedoMap,
      normalMap: suite.stone.normalMap,
      roughness: 0.9,
      metalness: 0.18,
    });
    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(worldW * 0.72, 0.05, worldD * 0.5),
      frameMat
    );
    frame.position.y = height + 0.065;

    const runeMat = new THREE.MeshPhysicalMaterial({
      color: baseColor,
      emissive: baseColor,
      emissiveIntensity: 0.72,
      roughness: 0.2,
      metalness: 0.1,
      clearcoat: 1.0,
    });
    const sigil = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), runeMat);
    sigil.scale.set(1.6, 0.35, 0.9);
    sigil.position.y = height + 0.095;
    group.add(frame, sigil);
  } else if (kind === 'armored') {
    const strapMat = makeForgedSteelMat(suite, 0x262b36);
    const strapH = new THREE.Mesh(new THREE.BoxGeometry(worldW * 0.88, 0.055, worldD * 0.24), strapMat);
    strapH.position.y = height + 0.065;
    const strapV = new THREE.Mesh(new THREE.BoxGeometry(worldW * 0.22, 0.055, worldD * 0.86), strapMat);
    strapV.position.y = height + 0.065;
    group.add(strapH, strapV);

    const rivetMat = makeForgedBronzeMat(suite, 0xb89054);
    const boltGeo = new THREE.SphereGeometry(0.05, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.55);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const bolt = new THREE.Mesh(boltGeo, rivetMat);
        bolt.position.set(sx * worldW * 0.34, height + 0.06, sz * worldD * 0.26);
        group.add(bolt);
      }
    }
  } else if (kind === 'explosive') {
    const collarMat = makeForgedSteelMat(suite, 0x2a2420);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.042, 8, 12), collarMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = height + 0.07;
    group.add(ring);

    const orbMat = new THREE.MeshPhysicalMaterial({
      color: 0xfde047,
      emissive: 0xea580c,
      emissiveIntensity: 2.0,
      roughness: 0.16,
      clearcoat: 1.0,
    });
    coreMesh = new THREE.Mesh(new THREE.IcosahedronGeometry(0.16, 0), orbMat);
    coreMesh.position.y = height + 0.16;
    group.add(coreMesh);
  } else if (kind === 'moving') {
    const finMat = makeForgedBronzeMat(suite, 0xb89054);
    const finShape = new THREE.Shape();
    finShape.moveTo(0, -worldD * 0.42);
    finShape.lineTo(0.14, 0);
    finShape.lineTo(0, worldD * 0.42);
    finShape.closePath();
    const finGeo = new THREE.ExtrudeGeometry(finShape, {
      depth: 0.12,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.02,
      bevelSegments: 2,
    });
    finGeo.rotateX(-Math.PI / 2);
    const finR = new THREE.Mesh(finGeo, finMat);
    finR.position.set(worldW * 0.42, height * 0.55, 0);
    const finL = new THREE.Mesh(finGeo, finMat);
    finL.scale.x = -1;
    finL.position.set(-worldW * 0.42, height * 0.55, 0);
    group.add(finL, finR);
  } else if (kind === 'steel') {
    const capMat = makeForgedSteelMat(suite, 0x2c313d);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(worldW * 0.66, 0.11, worldD * 0.58), capMat);
    cap.position.y = height + 0.08;
    const boss = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.14, 6), makeForgedBronzeMat(suite));
    boss.position.y = height + 0.14;
    group.add(cap, boss);
  }

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(worldW * 1.12, worldD * 1.16),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.46, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.014;
  group.add(shadow);

  return { group, bodyMat, coreMesh };
}

export interface EnemyAssembly {
  group: THREE.Group;
  bodyMat: THREE.MeshStandardMaterial;
  coreMesh: THREE.Mesh;
  coreMat: THREE.MeshStandardMaterial;
  wingL?: THREE.Group;
  wingR?: THREE.Group;
  haloRing?: THREE.Mesh;
  telegraphMat?: THREE.MeshStandardMaterial;
}

/**
 * Sculpted Gothic Monsters (Fluted stone gargoyles with curved Tube horns & bat wings,
 * armored obsidian wolf-knights with scythes, and robed lich priests with crooked rune staves).
 */
export function createEnemyAssembly(
  kind: EnemyKind,
  shadowTex: THREE.CanvasTexture,
  suite: MaterialSuite
): EnemyAssembly {
  const group = new THREE.Group();

  const stoneMat = new THREE.MeshStandardMaterial({
    color: kind === 'dasher' ? 0x2c3142 : kind === 'obelisk' ? 0x3b354f : 0x5c5750,
    map: suite.stone.albedoMap,
    normalMap: suite.stone.normalMap,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughnessMap: suite.stone.roughnessMap,
    roughness: 0.88,
    metalness: 0.12,
  });

  const bronzeMat = makeForgedBronzeMat(suite, 0xb89054);
  const cloakMat = makeVelvetClothMat(kind === 'obelisk' ? 0x3a205c : 0x6b2022, 0xa855f7);
  const coreMat = new THREE.MeshPhysicalMaterial({
    color: kind === 'obelisk' ? 0xc084fc : 0xf87171,
    emissive: kind === 'obelisk' ? 0x9333ea : 0xdc2626,
    emissiveIntensity: 1.85,
    roughness: 0.14,
    clearcoat: 1.0,
  });

  let coreMesh: THREE.Mesh;
  let wingL: THREE.Group | undefined;
  let wingR: THREE.Group | undefined;
  let haloRing: THREE.Mesh | undefined;

  if (kind === 'turret') {
    // Fluted Gothic Plinth
    const plinthPts = [
      new THREE.Vector2(0.01, 0),
      new THREE.Vector2(0.6, 0),
      new THREE.Vector2(0.56, 0.1),
      new THREE.Vector2(0.42, 0.22),
      new THREE.Vector2(0.48, 0.3),
    ];
    const plinth = new THREE.Mesh(new THREE.LatheGeometry(plinthPts, 10), stoneMat);
    plinth.castShadow = true;

    // Crouched Sculpted Gargoyle Torso + Bronze Rib Harness
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 0.56, 9), stoneMat);
    torso.scale.set(1.18, 1, 0.86);
    torso.position.set(0, 0.56, 0);
    torso.castShadow = true;

    const chestCollar = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.055, 8, 14), bronzeMat);
    chestCollar.rotation.x = Math.PI / 2.4;
    chestCollar.position.set(0, 0.72, 0.04);

    // Sculpted Horned Gargoyle Head + Curved Ram Horns
    const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.25, 0), stoneMat);
    head.scale.set(0.95, 1, 1.15);
    head.position.set(0, 0.96, 0.14);

    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), coreMat);
    eyeL.position.set(-0.1, 1.0, 0.36);
    const eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), coreMat);
    eyeR.position.set(0.1, 1.0, 0.36);

    const hornL = makeTubeHorn(
      [
        [-0.14, 1.06, 0.12],
        [-0.3, 1.24, 0.02],
        [-0.4, 1.2, -0.18],
        [-0.32, 1.06, -0.26],
      ],
      0.055,
      bronzeMat
    );
    const hornR = makeTubeHorn(
      [
        [0.14, 1.06, 0.12],
        [0.3, 1.24, 0.02],
        [0.4, 1.2, -0.18],
        [0.32, 1.06, -0.26],
      ],
      0.055,
      bronzeMat
    );

    // Flared Bronze Mortar Cannon Snout (LatheGeometry)
    const cannonPts = [
      new THREE.Vector2(0.08, 0),
      new THREE.Vector2(0.17, 0.06),
      new THREE.Vector2(0.13, 0.34),
      new THREE.Vector2(0.19, 0.46),
      new THREE.Vector2(0.12, 0.48),
    ];
    const cannonSnout = new THREE.Mesh(new THREE.LatheGeometry(cannonPts, 12), bronzeMat);
    cannonSnout.rotation.x = Math.PI / 2;
    cannonSnout.position.set(0, 0.58, 0.18);

    // Ribbed Membrane Bat Wings
    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 0);
    wingShape.quadraticCurveTo(0.32, 0.36, 0.72, 0.24);
    wingShape.quadraticCurveTo(0.54, -0.04, 0.58, -0.22);
    wingShape.quadraticCurveTo(0.34, -0.12, 0.22, -0.24);
    wingShape.quadraticCurveTo(0.08, -0.08, 0, -0.14);
    wingShape.closePath();
    const wingGeo = new THREE.ExtrudeGeometry(wingShape, {
      depth: 0.03,
      bevelEnabled: true,
      bevelThickness: 0.01,
      bevelSize: 0.01,
      bevelSegments: 2,
    });

    wingL = new THREE.Group();
    wingL.position.set(-0.28, 0.74, -0.12);
    const wMemL = new THREE.Mesh(wingGeo, cloakMat);
    wMemL.scale.x = -1;
    const wBoneL = makeTubeHorn(
      [
        [0, 0, 0.02],
        [-0.36, 0.26, 0.02],
        [-0.7, 0.22, 0.02],
      ],
      0.032,
      bronzeMat
    );
    wingL.add(wMemL, wBoneL);

    wingR = new THREE.Group();
    wingR.position.set(0.28, 0.74, -0.12);
    const wMemR = new THREE.Mesh(wingGeo, cloakMat);
    const wBoneR = makeTubeHorn(
      [
        [0, 0, 0.02],
        [0.36, 0.26, 0.02],
        [0.7, 0.22, 0.02],
      ],
      0.032,
      bronzeMat
    );
    wingR.add(wMemR, wBoneR);

    coreMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.15, 0), coreMat);
    coreMesh.position.set(0, 0.58, 0.66);

    group.add(plinth, torso, chestCollar, head, eyeL, eyeR, hornL, hornR, cannonSnout, wingL, wingR, coreMesh);
  } else if (kind === 'dasher') {
    // Sleek Sculpted Obsidian Wolf-Knight Charger
    const bodyShape = new THREE.Shape();
    bodyShape.moveTo(-0.42, 0.14);
    bodyShape.lineTo(0.36, 0.22);
    bodyShape.quadraticCurveTo(0.48, 0.04, 0.34, -0.14);
    bodyShape.lineTo(-0.36, -0.12);
    bodyShape.closePath();
    const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
      depth: 0.44,
      bevelEnabled: true,
      bevelThickness: 0.05,
      bevelSize: 0.04,
      bevelSegments: 2,
    });
    bodyGeo.center();
    bodyGeo.rotateY(Math.PI / 2);
    const body = new THREE.Mesh(bodyGeo, stoneMat);
    body.position.set(0, 0.48, 0);
    body.castShadow = true;

    const shoulderArmor = new THREE.Mesh(
      new THREE.SphereGeometry(0.34, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
      bronzeMat
    );
    shoulderArmor.scale.set(1.15, 0.8, 0.95);
    shoulderArmor.position.set(0, 0.54, 0.22);

    // Sculpted Armored Wolf Head + Curved Ears + Glowing Eyes
    const skullHelm = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.6, 6), stoneMat);
    skullHelm.rotation.x = Math.PI / 2.1;
    skullHelm.position.set(0, 0.7, 0.62);

    const earL = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.28, 4), bronzeMat);
    earL.position.set(-0.16, 0.9, 0.45);
    earL.rotation.z = 0.3;
    const earR = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.28, 4), bronzeMat);
    earR.position.set(0.16, 0.9, 0.45);
    earR.rotation.z = -0.3;

    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), coreMat);
    eyeL.position.set(-0.09, 0.72, 0.6);
    const eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), coreMat);
    eyeR.position.set(0.09, 0.72, 0.6);

    for (let s = 0; s < 3; s++) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.26, 5), bronzeMat);
      spike.position.set(0, 0.82 - s * 0.04, 0.16 - s * 0.22);
      spike.rotation.x = -0.4;
      group.add(spike);
    }

    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.52, 5), cloakMat);
    tail.rotation.x = -Math.PI / 2.4;
    tail.position.set(0, 0.54, -0.58);

    const legGeo = new THREE.CylinderGeometry(0.075, 0.095, 0.4, 7);
    const fL = new THREE.Mesh(legGeo, stoneMat);
    fL.position.set(-0.28, 0.2, 0.28);
    const fR = new THREE.Mesh(legGeo, stoneMat);
    fR.position.set(0.28, 0.2, 0.28);
    const bL = new THREE.Mesh(legGeo, stoneMat);
    bL.position.set(-0.26, 0.2, -0.26);
    const bR = new THREE.Mesh(legGeo, stoneMat);
    bR.position.set(0.26, 0.2, -0.26);

    // Curved Crescent Scythe Blades
    const scytheShape = new THREE.Shape();
    scytheShape.moveTo(0, 0);
    scytheShape.quadraticCurveTo(0.22, 0.18, 0.52, -0.06);
    scytheShape.quadraticCurveTo(0.24, 0.06, 0, -0.08);
    scytheShape.closePath();
    const scytheGeo = new THREE.ExtrudeGeometry(scytheShape, {
      depth: 0.03,
      bevelEnabled: true,
      bevelThickness: 0.01,
      bevelSize: 0.01,
      bevelSegments: 2,
    });
    scytheGeo.rotateY(Math.PI / 2);

    wingL = new THREE.Group();
    wingL.position.set(-0.4, 0.48, 0.22);
    wingL.add(new THREE.Mesh(scytheGeo, bronzeMat));

    wingR = new THREE.Group();
    wingR.position.set(0.4, 0.48, 0.22);
    wingR.add(new THREE.Mesh(scytheGeo, bronzeMat));

    coreMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.15, 0), coreMat);
    coreMesh.position.set(0, 0.84, 0.14);

    group.add(
      body,
      shoulderArmor,
      skullHelm,
      earL,
      earR,
      eyeL,
      eyeR,
      tail,
      fL,
      fR,
      bL,
      bR,
      wingL,
      wingR,
      coreMesh
    );
  } else {
    // Floating Hooded Rune Lich / High Priest (Lathe fluted robes + crooked rune staff + astrolabe)
    const robePts = [
      new THREE.Vector2(0.01, 0.0),
      new THREE.Vector2(0.48, 0.04),
      new THREE.Vector2(0.36, 0.35),
      new THREE.Vector2(0.26, 0.72),
      new THREE.Vector2(0.31, 0.92),
      new THREE.Vector2(0.14, 0.96),
    ];
    const robe = new THREE.Mesh(new THREE.LatheGeometry(robePts, 12), cloakMat);
    robe.position.y = 0.08;
    robe.castShadow = true;

    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.06, 8, 16), bronzeMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.96;

    const hoodPts = [
      new THREE.Vector2(0.26, 0),
      new THREE.Vector2(0.28, 0.18),
      new THREE.Vector2(0.18, 0.36),
      new THREE.Vector2(0.02, 0.48),
    ];
    const hood = new THREE.Mesh(new THREE.LatheGeometry(hoodPts, 10), cloakMat);
    hood.position.set(0, 1.0, 0);

    const skullMask = new THREE.Mesh(new THREE.DodecahedronGeometry(0.15, 0), stoneMat);
    skullMask.position.set(0, 1.14, 0.12);

    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), coreMat);
    eyeL.position.set(-0.06, 1.16, 0.25);
    const eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), coreMat);
    eyeR.position.set(0.06, 1.16, 0.25);

    const staff = makeTubeHorn(
      [
        [0.46, 0.18, 0.12],
        [0.46, 0.95, 0.12],
        [0.54, 1.24, 0.16],
        [0.42, 1.38, 0.12],
      ],
      0.036,
      bronzeMat
    );
    coreMesh = new THREE.Mesh(new THREE.IcosahedronGeometry(0.17, 0), coreMat);
    coreMesh.position.set(0.45, 1.24, 0.12);

    haloRing = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.036, 8, 26), bronzeMat);
    haloRing.position.set(0, 0.92, -0.05);

    const lowerRing = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.028, 8, 24), coreMat);
    lowerRing.rotation.x = Math.PI / 2;
    lowerRing.position.y = 0.2;

    group.add(robe, collar, hood, skullMask, eyeL, eyeR, staff, coreMesh, haloRing, lowerRing);
  }

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.55, 1.55),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.5, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.015;
  group.add(shadow);

  return { group, bodyMat: stoneMat, coreMesh, coreMat, wingL, wingR, haloRing };
}

/**
 * Artisanal 3D Power-Up Artifacts (Lathe Roast Chicken Drumstick, Astrolabe Pearls, Crossbow, Buckler, Emerald Chalice).
 */
export function createPowerUpArtifact(
  kind: PowerUpKind,
  shadowTex: THREE.CanvasTexture
): THREE.Group {
  const root = new THREE.Group();
  const artifact = new THREE.Group();
  artifact.position.y = 0.42;

  const bronzeMat = new THREE.MeshPhysicalMaterial({
    color: 0xc9a875,
    metalness: 0.9,
    roughness: 0.24,
    anisotropy: 0.5,
  });

  if (kind === 'multiball') {
    const glowMat = new THREE.MeshPhysicalMaterial({
      color: 0x60a5fa,
      emissive: 0x3b82f6,
      emissiveIntensity: 1.45,
      roughness: 0.14,
      clearcoat: 1.0,
    });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.038, 10, 26), bronzeMat);
    ring.rotation.x = Math.PI / 3;
    artifact.add(ring);
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3;
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 14), glowMat);
      orb.position.set(Math.cos(a) * 0.22, Math.sin(a) * 0.12, Math.sin(a) * 0.22);
      artifact.add(orb);
    }
  } else if (kind === 'laser') {
    const redGlow = new THREE.MeshPhysicalMaterial({
      color: 0xf87171,
      emissive: 0xd9534f,
      emissiveIntensity: 1.55,
      roughness: 0.16,
      clearcoat: 1.0,
    });
    const stock = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 0.46, 8), bronzeMat);
    stock.rotation.x = Math.PI / 2;
    const bowCurve = makeTubeHorn(
      [
        [-0.32, 0.04, -0.05],
        [-0.14, 0.04, -0.22],
        [0.14, 0.04, -0.22],
        [0.32, 0.04, -0.05],
      ],
      0.035,
      bronzeMat
    );
    const bolt = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.34, 6), redGlow);
    bolt.rotation.x = -Math.PI / 2;
    bolt.position.set(0, 0.08, -0.18);
    artifact.add(stock, bowCurve, bolt);
  } else if (kind === 'wide') {
    // Organic Lathe-sculpted Honey-Glazed Roast Chicken Drumstick + Butcher Twine + Knuckle Bone
    const roastMat = new THREE.MeshPhysicalMaterial({
      color: 0xb8581c,
      emissive: 0x6b2c06,
      emissiveIntensity: 0.35,
      roughness: 0.38,
      metalness: 0.04,
      clearcoat: 0.55, // Crispy basted honey glaze
      clearcoatRoughness: 0.25,
    });
    const twineMat = new THREE.MeshStandardMaterial({
      color: 0xe6d5b8,
      roughness: 0.92,
      metalness: 0.0,
    });
    const boneMat = new THREE.MeshStandardMaterial({
      color: 0xf6f0e4,
      roughness: 0.48,
      metalness: 0.04,
    });

    const drumPts = [
      new THREE.Vector2(0.01, -0.32),
      new THREE.Vector2(0.18, -0.28),
      new THREE.Vector2(0.26, -0.14),
      new THREE.Vector2(0.24, 0.04),
      new THREE.Vector2(0.15, 0.18),
      new THREE.Vector2(0.085, 0.28),
      new THREE.Vector2(0.02, 0.3),
    ];
    const drumGeo = new THREE.LatheGeometry(drumPts, 16);
    drumGeo.rotateZ(-Math.PI / 2);
    const meat = new THREE.Mesh(drumGeo, roastMat);
    meat.position.set(-0.04, 0.02, 0);

    const twine = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.02, 8, 16), twineMat);
    twine.rotation.y = Math.PI / 2;
    twine.position.set(0.23, 0.02, 0);

    const boneStick = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.056, 0.26, 10), boneMat);
    boneStick.rotation.z = Math.PI / 2;
    boneStick.position.set(0.35, 0.02, 0);

    const knuckleA = new THREE.Mesh(new THREE.SphereGeometry(0.062, 10, 10), boneMat);
    knuckleA.position.set(0.47, 0.055, 0.038);
    const knuckleB = new THREE.Mesh(new THREE.SphereGeometry(0.062, 10, 10), boneMat);
    knuckleB.position.set(0.47, -0.02, -0.038);

    artifact.add(meat, twine, boneStick, knuckleA, knuckleB);
  } else if (kind === 'shield') {
    const plumGlow = new THREE.MeshPhysicalMaterial({
      color: 0xa78bfa,
      emissive: 0x8b5cf6,
      emissiveIntensity: 1.55,
      roughness: 0.16,
      clearcoat: 1.0,
    });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.3, 0.1, 8), bronzeMat);
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2),
      plumGlow
    );
    dome.position.y = 0.05;
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.028, 8, 22), plumGlow);
    collar.rotation.x = Math.PI / 2;
    artifact.add(base, dome, collar);
  } else {
    const emeraldGlow = new THREE.MeshPhysicalMaterial({
      color: 0x52c498,
      emissive: 0x3b9c76,
      emissiveIntensity: 1.6,
      roughness: 0.12,
      clearcoat: 1.0,
    });
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), emeraldGlow);
    const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.028, 8, 22), bronzeMat);
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.028, 8, 22), bronzeMat);
    ring2.rotation.y = Math.PI / 2;
    artifact.add(crystal, ring1, ring2);
  }

  root.add(artifact);
  root.userData.spinner = artifact;

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.7, 0.7),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.45, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.015;
  root.add(shadow);

  return root;
}

export interface BossAssembly {
  group: THREE.Group;
  hullMat: THREE.MeshStandardMaterial;
  coreGroup: THREE.Group;
  coreMat: THREE.MeshStandardMaterial;
  muzzleLeft: THREE.Mesh;
  muzzleRight: THREE.Mesh;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
}

/**
 * Towering Sculpted Abyssal Titan Colossus Boss (fluted waist bastion, tasset plates,
 * swept TubeGeometry horns, crown helm, dome pauldrons, Lathe siege cannons & astrolabe reactor).
 */
export function createBossAssembly(
  shadowTex: THREE.CanvasTexture,
  suite: MaterialSuite
): BossAssembly {
  const group = new THREE.Group();

  const hullMat = new THREE.MeshStandardMaterial({
    color: 0x333747,
    map: suite.stone.albedoMap,
    normalMap: suite.stone.normalMap,
    normalScale: new THREE.Vector2(1.2, 1.2),
    roughnessMap: suite.stone.roughnessMap,
    roughness: 0.84,
    metalness: 0.24,
  });
  const bronzeMat = makeForgedBronzeMat(suite, 0xc29758);
  const steelMat = makeForgedSteelMat(suite, 0x4b5264);
  const capeMat = makeVelvetClothMat(0x6e1f21, 0xd97757);
  const coreMat = new THREE.MeshPhysicalMaterial({
    color: 0xf4b653,
    emissive: 0xe09f3e,
    emissiveIntensity: 2.0,
    roughness: 0.12,
    clearcoat: 1.0,
  });
  const emitterMat = new THREE.MeshPhysicalMaterial({
    color: 0xf87171,
    emissive: 0xd9534f,
    emissiveIntensity: 1.85,
    roughness: 0.16,
    clearcoat: 1.0,
  });

  // 1. Stepped Lathe Waist Bastion & Tasset Armor Plates
  const waistPts = [
    new THREE.Vector2(0.01, 0),
    new THREE.Vector2(1.52, 0),
    new THREE.Vector2(1.42, 0.18),
    new THREE.Vector2(1.18, 0.36),
    new THREE.Vector2(1.24, 0.56),
  ];
  const waist = new THREE.Mesh(new THREE.LatheGeometry(waistPts, 10), hullMat);
  waist.castShadow = true;
  group.add(waist);

  // 2. Sculpted V-Tapered Heavy Cuirass
  const chestShape = new THREE.Shape();
  chestShape.moveTo(-0.98, -0.45);
  chestShape.lineTo(0.98, -0.45);
  chestShape.lineTo(1.28, 0.42);
  chestShape.lineTo(0, 0.55);
  chestShape.lineTo(-1.28, 0.42);
  chestShape.closePath();
  const chestGeo = new THREE.ExtrudeGeometry(chestShape, {
    depth: 1.08,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.07,
    bevelSegments: 3,
  });
  chestGeo.center();
  const chest = new THREE.Mesh(chestGeo, hullMat);
  chest.position.set(0, 1.02, 0);
  chest.castShadow = true;
  group.add(chest);

  const beltTrim = new THREE.Mesh(new THREE.CylinderGeometry(1.26, 1.32, 0.18, 10), bronzeMat);
  beltTrim.scale.set(1.06, 1, 0.65);
  beltTrim.position.set(0, 0.58, 0);
  group.add(beltTrim);

  // Notched Warlord Banner Mantle
  const mantleShape = new THREE.Shape();
  mantleShape.moveTo(-1.02, 0.52);
  mantleShape.lineTo(1.02, 0.52);
  mantleShape.lineTo(1.18, -0.58);
  mantleShape.lineTo(0.45, -0.46);
  mantleShape.lineTo(0, -0.66);
  mantleShape.lineTo(-0.45, -0.46);
  mantleShape.lineTo(-1.18, -0.58);
  mantleShape.closePath();
  const mantleGeo = new THREE.ExtrudeGeometry(mantleShape, {
    depth: 0.08,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.02,
    bevelSegments: 2,
  });
  const mantle = new THREE.Mesh(mantleGeo, capeMat);
  mantle.position.set(0, 0.94, -0.66);
  mantle.rotation.x = -0.16;
  group.add(mantle);

  // 3. Domed Multi-Tiered Spiked Shoulder Pauldrons
  const pauldronGeo = new THREE.SphereGeometry(0.68, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58);
  for (const side of [-1, 1]) {
    const pauldron = new THREE.Mesh(pauldronGeo, bronzeMat);
    pauldron.scale.set(1.12, 0.85, 1.02);
    pauldron.position.set(side * 1.54, 1.24, 0);
    pauldron.rotation.z = -side * 0.28;
    pauldron.castShadow = true;

    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.06, 8, 18), steelMat);
    rim.rotation.x = Math.PI / 2;
    rim.rotation.y = side * 0.28;
    rim.position.set(side * 1.54, 1.22, 0);

    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.58, 6), bronzeMat);
    spike.position.set(side * 1.7, 1.76, 0);
    spike.rotation.z = -side * 0.25;
    group.add(pauldron, rim, spike);
  }

  // 4. Titan Crown Helm + Swept TubeGeometry Horns
  const helmPts = [
    new THREE.Vector2(0.01, 0),
    new THREE.Vector2(0.42, 0.08),
    new THREE.Vector2(0.46, 0.34),
    new THREE.Vector2(0.4, 0.62),
    new THREE.Vector2(0.18, 0.76),
    new THREE.Vector2(0.0, 0.8),
  ];
  const helm = new THREE.Mesh(new THREE.LatheGeometry(helmPts, 12), steelMat);
  helm.position.set(0, 1.38, 0.08);
  helm.castShadow = true;

  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.44, 0.16, 8), bronzeMat);
  crown.position.set(0, 1.98, 0.08);

  const visor = new THREE.Mesh(
    new THREE.CylinderGeometry(0.47, 0.47, 0.11, 10, 1, false, -0.75, 1.5),
    emitterMat
  );
  visor.position.set(0, 1.72, 0.1);

  const hornL = makeTubeHorn(
    [
      [-0.36, 1.9, 0.08],
      [-0.78, 2.28, 0.02],
      [-0.98, 2.52, -0.18],
      [-0.82, 2.66, -0.32],
    ],
    0.11,
    bronzeMat
  );
  const hornR = makeTubeHorn(
    [
      [0.36, 1.9, 0.08],
      [0.78, 2.28, 0.02],
      [0.98, 2.52, -0.18],
      [0.82, 2.66, -0.32],
    ],
    0.11,
    bronzeMat
  );
  group.add(helm, crown, visor, hornL, hornR);

  // 5. Articulated Siege Gauntlet Cannon Arms (Lathe Barrels)
  const barrelPts = [
    new THREE.Vector2(0.14, 0),
    new THREE.Vector2(0.24, 0.1),
    new THREE.Vector2(0.19, 0.56),
    new THREE.Vector2(0.27, 0.72),
    new THREE.Vector2(0.18, 0.76),
  ];
  const barrelGeo = new THREE.LatheGeometry(barrelPts, 12);

  const leftArm = new THREE.Group();
  leftArm.position.set(-1.68, 0.88, 0.18);
  const armBlockL = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.86, 8), steelMat);
  armBlockL.rotation.x = Math.PI / 2;
  armBlockL.position.set(0, -0.1, 0.3);
  const barrelL = new THREE.Mesh(barrelGeo, bronzeMat);
  barrelL.rotation.x = Math.PI / 2;
  barrelL.position.set(0, -0.1, 0.44);
  const muzzleLeft = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.05, 8, 18), emitterMat);
  muzzleLeft.position.set(0, -0.1, 1.18);
  leftArm.add(armBlockL, barrelL, muzzleLeft);

  const rightArm = new THREE.Group();
  rightArm.position.set(1.68, 0.88, 0.18);
  const armBlockR = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.86, 8), steelMat);
  armBlockR.rotation.x = Math.PI / 2;
  armBlockR.position.set(0, -0.1, 0.3);
  const barrelR = new THREE.Mesh(barrelGeo, bronzeMat);
  barrelR.rotation.x = Math.PI / 2;
  barrelR.position.set(0, -0.1, 0.44);
  const muzzleRight = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.05, 8, 18), emitterMat);
  muzzleRight.position.set(0, -0.1, 1.18);
  rightArm.add(armBlockR, barrelR, muzzleRight);
  group.add(leftArm, rightArm);

  // 6. Exposed Astrolabe Chest Reactor Core
  const coreGroup = new THREE.Group();
  coreGroup.position.set(0, 1.02, 0.66);
  const coreCrystal = new THREE.Mesh(new THREE.IcosahedronGeometry(0.34, 0), coreMat);
  const containmentRing = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.048, 8, 26), bronzeMat);
  const verticalRing = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.036, 8, 26), emitterMat);
  verticalRing.rotation.y = Math.PI / 2;
  coreGroup.add(coreCrystal, containmentRing, verticalRing);
  group.add(coreGroup);

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(5.6, 2.4),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.56, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.015;
  group.add(shadow);

  return { group, hullMat, coreGroup, coreMat, muzzleLeft, muzzleRight, leftArm, rightArm };
}
