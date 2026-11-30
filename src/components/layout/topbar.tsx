import { Suspense } from "react";
import { Search } from "lucide-react";
import { SearchInput, SearchInputFallback } from "./search-input";
import { GlassPanel } from "@/components/glass";
import { Link } from "@/i18n/navigation";

/** Desktop top bar. Phones use the bar inside SidebarShell instead. */
export function Topbar({
  name,
  bell,
  office,
  locale,
  searchLabel,
}: {
  name: string;
  /** The notifications bell (layout.tsx builds it once for both bars). */
  bell: React.ReactNode;
  /** The office network button, for owners and admins only. */
  office?: React.ReactNode;
  locale: string;
  searchLabel: string;
}) {
  return (
    <div className="sticky top-3 z-10 hidden items-center justify-end gap-2 md:flex print:hidden">
      {office}
      <GlassPanel
        radius={18}
        className="glass-bar"
        inner="flex items-center gap-1 p-1 pe-4"
      >
        {/* A plain GET form: works before any script loads. */}
        <form
          role="search"
          action={`/${locale}/search`}
          className="relative flex items-center"
        >
          <Search
            aria-hidden
            className="text-muted-foreground pointer-events-none absolute start-3 size-4"
          />
          <Suspense fallback={<SearchInputFallback label={searchLabel} />}>
            <SearchInput label={searchLabel} />
          </Suspense>
        </form>
        {bell}
        <Link href="/profile" className="text-sm font-medium">
          {name}
        </Link>
      </GlassPanel>
    </div>
  );
}
