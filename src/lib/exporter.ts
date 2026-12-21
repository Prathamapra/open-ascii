import { AsciiSettings, DemoId, ImageMotion, SourceMode } from '../types/ascii';
import { AsciiRenderer } from './asciiEngine';
import { ProceduralDemoSource } from './demoVideos';
import { ImageMotionSource } from './imageAnimator';
import { sanitizeFileBase, triggerDownload } from './format';

export interface VideoExportOptions {
  settings: AsciiSettings;
  sourceMode: SourceMode;
  demoId: DemoId;
  demoSource: ProceduralDemoSource;
  imageEl: HTMLImageElement | null;
  imageMotion: ImageMotion;
  imageMotionSource: ImageMotionSource;
  videoEl: HTMLVideoElement | null;
  sourceName: string;
  fps: number;
  width: number;
  includeAudio: boolean;
  durationSec: number; // for demo, image, or webcam recording length
  signal: AbortSignal;
  onProgress: (info: { progress: number; currentFrame: number; totalFrames: number; label: string }) => void;
}

function chooseMimeType(): string {
  const candidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
  ];
  for (const mime of candidates) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(mime)) {
      return mime;
    }
  }
  return 'video/webm';
}

function waitForSeek(video: HTMLVideoElement, timeSec: number): Promise<void> {
  return new Promise((resolve) => {
    const target = Math.max(0, Math.min(video.duration || 0, timeSec));
    if (Math.abs(video.currentTime - target) < 0.008) {
      resolve();
      return;
    }
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      video.removeEventListener('seeked', finish);
      clearTimeout(timer);
      resolve();
    };
    const timer = window.setTimeout(finish, 260);
    video.addEventListener('seeked', finish, { once: true });
    video.currentTime = target;
  });
}

function nextFrameDelay(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

export function exportCanvasPng(
  canvas: HTMLCanvasElement,
  sourceName: string
): void {
  canvas.toBlob((blob) => {
    if (!blob) return;
    triggerDownload(blob, `${sanitizeFileBase(sourceName)}-ascii.png`);
  }, 'image/png');
}

export function exportAsciiText(text: string, sourceName: string): void {
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  triggerDownload(blob, `${sanitizeFileBase(sourceName)}-ascii.txt`);
}

/**
 * Exports a WebM video from the current source (demo loop, uploaded video, or live webcam).
 * Supports real-time audio capture when exporting an uploaded video with audio enabled.
 */
export async function exportAsciiWebm(opts: VideoExportOptions): Promise<void> {
  const {
    settings,
    sourceMode,
    demoId,
    demoSource,
    imageEl,
    imageMotion,
    imageMotionSource,
    videoEl,
    sourceName,
    fps,
    width,
    includeAudio,
    durationSec,
    signal,
    onProgress,
  } = opts;

  if (typeof MediaRecorder === 'undefined') {
    throw new Error('Video recording is not supported in this browser. Try Chrome, Edge, or Firefox.');
  }

  let srcW = demoSource.width;
  let srcH = demoSource.height;
  if (sourceMode === 'image' && imageEl && imageEl.naturalWidth > 0) {
    srcW = imageEl.naturalWidth;
    srcH = imageEl.naturalHeight;
  } else if ((sourceMode === 'upload' || sourceMode === 'webcam') && videoEl && videoEl.videoWidth > 0) {
    srcW = videoEl.videoWidth;
    srcH = videoEl.videoHeight;
  }

  const outW = width;
  const outH = Math.max(2, Math.round((width * srcH) / srcW / 2) * 2);

  const exportCanvas = document.createElement('canvas');
  exportCanvas.width = outW;
  exportCanvas.height = outH;

  const renderer = new AsciiRenderer();
  const mimeType = chooseMimeType();

  // Optional audio muxing for uploaded videos
  const stream = exportCanvas.captureStream(fps);

  const shouldUseRealtimeVideo =
    sourceMode === 'webcam' || (sourceMode === 'upload' && includeAudio && videoEl !== null);

  if (sourceMode === 'upload' && includeAudio && videoEl) {
    try {
      const cap = videoEl as HTMLVideoElement & {
        captureStream?: () => MediaStream;
        mozCaptureStream?: () => MediaStream;
      };
      const mediaStream = cap.captureStream?.() ?? cap.mozCaptureStream?.();
      if (mediaStream) {
        const audioTracks = mediaStream.getAudioTracks();
        if (audioTracks.length > 0) {
          audioTracks.forEach((t) => stream.addTrack(t));
        }
      }
    } catch {
      // If captureStream fails for audio, continue video-only
    }
  }

  const chunks: BlobPart[] = [];
  const recorder = new MediaRecorder(stream, {
    mimeType,
    videoBitsPerSecond: outW >= 1280 ? 8_000_000 : 4_500_000,
  });

  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  const stoppedPromise = new Promise<Blob>((resolve, reject) => {
    recorder.onstop = () => {
      resolve(new Blob(chunks, { type: mimeType || 'video/webm' }));
    };
    recorder.onerror = () => {
      reject(new Error('MediaRecorder encountered an encoding error.'));
    };
  });

  const frameDurationMs = 1000 / fps;
  const totalDuration =
    sourceMode === 'upload' && videoEl && Number.isFinite(videoEl.duration)
      ? Math.min(videoEl.duration, 180)
      : Math.max(1, durationSec);
  const totalFrames = Math.max(1, Math.round(totalDuration * fps));

  recorder.start(120);

  // Restore original video playback state after export
  const prevTime = videoEl ? videoEl.currentTime : 0;
  const prevPaused = videoEl ? videoEl.paused : true;
  const prevLoop = videoEl ? videoEl.loop : true;
  const prevMuted = videoEl ? videoEl.muted : true;

  try {
    if (shouldUseRealtimeVideo && videoEl) {
      if (sourceMode === 'upload') {
        videoEl.loop = false;
        videoEl.muted = false;
        await waitForSeek(videoEl, 0);
        await videoEl.play();
      }

      const startPerf = performance.now();
      let frameCount = 0;

      while (!signal.aborted) {
        const elapsedSec = (performance.now() - startPerf) / 1000;
        const done =
          sourceMode === 'upload'
            ? videoEl.ended || elapsedSec >= totalDuration + 0.1
            : elapsedSec >= totalDuration;
        if (done) break;

        renderer.render(videoEl, srcW, srcH, exportCanvas, settings, {
          targetWidth: outW,
          targetHeight: outH,
          mirror: sourceMode === 'webcam',
        });

        frameCount++;
        const progress = Math.min(1, elapsedSec / totalDuration);
        onProgress({
          progress,
          currentFrame: Math.min(totalFrames, frameCount),
          totalFrames,
          label: sourceMode === 'webcam' ? 'Recording live webcam' : 'Recording video with audio',
        });

        await nextFrameDelay(frameDurationMs);
      }
    } else if (sourceMode === 'upload' && videoEl) {
      videoEl.pause();
      for (let f = 0; f < totalFrames; f++) {
        if (signal.aborted) break;
        const t = f / fps;
        await waitForSeek(videoEl, t);
        renderer.render(videoEl, srcW, srcH, exportCanvas, settings, {
          targetWidth: outW,
          targetHeight: outH,
        });
        onProgress({
          progress: (f + 1) / totalFrames,
          currentFrame: f + 1,
          totalFrames,
          label: 'Rendering video frames',
        });
        await nextFrameDelay(frameDurationMs);
      }
    } else if (sourceMode === 'image' && imageEl) {
      // Uploaded static image animated over the requested duration
      for (let f = 0; f < totalFrames; f++) {
        if (signal.aborted) break;
        const t = f / fps;
        const imgCanvas = imageMotionSource.render(imageEl, imageMotion, t, totalDuration);
        renderer.render(imgCanvas, srcW, srcH, exportCanvas, settings, {
          targetWidth: outW,
          targetHeight: outH,
        });
        onProgress({
          progress: (f + 1) / totalFrames,
          currentFrame: f + 1,
          totalFrames,
          label: 'Animating image into ASCII video',
        });
        await nextFrameDelay(frameDurationMs);
      }
    } else {
      // Demo procedural video (exact deterministic frames)
      for (let f = 0; f < totalFrames; f++) {
        if (signal.aborted) break;
        const t = f / fps;
        const demoCanvas = demoSource.render(demoId, t);
        renderer.render(demoCanvas, srcW, srcH, exportCanvas, settings, {
          targetWidth: outW,
          targetHeight: outH,
        });
        onProgress({
          progress: (f + 1) / totalFrames,
          currentFrame: f + 1,
          totalFrames,
          label: 'Rendering ASCII frames',
        });
        await nextFrameDelay(frameDurationMs);
      }
    }
  } finally {
    if (sourceMode === 'upload' && videoEl) {
      videoEl.loop = prevLoop;
      videoEl.muted = prevMuted;
      videoEl.currentTime = prevTime;
      if (prevPaused) videoEl.pause();
      else videoEl.play().catch(() => {});
    }
  }

  if (recorder.state !== 'inactive') {
    recorder.stop();
  }
  const blob = await stoppedPromise;

  if (signal.aborted) {
    throw new DOMException('Export cancelled', 'AbortError');
  }

  triggerDownload(blob, `${sanitizeFileBase(sourceName)}-ascii.webm`);
}

/**
 * Exports a self-contained looping HTML player containing plain ASCII frames.
 */
export async function exportAsciiHtmlPlayer(opts: {
  settings: AsciiSettings;
  sourceMode: SourceMode;
  demoId: DemoId;
  demoSource: ProceduralDemoSource;
  imageEl: HTMLImageElement | null;
  imageMotion: ImageMotion;
  imageMotionSource: ImageMotionSource;
  videoEl: HTMLVideoElement | null;
  sourceName: string;
  fps: number;
  durationSec: number;
  signal: AbortSignal;
  onProgress: (info: { progress: number; currentFrame: number; totalFrames: number; label: string }) => void;
}): Promise<void> {
  const {
    settings,
    sourceMode,
    demoId,
    demoSource,
    imageEl,
    imageMotion,
    imageMotionSource,
    videoEl,
    sourceName,
    fps,
    durationSec,
    signal,
    onProgress,
  } = opts;
  const renderer = new AsciiRenderer();
  const cappedDuration =
    sourceMode === 'upload' && videoEl && Number.isFinite(videoEl.duration)
      ? Math.min(videoEl.duration, 15)
      : Math.min(durationSec, 12);
  const effectiveFps = Math.min(fps, 18);
  const totalFrames = Math.max(1, Math.round(cappedDuration * effectiveFps));

  const scratch = document.createElement('canvas');
  scratch.width = 640;
  scratch.height = 360;

  const frames: string[] = [];
  let srcW = demoSource.width;
  let srcH = demoSource.height;
  if (sourceMode === 'image' && imageEl && imageEl.naturalWidth > 0) {
    srcW = imageEl.naturalWidth;
    srcH = imageEl.naturalHeight;
  } else if ((sourceMode === 'upload' || sourceMode === 'webcam') && videoEl && videoEl.videoWidth > 0) {
    srcW = videoEl.videoWidth;
    srcH = videoEl.videoHeight;
  }

  const prevPaused = videoEl ? videoEl.paused : true;
  const prevTime = videoEl ? videoEl.currentTime : 0;

  try {
    if (sourceMode === 'upload' && videoEl) {
      videoEl.pause();
    }
    for (let f = 0; f < totalFrames; f++) {
      if (signal.aborted) {
        throw new DOMException('Export cancelled', 'AbortError');
      }
      const t = f / effectiveFps;
      let frameSource: CanvasImageSource;
      if (sourceMode === 'upload' && videoEl) {
        await waitForSeek(videoEl, t);
        frameSource = videoEl;
      } else if (sourceMode === 'webcam' && videoEl) {
        frameSource = videoEl;
        await nextFrameDelay(1000 / effectiveFps);
      } else if (sourceMode === 'image' && imageEl) {
        frameSource = imageMotionSource.render(imageEl, imageMotion, t, cappedDuration);
      } else {
        frameSource = demoSource.render(demoId, t);
      }

      const res = renderer.render(frameSource, srcW, srcH, scratch, {
        ...settings,
        columns: Math.min(settings.columns, 128),
      }, {
        captureText: true,
        targetWidth: 640,
        targetHeight: 360,
        mirror: sourceMode === 'webcam',
      });
      if (res) frames.push(res.text);

      onProgress({
        progress: (f + 1) / totalFrames,
        currentFrame: f + 1,
        totalFrames,
        label: 'Capturing ASCII text frames',
      });
      if (sourceMode === 'demo' || sourceMode === 'image') {
        await new Promise((r) => requestAnimationFrame(() => r(null)));
      }
    }
  } finally {
    if (sourceMode === 'upload' && videoEl) {
      videoEl.currentTime = prevTime;
      if (!prevPaused) videoEl.play().catch(() => {});
    }
  }

  const fg = settings.colorMode === 'mono' ? settings.fgColor : '#ECEEF2';
  const bg = settings.bgColor;
  const payload = JSON.stringify({ fps: effectiveFps, frames }).replace(/</g, '\\u003c');
  const titleText = sanitizeFileBase(sourceName).replace(/[<>&"']/g, '');

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${titleText} — ASCII Video</title>
<style>
  html, body { margin: 0; height: 100%; background: ${bg}; color: ${fg}; font-family: "JetBrains Mono", ui-monospace, Menlo, monospace; }
  body { display: grid; place-items: center; overflow: hidden; }
  pre { margin: 0; line-height: 1.05; font-size: clamp(5px, 0.92vw, 13px); letter-spacing: 0; white-space: pre; }
  button { position: fixed; bottom: 18px; right: 18px; background: rgba(255,255,255,0.1); color: ${fg}; border: 1px solid rgba(255,255,255,0.2); padding: 8px 14px; border-radius: 6px; font: 600 12px system-ui, sans-serif; cursor: pointer; }
</style>
</head>
<body>
<pre id="stage"></pre>
<button id="toggle">Pause</button>
<script>
const data = ${payload};
const stage = document.getElementById('stage');
const btn = document.getElementById('toggle');
let i = 0, playing = true;
const step = 1000 / data.fps;
let last = performance.now();
function loop(now) {
  if (playing && now - last >= step) {
    last = now;
    stage.textContent = data.frames[i];
    i = (i + 1) % data.frames.length;
  }
  requestAnimationFrame(loop);
}
stage.textContent = data.frames[0] || '';
btn.onclick = () => { playing = !playing; btn.textContent = playing ? 'Pause' : 'Play'; };
requestAnimationFrame(loop);
</script>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  triggerDownload(blob, `${sanitizeFileBase(sourceName)}-ascii.html`);
}
