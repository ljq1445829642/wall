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

export interface StoneMaterialMaps {
  grainMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

/**
 * Generates weathered chiseled stone grain + linear bump & roughness maps so 3D surfaces
 * read as carved mineral stone / forged metal rather than smooth plastic.
 */
export function createStoneMaterialMaps(maxAnisotropy: number): StoneMaterialMaps {
  const size = 256;
  const grainCanvas = document.createElement('canvas');
  grainCanvas.width = size;
  grainCanvas.height = size;
  const gCtx = grainCanvas.getContext('2d')!;

  gCtx.fillStyle = '#e6e2da';
  gCtx.fillRect(0, 0, size, size);

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;
  rCtx.fillStyle = '#c8c8c8'; // ~0.78 roughness base
  rCtx.fillRect(0, 0, size, size);

  // Deterministic pseudo-random pitting and mineral flecks
  let s = 1337;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };

  for (let i = 0; i < 1800; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 1 + rand() * 3.5;
    const dark = rand() < 0.55;
    gCtx.fillStyle = dark ? 'rgba(90, 82, 74, 0.14)' : 'rgba(255, 250, 240, 0.12)';
    gCtx.fillRect(x, y, r, r);

    bCtx.fillStyle = dark ? 'rgba(40, 40, 40, 0.28)' : 'rgba(215, 215, 215, 0.22)';
    bCtx.fillRect(x, y, r, r);

    rCtx.fillStyle = dark ? 'rgba(240, 240, 240, 0.24)' : 'rgba(145, 145, 145, 0.2)';
    rCtx.fillRect(x, y, r, r);
  }

  // Subtle carved hairline fissures
  for (let i = 0; i < 24; i++) {
    let x = rand() * size;
    let y = rand() * size;
    bCtx.strokeStyle = 'rgba(25, 25, 25, 0.45)';
    bCtx.lineWidth = 1.2;
    gCtx.strokeStyle = 'rgba(60, 52, 46, 0.22)';
    gCtx.lineWidth = 1;
    bCtx.beginPath();
    gCtx.beginPath();
    bCtx.moveTo(x, y);
    gCtx.moveTo(x, y);
    for (let seg = 0; seg < 4; seg++) {
      x += (rand() - 0.5) * 32;
      y += (rand() - 0.5) * 32;
      bCtx.lineTo(x, y);
      gCtx.lineTo(x, y);
    }
    bCtx.stroke();
    gCtx.stroke();
  }

  const grainMap = new THREE.CanvasTexture(grainCanvas);
  grainMap.colorSpace = THREE.SRGBColorSpace;
  grainMap.wrapS = THREE.RepeatWrapping;
  grainMap.wrapT = THREE.RepeatWrapping;
  grainMap.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = maxAnisotropy;

  return { grainMap, bumpMap, roughnessMap };
}

/**
 * Weathered basalt flagstone courtyard with inlaid tarnished bronze rune rings.
 */
export function createDeckTextures(maxAnisotropy: number): {
  colorMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  // Matte basalt slate base
  ctx.fillStyle = '#141720';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#909090';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#d4d4d4'; // ~0.83 roughness on stone
  rCtx.fillRect(0, 0, size, size);

  let s = 4242;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };

  // Flagstone tile variation
  const step = 64;
  for (let gx = 0; gx < size; gx += step) {
    for (let gy = 0; gy < size; gy += step) {
      const shade = Math.floor(19 + rand() * 9);
      ctx.fillStyle = `rgb(${shade}, ${shade + 3}, ${shade + 10})`;
      ctx.fillRect(gx + 2, gy + 2, step - 4, step - 4);

      const roughVal = Math.floor(188 + rand() * 44);
      rCtx.fillStyle = `rgb(${roughVal}, ${roughVal}, ${roughVal})`;
      rCtx.fillRect(gx + 2, gy + 2, step - 4, step - 4);
    }
  }

  // Stone speckle & moss/sand patina
  for (let i = 0; i < 1600; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const sz = 1 + rand() * 3;
    ctx.fillStyle = rand() < 0.5 ? 'rgba(210, 175, 120, 0.045)' : 'rgba(10, 12, 16, 0.25)';
    ctx.fillRect(x, y, sz, sz);
    bCtx.fillStyle = rand() < 0.5 ? 'rgba(200, 200, 200, 0.16)' : 'rgba(55, 55, 55, 0.25)';
    bCtx.fillRect(x, y, sz, sz);
  }

  // Carved mortar seams + recessed bronze circuit inlays
  for (let p = 0; p <= size; p += step) {
    ctx.strokeStyle = '#090b10';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();

    bCtx.strokeStyle = '#262626';
    bCtx.lineWidth = 4;
    bCtx.beginPath();
    bCtx.moveTo(p, 0);
    bCtx.lineTo(p, size);
    bCtx.stroke();
    bCtx.beginPath();
    bCtx.moveTo(0, p);
    bCtx.lineTo(size, p);
    bCtx.stroke();
  }

  // Tarnished bronze corner rivets at intersections
  ctx.fillStyle = 'rgba(176, 137, 84, 0.42)';
  rCtx.fillStyle = '#686868';
  for (let x = 0; x <= size; x += step * 2) {
    for (let y = 0; y <= size; y += step * 2) {
      ctx.fillRect(x - 3, y - 3, 6, 6);
      rCtx.fillRect(x - 3, y - 3, 6, 6);
    }
  }

  const colorMap = new THREE.CanvasTexture(colorCanvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.wrapS = THREE.RepeatWrapping;
  colorMap.wrapT = THREE.RepeatWrapping;
  colorMap.repeat.set(5, 3.5);
  colorMap.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(5, 3.5);
  bumpMap.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(5, 3.5);
  roughnessMap.anisotropy = maxAnisotropy;

  return { colorMap, bumpMap, roughnessMap };
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.28)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface PaddleAssembly {
  group: THREE.Group;
  coreMat: THREE.MeshStandardMaterial;
  warriorBody: THREE.Group;
  shieldArm: THREE.Group;
  swordArm: THREE.Group;
  guardDome: THREE.Mesh;
  laserWings: THREE.Group;
  parryArc: THREE.Mesh;
  parryMat: THREE.MeshStandardMaterial;
  shadowMesh: THREE.Mesh;
}

/**
 * 3D Armored Vanguard Warrior standing on a compact stone-bronze parry sled.
 * Holds a raised Tower Shield (left) and Broadsword (right), visibly widens when eating Chicken Drumsticks!
 */
export function createPaddleAssembly(
  shadowTex: THREE.CanvasTexture,
  stoneMaps: StoneMaterialMaps
): PaddleAssembly {
  const group = new THREE.Group();

  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x3b404d,
    map: stoneMaps.grainMap,
    bumpMap: stoneMaps.bumpMap,
    bumpScale: 0.03,
    metalness: 0.78,
    roughness: 0.44,
  });
  const bronzeMat = new THREE.MeshStandardMaterial({
    color: 0xb89054,
    metalness: 0.86,
    roughness: 0.3,
  });
  const capeMat = new THREE.MeshStandardMaterial({
    color: 0x8f2d2a,
    roughness: 0.88,
    metalness: 0.08,
  });
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0xe09f3e,
    emissive: 0xe09f3e,
    emissiveIntensity: 1.5,
    metalness: 0.25,
    roughness: 0.22,
  });
  const steelBladeMat = new THREE.MeshStandardMaterial({
    color: 0xd8dee9,
    metalness: 0.92,
    roughness: 0.18,
  });

  // 1. Compact wide stone-bronze rebound crossbar beneath warrior (clearly marks exact catch width)
  const sledShape = new THREE.Shape();
  sledShape.moveTo(-1.46, -0.15);
  sledShape.lineTo(1.46, -0.15);
  sledShape.lineTo(1.64, 0);
  sledShape.lineTo(1.42, 0.16);
  sledShape.lineTo(-1.42, 0.16);
  sledShape.lineTo(-1.64, 0);
  sledShape.closePath();

  const sledGeo = new THREE.ExtrudeGeometry(sledShape, {
    depth: 0.12,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.03,
    bevelSegments: 2,
  });
  sledGeo.center();
  sledGeo.rotateX(Math.PI / 2);
  const sled = new THREE.Mesh(sledGeo, ironMat);
  sled.position.y = 0.11;
  sled.castShadow = true;
  sled.receiveShadow = true;
  group.add(sled);

  const frontEnergyBar = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.07, 0.08), coreMat);
  frontEnergyBar.position.set(0, 0.16, -0.16);
  group.add(frontEnergyBar);

  // 2. Articulated Armored Warrior centered on the sled
  const warriorBody = new THREE.Group();
  warriorBody.position.set(0, 0.18, 0.04);

  // Boots / Legs
  const legGeo = new THREE.BoxGeometry(0.24, 0.34, 0.28);
  const legL = new THREE.Mesh(legGeo, ironMat);
  legL.position.set(-0.22, 0.17, 0);
  const legR = new THREE.Mesh(legGeo, ironMat);
  legR.position.set(0.22, 0.17, 0);

  // Cuirass Torso + Bronze Belt + Breast Emblem
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.56, 0.42), ironMat);
  torso.position.set(0, 0.58, 0);
  torso.castShadow = true;

  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.1, 0.46), bronzeMat);
  belt.position.set(0, 0.36, 0);

  const chestGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), coreMat);
  chestGem.position.set(0, 0.62, -0.22);

  // Flowing Crimson Cape behind Warrior
  const cape = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.64, 0.08), capeMat);
  cape.position.set(0, 0.5, 0.28);
  cape.rotation.x = 0.22;

  // Shoulder Pauldrons
  const pauldronGeo = new THREE.BoxGeometry(0.32, 0.24, 0.42);
  const pauldronL = new THREE.Mesh(pauldronGeo, bronzeMat);
  pauldronL.position.set(-0.46, 0.8, 0);
  pauldronL.rotation.z = 0.22;
  const pauldronR = new THREE.Mesh(pauldronGeo, bronzeMat);
  pauldronR.position.set(0.46, 0.8, 0);
  pauldronR.rotation.z = -0.22;

  // Knight Helmet + Visor Slit + Plume
  const helm = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.38, 0.4), ironMat);
  helm.position.set(0, 1.06, 0);
  helm.castShadow = true;
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.07, 0.06), coreMat);
  visor.position.set(0, 1.06, -0.2);
  const crest = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.18, 0.46), capeMat);
  crest.position.set(0, 1.3, 0.04);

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

  // 3. Left Arm + Tower Shield (protects front & thrusts during Parry/Block)
  const shieldArm = new THREE.Group();
  shieldArm.position.set(-0.58, 0.62, -0.18);
  const shieldPlate = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.68, 0.1), ironMat);
  const shieldRim = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.14, 0.12), bronzeMat);
  shieldRim.position.y = 0.24;
  const shieldBoss = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.14, 8), coreMat);
  shieldBoss.rotation.x = Math.PI / 2;
  shieldBoss.position.z = -0.05;
  shieldArm.add(shieldPlate, shieldRim, shieldBoss);
  warriorBody.add(shieldArm);

  // 4. Right Arm + Greatsword (swings forward on strikes)
  const swordArm = new THREE.Group();
  swordArm.position.set(0.58, 0.62, -0.12);
  const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.28, 8), bronzeMat);
  hilt.rotation.x = Math.PI / 2;
  const crossguard = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.07, 0.08), bronzeMat);
  crossguard.position.z = -0.14;
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.05, 0.92), steelBladeMat);
  blade.position.z = -0.62;
  swordArm.add(hilt, crossguard, blade);
  warriorBody.add(swordArm);

  group.add(warriorBody);

  // 5. Twin Crossbow / Sword-Wave Emitters (visible when Laser buff active)
  const laserWings = new THREE.Group();
  const barrelTipMat = new THREE.MeshStandardMaterial({
    color: 0xd9534f,
    emissive: 0xd9534f,
    emissiveIntensity: 1.8,
    roughness: 0.2,
  });
  for (const side of [-1, 1]) {
    const mount = new THREE.Group();
    mount.position.set(side * 1.28, 0.42, -0.05);
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.2, 0.36), bronzeMat);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.065, 0.46, 10), ironMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.02, -0.28);
    const muzzle = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.024, 8, 14), barrelTipMat);
    muzzle.position.set(0, 0.02, -0.5);
    mount.add(housing, barrel, muzzle);
    laserWings.add(mount);
  }
  laserWings.visible = false;
  group.add(laserWings);

  // 6. Active Guard Ward Dome (when Iron Bastion / Hold Block active)
  const guardMat = new THREE.MeshStandardMaterial({
    color: 0x93c5fd,
    emissive: 0x5b9bd5,
    emissiveIntensity: 1.1,
    transparent: true,
    opacity: 0.34,
    roughness: 0.25,
  });
  const guardDome = new THREE.Mesh(
    new THREE.SphereGeometry(1.42, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.48),
    guardMat
  );
  guardDome.scale.set(1.2, 0.72, 0.6);
  guardDome.position.set(0, 0.15, -0.15);
  guardDome.visible = false;
  group.add(guardDome);

  // 7. 3D Arcane Parry Shield Arc (visible when Shift / Parry triggered)
  const parryMat = new THREE.MeshStandardMaterial({
    color: 0xf4d06f,
    emissive: 0xe09f3e,
    emissiveIntensity: 2.2,
    transparent: true,
    opacity: 0.88,
    roughness: 0.15,
  });
  const parryArc = new THREE.Mesh(
    new THREE.TorusGeometry(1.74, 0.09, 8, 28, Math.PI * 0.72),
    parryMat
  );
  parryArc.rotation.x = Math.PI / 2;
  parryArc.rotation.z = Math.PI * 1.14;
  parryArc.position.set(0, 0.38, 0.35);
  parryArc.visible = false;
  group.add(parryArc);

  // Contact shadow disc
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity: 0.54,
    depthWrite: false,
  });
  const shadowMesh = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 1.25), shadowMat);
  shadowMesh.rotation.x = -Math.PI / 2;
  shadowMesh.position.y = 0.015;
  group.add(shadowMesh);

  return {
    group,
    coreMat,
    warriorBody,
    shieldArm,
    swordArm,
    guardDome,
    laserWings,
    parryArc,
    parryMat,
    shadowMesh,
  };
}

export interface BallAssembly {
  group: THREE.Group;
  gyroRing: THREE.Mesh;
  cage: THREE.Mesh;
  coreMat: THREE.MeshStandardMaterial;
}

export function createBallAssembly(shadowTex: THREE.CanvasTexture): BallAssembly {
  const group = new THREE.Group();

  const coreMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0x5b9bd5,
    emissiveIntensity: 2.1,
    roughness: 0.16,
    metalness: 0.15,
  });
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 16), coreMat);
  core.position.y = 0.28;
  core.castShadow = true;
  group.add(core);

  const cageMat = new THREE.MeshStandardMaterial({
    color: 0xb08954,
    emissive: 0x5b9bd5,
    emissiveIntensity: 0.75,
    metalness: 0.85,
    roughness: 0.28,
    wireframe: true,
  });
  const cage = new THREE.Mesh(new THREE.IcosahedronGeometry(0.24, 0), cageMat);
  cage.position.y = 0.28;
  group.add(cage);

  const ringMat = new THREE.MeshStandardMaterial({
    color: 0xd6c7b2,
    emissive: 0xe09f3e,
    emissiveIntensity: 0.35,
    metalness: 0.88,
    roughness: 0.24,
  });
  const gyroRing = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.032, 8, 20), ringMat);
  gyroRing.position.y = 0.28;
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
 * Weathered carved ruin stone / bronze fortification bricks (matte mineral roughness + grain bump).
 */
export function createBrickAssembly(
  kind: BrickKind,
  colorHex: string,
  worldW: number,
  worldD: number,
  shadowTex: THREE.CanvasTexture,
  stoneMaps: StoneMaterialMaps
): {
  group: THREE.Group;
  bodyMat: THREE.MeshStandardMaterial;
  coreMesh?: THREE.Mesh;
} {
  const group = new THREE.Group();
  const baseColor = new THREE.Color(colorHex);

  const shape = new THREE.Shape();
  const hw = worldW * 0.48;
  const hd = worldD * 0.46;
  const r = 0.05;
  shape.moveTo(-hw + r, -hd);
  shape.lineTo(hw - r, -hd);
  shape.quadraticCurveTo(hw, -hd, hw, -hd + r);
  shape.lineTo(hw, hd - r);
  shape.quadraticCurveTo(hw, hd, hw - r, hd);
  shape.lineTo(-hw + r, hd);
  shape.quadraticCurveTo(-hw, hd, -hw, hd - r);
  shape.lineTo(-hw, -hd + r);
  shape.quadraticCurveTo(-hw, -hd, -hw + r, -hd);

  const height = kind === 'steel' ? 0.56 : kind === 'armored' ? 0.48 : 0.36;
  const baseGeo = new THREE.ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.035,
    bevelSegments: 2,
  });
  baseGeo.rotateX(-Math.PI / 2);

  const isMetal = kind === 'armored' || kind === 'steel';
  const bodyMat = new THREE.MeshStandardMaterial({
    color: kind === 'steel' ? 0x424754 : baseColor,
    map: stoneMaps.grainMap,
    bumpMap: stoneMaps.bumpMap,
    bumpScale: isMetal ? 0.035 : 0.075,
    roughnessMap: stoneMaps.roughnessMap,
    roughness: isMetal ? 0.52 : 0.94, // Matte carved mineral stone
    metalness: isMetal ? 0.78 : 0.08,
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
    // Carved dark iron socket + restrained glowing rune core
    const bezelMat = new THREE.MeshStandardMaterial({
      color: 0x1d2028,
      metalness: 0.65,
      roughness: 0.65,
    });
    const bezel = new THREE.Mesh(new THREE.BoxGeometry(worldW * 0.64, 0.04, worldD * 0.34), bezelMat);
    bezel.position.y = height + 0.06;
    const runeMat = new THREE.MeshStandardMaterial({
      color: baseColor,
      emissive: baseColor,
      emissiveIntensity: 0.55,
      roughness: 0.4,
      metalness: 0.15,
    });
    const inlay = new THREE.Mesh(new THREE.BoxGeometry(worldW * 0.48, 0.055, worldD * 0.16), runeMat);
    inlay.position.y = height + 0.075;
    group.add(bezel, inlay);
  } else if (kind === 'armored') {
    // Forged iron cross-strap + 4 bronze rivets
    const strapMat = new THREE.MeshStandardMaterial({
      color: 0x262932,
      metalness: 0.85,
      roughness: 0.48,
    });
    const strap = new THREE.Mesh(new THREE.BoxGeometry(worldW * 0.88, 0.06, worldD * 0.24), strapMat);
    strap.position.y = height + 0.06;
    group.add(strap);

    const rivetMat = new THREE.MeshStandardMaterial({ color: 0xb08954, metalness: 0.88, roughness: 0.3 });
    const boltGeo = new THREE.CylinderGeometry(0.045, 0.045, 0.08, 6);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const bolt = new THREE.Mesh(boltGeo, rivetMat);
        bolt.position.set(sx * worldW * 0.34, height + 0.06, sz * worldD * 0.26);
        group.add(bolt);
      }
    }
  } else if (kind === 'explosive') {
    // Cracked magma core inside iron collar
    const collarMat = new THREE.MeshStandardMaterial({
      color: 0x2a2420,
      metalness: 0.78,
      roughness: 0.55,
    });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.045, 6, 8), collarMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = height + 0.07;
    group.add(ring);

    const orbMat = new THREE.MeshStandardMaterial({
      color: 0xfde047,
      emissive: 0xea580c,
      emissiveIntensity: 2.0,
      roughness: 0.25,
    });
    coreMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), orbMat);
    coreMesh.position.y = height + 0.15;
    group.add(coreMesh);
  } else if (kind === 'moving') {
    // Floating jade stone sled with bronze stabilizer fins
    const finMat = new THREE.MeshStandardMaterial({
      color: 0xb08954,
      metalness: 0.82,
      roughness: 0.35,
    });
    const finL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, worldD * 0.82), finMat);
    finL.position.set(-worldW * 0.42, height * 0.65, 0);
    const finR = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, worldD * 0.82), finMat);
    finR.position.set(worldW * 0.42, height * 0.65, 0);
    group.add(finL, finR);
  } else if (kind === 'steel') {
    // Heavy carved obsidian capstone
    const capMat = new THREE.MeshStandardMaterial({
      color: 0x363b47,
      map: stoneMaps.grainMap,
      bumpMap: stoneMaps.bumpMap,
      bumpScale: 0.04,
      metalness: 0.68,
      roughness: 0.55,
    });
    const cap = new THREE.Mesh(new THREE.BoxGeometry(worldW * 0.64, 0.12, worldD * 0.56), capMat);
    cap.position.y = height + 0.08;
    group.add(cap);
  }

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(worldW * 1.1, worldD * 1.15),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.45, depthWrite: false })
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
 * High-detail articulated 3D Monster Sculptures (14-18 parts each with wings, horns, eyes, claws, staves & rings).
 */
export function createEnemyAssembly(
  kind: EnemyKind,
  shadowTex: THREE.CanvasTexture,
  stoneMaps: StoneMaterialMaps
): EnemyAssembly {
  const group = new THREE.Group();

  const stoneMat = new THREE.MeshStandardMaterial({
    color: kind === 'dasher' ? 0x2f3342 : kind === 'obelisk' ? 0x3f3852 : 0x57524c,
    map: stoneMaps.grainMap,
    bumpMap: stoneMaps.bumpMap,
    bumpScale: 0.055,
    roughnessMap: stoneMaps.roughnessMap,
    roughness: 0.84,
    metalness: 0.18,
  });

  const bronzeMat = new THREE.MeshStandardMaterial({
    color: 0xb89054,
    metalness: 0.86,
    roughness: 0.3,
  });

  const cloakMat = new THREE.MeshStandardMaterial({
    color: kind === 'obelisk' ? 0x3b2259 : 0x6e2323,
    roughness: 0.88,
    metalness: 0.08,
  });

  const coreMat = new THREE.MeshStandardMaterial({
    color: kind === 'obelisk' ? 0xc084fc : 0xf87171,
    emissive: kind === 'obelisk' ? 0x9333ea : 0xdc2626,
    emissiveIntensity: 1.9,
    roughness: 0.18,
  });

  let coreMesh: THREE.Mesh;
  let wingL: THREE.Group | undefined;
  let wingR: THREE.Group | undefined;
  let haloRing: THREE.Mesh | undefined;

  if (kind === 'turret') {
    // Winged Horned Gargoyle Fiend
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.62, 0.24, 8), stoneMat);
    plinth.position.y = 0.12;

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.56, 0.5), stoneMat);
    torso.position.set(0, 0.54, 0);
    torso.castShadow = true;

    const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.3, 0.54), bronzeMat);
    chestPlate.position.set(0, 0.56, 0.04);

    // Sculpted Horned Demon Head + Glowing Eyes + Mortar Jaw
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.38, 0.42), stoneMat);
    head.position.set(0, 0.96, 0.14);
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), coreMat);
    eyeL.position.set(-0.11, 1.0, 0.36);
    const eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), coreMat);
    eyeR.position.set(0.11, 1.0, 0.36);

    const hornGeo = new THREE.ConeGeometry(0.08, 0.38, 6);
    const hornL = new THREE.Mesh(hornGeo, bronzeMat);
    hornL.position.set(-0.2, 1.24, 0.08);
    hornL.rotation.z = 0.38;
    hornL.rotation.x = -0.25;
    const hornR = new THREE.Mesh(hornGeo, bronzeMat);
    hornR.position.set(0.2, 1.24, 0.08);
    hornR.rotation.z = -0.38;
    hornR.rotation.x = -0.25;

    const cannonSnout = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.2, 0.48, 8), bronzeMat);
    cannonSnout.rotation.x = Math.PI / 2;
    cannonSnout.position.set(0, 0.58, 0.38);

    // Articulated Multi-Segment Bat Wings
    wingL = new THREE.Group();
    wingL.position.set(-0.34, 0.72, -0.1);
    const wUpperL = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.42, 0.08), stoneMat);
    wUpperL.position.set(-0.32, 0.1, 0);
    wUpperL.rotation.z = 0.24;
    const wTipL = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.5, 4), cloakMat);
    wTipL.position.set(-0.66, 0.18, 0);
    wTipL.rotation.z = Math.PI / 2.2;
    wingL.add(wUpperL, wTipL);

    wingR = new THREE.Group();
    wingR.position.set(0.34, 0.72, -0.1);
    const wUpperR = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.42, 0.08), stoneMat);
    wUpperR.position.set(0.32, 0.1, 0);
    wUpperR.rotation.z = -0.24;
    const wTipR = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.5, 4), cloakMat);
    wTipR.position.set(0.66, 0.18, 0);
    wTipR.rotation.z = -Math.PI / 2.2;
    wingR.add(wUpperR, wTipR);

    coreMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), coreMat);
    coreMesh.position.set(0, 0.58, 0.62);

    group.add(plinth, torso, chestPlate, head, eyeL, eyeR, hornL, hornR, cannonSnout, wingL, wingR, coreMesh);
  } else if (kind === 'dasher') {
    // Articulated Obsidian Wolf-Knight / Hellhound Charger
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.44, 0.88), stoneMat);
    body.position.set(0, 0.46, 0);
    body.castShadow = true;

    const shoulderArmor = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.3, 0.42), bronzeMat);
    shoulderArmor.position.set(0, 0.58, 0.22);

    const skullHelm = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.56, 5), stoneMat);
    skullHelm.rotation.x = Math.PI / 2;
    skullHelm.position.set(0, 0.66, 0.58);

    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), coreMat);
    eyeL.position.set(-0.1, 0.72, 0.62);
    const eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), coreMat);
    eyeR.position.set(0.1, 0.72, 0.62);

    // Spine spikes + tattered crimson cloak tail
    for (let s = 0; s < 3; s++) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.26, 4), bronzeMat);
      spike.position.set(0, 0.8 - s * 0.04, 0.2 - s * 0.24);
      spike.rotation.x = -0.35;
      group.add(spike);
    }

    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.56), cloakMat);
    tail.position.set(0, 0.56, -0.58);
    tail.rotation.x = -0.25;

    // 4 Clawed Legs / Scythe Limbs
    const legGeo = new THREE.BoxGeometry(0.16, 0.38, 0.18);
    const fL = new THREE.Mesh(legGeo, stoneMat);
    fL.position.set(-0.3, 0.2, 0.3);
    const fR = new THREE.Mesh(legGeo, stoneMat);
    fR.position.set(0.3, 0.2, 0.3);
    const bL = new THREE.Mesh(legGeo, stoneMat);
    bL.position.set(-0.28, 0.2, -0.28);
    const bR = new THREE.Mesh(legGeo, stoneMat);
    bR.position.set(0.28, 0.2, -0.28);

    wingL = new THREE.Group();
    wingL.position.set(-0.42, 0.45, 0.28);
    const scytheL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.14, 0.62), bronzeMat);
    scytheL.position.set(-0.08, -0.06, 0.24);
    wingL.add(scytheL);

    wingR = new THREE.Group();
    wingR.position.set(0.42, 0.45, 0.28);
    const scytheR = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.14, 0.62), bronzeMat);
    scytheR.position.set(0.08, -0.06, 0.24);
    wingR.add(scytheR);

    coreMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), coreMat);
    coreMesh.position.set(0, 0.82, 0.16);

    group.add(body, shoulderArmor, skullHelm, eyeL, eyeR, tail, fL, fR, bL, bR, wingL, wingR, coreMesh);
  } else {
    // Floating Hooded Rune Lich / Priest with Halo Rings & Crystal Staff
    const robe = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.46, 0.88, 8), cloakMat);
    robe.position.y = 0.56;
    robe.castShadow = true;

    const shoulders = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.2, 0.36), stoneMat);
    shoulders.position.y = 0.96;

    const hood = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.48, 6), cloakMat);
    hood.position.set(0, 1.24, 0);

    const skullMask = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.22), stoneMat);
    skullMask.position.set(0, 1.14, 0.08);

    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), coreMat);
    eyeL.position.set(-0.06, 1.15, 0.2);
    const eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), coreMat);
    eyeR.position.set(0.06, 1.15, 0.2);

    // Floating Staff on right side
    const staffShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.1, 6), bronzeMat);
    staffShaft.position.set(0.46, 0.72, 0.12);
    coreMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), coreMat);
    coreMesh.position.set(0.46, 1.32, 0.12);

    haloRing = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.04, 8, 22), bronzeMat);
    haloRing.position.set(0, 0.92, -0.05);

    const lowerRing = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.035, 8, 20), coreMat);
    lowerRing.rotation.x = Math.PI / 2;
    lowerRing.position.y = 0.22;

    group.add(robe, shoulders, hood, skullMask, eyeL, eyeR, staffShaft, coreMesh, haloRing, lowerRing);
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

export function createPowerUpArtifact(
  kind: PowerUpKind,
  shadowTex: THREE.CanvasTexture
): THREE.Group {
  const root = new THREE.Group();
  const artifact = new THREE.Group();
  artifact.position.y = 0.42;

  const bronzeMat = new THREE.MeshStandardMaterial({
    color: 0xc9a875,
    metalness: 0.88,
    roughness: 0.28,
  });

  if (kind === 'multiball') {
    const glowMat = new THREE.MeshStandardMaterial({
      color: 0x5b9bd5,
      emissive: 0x5b9bd5,
      emissiveIntensity: 1.5,
      roughness: 0.2,
    });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.04, 10, 24), bronzeMat);
    ring.rotation.x = Math.PI / 3;
    artifact.add(ring);
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3;
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 12), glowMat);
      orb.position.set(Math.cos(a) * 0.22, Math.sin(a) * 0.12, Math.sin(a) * 0.22);
      artifact.add(orb);
    }
  } else if (kind === 'laser') {
    const redGlow = new THREE.MeshStandardMaterial({
      color: 0xd9534f,
      emissive: 0xd9534f,
      emissiveIntensity: 1.6,
      roughness: 0.2,
    });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.2, 0.34), bronzeMat);
    const cell = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.32, 12), redGlow);
    cell.rotation.z = Math.PI / 2;
    cell.position.y = 0.12;
    const b1 = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 0.36, 10), bronzeMat);
    b1.rotation.x = Math.PI / 2;
    b1.position.set(-0.12, 0, -0.26);
    const b2 = b1.clone();
    b2.position.set(0.12, 0, -0.26);
    artifact.add(body, cell, b1, b2);
  } else if (kind === 'wide') {
    // Sculpted 3D Golden Roast Chicken Drumstick!
    const roastMat = new THREE.MeshStandardMaterial({
      color: 0xc96a24,
      emissive: 0x7c3608,
      emissiveIntensity: 0.55,
      roughness: 0.58,
      metalness: 0.08,
    });
    const glazeMat = new THREE.MeshStandardMaterial({
      color: 0xf4a840,
      emissive: 0xd97706,
      emissiveIntensity: 0.45,
      roughness: 0.36,
    });
    const boneMat = new THREE.MeshStandardMaterial({
      color: 0xf8f4ec,
      roughness: 0.5,
      metalness: 0.05,
    });

    const meatBulb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 12), roastMat);
    meatBulb.scale.set(1.35, 0.92, 0.95);
    meatBulb.position.set(-0.08, 0.02, 0);

    const shank = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.34, 10), glazeMat);
    shank.rotation.z = -Math.PI / 2;
    shank.position.set(0.14, 0.02, 0);

    const boneStick = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.055, 0.28, 8), boneMat);
    boneStick.rotation.z = Math.PI / 2;
    boneStick.position.set(0.32, 0.02, 0);

    const knuckleA = new THREE.Mesh(new THREE.SphereGeometry(0.062, 8, 8), boneMat);
    knuckleA.position.set(0.45, 0.05, 0.04);
    const knuckleB = new THREE.Mesh(new THREE.SphereGeometry(0.062, 8, 8), boneMat);
    knuckleB.position.set(0.45, -0.02, -0.04);

    artifact.add(meatBulb, shank, boneStick, knuckleA, knuckleB);
  } else if (kind === 'shield') {
    const plumGlow = new THREE.MeshStandardMaterial({
      color: 0x9d6bc9,
      emissive: 0x9d6bc9,
      emissiveIntensity: 1.6,
      roughness: 0.2,
    });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.3, 0.12, 6), bronzeMat);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2), plumGlow);
    dome.position.y = 0.06;
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.03, 8, 18), plumGlow);
    collar.rotation.x = Math.PI / 2;
    artifact.add(base, dome, collar);
  } else {
    const amberGlow = new THREE.MeshStandardMaterial({
      color: 0x4ea885,
      emissive: 0x4ea885,
      emissiveIntensity: 1.7,
      roughness: 0.15,
    });
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), amberGlow);
    const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.03, 8, 20), bronzeMat);
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.03, 8, 20), bronzeMat);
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
 * Towering Armored Abyssal Titan Colossus Boss (sculpted helm, spiked pauldrons, gauntlet cannons, rune core).
 */
export function createBossAssembly(
  shadowTex: THREE.CanvasTexture,
  stoneMaps: StoneMaterialMaps
): BossAssembly {
  const group = new THREE.Group();

  const hullMat = new THREE.MeshStandardMaterial({
    color: 0x353846,
    map: stoneMaps.grainMap,
    bumpMap: stoneMaps.bumpMap,
    bumpScale: 0.055,
    roughnessMap: stoneMaps.roughnessMap,
    roughness: 0.82,
    metalness: 0.3,
  });
  const bronzeMat = new THREE.MeshStandardMaterial({
    color: 0xb89054,
    metalness: 0.88,
    roughness: 0.28,
  });
  const capeMat = new THREE.MeshStandardMaterial({
    color: 0x732424,
    roughness: 0.88,
    metalness: 0.08,
  });
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0xe09f3e,
    emissive: 0xe09f3e,
    emissiveIntensity: 2.1,
    roughness: 0.14,
  });
  const emitterMat = new THREE.MeshStandardMaterial({
    color: 0xd9534f,
    emissive: 0xd9534f,
    emissiveIntensity: 1.9,
    roughness: 0.18,
  });

  // 1. Armored Lower Waist Bastion
  const waist = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.45, 0.56, 8), hullMat);
  waist.position.y = 0.32;
  waist.castShadow = true;
  group.add(waist);

  // 2. Massive Armored Torso Chestplate
  const chest = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.96, 1.25), hullMat);
  chest.position.set(0, 0.96, 0);
  chest.castShadow = true;
  group.add(chest);

  const beltTrim = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.18, 1.32), bronzeMat);
  beltTrim.position.set(0, 0.56, 0);
  group.add(beltTrim);

  // Tattered Warlord Mantle
  const mantle = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.1, 0.14), capeMat);
  mantle.position.set(0, 0.86, -0.68);
  mantle.rotation.x = -0.15;
  group.add(mantle);

  // 3. Spiked Shoulder Pauldrons
  for (const side of [-1, 1]) {
    const pauldron = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.62, 1.15), bronzeMat);
    pauldron.position.set(side * 1.56, 1.28, 0);
    pauldron.rotation.z = -side * 0.2;
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.58, 5), bronzeMat);
    spike.position.set(side * 1.66, 1.72, 0);
    spike.rotation.z = -side * 0.25;
    group.add(pauldron, spike);
  }

  // 4. Horned Titan Helm + Glowing Crimson Visor Slit
  const helm = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.72, 0.82), hullMat);
  helm.position.set(0, 1.64, 0.12);
  const crown = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.16, 0.88), bronzeMat);
  crown.position.set(0, 1.94, 0.12);
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.12, 0.1), emitterMat);
  visor.position.set(0, 1.64, 0.54);

  const hornGeo = new THREE.ConeGeometry(0.16, 0.72, 6);
  const hornL = new THREE.Mesh(hornGeo, bronzeMat);
  hornL.position.set(-0.48, 2.04, 0.08);
  hornL.rotation.z = 0.45;
  const hornR = new THREE.Mesh(hornGeo, bronzeMat);
  hornR.position.set(0.48, 2.04, 0.08);
  hornR.rotation.z = -0.45;
  group.add(helm, crown, visor, hornL, hornR);

  // 5. Articulated Twin Siege Gauntlet Cannon Arms
  const leftArm = new THREE.Group();
  leftArm.position.set(-1.68, 0.88, 0.18);
  const armBlockL = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.58, 0.92), hullMat);
  armBlockL.position.set(0, -0.1, 0.34);
  const barrelL = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.72, 10), bronzeMat);
  barrelL.rotation.x = Math.PI / 2;
  barrelL.position.set(0, -0.1, 0.74);
  const muzzleLeft = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.055, 8, 16), emitterMat);
  muzzleLeft.position.set(0, -0.1, 1.12);
  leftArm.add(armBlockL, barrelL, muzzleLeft);

  const rightArm = new THREE.Group();
  rightArm.position.set(1.68, 0.88, 0.18);
  const armBlockR = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.58, 0.92), hullMat);
  armBlockR.position.set(0, -0.1, 0.34);
  const barrelR = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.72, 10), bronzeMat);
  barrelR.rotation.x = Math.PI / 2;
  barrelR.position.set(0, -0.1, 0.74);
  const muzzleRight = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.055, 8, 16), emitterMat);
  muzzleRight.position.set(0, -0.1, 1.12);
  rightArm.add(armBlockR, barrelR, muzzleRight);
  group.add(leftArm, rightArm);

  // 6. Exposed Solar Chest Reactor Core
  const coreGroup = new THREE.Group();
  coreGroup.position.set(0, 1.0, 0.66);
  const coreCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), coreMat);
  const containmentRing = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.05, 8, 22), bronzeMat);
  const verticalRing = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.04, 8, 22), emitterMat);
  verticalRing.rotation.y = Math.PI / 2;
  coreGroup.add(coreCrystal, containmentRing, verticalRing);
  group.add(coreGroup);

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(5.6, 2.4),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.55, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.015;
  group.add(shadow);

  return { group, hullMat, coreGroup, coreMat, muzzleLeft, muzzleRight, leftArm, rightArm };
}
