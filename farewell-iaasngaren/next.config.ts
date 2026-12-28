import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack: { root: __dirname },
  async redirects() {
    return [{ source: "/kesan-pesan", destination: "/team", permanent: true }];
  },
  devIndicators: false,
};

export default nextConfig;
