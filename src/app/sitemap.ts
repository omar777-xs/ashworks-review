import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

// The only public pages: the sign-in page in both languages.
export default function sitemap(): MetadataRoute.Sitemap {
  return ["ar", "en"].map((locale) => ({
    url: `${SITE_URL}/${locale}/login`,
    changeFrequency: "monthly",
    priority: locale === "ar" ? 1 : 0.8,
  }));
}
