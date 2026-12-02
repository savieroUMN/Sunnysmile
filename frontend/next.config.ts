import type { NextConfig } from "next";
const config: NextConfig = {
  transpilePackages: ["@sunnysmile/shared"],
  experimental: { typedRoutes: true },
};
export default config;
