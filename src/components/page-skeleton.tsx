/**
 * The frame of a detail or form page while it loads. With a loading.tsx a dynamic page is
 * prefetched up to this frame, so a tap shows something at once instead of waiting.
 */
export function PageSkeleton() {
  return (
    <div className="flex max-w-4xl flex-col gap-5" aria-busy>
      <div className="flex flex-col gap-2">
        <div className="bg-muted h-9 w-56 animate-pulse rounded-lg" />
        <div className="bg-muted/60 h-4 w-40 animate-pulse rounded" />
      </div>
      <div className="bg-muted/50 h-56 animate-pulse rounded-2xl" />
      <div className="bg-muted/50 h-32 animate-pulse rounded-2xl" />
    </div>
  );
}
