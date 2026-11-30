import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { INSTAGRAM_URL, SITE_NAME, SITE_URL } from "@/lib/site";
import { Logo } from "@/components/logo";
import { LoginIntro } from "./intro";
import { LensCard } from "./lens-card";
import { LoginBackdrop } from "./login-backdrop";
import { LoginForm } from "./login-form";

// What Google shows for the sign-in page.
export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Login" });
  return {
    title: `${SITE_NAME} | ASH Works`,
    description: t("metaDescription"),
    alternates: {
      canonical: `/${locale}/login`,
      languages: { ar: "/ar/login", en: "/en/login" },
    },
    openGraph: {
      siteName: SITE_NAME,
      title: SITE_NAME,
      description: t("metaDescription"),
      url: `/${locale}/login`,
      images: "/icon-512.png",
    },
  };
}

// Tells Google this site and the Instagram account belong to the same agency.
const organization = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: SITE_NAME,
  alternateName: ["ASH", "ASH Work", "ASH Works", "ASHWORK", "ASHWORKS"],
  url: SITE_URL,
  logo: `${SITE_URL}/icon-512.png`,
  sameAs: [INSTAGRAM_URL],
};

export default async function LoginPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("Login");

  return (
    <main className="relative isolate grid min-h-dvh flex-1 items-center gap-10 overflow-hidden p-5 lg:grid-cols-[minmax(0,1fr)_auto] lg:px-16">
      <script
        type="application/ld+json"
        // A fixed object of our own constants, not user input.
        dangerouslySetInnerHTML={{ __html: JSON.stringify(organization) }}
      />
      <LoginIntro>
        <LoginBackdrop />
        <section className="hidden max-w-xl flex-col gap-7 lg:flex">
          <Logo className="text-lg" />
          <h1 className="text-6xl leading-[1.05] font-medium tracking-tight text-balance">
            {t("headline")}
          </h1>
          <p className="text-muted-foreground max-w-md text-lg">
            {t("tagline")}
          </p>
        </section>
        <LensCard
          className="w-full max-w-sm justify-self-center"
          inner="flex flex-col gap-6 p-7 sm:p-8"
        >
          <Logo className="text-sm lg:hidden" />
          <div className="flex flex-col gap-1">
            <h2 className="text-2xl font-medium">{t("welcome")}</h2>
            <p className="text-muted-foreground text-sm">{t("subtitle")}</p>
          </div>
          <LoginForm />
          {/* The names people search for, visible so search engines trust them. */}
          <p className="text-muted-foreground text-center text-xs">
            {t("brandLine")}
          </p>
        </LensCard>
      </LoginIntro>
    </main>
  );
}
