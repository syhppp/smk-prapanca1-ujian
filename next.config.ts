import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // question import sends chunks of up to ~0.8 MB (Vercel's own limit is 4.5 MB)
  experimental: { serverActions: { bodySizeLimit: "2mb" } },
};

export default nextConfig;
