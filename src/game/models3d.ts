import * as THREE from 'three';
import { ARENA_HEIGHT, ARENA_TOP_RAIL, ARENA_WIDTH } from './constants';
import { BrickKind, EnemyKind, PowerUpKind } from './types';

export const WORLD_SCALE = 0.0172;
export const ARENA_CENTER_X = ARENA_WIDTH * 0.5;
export const ARENA_CENTER_Y = (ARENA_TOP_RAIL + ARENA_HEIGHT) * 0.5;

export function toWorldX(logicalX: number): number {
  return (logicalX - ARENA_CENTER_X) * WORLD_SCALE;
}

export function toWorldZ(logicalY: number): number {
  return (logicalY - ARENA_CENTER_Y) * WORLD_SCALE;
}

/**
 * Injects cold-press watercolor paper tooth, pigment quantization, and pen-and-ink
 * diagonal cross-hatching into Three.js MeshToonMaterial so surfaces read like
 * hand-drawn illustration rather than smooth plastic.
 */
export function applyHandDrawnToonShader<T extends THREE.MeshToonMaterial>(mat: T): T {
  mat.customProgramCacheKey = () => 'hand-drawn-ink-toon-v3';
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <dithering_fragment>',
      `
      #include <dithering_fragment>
      float hdNoise = fract(sin(dot(floor(gl_FragCoord.xy * 0.75), vec2(12.9898, 78.233))) * 43758.5453);
      float hdLum = dot(gl_FragColor.rgb, vec3(0.299, 0.587, 0.114));
      float hdHatchA = smoothstep(0.35, 0.78, sin((gl_FragCoord.x + gl_FragCoord.y) * 0.52));
      float hdHatchZone = smoothstep(0.05, 0.12, hdLum) * (1.0 - smoothstep(0.28, 0.48, hdLum));
      float hdInkShade = 1.0 - hdHatchZone * 0.22 * (1.0 - hdHatchA);
      float hdQLum = floor(hdLum * 16.0 + 0.5) / 16.0;
      float hdLumScale = hdLum > 0.002 ? mix(1.0, hdQLum / hdLum, 0.72) : 1.0;
      gl_FragColor.rgb = gl_FragColor.rgb * hdLumScale * hdInkShade + (hdNoise - 0.5) * 0.024 * smoothstep(0.04, 0.18, hdLum);
      `
    );
  };
  return mat;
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
  toonRamp: THREE.DataTexture;
  inkOutlineMat: THREE.MeshBasicMaterial;
  inkLineMat: THREE.LineBasicMaterial;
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
 * Crisp 3-step watercolor wash ramp for strong comic lighting separation without plastic gradients.
 */
function createToonGradientMap(): THREE.DataTexture {
  const levels = [64, 152, 255];
  const data = new Uint8Array(levels.length * 4);
  for (let i = 0; i < levels.length; i++) {
    const v = levels[i];
    data[i * 4] = v;
    data[i * 4 + 1] = v;
    data[i * 4 + 2] = v;
    data[i * 4 + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, levels.length, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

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

/**
 * Hand-painted stone gouache texture with ink cross-hatching and carved vein cracks.
 */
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

  aCtx.fillStyle = '#ebe4d6';
  aCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#848484';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#efefef';
  rCtx.fillRect(0, 0, size, size);

  const rand = makePrng(2026);

  // Hand-painted gouache brush dabs
  for (let i = 0; i < 420; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const w = 16 + rand() * 44;
    const h = 8 + rand() * 20;
    const ang = (rand() - 0.5) * 0.6;
    const darker = rand() < 0.58;
    aCtx.save();
    aCtx.translate(x, y);
    aCtx.rotate(ang);
    aCtx.fillStyle = darker ? 'rgba(64, 54, 46, 0.24)' : 'rgba(255, 248, 230, 0.26)';
    aCtx.fillRect(-w * 0.5, -h * 0.5, w, h);
    aCtx.restore();

    hCtx.fillStyle = darker ? 'rgba(65, 65, 65, 0.18)' : 'rgba(198, 198, 198, 0.16)';
    hCtx.fillRect(x - w * 0.3, y - h * 0.3, w * 0.6, h * 0.6);
  }

  // Pen & ink cross-hatching strokes for illustrated storybook texture
  for (let i = 0; i < 680; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 10 + rand() * 24;
    const angle = (rand() < 0.5 ? -0.45 : 0.65) + (rand() - 0.5) * 0.18;
    const dx = Math.cos(angle) * len;
    const dy = Math.sin(angle) * len;

    aCtx.strokeStyle = rand() < 0.76 ? 'rgba(18, 14, 16, 0.36)' : 'rgba(255, 246, 224, 0.30)';
    aCtx.lineWidth = 1.4 + rand() * 1.0;
    aCtx.beginPath();
    aCtx.moveTo(x, y);
    aCtx.lineTo(x + dx, y + dy);
    aCtx.stroke();

    hCtx.strokeStyle = 'rgba(42, 42, 42, 0.26)';
    hCtx.lineWidth = 1.3;
    hCtx.beginPath();
    hCtx.moveTo(x, y);
    hCtx.lineTo(x + dx, y + dy);
    hCtx.stroke();
  }

  // Hand-inked deep fracture lines
  for (let i = 0; i < 32; i++) {
    let x = rand() * size;
    let y = rand() * size;
    aCtx.strokeStyle = 'rgba(16, 12, 14, 0.68)';
    aCtx.lineWidth = 2.0;
    hCtx.strokeStyle = 'rgba(15, 15, 15, 0.6)';
    hCtx.lineWidth = 2.0;
    aCtx.beginPath();
    hCtx.beginPath();
    aCtx.moveTo(x, y);
    hCtx.moveTo(x, y);
    for (let seg = 0; seg < 5; seg++) {
      x += (rand() - 0.5) * 38;
      y += (rand() - 0.5) * 38;
      aCtx.lineTo(x, y);
      hCtx.lineTo(x, y);
    }
    aCtx.stroke();
    hCtx.stroke();
  }

  return {
    albedoMap: finalizeTexture(albedo, true, maxAnisotropy),
    normalMap: heightCanvasToNormalTexture(height, 1.5, maxAnisotropy),
    roughnessMap: finalizeTexture(rough, false, maxAnisotropy),
  };
}

/**
 * Hand-inked brushed armor & hammered bronze paint texture.
 */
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

  aCtx.fillStyle = '#efe7d6';
  aCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#a0a0a0';
  rCtx.fillRect(0, 0, size, size);

  const rand = makePrng(9001);

  // Bold graphic ink hatching + bright chalk highlight streaks
  for (let i = 0; i < 740; i++) {
    const y = rand() * size;
    const x = rand() * size;
    const w = 14 + rand() * 58;
    const bright = rand() < 0.35;
    aCtx.fillStyle = bright ? 'rgba(255,252,240,0.34)' : 'rgba(18,16,22,0.28)';
    aCtx.fillRect(x, y, w, 1.8);
    hCtx.fillStyle = bright ? 'rgba(175,175,175,0.18)' : 'rgba(85,85,85,0.18)';
    hCtx.fillRect(x, y, w, 1.4);
  }

  // Hand-drawn comic battle nicks & ink cross-marks
  for (let i = 0; i < 110; i++) {
    const x1 = rand() * size;
    const y1 = rand() * size;
    const ang = rand() * Math.PI * 2;
    const len = 10 + rand() * 28;
    aCtx.strokeStyle = 'rgba(16, 13, 18, 0.55)';
    aCtx.lineWidth = 1.9;
    aCtx.beginPath();
    aCtx.moveTo(x1, y1);
    aCtx.lineTo(x1 + Math.cos(ang) * len, y1 + Math.sin(ang) * len);
    aCtx.stroke();
  }

  return {
    albedoMap: finalizeTexture(albedo, true, maxAnisotropy),
    normalMap: heightCanvasToNormalTexture(height, 1.1, maxAnisotropy),
    roughnessMap: finalizeTexture(rough, false, maxAnisotropy),
  };
}

/**
 * Hand-painted illustrated sandstone & charcoal-ink courtyard flagstones with bold ink outlines.
 */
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

  ctx.fillStyle = '#0c0b0e';
  ctx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#202020';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#dcdcdc';
  rCtx.fillRect(0, 0, size, size);

  const rand = makePrng(4242);
  const rowH = 64;
  const colW = 128;

  for (let row = 0; row < size / rowH; row++) {
    const y = row * rowH;
    const xOffset = (row % 2) * (colW * 0.5);
    for (let col = -1; col <= size / colW; col++) {
      const x = col * colW + xOffset;
      const baseV = 34 + Math.floor(rand() * 6);

      // Calm low-contrast slate stone courtyard so moving projectiles & fighters pop immediately
      ctx.fillStyle = `rgb(${baseV + 2}, ${baseV + 2}, ${baseV + 5})`;
      ctx.fillRect(x + 2, y + 2, colW - 4, rowH - 4);

      // Gentle watercolor stone wash
      ctx.fillStyle = rand() < 0.5 ? 'rgba(84, 78, 72, 0.07)' : 'rgba(16, 16, 22, 0.10)';
      ctx.fillRect(x + 8 + rand() * 24, y + 8 + rand() * 16, colW * 0.55, rowH * 0.45);

      // Soft mortar seam (prevents busy grid noise behind small balls/bullets)
      ctx.strokeStyle = 'rgba(14, 13, 18, 0.44)';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(x + 2, y + 2, colW - 4, rowH - 4);

      // Whisper-subtle highlight edge
      ctx.strokeStyle = 'rgba(205, 186, 154, 0.045)';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(x + 6, y + rowH - 6);
      ctx.lineTo(x + 6, y + 6);
      ctx.lineTo(x + colW - 6, y + 6);
      ctx.stroke();

      // Minimalist ink hatch detail
      ctx.strokeStyle = 'rgba(8, 7, 10, 0.14)';
      ctx.lineWidth = 1.0;
      for (let h = 0; h < 3; h++) {
        ctx.beginPath();
        ctx.moveTo(x + 8 + h * 6, y + rowH - 5);
        ctx.lineTo(x + 5, y + rowH - 8 - h * 6);
        ctx.stroke();
      }

      hCtx.fillStyle = '#9c9c9c';
      hCtx.fillRect(x + 5, y + 5, colW - 10, rowH - 10);
      hCtx.strokeStyle = '#4a4a4a';
      hCtx.lineWidth = 4;
      hCtx.strokeRect(x + 3, y + 3, colW - 6, rowH - 6);
    }
  }

  return {
    albedoMap: finalizeTexture(albedo, true, maxAnisotropy, 6, 5),
    normalMap: heightCanvasToNormalTexture(height, 1.8, maxAnisotropy, 6, 5),
    roughnessMap: finalizeTexture(rough, false, maxAnisotropy, 6, 5),
  };
}

export function createMaterialSuite(maxAnisotropy: number): MaterialSuite {
  const toonRamp = createToonGradientMap();
  const inkOutlineMat = new THREE.MeshBasicMaterial({
    color: 0x09080b,
    side: THREE.BackSide,
  });
  inkOutlineMat.userData.shared = true;

  const inkLineMat = new THREE.LineBasicMaterial({
    color: 0x09080b,
    transparent: true,
    opacity: 0.85,
  });
  inkLineMat.userData.shared = true;

  return {
    stone: createCarvedStoneSet(maxAnisotropy),
    metal: createForgedMetalSet(maxAnisotropy),
    deck: createBasaltCourtyardSet(maxAnisotropy),
    toonRamp,
    inkOutlineMat,
    inkLineMat,
  };
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(8, 6, 10, 0.82)');
  grad.addColorStop(0.6, 'rgba(8, 6, 10, 0.36)');
  grad.addColorStop(1, 'rgba(8, 6, 10, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Adds a bold comic/hand-drawn black ink hull outline around a mesh.
 */
export function addInkOutline(
  mesh: THREE.Mesh,
  outlineMat: THREE.Material,
  scale = 1.065
): THREE.Mesh {
  const shell = new THREE.Mesh(mesh.geometry, outlineMat);
  shell.userData.sharedGeo = true;
  shell.scale.setScalar(scale);
  mesh.add(shell);
  return shell;
}

/**
 * Adds crisp hand-inked crease line strokes along sharp edges of sculpted props.
 */
export function addInkEdges(
  mesh: THREE.Mesh,
  lineMat: THREE.LineBasicMaterial,
  thresholdAngle = 32
): THREE.LineSegments {
  const edges = new THREE.EdgesGeometry(mesh.geometry, thresholdAngle);
  const segs = new THREE.LineSegments(edges, lineMat);
  mesh.add(segs);
  return segs;
}

function makeToonBronzeMat(suite: MaterialSuite, tint = 0xc99a54): THREE.MeshToonMaterial {
  return applyHandDrawnToonShader(
    new THREE.MeshToonMaterial({
      color: tint,
      map: suite.metal.albedoMap,
      gradientMap: suite.toonRamp,
    })
  );
}

function makeToonSteelMat(suite: MaterialSuite, tint = 0x5c667a): THREE.MeshToonMaterial {
  return applyHandDrawnToonShader(
    new THREE.MeshToonMaterial({
      color: tint,
      map: suite.metal.albedoMap,
      gradientMap: suite.toonRamp,
    })
  );
}

function makeToonClothMat(suite: MaterialSuite, tint: number): THREE.MeshToonMaterial {
  return applyHandDrawnToonShader(
    new THREE.MeshToonMaterial({
      color: tint,
      map: suite.stone.albedoMap,
      gradientMap: suite.toonRamp,
    })
  );
}

function makeTubeHorn(
  points: Array<[number, number, number]>,
  radius: number,
  mat: THREE.Material,
  outlineMat?: THREE.Material
): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
  const geo = new THREE.TubeGeometry(curve, 14, radius, 7, false);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  if (outlineMat) {
    addInkOutline(mesh, outlineMat, 1.12);
  }
  return mesh;
}

export interface PaddleAssembly {
  group: THREE.Group;
  barrierGroup: THREE.Group;
  strikePivot: THREE.Group;
  coreMat: THREE.MeshToonMaterial;
  capeMat: THREE.MeshToonMaterial;
  bronzeMat: THREE.MeshToonMaterial;
  warriorBody: THREE.Group;
  torso: THREE.Mesh;
  legL: THREE.Mesh;
  legR: THREE.Mesh;
  cape: THREE.Mesh;
  helm: THREE.Mesh;
  shieldArm: THREE.Group;
  swordArm: THREE.Group;
  guardDome: THREE.Mesh;
  laserWings: THREE.Group;
  parryArc: THREE.Mesh;
  parryMat: THREE.MeshBasicMaterial;
  chargeRing: THREE.Mesh;
  chargeRingMat: THREE.MeshBasicMaterial;
  strikeArc: THREE.Mesh;
  strikeArcMat: THREE.MeshBasicMaterial;
  heroGroundRing: THREE.Mesh;
  heroGroundRingMat: THREE.MeshBasicMaterial;
  catchWindowRing: THREE.Mesh;
  catchWindowRingMat: THREE.MeshBasicMaterial;
  shadowMesh: THREE.Mesh;
}

/**
 * Hand-Drawn Cel-Shaded Armored Warrior standing on an ink-outlined rebound dais.
 */
export function createPaddleAssembly(
  shadowTex: THREE.CanvasTexture,
  suite: MaterialSuite
): PaddleAssembly {
  const group = new THREE.Group();
  const barrierGroup = new THREE.Group();
  group.add(barrierGroup);
  const ink = suite.inkOutlineMat;
  const edgeMat = suite.inkLineMat;

  const ironMat = makeToonSteelMat(suite, 0x8090ad);
  const bronzeMat = makeToonBronzeMat(suite, 0xdfb266);
  const capeMat = makeToonClothMat(suite, 0xb83733);
  const stoneSledMat = applyHandDrawnToonShader(
    new THREE.MeshToonMaterial({
      color: 0x626a7d,
      map: suite.stone.albedoMap,
      gradientMap: suite.toonRamp,
    })
  );
  const coreMat = applyHandDrawnToonShader(
    new THREE.MeshToonMaterial({
      color: 0xf7be59,
      emissive: 0xe09f3e,
      emissiveIntensity: 0.55,
      gradientMap: suite.toonRamp,
    })
  );
  const bladeMat = makeToonSteelMat(suite, 0xe8eef7);

  // 1. Ink-outlined Stone & Bronze Rebound Dais (widens cleanly with barrier buffs without stretching knight)
  const sledShape = new THREE.Shape();
  sledShape.moveTo(-1.42, -0.15);
  sledShape.lineTo(1.42, -0.15);
  sledShape.lineTo(1.66, 0);
  sledShape.lineTo(1.42, 0.18);
  sledShape.lineTo(-1.42, 0.18);
  sledShape.lineTo(-1.66, 0);
  sledShape.closePath();

  const sledGeo = new THREE.ExtrudeGeometry(sledShape, {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.035,
    bevelSize: 0.035,
    bevelSegments: 2,
  });
  sledGeo.center();
  sledGeo.rotateX(Math.PI / 2);
  const sled = new THREE.Mesh(sledGeo, stoneSledMat);
  sled.position.y = 0.11;
  sled.castShadow = true;
  sled.receiveShadow = true;
  addInkOutline(sled, ink, 1.055);
  addInkEdges(sled, edgeMat, 22);
  barrierGroup.add(sled);

  for (const side of [-1, 1]) {
    const bumper = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 0.2, 6), bronzeMat);
    bumper.position.set(side * 1.54, 0.12, 0);
    addInkOutline(bumper, ink, 1.1);
    addInkEdges(bumper, edgeMat, 24);
    barrierGroup.add(bumper);
  }
  const frontEnergyBar = new THREE.Mesh(new THREE.BoxGeometry(2.74, 0.06, 0.07), coreMat);
  frontEnergyBar.position.set(0, 0.18, -0.15);
  addInkEdges(frontEnergyBar, edgeMat, 30);
  barrierGroup.add(frontEnergyBar);

  // 2. Sculpted Cel-Shaded Chiseled Knight Body (faceted comic geometry — no smooth plastic spheres)
  const warriorBody = new THREE.Group();
  warriorBody.position.set(0, 0.18, 0.04);

  const legGeo = new THREE.CylinderGeometry(0.12, 0.15, 0.34, 6);
  const legL = new THREE.Mesh(legGeo, ironMat);
  legL.position.set(-0.2, 0.17, 0);
  addInkOutline(legL, ink, 1.1);
  addInkEdges(legL, edgeMat, 24);
  const legR = new THREE.Mesh(legGeo, ironMat);
  legR.position.set(0.2, 0.17, 0);
  addInkOutline(legR, ink, 1.1);
  addInkEdges(legR, edgeMat, 24);

  const torsoProfile = [
    new THREE.Vector2(0.01, 0.0),
    new THREE.Vector2(0.32, 0.04),
    new THREE.Vector2(0.26, 0.22),
    new THREE.Vector2(0.38, 0.44),
    new THREE.Vector2(0.32, 0.56),
    new THREE.Vector2(0.16, 0.6),
  ];
  const torsoGeo = new THREE.LatheGeometry(torsoProfile, 6);
  const torso = new THREE.Mesh(torsoGeo, ironMat);
  torso.scale.set(1.08, 1, 0.74);
  torso.position.set(0, 0.28, 0);
  torso.castShadow = true;
  addInkOutline(torso, ink, 1.09);
  addInkEdges(torso, edgeMat, 22);

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.31, 0.1, 6), bronzeMat);
  belt.scale.set(1.08, 1, 0.78);
  belt.position.set(0, 0.42, 0);
  addInkOutline(belt, ink, 1.08);
  addInkEdges(belt, edgeMat, 24);

  const chestGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), coreMat);
  chestGem.position.set(0, 0.64, -0.25);
  addInkOutline(chestGem, ink, 1.13);

  // Flowing Inked Cape
  const capeShape = new THREE.Shape();
  capeShape.moveTo(-0.26, 0.36);
  capeShape.lineTo(0.26, 0.36);
  capeShape.lineTo(0.42, -0.34);
  capeShape.quadraticCurveTo(0, -0.44, -0.42, -0.34);
  capeShape.closePath();
  const capeGeo = new THREE.ExtrudeGeometry(capeShape, {
    depth: 0.05,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.015,
    bevelSegments: 1,
  });
  const cape = new THREE.Mesh(capeGeo, capeMat);
  cape.position.set(0, 0.5, 0.24);
  cape.rotation.x = 0.24;
  cape.castShadow = true;
  addInkOutline(cape, ink, 1.07);
  addInkEdges(cape, edgeMat, 24);

  // Faceted angular pauldrons instead of plastic spheres
  const pauldronGeo = new THREE.CylinderGeometry(0.17, 0.27, 0.24, 5);
  const pauldronL = new THREE.Mesh(pauldronGeo, bronzeMat);
  pauldronL.position.set(-0.44, 0.78, 0);
  pauldronL.rotation.z = 0.42;
  pauldronL.castShadow = true;
  addInkOutline(pauldronL, ink, 1.1);
  addInkEdges(pauldronL, edgeMat, 22);

  const pauldronR = new THREE.Mesh(pauldronGeo, bronzeMat);
  pauldronR.position.set(0.44, 0.78, 0);
  pauldronR.rotation.z = -0.42;
  pauldronR.castShadow = true;
  addInkOutline(pauldronR, ink, 1.1);
  addInkEdges(pauldronR, edgeMat, 22);

  // Chiseled 6-sided Sallet Knight Helm
  const helmProfile = [
    new THREE.Vector2(0.01, 0.0),
    new THREE.Vector2(0.19, 0.05),
    new THREE.Vector2(0.24, 0.2),
    new THREE.Vector2(0.19, 0.35),
    new THREE.Vector2(0.08, 0.43),
    new THREE.Vector2(0.0, 0.45),
  ];
  const helm = new THREE.Mesh(new THREE.LatheGeometry(helmProfile, 6), ironMat);
  helm.position.set(0, 0.88, 0);
  helm.castShadow = true;
  addInkOutline(helm, ink, 1.1);
  addInkEdges(helm, edgeMat, 20);

  const visor = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.06, 6, 1, false, -0.7, 1.4), coreMat);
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
  addInkOutline(crest, ink, 1.1);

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

  // 3. Left Arm + Hand-Inked Gothic Heater Shield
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
    bevelSegments: 2,
  });
  shieldGeo.center();
  const shieldPlate = new THREE.Mesh(shieldGeo, ironMat);
  shieldPlate.castShadow = true;
  addInkEdges(shieldPlate, edgeMat, 26);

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
  addInkOutline(shieldRim, ink, 1.07);

  const shieldBoss = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), coreMat);
  shieldBoss.scale.set(1, 1.25, 0.7);
  shieldBoss.position.set(0, 0.04, -0.06);
  addInkOutline(shieldBoss, ink, 1.12);
  shieldArm.add(shieldRim, shieldPlate, shieldBoss);
  warriorBody.add(shieldArm);

  // 4. Right Arm + Hand-Inked Broad Greatsword
  const swordArm = new THREE.Group();
  swordArm.position.set(0.56, 0.62, -0.1);

  const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.28, 8), bronzeMat);
  hilt.rotation.x = Math.PI / 2;
  const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.075, 0), bronzeMat);
  pommel.position.z = 0.16;
  addInkOutline(pommel, ink, 1.12);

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
  addInkOutline(crossguard, ink, 1.09);

  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(-0.075, 0);
  bladeShape.lineTo(0.075, 0);
  bladeShape.lineTo(0.05, 0.8);
  bladeShape.lineTo(0, 1.0);
  bladeShape.lineTo(-0.05, 0.8);
  bladeShape.closePath();
  const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
    depth: 0.028,
    bevelEnabled: true,
    bevelThickness: 0.014,
    bevelSize: 0.012,
    bevelSegments: 2,
  });
  bladeGeo.rotateX(-Math.PI / 2);
  const blade = new THREE.Mesh(bladeGeo, bladeMat);
  blade.position.set(0, 0.01, -0.16);
  blade.castShadow = true;
  addInkOutline(blade, ink, 1.08);
  addInkEdges(blade, edgeMat, 25);

  swordArm.add(hilt, pommel, crossguard, blade);
  warriorBody.add(swordArm);

  group.add(warriorBody);

  // 5. Twin Crossbow / Sword-Wave Emitters
  const laserWings = new THREE.Group();
  const barrelTipMat = new THREE.MeshBasicMaterial({ color: 0xf4605c });
  for (const side of [-1, 1]) {
    const mount = new THREE.Group();
    mount.position.set(side * 1.28, 0.42, -0.05);
    const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.34, 8), bronzeMat);
    housing.rotation.x = Math.PI / 2;
    addInkOutline(housing, ink, 1.09);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.07, 0.48, 8), ironMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.02, -0.28);
    addInkOutline(barrel, ink, 1.1);
    const muzzle = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.022, 8, 16), barrelTipMat);
    muzzle.position.set(0, 0.02, -0.5);
    mount.add(housing, barrel, muzzle);
    laserWings.add(mount);
  }
  laserWings.visible = false;
  barrierGroup.add(laserWings);

  // 6. Active Guard Ward Shield Barrier
  const guardMat = new THREE.MeshBasicMaterial({
    color: 0x7dd3fc,
    transparent: true,
    opacity: 0.45,
    side: THREE.DoubleSide,
  });
  const guardDome = new THREE.Mesh(
    new THREE.CylinderGeometry(1.58, 1.72, 0.78, 22, 1, true, Math.PI * 0.68, Math.PI * 0.64),
    guardMat
  );
  guardDome.scale.set(1.05, 1, 0.48);
  guardDome.position.set(0, 0.48, 0.28);
  guardDome.visible = false;
  barrierGroup.add(guardDome);

  // 7. Arcane Parry Shield Arc
  const parryMat = new THREE.MeshBasicMaterial({
    color: 0xfde047,
    transparent: true,
    opacity: 0.9,
  });
  const parryArc = new THREE.Mesh(
    new THREE.TorusGeometry(1.74, 0.09, 8, 30, Math.PI * 0.72),
    parryMat
  );
  parryArc.rotation.x = Math.PI / 2;
  parryArc.rotation.z = Math.PI * 1.14;
  parryArc.position.set(0, 0.38, 0.35);
  parryArc.visible = false;
  barrierGroup.add(parryArc);

  // 7b. Charge-Up Aura Ring + Aim-Aligned Sword-Strike Crescent
  const chargeRingMat = new THREE.MeshBasicMaterial({
    color: 0xe09f3e,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const chargeRing = new THREE.Mesh(new THREE.RingGeometry(1.18, 1.44, 36), chargeRingMat);
  chargeRing.rotation.x = -Math.PI / 2;
  chargeRing.position.set(0, 0.16, 0);
  chargeRing.visible = false;
  group.add(chargeRing);

  const strikePivot = new THREE.Group();
  group.add(strikePivot);

  const strikeArcMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 0.9,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const strikeArc = new THREE.Mesh(
    new THREE.RingGeometry(1.38, 1.92, 28, 1, Math.PI * 0.12, Math.PI * 0.76),
    strikeArcMat
  );
  strikeArc.rotation.x = -Math.PI / 2;
  strikeArc.position.set(0, 0.28, 0.08);
  strikeArc.visible = false;
  strikePivot.add(strikeArc);

  const heroGroundRingMat = new THREE.MeshBasicMaterial({
    color: 0xe8b45c,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const heroGroundRing = new THREE.Mesh(new THREE.RingGeometry(1.16, 1.34, 36), heroGroundRingMat);
  heroGroundRing.rotation.x = -Math.PI / 2;
  heroGroundRing.position.set(0, 0.024, 0.02);
  group.add(heroGroundRing);

  const catchWindowRingMat = new THREE.MeshBasicMaterial({
    color: 0xfde047,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const catchWindowRing = new THREE.Mesh(new THREE.RingGeometry(1.48, 1.66, 40), catchWindowRingMat);
  catchWindowRing.rotation.x = -Math.PI / 2;
  catchWindowRing.position.set(0, 0.045, 0.02);
  catchWindowRing.visible = false;
  group.add(catchWindowRing);

  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
  });
  const shadowMesh = new THREE.Mesh(new THREE.PlaneGeometry(3.9, 1.35), shadowMat);
  shadowMesh.rotation.x = -Math.PI / 2;
  shadowMesh.position.y = 0.015;
  barrierGroup.add(shadowMesh);

  return {
    group,
    barrierGroup,
    strikePivot,
    coreMat,
    capeMat,
    bronzeMat,
    warriorBody,
    torso,
    legL,
    legR,
    cape,
    helm,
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
    heroGroundRing,
    heroGroundRingMat,
    catchWindowRing,
    catchWindowRingMat,
    shadowMesh,
  };
}

export interface BallAssembly {
  group: THREE.Group;
  gyroRing: THREE.Mesh;
  cage: THREE.Mesh;
  coreMat: THREE.MeshToonMaterial;
}

/**
 * Hand-Inked Cel-Shaded Astrolabe Star-Core Sphere.
 */
export function createBallAssembly(
  shadowTex: THREE.CanvasTexture,
  suite: MaterialSuite
): BallAssembly {
  const group = new THREE.Group();
  const ink = suite.inkOutlineMat;

  const coreMat = new THREE.MeshToonMaterial({
    color: 0xe0fcff,
    emissive: 0x38bdf8,
    emissiveIntensity: 1.15,
    gradientMap: suite.toonRamp,
  });
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.225, 1), coreMat);
  core.position.y = 0.3;
  core.castShadow = true;
  addInkOutline(core, ink, 1.15);
  group.add(core);

  const cageMat = makeToonBronzeMat(suite, 0xe8c070);
  const cage = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.032, 8, 22), cageMat);
  cage.position.y = 0.3;
  addInkOutline(cage, ink, 1.14);
  group.add(cage);

  const ringMat = makeToonSteelMat(suite, 0xe0f2fe);
  const gyroRing = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.032, 8, 24), ringMat);
  gyroRing.position.y = 0.3;
  gyroRing.rotation.x = Math.PI / 2;
  addInkOutline(gyroRing, ink, 1.14);
  group.add(gyroRing);

  const groundAura = new THREE.Mesh(
    new THREE.RingGeometry(0.28, 0.37, 24),
    new THREE.MeshBasicMaterial({
      color: 0x67e8f9,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  groundAura.rotation.x = -Math.PI / 2;
  groundAura.position.y = 0.026;
  group.add(groundAura);

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.72, 0.72),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.56, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.016;
  group.add(shadow);

  return { group, gyroRing, cage, coreMat };
}

/**
 * Hand-Inked Gouache Runestones & Bastion Blocks with dark comic outlines & crisp edge strokes.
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
  bodyMat: THREE.MeshToonMaterial;
  coreMesh?: THREE.Mesh;
} {
  const group = new THREE.Group();
  const baseColor = new THREE.Color(colorHex);
  const ink = suite.inkOutlineMat;
  const edgeMat = suite.inkLineMat;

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
    bevelSegments: 2,
  });
  baseGeo.rotateX(-Math.PI / 2);

  const isMetal = kind === 'armored' || kind === 'steel';
  const texSet = isMetal ? suite.metal : suite.stone;

  const bodyMat = applyHandDrawnToonShader(
    new THREE.MeshToonMaterial({
      color: kind === 'steel' ? 0x525a6e : baseColor,
      map: texSet.albedoMap,
      gradientMap: suite.toonRamp,
    })
  );

  const baseMesh = new THREE.Mesh(baseGeo, bodyMat);
  baseMesh.position.y = 0.04;
  baseMesh.castShadow = true;
  baseMesh.receiveShadow = true;
  addInkOutline(baseMesh, ink, 1.058);
  addInkEdges(baseMesh, edgeMat, 22);
  group.add(baseMesh);

  let coreMesh: THREE.Mesh | undefined;

  if (kind === 'standard') {
    const frameMat = applyHandDrawnToonShader(
      new THREE.MeshToonMaterial({
        color: 0x262b38,
        map: suite.stone.albedoMap,
        gradientMap: suite.toonRamp,
      })
    );
    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(worldW * 0.72, 0.055, worldD * 0.5),
      frameMat
    );
    frame.position.y = height + 0.065;
    addInkEdges(frame, edgeMat, 24);

    const runeMat = applyHandDrawnToonShader(
      new THREE.MeshToonMaterial({
        color: baseColor,
        emissive: baseColor,
        emissiveIntensity: 0.42,
        gradientMap: suite.toonRamp,
      })
    );
    const sigil = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), runeMat);
    sigil.scale.set(1.6, 0.35, 0.9);
    sigil.position.y = height + 0.095;
    addInkOutline(sigil, ink, 1.15);
    group.add(frame, sigil);
  } else if (kind === 'armored') {
    const strapMat = makeToonSteelMat(suite, 0x2c3240);
    const strapH = new THREE.Mesh(new THREE.BoxGeometry(worldW * 0.88, 0.06, worldD * 0.24), strapMat);
    strapH.position.y = height + 0.065;
    addInkEdges(strapH, edgeMat, 28);
    const strapV = new THREE.Mesh(new THREE.BoxGeometry(worldW * 0.22, 0.06, worldD * 0.86), strapMat);
    strapV.position.y = height + 0.065;
    addInkEdges(strapV, edgeMat, 28);
    group.add(strapH, strapV);

    const rivetMat = makeToonBronzeMat(suite, 0xcda058);
    const boltGeo = new THREE.SphereGeometry(0.055, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.55);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const bolt = new THREE.Mesh(boltGeo, rivetMat);
        bolt.position.set(sx * worldW * 0.34, height + 0.06, sz * worldD * 0.26);
        addInkOutline(bolt, ink, 1.15);
        group.add(bolt);
      }
    }
  } else if (kind === 'explosive') {
    const collarMat = makeToonSteelMat(suite, 0x2a2420);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.044, 8, 12), collarMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = height + 0.07;
    addInkOutline(ring, ink, 1.12);
    group.add(ring);

    const orbMat = new THREE.MeshToonMaterial({
      color: 0xfde047,
      emissive: 0xea580c,
      emissiveIntensity: 1.05,
      gradientMap: suite.toonRamp,
    });
    coreMesh = new THREE.Mesh(new THREE.IcosahedronGeometry(0.165, 0), orbMat);
    coreMesh.position.y = height + 0.16;
    addInkOutline(coreMesh, ink, 1.12);
    group.add(coreMesh);
  } else if (kind === 'moving') {
    const finMat = makeToonBronzeMat(suite, 0xcda058);
    const finShape = new THREE.Shape();
    finShape.moveTo(0, -worldD * 0.42);
    finShape.lineTo(0.15, 0);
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
    addInkOutline(finR, ink, 1.09);
    const finL = new THREE.Mesh(finGeo, finMat);
    finL.scale.x = -1;
    finL.position.set(-worldW * 0.42, height * 0.55, 0);
    addInkOutline(finL, ink, 1.09);
    group.add(finL, finR);
  } else if (kind === 'steel') {
    const capMat = makeToonSteelMat(suite, 0x313746);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(worldW * 0.66, 0.11, worldD * 0.58), capMat);
    cap.position.y = height + 0.08;
    addInkEdges(cap, edgeMat, 25);
    const boss = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.14, 6), makeToonBronzeMat(suite));
    boss.position.y = height + 0.14;
    addInkOutline(boss, ink, 1.09);
    group.add(cap, boss);
  }

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(worldW * 1.14, worldD * 1.18),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.52, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.014;
  group.add(shadow);

  return { group, bodyMat, coreMesh };
}

export interface EnemyAssembly {
  group: THREE.Group;
  bodyMat: THREE.MeshToonMaterial;
  coreMesh: THREE.Mesh;
  coreMat: THREE.MeshToonMaterial;
  cannonMesh?: THREE.Mesh;
  wingL?: THREE.Group;
  wingR?: THREE.Group;
  haloRing?: THREE.Mesh;
  telegraphMat?: THREE.MeshBasicMaterial;
  threatRing: THREE.Mesh;
  threatRingMat: THREE.MeshBasicMaterial;
}

/**
 * Hand-Inked Cel-Shaded Monsters (Gargoyles, Wolf-Knights, Rune Liches).
 */
export function createEnemyAssembly(
  kind: EnemyKind,
  shadowTex: THREE.CanvasTexture,
  suite: MaterialSuite
): EnemyAssembly {
  const group = new THREE.Group();
  const ink = suite.inkOutlineMat;

  const stoneMat = applyHandDrawnToonShader(
    new THREE.MeshToonMaterial({
      color: kind === 'dasher' ? 0x566080 : kind === 'obelisk' ? 0x6b5f8c : 0x8c8478,
      map: suite.stone.albedoMap,
      gradientMap: suite.toonRamp,
    })
  );

  const bronzeMat = makeToonBronzeMat(suite, 0xc99a54);
  const cloakMat = makeToonClothMat(suite, kind === 'obelisk' ? 0x583288 : 0x982e30);
  const coreMat = applyHandDrawnToonShader(
    new THREE.MeshToonMaterial({
      color: kind === 'obelisk' ? 0xc084fc : 0xf87171,
      emissive: kind === 'obelisk' ? 0x9333ea : 0xdc2626,
      emissiveIntensity: 0.55,
      gradientMap: suite.toonRamp,
    })
  );

  let coreMesh: THREE.Mesh;
  let cannonMesh: THREE.Mesh | undefined;
  let wingL: THREE.Group | undefined;
  let wingR: THREE.Group | undefined;
  let haloRing: THREE.Mesh | undefined;

  if (kind === 'turret') {
    const plinthPts = [
      new THREE.Vector2(0.01, 0),
      new THREE.Vector2(0.6, 0),
      new THREE.Vector2(0.56, 0.1),
      new THREE.Vector2(0.42, 0.22),
      new THREE.Vector2(0.48, 0.3),
    ];
    const plinth = new THREE.Mesh(new THREE.LatheGeometry(plinthPts, 6), stoneMat);
    plinth.castShadow = true;
    addInkOutline(plinth, ink, 1.09);
    addInkEdges(plinth, suite.inkLineMat, 22);

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 0.56, 6), stoneMat);
    torso.scale.set(1.18, 1, 0.86);
    torso.position.set(0, 0.56, 0);
    torso.castShadow = true;
    addInkOutline(torso, ink, 1.09);
    addInkEdges(torso, suite.inkLineMat, 22);

    const chestCollar = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.055, 6, 10), bronzeMat);
    chestCollar.rotation.x = Math.PI / 2.4;
    chestCollar.position.set(0, 0.72, 0.04);
    addInkOutline(chestCollar, ink, 1.1);

    const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.25, 0), stoneMat);
    head.scale.set(0.95, 1, 1.15);
    head.position.set(0, 0.96, 0.14);
    addInkOutline(head, ink, 1.1);
    addInkEdges(head, suite.inkLineMat, 22);

    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 8), coreMat);
    eyeL.position.set(-0.1, 1.0, 0.36);
    const eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 8), coreMat);
    eyeR.position.set(0.1, 1.0, 0.36);

    const hornL = makeTubeHorn(
      [
        [-0.14, 1.06, 0.12],
        [-0.3, 1.24, 0.02],
        [-0.4, 1.2, -0.18],
        [-0.32, 1.06, -0.26],
      ],
      0.055,
      bronzeMat,
      ink
    );
    const hornR = makeTubeHorn(
      [
        [0.14, 1.06, 0.12],
        [0.3, 1.24, 0.02],
        [0.4, 1.2, -0.18],
        [0.32, 1.06, -0.26],
      ],
      0.055,
      bronzeMat,
      ink
    );

    const cannonPts = [
      new THREE.Vector2(0.08, 0),
      new THREE.Vector2(0.17, 0.06),
      new THREE.Vector2(0.13, 0.34),
      new THREE.Vector2(0.19, 0.46),
      new THREE.Vector2(0.12, 0.48),
    ];
    const cannonSnout = new THREE.Mesh(new THREE.LatheGeometry(cannonPts, 10), bronzeMat);
    cannonSnout.rotation.x = Math.PI / 2;
    cannonSnout.position.set(0, 0.58, 0.18);
    addInkOutline(cannonSnout, ink, 1.09);
    cannonMesh = cannonSnout;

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
    addInkOutline(wMemL, ink, 1.07);
    const wBoneL = makeTubeHorn(
      [
        [0, 0, 0.02],
        [-0.36, 0.26, 0.02],
        [-0.7, 0.22, 0.02],
      ],
      0.032,
      bronzeMat,
      ink
    );
    wingL.add(wMemL, wBoneL);

    wingR = new THREE.Group();
    wingR.position.set(0.28, 0.74, -0.12);
    const wMemR = new THREE.Mesh(wingGeo, cloakMat);
    addInkOutline(wMemR, ink, 1.07);
    const wBoneR = makeTubeHorn(
      [
        [0, 0, 0.02],
        [0.36, 0.26, 0.02],
        [0.7, 0.22, 0.02],
      ],
      0.032,
      bronzeMat,
      ink
    );
    wingR.add(wMemR, wBoneR);

    coreMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.15, 0), coreMat);
    coreMesh.position.set(0, 0.58, 0.66);
    addInkOutline(coreMesh, ink, 1.12);

    group.add(plinth, torso, chestCollar, head, eyeL, eyeR, hornL, hornR, cannonSnout, wingL, wingR, coreMesh);
  } else if (kind === 'dasher') {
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
    addInkOutline(body, ink, 1.07);

    const shoulderArmor = new THREE.Mesh(
      new THREE.SphereGeometry(0.34, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
      bronzeMat
    );
    shoulderArmor.scale.set(1.15, 0.8, 0.95);
    shoulderArmor.position.set(0, 0.54, 0.22);
    addInkOutline(shoulderArmor, ink, 1.08);

    const skullHelm = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.6, 6), stoneMat);
    skullHelm.rotation.x = Math.PI / 2.1;
    skullHelm.position.set(0, 0.7, 0.62);
    addInkOutline(skullHelm, ink, 1.09);

    const earL = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.28, 4), bronzeMat);
    earL.position.set(-0.16, 0.9, 0.45);
    earL.rotation.z = 0.3;
    addInkOutline(earL, ink, 1.12);
    const earR = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.28, 4), bronzeMat);
    earR.position.set(0.16, 0.9, 0.45);
    earR.rotation.z = -0.3;
    addInkOutline(earR, ink, 1.12);

    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 8), coreMat);
    eyeL.position.set(-0.09, 0.72, 0.6);
    const eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 8), coreMat);
    eyeR.position.set(0.09, 0.72, 0.6);

    for (let s = 0; s < 3; s++) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.26, 5), bronzeMat);
      spike.position.set(0, 0.82 - s * 0.04, 0.16 - s * 0.22);
      spike.rotation.x = -0.4;
      addInkOutline(spike, ink, 1.1);
      group.add(spike);
    }

    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.52, 5), cloakMat);
    tail.rotation.x = -Math.PI / 2.4;
    tail.position.set(0, 0.54, -0.58);
    addInkOutline(tail, ink, 1.09);

    const legGeo = new THREE.CylinderGeometry(0.075, 0.095, 0.4, 7);
    for (const [lx, lz] of [
      [-0.28, 0.28],
      [0.28, 0.28],
      [-0.26, -0.26],
      [0.26, -0.26],
    ]) {
      const leg = new THREE.Mesh(legGeo, stoneMat);
      leg.position.set(lx, 0.2, lz);
      addInkOutline(leg, ink, 1.1);
      group.add(leg);
    }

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
    const bladeL = new THREE.Mesh(scytheGeo, bronzeMat);
    addInkOutline(bladeL, ink, 1.1);
    wingL.add(bladeL);

    wingR = new THREE.Group();
    wingR.position.set(0.4, 0.48, 0.22);
    const bladeR = new THREE.Mesh(scytheGeo, bronzeMat);
    addInkOutline(bladeR, ink, 1.1);
    wingR.add(bladeR);

    coreMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.15, 0), coreMat);
    coreMesh.position.set(0, 0.84, 0.14);
    addInkOutline(coreMesh, ink, 1.12);

    group.add(body, shoulderArmor, skullHelm, earL, earR, eyeL, eyeR, tail, wingL, wingR, coreMesh);
  } else {
    const robePts = [
      new THREE.Vector2(0.01, 0.0),
      new THREE.Vector2(0.48, 0.04),
      new THREE.Vector2(0.36, 0.35),
      new THREE.Vector2(0.26, 0.72),
      new THREE.Vector2(0.31, 0.92),
      new THREE.Vector2(0.14, 0.96),
    ];
    const robe = new THREE.Mesh(new THREE.LatheGeometry(robePts, 10), cloakMat);
    robe.position.y = 0.08;
    robe.castShadow = true;
    addInkOutline(robe, ink, 1.07);

    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.06, 8, 16), bronzeMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.96;
    addInkOutline(collar, ink, 1.09);

    const hoodPts = [
      new THREE.Vector2(0.26, 0),
      new THREE.Vector2(0.28, 0.18),
      new THREE.Vector2(0.18, 0.36),
      new THREE.Vector2(0.02, 0.48),
    ];
    const hood = new THREE.Mesh(new THREE.LatheGeometry(hoodPts, 10), cloakMat);
    hood.position.set(0, 1.0, 0);
    addInkOutline(hood, ink, 1.09);

    const skullMask = new THREE.Mesh(new THREE.DodecahedronGeometry(0.15, 0), stoneMat);
    skullMask.position.set(0, 1.14, 0.12);
    addInkOutline(skullMask, ink, 1.1);

    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.046, 8, 8), coreMat);
    eyeL.position.set(-0.06, 1.16, 0.25);
    const eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.046, 8, 8), coreMat);
    eyeR.position.set(0.06, 1.16, 0.25);

    const staff = makeTubeHorn(
      [
        [0.46, 0.18, 0.12],
        [0.46, 0.95, 0.12],
        [0.54, 1.24, 0.16],
        [0.42, 1.38, 0.12],
      ],
      0.036,
      bronzeMat,
      ink
    );
    coreMesh = new THREE.Mesh(new THREE.IcosahedronGeometry(0.17, 0), coreMat);
    coreMesh.position.set(0.45, 1.24, 0.12);
    addInkOutline(coreMesh, ink, 1.14);

    haloRing = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.038, 8, 24), bronzeMat);
    haloRing.position.set(0, 0.92, -0.05);
    addInkOutline(haloRing, ink, 1.1);

    const lowerRing = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.028, 8, 24), coreMat);
    lowerRing.rotation.x = Math.PI / 2;
    lowerRing.position.y = 0.2;

    group.add(robe, collar, hood, skullMask, eyeL, eyeR, staff, coreMesh, haloRing, lowerRing);
  }

  const threatRingMat = new THREE.MeshBasicMaterial({
    color: kind === 'obelisk' ? 0xc084fc : 0xf43f5e,
    transparent: true,
    opacity: 0.48,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const threatRing = new THREE.Mesh(new THREE.RingGeometry(0.68, 0.8, 28), threatRingMat);
  threatRing.rotation.x = -Math.PI / 2;
  threatRing.position.y = 0.025;
  group.add(threatRing);

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.55, 1.55),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.56, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.015;
  group.add(shadow);

  return { group, bodyMat: stoneMat, coreMesh, coreMat, cannonMesh, wingL, wingR, haloRing, threatRing, threatRingMat };
}

/**
 * Hand-Drawn Cel-Shaded Power-Up Artifacts (with crisp black ink outlines).
 */
export function createPowerUpArtifact(
  kind: PowerUpKind,
  shadowTex: THREE.CanvasTexture,
  suite: MaterialSuite
): THREE.Group {
  const root = new THREE.Group();
  const artifact = new THREE.Group();
  artifact.position.y = 0.42;
  const ink = suite.inkOutlineMat;

  const bronzeMat = makeToonBronzeMat(suite, 0xd4ad6a);

  if (kind === 'multiball') {
    const glowMat = new THREE.MeshToonMaterial({
      color: 0x60a5fa,
      emissive: 0x3b82f6,
      emissiveIntensity: 0.85,
      gradientMap: suite.toonRamp,
    });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.04, 8, 22), bronzeMat);
    ring.rotation.x = Math.PI / 3;
    addInkOutline(ring, ink, 1.12);
    artifact.add(ring);
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3;
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), glowMat);
      orb.position.set(Math.cos(a) * 0.22, Math.sin(a) * 0.12, Math.sin(a) * 0.22);
      addInkOutline(orb, ink, 1.14);
      artifact.add(orb);
    }
  } else if (kind === 'laser') {
    const redGlow = new THREE.MeshToonMaterial({
      color: 0xf87171,
      emissive: 0xd9534f,
      emissiveIntensity: 0.9,
      gradientMap: suite.toonRamp,
    });
    const stock = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 0.46, 8), bronzeMat);
    stock.rotation.x = Math.PI / 2;
    addInkOutline(stock, ink, 1.1);
    const bowCurve = makeTubeHorn(
      [
        [-0.32, 0.04, -0.05],
        [-0.14, 0.04, -0.22],
        [0.14, 0.04, -0.22],
        [0.32, 0.04, -0.05],
      ],
      0.036,
      bronzeMat,
      ink
    );
    const bolt = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.34, 6), redGlow);
    bolt.rotation.x = -Math.PI / 2;
    bolt.position.set(0, 0.08, -0.18);
    addInkOutline(bolt, ink, 1.14);
    artifact.add(stock, bowCurve, bolt);
  } else if (kind === 'wide') {
    const roastMat = new THREE.MeshToonMaterial({
      color: 0xd46a24,
      emissive: 0x5c2404,
      emissiveIntensity: 0.2,
      gradientMap: suite.toonRamp,
    });
    const twineMat = new THREE.MeshToonMaterial({ color: 0xe6d5b8, gradientMap: suite.toonRamp });
    const boneMat = new THREE.MeshToonMaterial({ color: 0xf6f0e4, gradientMap: suite.toonRamp });

    const drumPts = [
      new THREE.Vector2(0.01, -0.32),
      new THREE.Vector2(0.18, -0.28),
      new THREE.Vector2(0.26, -0.14),
      new THREE.Vector2(0.24, 0.04),
      new THREE.Vector2(0.15, 0.18),
      new THREE.Vector2(0.085, 0.28),
      new THREE.Vector2(0.02, 0.3),
    ];
    const drumGeo = new THREE.LatheGeometry(drumPts, 12);
    drumGeo.rotateZ(-Math.PI / 2);
    const meat = new THREE.Mesh(drumGeo, roastMat);
    meat.position.set(-0.04, 0.02, 0);
    addInkOutline(meat, ink, 1.09);

    const twine = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.02, 8, 12), twineMat);
    twine.rotation.y = Math.PI / 2;
    twine.position.set(0.23, 0.02, 0);

    const boneStick = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.056, 0.26, 8), boneMat);
    boneStick.rotation.z = Math.PI / 2;
    boneStick.position.set(0.35, 0.02, 0);
    addInkOutline(boneStick, ink, 1.12);

    const knuckleA = new THREE.Mesh(new THREE.SphereGeometry(0.062, 8, 8), boneMat);
    knuckleA.position.set(0.47, 0.055, 0.038);
    addInkOutline(knuckleA, ink, 1.14);
    const knuckleB = new THREE.Mesh(new THREE.SphereGeometry(0.062, 8, 8), boneMat);
    knuckleB.position.set(0.47, -0.02, -0.038);
    addInkOutline(knuckleB, ink, 1.14);

    artifact.add(meat, twine, boneStick, knuckleA, knuckleB);
  } else if (kind === 'shield') {
    const plumGlow = new THREE.MeshToonMaterial({
      color: 0xa78bfa,
      emissive: 0x8b5cf6,
      emissiveIntensity: 0.9,
      gradientMap: suite.toonRamp,
    });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.3, 0.1, 8), bronzeMat);
    addInkOutline(base, ink, 1.1);
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 12, 10, 0, Math.PI * 2, 0, Math.PI / 2),
      plumGlow
    );
    dome.position.y = 0.05;
    addInkOutline(dome, ink, 1.1);
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.028, 8, 20), plumGlow);
    collar.rotation.x = Math.PI / 2;
    artifact.add(base, dome, collar);
  } else {
    const emeraldGlow = new THREE.MeshToonMaterial({
      color: 0x52c498,
      emissive: 0x3b9c76,
      emissiveIntensity: 0.9,
      gradientMap: suite.toonRamp,
    });
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), emeraldGlow);
    addInkOutline(crystal, ink, 1.12);
    const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.028, 8, 20), bronzeMat);
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.028, 8, 20), bronzeMat);
    ring2.rotation.y = Math.PI / 2;
    artifact.add(crystal, ring1, ring2);
  }

  root.add(artifact);
  root.userData.spinner = artifact;

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.7, 0.7),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.5, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.015;
  root.add(shadow);

  const haloHex =
    kind === 'multiball'
      ? 0x60a5fa
      : kind === 'laser'
        ? 0xf87171
        : kind === 'wide'
          ? 0xe08d3c
          : kind === 'shield'
            ? 0xa78bfa
            : 0x52c498;
  const haloRing = new THREE.Mesh(
    new THREE.RingGeometry(0.34, 0.44, 24),
    new THREE.MeshBasicMaterial({
      color: haloHex,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  haloRing.rotation.x = -Math.PI / 2;
  haloRing.position.y = 0.025;
  root.add(haloRing);
  root.userData.haloRing = haloRing;

  return root;
}

export interface BossAssembly {
  group: THREE.Group;
  hullMat: THREE.MeshToonMaterial;
  coreGroup: THREE.Group;
  coreMat: THREE.MeshToonMaterial;
  muzzleLeft: THREE.Mesh;
  muzzleRight: THREE.Mesh;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
}

/**
 * Hand-Inked Cel-Shaded Abyssal Titan Colossus Boss.
 */
export function createBossAssembly(
  shadowTex: THREE.CanvasTexture,
  suite: MaterialSuite
): BossAssembly {
  const group = new THREE.Group();
  const ink = suite.inkOutlineMat;
  const edgeMat = suite.inkLineMat;

  const hullMat = applyHandDrawnToonShader(
    new THREE.MeshToonMaterial({
      color: 0x4b526a,
      map: suite.stone.albedoMap,
      gradientMap: suite.toonRamp,
    })
  );
  const bronzeMat = makeToonBronzeMat(suite, 0xd1a25c);
  const steelMat = makeToonSteelMat(suite, 0x5a6378);
  const capeMat = makeToonClothMat(suite, 0x8a282b);
  const coreMat = applyHandDrawnToonShader(
    new THREE.MeshToonMaterial({
      color: 0xf7be59,
      emissive: 0xe09f3e,
      emissiveIntensity: 0.65,
      gradientMap: suite.toonRamp,
    })
  );
  const emitterMat = applyHandDrawnToonShader(
    new THREE.MeshToonMaterial({
      color: 0xf87171,
      emissive: 0xd9534f,
      emissiveIntensity: 0.65,
      gradientMap: suite.toonRamp,
    })
  );

  const waistPts = [
    new THREE.Vector2(0.01, 0),
    new THREE.Vector2(1.52, 0),
    new THREE.Vector2(1.42, 0.18),
    new THREE.Vector2(1.18, 0.36),
    new THREE.Vector2(1.24, 0.56),
  ];
  const waist = new THREE.Mesh(new THREE.LatheGeometry(waistPts, 6), hullMat);
  waist.castShadow = true;
  addInkOutline(waist, ink, 1.06);
  addInkEdges(waist, edgeMat, 24);
  group.add(waist);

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
    bevelSegments: 2,
  });
  chestGeo.center();
  const chest = new THREE.Mesh(chestGeo, hullMat);
  chest.position.set(0, 1.02, 0);
  chest.castShadow = true;
  addInkOutline(chest, ink, 1.06);
  addInkEdges(chest, edgeMat, 24);
  group.add(chest);

  const beltTrim = new THREE.Mesh(new THREE.CylinderGeometry(1.26, 1.32, 0.18, 6), bronzeMat);
  beltTrim.scale.set(1.06, 1, 0.65);
  beltTrim.position.set(0, 0.58, 0);
  addInkOutline(beltTrim, ink, 1.06);
  addInkEdges(beltTrim, edgeMat, 24);
  group.add(beltTrim);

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
    bevelSegments: 1,
  });
  const mantle = new THREE.Mesh(mantleGeo, capeMat);
  mantle.position.set(0, 0.94, -0.66);
  mantle.rotation.x = -0.16;
  addInkOutline(mantle, ink, 1.06);
  addInkEdges(mantle, edgeMat, 24);
  group.add(mantle);

  const pauldronGeo = new THREE.CylinderGeometry(0.46, 0.72, 0.52, 5);
  for (const side of [-1, 1]) {
    const pauldron = new THREE.Mesh(pauldronGeo, bronzeMat);
    pauldron.scale.set(1.1, 0.9, 1.05);
    pauldron.position.set(side * 1.54, 1.24, 0);
    pauldron.rotation.z = -side * 0.28;
    pauldron.castShadow = true;
    addInkOutline(pauldron, ink, 1.07);
    addInkEdges(pauldron, edgeMat, 22);

    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.06, 6, 10), steelMat);
    rim.rotation.x = Math.PI / 2;
    rim.rotation.y = side * 0.28;
    rim.position.set(side * 1.54, 1.22, 0);
    addInkOutline(rim, ink, 1.08);

    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.58, 5), bronzeMat);
    spike.position.set(side * 1.7, 1.76, 0);
    spike.rotation.z = -side * 0.25;
    addInkOutline(spike, ink, 1.1);
    group.add(pauldron, rim, spike);
  }

  const helmPts = [
    new THREE.Vector2(0.01, 0),
    new THREE.Vector2(0.42, 0.08),
    new THREE.Vector2(0.46, 0.34),
    new THREE.Vector2(0.4, 0.62),
    new THREE.Vector2(0.18, 0.76),
    new THREE.Vector2(0.0, 0.8),
  ];
  const helm = new THREE.Mesh(new THREE.LatheGeometry(helmPts, 6), steelMat);
  helm.position.set(0, 1.38, 0.08);
  helm.castShadow = true;
  addInkOutline(helm, ink, 1.08);
  addInkEdges(helm, edgeMat, 20);

  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.44, 0.16, 8), bronzeMat);
  crown.position.set(0, 1.98, 0.08);
  addInkOutline(crown, ink, 1.08);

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
    bronzeMat,
    ink
  );
  const hornR = makeTubeHorn(
    [
      [0.36, 1.9, 0.08],
      [0.78, 2.28, 0.02],
      [0.98, 2.52, -0.18],
      [0.82, 2.66, -0.32],
    ],
    0.11,
    bronzeMat,
    ink
  );
  group.add(helm, crown, visor, hornL, hornR);

  const barrelPts = [
    new THREE.Vector2(0.14, 0),
    new THREE.Vector2(0.24, 0.1),
    new THREE.Vector2(0.19, 0.56),
    new THREE.Vector2(0.27, 0.72),
    new THREE.Vector2(0.18, 0.76),
  ];
  const barrelGeo = new THREE.LatheGeometry(barrelPts, 10);

  const leftArm = new THREE.Group();
  leftArm.position.set(-1.68, 0.88, 0.18);
  const armBlockL = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.86, 8), steelMat);
  armBlockL.rotation.x = Math.PI / 2;
  armBlockL.position.set(0, -0.1, 0.3);
  addInkOutline(armBlockL, ink, 1.07);
  const barrelL = new THREE.Mesh(barrelGeo, bronzeMat);
  barrelL.rotation.x = Math.PI / 2;
  barrelL.position.set(0, -0.1, 0.44);
  addInkOutline(barrelL, ink, 1.08);
  const muzzleLeft = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.05, 8, 16), emitterMat);
  muzzleLeft.position.set(0, -0.1, 1.18);
  leftArm.add(armBlockL, barrelL, muzzleLeft);

  const rightArm = new THREE.Group();
  rightArm.position.set(1.68, 0.88, 0.18);
  const armBlockR = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.86, 8), steelMat);
  armBlockR.rotation.x = Math.PI / 2;
  armBlockR.position.set(0, -0.1, 0.3);
  addInkOutline(armBlockR, ink, 1.07);
  const barrelR = new THREE.Mesh(barrelGeo, bronzeMat);
  barrelR.rotation.x = Math.PI / 2;
  barrelR.position.set(0, -0.1, 0.44);
  addInkOutline(barrelR, ink, 1.08);
  const muzzleRight = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.05, 8, 16), emitterMat);
  muzzleRight.position.set(0, -0.1, 1.18);
  rightArm.add(armBlockR, barrelR, muzzleRight);
  group.add(leftArm, rightArm);

  const coreGroup = new THREE.Group();
  coreGroup.position.set(0, 1.02, 0.66);
  const coreCrystal = new THREE.Mesh(new THREE.IcosahedronGeometry(0.34, 0), coreMat);
  addInkOutline(coreCrystal, ink, 1.1);
  const containmentRing = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.048, 8, 22), bronzeMat);
  addInkOutline(containmentRing, ink, 1.09);
  const verticalRing = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.036, 8, 22), emitterMat);
  verticalRing.rotation.y = Math.PI / 2;
  coreGroup.add(coreCrystal, containmentRing, verticalRing);
  group.add(coreGroup);

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(5.8, 2.5),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.6, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.015;
  group.add(shadow);

  return { group, hullMat, coreGroup, coreMat, muzzleLeft, muzzleRight, leftArm, rightArm };
}
