import type { MetadataRoute } from "next";
import { SITE_ORIGIN } from "@/lib/site";

/** Only the public pages are for search engines; the rest needs a sign-in or a private link. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/account", "/analyze", "/api/", "/dashboard", "/experiments", "/ops", "/reports", "/review-demo", "/tenant"] },
    sitemap: `${SITE_ORIGIN}/sitemap.xml`
  };
}
