import { ImageMotion } from '../types/ascii';

export const IMAGE_MOTION_OPTIONS: Array<{
  id: ImageMotion;
  label: string;
  description: string;
}> = [
  { id: 'ken-burns', label: 'Slow Drift', description: 'Gentle cinema zoom and pan' },
  { id: 'shimmer', label: 'Glyph Shimmer', description: 'Sweeping light wave across characters' },
  { id: 'scanline', label: 'Scanline', description: 'Vertical beam brightening details' },
  { id: 'pulse', label: 'Breath Pulse', description: 'Subtle rhythmic scale and glow' },
  { id: 'still', label: 'Still Frame', description: 'Hold static image' },
];

/**
 * Renders an uploaded HTMLImageElement onto an offscreen canvas with seamless
 * looping motion and lighting effects so static images become living ASCII videos.
 */
export class ImageMotionSource {
  public readonly canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  public readonly duration = 6; // seamless 6s default loop

  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 640;
    this.canvas.height = 360;
    const ctx = this.canvas.getContext('2d');
    if (!ctx) throw new Error('Could not initialize image motion canvas');
    this.ctx = ctx;
  }

  render(
    image: HTMLImageElement,
    motion: ImageMotion,
    timeSec: number,
    loopDuration = this.duration
  ): HTMLCanvasElement {
    const srcW = image.naturalWidth || image.width || 640;
    const srcH = image.naturalHeight || image.height || 360;

    // Cap working canvas so huge 4K photos stay blazing fast at 60fps
    const maxEdge = 1280;
    const scaleDown = Math.min(1, maxEdge / Math.max(srcW, srcH));
    const w = Math.max(2, Math.round(srcW * scaleDown));
    const h = Math.max(2, Math.round(srcH * scaleDown));

    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }

    const ctx = this.ctx;
    const dur = Math.max(1, loopDuration);
    const t = ((timeSec % dur) + dur) % dur;
    const phase = (t / dur) * Math.PI * 2; // 0..2pi seamless

    ctx.save();
    ctx.clearRect(0, 0, w, h);

    if (motion === 'still') {
      ctx.drawImage(image, 0, 0, w, h);
      ctx.restore();
      return this.canvas;
    }

    if (motion === 'ken-burns') {
      // Seamless circular zoom + subtle pan
      const zoom = 1.06 + Math.sin(phase) * 0.06;
      const drawW = w * zoom;
      const drawH = h * zoom;
      const panX = Math.cos(phase) * (drawW - w) * 0.35;
      const panY = Math.sin(phase * 2) * (drawH - h) * 0.25;
      ctx.drawImage(image, (w - drawW) * 0.5 + panX, (h - drawH) * 0.5 + panY, drawW, drawH);
      ctx.restore();
      return this.canvas;
    }

    if (motion === 'pulse') {
      const zoom = 1.02 + (0.5 - 0.5 * Math.cos(phase * 2)) * 0.045;
      const drawW = w * zoom;
      const drawH = h * zoom;
      ctx.drawImage(image, (w - drawW) * 0.5, (h - drawH) * 0.5, drawW, drawH);
      // Soft rhythmic radial vignette glow
      const pulseStrength = 0.08 + 0.14 * (0.5 + 0.5 * Math.sin(phase * 2));
      const grad = ctx.createRadialGradient(
        w * 0.5,
        h * 0.5,
        w * 0.08,
        w * 0.5,
        h * 0.5,
        Math.max(w, h) * 0.72
      );
      grad.addColorStop(0, `rgba(255,255,255,${pulseStrength.toFixed(3)})`);
      grad.addColorStop(1, 'rgba(0,0,0,0.16)');
      ctx.globalCompositeOperation = 'overlay';
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
      return this.canvas;
    }

    // Draw base image for shimmer and scanline modes
    ctx.drawImage(image, 0, 0, w, h);

    if (motion === 'shimmer') {
      // Diagonal traveling highlight wave that ripples ASCII character density
      const sweep = (t / dur) * (w + h * 1.4) - h * 0.7;
      const bandW = Math.max(80, w * 0.28);
      const grad = ctx.createLinearGradient(sweep - bandW, 0, sweep + bandW, h * 0.45);
      grad.addColorStop(0, 'rgba(255,255,255,0)');
      grad.addColorStop(0.5, 'rgba(255,255,255,0.42)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.globalCompositeOperation = 'screen';
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Secondary subtle counter-wave
      const sweep2 = (1 - t / dur) * (w + h * 1.2) - h * 0.6;
      const grad2 = ctx.createLinearGradient(sweep2 - bandW * 0.8, h, sweep2 + bandW * 0.8, 0);
      grad2.addColorStop(0, 'rgba(0,0,0,0)');
      grad2.addColorStop(0.5, 'rgba(255,255,255,0.22)');
      grad2.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad2;
      ctx.fillRect(0, 0, w, h);
    } else if (motion === 'scanline') {
      // Subtle cinema scanline band traveling top-to-bottom
      const beamY = ((t / dur) * 1.25 - 0.125) * h;
      const beamH = Math.max(36, h * 0.22);
      const grad = ctx.createLinearGradient(0, beamY - beamH, 0, beamY + beamH);
      grad.addColorStop(0, 'rgba(255,255,255,0)');
      grad.addColorStop(0.5, 'rgba(255,255,255,0.48)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.globalCompositeOperation = 'screen';
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Slight dimming far from the beam for crisp ASCII reveal contrast
      ctx.globalCompositeOperation = 'source-over';
      const dimTop = ctx.createLinearGradient(0, 0, 0, h);
      const center = Math.max(0.02, Math.min(0.98, beamY / h));
      dimTop.addColorStop(0, 'rgba(0,0,0,0.28)');
      dimTop.addColorStop(center, 'rgba(0,0,0,0)');
      dimTop.addColorStop(1, 'rgba(0,0,0,0.28)');
      ctx.fillStyle = dimTop;
      ctx.fillRect(0, 0, w, h);
    }

    ctx.restore();
    return this.canvas;
  }
}
