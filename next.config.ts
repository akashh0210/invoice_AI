import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Keep react-pdf (Node-native deps + font fs reads) out of the bundler.
  serverExternalPackages: ["@react-pdf/renderer"],
  // Ensure the bundled fonts ship with the PDF route on Vercel.
  outputFileTracingIncludes: {
    "/api/invoices/[id]/pdf": ["./assets/fonts/**"],
  },
};

export default nextConfig;
