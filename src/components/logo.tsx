import { cn } from "@/lib/utils";

/** ASH mark + wordmark. The mark is a mask, so it takes the surrounding text colour in both themes. */
export function Logo({
  className,
  wordmark = true,
}: {
  className?: string;
  wordmark?: boolean;
}) {
  return (
    <span className={cn("flex items-center gap-3", className)}>
      <i className="logo-mark h-[1.6em]" aria-hidden />
      {wordmark && (
        <span
          translate="no"
          className="logo-word font-medium tracking-[0.32em]"
        >
          ASHWORKS
        </span>
      )}
    </span>
  );
}
