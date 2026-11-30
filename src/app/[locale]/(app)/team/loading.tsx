export default function Loading() {
  return (
    <div className="flex flex-col gap-4" aria-busy>
      <div className="bg-muted h-8 w-40 animate-pulse rounded-lg" />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="bg-muted/50 h-36 animate-pulse rounded-2xl" />
        ))}
      </div>
    </div>
  );
}
