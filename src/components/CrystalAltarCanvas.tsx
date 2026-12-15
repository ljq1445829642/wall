import React, { useEffect, useRef } from 'react';

interface CrystalAltarCanvasProps {
  pointerOffset: { x: number; y: number };
  pulseTrigger: number;
}

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

interface CrystalSpec {
  id: number;
  isMain: boolean;
  orbitRadiusX: number;
  orbitRadiusZ: number;
  orbitSpeed: number;
  orbitPhase: number;
  baseOffsetY: number;
  bobAmp: number;
  bobSpeed: number;
  bobPhase: number;
  radius: number;
  height: number;
  spinSpeed: number;
  spinPhase: number;
  tiltX: number;
  tiltZ: number;
  palette: 'gold' | 'cyan';
  sides: number;
}

interface EmberMote {
  xOffset: number;
  y: number;
  vy: number;
  vxDrift: number;
  phase: number;
  size: number;
  alpha: number;
  color: string;
}

function rotatePoint(p: Vec3, rx: number, ry: number, rz: number): Vec3 {
  // Rotate around Y
  const cy = Math.cos(ry);
  const sy = Math.sin(ry);
  const x1 = p.x * cy + p.z * sy;
  const z1 = -p.x * sy + p.z * cy;
  const y1 = p.y;

  // Rotate around X
  const cx = Math.cos(rx);
  const sx = Math.sin(rx);
  const y2 = y1 * cx - z1 * sx;
  const z2 = y1 * sx + z1 * cx;
  const x2 = x1;

  // Rotate around Z
  const cz = Math.cos(rz);
  const sz = Math.sin(rz);
  return {
    x: x2 * cz - y2 * sz,
    y: x2 * sz + y2 * cz,
    z: z2,
  };
}

function subVec(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

function cross(a: Vec3, b: Vec3): Vec3 {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

function normalize(v: Vec3): Vec3 {
  const len = Math.hypot(v.x, v.y, v.z) || 1;
  return { x: v.x / len, y: v.y / len, z: v.z / len };
}

function shadeHex(palette: 'gold' | 'cyan', lightDot: number, flare: number): string {
  const t = Math.max(0, Math.min(1, lightDot * 0.68 + 0.34 + flare * 0.25));
  if (palette === 'gold') {
    const stops = [
      [112, 66, 24],
      [182, 120, 40],
      [234, 184, 78],
      [255, 241, 186],
    ];
    const scaled = t * (stops.length - 1);
    const idx = Math.min(stops.length - 2, Math.floor(scaled));
    const frac = scaled - idx;
    const c0 = stops[idx];
    const c1 = stops[idx + 1];
    const r = Math.round(c0[0] + (c1[0] - c0[0]) * frac);
    const g = Math.round(c0[1] + (c1[1] - c0[1]) * frac);
    const b = Math.round(c0[2] + (c1[2] - c0[2]) * frac);
    return `rgb(${r},${g},${b})`;
  }
  const stops = [
    [28, 72, 98],
    [52, 134, 168],
    [118, 212, 232],
    [224, 250, 255],
  ];
  const scaled = t * (stops.length - 1);
  const idx = Math.min(stops.length - 2, Math.floor(scaled));
  const frac = scaled - idx;
  const c0 = stops[idx];
  const c1 = stops[idx + 1];
  const r = Math.round(c0[0] + (c1[0] - c0[0]) * frac);
  const g = Math.round(c0[1] + (c1[1] - c0[1]) * frac);
  const b = Math.round(c0[2] + (c1[2] - c0[2]) * frac);
  return `rgb(${r},${g},${b})`;
}

const CRYSTAL_SPECS: CrystalSpec[] = [
  // Towering central sovereign prism crystal
  {
    id: 0,
    isMain: true,
    orbitRadiusX: 0,
    orbitRadiusZ: 0,
    orbitSpeed: 0,
    orbitPhase: 0,
    baseOffsetY: -6,
    bobAmp: 9,
    bobSpeed: 1.55,
    bobPhase: 0,
    radius: 34,
    height: 118,
    spinSpeed: 0.65,
    spinPhase: 0.3,
    tiltX: 0.14,
    tiltZ: -0.05,
    palette: 'gold',
    sides: 6,
  },
  // 8 orbiting hand-inked crystal shards passing behind & in front of the core
  {
    id: 1,
    isMain: false,
    orbitRadiusX: 76,
    orbitRadiusZ: 34,
    orbitSpeed: 0.48,
    orbitPhase: 0.2,
    baseOffsetY: -26,
    bobAmp: 8,
    bobSpeed: 2.1,
    bobPhase: 1.1,
    radius: 13,
    height: 46,
    spinSpeed: -1.1,
    spinPhase: 0.7,
    tiltX: 0.25,
    tiltZ: 0.18,
    palette: 'cyan',
    sides: 5,
  },
  {
    id: 2,
    isMain: false,
    orbitRadiusX: 88,
    orbitRadiusZ: 42,
    orbitSpeed: 0.48,
    orbitPhase: 2.35,
    baseOffsetY: 16,
    bobAmp: 7,
    bobSpeed: 1.8,
    bobPhase: 2.4,
    radius: 15,
    height: 52,
    spinSpeed: 1.05,
    spinPhase: 1.9,
    tiltX: -0.18,
    tiltZ: -0.2,
    palette: 'gold',
    sides: 5,
  },
  {
    id: 3,
    isMain: false,
    orbitRadiusX: 72,
    orbitRadiusZ: 30,
    orbitSpeed: 0.48,
    orbitPhase: 4.35,
    baseOffsetY: -8,
    bobAmp: 9,
    bobSpeed: 2.3,
    bobPhase: 3.7,
    radius: 11,
    height: 38,
    spinSpeed: 1.35,
    spinPhase: 0.1,
    tiltX: 0.2,
    tiltZ: -0.15,
    palette: 'cyan',
    sides: 4,
  },
  {
    id: 4,
    isMain: false,
    orbitRadiusX: 52,
    orbitRadiusZ: 24,
    orbitSpeed: -0.62,
    orbitPhase: 1.1,
    baseOffsetY: -64,
    bobAmp: 6,
    bobSpeed: 2.5,
    bobPhase: 0.6,
    radius: 10,
    height: 34,
    spinSpeed: -1.45,
    spinPhase: 2.3,
    tiltX: 0.28,
    tiltZ: 0.12,
    palette: 'gold',
    sides: 4,
  },
  {
    id: 5,
    isMain: false,
    orbitRadiusX: 56,
    orbitRadiusZ: 26,
    orbitSpeed: -0.62,
    orbitPhase: 4.1,
    baseOffsetY: 34,
    bobAmp: 6,
    bobSpeed: 2.0,
    bobPhase: 2.9,
    radius: 11,
    height: 36,
    spinSpeed: 1.25,
    spinPhase: 1.2,
    tiltX: -0.22,
    tiltZ: 0.14,
    palette: 'cyan',
    sides: 4,
  },
  {
    id: 6,
    isMain: false,
    orbitRadiusX: 98,
    orbitRadiusZ: 46,
    orbitSpeed: 0.34,
    orbitPhase: 5.5,
    baseOffsetY: -44,
    bobAmp: 7,
    bobSpeed: 1.7,
    bobPhase: 4.1,
    radius: 12,
    height: 42,
    spinSpeed: -0.95,
    spinPhase: 0.9,
    tiltX: 0.16,
    tiltZ: -0.24,
    palette: 'gold',
    sides: 5,
  },
  {
    id: 7,
    isMain: false,
    orbitRadiusX: 40,
    orbitRadiusZ: 18,
    orbitSpeed: 0.78,
    orbitPhase: 3.1,
    baseOffsetY: -90,
    bobAmp: 5,
    bobSpeed: 2.7,
    bobPhase: 1.8,
    radius: 8,
    height: 26,
    spinSpeed: 1.6,
    spinPhase: 2.7,
    tiltX: 0.1,
    tiltZ: 0.1,
    palette: 'gold',
    sides: 4,
  },
  {
    id: 8,
    isMain: false,
    orbitRadiusX: 92,
    orbitRadiusZ: 38,
    orbitSpeed: -0.4,
    orbitPhase: 0.7,
    baseOffsetY: 30,
    bobAmp: 6,
    bobSpeed: 2.2,
    bobPhase: 0.2,
    radius: 9,
    height: 30,
    spinSpeed: -1.3,
    spinPhase: 3.4,
    tiltX: -0.15,
    tiltZ: -0.18,
    palette: 'cyan',
    sides: 4,
  },
];

export const CrystalAltarCanvas: React.FC<CrystalAltarCanvasProps> = ({
  pointerOffset,
  pulseTrigger,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointerRef = useRef(pointerOffset);
  const pulseTimerRef = useRef(0);

  pointerRef.current = pointerOffset;

  useEffect(() => {
    if (pulseTrigger > 0) {
      pulseTimerRef.current = 1.0;
    }
  }, [pulseTrigger]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const imgAspect = 16 / 9;

    const embers: EmberMote[] = Array.from({ length: 34 }, (_, i) => ({
      xOffset: ((i * 37) % 140) - 70,
      y: ((i * 53) % 240) - 110,
      vy: 16 + ((i * 19) % 24),
      vxDrift: 8 + ((i * 11) % 14),
      phase: i * 0.67,
      size: 1.4 + (i % 3) * 0.9,
      alpha: 0.45 + (i % 4) * 0.14,
      color: i % 3 === 0 ? '#86ecff' : '#f9c76b',
    }));

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.clientWidth || window.innerWidth;
      const h = canvas.clientHeight || window.innerHeight;
      canvas.width = Math.max(1, Math.floor(w * dpr));
      canvas.height = Math.max(1, Math.floor(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    let rafId = 0;
    let lastTs = performance.now();
    let elapsed = 0;

    const drawCrystal = (
      cx: number,
      cy: number,
      scale: number,
      spec: CrystalSpec,
      rotY: number,
      rx: number,
      rz: number,
      flare: number
    ) => {
      const r = spec.radius * scale;
      const halfH = spec.height * 0.5 * scale;
      const shoulderH = halfH * 0.44;
      const lowerH = -halfH * 0.42;

      const topApex = rotatePoint({ x: 0, y: -halfH, z: 0 }, rx, rotY, rz);
      const bottomApex = rotatePoint({ x: 0, y: halfH, z: 0 }, rx, rotY, rz);

      const upperRing: Vec3[] = [];
      const lowerRing: Vec3[] = [];
      for (let i = 0; i < spec.sides; i++) {
        const a = (i / spec.sides) * Math.PI * 2;
        const cosA = Math.cos(a);
        const sinA = Math.sin(a);
        upperRing.push(
          rotatePoint({ x: cosA * r * 0.86, y: -shoulderH, z: sinA * r * 0.86 }, rx, rotY, rz)
        );
        lowerRing.push(
          rotatePoint({ x: cosA * r * 0.96, y: -lowerH, z: sinA * r * 0.96 }, rx, rotY, rz)
        );
      }

      const faces: Array<{ pts: Vec3[]; avgZ: number; dot: number }> = [];
      const lightDir = normalize({ x: -0.45, y: -0.68, z: 0.58 });

      const pushFace = (a: Vec3, b: Vec3, c: Vec3, d?: Vec3) => {
        const v1 = subVec(b, a);
        const v2 = subVec(c, a);
        const normal = normalize(cross(v1, v2));
        if (normal.z <= -0.08) return; // back-face cull
        const dot = normal.x * lightDir.x + normal.y * lightDir.y + normal.z * lightDir.z;
        const pts = d ? [a, b, c, d] : [a, b, c];
        const avgZ = pts.reduce((acc, p) => acc + p.z, 0) / pts.length;
        faces.push({ pts, avgZ, dot });
      };

      for (let i = 0; i < spec.sides; i++) {
        const next = (i + 1) % spec.sides;
        pushFace(topApex, upperRing[next], upperRing[i]);
        pushFace(upperRing[i], upperRing[next], lowerRing[next], lowerRing[i]);
        pushFace(lowerRing[i], lowerRing[next], bottomApex);
      }

      faces.sort((f1, f2) => f1.avgZ - f2.avgZ);

      // Soft aura behind crystal
      const auraGrad = ctx.createRadialGradient(
        cx,
        cy,
        r * 0.2,
        cx,
        cy,
        halfH * 1.45
      );
      if (spec.palette === 'gold') {
        auraGrad.addColorStop(0, `rgba(255, 214, 118, ${spec.isMain ? 0.34 + flare * 0.25 : 0.22})`);
        auraGrad.addColorStop(0.5, `rgba(116, 218, 240, ${spec.isMain ? 0.14 : 0.08})`);
        auraGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      } else {
        auraGrad.addColorStop(0, `rgba(122, 232, 250, ${0.24 + flare * 0.16})`);
        auraGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      }
      ctx.fillStyle = auraGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, halfH * 1.45, 0, Math.PI * 2);
      ctx.fill();

      // Draw facets with crisp hand-inked dark borders
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      for (const face of faces) {
        ctx.beginPath();
        face.pts.forEach((p, idx) => {
          const sx = cx + p.x;
          const sy = cy + p.y;
          if (idx === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        });
        ctx.closePath();
        ctx.fillStyle = shadeHex(spec.palette, face.dot, flare);
        ctx.fill();
        ctx.strokeStyle = 'rgba(7, 8, 12, 0.88)';
        ctx.lineWidth = spec.isMain ? 2.1 : 1.5;
        ctx.stroke();
      }

      // Crisp inner bright specular edge on front-lit faces
      if (spec.isMain) {
        ctx.strokeStyle = 'rgba(255, 248, 224, 0.55)';
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.moveTo(cx + topApex.x, cy + topApex.y);
        ctx.lineTo(cx + upperRing[0].x, cy + upperRing[0].y);
        ctx.lineTo(cx + lowerRing[0].x, cy + lowerRing[0].y);
        ctx.stroke();
      }
    };

    const drawOrbitRing = (
      cx: number,
      cy: number,
      rx: number,
      ry: number,
      tilt: number,
      spin: number,
      color: string,
      alpha: number
    ) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(tilt);
      ctx.strokeStyle = color;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([12, 8, 4, 8]);
      ctx.lineDashOffset = -spin * 26;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Small orbital rune diamonds on the ring
      ctx.setLineDash([]);
      for (let i = 0; i < 4; i++) {
        const a = spin + (i * Math.PI) / 2;
        const px = Math.cos(a) * rx;
        const py = Math.sin(a) * ry;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(px, py - 3.5);
        ctx.lineTo(px + 3.5, py);
        ctx.lineTo(px, py + 3.5);
        ctx.lineTo(px - 3.5, py);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    };

    const frame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      if (!reducedMotion) {
        elapsed += dt;
      }
      if (pulseTimerRef.current > 0) {
        pulseTimerRef.current = Math.max(0, pulseTimerRef.current - dt * 1.4);
      }

      const w = canvas.clientWidth || window.innerWidth;
      const h = canvas.clientHeight || window.innerHeight;
      ctx.clearRect(0, 0, w, h);

      // Compute exact normalized (u, v) anchor inside the stone arch of title_ruin_backdrop
      const viewAspect = w / Math.max(1, h);
      let renderedW = w;
      let renderedH = h;
      let offsetX = 0;
      let offsetY = 0;
      if (viewAspect > imgAspect) {
        renderedW = w;
        renderedH = w / imgAspect;
        offsetY = (h - renderedH) * 0.5;
      } else {
        renderedH = h;
        renderedW = h * imgAspect;
        // Narrow screens anchor at 71.5% X so the crystal archway stays framed nicely
        const alignX = w < 640 ? 0.72 : 0.5;
        offsetX = (w - renderedW) * alignX;
      }

      const ptr = pointerRef.current;
      const anchorX = offsetX + renderedW * 0.715 + ptr.x * 10;
      const anchorY = offsetY + renderedH * 0.385 + ptr.y * 7;
      const unitScale = Math.max(0.68, Math.min(1.38, renderedH / 900));
      const flare = pulseTimerRef.current;

      // Soft pulsing light column inside the arch
      const beamGrad = ctx.createRadialGradient(
        anchorX,
        anchorY + 18 * unitScale,
        8 * unitScale,
        anchorX,
        anchorY + 10 * unitScale,
        175 * unitScale
      );
      const beamPulse = 0.24 + 0.07 * Math.sin(elapsed * 2.1) + flare * 0.22;
      beamGrad.addColorStop(0, `rgba(116, 224, 245, ${beamPulse})`);
      beamGrad.addColorStop(0.42, `rgba(242, 182, 82, ${beamPulse * 0.78})`);
      beamGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.arc(anchorX, anchorY + 10 * unitScale, 175 * unitScale, 0, Math.PI * 2);
      ctx.fill();

      // Rear tilted orbital astrolabe ring
      drawOrbitRing(
        anchorX,
        anchorY,
        96 * unitScale,
        34 * unitScale,
        -0.22 + ptr.x * 0.04,
        elapsed * 0.55,
        '#e8b95c',
        0.48 + flare * 0.3
      );

      // Compute crystal positions & sort by depth Z
      const drawList = CRYSTAL_SPECS.map((spec) => {
        const orbitAngle = elapsed * spec.orbitSpeed + spec.orbitPhase;
        const ox = Math.cos(orbitAngle) * spec.orbitRadiusX * unitScale;
        const oz = Math.sin(orbitAngle) * spec.orbitRadiusZ;
        const bobY = Math.sin(elapsed * spec.bobSpeed + spec.bobPhase) * spec.bobAmp * unitScale;
        const cx = anchorX + ox;
        const cy = anchorY + spec.baseOffsetY * unitScale + bobY + oz * 0.14 * unitScale;
        const depthScale = spec.isMain ? unitScale : unitScale * (1 + oz * 0.0042);
        return {
          spec,
          cx,
          cy,
          z: spec.isMain ? 0 : oz,
          scale: depthScale,
          rotY: elapsed * spec.spinSpeed + spec.spinPhase + ptr.x * 0.28,
          rx: spec.tiltX + ptr.y * 0.12,
          rz: spec.tiltZ + Math.sin(elapsed * 0.9 + spec.id) * 0.05,
        };
      }).sort((a, b) => a.z - b.z);

      for (const item of drawList) {
        drawCrystal(
          item.cx,
          item.cy,
          item.scale,
          item.spec,
          item.rotY,
          item.rx,
          item.rz,
          flare
        );
      }

      // Outer sovereign astrolabe rune ring framing the stone arch
      drawOrbitRing(
        anchorX,
        anchorY - 4 * unitScale,
        124 * unitScale,
        44 * unitScale,
        -0.08 + ptr.x * 0.03,
        elapsed * 0.34,
        '#c9933b',
        0.3 + flare * 0.25
      );

      // Front cyan orbital ring
      drawOrbitRing(
        anchorX,
        anchorY + 6 * unitScale,
        74 * unitScale,
        24 * unitScale,
        0.24 - ptr.x * 0.04,
        -elapsed * 0.72,
        '#7de4f5',
        0.42 + flare * 0.28
      );

      // Rising starlight embers drifting up from the shattered stone pedestal
      for (const e of embers) {
        if (!reducedMotion) {
          e.y -= e.vy * dt;
          if (e.y < -145) {
            e.y = 115;
          }
        }
        const progress = (115 - e.y) / 260;
        const fade = Math.sin(Math.min(1, Math.max(0, progress)) * Math.PI);
        const ex = anchorX + (e.xOffset + Math.sin(elapsed * 1.8 + e.phase) * e.vxDrift) * unitScale;
        const ey = anchorY + e.y * unitScale;
        ctx.save();
        ctx.globalAlpha = e.alpha * fade * (0.8 + flare * 0.5);
        ctx.fillStyle = e.color;
        ctx.shadowColor = e.color;
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(ex, ey, e.size * unitScale, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Expanding click crystal pulse ring
      if (flare > 0.01) {
        const ringR = (1 - flare) * 165 * unitScale + 24 * unitScale;
        ctx.save();
        ctx.globalAlpha = flare * 0.75;
        ctx.strokeStyle = '#ffe59c';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(anchorX, anchorY, ringR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      if (!reducedMotion) {
        rafId = window.requestAnimationFrame(frame);
      }
    };

    rafId = window.requestAnimationFrame(frame);

    return () => {
      window.removeEventListener('resize', resize);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      data-testid="title-crystal-canvas"
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 h-full w-full"
    />
  );
};
