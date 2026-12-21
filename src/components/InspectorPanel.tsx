import { useState } from 'react';
import { RotateCcw } from 'lucide-react';
import {
  AsciiSettings,
  CharsetKey,
  ColorMode,
  DitherMode,
  ImageMotion,
  SourceMode,
} from '../types/ascii';
import {
  ASCII_PRESETS,
  CHARSET_LABELS,
  DEFAULT_SETTINGS,
  MONO_SWATCHES,
} from '../lib/asciiPresets';
import { IMAGE_MOTION_OPTIONS } from '../lib/imageAnimator';
import { ControlSlider } from './ControlSlider';

interface InspectorPanelProps {
  settings: AsciiSettings;
  activePresetId: string | null;
  sourceMode: SourceMode;
  imageMotion: ImageMotion;
  onChangeImageMotion: (motion: ImageMotion) => void;
  onChange: (patch: Partial<AsciiSettings>) => void;
  onApplyPreset: (presetId: string) => void;
  onReset: () => void;
}

type InspectorTab = 'style' | 'grade' | 'character';

const COLOR_MODES: Array<{ id: ColorMode; label: string }> = [
  { id: 'color', label: 'Color' },
  { id: 'mono', label: 'Mono' },
  { id: 'mosaic', label: 'Mosaic' },
  { id: 'phosphor', label: 'Phosphor' },
  { id: 'thermal', label: 'Thermal' },
];

const CHARSET_KEYS: CharsetKey[] = [
  'standard',
  'detailed',
  'blocks',
  'minimal',
  'braille',
  'binary',
  'custom',
];

export function InspectorPanel({
  settings,
  activePresetId,
  sourceMode,
  imageMotion,
  onChangeImageMotion,
  onChange,
  onApplyPreset,
  onReset,
}: InspectorPanelProps) {
  const [tab, setTab] = useState<InspectorTab>('style');

  return (
    <aside
      aria-label="ASCII Controls"
      className="w-full lg:w-[324px] shrink-0 bg-surface border-t lg:border-t-0 lg:border-l border-line flex flex-col overflow-hidden"
    >
      {/* Inspector Header & Tab Switcher */}
      <div className="px-4 pt-4 pb-3 border-b border-line space-y-3 shrink-0">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-ink">Inspector</h2>
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 text-xs text-ink-muted hover:text-ink transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Reset</span>
          </button>
        </div>

        <div
          role="tablist"
          aria-label="Inspector sections"
          className="grid grid-cols-3 gap-1 p-1 bg-canvas rounded-md border border-line"
        >
          {(
            [
              { id: 'style', label: 'Style' },
              { id: 'grade', label: 'Grade' },
              { id: 'character', label: 'Character' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              onClick={() => setTab(item.id)}
              className={`py-1.5 text-xs font-medium rounded-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === item.id
                  ? 'bg-elevated text-ink'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Scrollable Inspector Body */}
      <div className="flex-1 overflow-y-auto px-4 py-5 space-y-6">
        {tab === 'style' && (
          <>
            {sourceMode === 'image' && (
              <>
                <section className="space-y-3">
                  <h3 className="text-xs font-semibold text-ink">Image Motion</h3>
                  <div className="grid grid-cols-2 gap-1.5">
                    {IMAGE_MOTION_OPTIONS.map((opt) => {
                      const active = imageMotion === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => onChangeImageMotion(opt.id)}
                          title={opt.description}
                          className={`px-2.5 py-2 text-left text-xs font-medium rounded-md border transition-colors whitespace-nowrap truncate cursor-pointer ${
                            active
                              ? 'bg-accent text-[#0B0C0E] border-accent'
                              : 'bg-canvas text-ink-muted border-line hover:text-ink hover:border-line-strong'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </section>
                <div className="h-px bg-line" />
              </>
            )}

            <section className="space-y-3">
              <h3 className="text-xs font-semibold text-ink">Presets</h3>
              <div className="grid grid-cols-2 gap-2">
                {ASCII_PRESETS.map((preset) => {
                  const active = activePresetId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => onApplyPreset(preset.id)}
                      className={`text-left px-3 py-2.5 rounded-md border transition-colors cursor-pointer ${
                        active
                          ? 'bg-elevated border-accent text-ink'
                          : 'bg-canvas border-line text-ink-muted hover:border-line-strong hover:text-ink'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium truncate">{preset.name}</span>
                        <span
                          aria-hidden="true"
                          className="w-4 h-4 rounded-sm border border-white/15 shrink-0"
                          style={{
                            background: `linear-gradient(135deg, ${preset.swatchFg} 50%, ${preset.swatchBg} 50%)`,
                          }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            <div className="h-px bg-line" />

            <section className="space-y-3">
              <h3 className="text-xs font-semibold text-ink">Color Mode</h3>
              <div className="grid grid-cols-3 gap-1.5">
                {COLOR_MODES.map((m) => {
                  const active = settings.colorMode === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => onChange({ colorMode: m.id })}
                      className={`px-2 py-2 text-xs font-medium rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
                        active
                          ? 'bg-accent text-[#0B0C0E] border-accent'
                          : 'bg-canvas text-ink-muted border-line hover:text-ink hover:border-line-strong'
                      }`}
                    >
                      {m.label}
                    </button>
                  );
                })}
              </div>
            </section>

            {settings.colorMode === 'mono' && (
              <section className="space-y-3">
                <h3 className="text-xs font-semibold text-ink">Ink & Backdrop</h3>
                <div className="grid grid-cols-3 gap-1.5">
                  {MONO_SWATCHES.map((sw) => {
                    const selected =
                      settings.fgColor.toLowerCase() === sw.fg.toLowerCase() &&
                      settings.bgColor.toLowerCase() === sw.bg.toLowerCase();
                    return (
                      <button
                        key={sw.label}
                        type="button"
                        onClick={() => onChange({ fgColor: sw.fg, bgColor: sw.bg })}
                        className={`flex items-center gap-2 px-2.5 py-2 rounded-md border text-[11px] font-medium transition-colors cursor-pointer ${
                          selected
                            ? 'border-accent bg-elevated text-ink'
                            : 'border-line bg-canvas text-ink-muted hover:text-ink'
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className="w-3 h-3 rounded-sm border border-white/15 shrink-0"
                          style={{ backgroundColor: sw.fg }}
                        />
                        <span className="truncate">{sw.label.split(' ')[0]}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-2 gap-3 pt-1">
                  <label className="flex items-center justify-between gap-2 px-2.5 py-2 bg-canvas border border-line rounded-md text-xs text-ink-muted cursor-pointer">
                    <span>Ink</span>
                    <input
                      type="color"
                      value={settings.fgColor}
                      onChange={(e) => onChange({ fgColor: e.target.value })}
                      className="w-6 h-5 bg-transparent border-0 cursor-pointer"
                    />
                  </label>
                  <label className="flex items-center justify-between gap-2 px-2.5 py-2 bg-canvas border border-line rounded-md text-xs text-ink-muted cursor-pointer">
                    <span>Canvas</span>
                    <input
                      type="color"
                      value={settings.bgColor}
                      onChange={(e) => onChange({ bgColor: e.target.value })}
                      className="w-6 h-5 bg-transparent border-0 cursor-pointer"
                    />
                  </label>
                </div>
              </section>
            )}

            {settings.colorMode !== 'mono' && (
              <section className="space-y-4">
                <label className="flex items-center justify-between gap-2 px-3 py-2 bg-canvas border border-line rounded-md text-xs text-ink-muted cursor-pointer">
                  <span>Background Color</span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] uppercase text-ink">
                      {settings.bgColor}
                    </span>
                    <input
                      type="color"
                      value={settings.bgColor}
                      onChange={(e) => onChange({ bgColor: e.target.value })}
                      className="w-6 h-5 bg-transparent border-0 cursor-pointer"
                    />
                  </div>
                </label>

                {settings.colorMode === 'mosaic' && (
                  <ControlSlider
                    id="mosaic-opacity"
                    label="Cell Fill Opacity"
                    min={0.05}
                    max={0.85}
                    step={0.01}
                    value={settings.bgBlockOpacity}
                    defaultValue={DEFAULT_SETTINGS.bgBlockOpacity}
                    format={(v) => `${Math.round(v * 100)}%`}
                    onChange={(v) => onChange({ bgBlockOpacity: v })}
                  />
                )}
              </section>
            )}

            <div className="h-px bg-line" />

            <section className="space-y-4">
              <ControlSlider
                id="original-underlay"
                label="Original Video Underlay"
                min={0}
                max={0.5}
                step={0.01}
                value={settings.showOriginalOpacity}
                defaultValue={0}
                format={(v) => `${Math.round(v * 100)}%`}
                onChange={(v) => onChange({ showOriginalOpacity: v })}
              />

              <label className="flex items-center justify-between gap-3 py-1 cursor-pointer select-none">
                <span className="text-xs font-medium text-ink">Invert Luminance</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.invert}
                  onClick={() => onChange({ invert: !settings.invert })}
                  className={`relative w-9 h-5 rounded-full transition-colors cursor-pointer ${
                    settings.invert ? 'bg-accent' : 'bg-line-strong'
                  }`}
                >
                  <span
                    className={`block w-3.5 h-3.5 rounded-full bg-white transition-transform duration-150 ${
                      settings.invert ? 'translate-x-[19px]' : 'translate-x-[3px]'
                    }`}
                  />
                </button>
              </label>
            </section>
          </>
        )}

        {tab === 'grade' && (
          <section className="space-y-5">
            <ControlSlider
              id="brightness"
              label="Brightness"
              min={-60}
              max={60}
              step={1}
              value={settings.brightness}
              defaultValue={DEFAULT_SETTINGS.brightness}
              format={(v) => (v > 0 ? `+${v}` : String(v))}
              onChange={(v) => onChange({ brightness: v })}
            />
            <ControlSlider
              id="contrast"
              label="Contrast"
              min={0.4}
              max={2.4}
              step={0.05}
              value={settings.contrast}
              defaultValue={DEFAULT_SETTINGS.contrast}
              format={(v) => `${v.toFixed(2)}×`}
              onChange={(v) => onChange({ contrast: v })}
            />
            <ControlSlider
              id="gamma"
              label="Gamma"
              min={0.4}
              max={2.2}
              step={0.05}
              value={settings.gamma}
              defaultValue={DEFAULT_SETTINGS.gamma}
              format={(v) => v.toFixed(2)}
              onChange={(v) => onChange({ gamma: v })}
            />
            <ControlSlider
              id="saturation"
              label="Saturation"
              min={0}
              max={2}
              step={0.05}
              value={settings.saturation}
              defaultValue={DEFAULT_SETTINGS.saturation}
              format={(v) => `${Math.round(v * 100)}%`}
              onChange={(v) => onChange({ saturation: v })}
            />

            <div className="h-px bg-line" />

            <ControlSlider
              id="edges"
              label="Edge Detection"
              min={0}
              max={1}
              step={0.02}
              value={settings.edgeStrength}
              defaultValue={0}
              format={(v) => (v < 0.02 ? 'Off' : `${Math.round(v * 100)}%`)}
              onChange={(v) => onChange({ edgeStrength: v })}
            />
            <p className="text-[11px] leading-relaxed text-ink-subtle">
              Edge detection draws directional outline glyphs (<span className="font-mono">/ \ | -</span>) along high-contrast video contours.
            </p>

            <div className="space-y-2 pt-1">
              <span className="text-xs font-medium text-ink-muted block">Dithering</span>
              <div className="grid grid-cols-2 gap-1 p-1 bg-canvas border border-line rounded-md">
                {(['none', 'bayer'] as DitherMode[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => onChange({ dither: mode })}
                    className={`py-1.5 text-xs font-medium rounded-sm transition-colors cursor-pointer ${
                      settings.dither === mode
                        ? 'bg-elevated text-ink'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    {mode === 'none' ? 'Smooth' : 'Ordered Bayer'}
                  </button>
                ))}
              </div>
            </div>
          </section>
        )}

        {tab === 'character' && (
          <section className="space-y-5">
            <ControlSlider
              id="columns"
              label="Resolution (Columns)"
              min={36}
              max={200}
              step={2}
              value={settings.columns}
              defaultValue={DEFAULT_SETTINGS.columns}
              format={(v) => `${v} ch`}
              onChange={(v) => onChange({ columns: v })}
            />

            <ControlSlider
              id="aspect"
              label="Cell Aspect Ratio"
              min={0.35}
              max={0.75}
              step={0.01}
              value={settings.aspectRatio}
              defaultValue={DEFAULT_SETTINGS.aspectRatio}
              format={(v) => v.toFixed(2)}
              onChange={(v) => onChange({ aspectRatio: v })}
            />

            <ControlSlider
              id="line-height"
              label="Glyph Density"
              min={0.8}
              max={1.35}
              step={0.05}
              value={settings.lineHeight}
              defaultValue={1.0}
              format={(v) => `${v.toFixed(2)}`}
              onChange={(v) => onChange({ lineHeight: v })}
            />

            <div className="space-y-2">
              <span className="text-xs font-medium text-ink-muted block">Stroke Weight</span>
              <div className="grid grid-cols-4 gap-1 p-1 bg-canvas border border-line rounded-md">
                {([400, 500, 600, 700] as const).map((w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => onChange({ fontWeight: w })}
                    className={`py-1.5 text-xs font-mono tabular-nums rounded-sm transition-colors cursor-pointer ${
                      settings.fontWeight === w
                        ? 'bg-elevated text-ink'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    {w}
                  </button>
                ))}
              </div>
            </div>

            <div className="h-px bg-line" />

            <div className="space-y-2.5">
              <span className="text-xs font-semibold text-ink block">Character Set</span>
              <div className="grid grid-cols-2 gap-1.5">
                {CHARSET_KEYS.map((key) => {
                  const active = settings.charset === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => onChange({ charset: key })}
                      className={`px-2.5 py-2 text-left text-xs font-medium rounded-md border transition-colors whitespace-nowrap truncate cursor-pointer ${
                        active
                          ? 'bg-elevated border-accent text-ink'
                          : 'bg-canvas border-line text-ink-muted hover:text-ink hover:border-line-strong'
                      }`}
                    >
                      {CHARSET_LABELS[key]}
                    </button>
                  );
                })}
              </div>
            </div>

            {settings.charset === 'custom' && (
              <div className="space-y-1.5">
                <label
                  htmlFor="custom-chars"
                  className="text-xs font-medium text-ink-muted block"
                >
                  Custom Ramp (dark to light)
                </label>
                <input
                  id="custom-chars"
                  type="text"
                  value={settings.customChars}
                  onChange={(e) => onChange({ customChars: e.target.value })}
                  placeholder=" .:-=+*#%@"
                  className="w-full px-3 py-2 bg-canvas border border-line rounded-md text-xs font-mono text-ink focus:outline-none focus:border-accent"
                />
              </div>
            )}
          </section>
        )}
      </div>
    </aside>
  );
}
