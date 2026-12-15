import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import {
  ARENA_HEIGHT,
  ARENA_TOP_RAIL,
  ARENA_WALL_MARGIN,
  ARENA_WIDTH,
  PADDLE_BASE_WIDTH,
} from './constants';
import { HERO_MAP } from './heroes';
import {
  addInkEdges,
  addInkOutline,
  applyHandDrawnToonShader,
  ARENA_CENTER_X,
  ARENA_CENTER_Y,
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
import { GameSettings } from './settings';
import { VfxSystem3D } from './vfx3d';

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();
const _raycaster = new THREE.Raycaster();
const _ndc = new THREE.Vector2();
const _plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _hitPoint = new THREE.Vector3();
const _projVec = new THREE.Vector3();

const PARTICLE_INSTANCES = 400;
const MOTE_COUNT = 96;

interface BiomeAtmosphere {
  bg: number;
  fog: number;
  fogDensity: number;
  hemiSky: number;
  hemiGround: number;
  keyColor: number;
  rimColor: number;
  flameColor: number;
  flameEmissive: number;
  torchColor: number;
  apronColor: number;
}

const BIOME_ATMOSPHERES: BiomeAtmosphere[] = [
  {
    // 0: 灰烬外城 - Amber Dusk & Weathered Sandstone Ink-Wash
    bg: 0x15141a,
    fog: 0x15141a,
    fogDensity: 0.0095,
    hemiSky: 0x9aaec9,
    hemiGround: 0x332820,
    keyColor: 0xffe2ba,
    rimColor: 0x76a2e0,
    flameColor: 0xfde047,
    flameEmissive: 0xea580c,
    torchColor: 0xf59e42,
    apronColor: 0x111015,
  },
  {
    // 1: 幽影回廊 - Misty Indigo & Moonlight Ruin
    bg: 0x101522,
    fog: 0x101522,
    fogDensity: 0.0102,
    hemiSky: 0x7da2e2,
    hemiGround: 0x1f2538,
    keyColor: 0xd9e9ff,
    rimColor: 0x38bdf8,
    flameColor: 0x93c5fd,
    flameEmissive: 0x2563eb,
    torchColor: 0x60a5fa,
    apronColor: 0x0b101b,
  },
  {
    // 2: 熔核圣殿 - Crimson Forge & Terracotta Hearth
    bg: 0x1c1012,
    fog: 0x1c1012,
    fogDensity: 0.0098,
    hemiSky: 0xd0897c,
    hemiGround: 0x361914,
    keyColor: 0xffcfb0,
    rimColor: 0xf97316,
    flameColor: 0xfdba74,
    flameEmissive: 0xdc2626,
    torchColor: 0xf97316,
    apronColor: 0x140b0d,
  },
  {
    // 3: 渊墟王座 - Abyssal Violet Crown
    bg: 0x171022,
    fog: 0x171022,
    fogDensity: 0.0102,
    hemiSky: 0xab8fe0,
    hemiGround: 0x271836,
    keyColor: 0xf8dfff,
    rimColor: 0xa855f7,
    flameColor: 0xe9d5ff,
    flameEmissive: 0x9333ea,
    torchColor: 0xc084fc,
    apronColor: 0x110b19,
  },
];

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

  private hemiLight!: THREE.HemisphereLight;
  private keyLight!: THREE.DirectionalLight;
  private rimLight!: THREE.DirectionalLight;
  private apronMat!: THREE.MeshToonMaterial;
  private flameMat!: THREE.MeshToonMaterial;
  private activeBiome = -1;

  private paddleAssembly: PaddleAssembly;
  private shieldBeamMesh: THREE.Mesh;
  private shieldBeamMat: THREE.MeshBasicMaterial;
  private brazierFlames: THREE.Mesh[] = [];
  private torchLights: THREE.PointLight[] = [];
  private dustPoints!: THREE.Points;
  private dustBasePositions: Float32Array = new Float32Array(0);

  private ballMap = new Map<number, BallAssembly>();
  private brickMap = new Map<
    number,
    { group: THREE.Group; bodyMat: THREE.MeshToonMaterial; coreMesh?: THREE.Mesh; baseColor: THREE.Color }
  >();
  private enemyMap = new Map<number, EnemyAssembly>();
  private powerUpMap = new Map<number, THREE.Group>();
  private laserMap = new Map<number, THREE.Mesh>();
  private projMap = new Map<
    number,
    { group: THREE.Group; core: THREE.Mesh; ring: THREE.Mesh; halo: THREE.Mesh }
  >();
  private telegraphLines: THREE.Mesh[] = [];

  private bossAssembly: BossAssembly;
  private particleInstanced: THREE.InstancedMesh;
  private vfx: VfxSystem3D;

  private chargeAimGroup!: THREE.Group;
  private chargeAimLine!: THREE.Line;
  private chargeAimMat!: THREE.LineBasicMaterial;
  private chargeTipDiamond!: THREE.Mesh;
  private chargeTipRing!: THREE.Mesh;
  private chargeBounceDot!: THREE.Mesh;
  private chargeBounceRing!: THREE.Mesh;
  private chargeBeads: THREE.Mesh[] = [];
  private chargeMarkerMat!: THREE.MeshBasicMaterial;

  private moveZoneGroup!: THREE.Group;
  private moveZoneMat!: THREE.MeshBasicMaterial;
  private moveZoneTop!: THREE.Mesh;
  private moveZoneBottom!: THREE.Mesh;
  private moveZoneLeft!: THREE.Mesh;
  private moveZoneRight!: THREE.Mesh;
  private moveZoneCorners: THREE.Mesh[] = [];

  private aimReticleGroup!: THREE.Group;
  private aimReticleMat!: THREE.MeshBasicMaterial;
  private aimReticleRing!: THREE.Mesh;
  private aimReticleOuterRing!: THREE.Mesh;
  private aimReticleDiamond!: THREE.Mesh;
  private aimSightLine!: THREE.Line;
  private aimSightMat!: THREE.LineBasicMaterial;
  private contextLost = false;
  private contextLostBanner: HTMLDivElement | null = null;
  private onContextLostHandler!: (e: Event) => void;
  private onContextRestoredHandler!: () => void;

  private dynamicCamState = {
    offsetX: 0,
    offsetY: 0,
    offsetZ: 0,
    lookX: 0,
    lookZ: 0,
    fovDelta: 0,
  };
  private lastRenderTime = 0;

  private laserGeo!: THREE.BufferGeometry;
  private laserMat: THREE.MeshToonMaterial;
  private projGeo = new THREE.OctahedronGeometry(0.24, 0);
  private projRingGeo = new THREE.RingGeometry(0.25, 0.38, 20);
  private projHaloGeo = new THREE.RingGeometry(0.26, 0.34, 20);
  private hostileProjMat: THREE.MeshToonMaterial;
  private deflectedProjMat: THREE.MeshToonMaterial;
  private hostileRingMat: THREE.MeshBasicMaterial;
  private deflectedRingMat: THREE.MeshBasicMaterial;

  private baseFov = 45;
  private baseCamPos = new THREE.Vector3(0, 24.4, 17.6);
  private baseLookAt = new THREE.Vector3(0, 0, 0.5);

  // Programmatic 800p/Steam Deck performance telemetry (zero visible UI)
  private glRendererString = 'unknown';
  private hasGpuTimerQuery = false;
  private shaderCompileMs = 0;
  private firstFrameRenderMs = -1;
  private renderCpuSamples: number[] = [];
  private frameIntervalSamples: number[] = [];
  private lastRenderEndMs = 0;
  private hitchOver50msCount = 0;
  private renderOver16_7Count = 0;
  private lastDrawCalls = 0;
  private lastTriangles = 0;
  private lastLines = 0;
  private lastPoints = 0;
  private peakDrawCalls = 0;
  private peakTriangles = 0;
  private peakGeometries = 0;
  private peakTextures = 0;
  private initialJsHeapBytes = 0;
  private peakJsHeapBytes = 0;

  constructor(mountEl: HTMLElement) {
    this.mountEl = mountEl;
    this.isSoftwareGl = detectSoftwareWebGL();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    const glCtx = this.renderer.getContext() as WebGL2RenderingContext;
    try {
      const dbg = glCtx.getExtension('WEBGL_debug_renderer_info');
      this.glRendererString = String(
        glCtx.getParameter(dbg ? dbg.UNMASKED_RENDERER_WEBGL : glCtx.RENDERER) || 'unknown'
      );
      this.hasGpuTimerQuery = Boolean(glCtx.getExtension('EXT_disjoint_timer_query_webgl2'));
    } catch {
      this.glRendererString = 'unavailable';
      this.hasGpuTimerQuery = false;
    }
    const memPerf = (performance as unknown as { memory?: { usedJSHeapSize?: number } }).memory;
    this.initialJsHeapBytes = memPerf?.usedJSHeapSize ?? 0;
    this.peakJsHeapBytes = this.initialJsHeapBytes;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    // Crisp cel-shaded gouache colors + stark black ink outlines read clearest without ACES highlight desaturation
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.setAttribute('data-testid', 'game-canvas');
    this.renderer.domElement.setAttribute('aria-label', '星陨破阵 3D 战场');
    this.renderer.domElement.tabIndex = 0;

    this.onContextLostHandler = (e: Event) => {
      e.preventDefault();
      this.contextLost = true;
      if (!this.contextLostBanner) {
        const banner = document.createElement('div');
        banner.setAttribute('data-testid', 'webgl-context-lost');
        banner.className =
          'pointer-events-none absolute inset-0 z-50 flex items-center justify-center bg-[#07080d]/90 text-sm font-bold tracking-widest text-[#f2c86b]';
        banner.textContent = '星象画布重连中 · Restoring WebGL Sanctuary...';
        this.mountEl.appendChild(banner);
        this.contextLostBanner = banner;
      }
    };
    this.onContextRestoredHandler = () => {
      this.contextLost = false;
      if (this.contextLostBanner && this.contextLostBanner.parentElement === this.mountEl) {
        this.mountEl.removeChild(this.contextLostBanner);
      }
      this.contextLostBanner = null;
      this.renderer.shadowMap.needsUpdate = true;
    };
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLostHandler);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.onContextRestoredHandler);

    mountEl.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(BIOME_ATMOSPHERES[0].bg);
    this.scene.fog = new THREE.FogExp2(BIOME_ATMOSPHERES[0].fog, BIOME_ATMOSPHERES[0].fogDensity);

    const w = Math.max(1, mountEl.clientWidth);
    const h = Math.max(1, mountEl.clientHeight);

    this.camera = new THREE.PerspectiveCamera(this.baseFov, w / h, 0.5, 150);
    this.camera.position.copy(this.baseCamPos);
    this.camera.lookAt(this.baseLookAt);

    // Graphic cel-shading three-point rig (strong key band separation + cool ink-shadow fill)
    this.hemiLight = new THREE.HemisphereLight(0x9aaec9, 0x332820, 1.08);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xffe2ba, 2.02);
    this.keyLight.position.set(10.5, 24, 13.5);
    if (!this.isSoftwareGl) {
      this.keyLight.castShadow = true;
      this.keyLight.shadow.mapSize.set(2048, 2048);
      this.keyLight.shadow.camera.left = -20;
      this.keyLight.shadow.camera.right = 20;
      this.keyLight.shadow.camera.top = 16;
      this.keyLight.shadow.camera.bottom = -16;
      this.keyLight.shadow.camera.near = 4;
      this.keyLight.shadow.camera.far = 56;
      this.keyLight.shadow.bias = -0.0004;
      this.keyLight.shadow.normalBias = 0.02;
    }
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0x6c9be0, 0.92);
    this.rimLight.position.set(-15, 10.5, -16);
    this.scene.add(this.rimLight);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.materialSuite = createMaterialSuite(maxAniso);
    this.shadowTex = createContactShadowTexture();
    this.emberTex = createEmberSpriteTexture();

    const boltShape = new THREE.Shape();
    boltShape.moveTo(0, 0.34);
    boltShape.lineTo(0.14, -0.14);
    boltShape.lineTo(0.05, -0.06);
    boltShape.lineTo(0, -0.26);
    boltShape.lineTo(-0.05, -0.06);
    boltShape.lineTo(-0.14, -0.14);
    boltShape.closePath();
    this.laserGeo = new THREE.ExtrudeGeometry(boltShape, {
      depth: 0.05,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.015,
      bevelSegments: 1,
    });
    this.laserGeo.center();
    this.laserGeo.rotateX(-Math.PI / 2);
    this.laserGeo.userData.sharedGeo = true;

    this.laserMat = new THREE.MeshToonMaterial({
      color: 0xccfbf1,
      emissive: 0x14b8a6,
      emissiveIntensity: 1.2,
      gradientMap: this.materialSuite.toonRamp,
    });
    this.laserMat.userData.shared = true;

    this.projGeo.userData.sharedGeo = true;
    this.projRingGeo.userData.sharedGeo = true;
    this.projHaloGeo.userData.sharedGeo = true;

    this.hostileProjMat = new THREE.MeshToonMaterial({
      color: 0xff2852,
      emissive: 0xdc2626,
      emissiveIntensity: 1.25,
      gradientMap: this.materialSuite.toonRamp,
    });
    this.hostileProjMat.userData.shared = true;

    this.deflectedProjMat = new THREE.MeshToonMaterial({
      color: 0xfef08a,
      emissive: 0xeab308,
      emissiveIntensity: 1.3,
      gradientMap: this.materialSuite.toonRamp,
    });
    this.deflectedProjMat.userData.shared = true;

    this.hostileRingMat = new THREE.MeshBasicMaterial({
      color: 0xff2852,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.hostileRingMat.userData.shared = true;

    this.deflectedRingMat = new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.deflectedRingMat.userData.shared = true;

    this.buildArenaEnvironment();
    this.buildAmbientEmbers();
    this.applyBiomeAtmosphere(0);

    // Bottom Runic Deflector Shield
    this.shieldBeamMat = new THREE.MeshBasicMaterial({
      color: 0xa78bfa,
      transparent: true,
      opacity: 0.82,
    });
    const arenaSpanW = (ARENA_WIDTH - ARENA_WALL_MARGIN * 2) * WORLD_SCALE;
    this.shieldBeamMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.095, 0.095, arenaSpanW, 12),
      this.shieldBeamMat
    );
    this.shieldBeamMesh.rotation.z = Math.PI / 2;
    this.shieldBeamMesh.position.set(0, 0.24, toWorldZ(ARENA_HEIGHT - 14));
    this.shieldBeamMesh.visible = false;
    this.scene.add(this.shieldBeamMesh);

    this.paddleAssembly = createPaddleAssembly(this.shadowTex, this.materialSuite);
    this.scene.add(this.paddleAssembly.group);

    this.bossAssembly = createBossAssembly(this.shadowTex, this.materialSuite);
    this.bossAssembly.group.visible = false;
    this.scene.add(this.bossAssembly.group);

    // 3D Live Charge Trajectory Aim Preview (line + glowing tracer beads + reflection diamond)
    this.chargeAimGroup = new THREE.Group();
    this.chargeAimMat = new THREE.LineBasicMaterial({
      color: 0xf7be59,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    });
    this.chargeMarkerMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.94,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const lineGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0.24, 0),
      new THREE.Vector3(0, 0.24, -4),
    ]);
    this.chargeAimLine = new THREE.Line(lineGeo, this.chargeAimMat);
    this.chargeAimLine.renderOrder = 6;
    this.chargeAimGroup.add(this.chargeAimLine);

    const beadGeo = new THREE.OctahedronGeometry(0.11, 0);
    for (let i = 0; i < 10; i++) {
      const bead = new THREE.Mesh(beadGeo, this.chargeMarkerMat);
      bead.renderOrder = 6;
      this.chargeBeads.push(bead);
      this.chargeAimGroup.add(bead);
    }

    const bounceGeo = new THREE.OctahedronGeometry(0.18, 0);
    this.chargeBounceDot = new THREE.Mesh(bounceGeo, this.chargeMarkerMat);
    this.chargeBounceDot.renderOrder = 6;
    this.chargeBounceDot.visible = false;
    this.chargeAimGroup.add(this.chargeBounceDot);

    const bounceRingGeo = new THREE.RingGeometry(0.24, 0.35, 16);
    this.chargeBounceRing = new THREE.Mesh(bounceRingGeo, this.chargeMarkerMat);
    this.chargeBounceRing.rotation.x = -Math.PI / 2;
    this.chargeBounceRing.renderOrder = 6;
    this.chargeBounceRing.visible = false;
    this.chargeAimGroup.add(this.chargeBounceRing);

    const tipGeo = new THREE.OctahedronGeometry(0.24, 0);
    this.chargeTipDiamond = new THREE.Mesh(tipGeo, this.chargeMarkerMat);
    this.chargeTipDiamond.renderOrder = 6;
    this.chargeAimGroup.add(this.chargeTipDiamond);

    const tipRingGeo = new THREE.RingGeometry(0.28, 0.42, 16);
    this.chargeTipRing = new THREE.Mesh(tipRingGeo, this.chargeMarkerMat);
    this.chargeTipRing.rotation.x = -Math.PI / 2;
    this.chargeTipRing.renderOrder = 6;
    this.chargeAimGroup.add(this.chargeTipRing);

    this.chargeAimGroup.visible = false;
    this.scene.add(this.chargeAimGroup);

    // 3D Dynamic Movement Zone Perimeter (affected by Curses & Builds)
    this.moveZoneGroup = new THREE.Group();
    this.moveZoneMat = new THREE.MeshBasicMaterial({
      color: 0xd4a85c,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const zoneBarGeo = new THREE.PlaneGeometry(1, 1);
    zoneBarGeo.userData.sharedGeo = true;
    const makeBar = () => {
      const m = new THREE.Mesh(zoneBarGeo, this.moveZoneMat);
      m.rotation.x = -Math.PI / 2;
      m.renderOrder = 3;
      this.moveZoneGroup.add(m);
      return m;
    };
    this.moveZoneTop = makeBar();
    this.moveZoneBottom = makeBar();
    this.moveZoneLeft = makeBar();
    this.moveZoneRight = makeBar();

    const zoneCornerGeo = new THREE.OctahedronGeometry(0.11, 0);
    zoneCornerGeo.userData.sharedGeo = true;
    for (let i = 0; i < 4; i++) {
      const c = new THREE.Mesh(zoneCornerGeo, this.moveZoneMat);
      c.renderOrder = 4;
      this.moveZoneCorners.push(c);
      this.moveZoneGroup.add(c);
    }
    this.moveZoneGroup.visible = false;
    this.scene.add(this.moveZoneGroup);

    // 3D Hand-Inked Astrolabe Aim Reticle + Directional Sightline
    this.aimReticleGroup = new THREE.Group();
    this.aimReticleMat = new THREE.MeshBasicMaterial({
      color: 0xf7e2b6,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.aimReticleRing = new THREE.Mesh(new THREE.RingGeometry(0.22, 0.29, 24), this.aimReticleMat);
    this.aimReticleRing.rotation.x = -Math.PI / 2;
    this.aimReticleRing.renderOrder = 7;

    this.aimReticleOuterRing = new THREE.Mesh(new THREE.RingGeometry(0.41, 0.47, 4), this.aimReticleMat);
    this.aimReticleOuterRing.rotation.x = -Math.PI / 2;
    this.aimReticleOuterRing.renderOrder = 7;

    this.aimReticleDiamond = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), this.aimReticleMat);
    this.aimReticleDiamond.position.y = 0.08;
    this.aimReticleDiamond.renderOrder = 7;

    this.aimSightMat = new THREE.LineBasicMaterial({
      color: 0xf7e2b6,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
    });
    this.aimSightLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, 0.14, 0),
        new THREE.Vector3(0, 0.06, -3),
      ]),
      this.aimSightMat
    );
    this.aimSightLine.renderOrder = 5;

    this.aimReticleGroup.add(this.aimReticleOuterRing, this.aimReticleRing, this.aimReticleDiamond);
    this.aimReticleGroup.visible = false;
    this.aimSightLine.visible = false;
    this.scene.add(this.aimReticleGroup, this.aimSightLine);

    // Crossbow bolt geometry is already tip-forward (-Z) from ExtrudeGeometry rotation above

    const pGeo = new THREE.DodecahedronGeometry(0.125, 0);
    const pMat = new THREE.MeshToonMaterial({
      color: 0xffffff,
      gradientMap: this.materialSuite.toonRamp,
      emissive: 0x221b14,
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

    // GPU-only crisp minimal bloom so ink lines remain stark and unblurred
    if (!this.isSoftwareGl) {
      const composer = new EffectComposer(this.renderer);
      composer.addPass(new RenderPass(this.scene, this.camera));
      const bloom = new UnrealBloomPass(new THREE.Vector2(w, h), 0.1, 0.25, 0.95);
      composer.addPass(bloom);
      composer.addPass(new OutputPass());
      this.composer = composer;
      this.bloomPass = bloom;
    }
    const tCompileStart = performance.now();
    this.renderer.compile(this.scene, this.camera);
    this.shaderCompileMs = performance.now() - tCompileStart;
    if (this.shaderCompileMs > 50) {
      this.hitchOver50msCount += 1;
    }
  }

  private buildArenaEnvironment(): void {
    const innerW = (ARENA_WIDTH - ARENA_WALL_MARGIN * 2) * WORLD_SCALE;
    const innerD = (ARENA_HEIGHT - ARENA_TOP_RAIL) * WORLD_SCALE;
    const centerZ = (toWorldZ(ARENA_TOP_RAIL) + toWorldZ(ARENA_HEIGHT)) * 0.5;
    const ink = this.materialSuite.inkOutlineMat;
    const edgeMat = this.materialSuite.inkLineMat;
    const ramp = this.materialSuite.toonRamp;

    // 1. Deep chasm ink-wash & stepped carved stone sanctuary plinths
    this.apronMat = new THREE.MeshToonMaterial({
      color: 0x111015,
      gradientMap: ramp,
    });
    const apron = new THREE.Mesh(new THREE.PlaneGeometry(140, 140), this.apronMat);
    apron.rotation.x = -Math.PI / 2;
    apron.position.y = -0.45;
    apron.receiveShadow = true;
    this.scene.add(apron);

    const terraceMat = applyHandDrawnToonShader(
      new THREE.MeshToonMaterial({
        color: 0x353742,
        map: this.materialSuite.stone.albedoMap,
        gradientMap: ramp,
      })
    );
    const outerTerrace = new THREE.Mesh(new THREE.BoxGeometry(innerW + 5.8, 0.34, innerD + 4.8), terraceMat);
    outerTerrace.position.set(0, -0.34, centerZ);
    outerTerrace.receiveShadow = true;
    addInkEdges(outerTerrace, edgeMat, 28);
    this.scene.add(outerTerrace);

    const terrace = new THREE.Mesh(new THREE.BoxGeometry(innerW + 3.0, 0.36, innerD + 2.6), terraceMat);
    terrace.position.set(0, -0.18, centerZ);
    terrace.receiveShadow = true;
    addInkEdges(terrace, edgeMat, 28);
    this.scene.add(terrace);

    // 2. Hand-Inked Illustrated Sandstone & Slate Flagstone Courtyard Floor
    const deckMat = applyHandDrawnToonShader(
      new THREE.MeshToonMaterial({
        color: 0xf4efe6,
        map: this.materialSuite.deck.albedoMap,
        gradientMap: ramp,
      })
    );
    const deck = new THREE.Mesh(new THREE.PlaneGeometry(innerW, innerD), deckMat);
    deck.rotation.x = -Math.PI / 2;
    deck.position.set(0, 0, centerZ);
    deck.receiveShadow = true;
    this.scene.add(deck);

    // 2b. Hand-Inked Bronze Celestial Astrolabe Medallion Inlay
    const bronzeInlayMat = applyHandDrawnToonShader(
      new THREE.MeshToonMaterial({
        color: 0xc99c58,
        map: this.materialSuite.metal.albedoMap,
        gradientMap: ramp,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );

    const outerRing = new THREE.Mesh(new THREE.RingGeometry(3.25, 3.42, 56), bronzeInlayMat);
    outerRing.rotation.x = -Math.PI / 2;
    outerRing.position.set(0, 0.02, centerZ + 0.55);
    const innerRing = new THREE.Mesh(new THREE.RingGeometry(1.9, 2.0, 44), bronzeInlayMat);
    innerRing.rotation.x = -Math.PI / 2;
    innerRing.position.set(0, 0.02, centerZ + 0.55);
    this.scene.add(outerRing, innerRing);

    const diamondGeo = new THREE.PlaneGeometry(0.28, 0.28);
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const dMesh = new THREE.Mesh(diamondGeo, bronzeInlayMat);
      dMesh.rotation.x = -Math.PI / 2;
      dMesh.rotation.z = a + Math.PI / 4;
      dMesh.position.set(Math.cos(a) * 2.65, 0.022, centerZ + 0.55 + Math.sin(a) * 2.65);
      this.scene.add(dMesh);
    }

    // 3. Hand-Inked Beveled Carved Stone Parapets + Forged Bronze Molding Rails
    const parapetMat = applyHandDrawnToonShader(
      new THREE.MeshToonMaterial({
        color: 0x6c655c,
        map: this.materialSuite.stone.albedoMap,
        gradientMap: ramp,
      })
    );

    const leftWallX = toWorldX(ARENA_WALL_MARGIN) - 0.34;
    const rightWallX = toWorldX(ARENA_WIDTH - ARENA_WALL_MARGIN) + 0.34;
    const topWallZ = toWorldZ(ARENA_TOP_RAIL) - 0.34;

    const sideGeo = new THREE.BoxGeometry(0.68, 0.72, innerD + 0.72);
    const leftWall = new THREE.Mesh(sideGeo, parapetMat);
    leftWall.position.set(leftWallX, 0.34, centerZ);
    leftWall.castShadow = true;
    leftWall.receiveShadow = true;
    addInkOutline(leftWall, ink, 1.022);
    addInkEdges(leftWall, edgeMat, 28);

    const rightWall = new THREE.Mesh(sideGeo, parapetMat);
    rightWall.position.set(rightWallX, 0.34, centerZ);
    rightWall.castShadow = true;
    rightWall.receiveShadow = true;
    addInkOutline(rightWall, ink, 1.022);
    addInkEdges(rightWall, edgeMat, 28);

    const topGeo = new THREE.BoxGeometry(innerW + 1.38, 0.72, 0.68);
    const topWall = new THREE.Mesh(topGeo, parapetMat);
    topWall.position.set(0, 0.34, topWallZ);
    topWall.castShadow = true;
    topWall.receiveShadow = true;
    addInkOutline(topWall, ink, 1.022);
    addInkEdges(topWall, edgeMat, 28);

    const stripL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.09, innerD), bronzeInlayMat);
    stripL.position.set(leftWallX + 0.3, 0.72, centerZ);
    addInkEdges(stripL, edgeMat, 30);
    const stripR = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.09, innerD), bronzeInlayMat);
    stripR.position.set(rightWallX - 0.3, 0.72, centerZ);
    addInkEdges(stripR, edgeMat, 30);
    const stripTop = new THREE.Mesh(new THREE.BoxGeometry(innerW, 0.09, 0.1), bronzeInlayMat);
    stripTop.position.set(0, 0.72, topWallZ + 0.3);
    addInkEdges(stripTop, edgeMat, 30);
    this.scene.add(leftWall, rightWall, topWall, stripL, stripR, stripTop);

    // 4. Sculpted Ink-Outlined Brazier Pedestals + Forged Bowls + Cel Fire Cores
    const pedestalPts = [
      new THREE.Vector2(0.01, 0),
      new THREE.Vector2(0.58, 0),
      new THREE.Vector2(0.54, 0.16),
      new THREE.Vector2(0.35, 0.32),
      new THREE.Vector2(0.3, 1.18),
      new THREE.Vector2(0.46, 1.38),
      new THREE.Vector2(0.52, 1.54),
      new THREE.Vector2(0.34, 1.48),
    ];
    const pedestalGeo = new THREE.LatheGeometry(pedestalPts, 10);
    const bowlRingGeo = new THREE.TorusGeometry(0.5, 0.06, 8, 16);
    const flameGeo = new THREE.OctahedronGeometry(0.28, 0);
    this.flameMat = new THREE.MeshToonMaterial({
      color: 0xfde047,
      emissive: 0xea580c,
      emissiveIntensity: 1.15,
      gradientMap: ramp,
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
      addInkOutline(ped, ink, 1.06);

      const rim = new THREE.Mesh(bowlRingGeo, bronzeInlayMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.set(px, 1.54, pz);
      addInkOutline(rim, ink, 1.08);

      const flame = new THREE.Mesh(flameGeo, this.flameMat);
      flame.position.set(px, 1.84, pz);
      addInkOutline(flame, ink, 1.1);
      this.brazierFlames.push(flame);
      this.scene.add(ped, rim, flame);

      if (idx < 2) {
        const torchLight = new THREE.PointLight(0xf59e42, 3.2, 15, 1.5);
        torchLight.position.set(px, 2.25, pz);
        this.torchLights.push(torchLight);
        this.scene.add(torchLight);
      }
    }

    // 5. Outer Ruined Sanctuary Colonnade & Carved Runic Obelisks
    const buttressPts = [
      new THREE.Vector2(0.01, 0),
      new THREE.Vector2(0.46, 0),
      new THREE.Vector2(0.4, 0.28),
      new THREE.Vector2(0.28, 0.8),
      new THREE.Vector2(0.38, 0.92),
    ];
    const buttressGeo = new THREE.LatheGeometry(buttressPts, 8);
    for (let i = -2; i <= 2; i++) {
      const rz = centerZ + i * 3.45;
      const ribL = new THREE.Mesh(buttressGeo, parapetMat);
      ribL.position.set(leftWallX - 0.62, 0, rz);
      addInkOutline(ribL, ink, 1.06);
      const ribR = new THREE.Mesh(buttressGeo, parapetMat);
      ribR.position.set(rightWallX + 0.62, 0, rz);
      addInkOutline(ribR, ink, 1.06);
      this.scene.add(ribL, ribR);
    }

    // Grand Ruined Temple Columns + Runic Obelisk Spires framing the wider 1240x780 arena
    const colBasePts = [
      new THREE.Vector2(0.01, 0),
      new THREE.Vector2(0.92, 0),
      new THREE.Vector2(0.86, 0.24),
      new THREE.Vector2(0.66, 0.45),
      new THREE.Vector2(0.54, 0.64),
    ];
    const colBaseGeo = new THREE.LatheGeometry(colBasePts, 10);
    const colShaftGeo = new THREE.CylinderGeometry(0.46, 0.52, 3.1, 10);
    const colCapGeo = new THREE.CylinderGeometry(0.76, 0.48, 0.36, 8);

    const obeliskLeftX = leftWallX - 2.3;
    const obeliskRightX = rightWallX + 2.3;
    const archLeftX = -8.6;
    const archRightX = 8.6;
    const backWallZ = topWallZ - 2.2;

    const columnSpecs: Array<[number, number, number]> = [
      [obeliskLeftX, topWallZ - 0.2, 0.92],
      [obeliskRightX, topWallZ - 0.2, 0.82],
      [obeliskLeftX - 0.4, 3.2, 0.7],
      [obeliskRightX + 0.4, 3.2, 0.84],
      [archLeftX, backWallZ, 0.94],
      [archRightX, backWallZ, 0.94],
    ];
    for (const [mx, mz, hScale] of columnSpecs) {
      const colH = 2.6 * hScale;
      const base = new THREE.Mesh(colBaseGeo, terraceMat);
      base.position.set(mx, -0.18, mz);
      addInkOutline(base, ink, 1.05);

      const shaft = new THREE.Mesh(colShaftGeo, parapetMat);
      shaft.scale.y = hScale * 0.86;
      shaft.position.set(mx, colH * 0.5 + 0.28, mz);
      shaft.castShadow = true;
      addInkOutline(shaft, ink, 1.05);
      addInkEdges(shaft, edgeMat, 30);

      const cap = new THREE.Mesh(colCapGeo, bronzeInlayMat);
      cap.position.set(mx, colH + 0.36, mz);
      addInkOutline(cap, ink, 1.06);
      this.scene.add(base, shaft, cap);
    }

    // Broken Gothic Stone Arch framing the upper sanctuary
    const archCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(archLeftX, 2.75, backWallZ),
      new THREE.Vector3(archLeftX * 0.62, 3.95, backWallZ),
      new THREE.Vector3(-1.45, 4.45, backWallZ),
    ]);
    const archLeft = new THREE.Mesh(new THREE.TubeGeometry(archCurve, 18, 0.33, 8, false), parapetMat);
    addInkOutline(archLeft, ink, 1.06);

    const archCurveR = new THREE.CatmullRomCurve3([
      new THREE.Vector3(archRightX, 2.75, backWallZ),
      new THREE.Vector3(archRightX * 0.62, 3.95, backWallZ),
      new THREE.Vector3(1.85, 4.25, backWallZ),
    ]);
    const archRight = new THREE.Mesh(new THREE.TubeGeometry(archCurveR, 18, 0.33, 8, false), parapetMat);
    addInkOutline(archRight, ink, 1.06);
    this.scene.add(archLeft, archRight);

    // Carved stone causeway steps at bottom abyss threshold
    const stepGeo = new THREE.BoxGeometry(6.4, 0.22, 0.9);
    for (let s = 0; s < 3; s++) {
      const step = new THREE.Mesh(stepGeo, terraceMat);
      step.position.set(0, -0.08 - s * 0.14, toWorldZ(ARENA_HEIGHT) + 0.52 + s * 0.72);
      addInkEdges(step, edgeMat, 28);
      this.scene.add(step);
    }

    // Fallen carved stone masonry blocks around perimeter
    const rubbleGeo = new THREE.BoxGeometry(1.25, 0.45, 0.84);
    for (const [rx, rz, rot] of [
      [leftWallX - 1.4, topWallZ - 1.6, 0.35],
      [rightWallX + 1.4, topWallZ - 1.8, -0.42],
      [leftWallX - 1.9, -1.8, 0.78],
      [rightWallX + 1.9, -2.0, -0.62],
    ]) {
      const rubble = new THREE.Mesh(rubbleGeo, parapetMat);
      rubble.position.set(rx, 0.04, rz);
      rubble.rotation.y = rot;
      addInkOutline(rubble, ink, 1.05);
      addInkEdges(rubble, edgeMat, 28);
      this.scene.add(rubble);
    }

    // Subtle bronze boundary line at bottom craft line
    const threshold = new THREE.Mesh(new THREE.PlaneGeometry(innerW, 0.07), bronzeInlayMat);
    threshold.rotation.x = -Math.PI / 2;
    threshold.position.set(0, 0.02, toWorldZ(ARENA_HEIGHT) - 0.04);
    this.scene.add(threshold);
  }

  private buildAmbientEmbers(): void {
    const pos = new Float32Array(MOTE_COUNT * 3);
    this.dustBasePositions = new Float32Array(MOTE_COUNT * 3);
    for (let i = 0; i < MOTE_COUNT; i++) {
      const x = (Math.random() - 0.5) * 34;
      const y = 0.4 + Math.random() * 7.2;
      const z = (Math.random() - 0.5) * 22;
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
      size: 0.28,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.dustPoints = new THREE.Points(geo, mat);
    this.scene.add(this.dustPoints);
  }

  private applyBiomeAtmosphere(biomeIndex: number): void {
    const clamped = Math.max(0, Math.min(BIOME_ATMOSPHERES.length - 1, biomeIndex));
    if (clamped === this.activeBiome) return;
    this.activeBiome = clamped;
    const atmo = BIOME_ATMOSPHERES[clamped];

    (this.scene.background as THREE.Color).setHex(atmo.bg);
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.setHex(atmo.fog);
      this.scene.fog.density = atmo.fogDensity;
    }
    this.hemiLight.color.setHex(atmo.hemiSky);
    this.hemiLight.groundColor.setHex(atmo.hemiGround);
    this.keyLight.color.setHex(atmo.keyColor);
    this.rimLight.color.setHex(atmo.rimColor);
    this.flameMat.color.setHex(atmo.flameColor);
    this.flameMat.emissive.setHex(atmo.flameEmissive);
    this.apronMat.color.setHex(atmo.apronColor);
    for (const tl of this.torchLights) {
      tl.color.setHex(atmo.torchColor);
    }
  }

  public getCanvas(): HTMLCanvasElement {
    return this.renderer.domElement;
  }

  public resize(cssWidth: number, cssHeight: number): void {
    const w = Math.max(1, cssWidth);
    const h = Math.max(1, cssHeight);
    this.camera.aspect = w / h;

    const aspect = w / h;
    if (aspect < 1.32) {
      const zoomOut = Math.min(3.2, 1.36 / Math.max(0.42, aspect));
      this.baseCamPos.set(0, 24.4 * zoomOut, 17.6 * zoomOut);
    } else {
      this.baseCamPos.set(0, 24.4, 17.6);
    }
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    if (this.composer) {
      this.composer.setSize(w, h);
    }
    if (this.bloomPass) {
      this.bloomPass.resolution.set(w, h);
    }
    if (!this.contextLost) {
      if (this.composer && !this.isSoftwareGl) {
        this.composer.render();
      } else {
        this.renderer.render(this.scene, this.camera);
      }
    }
  }

  public applyGraphicsSettings(settings: Pick<GameSettings, 'quality' | 'shadows' | 'bloom'>): void {
    const w = Math.max(1, this.mountEl.clientWidth);
    const h = Math.max(1, this.mountEl.clientHeight);
    if (!this.isSoftwareGl) {
      const dpr = window.devicePixelRatio || 1;
      const targetRatio =
        settings.quality === 'low'
          ? 1
          : settings.quality === 'medium'
            ? Math.min(dpr, 1.35)
            : Math.min(dpr, 2);
      this.renderer.setPixelRatio(targetRatio);
      this.renderer.setSize(w, h, false);

      const shadowsOn = settings.shadows && settings.quality !== 'low';
      this.renderer.shadowMap.enabled = shadowsOn;
      this.keyLight.castShadow = shadowsOn;
      this.renderer.shadowMap.needsUpdate = true;

      if (this.composer) {
        this.composer.setPixelRatio(targetRatio);
        this.composer.setSize(w, h);
      }
      if (this.bloomPass) {
        const bloomOn = settings.bloom && settings.quality !== 'low';
        this.bloomPass.enabled = bloomOn;
        this.bloomPass.strength = bloomOn ? (settings.quality === 'high' ? 0.11 : 0.075) : 0;
        this.bloomPass.resolution.set(w, h);
      }
    }
    if (this.dustPoints) {
      this.dustPoints.visible = settings.quality !== 'low';
      (this.dustPoints.material as THREE.PointsMaterial).opacity =
        settings.quality === 'high' ? 0.56 : 0.34;
    }
  }

  public screenToWorldPoint(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.renderer.domElement.getBoundingClientRect();
    _ndc.x = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    _ndc.y = -((clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
    _raycaster.setFromCamera(_ndc, this.camera);
    if (_raycaster.ray.intersectPlane(_plane, _hitPoint)) {
      const logicalX = _hitPoint.x / WORLD_SCALE + ARENA_CENTER_X;
      const logicalY = _hitPoint.z / WORLD_SCALE + ARENA_CENTER_Y;
      return {
        x: Math.max(ARENA_WALL_MARGIN, Math.min(ARENA_WIDTH - ARENA_WALL_MARGIN, logicalX)),
        y: Math.max(ARENA_TOP_RAIL + 24, Math.min(ARENA_HEIGHT - 24, logicalY)),
      };
    }
    return { x: ARENA_WIDTH / 2, y: ARENA_HEIGHT - 66 };
  }

  public screenToWorldX(clientX: number, clientY: number): number {
    return this.screenToWorldPoint(clientX, clientY).x;
  }

  public worldToScreenPct(
    logicalX: number,
    logicalY: number,
    worldHeight = 0.85
  ): { xPct: number; yPct: number } {
    _projVec.set(toWorldX(logicalX), worldHeight, toWorldZ(logicalY));
    _projVec.project(this.camera);
    const xPct = Math.max(6, Math.min(94, (_projVec.x * 0.5 + 0.5) * 100));
    const yPct = Math.max(8, Math.min(90, (-_projVec.y * 0.5 + 0.5) * 100));
    return { xPct, yPct };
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
    if (this.contextLost) return;
    const renderStartMs = performance.now();
    if (this.lastRenderEndMs > 0) {
      const interval = renderStartMs - this.lastRenderEndMs;
      if (interval < 1000) {
        this.frameIntervalSamples.push(interval);
        if (this.frameIntervalSamples.length > 2400) this.frameIntervalSamples.shift();
      }
    }
    this.applyBiomeAtmosphere(state.biomeIndex ?? 0);

    const renderDt =
      this.lastRenderTime > 0 ? Math.max(0.001, Math.min(0.05, state.time - this.lastRenderTime)) : 0.016;
    this.lastRenderTime = state.time;

    // 1. Dynamic Camera Rig + Directional Hit Recoil + Harmonic Trauma
    const dynTarget = state.dynamicCamera ?? {
      offsetX: 0,
      offsetY: 0,
      offsetZ: 0,
      lookX: 0,
      lookZ: 0,
      fovDelta: 0,
    };
    const camLerp = 1 - Math.exp(-renderDt * 7.5);
    this.dynamicCamState.offsetX += (dynTarget.offsetX - this.dynamicCamState.offsetX) * camLerp;
    this.dynamicCamState.offsetY += (dynTarget.offsetY - this.dynamicCamState.offsetY) * camLerp;
    this.dynamicCamState.offsetZ += (dynTarget.offsetZ - this.dynamicCamState.offsetZ) * camLerp;
    this.dynamicCamState.lookX += (dynTarget.lookX - this.dynamicCamState.lookX) * camLerp;
    this.dynamicCamState.lookZ += (dynTarget.lookZ - this.dynamicCamState.lookZ) * camLerp;
    this.dynamicCamState.fovDelta += (dynTarget.fovDelta - this.dynamicCamState.fovDelta) * camLerp;

    const shake = state.shakeOffset;
    const kick = state.camKick;
    const shakeMag = state.trauma * state.trauma * 0.52;
    const sx = shake
      ? shake.x
      : (shakeMag > 0.004 ? (Math.random() * 2 - 1) * shakeMag : 0) + (kick?.x ?? 0);
    const sy = shake ? shake.y : 0;
    const sz = shake
      ? shake.z
      : (shakeMag > 0.004 ? (Math.random() * 2 - 1) * shakeMag : 0) + (kick?.z ?? 0);
    const roll = shake ? shake.roll : (kick?.roll ?? 0);
    const fovKick = shake ? shake.fov : (kick?.fov ?? 0);

    const targetFov = this.baseFov + this.dynamicCamState.fovDelta + fovKick;
    if (Math.abs(targetFov - this.camera.fov) > 0.04) {
      this.camera.fov = targetFov;
      this.camera.updateProjectionMatrix();
    }

    this.camera.position.set(
      this.baseCamPos.x + this.dynamicCamState.offsetX + sx,
      this.baseCamPos.y + this.dynamicCamState.offsetY + sy,
      this.baseCamPos.z + this.dynamicCamState.offsetZ + sz
    );
    this.camera.lookAt(
      this.baseLookAt.x + this.dynamicCamState.lookX,
      this.baseLookAt.y,
      this.baseLookAt.z + this.dynamicCamState.lookZ
    );
    if (Math.abs(roll) > 0.0002) {
      this.camera.rotateZ(roll);
    }

    // Animate corner brazier flames & gentle torch flicker
    for (let i = 0; i < this.brazierFlames.length; i++) {
      const f = this.brazierFlames[i];
      f.rotation.y = state.time * 2.4 + i;
      const pulse = 1 + 0.18 * Math.sin(state.time * 9.5 + i * 1.7);
      f.scale.set(1, pulse, 1);
    }
    for (let i = 0; i < this.torchLights.length; i++) {
      this.torchLights[i].intensity = 3.1 + 0.5 * Math.sin(state.time * 8.5 + i * 2.3);
    }

    // Drift warm ink-lantern motes gently across sanctuary
    const dustAttr = this.dustPoints.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < MOTE_COUNT; i++) {
      const bx = this.dustBasePositions[i * 3];
      const by = this.dustBasePositions[i * 3 + 1];
      const bz = this.dustBasePositions[i * 3 + 2];
      const cycleY = ((by + state.time * 0.3 + i * 0.17) % 7.2) + 0.35;
      dustAttr.setXYZ(
        i,
        bx + Math.sin(state.time * 0.7 + i) * 0.45,
        cycleY,
        bz + Math.cos(state.time * 0.6 + i * 1.3) * 0.35
      );
    }
    dustAttr.needsUpdate = true;

    // 2. Sync Cel-Shaded Warrior Paddle + 2D Gait Stride + Mouse Aim Facing + Unstretched Barrier Scaling
    const p = state.paddle;
    const pvy = p.vy ?? 0;
    this.paddleAssembly.group.position.set(toWorldX(p.x), 0, toWorldZ(p.y + p.height * 0.5));
    const widthRatio = (p.width / PADDLE_BASE_WIDTH) * p.squashX;
    this.paddleAssembly.group.scale.set(1, 1, 1);
    this.paddleAssembly.barrierGroup.scale.set(widthRatio, p.squashY, 1);
    const dashLeanX = p.dashTimer > 0 ? (p.dashDirY ?? 0) * 0.22 : 0;
    const dashLeanZ = p.dashTimer > 0 ? -p.dashDir * 0.2 : 0;
    this.paddleAssembly.group.rotation.x = dashLeanX;
    this.paddleAssembly.group.rotation.z = dashLeanZ;

    const moveSpeed2D = Math.hypot(p.vx, pvy);
    const speedRatio = Math.min(1, moveSpeed2D / 520);
    const breathY = Math.sin(state.time * 3.8) * 0.028;
    const runBobY = speedRatio * Math.abs(Math.sin(state.time * 17)) * 0.052;
    const guardDip = p.blockActive && p.parryTimer <= 0 ? -0.05 : 0;
    this.paddleAssembly.warriorBody.position.y = 0.18 + breathY + runBobY + guardDip;
    this.paddleAssembly.warriorBody.rotation.z = Math.max(-0.14, Math.min(0.14, -p.vx * 0.0002));
    this.paddleAssembly.warriorBody.rotation.x = Math.max(-0.14, Math.min(0.14, pvy * 0.00018));

    const yawTarget = p.facingAngle ?? 0;
    let yawDiff = yawTarget - this.paddleAssembly.warriorBody.rotation.y;
    while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
    while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
    this.paddleAssembly.warriorBody.rotation.y += yawDiff * 0.3;
    this.paddleAssembly.strikePivot.rotation.y = this.paddleAssembly.warriorBody.rotation.y;

    const strideAmp = speedRatio * 0.48;
    const strideAngle = Math.sin(state.time * 17) * strideAmp;
    this.paddleAssembly.legL.rotation.x = strideAngle;
    this.paddleAssembly.legR.rotation.x = -strideAngle;

    this.paddleAssembly.cape.rotation.x =
      0.24 + Math.sin(state.time * 4.4) * 0.06 + speedRatio * 0.25 + Math.max(0, -pvy * 0.00022);
    this.paddleAssembly.cape.rotation.z = Math.max(-0.24, Math.min(0.24, -p.vx * 0.0003));
    this.paddleAssembly.helm.rotation.y = Math.max(-0.22, Math.min(0.22, yawDiff * 0.35));

    // Keep warrior mesh natural and sculpted regardless of barrier width buffs
    this.paddleAssembly.warriorBody.scale.setScalar(1.16);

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
      const swingPhase = Math.sin(Math.min(1, p.swingTimer / 0.28) * Math.PI);
      const comboStep = (p.swingComboStep ?? 0) % 3;
      if (comboStep === 1) {
        // Backhand sweep
        this.paddleAssembly.swordArm.rotation.y = -1.2 * swingPhase;
        this.paddleAssembly.swordArm.rotation.x = -0.38 * swingPhase;
      } else if (comboStep === 2) {
        // Overhead cleave
        this.paddleAssembly.swordArm.rotation.y = 0.48 * swingPhase;
        this.paddleAssembly.swordArm.rotation.x = -1.08 * swingPhase;
      } else {
        // Forehand slash
        this.paddleAssembly.swordArm.rotation.y = 1.28 * swingPhase;
        this.paddleAssembly.swordArm.rotation.x = -0.48 * swingPhase;
      }
    } else if (p.isCharging) {
      this.paddleAssembly.swordArm.rotation.y = -0.56 * p.chargeRatio;
      this.paddleAssembly.swordArm.rotation.x = 0.26 * p.chargeRatio;
    } else {
      this.paddleAssembly.swordArm.rotation.y = Math.sin(state.time * 2.8) * 0.05;
      this.paddleAssembly.swordArm.rotation.x = Math.cos(state.time * 2.8) * 0.04;
    }

    this.paddleAssembly.guardDome.visible = p.blockActive;
    this.paddleAssembly.laserWings.visible = p.laserTimer > 0;
    this.paddleAssembly.parryArc.visible = p.parryTimer > 0;
    if (p.parryTimer > 0) {
      this.paddleAssembly.parryMat.opacity = 0.55 + 0.35 * Math.sin(state.time * 40);
    }

    if (p.isCharging && p.chargeRatio > 0.03) {
      this.paddleAssembly.chargeRing.visible = true;
      const pulse = 0.72 + p.chargeRatio * 0.48;
      this.paddleAssembly.chargeRing.scale.setScalar(pulse);
      this.paddleAssembly.chargeRingMat.color.setHex(p.chargeRatio >= 0.75 ? 0xef4444 : 0xe09f3e);
      this.paddleAssembly.chargeRingMat.opacity = 0.4 + p.chargeRatio * 0.55;
    } else {
      this.paddleAssembly.chargeRing.visible = false;
    }

    if (p.swingTimer > 0) {
      this.paddleAssembly.strikeArc.visible = true;
      const ratio = Math.min(1, p.swingTimer / 0.28);
      const isChargedSwing = p.lockedChargeRatio >= 0.2;
      this.paddleAssembly.strikeArcMat.color.setHex(isChargedSwing ? 0xf87171 : 0xfef08a);
      this.paddleAssembly.strikeArcMat.opacity = ratio * 0.92;
      this.paddleAssembly.strikeArc.scale.setScalar(isChargedSwing ? 1.22 : 1.0);
    } else {
      this.paddleAssembly.strikeArc.visible = false;
    }

    const mTier = p.momentumTier ?? 0;
    if (p.hitFlash > 0) {
      this.paddleAssembly.coreMat.color.setHex(0xffffff);
      this.paddleAssembly.coreMat.emissive.setHex(0xffffff);
      this.paddleAssembly.heroGroundRingMat.color.setHex(0xffffff);
    } else if (p.isCharging && p.chargeRatio >= 0.65) {
      this.paddleAssembly.coreMat.color.setHex(0xfda4af);
      this.paddleAssembly.coreMat.emissive.setHex(0xef4444);
      this.paddleAssembly.heroGroundRingMat.color.setHex(0xf87171);
    } else if (p.parryTimer > 0) {
      this.paddleAssembly.coreMat.color.setHex(0xfde047);
      this.paddleAssembly.coreMat.emissive.setHex(0xe09f3e);
      this.paddleAssembly.heroGroundRingMat.color.setHex(0xfde047);
    } else if (p.blockActive) {
      this.paddleAssembly.coreMat.color.setHex(0x93c5fd);
      this.paddleAssembly.coreMat.emissive.setHex(0x5b9bd5);
      this.paddleAssembly.heroGroundRingMat.color.setHex(0x7dd3fc);
    } else if (p.stunTimer > 0) {
      const blink = Math.sin(state.time * 36) > 0 ? 0xd9534f : 0x525866;
      this.paddleAssembly.coreMat.color.setHex(blink);
      this.paddleAssembly.coreMat.emissive.setHex(blink);
      this.paddleAssembly.heroGroundRingMat.color.setHex(0xd9534f);
    } else if (p.laserTimer > 0) {
      this.paddleAssembly.coreMat.color.setHex(0x5eead4);
      this.paddleAssembly.coreMat.emissive.setHex(0x14b8a6);
      this.paddleAssembly.heroGroundRingMat.color.setHex(0x5eead4);
    } else if (p.wideTimer > 0) {
      this.paddleAssembly.coreMat.color.setHex(0xf4a840);
      this.paddleAssembly.coreMat.emissive.setHex(0xd97706);
      this.paddleAssembly.heroGroundRingMat.color.setHex(0xf4a840);
    } else if (mTier >= 2) {
      const auraColor = mTier >= 3 ? 0xf97316 : 0xfbbf24;
      this.paddleAssembly.coreMat.color.setHex(heroDef.coreHex);
      this.paddleAssembly.coreMat.emissive.setHex(auraColor);
      this.paddleAssembly.heroGroundRingMat.color.setHex(auraColor);
    } else {
      this.paddleAssembly.coreMat.color.setHex(heroDef.coreHex);
      this.paddleAssembly.coreMat.emissive.setHex(heroDef.coreHex);
      this.paddleAssembly.heroGroundRingMat.color.setHex(mTier === 1 ? 0x6ec49c : heroDef.coreHex);
    }
    const auraScale = 1 + mTier * 0.08 + 0.04 * Math.sin(state.time * (4.5 + mTier * 2));
    this.paddleAssembly.heroGroundRing.scale.setScalar(auraScale);
    this.paddleAssembly.heroGroundRingMat.opacity = Math.min(
      0.95,
      0.62 + mTier * 0.1 + 0.16 * Math.sin(state.time * 4.5)
    );

    const ballInCatchZone =
      !state.isAttractMode &&
      state.balls.some(
        (b) =>
          !b.stuckToPaddle &&
          b.vy > 0 &&
          b.y >= p.y - 125 &&
          b.y <= p.y + 42 &&
          Math.abs(b.x - p.x) <= p.width * 0.75 + 48
      );
    this.paddleAssembly.catchWindowRing.visible = ballInCatchZone;
    if (ballInCatchZone) {
      const catchPulse = 0.96 + 0.12 * Math.sin(state.time * 24);
      this.paddleAssembly.catchWindowRing.scale.setScalar(catchPulse);
      this.paddleAssembly.catchWindowRingMat.opacity = 0.55 + 0.35 * Math.sin(state.time * 24);
    }

    this.shieldBeamMesh.visible = p.shieldTimer > 0;
    if (p.shieldTimer > 0) {
      const blink = p.shieldTimer < 3 && Math.sin(state.time * 22) < 0 ? 0.25 : 0.82;
      this.shieldBeamMat.opacity = blink;
    }

    // 3. Sync Bricks (with entrance drop-in + physical impact jolt recoil)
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

      const jolt = b.jolt ?? 0;
      const spawnT = b.spawnTimer ?? 0;
      const spawnDropY = spawnT > 0 ? Math.pow(spawnT / 0.36, 2) * 2.1 : 0;
      entry.group.position.set(
        toWorldX(b.x + b.width * 0.5),
        jolt * 0.35 + spawnDropY,
        toWorldZ(b.y + b.height * 0.5) - jolt * 0.42
      );

      if (b.dying) {
        const s = Math.max(0.01, b.deathTimer / 0.14);
        entry.group.scale.set(s, s, s);
      } else if (spawnT > 0) {
        const progress = 1 - Math.min(1, spawnT / 0.36);
        const s = 0.55 + progress * 0.45;
        entry.group.scale.set(s, s, s);
      } else {
        const hitBump = 1 + jolt * 0.18;
        entry.group.scale.set(hitBump, 1 + jolt * 0.12, hitBump);
      }

      if (b.hitFlash > 0) {
        entry.bodyMat.color.setHex(0xffffff);
        entry.bodyMat.emissive.setHex(0xfef08a);
        entry.bodyMat.emissiveIntensity = 1.25;
      } else if (b.kind === 'armored') {
        const ratio = Math.max(0.48, b.hp / Math.max(1, b.maxHp));
        entry.bodyMat.color.copy(entry.baseColor).multiplyScalar(ratio);
        entry.bodyMat.emissive.copy(entry.baseColor);
        entry.bodyMat.emissiveIntensity = 0.06 * ratio;
      } else if (b.kind !== 'steel') {
        entry.bodyMat.color.copy(entry.baseColor);
        entry.bodyMat.emissive.copy(entry.baseColor);
        entry.bodyMat.emissiveIntensity = 0.06;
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

    // 4. Sync Active Attacking Monsters (with hit jolt knockback)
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
      const jolt = enemy.jolt ?? 0;
      eMesh.group.position.set(toWorldX(enemy.x), hoverY + jolt * 0.45, toWorldZ(enemy.y) - jolt * 0.55);
      const baseScale = enemy.isElite ? 1.24 : 1.0;
      if (enemy.dying) {
        const s = Math.max(0.01, enemy.deathTimer / 0.28) * baseScale;
        eMesh.group.scale.setScalar(s);
      } else {
        eMesh.group.scale.set(
          baseScale * (1 + jolt * 0.2),
          baseScale * (1 - jolt * 0.12),
          baseScale * (1 + jolt * 0.2)
        );
      }
      eMesh.coreMesh.rotation.y = state.time * 3.2 + enemy.id;

      if (eMesh.cannonMesh) {
        const recoil = eMesh.cannonMesh ? (enemy.recoilTimer ?? 0) : 0;
        eMesh.cannonMesh.position.z = 0.18 - recoil * 0.45;
      }
      if (eMesh.wingL && eMesh.wingR) {
        const wingSpeed = enemy.telegraphTimer > 0 ? 18 : 8;
        const flap = Math.sin(state.time * wingSpeed + enemy.id) * 0.28;
        eMesh.wingL.rotation.z = flap;
        eMesh.wingR.rotation.z = -flap;
      }
      if (eMesh.haloRing) {
        eMesh.haloRing.rotation.z = state.time * 2.2 + enemy.id;
        eMesh.haloRing.rotation.x = Math.sin(state.time * 1.6 + enemy.id) * 0.2;
      }

      if (enemy.hitFlash > 0) {
        eMesh.bodyMat.color.setHex(0xffffff);
        eMesh.coreMat.emissiveIntensity = 1.6;
      } else {
        eMesh.bodyMat.color.setHex(
          enemy.isElite
            ? 0x704356
            : enemy.kind === 'dasher'
              ? 0x566080
              : enemy.kind === 'obelisk'
                ? 0x6b5f8c
                : 0x8c8478
        );
        eMesh.coreMat.emissiveIntensity = enemy.telegraphTimer > 0 ? 1.5 : enemy.isElite ? 1.25 : 1.0;
      }

      eMesh.threatRing.visible = !enemy.dying;
      if (!enemy.dying) {
        if (enemy.telegraphTimer > 0) {
          const pulse = 1.0 + 0.16 * Math.sin(state.time * 18);
          eMesh.threatRing.scale.setScalar(pulse);
          eMesh.threatRingMat.opacity = 0.88;
        } else {
          eMesh.threatRing.scale.setScalar(1.0);
          eMesh.threatRingMat.opacity = enemy.isElite ? 0.65 : 0.45;
        }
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

    // 5. Sync Balls (with kinetic squash-and-stretch)
    const activeBallIds = new Set<number>();
    for (const ball of state.balls) {
      activeBallIds.add(ball.id);
      let bMesh = this.ballMap.get(ball.id);
      if (!bMesh) {
        bMesh = createBallAssembly(this.shadowTex, this.materialSuite);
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

      let baseS = 1.0;
      if (ball.charged) {
        bMesh.coreMat.color.setHex(0xfff7ed);
        bMesh.coreMat.emissive.setHex(0xf97316);
        bMesh.coreMat.emissiveIntensity = 1.5;
        baseS = 1.32;
      } else if (rally >= 4) {
        bMesh.coreMat.color.setHex(0xfef9c3);
        bMesh.coreMat.emissive.setHex(0xf59e0b);
        bMesh.coreMat.emissiveIntensity = 1.34;
        baseS = 1.18;
      } else if (rally >= 2) {
        bMesh.coreMat.color.setHex(0xecfeff);
        bMesh.coreMat.emissive.setHex(0x22d3ee);
        bMesh.coreMat.emissiveIntensity = 1.18;
        baseS = 1.09;
      } else {
        bMesh.coreMat.color.setHex(0xe0f2fe);
        bMesh.coreMat.emissive.setHex(0x38bdf8);
        bMesh.coreMat.emissiveIntensity = 1.1;
      }

      const sq = ball.squash ?? 0;
      if (sq > 0.02) {
        const stretch = 1 + sq * 0.34;
        const compress = 1 / Math.sqrt(stretch);
        bMesh.group.scale.set(baseS * stretch, baseS * compress, baseS * stretch);
      } else {
        bMesh.group.scale.setScalar(baseS);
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
        dGroup = createPowerUpArtifact(drop.kind, this.shadowTex, this.materialSuite);
        this.powerUpMap.set(drop.id, dGroup);
        this.scene.add(dGroup);
      }
      dGroup.position.set(toWorldX(drop.x), 0, toWorldZ(drop.y));
      const spinner = dGroup.userData.spinner as THREE.Object3D | undefined;
      if (spinner) {
        spinner.rotation.y = state.time * 2.8 + drop.pulsePhase;
        spinner.position.y = 0.42 + Math.sin(state.time * 5 + drop.pulsePhase) * 0.08;
      }
      const haloRing = dGroup.userData.haloRing as THREE.Mesh | undefined;
      if (haloRing) {
        const pulse = 0.92 + Math.sin(state.time * 6 + drop.pulsePhase) * 0.14;
        haloRing.scale.setScalar(pulse);
        haloRing.rotation.z = state.time * 1.4;
      }
    }
    for (const [id, dGroup] of this.powerUpMap) {
      if (!activeDropIds.has(id)) {
        this.scene.remove(dGroup);
        this.disposeGroup(dGroup);
        this.powerUpMap.delete(id);
      }
    }

    // 7. Sync Crossbow Bolts (oriented along travel vector)
    const activeLaserIds = new Set<number>();
    for (const l of state.lasers) {
      activeLaserIds.add(l.id);
      let lMesh = this.laserMap.get(l.id);
      if (!lMesh) {
        lMesh = new THREE.Mesh(this.laserGeo, this.laserMat);
        addInkOutline(lMesh, this.materialSuite.inkOutlineMat, 1.15);
        this.laserMap.set(l.id, lMesh);
        this.scene.add(lMesh);
      }
      lMesh.position.set(toWorldX(l.x), 0.34, toWorldZ(l.y));
      lMesh.rotation.y = Math.atan2(-(l.vx ?? 0), -l.vy);
    }
    for (const [id, lMesh] of this.laserMap) {
      if (!activeLaserIds.has(id)) {
        this.scene.remove(lMesh);
        this.laserMap.delete(id);
      }
    }

    // 8. Sync Boss & Boss Stagger / Finisher / Telegraphs
    if (state.boss && state.boss.active) {
      const boss = state.boss;
      const isStaggered = (boss.staggerTimer ?? 0) > 0 && !boss.dying;
      this.bossAssembly.group.visible = true;
      this.bossAssembly.group.position.set(
        toWorldX(boss.x),
        isStaggered ? -0.26 : 0,
        toWorldZ(boss.y)
      );
      this.bossAssembly.group.rotation.x = isStaggered ? 0.28 : 0;
      this.bossAssembly.group.rotation.z = isStaggered ? Math.sin(state.time * 42) * 0.065 : 0;

      const dyingScale = boss.dying ? Math.max(0.05, boss.deathTimer / 0.95) : 1;
      const bossHitBump = boss.hitFlash > 0 ? 1.05 : isStaggered ? 0.96 : 1.0;
      this.bossAssembly.group.scale.setScalar(dyingScale * bossHitBump);

      const tierHullColor = boss.tier >= 3 ? 0x3b3556 : boss.tier === 2 ? 0x563935 : 0x41475c;
      const tierCoreColor = boss.tier >= 3 ? 0xc084fc : boss.tier === 2 ? 0xfb923c : 0xf7be59;
      const tierCoreEmissive = boss.tier >= 3 ? 0x9333ea : boss.tier === 2 ? 0xea580c : 0xe09f3e;

      this.bossAssembly.coreGroup.rotation.y = isStaggered ? state.time * 0.9 : state.time * (2.2 + boss.tier * 0.45);
      this.bossAssembly.hullMat.color.setHex(
        boss.hitFlash > 0 ? 0xffffff : isStaggered ? 0x5c647d : tierHullColor
      );
      this.bossAssembly.hullMat.emissive.setHex(
        boss.hitFlash > 0 ? 0xfef08a : isStaggered ? 0x1e3a4c : 0x000000
      );

      const telegraphing = boss.telegraphTimer > 0 && !boss.dying && !isStaggered;
      this.bossAssembly.coreMat.color.setHex(
        isStaggered ? 0x67e8f9 : telegraphing ? 0xf87171 : tierCoreColor
      );
      this.bossAssembly.coreMat.emissive.setHex(
        isStaggered ? 0x0ea5e9 : telegraphing ? 0xd9534f : tierCoreEmissive
      );
      this.bossAssembly.leftArm.position.z = isStaggered
        ? -0.14
        : telegraphing
          ? 0.34
          : 0.18 + Math.sin(state.time * 3) * 0.05;
      this.bossAssembly.rightArm.position.z = isStaggered
        ? -0.14
        : telegraphing
          ? 0.34
          : 0.18 - Math.sin(state.time * 3) * 0.05;

      if (telegraphing) {
        for (const tx of boss.telegraphTargetXs) {
          allTelegraphLines.push({ x: tx, startY: boss.y + boss.height * 0.5 });
        }
      }
    } else {
      this.bossAssembly.group.visible = false;
    }

    this.syncTelegraphBeams(allTelegraphLines, state.time);
    this.syncChargeAimPreview(state.chargeAimPoints, state.chargeRatio ?? 0, state.time);
    this.syncMovementZone(state);
    this.syncAimReticle(state);

    // 9. Sync Enemy & Deflected Projectiles (Distinct Crimson Danger Orbs vs Radiant Gold Counter Lances)
    const highContrast = Boolean(state.highContrastProjectiles);
    this.hostileProjMat.emissive.setHex(highContrast ? 0xff2855 : 0xb82824);
    this.hostileProjMat.emissiveIntensity = highContrast ? 0.95 : 0.45;
    this.hostileRingMat.color.setHex(highContrast ? 0xffe44d : 0xff6254);

    const activeProjIds = new Set<number>();
    for (const proj of state.enemyProjectiles) {
      activeProjIds.add(proj.id);
      let pEntry = this.projMap.get(proj.id);
      if (!pEntry) {
        const group = new THREE.Group();
        const core = new THREE.Mesh(
          this.projGeo,
          proj.deflected ? this.deflectedProjMat : this.hostileProjMat
        );
        addInkOutline(core, this.materialSuite.inkOutlineMat, 1.18);

        const halo = new THREE.Mesh(
          this.projHaloGeo,
          proj.deflected ? this.deflectedRingMat : this.hostileRingMat
        );
        halo.rotation.x = Math.PI / 2;

        const ring = new THREE.Mesh(
          this.projRingGeo,
          proj.deflected ? this.deflectedRingMat : this.hostileRingMat
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = -0.32;

        group.add(core, halo, ring);
        pEntry = { group, core, ring, halo };
        this.projMap.set(proj.id, pEntry);
        this.scene.add(group);
      }

      pEntry.core.material = proj.deflected ? this.deflectedProjMat : this.hostileProjMat;
      pEntry.halo.material = proj.deflected ? this.deflectedRingMat : this.hostileRingMat;
      pEntry.ring.material = proj.deflected ? this.deflectedRingMat : this.hostileRingMat;

      pEntry.group.position.set(toWorldX(proj.x), 0.35, toWorldZ(proj.y));
      pEntry.core.rotation.y = state.time * 7;
      pEntry.core.rotation.x = state.time * 5;
      pEntry.halo.rotation.z = state.time * 4;
      const sc = proj.deflected ? 1.42 : highContrast ? 1.38 : 1.14;
      const haloSc = proj.deflected ? 1.42 : highContrast ? 1.72 : 1.14;
      pEntry.core.scale.setScalar(sc);
      pEntry.halo.scale.setScalar(haloSc);
      pEntry.ring.scale.setScalar(
        (proj.deflected ? 1.35 : highContrast ? 1.52 : 1.05) + 0.14 * Math.sin(state.time * 16 + proj.id)
      );
    }
    for (const [id, pEntry] of this.projMap) {
      if (!activeProjIds.has(id)) {
        this.scene.remove(pEntry.group);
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
        _dummy.scale.setScalar(lifeRatio * (pt.size * 0.28));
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

    // 11. Ink-Edge GLSL Shader VFX (Starbursts, Slashes, Comet Trails, Crimson Death Line)
    for (const ev of state.vfxEvents) {
      this.vfx.emit(ev);
    }
    this.vfx.update(state.time, state.balls, state.deathLineActive, state.deathLineDanger);

    if (this.composer && !this.isSoftwareGl) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }

    const renderEndMs = performance.now();
    const cpuMs = renderEndMs - renderStartMs;
    this.lastRenderEndMs = renderEndMs;
    if (this.firstFrameRenderMs < 0) {
      this.firstFrameRenderMs = cpuMs;
    }
    this.renderCpuSamples.push(cpuMs);
    if (this.renderCpuSamples.length > 2400) this.renderCpuSamples.shift();
    if (cpuMs > 50) this.hitchOver50msCount += 1;
    if (cpuMs > 16.7) this.renderOver16_7Count += 1;

    const infoRender = this.renderer.info.render;
    const infoMem = this.renderer.info.memory;
    this.lastDrawCalls = infoRender.calls;
    this.lastTriangles = infoRender.triangles;
    this.lastLines = infoRender.lines;
    this.lastPoints = infoRender.points;
    if (infoRender.calls > this.peakDrawCalls) this.peakDrawCalls = infoRender.calls;
    if (infoRender.triangles > this.peakTriangles) this.peakTriangles = infoRender.triangles;
    if (infoMem.geometries > this.peakGeometries) this.peakGeometries = infoMem.geometries;
    if (infoMem.textures > this.peakTextures) this.peakTextures = infoMem.textures;

    const memPerf = (performance as unknown as { memory?: { usedJSHeapSize?: number } }).memory;
    if (memPerf?.usedJSHeapSize && memPerf.usedJSHeapSize > this.peakJsHeapBytes) {
      this.peakJsHeapBytes = memPerf.usedJSHeapSize;
    }
  }

  public resetTelemetry(): void {
    this.renderCpuSamples = [];
    this.frameIntervalSamples = [];
    this.hitchOver50msCount = 0;
    this.renderOver16_7Count = 0;
    this.lastRenderEndMs = 0;
    this.peakDrawCalls = this.lastDrawCalls;
    this.peakTriangles = this.lastTriangles;
    const memPerf = (performance as unknown as { memory?: { usedJSHeapSize?: number } }).memory;
    const curHeap = memPerf?.usedJSHeapSize ?? 0;
    this.initialJsHeapBytes = curHeap;
    this.peakJsHeapBytes = curHeap;
  }

  public getTelemetrySummary() {
    const quantile = (arr: number[], q: number) => {
      if (arr.length === 0) return 0;
      const sorted = [...arr].sort((a, b) => a - b);
      const idx = Math.min(sorted.length - 1, Math.max(0, Math.floor((sorted.length - 1) * q)));
      return Number(sorted[idx].toFixed(3));
    };
    const memPerf = (performance as unknown as { memory?: { usedJSHeapSize?: number; totalJSHeapSize?: number } }).memory;
    const currentHeap = memPerf?.usedJSHeapSize ?? 0;
    return {
      viewport: {
        width: this.mountEl.clientWidth || window.innerWidth,
        height: this.mountEl.clientHeight || window.innerHeight,
        pixelRatio: this.renderer.getPixelRatio(),
      },
      glRendererString: this.glRendererString,
      isSoftwareGl: this.isSoftwareGl,
      hasGpuTimerQuery: this.hasGpuTimerQuery,
      shaderCompileMs: Number(this.shaderCompileMs.toFixed(3)),
      firstFrameRenderMs: Number(Math.max(0, this.firstFrameRenderMs).toFixed(3)),
      sampleCount: this.renderCpuSamples.length,
      renderCpuMs: {
        p50: quantile(this.renderCpuSamples, 0.5),
        p95: quantile(this.renderCpuSamples, 0.95),
        p99: quantile(this.renderCpuSamples, 0.99),
        p99_9: quantile(this.renderCpuSamples, 0.999),
        max: quantile(this.renderCpuSamples, 1),
      },
      frameIntervalMs: {
        p50: quantile(this.frameIntervalSamples, 0.5),
        p95: quantile(this.frameIntervalSamples, 0.95),
        p99: quantile(this.frameIntervalSamples, 0.99),
        p99_9: quantile(this.frameIntervalSamples, 0.999),
        max: quantile(this.frameIntervalSamples, 1),
      },
      hitchOver50msCount: this.hitchOver50msCount,
      renderOver16_7Count: this.renderOver16_7Count,
      rendererInfo: {
        render: {
          calls: this.lastDrawCalls,
          peakCalls: this.peakDrawCalls,
          triangles: this.lastTriangles,
          peakTriangles: this.peakTriangles,
          lines: this.lastLines,
          points: this.lastPoints,
        },
        memory: {
          geometries: this.renderer.info.memory.geometries,
          peakGeometries: this.peakGeometries,
          textures: this.renderer.info.memory.textures,
          peakTextures: this.peakTextures,
          programs: this.renderer.info.programs?.length ?? 0,
        },
      },
      jsHeapMB: {
        initial: Number((this.initialJsHeapBytes / (1024 * 1024)).toFixed(2)),
        current: Number((currentHeap / (1024 * 1024)).toFixed(2)),
        peak: Number((this.peakJsHeapBytes / (1024 * 1024)).toFixed(2)),
        deltaPeak: Number(((this.peakJsHeapBytes - this.initialJsHeapBytes) / (1024 * 1024)).toFixed(2)),
      },
    };
  }

  private syncTelegraphBeams(lines: Array<{ x: number; startY: number }>, _time: number): void {
    while (this.telegraphLines.length < lines.length) {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 1), this.vfx.telegraphMat);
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

  private syncChargeAimPreview(
    points: RenderState['chargeAimPoints'],
    chargeRatio: number,
    time: number
  ): void {
    if (!points || points.length < 2) {
      this.chargeAimGroup.visible = false;
      return;
    }

    this.chargeAimGroup.visible = true;
    const isApex = chargeRatio >= 0.78;
    const isCharged = chargeRatio >= 0.25;
    const lineHex = isApex ? 0xf87171 : isCharged ? 0xf7be59 : 0x9ec7ff;
    const markerHex = isApex ? 0xfca5a5 : isCharged ? 0xfef08a : 0xdbeafe;

    this.chargeAimMat.color.setHex(lineHex);
    this.chargeAimMat.opacity = 0.68 + 0.25 * Math.min(1, chargeRatio);
    this.chargeMarkerMat.color.setHex(markerHex);
    this.chargeMarkerMat.opacity = 0.76 + 0.22 * Math.min(1, chargeRatio);

    const worldPts = points.map((pt) => new THREE.Vector3(toWorldX(pt.x), 0.24, toWorldZ(pt.y)));
    this.chargeAimLine.geometry.dispose();
    this.chargeAimLine.geometry = new THREE.BufferGeometry().setFromPoints(worldPts);

    // Measure total length to distribute glowing tracer beads smoothly along the path
    const segLengths: number[] = [];
    let totalLen = 0;
    for (let i = 0; i < worldPts.length - 1; i++) {
      const len = worldPts[i].distanceTo(worldPts[i + 1]);
      segLengths.push(len);
      totalLen += len;
    }

    const scrollPhase = (time * 1.45) % 1;
    for (let b = 0; b < this.chargeBeads.length; b++) {
      const frac = ((b + scrollPhase) / this.chargeBeads.length);
      let targetDist = frac * totalLen;
      let placed = false;
      for (let s = 0; s < segLengths.length; s++) {
        const sLen = segLengths[s];
        if (targetDist <= sLen || s === segLengths.length - 1) {
          const u = sLen > 0.001 ? Math.min(1, targetDist / sLen) : 0;
          const bead = this.chargeBeads[b];
          bead.visible = true;
          bead.position.lerpVectors(worldPts[s], worldPts[s + 1], u);
          bead.rotation.y = time * 4 + b;
          const pulse = 0.75 + 0.35 * Math.sin(time * 9 + b * 0.7);
          bead.scale.setScalar(pulse * (isApex ? 1.25 : 1));
          placed = true;
          break;
        }
        targetDist -= sLen;
      }
      if (!placed) this.chargeBeads[b].visible = false;
    }

    if (worldPts.length >= 3) {
      this.chargeBounceDot.visible = true;
      this.chargeBounceDot.position.copy(worldPts[1]);
      this.chargeBounceDot.rotation.y = time * 5;
      this.chargeBounceRing.visible = true;
      this.chargeBounceRing.position.set(worldPts[1].x, 0.08, worldPts[1].z);
      this.chargeBounceRing.scale.setScalar(0.95 + 0.28 * Math.sin(time * 9.5));
    } else {
      this.chargeBounceDot.visible = false;
      this.chargeBounceRing.visible = false;
    }

    const endPt = worldPts[worldPts.length - 1];
    this.chargeTipDiamond.position.copy(endPt);
    this.chargeTipDiamond.rotation.y = time * 4.5;
    this.chargeTipDiamond.scale.setScalar(1 + 0.16 * Math.sin(time * 10));

    this.chargeTipRing.position.set(endPt.x, 0.08, endPt.z);
    this.chargeTipRing.scale.setScalar(1 + 0.22 * Math.sin(time * 8));
  }

  private syncMovementZone(state: RenderState): void {
    if (state.isAttractMode || !state.movementBounds) {
      this.moveZoneGroup.visible = false;
      return;
    }
    this.moveZoneGroup.visible = true;
    const b = state.movementBounds;
    const p = state.paddle;
    const padX = Math.min(28, p.width * 0.22);
    const leftLogX = Math.max(ARENA_WALL_MARGIN + 6, b.minX - padX);
    const rightLogX = Math.min(ARENA_WIDTH - ARENA_WALL_MARGIN - 6, b.maxX + padX);
    const topLogY = b.minY - 10;
    const botLogY = Math.min(ARENA_HEIGHT - 14, b.maxY + 10);

    const x0 = toWorldX(leftLogX);
    const x1 = toWorldX(rightLogX);
    const z0 = toWorldZ(topLogY);
    const z1 = toWorldZ(botLogY);
    const spanX = Math.max(0.5, x1 - x0);
    const spanZ = Math.max(0.5, z1 - z0);
    const cx = (x0 + x1) * 0.5;
    const cz = (z0 + z1) * 0.5;
    const t = 0.055;

    this.moveZoneTop.position.set(cx, 0.028, z0);
    this.moveZoneTop.scale.set(spanX, t, 1);

    this.moveZoneBottom.position.set(cx, 0.028, z1);
    this.moveZoneBottom.scale.set(spanX, t, 1);

    this.moveZoneLeft.position.set(x0, 0.028, cz);
    this.moveZoneLeft.scale.set(t, spanZ, 1);

    this.moveZoneRight.position.set(x1, 0.028, cz);
    this.moveZoneRight.scale.set(t, spanZ, 1);

    const corners: Array<[number, number]> = [
      [x0, z0],
      [x1, z0],
      [x0, z1],
      [x1, z1],
    ];
    for (let i = 0; i < 4; i++) {
      const c = this.moveZoneCorners[i];
      c.position.set(corners[i][0], 0.065, corners[i][1]);
      c.rotation.y = state.time * 2.2 + i * 0.8;
    }

    const nearEdge =
      Math.abs(p.x - b.minX) < 26 ||
      Math.abs(b.maxX - p.x) < 26 ||
      Math.abs(p.y - b.minY) < 24 ||
      Math.abs(b.maxY - p.y) < 24;

    const hex =
      state.movementZoneState === 'cursed'
        ? 0xef6c57
        : state.movementZoneState === 'expanded'
          ? 0x60a5fa
          : 0xd4a85c;
    this.moveZoneMat.color.setHex(hex);
    this.moveZoneMat.opacity = (nearEdge ? 0.68 : 0.38) + 0.08 * Math.sin(state.time * 4.5);
  }

  private syncAimReticle(state: RenderState): void {
    const p = state.paddle;
    if (state.isAttractMode || p.aimX === undefined || p.aimY === undefined) {
      this.aimReticleGroup.visible = false;
      this.aimSightLine.visible = false;
      return;
    }

    this.aimReticleGroup.visible = true;
    this.aimSightLine.visible = true;

    const ax = toWorldX(p.aimX);
    const az = toWorldZ(p.aimY);
    const px = toWorldX(p.x);
    const pz = toWorldZ(p.y);

    this.aimReticleGroup.position.set(ax, 0.036, az);
    const scalePulse = p.isCharging
      ? Math.max(0.68, 1.0 - p.chargeRatio * 0.28)
      : 1.0 + 0.08 * Math.sin(state.time * 6);
    this.aimReticleRing.scale.setScalar(scalePulse);
    this.aimReticleOuterRing.rotation.z = state.time * (p.isCharging ? 3.2 : 1.15);
    this.aimReticleOuterRing.scale.setScalar(p.isCharging ? 0.85 + p.chargeRatio * 0.28 : 1.0);
    this.aimReticleDiamond.rotation.y = -state.time * 4.2;

    const reticleHex =
      p.isCharging && p.chargeRatio >= 0.78
        ? 0xf87171
        : p.isCharging && p.chargeRatio >= 0.25
          ? 0xfde047
          : p.isCharging
            ? 0xf5d482
            : p.laserTimer > 0 && p.laserCooldown <= 0
              ? 0x5eead4
              : 0xf7e2b6;
    this.aimReticleMat.color.setHex(reticleHex);
    this.aimSightMat.color.setHex(reticleHex);
    this.aimSightMat.opacity = p.isCharging ? 0.56 : p.laserTimer > 0 ? 0.42 : 0.26;

    const posAttr = this.aimSightLine.geometry.attributes.position as THREE.BufferAttribute;
    posAttr.setXYZ(0, px, 0.16, pz);
    posAttr.setXYZ(1, ax, 0.06, az);
    posAttr.needsUpdate = true;
  }

  private disposeGroup(group: THREE.Group): void {
    group.traverse((obj) => {
      const meshLike = obj as THREE.Mesh | THREE.LineSegments;
      if ((obj as THREE.Mesh).isMesh || (obj as THREE.LineSegments).isLineSegments) {
        if (!obj.userData?.sharedGeo) {
          meshLike.geometry?.dispose();
        }
        const mat = meshLike.material;
        if (Array.isArray(mat)) {
          mat.forEach((m) => {
            if (m && !m.userData?.shared) m.dispose();
          });
        } else if (mat && !mat.userData?.shared) {
          mat.dispose();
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
    this.projRingGeo.dispose();
    this.projHaloGeo.dispose();
    this.hostileProjMat.dispose();
    this.deflectedProjMat.dispose();
    this.hostileRingMat.dispose();
    this.deflectedRingMat.dispose();
    this.shadowTex.dispose();
    this.emberTex.dispose();

    for (const set of [this.materialSuite.stone, this.materialSuite.metal, this.materialSuite.deck]) {
      set.albedoMap.dispose();
      set.normalMap.dispose();
      set.roughnessMap.dispose();
    }
    this.materialSuite.toonRamp.dispose();
    this.materialSuite.inkOutlineMat.dispose();
    this.materialSuite.inkLineMat.dispose();

    this.dustPoints.geometry.dispose();
    (this.dustPoints.material as THREE.Material).dispose();
    this.shieldBeamMesh.geometry.dispose();
    this.shieldBeamMat.dispose();
    this.chargeAimLine.geometry.dispose();
    this.chargeAimMat.dispose();
    this.chargeMarkerMat.dispose();
    this.chargeTipDiamond.geometry.dispose();
    this.chargeTipRing.geometry.dispose();
    this.chargeBounceDot.geometry.dispose();
    this.chargeBounceRing.geometry.dispose();
    if (this.chargeBeads.length > 0) {
      this.chargeBeads[0].geometry.dispose();
    }
    this.moveZoneTop.geometry.dispose();
    if (this.moveZoneCorners.length > 0) {
      this.moveZoneCorners[0].geometry.dispose();
    }
    this.moveZoneMat.dispose();
    this.aimReticleRing.geometry.dispose();
    this.aimReticleOuterRing.geometry.dispose();
    this.aimReticleDiamond.geometry.dispose();
    this.aimReticleMat.dispose();
    this.aimSightLine.geometry.dispose();
    this.aimSightMat.dispose();
    this.particleInstanced.geometry.dispose();
    (this.particleInstanced.material as THREE.Material).dispose();
    this.vfx.dispose();

    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLostHandler);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.onContextRestoredHandler);
    if (this.contextLostBanner && this.contextLostBanner.parentElement === this.mountEl) {
      this.mountEl.removeChild(this.contextLostBanner);
    }
    this.composer?.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.mountEl) {
      this.mountEl.removeChild(this.renderer.domElement);
    }
  }
}
