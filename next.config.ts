import path from "node:path";
import { fileURLToPath } from "node:url";
import type { NextConfig } from "next";

const rootDir = path.dirname(fileURLToPath(import.meta.url));
/** Local stub — Machine Dreams never uses Base Account / @x402. */
const baseOrgAccountStub = path.join(rootDir, "lib/stubs/base-org-account");

const nextConfig: NextConfig = {
  images: {
    // Default is 75 only. 90 must be listed or the detail image is rejected.
    // 40 and 60 still resolve to 75, so the grids stay as they are.
    qualities: [75, 90],
    remotePatterns: [
      {
        protocol: "https",
        hostname: "api.normies.art",
      },
      {
        protocol: "https",
        hostname: "replicate.delivery",
      },
      {
        protocol: "https",
        hostname: "**.replicate.delivery",
      },
      {
        protocol: "https",
        hostname: "*.public.blob.vercel-storage.com",
      },
    ],
  },
  async headers() {
    return [
      {
        source: "/murals/admin",
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
      {
        source: "/murals/admin/:path*",
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
      {
        source: "/murals/lab",
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
      {
        source: "/murals/lab/:path*",
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
    ];
  },
  // next dev (Turbopack) — force stub even when thirdweb nests real @base-org/account
  turbopack: {
    resolveAlias: {
      "@base-org/account": "./lib/stubs/base-org-account",
    },
  },
  // next build / Vercel production — webpack resolves nested deps unless aliased
  webpack: (config) => {
    config.resolve.alias = {
      ...config.resolve.alias,
      "@base-org/account": baseOrgAccountStub,
    };
    return config;
  },
};

export default nextConfig;
