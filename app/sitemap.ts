import type { MetadataRoute } from "next";
import { appOrigin } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: `${appOrigin()}/` }];
}
