import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ARENA_HEIGHT, ARENA_TOP_RAIL, ARENA_WALL_MARGIN, ARENA_WIDTH } from './constants';
import {
  ARENA_CENTER_X,
  BallAssembly,
  BossAssembly,
  createBallAssembly,
  createBossAssembly,
  createBrickAssembly,
  createContactShadowTexture,
  createDeckTextures,
  createEnemyAssembly,
  createPaddleAssembly,
  createPowerUpArtifact,
  createStoneMaterialMaps,
  EnemyAssembly,
  PaddleAssembly,
  StoneMaterialMaps,
  toWorldX,
  toWorldZ,
  WORLD_SCALE,
} from './models3d';
import { RenderState } from './renderer';

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();
const _raycaster = new THREE.Raycaster();
const _ndc = new THREE.Vector2();
const _plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _hitPoint = new THREE.Vector3();

const PARTICLE_INSTANCES = 400;

export function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class ThreeArenaRenderer {
  public readonly renderer: THREE.WebGLRenderer;
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;
  public readonly isSoftwareGl: boolean;

  private mountEl: HTMLElement;
  private shadowTex: THREE.CanvasTexture;
  private stoneMaps: StoneMaterialMaps;
  private deckTextures: {
    colorMap: THREE.CanvasTexture;
    bumpMap: THREE.CanvasTexture;
    roughnessMap: THREE.CanvasTexture;
  };

  private paddleAssembly: PaddleAssembly;
  private shieldBeamMesh: THREE.Mesh;
  private shieldBeamMat: THREE.MeshStandardMaterial;
  private brazierFlames: THREE.Mesh[] = [];

  private ballMap = new Map<number, BallAssembly>();
  private brickMap = new Map<
    number,
    { group: THREE.Group; bodyMat: THREE.MeshStandardMaterial; coreMesh?: THREE.Mesh; baseColor: THREE.Color }
  >();
  private enemyMap = new Map<number, EnemyAssembly>();
  private powerUpMap = new Map<number, THREE.Group>();
  private laserMap = new Map<number, THREE.Mesh>();
  private projMap = new Map<number, THREE.Mesh>();
  private telegraphLines: THREE.Mesh[] = [];

  private bossAssembly: BossAssembly;
  private particleInstanced: THREE.InstancedMesh;

  private laserGeo = new THREE.BoxGeometry(0.11, 0.14, 0.58);
  private laserMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xd9534f,
    emissiveIntensity: 2.0,
    roughness: 0.2,
  });
  private projGeo = new THREE.OctahedronGeometry(0.22, 0);
  private hostileProjMat = new THREE.MeshStandardMaterial({
    color: 0xf87171,
    emissive: 0xdc2626,
    emissiveIntensity: 1.9,
    roughness: 0.22,
  });
  private deflectedProjMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xe09f3e,
    emissiveIntensity: 2.4,
    roughness: 0.14,
  });

  private baseCamPos = new THREE.Vector3(0, 17.8, 13.6);
  private baseLookAt = new THREE.Vector3(0, 0, 0.2);

  constructor(mountEl: HTMLElement) {
    this.mountEl = mountEl;
    this.isSoftwareGl = detectSoftwareWebGL();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.setAttribute('data-testid', 'game-canvas');
    this.renderer.domElement.setAttribute('aria-label', '星陨破阵 3D 战场');
    this.renderer.domElement.tabIndex = 0;

    mountEl.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x07080d);
    this.scene.fog = new THREE.FogExp2(0x07080d, 0.016);

    this.camera = new THREE.PerspectiveCamera(
      44,
      Math.max(1, mountEl.clientWidth) / Math.max(1, mountEl.clientHeight),
      0.5,
      130
    );
    this.camera.position.copy(this.baseCamPos);
    this.camera.lookAt(this.baseLookAt);

    // Subtle studio reflection environment (kept restrained so stone reads matte)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.24;
    pmrem.dispose();

    // Warm torchlight key + cool moonlit twilight fill
    const hemi = new THREE.HemisphereLight(0x526b8f, 0x120f0c, 0.62);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffcb94, 1.78);
    keyLight.position.set(8, 22, 11);
    if (!this.isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.left = -15;
      keyLight.shadow.camera.right = 15;
      keyLight.shadow.camera.top = 12;
      keyLight.shadow.camera.bottom = -12;
      keyLight.shadow.camera.near = 4;
      keyLight.shadow.camera.far = 45;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x4b82bd, 0.64);
    rimLight.position.set(-12, 9, -14);
    this.scene.add(rimLight);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.stoneMaps = createStoneMaterialMaps(maxAniso);
    this.deckTextures = createDeckTextures(maxAniso);
    this.shadowTex = createContactShadowTexture();

    this.buildArenaEnvironment();

    // Bottom Runic Deflector Shield
    this.shieldBeamMat = new THREE.MeshStandardMaterial({
      color: 0x9d6bc9,
      emissive: 0x9d6bc9,
      emissiveIntensity: 1.7,
      transparent: true,
      opacity: 0.78,
      roughness: 0.2,
    });
    const arenaSpanW = (ARENA_WIDTH - ARENA_WALL_MARGIN * 2) * WORLD_SCALE;
    this.shieldBeamMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.09, arenaSpanW, 12),
      this.shieldBeamMat
    );
    this.shieldBeamMesh.rotation.z = Math.PI / 2;
    this.shieldBeamMesh.position.set(0, 0.22, toWorldZ(ARENA_HEIGHT - 14));
    this.shieldBeamMesh.visible = false;
    this.scene.add(this.shieldBeamMesh);

    this.paddleAssembly = createPaddleAssembly(this.shadowTex, this.stoneMaps);
    this.scene.add(this.paddleAssembly.group);

    this.bossAssembly = createBossAssembly(this.shadowTex, this.stoneMaps);
    this.bossAssembly.group.visible = false;
    this.scene.add(this.bossAssembly.group);

    const pGeo = new THREE.DodecahedronGeometry(0.11, 0);
    const pMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.6,
      metalness: 0.2,
      emissive: 0x1a1510,
    });
    this.particleInstanced = new THREE.InstancedMesh(pGeo, pMat, PARTICLE_INSTANCES);
    this.particleInstanced.frustumCulled = false;
    this.particleInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const initColor = new THREE.Color(0xe09f3e);
    for (let i = 0; i < PARTICLE_INSTANCES; i++) {
      _dummy.position.set(0, -50, 0);
      _dummy.scale.set(0, 0, 0);
      _dummy.updateMatrix();
      this.particleInstanced.setMatrixAt(i, _dummy.matrix);
      this.particleInstanced.setColorAt(i, initColor);
    }
    this.particleInstanced.instanceMatrix.needsUpdate = true;
    if (this.particleInstanced.instanceColor) {
      this.particleInstanced.instanceColor.needsUpdate = true;
    }
    this.scene.add(this.particleInstanced);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  private buildArenaEnvironment(): void {
    const innerW = (ARENA_WIDTH - ARENA_WALL_MARGIN * 2) * WORLD_SCALE;
    const innerD = (ARENA_HEIGHT - ARENA_TOP_RAIL) * WORLD_SCALE;
    const centerZ = (toWorldZ(ARENA_TOP_RAIL) + toWorldZ(ARENA_HEIGHT)) * 0.5;

    // 1. Deep obsidian chasm floor + stepped stone terrace plinth under the courtyard
    const apronMat = new THREE.MeshStandardMaterial({
      color: 0x05060b,
      roughness: 0.98,
      metalness: 0.0,
      envMapIntensity: 0.05,
    });
    const apron = new THREE.Mesh(new THREE.PlaneGeometry(110, 110), apronMat);
    apron.rotation.x = -Math.PI / 2;
    apron.position.y = -0.36;
    apron.receiveShadow = true;
    this.scene.add(apron);

    const terraceMat = new THREE.MeshStandardMaterial({
      color: 0x191b22,
      map: this.stoneMaps.grainMap,
      bumpMap: this.stoneMaps.bumpMap,
      bumpScale: 0.05,
      roughness: 0.94,
      metalness: 0.08,
    });
    const terrace = new THREE.Mesh(new THREE.BoxGeometry(innerW + 2.6, 0.34, innerD + 2.2), terraceMat);
    terrace.position.set(0, -0.19, centerZ);
    terrace.receiveShadow = true;
    this.scene.add(terrace);

    // 2. Flagstone sanctuary deck
    const deckMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.deckTextures.colorMap,
      bumpMap: this.deckTextures.bumpMap,
      bumpScale: 0.06,
      roughnessMap: this.deckTextures.roughnessMap,
      roughness: 1.0,
      metalness: 0.14,
    });
    const deck = new THREE.Mesh(new THREE.PlaneGeometry(innerW, innerD), deckMat);
    deck.rotation.x = -Math.PI / 2;
    deck.position.set(0, 0, centerZ);
    deck.receiveShadow = true;
    this.scene.add(deck);

    // 2b. Tarnished bronze inlaid center ritual ring on courtyard floor
    const bronzeInlayMat = new THREE.MeshStandardMaterial({
      color: 0xb08954,
      metalness: 0.82,
      roughness: 0.42,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const ritualRing = new THREE.Mesh(new THREE.RingGeometry(2.6, 2.74, 48), bronzeInlayMat);
    ritualRing.rotation.x = -Math.PI / 2;
    ritualRing.position.set(0, 0.02, centerZ + 0.6);
    this.scene.add(ritualRing);

    // 3. Carved Stone Parapet Walls + Bronze Trim Rails
    const parapetMat = new THREE.MeshStandardMaterial({
      color: 0x454340,
      map: this.stoneMaps.grainMap,
      bumpMap: this.stoneMaps.bumpMap,
      bumpScale: 0.05,
      roughnessMap: this.stoneMaps.roughnessMap,
      roughness: 0.9,
      metalness: 0.12,
    });

    const leftWallX = toWorldX(ARENA_WALL_MARGIN) - 0.3;
    const rightWallX = toWorldX(ARENA_WIDTH - ARENA_WALL_MARGIN) + 0.3;
    const topWallZ = toWorldZ(ARENA_TOP_RAIL) - 0.3;

    const sideGeo = new THREE.BoxGeometry(0.56, 0.64, innerD + 0.6);
    const leftWall = new THREE.Mesh(sideGeo, parapetMat);
    leftWall.position.set(leftWallX, 0.3, centerZ);
    leftWall.castShadow = true;
    leftWall.receiveShadow = true;
    const rightWall = new THREE.Mesh(sideGeo, parapetMat);
    rightWall.position.set(rightWallX, 0.3, centerZ);
    rightWall.castShadow = true;
    rightWall.receiveShadow = true;

    const topGeo = new THREE.BoxGeometry(innerW + 1.15, 0.64, 0.56);
    const topWall = new THREE.Mesh(topGeo, parapetMat);
    topWall.position.set(0, 0.3, topWallZ);
    topWall.castShadow = true;
    topWall.receiveShadow = true;

    const stripL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, innerD), bronzeInlayMat);
    stripL.position.set(leftWallX + 0.25, 0.63, centerZ);
    const stripR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, innerD), bronzeInlayMat);
    stripR.position.set(rightWallX - 0.25, 0.63, centerZ);
    const stripTop = new THREE.Mesh(new THREE.BoxGeometry(innerW, 0.08, 0.08), bronzeInlayMat);
    stripTop.position.set(0, 0.63, topWallZ + 0.25);

    this.scene.add(leftWall, rightWall, topWall, stripL, stripR, stripTop);

    // 4. Corner Stone Brazier Pillars with Ember Flame Crystals
    const pillarGeo = new THREE.CylinderGeometry(0.32, 0.44, 1.35, 8);
    const bowlGeo = new THREE.CylinderGeometry(0.46, 0.28, 0.22, 8);
    const flameGeo = new THREE.OctahedronGeometry(0.24, 0);
    const flameMat = new THREE.MeshStandardMaterial({
      color: 0xfde047,
      emissive: 0xea580c,
      emissiveIntensity: 2.2,
      roughness: 0.2,
    });

    for (const [idx, [px, pz]] of [
      [leftWallX, topWallZ],
      [rightWallX, topWallZ],
      [leftWallX, toWorldZ(ARENA_HEIGHT)],
      [rightWallX, toWorldZ(ARENA_HEIGHT)],
    ].entries()) {
      const pillar = new THREE.Mesh(pillarGeo, parapetMat);
      pillar.position.set(px, 0.66, pz);
      const bowl = new THREE.Mesh(bowlGeo, bronzeInlayMat);
      bowl.position.set(px, 1.38, pz);
      const flame = new THREE.Mesh(flameGeo, flameMat);
      flame.position.set(px, 1.66, pz);
      this.brazierFlames.push(flame);
      this.scene.add(pillar, bowl, flame);
      if (idx < 2) {
        const torchLight = new THREE.PointLight(0xf59e42, 2.8, 10, 1.6);
        torchLight.position.set(px, 2.0, pz);
        this.scene.add(torchLight);
      }
    }

    // 5. Outer Ruined Sanctuary Buttresses & Grounded Stepped Columns
    const buttressGeo = new THREE.BoxGeometry(0.55, 0.48, 0.62);
    for (let i = -2; i <= 2; i++) {
      const rz = centerZ + i * 2.8;
      const ribL = new THREE.Mesh(buttressGeo, parapetMat);
      ribL.position.set(leftWallX - 0.48, 0.22, rz);
      const ribR = new THREE.Mesh(buttressGeo, parapetMat);
      ribR.position.set(rightWallX + 0.48, 0.22, rz);
      this.scene.add(ribL, ribR);
    }

    const plinthGeo = new THREE.BoxGeometry(1.55, 0.42, 1.55);
    const monolithGeo = new THREE.BoxGeometry(0.92, 2.6, 0.92);
    const capGeo = new THREE.BoxGeometry(1.25, 0.26, 1.25);
    for (const [mx, mz, hScale] of [
      [-15.2, -7.2, 1.1],
      [15.4, -7.6, 0.85],
      [-16.0, 2.4, 0.72],
      [16.0, 2.8, 0.95],
      [-9.5, -10.8, 1.25],
      [9.5, -10.8, 0.82],
    ]) {
      const colH = 2.6 * hScale;
      const plinth = new THREE.Mesh(plinthGeo, terraceMat);
      plinth.position.set(mx, -0.15, mz);
      const col = new THREE.Mesh(monolithGeo, parapetMat);
      col.scale.y = hScale;
      col.position.set(mx, colH * 0.5 + 0.04, mz);
      const cap = new THREE.Mesh(capGeo, bronzeInlayMat);
      cap.position.set(mx, colH + 0.14, mz);
      this.scene.add(plinth, col, cap);
    }

    // Subtle bronze boundary line at bottom craft line
    const threshold = new THREE.Mesh(new THREE.PlaneGeometry(innerW, 0.06), bronzeInlayMat);
    threshold.rotation.x = -Math.PI / 2;
    threshold.position.set(0, 0.02, toWorldZ(ARENA_HEIGHT) - 0.04);
    this.scene.add(threshold);
  }

  public getCanvas(): HTMLCanvasElement {
    return this.renderer.domElement;
  }

  public resize(cssWidth: number, cssHeight: number): void {
    const w = Math.max(1, cssWidth);
    const h = Math.max(1, cssHeight);
    this.camera.aspect = w / h;

    const aspect = w / h;
    if (aspect < 1.25) {
      const zoomOut = Math.min(3.1, 1.35 / Math.max(0.42, aspect));
      this.baseCamPos.set(0, 17.8 * zoomOut, 13.6 * zoomOut);
    } else {
      this.baseCamPos.set(0, 17.8, 13.6);
    }
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  public screenToWorldX(clientX: number, clientY: number): number {
    const rect = this.renderer.domElement.getBoundingClientRect();
    _ndc.x = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    _ndc.y = -((clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
    _raycaster.setFromCamera(_ndc, this.camera);
    if (_raycaster.ray.intersectPlane(_plane, _hitPoint)) {
      const logicalX = _hitPoint.x / WORLD_SCALE + ARENA_CENTER_X;
      return Math.max(ARENA_WALL_MARGIN, Math.min(ARENA_WIDTH - ARENA_WALL_MARGIN, logicalX));
    }
    return ARENA_WIDTH / 2;
  }

  public afterDraw(cb: () => void): number {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    let timerId = 0;
    const poll = () => {
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        timerId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        timerId = window.setTimeout(cb, 80);
      }
    };
    timerId = window.setTimeout(poll, 5);
    return timerId;
  }

  public render(state: RenderState): void {
    // 1. Camera shake
    const shakeMag = state.trauma * state.trauma * 0.45;
    const sx = shakeMag > 0.005 ? (Math.random() * 2 - 1) * shakeMag : 0;
    const sz = shakeMag > 0.005 ? (Math.random() * 2 - 1) * shakeMag : 0;
    this.camera.position.set(this.baseCamPos.x + sx, this.baseCamPos.y, this.baseCamPos.z + sz);
    this.camera.lookAt(this.baseLookAt);

    // Animate corner brazier flames
    for (let i = 0; i < this.brazierFlames.length; i++) {
      const f = this.brazierFlames[i];
      f.rotation.y = state.time * 2.2 + i;
      const pulse = 1 + 0.14 * Math.sin(state.time * 9 + i * 1.7);
      f.scale.set(1, pulse, 1);
    }

    // 2. Sync Armored Warrior Paddle + Chicken Drumstick Bulk + Guard/Parry Shield + Sword Swing
    const p = state.paddle;
    this.paddleAssembly.group.position.set(toWorldX(p.x), 0, toWorldZ(p.y + p.height * 0.5));
    const widthRatio = (p.width / 132) * p.squashX;
    this.paddleAssembly.group.scale.set(widthRatio, p.squashY, 1);
    this.paddleAssembly.group.rotation.z = p.dashTimer > 0 ? -p.dashDir * 0.16 : 0;

    // Drumstick widen visibly makes the warrior chunkier; otherwise crisp stance
    if (p.wideTimer > 0) {
      this.paddleAssembly.warriorBody.scale.set(1.14, 0.94, 1.24);
    } else {
      this.paddleAssembly.warriorBody.scale.set(1, 1, 1);
    }

    // Shield arm thrusts forward when Blocking or Parrying
    if (p.parryTimer > 0 || p.blockActive) {
      this.paddleAssembly.shieldArm.position.set(-0.34, 0.66, -0.34);
      this.paddleAssembly.shieldArm.rotation.y = 0.42;
    } else {
      this.paddleAssembly.shieldArm.position.set(-0.58, 0.62, -0.18);
      this.paddleAssembly.shieldArm.rotation.y = 0;
    }

    // Greatsword arm swings on ball catches or sword-wave attacks
    if (p.swingTimer > 0) {
      const swingPhase = Math.sin((p.swingTimer / 0.18) * Math.PI);
      this.paddleAssembly.swordArm.rotation.y = 0.95 * swingPhase;
      this.paddleAssembly.swordArm.rotation.x = -0.35 * swingPhase;
    } else {
      this.paddleAssembly.swordArm.rotation.y = 0;
      this.paddleAssembly.swordArm.rotation.x = 0;
    }

    this.paddleAssembly.guardDome.visible = p.blockActive;
    this.paddleAssembly.laserWings.visible = p.laserTimer > 0;
    this.paddleAssembly.parryArc.visible = p.parryTimer > 0;
    if (p.parryTimer > 0) {
      this.paddleAssembly.parryMat.opacity = 0.55 + 0.35 * Math.sin(state.time * 40);
    }

    if (p.hitFlash > 0) {
      this.paddleAssembly.coreMat.color.setHex(0xffffff);
      this.paddleAssembly.coreMat.emissive.setHex(0xffffff);
    } else if (p.parryTimer > 0) {
      this.paddleAssembly.coreMat.color.setHex(0xfde047);
      this.paddleAssembly.coreMat.emissive.setHex(0xe09f3e);
    } else if (p.blockActive) {
      this.paddleAssembly.coreMat.color.setHex(0x93c5fd);
      this.paddleAssembly.coreMat.emissive.setHex(0x5b9bd5);
    } else if (p.stunTimer > 0) {
      const blink = Math.sin(state.time * 36) > 0 ? 0xd9534f : 0x525866;
      this.paddleAssembly.coreMat.color.setHex(blink);
      this.paddleAssembly.coreMat.emissive.setHex(blink);
    } else if (p.laserTimer > 0) {
      this.paddleAssembly.coreMat.color.setHex(0xd9534f);
      this.paddleAssembly.coreMat.emissive.setHex(0xd9534f);
    } else if (p.wideTimer > 0) {
      this.paddleAssembly.coreMat.color.setHex(0xf4a840);
      this.paddleAssembly.coreMat.emissive.setHex(0xd97706);
    } else {
      this.paddleAssembly.coreMat.color.setHex(0xe09f3e);
      this.paddleAssembly.coreMat.emissive.setHex(0xe09f3e);
    }

    // Shield Beam
    this.shieldBeamMesh.visible = p.shieldTimer > 0;
    if (p.shieldTimer > 0) {
      const blink = p.shieldTimer < 3 && Math.sin(state.time * 22) < 0 ? 0.25 : 0.78;
      this.shieldBeamMat.opacity = blink;
    }

    // 3. Sync Bricks
    const activeBrickIds = new Set<number>();
    for (const b of state.bricks) {
      activeBrickIds.add(b.id);
      let entry = this.brickMap.get(b.id);
      if (!entry) {
        const created = createBrickAssembly(
          b.kind,
          b.color,
          b.width * WORLD_SCALE,
          b.height * WORLD_SCALE,
          this.shadowTex,
          this.stoneMaps
        );
        entry = {
          ...created,
          baseColor: new THREE.Color(b.color),
        };
        this.brickMap.set(b.id, entry);
        this.scene.add(entry.group);
      }

      entry.group.position.set(
        toWorldX(b.x + b.width * 0.5),
        0,
        toWorldZ(b.y + b.height * 0.5)
      );

      if (b.dying) {
        const s = Math.max(0.01, b.deathTimer / 0.14);
        entry.group.scale.set(s, s, s);
      } else {
        entry.group.scale.set(1, 1, 1);
      }

      if (b.hitFlash > 0) {
        entry.bodyMat.color.setHex(0xffffff);
        entry.bodyMat.emissive.setHex(0xfef08a);
        entry.bodyMat.emissiveIntensity = 1.4;
      } else if (b.kind === 'armored') {
        const ratio = Math.max(0.45, b.hp / Math.max(1, b.maxHp));
        entry.bodyMat.color.copy(entry.baseColor).multiplyScalar(ratio);
        entry.bodyMat.emissive.copy(entry.baseColor);
        entry.bodyMat.emissiveIntensity = 0.1 * ratio;
      } else if (b.kind !== 'steel') {
        entry.bodyMat.color.copy(entry.baseColor);
        entry.bodyMat.emissive.copy(entry.baseColor);
        entry.bodyMat.emissiveIntensity = 0.14;
      }

      if (entry.coreMesh) {
        entry.coreMesh.rotation.y = state.time * 3 + b.id;
      }
    }
    for (const [id, entry] of this.brickMap) {
      if (!activeBrickIds.has(id)) {
        this.scene.remove(entry.group);
        this.disposeGroup(entry.group);
        this.brickMap.delete(id);
      }
    }

    // 4. Sync Active Attacking Monsters
    const activeEnemyIds = new Set<number>();
    const allTelegraphLines: Array<{ x: number; startY: number }> = [];

    for (const enemy of state.enemies) {
      activeEnemyIds.add(enemy.id);
      let eMesh = this.enemyMap.get(enemy.id);
      if (!eMesh) {
        eMesh = createEnemyAssembly(enemy.kind, this.shadowTex, this.stoneMaps);
        this.enemyMap.set(enemy.id, eMesh);
        this.scene.add(eMesh.group);
      }
      const hoverY = enemy.kind === 'obelisk' ? 0.12 + Math.sin(state.time * 3.5 + enemy.id) * 0.08 : 0;
      eMesh.group.position.set(toWorldX(enemy.x), hoverY, toWorldZ(enemy.y));
      if (enemy.dying) {
        const s = Math.max(0.01, enemy.deathTimer / 0.28);
        eMesh.group.scale.setScalar(s);
      } else {
        eMesh.group.scale.setScalar(1);
      }
      eMesh.coreMesh.rotation.y = state.time * 3.2 + enemy.id;

      if (eMesh.wingL && eMesh.wingR) {
        const flap = Math.sin(state.time * 8 + enemy.id) * 0.28;
        eMesh.wingL.rotation.z = flap;
        eMesh.wingR.rotation.z = -flap;
      }
      if (eMesh.haloRing) {
        eMesh.haloRing.rotation.z = state.time * 2.2 + enemy.id;
        eMesh.haloRing.rotation.x = Math.sin(state.time * 1.6 + enemy.id) * 0.2;
      }

      if (enemy.hitFlash > 0) {
        eMesh.bodyMat.color.setHex(0xffffff);
        eMesh.coreMat.emissiveIntensity = 2.6;
      } else {
        eMesh.bodyMat.color.setHex(
          enemy.kind === 'dasher' ? 0x2f3342 : enemy.kind === 'obelisk' ? 0x3f3852 : 0x57524c
        );
        eMesh.coreMat.emissiveIntensity = enemy.telegraphTimer > 0 ? 2.5 : 1.5;
      }

      if (enemy.telegraphTimer > 0 && !enemy.dying) {
        allTelegraphLines.push({ x: enemy.x, startY: enemy.y + enemy.height * 0.5 });
      }
    }
    for (const [id, eMesh] of this.enemyMap) {
      if (!activeEnemyIds.has(id)) {
        this.scene.remove(eMesh.group);
        this.disposeGroup(eMesh.group);
        this.enemyMap.delete(id);
      }
    }

    // 5. Sync Balls (glow & size intensify with continuous rally catches!)
    const activeBallIds = new Set<number>();
    for (const ball of state.balls) {
      activeBallIds.add(ball.id);
      let bMesh = this.ballMap.get(ball.id);
      if (!bMesh) {
        bMesh = createBallAssembly(this.shadowTex);
        this.ballMap.set(ball.id, bMesh);
        this.scene.add(bMesh.group);
      }
      bMesh.group.position.set(toWorldX(ball.x), 0, toWorldZ(ball.y));
      const rally = ball.rallyCount ?? 0;
      const spinMult = 1 + rally * 0.16;
      bMesh.cage.rotation.x += 0.08 * spinMult;
      bMesh.cage.rotation.y += 0.11 * spinMult;
      bMesh.gyroRing.rotation.x = state.time * 4 * spinMult;
      bMesh.gyroRing.rotation.z = state.time * 2.7 * spinMult;

      if (ball.charged) {
        bMesh.coreMat.color.setHex(0xfef08a);
        bMesh.coreMat.emissive.setHex(0xe09f3e);
        bMesh.coreMat.emissiveIntensity = 2.9;
        bMesh.group.scale.setScalar(1.24);
      } else if (rally >= 4) {
        bMesh.coreMat.color.setHex(0xfda4af);
        bMesh.coreMat.emissive.setHex(0xe6512e);
        bMesh.coreMat.emissiveIntensity = 2.6;
        bMesh.group.scale.setScalar(1.14);
      } else if (rally >= 2) {
        bMesh.coreMat.color.setHex(0xfde68a);
        bMesh.coreMat.emissive.setHex(0xe09f3e);
        bMesh.coreMat.emissiveIntensity = 2.3;
        bMesh.group.scale.setScalar(1.07);
      } else {
        bMesh.coreMat.color.setHex(0xfef3c7);
        bMesh.coreMat.emissive.setHex(0x5b9bd5);
        bMesh.coreMat.emissiveIntensity = 2.0;
        bMesh.group.scale.setScalar(1);
      }
    }
    for (const [id, bMesh] of this.ballMap) {
      if (!activeBallIds.has(id)) {
        this.scene.remove(bMesh.group);
        this.disposeGroup(bMesh.group);
        this.ballMap.delete(id);
      }
    }

    // 6. Sync Power-Up Artifacts
    const activeDropIds = new Set<number>();
    for (const drop of state.powerUps) {
      activeDropIds.add(drop.id);
      let dGroup = this.powerUpMap.get(drop.id);
      if (!dGroup) {
        dGroup = createPowerUpArtifact(drop.kind, this.shadowTex);
        this.powerUpMap.set(drop.id, dGroup);
        this.scene.add(dGroup);
      }
      dGroup.position.set(toWorldX(drop.x), 0, toWorldZ(drop.y));
      const spinner = dGroup.userData.spinner as THREE.Object3D | undefined;
      if (spinner) {
        spinner.rotation.y = state.time * 2.8 + drop.pulsePhase;
        spinner.position.y = 0.42 + Math.sin(state.time * 5 + drop.pulsePhase) * 0.08;
      }
    }
    for (const [id, dGroup] of this.powerUpMap) {
      if (!activeDropIds.has(id)) {
        this.scene.remove(dGroup);
        this.disposeGroup(dGroup);
        this.powerUpMap.delete(id);
      }
    }

    // 7. Sync Lasers
    const activeLaserIds = new Set<number>();
    for (const l of state.lasers) {
      activeLaserIds.add(l.id);
      let lMesh = this.laserMap.get(l.id);
      if (!lMesh) {
        lMesh = new THREE.Mesh(this.laserGeo, this.laserMat);
        this.laserMap.set(l.id, lMesh);
        this.scene.add(lMesh);
      }
      lMesh.position.set(toWorldX(l.x), 0.34, toWorldZ(l.y));
    }
    for (const [id, lMesh] of this.laserMap) {
      if (!activeLaserIds.has(id)) {
        this.scene.remove(lMesh);
        this.laserMap.delete(id);
      }
    }

    // 8. Sync Boss & Boss Telegraphs
    if (state.boss && state.boss.active) {
      const boss = state.boss;
      this.bossAssembly.group.visible = true;
      this.bossAssembly.group.position.set(toWorldX(boss.x), 0, toWorldZ(boss.y));
      const dyingScale = boss.dying ? Math.max(0.05, boss.deathTimer / 0.65) : 1;
      this.bossAssembly.group.scale.setScalar(dyingScale);

      this.bossAssembly.coreGroup.rotation.y = state.time * 2.6;
      this.bossAssembly.hullMat.color.setHex(boss.hitFlash > 0 ? 0xffffff : 0x383a47);
      this.bossAssembly.hullMat.emissive.setHex(boss.hitFlash > 0 ? 0xfef08a : 0x000000);

      const telegraphing = boss.telegraphTimer > 0 && !boss.dying;
      this.bossAssembly.coreMat.color.setHex(telegraphing ? 0xd9534f : 0xe09f3e);
      this.bossAssembly.coreMat.emissive.setHex(telegraphing ? 0xd9534f : 0xe09f3e);
      this.bossAssembly.leftArm.position.z = telegraphing ? 0.34 : 0.18 + Math.sin(state.time * 3) * 0.05;
      this.bossAssembly.rightArm.position.z = telegraphing ? 0.34 : 0.18 - Math.sin(state.time * 3) * 0.05;

      if (telegraphing) {
        for (const tx of boss.telegraphTargetXs) {
          allTelegraphLines.push({ x: tx, startY: boss.y + boss.height * 0.5 });
        }
      }
    } else {
      this.bossAssembly.group.visible = false;
    }

    this.syncTelegraphBeams(allTelegraphLines, state.time);

    // 9. Sync Enemy & Deflected Projectiles
    const activeProjIds = new Set<number>();
    for (const proj of state.enemyProjectiles) {
      activeProjIds.add(proj.id);
      let pMesh = this.projMap.get(proj.id);
      if (!pMesh) {
        pMesh = new THREE.Mesh(
          this.projGeo,
          proj.deflected ? this.deflectedProjMat : this.hostileProjMat
        );
        this.projMap.set(proj.id, pMesh);
        this.scene.add(pMesh);
      }
      pMesh.material = proj.deflected ? this.deflectedProjMat : this.hostileProjMat;
      pMesh.position.set(toWorldX(proj.x), 0.36, toWorldZ(proj.y));
      pMesh.rotation.y = state.time * 6;
      pMesh.rotation.x = state.time * 4;
      pMesh.scale.setScalar(proj.deflected ? 1.35 : 1);
    }
    for (const [id, pMesh] of this.projMap) {
      if (!activeProjIds.has(id)) {
        this.scene.remove(pMesh);
        this.projMap.delete(id);
      }
    }

    // 10. Sync Pooled 3D Debris Particles
    const count = Math.min(state.particles.length, PARTICLE_INSTANCES);
    for (let i = 0; i < count; i++) {
      const pt = state.particles[i];
      if (!pt.active) {
        _dummy.position.set(0, -50, 0);
        _dummy.scale.set(0, 0, 0);
      } else {
        const lifeRatio = Math.max(0.01, pt.life / pt.maxLife);
        _dummy.position.set(toWorldX(pt.x), Math.max(0.08, pt.z), toWorldZ(pt.y));
        _dummy.rotation.set(state.time * 6 + i, state.time * 5 + i, 0);
        _dummy.scale.setScalar(lifeRatio * (pt.size * 0.25));
        _color.set(pt.color);
        this.particleInstanced.setColorAt(i, _color);
      }
      _dummy.updateMatrix();
      this.particleInstanced.setMatrixAt(i, _dummy.matrix);
    }
    this.particleInstanced.instanceMatrix.needsUpdate = true;
    if (this.particleInstanced.instanceColor) {
      this.particleInstanced.instanceColor.needsUpdate = true;
    }

    this.renderer.render(this.scene, this.camera);
  }

  private syncTelegraphBeams(lines: Array<{ x: number; startY: number }>, time: number): void {
    const pulse = 0.32 + 0.45 * Math.abs(Math.sin(time * 22));

    while (this.telegraphLines.length < lines.length) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xd9534f,
        transparent: true,
        opacity: 0.5,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 1), mat);
      mesh.rotation.x = -Math.PI / 2;
      this.scene.add(mesh);
      this.telegraphLines.push(mesh);
    }

    for (let i = 0; i < this.telegraphLines.length; i++) {
      const line = this.telegraphLines[i];
      if (i < lines.length) {
        const { x, startY } = lines[i];
        const beamLen = (ARENA_HEIGHT - 16 - startY) * WORLD_SCALE;
        if (beamLen > 0.2) {
          const beamCenterZ = toWorldZ(startY) + beamLen * 0.5;
          line.visible = true;
          line.position.set(toWorldX(x), 0.03, beamCenterZ);
          line.scale.set(1, beamLen, 1);
          (line.material as THREE.MeshBasicMaterial).opacity = pulse;
          continue;
        }
      }
      line.visible = false;
    }
  }

  private disposeGroup(group: THREE.Group): void {
    group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((m) => m.dispose());
        } else {
          mesh.material?.dispose();
        }
      }
    });
  }

  public dispose(): void {
    for (const [, entry] of this.brickMap) this.disposeGroup(entry.group);
    for (const [, e] of this.enemyMap) this.disposeGroup(e.group);
    for (const [, b] of this.ballMap) this.disposeGroup(b.group);
    for (const [, d] of this.powerUpMap) this.disposeGroup(d);
    this.disposeGroup(this.paddleAssembly.group);
    this.disposeGroup(this.bossAssembly.group);

    this.laserGeo.dispose();
    this.laserMat.dispose();
    this.projGeo.dispose();
    this.hostileProjMat.dispose();
    this.deflectedProjMat.dispose();
    this.shadowTex.dispose();
    this.stoneMaps.grainMap.dispose();
    this.stoneMaps.bumpMap.dispose();
    this.stoneMaps.roughnessMap.dispose();
    this.deckTextures.colorMap.dispose();
    this.deckTextures.bumpMap.dispose();
    this.deckTextures.roughnessMap.dispose();
    this.shieldBeamMesh.geometry.dispose();
    this.shieldBeamMat.dispose();
    this.particleInstanced.geometry.dispose();
    (this.particleInstanced.material as THREE.Material).dispose();

    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.mountEl) {
      this.mountEl.removeChild(this.renderer.domElement);
    }
  }
}
