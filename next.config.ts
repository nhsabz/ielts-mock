import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    // Custom Writing questions can include a chart image of up to 4 MB.
    serverActions: { bodySizeLimit: "4.5mb" },
  },
  // Playwright runs its own dev server; a separate build folder lets it run next to `pnpm dev`.
  distDir: process.env.E2E_MOCK_AUTH === "1" ? ".next-e2e" : ".next",
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
