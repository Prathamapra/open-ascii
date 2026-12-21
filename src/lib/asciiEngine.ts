import { AsciiSettings } from '../types/ascii';
import { CHARSET_MAP } from './asciiPresets';

const BAYER_4X4 = [
  0, 8, 2, 10,
  12, 4, 14, 6,
  3, 11, 1, 9,
  15, 7, 13, 5,
];

// Braille dot bitmasks mapped to [dx, dy] inside a 2x4 cell
const BRAILLE_BITS: ReadonlyArray<[number, number, number]> = [
  [0, 0, 0x01],
  [0, 1, 0x02],
  [0, 2, 0x04],
  [1, 0, 0x08],
  [1, 1, 0x10],
  [1, 2, 0x20],
  [0, 3, 0x40],
  [1, 3, 0x80],
];

export interface RenderedGridMeta {
  cols: number;
  rows: number;
  cellWidth: number;
  cellHeight: number;
  fontSize: number;
}

export interface AsciiFrameResult {
  text: string;
  meta: RenderedGridMeta;
}

function clampByte(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : v;
}

function applyGrading(r: number, g: number, b: number, s: AsciiSettings): [number, number, number] {
  let nr = r;
  let ng = g;
  let nb = b;

  // Brightness
  if (s.brightness !== 0) {
    const off = s.brightness * 2.55;
    nr += off;
    ng += off;
    nb += off;
  }

  // Contrast around midpoint 128
  if (s.contrast !== 1) {
    nr = (nr - 128) * s.contrast + 128;
    ng = (ng - 128) * s.contrast + 128;
    nb = (nb - 128) * s.contrast + 128;
  }

  // Gamma
  if (s.gamma !== 1) {
    const invG = 1 / Math.max(0.2, s.gamma);
    nr = Math.pow(clampByte(nr) / 255, invG) * 255;
    ng = Math.pow(clampByte(ng) / 255, invG) * 255;
    nb = Math.pow(clampByte(nb) / 255, invG) * 255;
  }

  // Saturation (used for color & mosaic modes)
  if (s.saturation !== 1 && (s.colorMode === 'color' || s.colorMode === 'mosaic')) {
    const luma = 0.2126 * nr + 0.7152 * ng + 0.0722 * nb;
    nr = luma + (nr - luma) * s.saturation;
    ng = luma + (ng - luma) * s.saturation;
    nb = luma + (nb - luma) * s.saturation;
  }

  return [clampByte(nr), clampByte(ng), clampByte(nb)];
}

function thermalColor(lumaNorm: number): string {
  // Smooth perceptual black -> indigo -> crimson -> amber -> white
  const t = Math.max(0, Math.min(1, lumaNorm));
  let r: number, g: number, b: number;
  if (t < 0.25) {
    const k = t / 0.25;
    r = 12 + k * 58;
    g = 8 + k * 14;
    b = 26 + k * 98;
  } else if (t < 0.5) {
    const k = (t - 0.25) / 0.25;
    r = 70 + k * 135;
    g = 22 + k * 24;
    b = 124 - k * 56;
  } else if (t < 0.78) {
    const k = (t - 0.5) / 0.28;
    r = 205 + k * 50;
    g = 46 + k * 148;
    b = 68 - k * 42;
  } else {
    const k = (t - 0.78) / 0.22;
    r = 255;
    g = 194 + k * 61;
    b = 26 + k * 224;
  }
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}

function phosphorColor(lumaNorm: number): string {
  const t = Math.max(0, Math.min(1, lumaNorm));
  const r = Math.round(t > 0.75 ? (t - 0.75) * 4 * 170 : 10 + t * 24);
  const g = Math.round(35 + t * 220);
  const b = Math.round(18 + t * 115 + (t > 0.8 ? (t - 0.8) * 5 * 95 : 0));
  return `rgb(${r},${g},${b})`;
}

function getCharset(s: AsciiSettings): string {
  if (s.charset === 'custom') {
    return s.customChars.length > 0 ? s.customChars : ' .:-=+*#%@';
  }
  if (s.charset === 'braille') {
    return ' ';
  }
  return CHARSET_MAP[s.charset];
}

function edgeCharFromGradient(gx: number, gy: number): string {
  const angle = Math.atan2(gy, gx) * (180 / Math.PI);
  const absAngle = ((angle % 180) + 180) % 180;
  if (absAngle < 22.5 || absAngle >= 157.5) return '|';
  if (absAngle < 67.5) return '/';
  if (absAngle < 112.5) return '-';
  return '\\';
}

export class AsciiRenderer {
  private sampleCanvas: HTMLCanvasElement;
  private sampleCtx: CanvasRenderingContext2D;
  private lumaBuffer: Float32Array = new Float32Array(0);
  private rgbBuffer: Uint8ClampedArray = new Uint8ClampedArray(0);
  private measuredAspect: number | null = null;

  constructor() {
    this.sampleCanvas = document.createElement('canvas');
    const ctx = this.sampleCanvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) {
      throw new Error('Could not initialize 2D sampling canvas');
    }
    this.sampleCtx = ctx;
  }

  private getCharAspect(ctx: CanvasRenderingContext2D): number {
    if (this.measuredAspect !== null) return this.measuredAspect;
    ctx.font = '600 20px "JetBrains Mono", monospace';
    const w = ctx.measureText('M').width;
    if (w > 4 && w < 20) {
      const fontLoaded =
        typeof document !== 'undefined' &&
        document.fonts &&
        Array.from(document.fonts).some(
          (f) => f.family.includes('JetBrains Mono') && f.status === 'loaded'
        );
      if (fontLoaded) {
        this.measuredAspect = w / 20;
      }
      return w / 20;
    }
    return 0.6;
  }

  render(
    source: CanvasImageSource,
    sourceWidth: number,
    sourceHeight: number,
    targetCanvas: HTMLCanvasElement,
    settings: AsciiSettings,
    options?: {
      captureText?: boolean;
      targetWidth?: number;
      targetHeight?: number;
      compareSplit?: number | null; // 0..1 fraction for left original video
      mirror?: boolean;
    }
  ): AsciiFrameResult | null {
    if (sourceWidth <= 0 || sourceHeight <= 0) return null;

    const targetCtx = targetCanvas.getContext('2d');
    if (!targetCtx) return null;

    const outW = options?.targetWidth ?? targetCanvas.width;
    const outH = options?.targetHeight ?? targetCanvas.height;
    if (outW <= 0 || outH <= 0) return null;

    const isBraille = settings.charset === 'braille';
    const cols = Math.max(24, Math.min(240, Math.round(settings.columns)));
    const videoRatio = sourceHeight / sourceWidth;
    const rows = Math.max(
      14,
      Math.round(cols * videoRatio * settings.aspectRatio)
    );

    const sampleW = isBraille ? cols * 2 : cols;
    const sampleH = isBraille ? rows * 4 : rows;

    if (this.sampleCanvas.width !== sampleW || this.sampleCanvas.height !== sampleH) {
      this.sampleCanvas.width = sampleW;
      this.sampleCanvas.height = sampleH;
    }

    // Draw frame to sampling canvas
    this.sampleCtx.save();
    if (options?.mirror) {
      this.sampleCtx.translate(sampleW, 0);
      this.sampleCtx.scale(-1, 1);
    }
    this.sampleCtx.drawImage(source, 0, 0, sampleW, sampleH);
    this.sampleCtx.restore();

    const imageData = this.sampleCtx.getImageData(0, 0, sampleW, sampleH);
    const data = imageData.data;

    const totalSamples = sampleW * sampleH;
    if (this.lumaBuffer.length !== totalSamples) {
      this.lumaBuffer = new Float32Array(totalSamples);
      this.rgbBuffer = new Uint8ClampedArray(totalSamples * 3);
    }

    const lumaBuf = this.lumaBuffer;
    const rgbBuf = this.rgbBuffer;

    for (let i = 0, p = 0, q = 0; i < totalSamples; i++, p += 4, q += 3) {
      const [gr, gg, gb] = applyGrading(data[p], data[p + 1], data[p + 2], settings);
      rgbBuf[q] = gr;
      rgbBuf[q + 1] = gg;
      rgbBuf[q + 2] = gb;
      const lum = (0.2126 * gr + 0.7152 * gg + 0.0722 * gb) / 255;
      lumaBuf[i] = settings.invert ? 1 - lum : lum;
    }

    // Compute layout to fit cleanly inside targetCanvas preserving aspect ratio
    const cellW = outW / cols;
    const cellH = outH / rows;
    const baseAspect = this.getCharAspect(targetCtx);
    const fontSize = Math.max(
      5,
      Math.min(cellH / Math.max(0.75, settings.lineHeight), (cellW / baseAspect) * 1.06)
    );

    // Paint background
    targetCtx.save();
    targetCtx.fillStyle = settings.bgColor;
    targetCtx.fillRect(0, 0, outW, outH);

    // Optional faint video underlay
    if (settings.showOriginalOpacity > 0.005) {
      targetCtx.save();
      targetCtx.globalAlpha = settings.showOriginalOpacity;
      if (options?.mirror) {
        targetCtx.translate(outW, 0);
        targetCtx.scale(-1, 1);
      }
      targetCtx.drawImage(source, 0, 0, outW, outH);
      targetCtx.restore();
    }

    targetCtx.font = `${settings.fontWeight} ${fontSize.toFixed(1)}px "JetBrains Mono", monospace`;
    targetCtx.textBaseline = 'middle';
    targetCtx.textAlign = 'center';

    const charset = getCharset(settings);
    const maxIdx = Math.max(0, charset.length - 1);
    const useEdges = settings.edgeStrength > 0.02 && !isBraille;
    const edgeThreshold = 0.22 - settings.edgeStrength * 0.14;
    const useBayer = settings.dither === 'bayer';
    const captureText = Boolean(options?.captureText);
    const lines: string[] = captureText ? new Array(rows) : [];

    // Mono mode optimization: set fillStyle once
    if (settings.colorMode === 'mono') {
      targetCtx.fillStyle = settings.fgColor;
    }

    for (let y = 0; y < rows; y++) {
      let rowStr = captureText ? '' : '';
      const centerY = (y + 0.5) * cellH;

      for (let x = 0; x < cols; x++) {
        const centerX = (x + 0.5) * cellW;
        let ch = ' ';
        let r = 236, g = 238, b = 242;
        let normLum = 0;

        if (isBraille) {
          let mask = 0;
          let sumR = 0, sumG = 0, sumB = 0, sumL = 0;
          const bx = x * 2;
          const by = y * 4;
          for (let d = 0; d < 8; d++) {
            const [dx, dy, bit] = BRAILLE_BITS[d];
            const sx = bx + dx;
            const sy = by + dy;
            const idx = sy * sampleW + sx;
            const q = idx * 3;
            let val = lumaBuf[idx];
            if (useBayer) {
              const threshold = (BAYER_4X4[(sy & 3) * 4 + (sx & 3)] + 0.5) / 16 - 0.5;
              val += threshold * 0.34;
            }
            if (val > 0.48) mask |= bit;
            sumR += rgbBuf[q];
            sumG += rgbBuf[q + 1];
            sumB += rgbBuf[q + 2];
            sumL += lumaBuf[idx];
          }
          r = sumR >> 3;
          g = sumG >> 3;
          b = sumB >> 3;
          normLum = sumL / 8;
          ch = mask === 0 ? ' ' : String.fromCharCode(0x2800 + mask);
        } else {
          const idx = y * sampleW + x;
          const q = idx * 3;
          r = rgbBuf[q];
          g = rgbBuf[q + 1];
          b = rgbBuf[q + 2];
          normLum = lumaBuf[idx];

          let mapped = normLum;
          if (useBayer) {
            const bayerBias = ((BAYER_4X4[(y & 3) * 4 + (x & 3)] + 0.5) / 16 - 0.5) * 0.22;
            mapped = Math.max(0, Math.min(1, mapped + bayerBias));
          }

          if (useEdges && x > 0 && x < cols - 1 && y > 0 && y < rows - 1) {
            const tl = lumaBuf[(y - 1) * sampleW + (x - 1)];
            const tc = lumaBuf[(y - 1) * sampleW + x];
            const tr = lumaBuf[(y - 1) * sampleW + (x + 1)];
            const ml = lumaBuf[y * sampleW + (x - 1)];
            const mr = lumaBuf[y * sampleW + (x + 1)];
            const bl = lumaBuf[(y + 1) * sampleW + (x - 1)];
            const bc = lumaBuf[(y + 1) * sampleW + x];
            const br = lumaBuf[(y + 1) * sampleW + (x + 1)];

            const gx = -tl - 2 * ml - bl + tr + 2 * mr + br;
            const gy = -tl - 2 * tc - tr + bl + 2 * bc + br;
            const mag = Math.hypot(gx, gy) * (0.45 + settings.edgeStrength * 0.9);
            if (mag > edgeThreshold && mag > 0.35) {
              ch = edgeCharFromGradient(gx, gy);
            } else {
              const charIdx = Math.round(mapped * maxIdx);
              ch = charset.charAt(Math.max(0, Math.min(maxIdx, charIdx)));
            }
          } else {
            const charIdx = Math.round(mapped * maxIdx);
            ch = charset.charAt(Math.max(0, Math.min(maxIdx, charIdx)));
          }
        }

        if (captureText) {
          rowStr += ch;
        }

        if (settings.colorMode === 'mosaic') {
          targetCtx.fillStyle = `rgba(${r},${g},${b},${settings.bgBlockOpacity})`;
          targetCtx.fillRect(x * cellW, y * cellH, cellW + 0.5, cellH + 0.5);
          if (ch !== ' ') {
            const boost = 1.25;
            targetCtx.fillStyle = `rgb(${clampByte(r * boost)},${clampByte(g * boost)},${clampByte(b * boost)})`;
            targetCtx.fillText(ch, centerX, centerY);
          }
        } else if (ch !== ' ') {
          if (settings.colorMode === 'color') {
            targetCtx.fillStyle = `rgb(${r},${g},${b})`;
          } else if (settings.colorMode === 'phosphor') {
            targetCtx.fillStyle = phosphorColor(normLum);
          } else if (settings.colorMode === 'thermal') {
            targetCtx.fillStyle = thermalColor(normLum);
          }
          targetCtx.fillText(ch, centerX, centerY);
        }
      }

      if (captureText) {
        lines[y] = rowStr;
      }
    }

    // Split compare mode: draw crisp original video on left side
    if (options?.compareSplit !== null && options?.compareSplit !== undefined) {
      const splitX = Math.max(0, Math.min(outW, outW * options.compareSplit));
      targetCtx.save();
      targetCtx.beginPath();
      targetCtx.rect(0, 0, splitX, outH);
      targetCtx.clip();
      if (options.mirror) {
        targetCtx.translate(outW, 0);
        targetCtx.scale(-1, 1);
      }
      targetCtx.drawImage(source, 0, 0, outW, outH);
      targetCtx.restore();

      // Subtle hairline split indicator
      targetCtx.fillStyle = 'rgba(245, 158, 11, 0.9)';
      targetCtx.fillRect(splitX - 1, 0, 2, outH);
    }

    targetCtx.restore();

    return {
      text: captureText ? lines.join('\n') : '',
      meta: {
        cols,
        rows,
        cellWidth: cellW,
        cellHeight: cellH,
        fontSize,
      },
    };
  }
}
