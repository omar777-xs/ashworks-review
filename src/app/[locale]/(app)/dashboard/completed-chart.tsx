/**
 * Tasks finished per week as a smooth line over a soft fill (plain SVG, no chart library).
 * On the first view the line draws itself from the oldest week to the newest (`.intro` in
 * globals.css). In Arabic the weeks run right to left, like the rest of the page.
 */
export function CompletedChart({
  values,
  labels,
  shortLabels,
  title,
  rtl,
}: {
  values: number[];
  labels: string[];
  shortLabels: string[];
  title: string;
  rtl: boolean;
}) {
  const W = 900; // wide and short, like the design (the SVG keeps this ratio)
  const H = 220;
  const PAD = 18; // room for the end dots
  const TOP = 14;
  const max = Math.max(...values, 1);
  const y = (v: number) => TOP + (1 - v / max) * (H - TOP - 6);
  const xAt = (i: number) => {
    const x = PAD + (i * (W - 2 * PAD)) / Math.max(values.length - 1, 1);
    return rtl ? W - x : x;
  };
  const pts = values.map((v, i) => ({ x: xAt(i), y: y(v), v }));

  // A smooth curve through every point (Catmull-Rom turned into cubic Béziers). Each segment's
  // handles stay between its two points' heights, so the curve never dips under zero or above
  // the highest week.
  const line = pts
    .map((p, i) => {
      if (i === 0) return `M${p.x},${p.y}`;
      const a = pts[i - 2] ?? pts[i - 1];
      const b = pts[i - 1];
      const c = pts[i + 1] ?? p;
      const low = Math.min(b.y, p.y);
      const high = Math.max(b.y, p.y);
      const keep = (v: number) => Math.min(high, Math.max(low, v));
      const c1 = `${b.x + (p.x - a.x) / 6},${keep(b.y + (p.y - a.y) / 6)}`;
      const c2 = `${p.x - (c.x - b.x) / 6},${keep(p.y - (c.y - b.y) / 6)}`;
      return `C${c1} ${c2} ${p.x},${p.y}`;
    })
    .join(" ");
  const last = pts[pts.length - 1];
  const area = `${line} L${last.x},${H} L${pts[0].x},${H} Z`;

  return (
    <figure className="flex flex-col gap-2">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`${title}: ${values.join("، ")}`}
        className="text-foreground h-auto w-full overflow-visible"
      >
        <defs>
          <linearGradient id="completed-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="currentColor" stopOpacity="0.22" />
            <stop offset="1" stopColor="currentColor" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0.25, 0.5, 0.75, 1].map((f) => (
          <line
            key={f}
            x1={0}
            x2={W}
            y1={y(max * f)}
            y2={y(max * f)}
            className="stroke-border"
            strokeWidth={1}
          />
        ))}
        <path d={area} fill="url(#completed-fill)" className="chart-area" />
        <path
          d={line}
          pathLength={1}
          fill="none"
          stroke="currentColor"
          strokeWidth={2.5}
          strokeLinecap="round"
          className="chart-line"
        />
        {pts.map((p, i) => (
          <circle
            key={i}
            cx={p.x}
            cy={p.y}
            r={p === last ? 6 : 4}
            strokeWidth={2}
            stroke="currentColor"
            className={
              p === last
                ? "chart-dot fill-current"
                : "chart-dot fill-[var(--card)]"
            }
            style={{ "--i": i } as React.CSSProperties}
          >
            <title>{`${labels[i]}: ${p.v}`}</title>
          </circle>
        ))}
      </svg>
      <div aria-hidden className="relative h-4 text-xs">
        {pts.map((p, i) => (
          <span
            key={i}
            className="text-muted-foreground absolute -translate-x-1/2 whitespace-nowrap"
            style={{ left: `${(p.x / W) * 100}%` }}
          >
            {/* Phones get the short date so the six labels do not run into each other. */}
            <span className="hidden sm:inline">{labels[i]}</span>
            <span className="sm:hidden">{shortLabels[i]}</span>
          </span>
        ))}
      </div>
    </figure>
  );
}
