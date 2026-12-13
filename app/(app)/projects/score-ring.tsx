// A small circular score (0–100) with the number in the middle (design board 8).

const COLORS = {
  success: "var(--success)",
  accent: "var(--accent)",
  warning: "var(--warning)",
  danger: "var(--danger)",
};

export function scoreTone(v: number): keyof typeof COLORS {
  return v >= 80 ? "success" : v >= 70 ? "accent" : v >= 60 ? "warning" : "danger";
}

export function ScoreRing({ value, label, size = 44 }: { value: number; label: string; size?: number }) {
  const r = (size - 6) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(100, Math.round(value)));
  return (
    // Narrow cells stack the ring above the label; wider ones put them side by side (like the design).
    <div className="@container rounded-2xl bg-background">
    <div className="flex flex-col items-center gap-2 p-3.5 text-center @[170px]:flex-row @[170px]:gap-3 @[170px]:text-left">
      <span className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }} role="img" aria-label={`${label}: ${v} out of 100`}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden>
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--separator)" strokeWidth={4} />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={COLORS[scoreTone(v)]}
            strokeWidth={4}
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={c * (1 - v / 100)}
          />
        </svg>
        <span className="absolute text-xs font-semibold" aria-hidden>{v}</span>
      </span>
      <span className="text-[13px] font-medium leading-tight">{label}</span>
    </div>
    </div>
  );
}
