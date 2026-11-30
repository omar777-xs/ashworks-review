export default function Loading() {
  return (
    <div className="flex max-w-5xl flex-col gap-5" aria-busy>
      <div className="bg-muted h-9 w-48 animate-pulse rounded-lg" />
      <div className="bg-muted/50 flex h-96 flex-col gap-3 rounded-2xl p-5">
        <div className="bg-muted h-10 w-72 max-w-full animate-pulse rounded-full" />
      </div>
    </div>
  );
}
