"use client";

export function DualRangeSlider({
  min,
  max,
  value,
  onChange,
  formatLabel,
  ariaLabel,
}: {
  min: number;
  max: number;
  value: [number, number];
  onChange: (value: [number, number]) => void;
  formatLabel: (value: number) => string;
  ariaLabel: string;
}) {
  const [low, high] = value;
  const span = max - min || 1;
  const lowPct = ((low - min) / span) * 100;
  const highPct = ((high - min) / span) * 100;

  return (
    <div>
      <div className="dual-range relative h-5">
        <div className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-neutral-200" />
        <div
          className="absolute top-1/2 h-1 -translate-y-1/2 rounded-full bg-brand-600"
          style={{ left: `${lowPct}%`, right: `${100 - highPct}%` }}
        />
        <input
          type="range"
          min={min}
          max={max}
          step={1}
          value={low}
          aria-label={`${ariaLabel} minimum`}
          aria-valuetext={formatLabel(low)}
          onChange={(e) => onChange([Math.min(Number(e.target.value), high), high])}
        />
        <input
          type="range"
          min={min}
          max={max}
          step={1}
          value={high}
          aria-label={`${ariaLabel} maximum`}
          aria-valuetext={formatLabel(high)}
          onChange={(e) => onChange([low, Math.max(Number(e.target.value), low)])}
        />
      </div>
      <div className="mt-2 flex items-center justify-between text-xs font-medium text-ink">
        <span>{formatLabel(low)}</span>
        <span>{formatLabel(high)}</span>
      </div>
    </div>
  );
}
