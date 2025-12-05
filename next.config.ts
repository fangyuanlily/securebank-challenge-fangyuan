import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  experimental: {
    // turn off lightningcss to avoid missing darwin-arm64.node error
    useLightningcss: false,
  },
  serverExternalPackages: ["better-sqlite3"],
};

export default nextConfig;
