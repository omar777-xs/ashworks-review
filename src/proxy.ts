import createMiddleware from "next-intl/middleware";
import { NextResponse, type NextRequest } from "next/server";
import { routing } from "./i18n/routing";
import { contentSecurityPolicy, CSP_HEADER } from "./lib/csp";
import { DEVICE_COOKIE, newDeviceKey } from "./lib/device";
import { updateSession } from "./lib/supabase/session";

const intl = createMiddleware(routing);

function redirectTo(request: NextRequest, path: string, from: NextResponse) {
  const res = NextResponse.redirect(new URL(path, request.url));
  from.cookies.getAll().forEach((c) => res.cookies.set(c));
  return res;
}

// The same policy for every page (src/lib/csp.ts); the matcher below keeps it off static files.
const policy = contentSecurityPolicy();

export default async function proxy(request: NextRequest) {
  const response = intl(request);
  // Locale redirects (e.g. "/" -> "/ar") are returned as they are.
  if (response.headers.get("location")) return response;
  response.headers.set(CSP_HEADER, policy);

  // Every browser gets a random device key (migration device_limit); the sign-in page is the
  // first page anyone opens, so the key is there before the first signed-in page claims it.
  if (!request.cookies.has(DEVICE_COOKIE))
    response.cookies.set(DEVICE_COOKIE, newDeviceKey(), {
      httpOnly: true,
      secure: request.nextUrl.protocol === "https:",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 400,
    });

  const { userId, supabase } = await updateSession(request, response);
  const [, first, ...rest] = request.nextUrl.pathname.split("/");
  const locale =
    routing.locales.find((l) => l === first) ?? routing.defaultLocale;
  const isLogin = rest[0] === "login";

  if (!userId && !isLogin)
    return redirectTo(request, `/${locale}/login`, response);
  // Signed in from before the device key existed: come back once with the new cookie.
  if (userId && !isLogin && !request.cookies.has(DEVICE_COOKIE))
    return redirectTo(
      request,
      request.nextUrl.pathname + request.nextUrl.search,
      response,
    );
  if (userId && isLogin) {
    // The app layout sends deactivated accounts here with ?out: end the session instead of bouncing back.
    if (!request.nextUrl.searchParams.has("out"))
      return redirectTo(request, `/${locale}`, response);
    await supabase.auth.signOut();
  }
  return response;
}

export const config = {
  matcher: "/((?!api|_next|_vercel|.*\\..*).*)",
};
