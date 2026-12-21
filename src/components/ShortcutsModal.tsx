import { X } from 'lucide-react';

interface ShortcutsModalProps {
  open: boolean;
  onClose: () => void;
}

const SHORTCUTS = [
  { key: 'Space', action: 'Play or pause video' },
  { key: '← / →', action: 'Step backward or forward 1 second' },
  { key: 'C', action: 'Toggle split before / after comparison' },
  { key: 'I', action: 'Invert luminance mapping' },
  { key: 'E', action: 'Toggle directional edge detection' },
  { key: 'M', action: 'Mute or unmute video audio' },
  { key: 'Esc', action: 'Close open dialog' },
];

export function ShortcutsModal({ open, onClose }: ShortcutsModalProps) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="shortcuts-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-surface border border-line rounded-lg overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-line">
          <h2 id="shortcuts-title" className="text-base font-semibold text-ink">
            Keyboard Shortcuts
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shortcuts dialog"
            className="p-1.5 text-ink-muted hover:text-ink rounded-md cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="divide-y divide-line px-5 py-2">
          {SHORTCUTS.map((item) => (
            <div key={item.key} className="flex items-center justify-between py-3 gap-4">
              <span className="text-xs text-ink-muted">{item.action}</span>
              <kbd className="px-2 py-1 text-[11px] font-mono text-ink bg-canvas border border-line rounded-sm whitespace-nowrap shrink-0">
                {item.key}
              </kbd>
            </div>
          ))}
        </div>

        <div className="flex justify-end px-5 py-3 border-t border-line bg-canvas/50">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-medium text-ink bg-elevated hover:bg-line-strong border border-line rounded-md cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
