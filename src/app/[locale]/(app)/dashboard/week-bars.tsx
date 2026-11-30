/** Tasks finished per block of days: one bar each with its number on top (no chart library). */
export function WeekBars({
  values,
  labels,
  title,
}: {
  values: number[];
  labels: string[];
  title: string;
}) {
  const max = Math.max(...values, 1);
  return (
    <ol
      aria-label={title}
      className="grid h-48 items-end gap-3 sm:gap-6"
      style={{
        gridTemplateColumns: `repeat(${values.length}, minmax(0, 1fr))`,
      }}
    >
      {values.map((v, i) => (
        <li key={labels[i]} className="flex h-full flex-col gap-1">
          {/* pt-6 keeps room for the number above the tallest bar */}
          <div className="flex flex-1 flex-col justify-end pt-6">
            <span
              className="bg-foreground/80 relative min-h-1 rounded-t-md"
              style={{ height: `${(v / max) * 100}%` }}
            >
              <span className="absolute inset-x-0 -top-6 text-center text-sm font-medium tabular-nums">
                {v}
              </span>
            </span>
          </div>
          <span className="text-muted-foreground text-center text-xs">
            {labels[i]}
          </span>
        </li>
      ))}
    </ol>
  );
}
