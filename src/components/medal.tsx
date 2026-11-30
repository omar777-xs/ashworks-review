import { cn } from "@/lib/utils";

// Gold, silver and bronze discs for the first three places (just the number, so they never read as a rank name).
const COLORS = [
  "linear-gradient(180deg, #fde68a 0%, #d4a017 100%)",
  "linear-gradient(180deg, #f1f2f4 0%, #a8adb4 100%)",
  "linear-gradient(180deg, #f2c08a 0%, #b06a2c 100%)",
];

/** Place in the ranking: a medal for 1–3, a plain number after that. */
export function Place({ n, className }: { n: number; className?: string }) {
  const medal = COLORS[n - 1];
  return (
    <span
      aria-label={String(n)}
      className={cn(
        "grid size-7 shrink-0 place-items-center rounded-full text-xs font-semibold tabular-nums",
        medal
          ? "text-black shadow-sm ring-1 ring-black/10"
          : "text-muted-foreground",
        className,
      )}
      style={medal ? { background: medal } : undefined}
    >
      {n}
    </span>
  );
}
