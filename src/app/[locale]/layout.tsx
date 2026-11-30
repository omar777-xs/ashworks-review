import { Suspense } from "react";
import type { Metadata } from "next";
import { Cairo, Funnel_Sans } from "next/font/google";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getMessages, setRequestLocale } from "next-intl/server";
import { NavProgress } from "@/components/nav-progress";
import { SITE_URL } from "@/lib/site";
import { clientMessages } from "@/i18n/client-messages";
import { isRtl, routing } from "@/i18n/routing";
import "../globals.css";

const latin = Funnel_Sans({ variable: "--font-latin", subsets: ["latin"] });
// Arabic only: Latin text and digits come from Funnel Sans, which --font-sans lists first.
const cairo = Cairo({ variable: "--font-arabic", subsets: ["arabic"] });

export const metadata: Metadata = {
  // Full addresses in the page details (canonical, Open Graph) start from the public domain.
  metadataBase: new URL(SITE_URL),
  title: "ASHWORKS",
  description: "Agency workspace",
  // The ASH mark on the silver-blue grain: a close crop for the tab, the
  // wider square for the home-screen icon.
  icons: {
    icon: [
      { url: "/favicon-48.png?v=2", sizes: "48x48", type: "image/png" },
      { url: "/icon-192.png?v=2", sizes: "192x192", type: "image/png" },
    ],
    apple: "/apple-touch-icon.png?v=2",
  },
  // Installable as an app: on iPhone, push notifications need it on the home screen.
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "ASHWORKS",
    statusBarStyle: "black-translucent",
  },
};

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const [store, messages] = await Promise.all([cookies(), getMessages()]);
  const theme = store.get("theme")?.value;

  return (
    <html
      lang={locale}
      dir={isRtl(locale) ? "rtl" : "ltr"}
      suppressHydrationWarning
      className={`${latin.variable} ${cairo.variable} h-full antialiased ${theme === "dark" ? "dark" : ""}`}
    >
      <head>
        {/* Before first paint: follow the system theme when no cookie is set, and mark weak devices
            (reduced motion, data saver, little memory, few cores) so glass and shaders stay off. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(d,n){${theme ? "" : "if(matchMedia('(prefers-color-scheme: dark)').matches)d.classList.add('dark');"}if(matchMedia('(prefers-reduced-motion: reduce)').matches||(n.connection&&n.connection.saveData)||n.deviceMemory<=4||n.hardwareConcurrency<=4)d.setAttribute('data-lite','')})(document.documentElement,navigator)`,
          }}
        />
      </head>
      <body className="flex min-h-full flex-col">
        {/* useSearchParams needs a Suspense boundary of its own. */}
        <Suspense fallback={null}>
          <NavProgress />
        </Suspense>
        <NextIntlClientProvider messages={clientMessages(messages)}>
          {children}
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
