import { DemoId } from '../types/ascii';

/**
 * Real-time procedural looping video source drawn onto an offscreen canvas.
 * Gives the studio immediate high-contrast 60fps video content with zero external assets.
 */
export class ProceduralDemoSource {
  public readonly canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  public readonly width = 640;
  public readonly height = 360;
  public readonly duration = 8; // seamless 8s loop

  // Cached starfield for Torus and Eclipse scenes
  private stars: Array<{ x: number; y: number; r: number; s: number }> = [];

  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = this.width;
    this.canvas.height = this.height;
    const ctx = this.canvas.getContext('2d');
    if (!ctx) throw new Error('Could not initialize procedural video canvas');
    this.ctx = ctx;

    for (let i = 0; i < 90; i++) {
      // Deterministic pseudo-random stars
      const seed = Math.sin(i * 127.1 + 311.7) * 43758.5453;
      const fx = seed - Math.floor(seed);
      const seed2 = Math.sin(i * 269.5 + 183.3) * 43758.5453;
      const fy = seed2 - Math.floor(seed2);
      const seed3 = Math.sin(i * 419.2 + 71.9) * 43758.5453;
      const fr = seed3 - Math.floor(seed3);
      this.stars.push({
        x: fx * this.width,
        y: fy * this.height,
        r: 0.8 + fr * 1.8,
        s: 0.35 + fr * 0.65,
      });
    }
  }

  render(demo: DemoId, timeSec: number): HTMLCanvasElement {
    const t = ((timeSec % this.duration) + this.duration) % this.duration;
    const phase = (t / this.duration) * Math.PI * 2;

    switch (demo) {
      case 'torus':
        this.drawTorus(phase);
        break;
      case 'plasma':
        this.drawPlasma(phase);
        break;
      case 'eclipse':
        this.drawEclipse(phase);
        break;
      case 'terrain':
        this.drawTerrain(phase);
        break;
    }

    return this.canvas;
  }

  private drawTorus(phase: number): void {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;

    const bg = ctx.createRadialGradient(w * 0.5, h * 0.5, 20, w * 0.5, h * 0.5, w * 0.65);
    bg.addColorStop(0, '#181c28');
    bg.addColorStop(1, '#040507');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle background stars
    for (let i = 0; i < this.stars.length; i++) {
      const st = this.stars[i];
      const twinkle = 0.45 + 0.55 * Math.sin(phase * 2 + i * 0.9);
      ctx.fillStyle = `rgba(210, 224, 255, ${(st.s * twinkle * 0.65).toFixed(2)})`;
      ctx.fillRect(st.x, st.y, st.r, st.r);
    }

    // Project 3D torus surface points sorted back-to-front
    const R = 1.65;
    const r = 0.72;
    const A = phase;
    const B = phase * 1.0 + 0.65;
    const cosA = Math.cos(A), sinA = Math.sin(A);
    const cosB = Math.cos(B), sinB = Math.sin(B);

    const points: Array<{ sx: number; sy: number; z: number; lum: number; u: number }> = [];
    const thetaSteps = 44;
    const phiSteps = 22;

    for (let i = 0; i < thetaSteps; i++) {
      const theta = (i / thetaSteps) * Math.PI * 2;
      const cosT = Math.cos(theta), sinT = Math.sin(theta);
      for (let j = 0; j < phiSteps; j++) {
        const phi = (j / phiSteps) * Math.PI * 2;
        const cosP = Math.cos(phi), sinP = Math.sin(phi);

        const ox = (R + r * cosP) * cosT;
        const oy = (R + r * cosP) * sinT;
        const oz = r * sinP;

        // Rotate around X (A) and Z (B)
        const y1 = oy * cosA - oz * sinA;
        const z1 = oy * sinA + oz * cosA;
        const x2 = ox * cosB - y1 * sinB;
        const y2 = ox * sinB + y1 * cosB;
        const z2 = z1 + 5.2;

        // Normal for directional light
        const nx = cosP * cosT;
        const ny = cosP * sinT;
        const nz = sinP;
        const ny1 = ny * cosA - nz * sinA;
        const nz1 = ny * sinA + nz * cosA;
        const nx2 = nx * cosB - ny1 * sinB;
        const ny2 = nx * sinB + ny1 * cosB;

        const lum = Math.max(0.05, Math.min(1, nx2 * 0.45 - ny2 * 0.58 - nz1 * 0.65 + 0.25));
        const invZ = 1 / z2;
        const sx = w * 0.5 + x2 * invZ * 430;
        const sy = h * 0.5 + y2 * invZ * 430;

        points.push({ sx, sy, z: z2, lum, u: theta / (Math.PI * 2) });
      }
    }

    points.sort((a, b) => b.z - a.z);

    for (let i = 0; i < points.length; i++) {
      const p = points[i];
      const radius = Math.max(2.6, (28 / p.z) * (0.65 + p.lum * 0.55));
      const hue = 22 + Math.sin(p.u * Math.PI * 2 + phase) * 28 + (p.lum > 0.7 ? 16 : 0);
      const sat = Math.round(78 - p.lum * 16);
      const light = Math.round(14 + p.lum * 76);
      ctx.fillStyle = `hsl(${hue.toFixed(0)}, ${sat}%, ${light}%)`;
      ctx.beginPath();
      ctx.arc(p.sx, p.sy, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawPlasma(phase: number): void {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    const cell = 12;
    const cols = Math.ceil(w / cell);
    const rows = Math.ceil(h / cell);

    for (let y = 0; y < rows; y++) {
      const ny = y / rows;
      for (let x = 0; x < cols; x++) {
        const nx = x / cols;
        const v1 = Math.sin(nx * 9.5 + phase * 2);
        const v2 = Math.cos(ny * 7.2 - phase * 1);
        const v3 = Math.sin((nx + ny) * 8.4 + Math.sin(phase) * 2.2);
        const cx = nx - 0.5 + 0.25 * Math.cos(phase);
        const cy = ny - 0.5 + 0.22 * Math.sin(phase);
        const v4 = Math.sin(Math.hypot(cx, cy) * 18 - phase * 3);

        const v = (v1 + v2 + v3 + v4) * 0.25; // -1..1
        const norm = v * 0.5 + 0.5;
        const crisp = Math.pow(norm, 1.35);

        const r = Math.round(18 + crisp * 238);
        const g = Math.round(28 + Math.sin(norm * Math.PI) * 165 + crisp * 50);
        const b = Math.round(60 + (1 - crisp) * 165 + Math.pow(norm, 3) * 90);

        ctx.fillStyle = `rgb(${Math.min(255, r)},${Math.min(255, g)},${Math.min(255, b)})`;
        ctx.fillRect(x * cell, y * cell, cell + 1, cell + 1);
      }
    }

    // Floating crisp lens rings
    for (let k = 0; k < 2; k++) {
      const ox = w * (0.5 + Math.cos(phase + k * Math.PI) * 0.24);
      const oy = h * (0.5 + Math.sin(phase * 2 + k * Math.PI) * 0.16);
      const grad = ctx.createRadialGradient(ox, oy, 8, ox, oy, 86);
      grad.addColorStop(0, 'rgba(255,255,255,0.92)');
      grad.addColorStop(0.5, 'rgba(255,195,95,0.28)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(ox, oy, 86, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawEclipse(phase: number): void {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    const cx = w * 0.5;
    const cy = h * 0.5;

    ctx.fillStyle = '#030406';
    ctx.fillRect(0, 0, w, h);

    // Star drift
    for (let i = 0; i < this.stars.length; i++) {
      const st = this.stars[i];
      const sx = (st.x + phase * 14 * st.s) % w;
      ctx.fillStyle = `rgba(220, 232, 255, ${(st.s * 0.7).toFixed(2)})`;
      ctx.fillRect(sx, st.y, st.r, st.r);
    }

    // Outer corona flare
    const corona = ctx.createRadialGradient(cx, cy, 62, cx, cy, 200);
    corona.addColorStop(0, 'rgba(255, 244, 214, 1)');
    corona.addColorStop(0.18, 'rgba(245, 158, 11, 0.85)');
    corona.addColorStop(0.5, 'rgba(180, 62, 24, 0.28)');
    corona.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = corona;
    ctx.beginPath();
    ctx.arc(cx, cy, 200, 0, Math.PI * 2);
    ctx.fill();

    // Solar prominence rays
    ctx.save();
    ctx.translate(cx, cy);
    for (let i = 0; i < 24; i++) {
      const ang = (i / 24) * Math.PI * 2 + phase * 0.25;
      const len = 104 + Math.sin(phase * 3 + i * 1.7) * 34;
      const grad = ctx.createLinearGradient(0, 0, Math.cos(ang) * len, Math.sin(ang) * len);
      grad.addColorStop(0, 'rgba(255, 230, 165, 0.65)');
      grad.addColorStop(1, 'rgba(245, 158, 11, 0)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 6 + Math.sin(phase * 2 + i) * 3;
      ctx.beginPath();
      ctx.moveTo(Math.cos(ang) * 68, Math.sin(ang) * 68);
      ctx.lineTo(Math.cos(ang) * len, Math.sin(ang) * len);
      ctx.stroke();
    }
    ctx.restore();

    // Orbiting moon occluder
    const moonX = cx + Math.sin(phase) * 42;
    const moonY = cy + Math.cos(phase * 2) * 14;
    ctx.fillStyle = '#040507';
    ctx.beginPath();
    ctx.arc(moonX, moonY, 68, 0, Math.PI * 2);
    ctx.fill();

    // Thin rim light on occluder
    ctx.strokeStyle = 'rgba(255, 240, 200, 0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(moonX, moonY, 68, -Math.PI * 0.35 + phase * 0.4, Math.PI * 0.45 + phase * 0.4);
    ctx.stroke();

    // Secondary orbiting satellite
    const sx = cx + Math.cos(phase) * 195;
    const sy = cy + Math.sin(phase) * 72;
    const satGrad = ctx.createRadialGradient(sx - 6, sy - 6, 2, sx, sy, 22);
    satGrad.addColorStop(0, '#f8fafc');
    satGrad.addColorStop(0.55, '#38bdf8');
    satGrad.addColorStop(1, '#09111f');
    ctx.fillStyle = satGrad;
    ctx.beginPath();
    ctx.arc(sx, sy, 20, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawTerrain(phase: number): void {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;

    const sky = ctx.createLinearGradient(0, 0, 0, h * 0.56);
    sky.addColorStop(0, '#070a12');
    sky.addColorStop(0.65, '#192238');
    sky.addColorStop(1, '#4c2c24');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Horizon sun
    const sunGrad = ctx.createRadialGradient(w * 0.5, h * 0.42, 6, w * 0.5, h * 0.42, 110);
    sunGrad.addColorStop(0, '#fff7dc');
    sunGrad.addColorStop(0.38, '#f59e0b');
    sunGrad.addColorStop(1, 'rgba(245, 158, 11, 0)');
    ctx.fillStyle = sunGrad;
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.42, 110, 0, Math.PI * 2);
    ctx.fill();

    // Dark lower ground
    ctx.fillStyle = '#06080b';
    ctx.fillRect(0, h * 0.44, w, h * 0.56);

    // Scrolling perspective wireframe ridges
    const rows = 20;
    const cols = 30;
    const scroll = (phase / (Math.PI * 2)) * 2;

    for (let rz = rows; rz >= 1; rz--) {
      const z = rz - (scroll % 1);
      if (z < 0.35) continue;
      const depth = z / rows;
      const scale = 300 / (z + 0.8);
      const baseY = h * 0.38 + scale * 1.45;
      const bright = Math.max(0.12, 1 - depth * 0.85);

      ctx.strokeStyle = `rgba(${Math.round(90 + bright * 165)}, ${Math.round(135 + bright * 90)}, ${Math.round(255 - bright * 95)}, ${bright.toFixed(2)})`;
      ctx.lineWidth = Math.max(1.2, 4.2 * (1 - depth));
      ctx.beginPath();

      for (let cx = 0; cx <= cols; cx++) {
        const nx = (cx - cols / 2) / (cols / 2); // -1..1
        const worldZ = z + Math.floor(scroll);
        const valley = Math.min(1, Math.pow(Math.abs(nx), 1.4) * 1.35);
        const ridge =
          (Math.sin(nx * 5.2 + worldZ * 0.55) * 0.55 +
            Math.cos(worldZ * 0.85 - nx * 2.4) * 0.45 +
            0.7) *
          valley;
        const px = w * 0.5 + nx * scale * 5.8;
        const py = baseY - ridge * scale * 1.25;
        if (cx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
  }
}
