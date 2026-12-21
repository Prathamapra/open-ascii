export type ColorMode =
  | 'color'
  | 'mono'
  | 'phosphor'
  | 'thermal'
  | 'mosaic';

export type CharsetKey =
  | 'detailed'
  | 'standard'
  | 'blocks'
  | 'minimal'
  | 'binary'
  | 'braille'
  | 'custom';

export type DitherMode = 'none' | 'bayer';

export type DemoId = 'torus' | 'plasma' | 'eclipse' | 'terrain';

export type SourceMode = 'demo' | 'upload' | 'image' | 'webcam';

export type ImageMotion = 'ken-burns' | 'shimmer' | 'scanline' | 'pulse' | 'still';

export interface AsciiSettings {
  columns: number;
  aspectRatio: number; // cell width / height compensation (e.g. 0.52)
  lineHeight: number; // multiplier >= 0.85
  charset: CharsetKey;
  customChars: string;
  colorMode: ColorMode;
  fgColor: string;
  bgColor: string;
  brightness: number; // -100 to 100
  contrast: number; // 0.3 to 2.5
  gamma: number; // 0.4 to 2.2
  saturation: number; // 0 to 2.0
  edgeStrength: number; // 0 to 1
  invert: boolean;
  dither: DitherMode;
  bgBlockOpacity: number; // 0 to 1 for mosaic mode
  fontWeight: 400 | 500 | 600 | 700;
  showOriginalOpacity: number; // 0 to 0.5 subtle underlay
}

export interface AsciiPreset {
  id: string;
  name: string;
  description: string;
  swatchFg: string;
  swatchBg: string;
  patch: Partial<AsciiSettings>;
}

export interface SourceInfo {
  name: string;
  width: number;
  height: number;
  duration: number;
  hasAudio: boolean;
}

export type ExportFormat = 'webm' | 'png' | 'txt' | 'html';

export interface ExportProgress {
  active: boolean;
  format: ExportFormat;
  progress: number; // 0..1
  label: string;
  currentFrame: number;
  totalFrames: number;
}
