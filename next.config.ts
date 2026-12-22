import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // PGlite e drivers nativos não podem ser empacotados pelo bundler do servidor.
  serverExternalPackages: ["@electric-sql/pglite", "pg"],
};

export default nextConfig;
