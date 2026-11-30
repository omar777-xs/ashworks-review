export default function Loading() {
  return (
    <div className="flex flex-col gap-6" aria-busy>
      <div className="bg-muted h-8 w-40 animate-pulse rounded-lg" />
      <div className="bg-muted/50 h-20 animate-pulse rounded-2xl" />
      <div className="bg-muted/50 h-64 animate-pulse rounded-2xl" />
    </div>
  );
}
