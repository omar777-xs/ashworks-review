import { Initials } from "@/components/initials";
import { cn } from "@/lib/utils";

/**
 * A person's photo that opens larger when tapped, like WhatsApp (native popover, no script).
 * Without a photo it is the plain initial.
 */
export function AvatarView({
  id,
  name,
  src,
  openLabel,
  className,
}: {
  /** Unique on the page: ties the button to its popover. */
  id: string;
  name: string;
  src: string | null;
  openLabel: string;
  className?: string;
}) {
  if (!src) return <Initials name={name} className={className} />;
  return (
    <>
      <button
        type="button"
        popoverTarget={id}
        aria-label={openLabel}
        className={cn("shrink-0 rounded-full", className)}
      >
        <Initials name={name} src={src} className="size-full" />
      </button>
      <div
        id={id}
        popover="auto"
        className="m-auto rounded-2xl border-0 bg-transparent p-0 backdrop:bg-black/70"
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- the person's photo, already 512 px */}
        <img
          src={src}
          alt={name}
          className="size-[min(80vw,512px)] rounded-2xl object-cover"
        />
      </div>
    </>
  );
}
