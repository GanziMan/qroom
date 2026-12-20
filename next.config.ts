import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Tailwind 4 runs as a Turbopack CSS loader in this Next.js version (from create-next-app).
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // Native image/PDF libraries must not be bundled.
  serverExternalPackages: ["sharp", "@resvg/resvg-js"],
  // Fonts embedded into sticker/poster PDFs.
  outputFileTracingIncludes: {
    "/api/print/**": ["./assets/fonts/**"],
  },
};

export default nextConfig;
