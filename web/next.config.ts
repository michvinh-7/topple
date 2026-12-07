import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@topple/core"],
  // About and Trust became one page; old links (README, the submission) keep working.
  redirects: async () => ["/about", "/trust"].map((source) => ({ source, destination: "/evidence", permanent: false })),
};

export default nextConfig;
