import { cn } from "@/lib/utils";

const LOOK: Record<string, string> = {
  high: "bg-foreground text-background border-transparent",
  medium: "bg-muted border-transparent",
  low: "text-muted-foreground",
};

/** Priority as a pill: high filled, medium tinted, low outlined. */
export function PriorityPill({
  priority,
  label,
}: {
  priority: string;
  label: string;
}) {
  return (
    <span
      className={cn(
        "shrink-0 rounded-full border px-2 py-0.5 text-[0.7rem] leading-4 font-medium",
        LOOK[priority],
      )}
    >
      {label}
    </span>
  );
}
