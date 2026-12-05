import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // question import chunks (~0.8 MB) and material uploads (≤ 4 MB per save); Vercel's own limit is 4.5 MB
  experimental: { serverActions: { bodySizeLimit: "4.5mb" } },
};

export default nextConfig;
