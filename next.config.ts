import type { NextConfig } from "next";

const nextConfig = {
  output: "standalone",
  reactStrictMode: true,
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "images.unsplash.com" },
      { protocol: "https", hostname: "**.steamstatic.com" },
      { protocol: "https", hostname: "**.steamusercontent.com" },
    ],
  },
} satisfies NextConfig;

export default nextConfig;
