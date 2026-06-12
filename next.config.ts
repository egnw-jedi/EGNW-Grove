import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Self-contained server bundle for Azure App Service deploys.
  output: "standalone",
};

export default nextConfig;
