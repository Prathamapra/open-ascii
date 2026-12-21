import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Camera,
  Check,
  Columns2,
  Copy,
  Download,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  AsciiSettings,
  DemoId,
  ExportFormat,
  ExportProgress,
  ImageMotion,
  SourceInfo,
  SourceMode,
} from './types/ascii';
import { ASCII_PRESETS, DEFAULT_SETTINGS, DEMO_CLIPS } from './lib/asciiPresets';
import { AsciiRenderer } from './lib/asciiEngine';
import { ProceduralDemoSource } from './lib/demoVideos';
import { ImageMotionSource } from './lib/imageAnimator';
import {
  exportAsciiHtmlPlayer,
  exportAsciiText,
  exportAsciiWebm,
  exportCanvasPng,
} from './lib/exporter';
import { formatTimecode } from './lib/format';
import { TopBar } from './components/TopBar';
import { InspectorPanel } from './components/InspectorPanel';
import { ExportModal } from './components/ExportModal';
import { ShortcutsModal } from './components/ShortcutsModal';
import { SITE_CONFIG } from './config/site';

const IDLE_EXPORT: ExportProgress = {
  active: false,
  format: 'webm',
  progress: 0,
  label: '',
  currentFrame: 0,
  totalFrames: 0,
};

export default function App() {
  const [settings, setSettings] = useState<AsciiSettings>(DEFAULT_SETTINGS);
  const [activePresetId, setActivePresetId] = useState<string | null>('cinema-color');
  const [sourceMode, setSourceMode] = useState<SourceMode>('demo');
  const [demoId, setDemoId] = useState<DemoId>('torus');
  const [imageMotion, setImageMotion] = useState<ImageMotion>('ken-burns');
  const [sourceInfo, setSourceInfo] = useState<SourceInfo>({
    name: 'Torus Loop',
    width: 640,
    height: 360,
    duration: 8,
    hasAudio: false,
  });

  const [isPlaying, setIsPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(true);
  const [currentTime, setCurrentTime] = useState(0);
  const [compareEnabled, setCompareEnabled] = useState(false);
  const [compareSplit, setCompareSplit] = useState(0.5);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [isDraggingSplit, setIsDraggingSplit] = useState(false);

  const [exportOpen, setExportOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [exportProgress, setExportProgress] = useState<ExportProgress>(IDLE_EXPORT);
  const [exportError, setExportError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [gridDims, setGridDims] = useState<{ cols: number; rows: number }>({
    cols: 112,
    rows: 33,
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const webcamStreamRef = useRef<MediaStream | null>(null);
  const exportAbortRef = useRef<AbortController | null>(null);

  const rendererRef = useRef<AsciiRenderer | null>(null);
  const demoSourceRef = useRef<ProceduralDemoSource | null>(null);
  const imageMotionSourceRef = useRef<ImageMotionSource | null>(null);

  // Latest state refs for smooth 60fps requestAnimationFrame loop without re-subscribing
  const settingsRef = useRef(settings);
  const sourceModeRef = useRef(sourceMode);
  const demoIdRef = useRef(demoId);
  const imageMotionRef = useRef(imageMotion);
  const isPlayingRef = useRef(isPlaying);
  const compareEnabledRef = useRef(compareEnabled);
  const compareSplitRef = useRef(compareSplit);
  const demoTimeRef = useRef(0);
  const lastUiSyncRef = useRef(0);
  const lastFrameRef = useRef(0);

  settingsRef.current = settings;
  sourceModeRef.current = sourceMode;
  demoIdRef.current = demoId;
  imageMotionRef.current = imageMotion;
  isPlayingRef.current = isPlaying;
  compareEnabledRef.current = compareEnabled;
  compareSplitRef.current = compareSplit;

  const showNotice = useCallback((msg: string) => {
    setNotice(msg);
  }, []);

  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(null), 2600);
    return () => clearTimeout(t);
  }, [notice]);

  // Ensure engine instances exist once
  useEffect(() => {
    rendererRef.current = new AsciiRenderer();
    demoSourceRef.current = new ProceduralDemoSource();
    imageMotionSourceRef.current = new ImageMotionSource();
    return () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
      }
      if (webcamStreamRef.current) {
        webcamStreamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const stopWebcam = useCallback(() => {
    if (webcamStreamRef.current) {
      webcamStreamRef.current.getTracks().forEach((t) => t.stop());
      webcamStreamRef.current = null;
    }
    if (videoRef.current && videoRef.current.srcObject) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const renderSingleFrame = useCallback(() => {
    const canvas = canvasRef.current;
    const renderer = rendererRef.current;
    const demoSource = demoSourceRef.current;
    if (!canvas || !renderer || !demoSource) return;

    const mode = sourceModeRef.current;
    let src: CanvasImageSource | null = null;
    let srcW = demoSource.width;
    let srcH = demoSource.height;

    if (mode === 'demo') {
      src = demoSource.render(demoIdRef.current, demoTimeRef.current);
    } else if (mode === 'image' && imageRef.current && imageMotionSourceRef.current) {
      srcW = imageRef.current.naturalWidth || imageRef.current.width || 640;
      srcH = imageRef.current.naturalHeight || imageRef.current.height || 360;
      src = imageMotionSourceRef.current.render(
        imageRef.current,
        imageMotionRef.current,
        demoTimeRef.current,
        imageMotionSourceRef.current.duration
      );
    } else if (videoRef.current && videoRef.current.readyState >= 2 && videoRef.current.videoWidth > 0) {
      src = videoRef.current;
      srcW = videoRef.current.videoWidth;
      srcH = videoRef.current.videoHeight;
    }

    if (!src) return;

    // Fit canvas cleanly to container while matching source aspect ratio
    const stage = stageRef.current;
    if (stage) {
      const bounds = stage.getBoundingClientRect();
      const maxW = Math.max(240, bounds.width - 24);
      const maxH = Math.max(180, bounds.height - 24);
      const ratio = srcW / srcH;
      let displayW = maxW;
      let displayH = displayW / ratio;
      if (displayH > maxH) {
        displayH = maxH;
        displayW = displayH * ratio;
      }
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const pixelW = Math.max(2, Math.round(displayW * dpr));
      const pixelH = Math.max(2, Math.round(displayH * dpr));

      if (canvas.width !== pixelW || canvas.height !== pixelH) {
        canvas.width = pixelW;
        canvas.height = pixelH;
        canvas.style.width = `${Math.round(displayW)}px`;
        canvas.style.height = `${Math.round(displayH)}px`;
      }
    }

    const result = renderer.render(src, srcW, srcH, canvas, settingsRef.current, {
      compareSplit: compareEnabledRef.current ? compareSplitRef.current : null,
      mirror: mode === 'webcam',
    });

    if (result) {
      setGridDims((prev) =>
        prev.cols === result.meta.cols && prev.rows === result.meta.rows
          ? prev
          : { cols: result.meta.cols, rows: result.meta.rows }
      );
    }
  }, []);

  // Main animation loop
  useEffect(() => {
    let rafId = 0;
    lastFrameRef.current = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.08, (now - lastFrameRef.current) / 1000);
      lastFrameRef.current = now;

      if (
        (sourceModeRef.current === 'demo' || sourceModeRef.current === 'image') &&
        isPlayingRef.current
      ) {
        const dur =
          sourceModeRef.current === 'image'
            ? imageMotionSourceRef.current?.duration ?? 6
            : demoSourceRef.current?.duration ?? 8;
        demoTimeRef.current = (demoTimeRef.current + dt) % dur;
      }

      // Skip background canvas draw while actively exporting to save CPU
      if (!exportProgress.active) {
        renderSingleFrame();
      }

      // Sync timecode UI at ~15Hz
      if (now - lastUiSyncRef.current > 65) {
        lastUiSyncRef.current = now;
        if (sourceModeRef.current === 'demo' || sourceModeRef.current === 'image') {
          setCurrentTime(demoTimeRef.current);
        } else if (sourceModeRef.current === 'upload' && videoRef.current) {
          setCurrentTime(videoRef.current.currentTime || 0);
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [exportProgress.active, renderSingleFrame]);

  // Select a built-in demo clip
  const handleSelectDemo = useCallback(
    (id: DemoId) => {
      stopWebcam();
      if (videoRef.current) {
        videoRef.current.pause();
      }
      setDemoId(id);
      setSourceMode('demo');
      demoTimeRef.current = 0;
      setCurrentTime(0);
      const clip = DEMO_CLIPS.find((c) => c.id === id);
      setSourceInfo({
        name: `${clip?.label ?? 'Demo'} Loop`,
        width: 640,
        height: 360,
        duration: clip?.duration ?? 8,
        hasAudio: false,
      });
      setIsPlaying(true);
    },
    [stopWebcam]
  );

  // Load an uploaded video or image file
  const handleLoadMediaFile = useCallback(
    (file: File) => {
      const isImage = file.type.startsWith('image/');
      const isVideo = file.type.startsWith('video/');
      if (!isImage && !isVideo) {
        showNotice('Please upload a valid video or image file (MP4, WebM, MOV, PNG, JPG, WebP).');
        return;
      }

      stopWebcam();
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
      }
      const url = URL.createObjectURL(file);
      objectUrlRef.current = url;

      if (isImage) {
        if (videoRef.current) videoRef.current.pause();
        const img = new Image();
        img.onload = () => {
          imageRef.current = img;
          const dur = imageMotionSourceRef.current?.duration ?? 6;
          setSourceInfo({
            name: file.name,
            width: img.naturalWidth || 640,
            height: img.naturalHeight || 360,
            duration: dur,
            hasAudio: false,
          });
          demoTimeRef.current = 0;
          setCurrentTime(0);
          setSourceMode('image');
          setIsPlaying(true);
          showNotice(`Loaded image ${file.name}`);
        };
        img.onerror = () => {
          showNotice('Could not decode this image file.');
        };
        img.src = url;
        return;
      }

      imageRef.current = null;
      const video = videoRef.current;
      if (!video) return;

      video.srcObject = null;
      video.src = url;
      video.loop = true;
      video.muted = isMuted;

      const onMeta = () => {
        const anyVid = video as HTMLVideoElement & {
          mozHasAudio?: boolean;
          webkitAudioDecodedByteCount?: number;
          audioTracks?: { length: number };
        };
        // Conservative audio detection: assume uploaded videos may have audio unless clearly silent
        const detectedAudio =
          Boolean(anyVid.mozHasAudio) ||
          (anyVid.audioTracks !== undefined && anyVid.audioTracks.length > 0) ||
          (anyVid.webkitAudioDecodedByteCount !== undefined
            ? anyVid.webkitAudioDecodedByteCount > 0
            : true);

        setSourceInfo({
          name: file.name,
          width: video.videoWidth || 640,
          height: video.videoHeight || 360,
          duration: Number.isFinite(video.duration) ? video.duration : 0,
          hasAudio: detectedAudio,
        });
        setSourceMode('upload');
        setCurrentTime(0);
        video.play().then(() => setIsPlaying(true)).catch(() => setIsPlaying(false));
        showNotice(`Loaded ${file.name}`);
      };

      const onError = () => {
        showNotice('Could not decode this video format in the browser.');
      };

      video.addEventListener('loadedmetadata', onMeta, { once: true });
      video.addEventListener('error', onError, { once: true });
      video.load();
    },
    [isMuted, showNotice, stopWebcam]
  );

  // Start or stop live webcam feed
  const handleToggleWebcam = useCallback(async () => {
    if (sourceMode === 'webcam') {
      handleSelectDemo(demoId);
      return;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      showNotice('Webcam capture is not available in this browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' },
        audio: false,
      });
      webcamStreamRef.current = stream;
      const video = videoRef.current;
      if (video) {
        video.src = '';
        video.srcObject = stream;
        video.muted = true;
        await video.play();
        setSourceMode('webcam');
        setSourceInfo({
          name: 'Live Webcam',
          width: video.videoWidth || 1280,
          height: video.videoHeight || 720,
          duration: 0,
          hasAudio: false,
        });
        setIsPlaying(true);
        showNotice('Webcam connected');
      }
    } catch {
      showNotice('Camera permission denied or no webcam found.');
    }
  }, [demoId, handleSelectDemo, showNotice, sourceMode]);

  const handleTogglePlay = useCallback(() => {
    if (sourceMode === 'webcam') return;
    if (sourceMode === 'demo' || sourceMode === 'image') {
      setIsPlaying((p) => !p);
      return;
    }
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      video.play().then(() => setIsPlaying(true)).catch(() => {});
    } else {
      video.pause();
      setIsPlaying(false);
    }
  }, [sourceMode]);

  const handleSeek = useCallback(
    (timeSec: number) => {
      const clamped = Math.max(0, Math.min(sourceInfo.duration || 0, timeSec));
      setCurrentTime(clamped);
      if (sourceMode === 'demo' || sourceMode === 'image') {
        demoTimeRef.current = clamped;
      } else if (sourceMode === 'upload' && videoRef.current) {
        videoRef.current.currentTime = clamped;
      }
      renderSingleFrame();
    },
    [renderSingleFrame, sourceInfo.duration, sourceMode]
  );

  const handleStep = useCallback(
    (deltaSec: number) => {
      handleSeek(currentTime + deltaSec);
    },
    [currentTime, handleSeek]
  );

  const handleToggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      if (videoRef.current && sourceMode === 'upload') {
        videoRef.current.muted = next;
      }
      return next;
    });
  }, [sourceMode]);

  const handleUpdateSettings = useCallback((patch: Partial<AsciiSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
    setActivePresetId(null);
  }, []);

  const handleApplyPreset = useCallback((presetId: string) => {
    const preset = ASCII_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setSettings((prev) => ({ ...prev, ...preset.patch }));
    setActivePresetId(preset.id);
  }, []);

  const handleResetSettings = useCallback(() => {
    setSettings(DEFAULT_SETTINGS);
    setActivePresetId('cinema-color');
    showNotice('Inspector reset to defaults');
  }, [showNotice]);

  // Capture current frame as plain ASCII text
  const captureCurrentText = useCallback((): string => {
    const renderer = rendererRef.current;
    const demoSource = demoSourceRef.current;
    if (!renderer || !demoSource) return '';

    const scratch = document.createElement('canvas');
    scratch.width = 960;
    scratch.height = 540;

    let src: CanvasImageSource | null = null;
    let srcW = demoSource.width;
    let srcH = demoSource.height;
    if (sourceMode === 'demo') {
      src = demoSource.render(demoId, demoTimeRef.current);
    } else if (sourceMode === 'image' && imageRef.current && imageMotionSourceRef.current) {
      srcW = imageRef.current.naturalWidth || imageRef.current.width || 640;
      srcH = imageRef.current.naturalHeight || imageRef.current.height || 360;
      src = imageMotionSourceRef.current.render(
        imageRef.current,
        imageMotion,
        demoTimeRef.current,
        imageMotionSourceRef.current.duration
      );
    } else if (videoRef.current && videoRef.current.readyState >= 2) {
      src = videoRef.current;
      srcW = videoRef.current.videoWidth || 640;
      srcH = videoRef.current.videoHeight || 360;
    }
    if (!src) return '';

    const res = renderer.render(src, srcW, srcH, scratch, settings, {
      captureText: true,
      targetWidth: 960,
      targetHeight: 540,
      mirror: sourceMode === 'webcam',
    });
    return res?.text ?? '';
  }, [demoId, imageMotion, settings, sourceMode]);

  const handleCopyText = useCallback(async () => {
    const text = captureCurrentText();
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      showNotice('ASCII frame copied to clipboard');
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      showNotice('Clipboard access blocked. Try downloading TXT.');
    }
  }, [captureCurrentText, showNotice]);

  const handleQuickPng = useCallback(() => {
    if (!canvasRef.current) return;
    exportCanvasPng(canvasRef.current, sourceInfo.name);
    showNotice('Saved PNG snapshot');
  }, [showNotice, sourceInfo.name]);

  const handleStartExport = useCallback(
    async (params: {
      format: ExportFormat;
      width: number;
      fps: number;
      includeAudio: boolean;
      durationSec: number;
    }) => {
      setExportError(null);

      if (params.format === 'png') {
        if (canvasRef.current) {
          exportCanvasPng(canvasRef.current, sourceInfo.name);
          setExportOpen(false);
          showNotice('PNG snapshot downloaded');
        }
        return;
      }

      if (params.format === 'txt') {
        const text = captureCurrentText();
        if (text) {
          exportAsciiText(text, sourceInfo.name);
          setExportOpen(false);
          showNotice('Plain text frame downloaded');
        }
        return;
      }

      const demoSource = demoSourceRef.current;
      const imageMotionSource = imageMotionSourceRef.current;
      if (!demoSource || !imageMotionSource) return;

      const controller = new AbortController();
      exportAbortRef.current = controller;

      setExportProgress({
        active: true,
        format: params.format,
        progress: 0,
        label: 'Preparing export',
        currentFrame: 0,
        totalFrames: 1,
      });

      try {
        if (params.format === 'webm') {
          await exportAsciiWebm({
            settings,
            sourceMode,
            demoId,
            demoSource,
            imageEl: imageRef.current,
            imageMotion,
            imageMotionSource,
            videoEl: videoRef.current,
            sourceName: sourceInfo.name,
            fps: params.fps,
            width: params.width,
            includeAudio: params.includeAudio,
            durationSec: params.durationSec,
            signal: controller.signal,
            onProgress: (info) => {
              setExportProgress((prev) => ({
                ...prev,
                progress: info.progress,
                currentFrame: info.currentFrame,
                totalFrames: info.totalFrames,
                label: info.label,
              }));
            },
          });
          showNotice('ASCII WebM video downloaded');
        } else {
          await exportAsciiHtmlPlayer({
            settings,
            sourceMode,
            demoId,
            demoSource,
            imageEl: imageRef.current,
            imageMotion,
            imageMotionSource,
            videoEl: videoRef.current,
            sourceName: sourceInfo.name,
            fps: params.fps,
            durationSec: params.durationSec,
            signal: controller.signal,
            onProgress: (info) => {
              setExportProgress((prev) => ({
                ...prev,
                progress: info.progress,
                currentFrame: info.currentFrame,
                totalFrames: info.totalFrames,
                label: info.label,
              }));
            },
          });
          showNotice('ASCII HTML player downloaded');
        }
        setExportOpen(false);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          showNotice('Export cancelled');
        } else {
          setExportError(err instanceof Error ? err.message : 'Export failed.');
        }
      } finally {
        exportAbortRef.current = null;
        setExportProgress(IDLE_EXPORT);
      }
    },
    [captureCurrentText, demoId, imageMotion, settings, showNotice, sourceInfo.name, sourceMode]
  );

  // Split compare pointer drag handlers
  const updateSplitFromClientX = useCallback((clientX: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0) return;
    const frac = Math.max(0.05, Math.min(0.95, (clientX - rect.left) / rect.width));
    setCompareSplit(frac);
  }, []);

  useEffect(() => {
    if (!isDraggingSplit) return;
    const onMove = (e: PointerEvent) => updateSplitFromClientX(e.clientX);
    const onUp = () => setIsDraggingSplit(false);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [isDraggingSplit, updateSplitFromClientX]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);

      if (e.key === 'Escape') {
        if (!exportProgress.active) {
          setExportOpen(false);
          setShortcutsOpen(false);
        }
        return;
      }

      if (inInput || exportOpen || shortcutsOpen) return;

      if (e.code === 'Space') {
        e.preventDefault();
        handleTogglePlay();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handleStep(-1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleStep(1);
      } else if (e.key.toLowerCase() === 'c') {
        setCompareEnabled((p) => !p);
      } else if (e.key.toLowerCase() === 'i') {
        handleUpdateSettings({ invert: !settingsRef.current.invert });
      } else if (e.key.toLowerCase() === 'e') {
        handleUpdateSettings({
          edgeStrength: settingsRef.current.edgeStrength > 0.05 ? 0 : 0.45,
        });
      } else if (e.key.toLowerCase() === 'm') {
        handleToggleMute();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    exportOpen,
    exportProgress.active,
    handleStep,
    handleToggleMute,
    handleTogglePlay,
    handleUpdateSettings,
    shortcutsOpen,
  ]);

  // Drag-and-drop video upload onto window
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    if (!isDraggingFile) setIsDraggingFile(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
    setIsDraggingFile(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingFile(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleLoadMediaFile(file);
  };

  return (
    <div
      className="min-h-screen lg:h-screen flex flex-col bg-canvas text-ink overflow-x-hidden lg:overflow-hidden"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* Hidden video element powering uploaded files and webcam */}
      <video ref={videoRef} playsInline className="hidden" aria-hidden="true" />

      {/* Hidden file picker */}
      <input
        ref={fileInputRef}
        type="file"
        accept="video/*,image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleLoadMediaFile(file);
          e.target.value = '';
        }}
      />

      <TopBar
        compareEnabled={compareEnabled}
        webcamActive={sourceMode === 'webcam'}
        onFocusStudio={() => {
          if (sourceMode === 'webcam') handleSelectDemo(demoId);
          setCompareEnabled(false);
        }}
        onToggleCompare={() => setCompareEnabled((p) => !p)}
        onToggleWebcam={handleToggleWebcam}
        onOpenShortcuts={() => setShortcutsOpen(true)}
        onOpenExport={() => {
          setExportError(null);
          setExportOpen(true);
        }}
      />

      {/* Main Studio Workspace */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0">
        {/* Monitor + Transport Column */}
        <main className="flex-1 flex flex-col min-w-0 min-h-0">
          {/* Dominant ASCII Canvas Stage */}
          <div
            ref={stageRef}
            className="relative flex-1 min-h-[340px] lg:min-h-0 flex items-center justify-center p-4 lg:p-6 bg-canvas overflow-hidden"
          >
            <div
              className="relative rounded-md overflow-hidden border border-line select-none"
              style={{ backgroundColor: settings.bgColor }}
            >
              <canvas
                ref={canvasRef}
                aria-label="Live ASCII video preview"
                onClick={() => {
                  if (!compareEnabled) handleTogglePlay();
                }}
                onPointerDown={(e) => {
                  if (compareEnabled) {
                    setIsDraggingSplit(true);
                    updateSplitFromClientX(e.clientX);
                  }
                }}
                className={`block ${
                  compareEnabled ? 'cursor-ew-resize' : 'cursor-pointer'
                }`}
              />

              {compareEnabled && (
                <>
                  <span className="pointer-events-none absolute top-3 left-3 text-[11px] font-medium text-white bg-black/70 px-2 py-1 rounded-sm">
                    Original
                  </span>
                  <span className="pointer-events-none absolute top-3 right-3 text-[11px] font-medium text-white bg-black/70 px-2 py-1 rounded-sm">
                    ASCII
                  </span>
                </>
              )}
            </div>

            {/* Subtle Drag & Drop Overlay */}
            {isDraggingFile && (
              <div className="absolute inset-4 z-30 flex flex-col items-center justify-center gap-3 rounded-lg border-2 border-dashed border-accent bg-canvas/90 backdrop-blur-xs pointer-events-none">
                <Upload className="w-8 h-8 text-accent" aria-hidden="true" />
                <p className="text-base font-semibold text-ink">
                  Drop a video or image to convert
                </p>
                <p className="text-xs text-ink-muted">MP4, WebM, MOV, PNG, JPG, or WebP</p>
              </div>
            )}

            {/* Quiet Transient Notice */}
            {notice && (
              <div
                role="status"
                aria-live="polite"
                className="pointer-events-none fixed lg:absolute bottom-5 left-1/2 -translate-x-1/2 z-40 px-3.5 py-2 text-xs font-medium text-ink bg-elevated border border-line-strong rounded-md whitespace-nowrap"
              >
                {notice}
              </div>
            )}
          </div>

          {/* Transport & Source Toolbar */}
          <div className="shrink-0 border-t border-line bg-surface px-4 lg:px-6 py-3.5 space-y-3">
            {/* Row 1: Playback & Timeline Scrub */}
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => handleStep(-1)}
                  disabled={sourceMode === 'webcam'}
                  aria-label="Step back 1 second"
                  className="p-2 text-ink-muted hover:text-ink disabled:opacity-35 rounded-md hover:bg-elevated transition-colors cursor-pointer"
                >
                  <SkipBack className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleTogglePlay}
                  disabled={sourceMode === 'webcam'}
                  aria-label={isPlaying ? 'Pause video' : 'Play video'}
                  className="p-2 text-[#0B0C0E] bg-ink hover:bg-white disabled:opacity-35 rounded-md transition-colors cursor-pointer"
                >
                  {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => handleStep(1)}
                  disabled={sourceMode === 'webcam'}
                  aria-label="Step forward 1 second"
                  className="p-2 text-ink-muted hover:text-ink disabled:opacity-35 rounded-md hover:bg-elevated transition-colors cursor-pointer"
                >
                  <SkipForward className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleSeek(0)}
                  disabled={sourceMode === 'webcam'}
                  aria-label="Restart clip"
                  className="p-2 text-ink-muted hover:text-ink disabled:opacity-35 rounded-md hover:bg-elevated transition-colors cursor-pointer hidden sm:inline-flex"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>

              {sourceMode === 'webcam' ? (
                <div className="flex-1 flex items-center justify-between text-xs text-ink-muted px-2">
                  <span>Live webcam stream active</span>
                  <span className="font-mono tabular-nums text-ink">
                    {gridDims.cols} × {gridDims.rows} chars
                  </span>
                </div>
              ) : (
                <div className="flex-1 flex items-center gap-3 min-w-0">
                  <span className="text-xs font-mono tabular-nums text-ink w-[50px] shrink-0">
                    {formatTimecode(currentTime)}
                  </span>
                  <input
                    type="range"
                    aria-label="Seek timeline"
                    className="studio-slider flex-1"
                    min={0}
                    max={Math.max(0.1, sourceInfo.duration)}
                    step={0.05}
                    value={Math.min(currentTime, Math.max(0.1, sourceInfo.duration))}
                    onChange={(e) => handleSeek(parseFloat(e.target.value))}
                  />
                  <span className="text-xs font-mono tabular-nums text-ink-muted w-[50px] text-right shrink-0">
                    {formatTimecode(sourceInfo.duration)}
                  </span>
                </div>
              )}

              {sourceMode === 'upload' && sourceInfo.hasAudio && (
                <button
                  type="button"
                  onClick={handleToggleMute}
                  aria-label={isMuted ? 'Unmute audio' : 'Mute audio'}
                  className="p-2 text-ink-muted hover:text-ink hover:bg-elevated rounded-md transition-colors cursor-pointer shrink-0"
                >
                  {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                </button>
              )}
            </div>

            {/* Row 2: Sources & Quick Frame Actions */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-line/70">
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-ink bg-elevated hover:bg-line-strong border border-line-strong rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Upload Media</span>
                </button>

                <button
                  type="button"
                  onClick={handleToggleWebcam}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer md:hidden ${
                    sourceMode === 'webcam'
                      ? 'bg-accent text-[#0B0C0E] border-accent'
                      : 'bg-canvas text-ink-muted border-line hover:text-ink'
                  }`}
                >
                  <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Webcam</span>
                </button>

                <div
                  role="group"
                  aria-label="Sample video clips"
                  className="flex items-center gap-1 p-0.5 bg-canvas border border-line rounded-md"
                >
                  {DEMO_CLIPS.map((clip) => {
                    const active = sourceMode === 'demo' && demoId === clip.id;
                    return (
                      <button
                        key={clip.id}
                        type="button"
                        onClick={() => handleSelectDemo(clip.id)}
                        className={`px-2.5 py-1 text-xs font-medium rounded-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          active
                            ? 'bg-elevated text-ink'
                            : 'text-ink-muted hover:text-ink'
                        }`}
                      >
                        {clip.label}
                      </button>
                    );
                  })}
                </div>

                <span className="hidden xl:inline-flex items-center gap-2 text-xs text-ink-subtle pl-1 truncate max-w-[260px]">
                  <span className="truncate">{sourceInfo.name}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums shrink-0">
                    {gridDims.cols}×{gridDims.rows}
                  </span>
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setCompareEnabled((p) => !p)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium border rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    compareEnabled
                      ? 'bg-elevated text-accent border-accent'
                      : 'bg-canvas text-ink-muted border-line hover:text-ink hover:border-line-strong'
                  }`}
                >
                  <Columns2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Compare</span>
                </button>
                <button
                  type="button"
                  onClick={handleCopyText}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium bg-canvas text-ink-muted border border-line hover:text-ink hover:border-line-strong rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {copied ? (
                    <Check className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>{copied ? 'Copied' : 'Copy Text'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleQuickPng}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium bg-canvas text-ink-muted border border-line hover:text-ink hover:border-line-strong rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>PNG</span>
                </button>
              </div>
            </div>
          </div>
        </main>

        <InspectorPanel
          settings={settings}
          activePresetId={activePresetId}
          sourceMode={sourceMode}
          imageMotion={imageMotion}
          onChangeImageMotion={setImageMotion}
          onChange={handleUpdateSettings}
          onApplyPreset={handleApplyPreset}
          onReset={handleResetSettings}
        />
      </div>

      {/* Compact Studio Footer */}
      <footer className="shrink-0 h-10 px-5 lg:px-6 bg-surface border-t border-line flex items-center justify-between gap-4 text-xs text-ink-subtle">
        <span className="truncate">{SITE_CONFIG.name}</span>
        <div className="flex items-center gap-5 shrink-0">
          <a
            href={SITE_CONFIG.instagramUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-ink-muted hover:text-ink transition-colors whitespace-nowrap shrink-0"
          >
            <span>Instagram</span>
            <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
          </a>
          <a
            href={SITE_CONFIG.githubUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-ink-muted hover:text-ink transition-colors whitespace-nowrap shrink-0"
          >
            <span>GitHub</span>
            <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
          </a>
        </div>
      </footer>

      <ExportModal
        open={exportOpen}
        sourceMode={sourceMode}
        sourceName={sourceInfo.name}
        sourceDuration={sourceInfo.duration}
        hasAudio={sourceInfo.hasAudio}
        imageMotion={imageMotion}
        onChangeImageMotion={setImageMotion}
        progress={exportProgress}
        error={exportError}
        onClose={() => setExportOpen(false)}
        onCancelExport={() => exportAbortRef.current?.abort()}
        onStartExport={handleStartExport}
      />

      <ShortcutsModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
    </div>
  );
}
