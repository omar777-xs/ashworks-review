import { NextResponse, type NextRequest } from "next/server";
import { hasLocale } from "next-intl";
import { routing } from "@/i18n/routing";
import { getAccess } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { UUID } from "../../tasks/constants";

/**
 * Opening a notification: marks it read, then goes to what it is about (or
 * back to the list when it points nowhere). RLS keeps both steps to the signed-in person's own
 * notifications. Plain links only (no prefetch), so merely showing one never marks it read.
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ locale: string; id: string }> },
) {
  const { locale: asked, id } = await params;
  // Only a known locale goes into the address: a crafted one ("%2F%2Fevil.com") would otherwise
  // turn the redirect below into a link to another site.
  const locale = hasLocale(routing.locales, asked)
    ? asked
    : routing.defaultLocale;
  const list = new URL(`/${locale}/notifications`, req.url);
  if (!UUID.test(id) || !(await getAccess()))
    return NextResponse.redirect(list);

  const supabase = await createClient();
  const { data } = await supabase
    .from("notifications")
    .select("link")
    .eq("id", id)
    .maybeSingle();
  await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("id", id)
    .is("read_at", null);

  // Only paths inside the app: "/tasks/…", never "//elsewhere" or a full URL.
  const link = data?.link;
  const target =
    link && link.startsWith("/") && !link.startsWith("//")
      ? new URL(`/${locale}${link}`, req.url)
      : list;
  return NextResponse.redirect(target);
}
