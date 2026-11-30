export default function Loading() {
  return (
    <div className="flex max-w-5xl flex-col gap-5" aria-busy>
      <div className="bg-muted h-9 w-40 animate-pulse rounded-lg" />
      <div className="grid items-start gap-4 md:grid-cols-[13rem_minmax(0,1fr)]">
        <div className="bg-muted/50 h-12 animate-pulse rounded-2xl md:h-24" />
        <div className="bg-muted/50 h-96 animate-pulse rounded-2xl" />
      </div>
    </div>
  );
}
