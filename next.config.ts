import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Native image/PDF libraries must not be bundled.
  serverExternalPackages: ["sharp", "@resvg/resvg-js"],
  // Fonts embedded into sticker/poster PDFs.
  outputFileTracingIncludes: {
    "/api/print/**": ["./public/fonts/**"],
  },
};

export default nextConfig;
