import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // question import chunks (~0.8 MB) and material uploads (≤ 4 MB per save); Vercel's own limit is 4.5 MB
  experimental: { serverActions: { bodySizeLimit: "4.5mb" } },
  // no page of this app is meant to be framed by another site (clickjacking over login/admin)
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
    ];
  },
};

export default nextConfig;
