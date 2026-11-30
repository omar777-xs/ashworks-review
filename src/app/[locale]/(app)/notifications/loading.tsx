export default function Loading() {
  return (
    <div className="flex max-w-2xl flex-col gap-3" aria-busy>
      <div className="bg-muted h-8 w-40 animate-pulse rounded-lg" />
      {Array.from({ length: 4 }, (_, i) => (
        <div key={i} className="bg-muted/50 h-16 animate-pulse rounded-2xl" />
      ))}
    </div>
  );
}
