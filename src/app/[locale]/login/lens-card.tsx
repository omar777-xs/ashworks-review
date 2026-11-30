import { GlassPanel } from "@/components/glass";
import { cn } from "@/lib/utils";

/**
 * Sign-in card: CSS glass on every device. The live refracting lens was dropped:
 * over the moving chrome it halved the frame rate, and it had to load before the opening.
 */
export function LensCard({
  className,
  inner,
  children,
}: {
  className?: string;
  inner?: string;
  children: React.ReactNode;
}) {
  return (
    <GlassPanel
      radius={28}
      className={cn("glass-hold", className)}
      inner={inner}
    >
      {children}
    </GlassPanel>
  );
}
