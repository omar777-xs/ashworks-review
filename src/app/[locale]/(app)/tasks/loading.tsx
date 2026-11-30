export default function Loading() {
  return (
    <div className="flex flex-col gap-5" aria-busy>
      <div className="bg-muted h-8 w-40 animate-pulse rounded-lg" />
      <div className="grid gap-3 lg:grid-cols-5">
        {Array.from({ length: 5 }, (_, i) => (
          <div key={i} className="bg-muted/50 h-64 animate-pulse rounded-xl" />
        ))}
      </div>
    </div>
  );
}
