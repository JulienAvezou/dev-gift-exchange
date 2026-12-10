import type { NextConfig } from "next";
import { imageHosts } from "./lib/media";

const config: NextConfig = {
  poweredByHeader: false,
  images: {
    remotePatterns: Object.entries(imageHosts).map(([hostname, prefix]) => ({
      protocol: "https",
      hostname,
      port: "",
      pathname: prefix + "**",
    })),
    maximumRedirects: 0,
    deviceSizes: [360, 640, 828, 1080, 1200],
    imageSizes: [32, 48, 64, 96, 128, 256],
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
        ],
      },
      ...["/gift/:path*", "/success/:path*", "/api/:path*"].map((source) => ({
        source,
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      })),
    ];
  },
  outputFileTracingIncludes: {
    "/*": ["./supabase/prod-ca-2021.crt"],
  },
};

export default config;
