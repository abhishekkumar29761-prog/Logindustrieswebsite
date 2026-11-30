import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    return [
      { source: "/refund_returns", destination: "/refund-policy", permanent: true },
      { source: "/return-and-refund-policy", destination: "/refund-policy", permanent: true },
      { source: "/category/uncategorized", destination: "/products", permanent: true },
    ];
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "kjsajbdkafuvqylpziii.supabase.co",
        pathname: "/storage/v1/object/public/**",
      },
    ],
  },
};

export default nextConfig;
