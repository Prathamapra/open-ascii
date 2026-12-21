interface ControlSliderProps {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  defaultValue?: number;
  format?: (value: number) => string;
  onChange: (value: number) => void;
}

export function ControlSlider({
  id,
  label,
  value,
  min,
  max,
  step,
  defaultValue,
  format,
  onChange,
}: ControlSliderProps) {
  const display = format ? format(value) : String(value);

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={id}
          className="text-xs font-medium text-ink-muted cursor-pointer select-none"
          onDoubleClick={() => {
            if (defaultValue !== undefined) onChange(defaultValue);
          }}
          title={defaultValue !== undefined ? 'Double-click to reset' : undefined}
        >
          {label}
        </label>
        <span className="text-xs font-mono tabular-nums text-ink">{display}</span>
      </div>
      <input
        id={id}
        type="range"
        className="studio-slider"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
      />
    </div>
  );
}
