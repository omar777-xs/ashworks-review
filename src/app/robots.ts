import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

// Search engines may read only the sign-in page; everything else is behind the sign-in anyway.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: ["/$", "/ar/login", "/en/login"],
      disallow: "/",
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
