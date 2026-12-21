import { useState } from 'react';
import { X, Download, Film, Image as ImageIcon, FileCode2, FileText } from 'lucide-react';
import { ExportFormat, ExportProgress, ImageMotion, SourceMode } from '../types/ascii';
import { IMAGE_MOTION_OPTIONS } from '../lib/imageAnimator';

interface ExportModalProps {
  open: boolean;
  sourceMode: SourceMode;
  sourceName: string;
  sourceDuration: number;
  hasAudio: boolean;
  imageMotion: ImageMotion;
  onChangeImageMotion: (motion: ImageMotion) => void;
  progress: ExportProgress;
  error: string | null;
  onClose: () => void;
  onCancelExport: () => void;
  onStartExport: (params: {
    format: ExportFormat;
    width: number;
    fps: number;
    includeAudio: boolean;
    durationSec: number;
  }) => void;
}

const FORMAT_OPTIONS: Array<{
  id: ExportFormat;
  title: string;
  subtitle: string;
  icon: typeof Film;
}> = [
  { id: 'webm', title: 'WebM Video', subtitle: 'Animated video file', icon: Film },
  { id: 'html', title: 'HTML Player', subtitle: 'Looping plain-text web file', icon: FileCode2 },
  { id: 'png', title: 'PNG Frame', subtitle: 'Current frame snapshot', icon: ImageIcon },
  { id: 'txt', title: 'Plain Text', subtitle: 'Raw ASCII characters (.txt)', icon: FileText },
];

export function ExportModal({
  open,
  sourceMode,
  sourceName,
  sourceDuration,
  hasAudio,
  imageMotion,
  onChangeImageMotion,
  progress,
  error,
  onClose,
  onCancelExport,
  onStartExport,
}: ExportModalProps) {
  const [format, setFormat] = useState<ExportFormat>('webm');
  const [width, setWidth] = useState<number>(1280);
  const [fps, setFps] = useState<number>(24);
  const [includeAudio, setIncludeAudio] = useState<boolean>(true);
  const [durationSec, setDurationSec] = useState<number>(sourceMode === 'webcam' ? 6 : 8);

  if (!open) return null;

  const isVideoLike = format === 'webm' || format === 'html';
  const showsDurationControl = isVideoLike && sourceMode !== 'upload';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs"
      onClick={() => {
        if (!progress.active) onClose();
      }}
    >
      <div
        className="w-full max-w-lg bg-surface border border-line rounded-lg overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-line">
          <div>
            <h2 id="export-modal-title" className="text-base font-semibold text-ink">
              Export ASCII
            </h2>
            <p className="text-xs text-ink-muted mt-0.5 truncate max-w-[340px]">
              {sourceName}
              {sourceMode === 'upload' && sourceDuration > 0 && (
                <>
                  {' '}
                  <span aria-hidden="true">·</span>{' '}
                  <span className="font-mono tabular-nums">{sourceDuration.toFixed(1)}s</span>
                </>
              )}
            </p>
          </div>
          <button
            type="button"
            disabled={progress.active}
            onClick={onClose}
            aria-label="Close export dialog"
            className="p-1.5 text-ink-muted hover:text-ink disabled:opacity-40 rounded-md cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {progress.active ? (
            <div className="space-y-4 py-3">
              <div className="flex items-center justify-between text-sm">
                <span className="font-medium text-ink">{progress.label}</span>
                <span className="font-mono tabular-nums text-accent">
                  {Math.round(progress.progress * 100)}%
                </span>
              </div>
              <div className="h-1.5 bg-canvas rounded-full overflow-hidden border border-line">
                <div
                  className="h-full bg-accent transition-transform duration-150 origin-left"
                  style={{ transform: `scaleX(${Math.max(0.02, progress.progress)})` }}
                />
              </div>
              <div className="flex items-center justify-between text-xs text-ink-muted">
                <span className="font-mono tabular-nums">
                  Frame {progress.currentFrame} / {progress.totalFrames}
                </span>
                <span>Keep this tab open until finished</span>
              </div>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-2.5">
                {FORMAT_OPTIONS.map((opt) => {
                  const Icon = opt.icon;
                  const active = format === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setFormat(opt.id)}
                      className={`text-left p-3.5 rounded-md border transition-colors cursor-pointer ${
                        active
                          ? 'bg-elevated border-accent text-ink'
                          : 'bg-canvas border-line text-ink-muted hover:text-ink hover:border-line-strong'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <Icon
                          className={`w-4 h-4 ${active ? 'text-accent' : 'text-ink-muted'}`}
                          aria-hidden="true"
                        />
                        <span className="text-xs font-semibold text-ink">{opt.title}</span>
                      </div>
                      <p className="text-[11px] text-ink-subtle mt-1">{opt.subtitle}</p>
                    </button>
                  );
                })}
              </div>

              {format === 'webm' && (
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <span className="text-xs font-medium text-ink-muted block">Width</span>
                    <div className="grid grid-cols-3 gap-1 p-1 bg-canvas border border-line rounded-md">
                      {[960, 1280, 1920].map((w) => (
                        <button
                          key={w}
                          type="button"
                          onClick={() => setWidth(w)}
                          className={`py-1.5 text-[11px] font-mono tabular-nums rounded-sm cursor-pointer ${
                            width === w ? 'bg-elevated text-ink' : 'text-ink-muted hover:text-ink'
                          }`}
                        >
                          {w}p
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <span className="text-xs font-medium text-ink-muted block">Frame Rate</span>
                    <div className="grid grid-cols-3 gap-1 p-1 bg-canvas border border-line rounded-md">
                      {[15, 24, 30].map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => setFps(r)}
                          className={`py-1.5 text-[11px] font-mono tabular-nums rounded-sm cursor-pointer ${
                            fps === r ? 'bg-elevated text-ink' : 'text-ink-muted hover:text-ink'
                          }`}
                        >
                          {r}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {showsDurationControl && (
                <div className="space-y-4">
                  {sourceMode === 'image' && (
                    <div className="space-y-1.5">
                      <span className="text-xs font-medium text-ink-muted block">
                        Video Motion Effect
                      </span>
                      <div className="grid grid-cols-3 gap-1.5">
                        {IMAGE_MOTION_OPTIONS.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => onChangeImageMotion(opt.id)}
                            className={`px-2 py-1.5 text-[11px] font-medium rounded-sm border transition-colors whitespace-nowrap truncate cursor-pointer ${
                              imageMotion === opt.id
                                ? 'bg-elevated border-accent text-ink'
                                : 'bg-canvas border-line text-ink-muted hover:text-ink'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-ink-muted">Clip Length</span>
                      <span className="font-mono tabular-nums text-ink">{durationSec}s</span>
                    </div>
                    <input
                      type="range"
                      className="studio-slider"
                      min={2}
                      max={12}
                      step={1}
                      value={durationSec}
                      onChange={(e) => setDurationSec(Number(e.target.value))}
                    />
                  </div>
                </div>
              )}

              {format === 'webm' && sourceMode === 'upload' && hasAudio && (
                <label className="flex items-center justify-between gap-3 py-1 cursor-pointer select-none">
                  <div>
                    <span className="text-xs font-medium text-ink block">Include Source Audio</span>
                    <span className="text-[11px] text-ink-subtle">
                      Records in real time to preserve audio sync
                    </span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={includeAudio}
                    onClick={() => setIncludeAudio((prev) => !prev)}
                    className={`relative w-9 h-5 rounded-full transition-colors cursor-pointer shrink-0 ${
                      includeAudio ? 'bg-accent' : 'bg-line-strong'
                    }`}
                  >
                    <span
                      className={`block w-3.5 h-3.5 rounded-full bg-white transition-transform duration-150 ${
                        includeAudio ? 'translate-x-[19px]' : 'translate-x-[3px]'
                      }`}
                    />
                  </button>
                </label>
              )}

              {format === 'html' && (
                <p className="text-[11px] text-ink-subtle leading-relaxed">
                  Saves a standalone HTML file that plays your animation as selectable monospace text in any browser (up to 15 seconds).
                </p>
              )}

              {error && (
                <p
                  role="alert"
                  className="text-xs text-red-400 bg-red-950/40 border border-red-900/60 px-3 py-2 rounded-md"
                >
                  {error}
                </p>
              )}
            </>
          )}
        </div>

        <div className="flex items-center justify-end gap-2.5 px-5 py-3.5 border-t border-line bg-canvas/50">
          {progress.active ? (
            <button
              type="button"
              onClick={onCancelExport}
              className="px-4 py-2 text-xs font-medium text-ink bg-elevated hover:bg-line-strong rounded-md border border-line cursor-pointer"
            >
              Cancel Export
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-medium text-ink-muted hover:text-ink rounded-md cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() =>
                  onStartExport({
                    format,
                    width,
                    fps,
                    includeAudio,
                    durationSec,
                  })
                }
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#0B0C0E] bg-accent hover:bg-accent-hover rounded-md transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Download {format.toUpperCase()}</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
