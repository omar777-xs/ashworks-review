export default function Loading() {
  return (
    <div className="flex max-w-3xl flex-col gap-5" aria-busy>
      <div className="bg-muted h-9 w-32 animate-pulse rounded-lg" />
      <div className="bg-muted/50 h-10 animate-pulse rounded-full" />
      <div className="bg-muted/50 h-48 animate-pulse rounded-2xl" />
    </div>
  );
}
