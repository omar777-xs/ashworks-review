import type { ReactNode } from "react";

/** Page title, a short line under it, and the page's main actions at the end. */
export function PageHeader({
  title,
  sub,
  children,
}: {
  title: ReactNode;
  sub?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-3">
      <div className="flex min-w-0 flex-col gap-1">
        <h1 className="text-2xl font-medium tracking-tight md:text-3xl">
          {/* bdi: a Latin name ("Cairo Coffee Co.") keeps its punctuation in place in Arabic */}
          <bdi>{title}</bdi>
        </h1>
        {sub && <p className="text-muted-foreground text-sm">{sub}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </header>
  );
}
