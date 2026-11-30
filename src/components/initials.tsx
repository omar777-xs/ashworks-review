import { UserRound } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * First letter of a name in a circle: chrome for people, plain for clients; the person's photo
 * instead when `src` is given. Decorative: the name is always written next to it, or given to
 * screen readers by `Stack`.
 */
export function Initials({
  name,
  plain,
  src,
  className,
}: {
  name: string;
  plain?: boolean;
  src?: string | null;
  className?: string;
}) {
  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- small photo from Supabase Storage, already resized
      <img
        src={src}
        alt=""
        title={name}
        loading="lazy"
        decoding="async"
        className={cn("size-6 shrink-0 rounded-full object-cover", className)}
      />
    );
  }
  return (
    <span
      aria-hidden
      title={name}
      className={cn(
        "grid size-6 shrink-0 place-items-center rounded-full text-[0.65rem] font-semibold",
        plain ? "bg-muted border" : "chrome-fill",
        className,
      )}
    >
      {name.trim().charAt(0).toUpperCase() || "?"}
    </span>
  );
}

/** A person as the circles show them: name, and photo address when they have one. */
export type Face = { name: string; src: string | null };

/** Overlapping photos (or initials) for the people on a task, then "+N". */
export function Stack({ people, max = 3 }: { people: Face[]; max?: number }) {
  if (people.length === 0) return null;
  const rest = people.length - max;
  const names = people.map((p) => p.name).join("، ");
  return (
    <span className="flex shrink-0 -space-x-1.5" title={names}>
      <span className="sr-only">{names}</span>
      {people.slice(0, max).map((p, i) => (
        <Initials
          key={i}
          name={p.name}
          src={p.src}
          className="ring-background ring-2"
        />
      ))}
      {rest > 0 && (
        <span
          aria-hidden
          className="bg-muted ring-background grid size-6 place-items-center rounded-full text-[0.6rem] font-semibold ring-2"
        >
          +{rest}
        </span>
      )}
    </span>
  );
}

/** The circle for someone who must stay unknown (an anonymous complaint): a blank figure. */
export function Anonymous({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "bg-muted text-muted-foreground grid size-6 shrink-0 place-items-center rounded-full border",
        className,
      )}
    >
      <UserRound className="size-[55%]" />
    </span>
  );
}
