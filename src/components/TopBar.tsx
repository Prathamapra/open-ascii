interface TopBarProps {
  compareEnabled: boolean;
  webcamActive: boolean;
  onFocusStudio: () => void;
  onToggleCompare: () => void;
  onToggleWebcam: () => void;
  onOpenShortcuts: () => void;
  onOpenExport: () => void;
}

export function TopBar({
  compareEnabled,
  webcamActive,
  onFocusStudio,
  onToggleCompare,
  onToggleWebcam,
  onOpenShortcuts,
  onOpenExport,
}: TopBarProps) {
  return (
    <header className="h-14 shrink-0 flex items-center justify-between gap-8 px-5 lg:px-6 bg-surface border-b border-line">
      {/* Zone 1: Single text element wordmark */}
      <button
        type="button"
        onClick={onFocusStudio}
        className="text-[17px] font-semibold tracking-tight text-ink whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-4 rounded-sm"
      >
        Open ASCII
      </button>

      {/* Zone 2: 4 clean single-line navigation links */}
      <nav aria-label="Primary" className="hidden md:flex items-center gap-7 text-sm font-medium">
        <button
          type="button"
          onClick={onFocusStudio}
          className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer pb-0.5 ${
            !webcamActive && !compareEnabled
              ? 'text-ink border-b border-ink/60'
              : 'text-ink-muted hover:text-ink border-b border-transparent'
          }`}
        >
          Studio
        </button>
        <button
          type="button"
          onClick={onToggleCompare}
          className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer pb-0.5 ${
            compareEnabled
              ? 'text-accent border-b border-accent'
              : 'text-ink-muted hover:text-ink border-b border-transparent'
          }`}
        >
          Compare
        </button>
        <button
          type="button"
          onClick={onToggleWebcam}
          className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer pb-0.5 ${
            webcamActive
              ? 'text-accent border-b border-accent'
              : 'text-ink-muted hover:text-ink border-b border-transparent'
          }`}
        >
          Webcam
        </button>
        <button
          type="button"
          onClick={onOpenShortcuts}
          className="text-ink-muted hover:text-ink border-b border-transparent transition-colors whitespace-nowrap shrink-0 cursor-pointer pb-0.5"
        >
          Shortcuts
        </button>
      </nav>

      {/* Zone 3: 1 primary action */}
      <div className="flex items-center shrink-0">
        <button
          type="button"
          onClick={onOpenExport}
          className="px-4 py-2 text-xs font-semibold text-[#0B0C0E] bg-accent hover:bg-accent-hover rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-ink focus-visible:outline-offset-2"
        >
          Export Video
        </button>
      </div>
    </header>
  );
}
