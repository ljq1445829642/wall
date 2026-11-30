import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ARENA_HEIGHT, ARENA_TOP_RAIL, ARENA_WALL_MARGIN, ARENA_WIDTH } from './constants';
import { HERO_MAP } from './heroes';
import {
  ARENA_CENTER_X,
  BallAssembly,
  BossAssembly,
  createBallAssembly,
  createBossAssembly,
  createBrickAssembly,
  createContactShadowTexture,
  createEnemyAssembly,
  createMaterialSuite,
  createPaddleAssembly,
  createPowerUpArtifact,
  EnemyAssembly,
  MaterialSuite,
  PaddleAssembly,
  toWorldX,
  toWorldZ,
  WORLD_SCALE,
} from './models3d';
import { RenderState } from './renderer';
import { VfxSystem3D } from './vfx3d';

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();
const _raycaster = new THREE.Raycaster();
const _ndc = new THREE.Vector2();
const _plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _hitPoint = new THREE.Vector3();

const PARTICLE_INSTANCES = 400;
const MOTE_COUNT = 84;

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

function createEmberSpriteTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255, 244, 214, 1)');
  grad.addColorStop(0.35, 'rgba(245, 166, 66, 0.72)');
  grad.addColorStop(1, 'rgba(245, 158, 11, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class ThreeArenaRenderer {
  public readonly renderer: THREE.WebGLRenderer;
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;
  public readonly isSoftwareGl: boolean;

  private mountEl: HTMLElement;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;

  private shadowTex: THREE.CanvasTexture;
  private emberTex: THREE.CanvasTexture;
  private materialSuite: MaterialSuite;

  private paddleAssembly: PaddleAssembly;
  private shieldBeamMesh: THREE.Mesh;
  private shieldBeamMat: THREE.MeshStandardMaterial;
  private brazierFlames: THREE.Mesh[] = [];
  private torchLights: THREE.PointLight[] = [];
  private dustPoints!: THREE.Points;
  private dustBasePositions: Float32Array = new Float32Array(0);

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
  private vfx: VfxSystem3D;

  private laserGeo = new THREE.ConeGeometry(0.08, 0.56, 6);
  private laserMat = new THREE.MeshPhysicalMaterial({
    color: 0xfef3c7,
    emissive: 0xe09f3e,
    emissiveIntensity: 2.1,
    roughness: 0.16,
    clearcoat: 1.0,
  });
  private projGeo = new THREE.OctahedronGeometry(0.22, 0);
  private hostileProjMat = new THREE.MeshPhysicalMaterial({
    color: 0xf87171,
    emissive: 0xdc2626,
    emissiveIntensity: 1.95,
    roughness: 0.18,
    clearcoat: 1.0,
  });
  private deflectedProjMat = new THREE.MeshPhysicalMaterial({
    color: 0xfef08a,
    emissive: 0xe09f3e,
    emissiveIntensity: 2.4,
    roughness: 0.12,
    clearcoat: 1.0,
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
    this.renderer.toneMappingExposure = 1.14;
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
    this.scene.fog = new THREE.FogExp2(0x07080d, 0.0145);

    const w = Math.max(1, mountEl.clientWidth);
    const h = Math.max(1, mountEl.clientHeight);

    this.camera = new THREE.PerspectiveCamera(44, w / h, 0.5, 130);
    this.camera.position.copy(this.baseCamPos);
    this.camera.lookAt(this.baseLookAt);

    // Subtle studio IBL environment so forged bronze & brushed steel gleam cleanly without washing out matte stone
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.26;
    pmrem.dispose();

    // Calibrated Three-Point + Sanctuary Torchlight Contrast
    const hemi = new THREE.HemisphereLight(0x5c7aa8, 0x16110d, 0.58);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffcf99, 1.85);
    keyLight.position.set(8.5, 22, 11.5);
    if (!this.isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(2048, 2048);
      keyLight.shadow.camera.left = -16;
      keyLight.shadow.camera.right = 16;
      keyLight.shadow.camera.top = 13;
      keyLight.shadow.camera.bottom = -13;
      keyLight.shadow.camera.near = 4;
      keyLight.shadow.camera.far = 48;
      keyLight.shadow.bias = -0.0004;
      keyLight.shadow.normalBias = 0.02;
    }
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x568fd4, 0.88);
    rimLight.position.set(-13, 9.5, -14);
    this.scene.add(rimLight);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.materialSuite = createMaterialSuite(maxAniso);
    this.shadowTex = createContactShadowTexture();
    this.emberTex = createEmberSpriteTexture();

    this.buildArenaEnvironment();
    this.buildAmbientEmbers();

    // Bottom Runic Deflector Shield
    this.shieldBeamMat = new THREE.MeshPhysicalMaterial({
      color: 0xa78bfa,
      emissive: 0x8b5cf6,
      emissiveIntensity: 1.7,
      transparent: true,
      opacity: 0.78,
      roughness: 0.16,
      clearcoat: 1.0,
    });
    const arenaSpanW = (ARENA_WIDTH - ARENA_WALL_MARGIN * 2) * WORLD_SCALE;
    this.shieldBeamMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.085, 0.085, arenaSpanW, 12),
      this.shieldBeamMat
    );
    this.shieldBeamMesh.rotation.z = Math.PI / 2;
    this.shieldBeamMesh.position.set(0, 0.22, toWorldZ(ARENA_HEIGHT - 14));
    this.shieldBeamMesh.visible = false;
    this.scene.add(this.shieldBeamMesh);

    this.paddleAssembly = createPaddleAssembly(this.shadowTex, this.materialSuite);
    this.scene.add(this.paddleAssembly.group);

    this.bossAssembly = createBossAssembly(this.shadowTex, this.materialSuite);
    this.bossAssembly.group.visible = false;
    this.scene.add(this.bossAssembly.group);

    // Orient cone sword-waves tip-forward (-Z)
    this.laserGeo.rotateX(-Math.PI / 2);

    const pGeo = new THREE.DodecahedronGeometry(0.11, 0);
    const pMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.55,
      metalness: 0.18,
      emissive: 0x1a140e,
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

    this.vfx = new VfxSystem3D(this.scene);

    // GPU-only subtle UnrealBloomPass + OutputPass (skipped cleanly on SwiftShader)
    if (!this.isSoftwareGl) {
      const composer = new EffectComposer(this.renderer);
      composer.addPass(new RenderPass(this.scene, this.camera));
      const bloom = new UnrealBloomPass(new THREE.Vector2(w, h), 0.25, 0.42, 0.88);
      composer.addPass(bloom);
      composer.addPass(new OutputPass());
      this.composer = composer;
      this.bloomPass = bloom;
      this.renderer.compile(this.scene, this.camera);
    }
  }

  private buildArenaEnvironment(): void {
    const innerW = (ARENA_WIDTH - ARENA_WALL_MARGIN * 2) * WORLD_SCALE;
    const innerD = (ARENA_HEIGHT - ARENA_TOP_RAIL) * WORLD_SCALE;
    const centerZ = (toWorldZ(ARENA_TOP_RAIL) + toWorldZ(ARENA_HEIGHT)) * 0.5;

    // 1. Deep chasm void & stepped carved stone sanctuary plinth
    const apronMat = new THREE.MeshStandardMaterial({
      color: 0x05060b,
      roughness: 0.98,
      metalness: 0.0,
      envMapIntensity: 0.04,
    });
    const apron = new THREE.Mesh(new THREE.PlaneGeometry(115, 115), apronMat);
    apron.rotation.x = -Math.PI / 2;
    apron.position.y = -0.38;
    apron.receiveShadow = true;
    this.scene.add(apron);

    const terraceMat = new THREE.MeshStandardMaterial({
      color: 0x1d2029,
      map: this.materialSuite.stone.albedoMap,
      normalMap: this.materialSuite.stone.normalMap,
      normalScale: new THREE.Vector2(1.1, 1.1),
      roughnessMap: this.materialSuite.stone.roughnessMap,
      roughness: 0.94,
      metalness: 0.06,
    });
    const terrace = new THREE.Mesh(new THREE.BoxGeometry(innerW + 2.8, 0.36, innerD + 2.4), terraceMat);
    terrace.position.set(0, -0.2, centerZ);
    terrace.receiveShadow = true;
    this.scene.add(terrace);

    // 2. Running-Bond Basalt Courtyard Floor with Sobel Normal Relief
    const deckMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.materialSuite.deck.albedoMap,
      normalMap: this.materialSuite.deck.normalMap,
      normalScale: new THREE.Vector2(1.35, 1.35),
      roughnessMap: this.materialSuite.deck.roughnessMap,
      roughness: 1.0,
      metalness: 0.14,
    });
    const deck = new THREE.Mesh(new THREE.PlaneGeometry(innerW, innerD), deckMat);
    deck.rotation.x = -Math.PI / 2;
    deck.position.set(0, 0, centerZ);
    deck.receiveShadow = true;
    this.scene.add(deck);

    // 2b. Tarnished Bronze Celestial Astrolabe Medallion Inlay
    const bronzeInlayMat = new THREE.MeshPhysicalMaterial({
      color: 0xb89054,
      map: this.materialSuite.metal.albedoMap,
      normalMap: this.materialSuite.metal.normalMap,
      normalScale: new THREE.Vector2(0.7, 0.7),
      metalness: 0.88,
      roughness: 0.36,
      anisotropy: 0.5,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });

    const outerRing = new THREE.Mesh(new THREE.RingGeometry(2.65, 2.78, 56), bronzeInlayMat);
    outerRing.rotation.x = -Math.PI / 2;
    outerRing.position.set(0, 0.02, centerZ + 0.5);
    const innerRing = new THREE.Mesh(new THREE.RingGeometry(1.58, 1.66, 44), bronzeInlayMat);
    innerRing.rotation.x = -Math.PI / 2;
    innerRing.position.set(0, 0.02, centerZ + 0.5);
    this.scene.add(outerRing, innerRing);

    const diamondGeo = new THREE.PlaneGeometry(0.24, 0.24);
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const dMesh = new THREE.Mesh(diamondGeo, bronzeInlayMat);
      dMesh.rotation.x = -Math.PI / 2;
      dMesh.rotation.z = a + Math.PI / 4;
      dMesh.position.set(Math.cos(a) * 2.15, 0.022, centerZ + 0.5 + Math.sin(a) * 2.15);
      this.scene.add(dMesh);
    }

    // 3. Beveled Carved Stone Parapets + Forged Bronze Molding Rails
    const parapetMat = new THREE.MeshStandardMaterial({
      color: 0x4b4844,
      map: this.materialSuite.stone.albedoMap,
      normalMap: this.materialSuite.stone.normalMap,
      normalScale: new THREE.Vector2(1.2, 1.2),
      roughnessMap: this.materialSuite.stone.roughnessMap,
      roughness: 0.92,
      metalness: 0.08,
    });

    const leftWallX = toWorldX(ARENA_WALL_MARGIN) - 0.32;
    const rightWallX = toWorldX(ARENA_WIDTH - ARENA_WALL_MARGIN) + 0.32;
    const topWallZ = toWorldZ(ARENA_TOP_RAIL) - 0.32;

    const sideGeo = new THREE.BoxGeometry(0.62, 0.66, innerD + 0.66);
    const leftWall = new THREE.Mesh(sideGeo, parapetMat);
    leftWall.position.set(leftWallX, 0.31, centerZ);
    leftWall.castShadow = true;
    leftWall.receiveShadow = true;
    const rightWall = new THREE.Mesh(sideGeo, parapetMat);
    rightWall.position.set(rightWallX, 0.31, centerZ);
    rightWall.castShadow = true;
    rightWall.receiveShadow = true;

    const topGeo = new THREE.BoxGeometry(innerW + 1.28, 0.66, 0.62);
    const topWall = new THREE.Mesh(topGeo, parapetMat);
    topWall.position.set(0, 0.31, topWallZ);
    topWall.castShadow = true;
    topWall.receiveShadow = true;

    const stripL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, innerD), bronzeInlayMat);
    stripL.position.set(leftWallX + 0.28, 0.66, centerZ);
    const stripR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, innerD), bronzeInlayMat);
    stripR.position.set(rightWallX - 0.28, 0.66, centerZ);
    const stripTop = new THREE.Mesh(new THREE.BoxGeometry(innerW, 0.08, 0.08), bronzeInlayMat);
    stripTop.position.set(0, 0.66, topWallZ + 0.28);
    this.scene.add(leftWall, rightWall, topWall, stripL, stripR, stripTop);

    // 4. Sculpted Lathe Brazier Pedestals + Forged Bowls + Flickering Fire Cores
    const pedestalPts = [
      new THREE.Vector2(0.01, 0),
      new THREE.Vector2(0.54, 0),
      new THREE.Vector2(0.5, 0.14),
      new THREE.Vector2(0.32, 0.28),
      new THREE.Vector2(0.28, 1.05),
      new THREE.Vector2(0.42, 1.24),
      new THREE.Vector2(0.48, 1.38),
      new THREE.Vector2(0.3, 1.34),
    ];
    const pedestalGeo = new THREE.LatheGeometry(pedestalPts, 12);
    const bowlRingGeo = new THREE.TorusGeometry(0.46, 0.055, 8, 18);
    const flameGeo = new THREE.OctahedronGeometry(0.24, 0);
    const flameMat = new THREE.MeshPhysicalMaterial({
      color: 0xfde047,
      emissive: 0xea580c,
      emissiveIntensity: 2.3,
      roughness: 0.15,
      clearcoat: 1.0,
    });

    for (const [idx, [px, pz]] of [
      [leftWallX, topWallZ],
      [rightWallX, topWallZ],
      [leftWallX, toWorldZ(ARENA_HEIGHT)],
      [rightWallX, toWorldZ(ARENA_HEIGHT)],
    ].entries()) {
      const ped = new THREE.Mesh(pedestalGeo, parapetMat);
      ped.position.set(px, 0, pz);
      ped.castShadow = true;
      const rim = new THREE.Mesh(bowlRingGeo, bronzeInlayMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.set(px, 1.38, pz);
      const flame = new THREE.Mesh(flameGeo, flameMat);
      flame.position.set(px, 1.66, pz);
      this.brazierFlames.push(flame);
      this.scene.add(ped, rim, flame);

      if (idx < 2) {
        const torchLight = new THREE.PointLight(0xf59e42, 3.0, 12, 1.5);
        torchLight.position.set(px, 2.05, pz);
        this.torchLights.push(torchLight);
        this.scene.add(torchLight);
      }
    }

    // 5. Outer Ruined Sanctuary Colonnade (Fluted Lathe Columns + Curved Gothic Stone Arches)
    const buttressPts = [
      new THREE.Vector2(0.01, 0),
      new THREE.Vector2(0.42, 0),
      new THREE.Vector2(0.36, 0.25),
      new THREE.Vector2(0.26, 0.72),
      new THREE.Vector2(0.34, 0.82),
    ];
    const buttressGeo = new THREE.LatheGeometry(buttressPts, 8);
    for (let i = -2; i <= 2; i++) {
      const rz = centerZ + i * 2.85;
      const ribL = new THREE.Mesh(buttressGeo, parapetMat);
      ribL.position.set(leftWallX - 0.54, 0, rz);
      const ribR = new THREE.Mesh(buttressGeo, parapetMat);
      ribR.position.set(rightWallX + 0.54, 0, rz);
      this.scene.add(ribL, ribR);
    }

    // Grand Ruined Temple Columns + Curved Stone Arch Span behind upper sanctuary
    const colBasePts = [
      new THREE.Vector2(0.01, 0),
      new THREE.Vector2(0.86, 0),
      new THREE.Vector2(0.82, 0.22),
      new THREE.Vector2(0.62, 0.42),
      new THREE.Vector2(0.5, 0.6),
    ];
    const colBaseGeo = new THREE.LatheGeometry(colBasePts, 12);
    const colShaftGeo = new THREE.CylinderGeometry(0.42, 0.48, 2.8, 12);
    const colCapGeo = new THREE.CylinderGeometry(0.72, 0.44, 0.34, 10);

    const columnSpecs: Array<[number, number, number]> = [
      [-14.2, -6.6, 0.85],
      [14.2, -6.6, 0.72],
      [-14.8, 2.2, 0.62],
      [14.8, 2.2, 0.78],
      [-7.4, -8.8, 0.88],
      [7.4, -8.8, 0.88],
    ];
    for (const [mx, mz, hScale] of columnSpecs) {
      const colH = 2.4 * hScale;
      const base = new THREE.Mesh(colBaseGeo, terraceMat);
      base.position.set(mx, -0.18, mz);
      const shaft = new THREE.Mesh(colShaftGeo, parapetMat);
      shaft.scale.y = hScale * 0.86;
      shaft.position.set(mx, colH * 0.5 + 0.25, mz);
      shaft.castShadow = true;
      const cap = new THREE.Mesh(colCapGeo, bronzeInlayMat);
      cap.position.set(mx, colH + 0.34, mz);
      this.scene.add(base, shaft, cap);
    }

    // Broken Gothic Stone Arch & Ruined Lintel Steps framing the upper sanctuary inside viewport
    const archCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-7.4, 2.55, -8.8),
      new THREE.Vector3(-4.6, 3.65, -8.8),
      new THREE.Vector3(-1.3, 4.15, -8.8),
    ]);
    const archLeft = new THREE.Mesh(new THREE.TubeGeometry(archCurve, 18, 0.3, 8, false), parapetMat);
    const archCurveR = new THREE.CatmullRomCurve3([
      new THREE.Vector3(7.4, 2.55, -8.8),
      new THREE.Vector3(4.6, 3.65, -8.8),
      new THREE.Vector3(1.8, 4.0, -8.8),
    ]);
    const archRight = new THREE.Mesh(new THREE.TubeGeometry(archCurveR, 18, 0.3, 8, false), parapetMat);
    this.scene.add(archLeft, archRight);

    // Fallen carved stone masonry blocks around perimeter for rich ruined temple context
    const rubbleGeo = new THREE.BoxGeometry(1.15, 0.42, 0.78);
    for (const [rx, rz, rot] of [
      [-12.6, -8.5, 0.35],
      [12.4, -8.7, -0.42],
      [-14.6, -2.2, 0.78],
      [14.7, -2.4, -0.62],
    ]) {
      const rubble = new THREE.Mesh(rubbleGeo, parapetMat);
      rubble.position.set(rx, 0.02, rz);
      rubble.rotation.y = rot;
      this.scene.add(rubble);
    }

    // Subtle bronze boundary line at bottom craft line
    const threshold = new THREE.Mesh(new THREE.PlaneGeometry(innerW, 0.06), bronzeInlayMat);
    threshold.rotation.x = -Math.PI / 2;
    threshold.position.set(0, 0.02, toWorldZ(ARENA_HEIGHT) - 0.04);
    this.scene.add(threshold);
  }

  private buildAmbientEmbers(): void {
    const pos = new Float32Array(MOTE_COUNT * 3);
    this.dustBasePositions = new Float32Array(MOTE_COUNT * 3);
    for (let i = 0; i < MOTE_COUNT; i++) {
      const x = (Math.random() - 0.5) * 28;
      const y = 0.4 + Math.random() * 6.5;
      const z = (Math.random() - 0.5) * 19;
      pos[i * 3] = x;
      pos[i * 3 + 1] = y;
      pos[i * 3 + 2] = z;
      this.dustBasePositions[i * 3] = x;
      this.dustBasePositions[i * 3 + 1] = y;
      this.dustBasePositions[i * 3 + 2] = z;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      map: this.emberTex,
      size: 0.24,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.dustPoints = new THREE.Points(geo, mat);
    this.scene.add(this.dustPoints);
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
    if (this.composer) {
      this.composer.setSize(w, h);
    }
    if (this.bloomPass) {
      this.bloomPass.resolution.set(w, h);
    }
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

    // Animate corner brazier flames & gentle torch flicker
    for (let i = 0; i < this.brazierFlames.length; i++) {
      const f = this.brazierFlames[i];
      f.rotation.y = state.time * 2.2 + i;
      const pulse = 1 + 0.16 * Math.sin(state.time * 9 + i * 1.7);
      f.scale.set(1, pulse, 1);
    }
    for (let i = 0; i < this.torchLights.length; i++) {
      this.torchLights[i].intensity = 2.9 + 0.45 * Math.sin(state.time * 8.5 + i * 2.3);
    }

    // Drift warm dust motes gently across sanctuary
    const dustAttr = this.dustPoints.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < MOTE_COUNT; i++) {
      const bx = this.dustBasePositions[i * 3];
      const by = this.dustBasePositions[i * 3 + 1];
      const bz = this.dustBasePositions[i * 3 + 2];
      const cycleY = ((by + state.time * 0.28 + i * 0.17) % 6.8) + 0.35;
      dustAttr.setXYZ(
        i,
        bx + Math.sin(state.time * 0.7 + i) * 0.45,
        cycleY,
        bz + Math.cos(state.time * 0.6 + i * 1.3) * 0.35
      );
    }
    dustAttr.needsUpdate = true;

    // 2. Sync Armored Warrior Paddle + Chicken Drumstick Bulk + Guard/Parry Shield + Sword Swing
    const p = state.paddle;
    this.paddleAssembly.group.position.set(toWorldX(p.x), 0, toWorldZ(p.y + p.height * 0.5));
    const widthRatio = (p.width / 132) * p.squashX;
    this.paddleAssembly.group.scale.set(widthRatio, p.squashY, 1);
    this.paddleAssembly.group.rotation.z = p.dashTimer > 0 ? -p.dashDir * 0.16 : 0;

    if (p.wideTimer > 0) {
      this.paddleAssembly.warriorBody.scale.set(1.14, 0.94, 1.24);
    } else {
      this.paddleAssembly.warriorBody.scale.set(1, 1, 1);
    }

    if (p.parryTimer > 0 || p.blockActive) {
      this.paddleAssembly.shieldArm.position.set(-0.34, 0.66, -0.34);
      this.paddleAssembly.shieldArm.rotation.y = 0.42;
    } else {
      this.paddleAssembly.shieldArm.position.set(-0.56, 0.62, -0.18);
      this.paddleAssembly.shieldArm.rotation.y = 0;
    }

    const heroDef = HERO_MAP[state.heroId] ?? HERO_MAP.vanguard;
    this.paddleAssembly.capeMat.color.setHex(heroDef.capeHex);
    this.paddleAssembly.bronzeMat.color.setHex(heroDef.trimHex);

    if (p.swingTimer > 0) {
      const swingPhase = Math.sin(Math.min(1, p.swingTimer / 0.26) * Math.PI);
      this.paddleAssembly.swordArm.rotation.y = 1.15 * swingPhase;
      this.paddleAssembly.swordArm.rotation.x = -0.42 * swingPhase;
    } else if (p.isCharging) {
      this.paddleAssembly.swordArm.rotation.y = -0.45 * p.chargeRatio;
      this.paddleAssembly.swordArm.rotation.x = 0.18 * p.chargeRatio;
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

    // Active Charge Aura Ring
    if (p.isCharging && p.chargeRatio > 0.03) {
      this.paddleAssembly.chargeRing.visible = true;
      const pulse = 0.72 + p.chargeRatio * 0.45;
      this.paddleAssembly.chargeRing.scale.setScalar(pulse);
      this.paddleAssembly.chargeRingMat.color.setHex(p.chargeRatio >= 0.75 ? 0xef4444 : 0xe09f3e);
      this.paddleAssembly.chargeRingMat.opacity = 0.35 + p.chargeRatio * 0.55;
    } else {
      this.paddleAssembly.chargeRing.visible = false;
    }

    // Active Sword Strike Crescent Arc
    if (p.swingTimer > 0) {
      this.paddleAssembly.strikeArc.visible = true;
      const ratio = Math.min(1, p.swingTimer / 0.26);
      const isChargedSwing = p.lockedChargeRatio >= 0.22;
      this.paddleAssembly.strikeArcMat.color.setHex(isChargedSwing ? 0xf87171 : 0xfef08a);
      this.paddleAssembly.strikeArcMat.opacity = ratio * 0.88;
      this.paddleAssembly.strikeArc.scale.setScalar(isChargedSwing ? 1.18 : 1.0);
    } else {
      this.paddleAssembly.strikeArc.visible = false;
    }

    if (p.hitFlash > 0) {
      this.paddleAssembly.coreMat.color.setHex(0xffffff);
      this.paddleAssembly.coreMat.emissive.setHex(0xffffff);
    } else if (p.isCharging && p.chargeRatio >= 0.65) {
      this.paddleAssembly.coreMat.color.setHex(0xfda4af);
      this.paddleAssembly.coreMat.emissive.setHex(0xef4444);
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
      this.paddleAssembly.coreMat.color.setHex(heroDef.coreHex);
      this.paddleAssembly.coreMat.emissive.setHex(heroDef.coreHex);
    }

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
          this.materialSuite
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
        entry.bodyMat.emissiveIntensity = 0.08 * ratio;
      } else if (b.kind !== 'steel') {
        entry.bodyMat.color.copy(entry.baseColor);
        entry.bodyMat.emissive.copy(entry.baseColor);
        entry.bodyMat.emissiveIntensity = 0.08;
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
        eMesh = createEnemyAssembly(enemy.kind, this.shadowTex, this.materialSuite);
        this.enemyMap.set(enemy.id, eMesh);
        this.scene.add(eMesh.group);
      }
      const hoverY = enemy.kind === 'obelisk' ? 0.12 + Math.sin(state.time * 3.5 + enemy.id) * 0.08 : 0;
      eMesh.group.position.set(toWorldX(enemy.x), hoverY, toWorldZ(enemy.y));
      const baseScale = enemy.isElite ? 1.24 : 1.0;
      if (enemy.dying) {
        const s = Math.max(0.01, enemy.deathTimer / 0.28) * baseScale;
        eMesh.group.scale.setScalar(s);
      } else {
        eMesh.group.scale.setScalar(baseScale);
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
          enemy.isElite
            ? 0x452b35
            : enemy.kind === 'dasher'
              ? 0x2c3142
              : enemy.kind === 'obelisk'
                ? 0x3b354f
                : 0x5c5750
        );
        eMesh.coreMat.emissiveIntensity = enemy.telegraphTimer > 0 ? 2.5 : enemy.isElite ? 2.1 : 1.5;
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

    // 5. Sync Balls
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
        bMesh.coreMat.emissiveIntensity = 2.8;
        bMesh.group.scale.setScalar(1.24);
      } else if (rally >= 4) {
        bMesh.coreMat.color.setHex(0xfda4af);
        bMesh.coreMat.emissive.setHex(0xe6512e);
        bMesh.coreMat.emissiveIntensity = 2.5;
        bMesh.group.scale.setScalar(1.14);
      } else if (rally >= 2) {
        bMesh.coreMat.color.setHex(0xfde68a);
        bMesh.coreMat.emissive.setHex(0xe09f3e);
        bMesh.coreMat.emissiveIntensity = 2.25;
        bMesh.group.scale.setScalar(1.07);
      } else {
        bMesh.coreMat.color.setHex(0xfef3c7);
        bMesh.coreMat.emissive.setHex(0x5b9bd5);
        bMesh.coreMat.emissiveIntensity = 1.95;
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

    // 7. Sync Sword Waves / Crossbow Bolts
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
      this.bossAssembly.hullMat.color.setHex(boss.hitFlash > 0 ? 0xffffff : 0x333747);
      this.bossAssembly.hullMat.emissive.setHex(boss.hitFlash > 0 ? 0xfef08a : 0x000000);

      const telegraphing = boss.telegraphTimer > 0 && !boss.dying;
      this.bossAssembly.coreMat.color.setHex(telegraphing ? 0xf87171 : 0xf4b653);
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

    // 11. Claude-Reference GLSL Shader VFX (Starbursts, Slashes, Comet Trails, Crimson Death Line)
    for (const ev of state.vfxEvents) {
      this.vfx.emit(ev);
    }
    this.vfx.update(state.time, state.balls, state.deathLineActive, state.deathLineDanger);

    if (this.composer && !this.isSoftwareGl) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  private syncTelegraphBeams(lines: Array<{ x: number; startY: number }>, _time: number): void {
    while (this.telegraphLines.length < lines.length) {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 1), this.vfx.telegraphMat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.renderOrder = 5;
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
          line.position.set(toWorldX(x), 0.04, beamCenterZ);
          line.scale.set(1, beamLen, 1);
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
    this.emberTex.dispose();

    for (const set of [this.materialSuite.stone, this.materialSuite.metal, this.materialSuite.deck]) {
      set.albedoMap.dispose();
      set.normalMap.dispose();
      set.roughnessMap.dispose();
    }

    this.dustPoints.geometry.dispose();
    (this.dustPoints.material as THREE.Material).dispose();
    this.shieldBeamMesh.geometry.dispose();
    this.shieldBeamMat.dispose();
    this.particleInstanced.geometry.dispose();
    (this.particleInstanced.material as THREE.Material).dispose();
    this.vfx.dispose();

    this.composer?.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.mountEl) {
      this.mountEl.removeChild(this.renderer.domElement);
    }
  }
}
