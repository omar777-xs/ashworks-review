export function ProjectsSkeleton() {
  return (
    <div
      className="bg-card flex flex-col gap-3 rounded-2xl border p-4"
      aria-busy="true"
    >
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="bg-muted h-10 animate-pulse rounded-lg" />
      ))}
    </div>
  );
}
