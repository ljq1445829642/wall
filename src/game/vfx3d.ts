import * as THREE from 'three';
import { ARENA_WALL_MARGIN, ARENA_WIDTH, DEATH_LINE_Y } from './constants';
import { toWorldX, toWorldZ, WORLD_SCALE } from './models3d';
import { Ball, VfxEvent } from './types';

const SHOCKWAVE_POOL_SIZE = 28;
const SLASH_POOL_SIZE = 14;
const SPARK_POOL_SIZE = 180;
const TRAIL_POINTS = 14;
const MAX_TRAIL_BALLS = 12;

const NOISE_GLSL = `
float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}
`;

// 1. Claude-Reference Celestial Starburst Shockwave Shader
const SHOCKWAVE_VERT = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const SHOCKWAVE_FRAG = `
uniform float uProgress;
uniform float uSeed;
uniform vec3 uColorCore;
uniform vec3 uColorEdge;
varying vec2 vUv;
${NOISE_GLSL}

void main() {
  vec2 p = (vUv - 0.5) * 2.0;
  float r = length(p);
  if (r > 1.0) discard;

  float theta = atan(p.y, p.x);
  float n = vnoise(vec2(cos(theta) * 3.0 + uSeed, sin(theta) * 3.0 + uProgress * 4.0));

  // Primary expanding shock ring + trailing echo ripple
  float ringRadius = mix(0.14, 0.92, pow(uProgress, 0.72));
  float ringWidth = mix(0.16, 0.04, uProgress);
  float primaryRing = exp(-pow((r - ringRadius + (n - 0.5) * 0.04) / max(0.015, ringWidth), 2.0));

  float echoRadius = max(0.05, ringRadius - 0.16);
  float echoRing = exp(-pow((r - echoRadius) / 0.045, 2.0)) * 0.48;

  // 4-point + 8-point celestial starburst flare at center (iconic crisp star glint)
  float star4 = pow(abs(cos(theta * 2.0 + uSeed * 0.25)), 14.0);
  float star8 = pow(abs(cos(theta * 4.0 - uSeed * 0.5)), 24.0) * 0.7;
  float starFalloff = exp(-r * mix(3.4, 7.5, uProgress)) * (1.0 - smoothstep(0.15, 0.85, uProgress));
  float starburst = (star4 + star8) * starFalloff * 1.45;

  // Center flash bloom
  float coreFlash = exp(-r * r * 18.0) * (1.0 - smoothstep(0.0, 0.45, uProgress)) * 1.35;

  float intensity = primaryRing + echoRing + starburst + coreFlash;
  float fade = pow(1.0 - uProgress, 1.2);
  float alpha = clamp(intensity * fade * 1.15, 0.0, 1.0);
  if (alpha < 0.01) discard;

  // Hand-drawn comic ink rim around expanding shockwave edge
  float inkRim = smoothstep(0.45, 0.9, primaryRing) * (1.0 - smoothstep(0.92, 1.0, primaryRing)) * 0.25;
  vec3 col = mix(uColorEdge, uColorCore, clamp(coreFlash + starburst * 0.8 + primaryRing * 0.55, 0.0, 1.0));
  col = mix(col, vec3(0.08, 0.06, 0.08), inkRim * uProgress);
  gl_FragColor = vec4(col * (1.28 + coreFlash * 0.7), alpha);
}
`;

// 2. Crescent Sword Slash Arc Shader
const SLASH_FRAG = `
uniform float uProgress;
uniform float uTime;
uniform vec3 uColorCore;
uniform vec3 uColorEdge;
varying vec2 vUv;
${NOISE_GLSL}

void main() {
  vec2 p = (vUv - 0.5) * 2.0;
  float r = length(p);
  if (r > 1.0 || r < 0.22) discard;

  // Forward arc (-Y in UV space maps toward -Z in world space)
  float angle = atan(p.x, -p.y); // 0 = straight ahead (-Z)
  float sweep = mix(-1.15, 1.15, uProgress);
  float arcSpan = smoothstep(1.38, 0.12, abs(angle));

  // Tapered crescent blade profile
  float bladeCenter = mix(0.58, 0.88, uProgress);
  float taper = clamp(1.0 - abs(angle) / 1.32, 0.0, 1.0);
  float bladeWidth = 0.12 * taper + 0.015;
  float blade = exp(-pow((r - bladeCenter) / max(0.015, bladeWidth), 2.0));

  float n = vnoise(vec2(angle * 5.0 + uTime * 3.0, r * 10.0 - uProgress * 6.0));
  float flameTrail = smoothstep(bladeCenter - 0.28 * taper, bladeCenter, r) * (1.0 - smoothstep(bladeCenter, bladeCenter + 0.06, r));
  flameTrail *= (0.45 + 0.55 * n);

  float leadPulse = exp(-pow((angle - sweep * 0.45) / 0.55, 2.0)) * 0.45 + 0.72;
  float fade = (1.0 - smoothstep(0.58, 1.0, uProgress)) * arcSpan;
  float alpha = clamp((blade * 1.35 + flameTrail * 0.75) * leadPulse * fade, 0.0, 1.0);
  if (alpha < 0.01) discard;

  // Graphic comic brush ink border along trailing edge of slash crescent
  float brushInk = smoothstep(0.18, 0.48, flameTrail) * (1.0 - smoothstep(0.45, 0.85, blade)) * 0.35;
  vec3 col = mix(uColorEdge, uColorCore, clamp(blade * 0.92, 0.0, 1.0));
  col = mix(col, vec3(0.06, 0.05, 0.08), brushInk);
  gl_FragColor = vec4(col * 1.55, alpha);
}
`;

// 3. Velocity-Stretched Spark & 4-Point Celestial Star Sparkle Shader
const SPARK_FRAG = `
uniform float uLifeRatio;
uniform float uStarMode;
uniform vec3 uColor;
varying vec2 vUv;

void main() {
  vec2 p = (vUv - 0.5) * 2.0;
  float r = length(p);
  if (r > 1.0) discard;

  // Velocity-stretched glowing lance along X
  float lance = exp(-abs(p.y) * 5.5) * exp(-abs(p.x) * 2.1);

  // 4-point celestial diamond star
  float crossX = exp(-abs(p.y) * 9.0) * exp(-abs(p.x) * 2.6);
  float crossY = exp(-abs(p.x) * 9.0) * exp(-abs(p.y) * 2.6);
  float center = exp(-r * r * 10.0);
  float star = max(crossX, crossY) + center * 0.9;

  float shape = mix(lance, star, uStarMode);
  float alpha = clamp(shape * pow(uLifeRatio, 0.75), 0.0, 1.0);
  if (alpha < 0.01) discard;

  vec3 hotCore = mix(uColor, vec3(1.0, 0.98, 0.90), clamp(center * 0.85, 0.0, 1.0));
  gl_FragColor = vec4(hotCore * 1.45, alpha);
}
`;

// 4. Flowing FBM Plasma Ball Trail Shader with Comic Ink Rim
const TRAIL_FRAG = `
uniform float uTime;
uniform float uChargeBoost;
uniform vec3 uColorCore;
uniform vec3 uColorEdge;
varying vec2 vUv;
${NOISE_GLSL}

void main() {
  // vUv.x: 0 = ball head, 1 = tail tip; vUv.y: 0..1 across width
  float across = abs(vUv.y - 0.5) * 2.0;
  float alongFade = pow(1.0 - vUv.x, 1.45);
  float n = vnoise(vec2(vUv.x * 7.2 - uTime * (11.0 + uChargeBoost * 6.0), vUv.y * 4.5));

  float coreBand = exp(-pow(across / mix(0.66, 0.16, vUv.x), 2.0));
  float outerWisp = exp(-pow(across / 0.88, 2.0)) * (0.42 + 0.58 * n);
  float alpha = clamp((coreBand * 0.94 + outerWisp * 0.56) * alongFade, 0.0, 1.0);
  if (alpha < 0.01) discard;

  float edgeInk = smoothstep(0.55, 0.88, across) * (1.0 - vUv.x * 0.4) * 0.24;
  vec3 col = mix(uColorEdge, uColorCore, clamp(coreBand * (1.0 - vUv.x * 0.55), 0.0, 1.0));
  col = mix(col, vec3(0.06, 0.05, 0.08), edgeInk);
  gl_FragColor = vec4(col * (1.35 + uChargeBoost * 0.28), alpha * 0.92);
}
`;

// 5. Scrolling Crimson Death Line Hazard Laser Shader
const DEATHLINE_FRAG = `
uniform float uTime;
uniform float uDanger;
varying vec2 vUv;
${NOISE_GLSL}

void main() {
  float across = abs(vUv.y - 0.5) * 2.0;
  float beamCore = exp(-pow(across / 0.26, 2.0));
  float aura = exp(-pow(across / 0.92, 2.0));

  // Diagonal hazard chevrons scrolling horizontally
  float chev = sin((vUv.x * 46.0 - uTime * mix(5.0, 14.0, uDanger)) + across * 4.0);
  float chevMask = smoothstep(-0.2, 0.5, chev);
  float n = vnoise(vec2(vUv.x * 24.0 + uTime * 3.0, vUv.y * 4.0));

  float pulse = 0.72 + 0.28 * sin(uTime * mix(6.0, 20.0, uDanger));
  float alpha = clamp((beamCore * 1.15 + aura * (0.35 + 0.45 * chevMask) * n) * pulse, 0.0, 1.0);
  if (alpha < 0.01) discard;

  vec3 crimson = vec3(0.92, 0.22, 0.24);
  vec3 hotAmber = vec3(1.0, 0.78, 0.45);
  vec3 col = mix(crimson, hotAmber, clamp(beamCore * (0.4 + 0.55 * uDanger), 0.0, 1.0));
  gl_FragColor = vec4(col * (1.1 + uDanger * 0.75), alpha);
}
`;

// 6. Monster Telegraph Directional Sightline Shader
const TELEGRAPH_FRAG = `
uniform float uTime;
varying vec2 vUv;

void main() {
  float across = abs(vUv.x - 0.5) * 2.0;
  float core = exp(-pow(across / 0.32, 2.0));
  float edge = exp(-pow(across / 0.95, 2.0));
  float wave = 0.55 + 0.45 * sin(vUv.y * 28.0 + uTime * 16.0);
  float endFade = smoothstep(0.0, 0.08, vUv.y) * smoothstep(1.0, 0.85, vUv.y);
  float alpha = clamp((core * 0.85 + edge * 0.4 * wave) * endFade, 0.0, 1.0);
  if (alpha < 0.01) discard;

  vec3 col = mix(vec3(0.88, 0.24, 0.24), vec3(1.0, 0.72, 0.42), core * wave);
  gl_FragColor = vec4(col * 1.25, alpha * 0.85);
}
`;

interface ShockwaveSlot {
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
  active: boolean;
  age: number;
  duration: number;
  maxScale: number;
}

interface SlashSlot {
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
  active: boolean;
  age: number;
  duration: number;
  baseScale: number;
}

interface SparkSlot {
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  maxAge: number;
  size: number;
}

interface TrailSlot {
  mesh: THREE.Mesh;
  geo: THREE.BufferGeometry;
  mat: THREE.ShaderMaterial;
  positions: Float32Array;
}

export class VfxSystem3D {
  private group = new THREE.Group();
  private quadGeo = new THREE.PlaneGeometry(1, 1);
  private shockwaves: ShockwaveSlot[] = [];
  private slashes: SlashSlot[] = [];
  private sparks: SparkSlot[] = [];
  private trails = new Map<number, TrailSlot>();

  private deathLineGroup = new THREE.Group();
  private deathLineMat: THREE.ShaderMaterial;
  private deathLineBeam: THREE.Mesh;
  private deathLinePylonL: THREE.Mesh;
  private deathLinePylonR: THREE.Mesh;

  public readonly telegraphMat: THREE.ShaderMaterial;

  private lastUpdateTime = 0;
  private chargedEmberAccum = 0;

  constructor(scene: THREE.Scene) {
    scene.add(this.group);

    // 1. Shockwave Pool
    for (let i = 0; i < SHOCKWAVE_POOL_SIZE; i++) {
      const mat = new THREE.ShaderMaterial({
        uniforms: {
          uProgress: { value: 0 },
          uSeed: { value: i * 1.73 },
          uColorCore: { value: new THREE.Color(0xfff4d2) },
          uColorEdge: { value: new THREE.Color(0xe09f3e) },
        },
        vertexShader: SHOCKWAVE_VERT,
        fragmentShader: SHOCKWAVE_FRAG,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(this.quadGeo, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.visible = false;
      mesh.renderOrder = 6;
      this.group.add(mesh);
      this.shockwaves.push({ mesh, mat, active: false, age: 0, duration: 0.4, maxScale: 2.5 });
    }

    // 2. Crescent Sword Slash Pool
    for (let i = 0; i < SLASH_POOL_SIZE; i++) {
      const mat = new THREE.ShaderMaterial({
        uniforms: {
          uProgress: { value: 0 },
          uTime: { value: 0 },
          uColorCore: { value: new THREE.Color(0xfff7dc) },
          uColorEdge: { value: new THREE.Color(0xe09f3e) },
        },
        vertexShader: SHOCKWAVE_VERT,
        fragmentShader: SLASH_FRAG,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(this.quadGeo, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.visible = false;
      mesh.renderOrder = 7;
      this.group.add(mesh);
      this.slashes.push({ mesh, mat, active: false, age: 0, duration: 0.24, baseScale: 2.6 });
    }

    // 3. Velocity-Stretched Spark & Star Sparkle Pool
    for (let i = 0; i < SPARK_POOL_SIZE; i++) {
      const mat = new THREE.ShaderMaterial({
        uniforms: {
          uLifeRatio: { value: 1 },
          uStarMode: { value: i % 3 === 0 ? 1.0 : 0.0 },
          uColor: { value: new THREE.Color(0xfef08a) },
        },
        vertexShader: SHOCKWAVE_VERT,
        fragmentShader: SPARK_FRAG,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(this.quadGeo, mat);
      mesh.rotation.x = -Math.PI * 0.42;
      mesh.visible = false;
      mesh.renderOrder = 8;
      this.group.add(mesh);
      this.sparks.push({
        mesh,
        mat,
        active: false,
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        age: 0,
        maxAge: 0.4,
        size: 0.35,
      });
    }

    // 4. Crimson Death Line Threshold Laser
    const innerW = (ARENA_WIDTH - ARENA_WALL_MARGIN * 2) * WORLD_SCALE;
    const deathZ = toWorldZ(DEATH_LINE_Y);
    this.deathLineMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uDanger: { value: 0 },
      },
      vertexShader: SHOCKWAVE_VERT,
      fragmentShader: DEATHLINE_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    this.deathLineBeam = new THREE.Mesh(new THREE.PlaneGeometry(innerW, 0.56), this.deathLineMat);
    this.deathLineBeam.rotation.x = -Math.PI / 2;
    this.deathLineBeam.position.set(0, 0.055, deathZ);
    this.deathLineBeam.renderOrder = 5;

    const pylonGeo = new THREE.OctahedronGeometry(0.22, 0);
    const pylonMat = new THREE.MeshPhysicalMaterial({
      color: 0xd9534f,
      emissive: 0xdc2626,
      emissiveIntensity: 1.8,
      roughness: 0.2,
      metalness: 0.4,
    });
    this.deathLinePylonL = new THREE.Mesh(pylonGeo, pylonMat);
    this.deathLinePylonL.position.set(toWorldX(ARENA_WALL_MARGIN) + 0.06, 0.24, deathZ);
    this.deathLinePylonR = new THREE.Mesh(pylonGeo, pylonMat);
    this.deathLinePylonR.position.set(toWorldX(ARENA_WIDTH - ARENA_WALL_MARGIN) - 0.06, 0.24, deathZ);

    this.deathLineGroup.add(this.deathLineBeam, this.deathLinePylonL, this.deathLinePylonR);
    this.deathLineGroup.visible = false;
    this.group.add(this.deathLineGroup);

    // 5. Monster Telegraph Directional Sightline Shader
    this.telegraphMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
      },
      vertexShader: SHOCKWAVE_VERT,
      fragmentShader: TELEGRAPH_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
  }

  public emit(ev: VfxEvent): void {
    const wx = toWorldX(ev.x);
    const wz = toWorldZ(ev.y);
    const edgeColor = new THREE.Color(ev.color || '#e09f3e');

    if (ev.kind === 'slash') {
      this.spawnSlash(wx, wz, ev.scale ?? 3.1, 0.24, new THREE.Color(0xfff7dc), edgeColor, ev.angle ?? 0);
      this.spawnSparks(ev.x, ev.y, '#fef08a', 9, 230, 0.28);
      return;
    }

    if (ev.kind === 'parry') {
      this.spawnShockwave(wx, wz, 4.9, 0.46, new THREE.Color(0xffffff), new THREE.Color(0xfde047));
      this.spawnShockwave(wx, wz, 2.9, 0.28, new THREE.Color(0xfffbeb), new THREE.Color(0xf59e0b));
      this.spawnSlash(wx, wz - 0.15, 4.1, 0.32, new THREE.Color(0xffffff), new THREE.Color(0xfbbf24), 0);
      this.spawnSparks(ev.x, ev.y, '#fde047', 28, 410, 0.48);
      return;
    }

    if (ev.kind === 'dash') {
      this.spawnShockwave(wx, wz, 3.0, 0.32, new THREE.Color(0xe0f2fe), new THREE.Color(0x5b9bd5));
      this.spawnSlash(wx, wz, 2.6, 0.22, new THREE.Color(0xf0f9ff), new THREE.Color(0x60a5fa), ev.angle ?? 0);
      this.spawnSparks(ev.x, ev.y, '#7dd3fc', 18, 320, 0.36);
      return;
    }

    if (ev.kind === 'explosion' || ev.kind === 'line_clear' || ev.kind === 'breach') {
      const isBreach = ev.kind === 'breach';
      const isLine = ev.kind === 'line_clear';
      const maxS = isBreach ? 7.8 : isLine ? 7.0 : 5.4 * (ev.scale ?? 1);
      const core = new THREE.Color(isBreach ? 0xffedd5 : 0xfffbeb);
      const edge = isBreach ? new THREE.Color(0xdc2626) : isLine ? new THREE.Color(0x38bdf8) : edgeColor;
      this.spawnShockwave(wx, wz, maxS, isBreach ? 0.62 : 0.48, core, edge);
      this.spawnShockwave(wx, wz, maxS * 0.64, 0.34, new THREE.Color(0xffffff), core);
      this.spawnSparks(ev.x, ev.y, isBreach ? '#f87171' : isLine ? '#7dd3fc' : '#fb923c', 32, 430, 0.52);
      return;
    }

    if (ev.kind === 'powerup') {
      this.spawnShockwave(wx, wz, 3.1, 0.4, new THREE.Color(0xffffff), edgeColor);
      this.spawnSparks(ev.x, ev.y, ev.color, 14, 240, 0.4);
      return;
    }

    // 'shatter' or 'boss_hit'
    const s = (ev.scale ?? 1) * (ev.kind === 'boss_hit' ? 3.8 : 2.5);
    this.spawnShockwave(wx, wz, s, 0.34, new THREE.Color(0xfffbeb), edgeColor);
    this.spawnSparks(ev.x, ev.y, ev.color, ev.kind === 'boss_hit' ? 18 : 14, 300, 0.38);
  }

  private spawnShockwave(
    wx: number,
    wz: number,
    maxScale: number,
    duration: number,
    coreColor: THREE.Color,
    edgeColor: THREE.Color
  ): void {
    const slot = this.shockwaves.find((s) => !s.active) ?? this.shockwaves[0];
    slot.active = true;
    slot.age = 0;
    slot.duration = duration;
    slot.maxScale = maxScale;
    slot.mat.uniforms.uProgress.value = 0;
    slot.mat.uniforms.uColorCore.value.copy(coreColor);
    slot.mat.uniforms.uColorEdge.value.copy(edgeColor);
    slot.mesh.position.set(wx, 0.09, wz);
    slot.mesh.scale.setScalar(0.35);
    slot.mesh.visible = true;
  }

  private spawnSlash(
    wx: number,
    wz: number,
    baseScale: number,
    duration: number,
    coreColor: THREE.Color,
    edgeColor: THREE.Color,
    angleY: number
  ): void {
    const slot = this.slashes.find((s) => !s.active) ?? this.slashes[0];
    slot.active = true;
    slot.age = 0;
    slot.duration = duration;
    slot.baseScale = baseScale;
    slot.mat.uniforms.uProgress.value = 0;
    slot.mat.uniforms.uColorCore.value.copy(coreColor);
    slot.mat.uniforms.uColorEdge.value.copy(edgeColor);
    slot.mesh.position.set(wx, 0.42, wz - 0.35);
    slot.mesh.rotation.set(-Math.PI / 2, 0, angleY);
    slot.mesh.scale.setScalar(baseScale);
    slot.mesh.visible = true;
  }

  private spawnSparks(
    logicalX: number,
    logicalY: number,
    colorHex: string,
    count: number,
    maxSpeed: number,
    maxAge: number
  ): void {
    for (let i = 0; i < count; i++) {
      const slot = this.sparks.find((s) => !s.active);
      if (!slot) break;
      const angle = Math.random() * Math.PI * 2;
      const speed = 70 + Math.random() * maxSpeed;
      slot.active = true;
      slot.x = logicalX;
      slot.y = logicalY;
      slot.z = 0.26 + Math.random() * 0.25;
      slot.vx = Math.cos(angle) * speed;
      slot.vy = Math.sin(angle) * speed;
      slot.vz = 1.4 + Math.random() * 2.6;
      slot.age = 0;
      slot.maxAge = maxAge * (0.7 + Math.random() * 0.6);
      slot.size = 0.42 + Math.random() * 0.42;
      slot.mat.uniforms.uLifeRatio.value = 1;
      slot.mat.uniforms.uColor.value.set(colorHex);
      slot.mesh.visible = true;
    }
  }

  public update(
    time: number,
    balls: Ball[],
    deathLineActive: boolean,
    deathLineDanger: number
  ): void {
    const dt = this.lastUpdateTime > 0 ? Math.min(0.05, Math.max(0.001, time - this.lastUpdateTime)) : 0.016;
    this.lastUpdateTime = time;

    this.telegraphMat.uniforms.uTime.value = time;

    // Update Death Line Hazard Beam
    this.deathLineGroup.visible = deathLineActive;
    if (deathLineActive) {
      this.deathLineMat.uniforms.uTime.value = time;
      this.deathLineMat.uniforms.uDanger.value = deathLineDanger;
      this.deathLinePylonL.rotation.y = time * (2.5 + deathLineDanger * 5);
      this.deathLinePylonR.rotation.y = -time * (2.5 + deathLineDanger * 5);
    }

    // Update Shockwaves
    for (const s of this.shockwaves) {
      if (!s.active) continue;
      s.age += dt;
      const p = Math.min(1, s.age / s.duration);
      if (p >= 1) {
        s.active = false;
        s.mesh.visible = false;
        continue;
      }
      s.mat.uniforms.uProgress.value = p;
      const sc = THREE.MathUtils.lerp(0.35, s.maxScale, 1 - Math.pow(1 - p, 2.2));
      s.mesh.scale.setScalar(sc);
    }

    // Update Crescent Slashes
    for (const sl of this.slashes) {
      if (!sl.active) continue;
      sl.age += dt;
      const p = Math.min(1, sl.age / sl.duration);
      if (p >= 1) {
        sl.active = false;
        sl.mesh.visible = false;
        continue;
      }
      sl.mat.uniforms.uProgress.value = p;
      sl.mat.uniforms.uTime.value = time;
      sl.mesh.position.z -= dt * 3.8;
      sl.mesh.scale.setScalar(sl.baseScale * (1 + p * 0.25));
    }

    // Update Sparks
    for (const sp of this.sparks) {
      if (!sp.active) continue;
      sp.age += dt;
      if (sp.age >= sp.maxAge) {
        sp.active = false;
        sp.mesh.visible = false;
        continue;
      }
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.z += sp.vz * dt;
      sp.vz -= 8.5 * dt;
      if (sp.z < 0.08) {
        sp.z = 0.08;
        sp.vz = Math.abs(sp.vz) * 0.4;
      }
      sp.vx *= 0.93;
      sp.vy *= 0.93;

      const lifeRatio = 1 - sp.age / sp.maxAge;
      sp.mat.uniforms.uLifeRatio.value = lifeRatio;
      sp.mesh.position.set(toWorldX(sp.x), sp.z, toWorldZ(sp.y));
      const speedMag = Math.hypot(sp.vx, sp.vy);
      const stretch = sp.mat.uniforms.uStarMode.value > 0.5 ? 1.0 : Math.min(2.6, 1.0 + speedMag / 160);
      sp.mesh.rotation.z = -Math.atan2(sp.vy, sp.vx);
      sp.mesh.scale.set(sp.size * stretch * (0.4 + lifeRatio * 0.7), sp.size * (0.4 + lifeRatio * 0.7), 1);
    }

    // Update Ball Comet Trails + Charged Ember Shedding
    this.chargedEmberAccum += dt;
    const emitChargedEmber = this.chargedEmberAccum >= 0.042;
    if (emitChargedEmber) this.chargedEmberAccum = 0;

    const activeIds = new Set<number>();
    for (const ball of balls) {
      if (ball.stuckToPaddle || ball.trail.length < 2) continue;
      if (emitChargedEmber && (ball.charged || (ball.rallyCount ?? 0) >= 4)) {
        this.spawnSparks(ball.x, ball.y, ball.charged ? '#fb923c' : '#fde047', 1, 95, 0.24);
      }
      if (this.trails.size >= MAX_TRAIL_BALLS && !this.trails.has(ball.id)) continue;
      activeIds.add(ball.id);
      let slot = this.trails.get(ball.id);
      if (!slot) {
        slot = this.createTrailSlot();
        this.trails.set(ball.id, slot);
        this.group.add(slot.mesh);
      }
      this.syncTrailSlot(slot, ball, time);
    }

    for (const [id, slot] of this.trails) {
      if (!activeIds.has(id)) {
        this.group.remove(slot.mesh);
        slot.geo.dispose();
        slot.mat.dispose();
        this.trails.delete(id);
      }
    }
  }

  private createTrailSlot(): TrailSlot {
    const segs = TRAIL_POINTS;
    const positions = new Float32Array(segs * 2 * 3);
    const uvs = new Float32Array(segs * 2 * 2);
    const indices: number[] = [];

    for (let i = 0; i < segs; i++) {
      const u = i / (segs - 1);
      uvs[i * 4] = u;
      uvs[i * 4 + 1] = 0;
      uvs[i * 4 + 2] = u;
      uvs[i * 4 + 3] = 1;
      if (i < segs - 1) {
        const a = i * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        indices.push(a, b, c, b, d, c);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setIndex(indices);

    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uChargeBoost: { value: 0 },
        uColorCore: { value: new THREE.Color(0xfef3c7) },
        uColorEdge: { value: new THREE.Color(0x5b9bd5) },
      },
      vertexShader: SHOCKWAVE_VERT,
      fragmentShader: TRAIL_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });

    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = 4;
    return { mesh, geo, mat, positions };
  }

  private syncTrailSlot(slot: TrailSlot, ball: Ball, time: number): void {
    const pts = ball.trail;
    const pos = slot.positions;
    const rally = ball.rallyCount ?? 0;
    const baseHalfW = ball.charged ? 0.28 : 0.16 + Math.min(0.11, rally * 0.02);

    if (ball.charged) {
      slot.mat.uniforms.uColorCore.value.setHex(0xfffbeb);
      slot.mat.uniforms.uColorEdge.value.setHex(0xf97316);
      slot.mat.uniforms.uChargeBoost.value = 1.0;
    } else if (rally >= 4) {
      slot.mat.uniforms.uColorCore.value.setHex(0xfff4cc);
      slot.mat.uniforms.uColorEdge.value.setHex(0xf59e0b);
      slot.mat.uniforms.uChargeBoost.value = 0.65;
    } else if (rally >= 2) {
      slot.mat.uniforms.uColorCore.value.setHex(0xfef9c3);
      slot.mat.uniforms.uColorEdge.value.setHex(0x22d3ee);
      slot.mat.uniforms.uChargeBoost.value = 0.3;
    } else {
      slot.mat.uniforms.uColorCore.value.setHex(0xe0f2fe);
      slot.mat.uniforms.uColorEdge.value.setHex(0x38bdf8);
      slot.mat.uniforms.uChargeBoost.value = 0.0;
    }
    slot.mat.uniforms.uTime.value = time;

    const count = pts.length;
    for (let i = 0; i < TRAIL_POINTS; i++) {
      const idx = Math.min(i, count - 1);
      const curr = pts[idx];
      const next = pts[Math.min(idx + 1, count - 1)];
      const prev = pts[Math.max(idx - 1, 0)];

      let dx = toWorldX(next.x) - toWorldX(prev.x);
      let dz = toWorldZ(next.y) - toWorldZ(prev.y);
      const len = Math.hypot(dx, dz) || 1;
      dx /= len;
      dz /= len;

      // Perpendicular normal in XZ plane
      const nx = -dz;
      const nz = dx;
      const taper = 1 - i / (TRAIL_POINTS - 1);
      const hw = baseHalfW * taper;
      const wx = toWorldX(curr.x);
      const wz = toWorldZ(curr.y);

      pos[i * 6] = wx + nx * hw;
      pos[i * 6 + 1] = 0.26;
      pos[i * 6 + 2] = wz + nz * hw;

      pos[i * 6 + 3] = wx - nx * hw;
      pos[i * 6 + 4] = 0.26;
      pos[i * 6 + 5] = wz - nz * hw;
    }

    (slot.geo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  }

  public dispose(): void {
    this.quadGeo.dispose();
    for (const s of this.shockwaves) s.mat.dispose();
    for (const sl of this.slashes) sl.mat.dispose();
    for (const sp of this.sparks) sp.mat.dispose();
    for (const [, tr] of this.trails) {
      tr.geo.dispose();
      tr.mat.dispose();
    }
    this.trails.clear();
    this.deathLineBeam.geometry.dispose();
    this.deathLineMat.dispose();
    this.deathLinePylonL.geometry.dispose();
    (this.deathLinePylonL.material as THREE.Material).dispose();
    this.telegraphMat.dispose();
  }
}
