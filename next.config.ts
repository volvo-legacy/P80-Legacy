import type { NextConfig } from "next";

const isMac = process.platform === "darwin";
const isVercel = Boolean(process.env.VERCEL);

const nextConfig: NextConfig = {
  /* .nosync voorkomt dat macOS iCloud Drive (in Documents/Desktop) build-bestanden lockt of leegmaakt */
  ...(isMac && !isVercel ? { distDir: ".next.nosync" } : {}),
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    turbopackFileSystemCacheForDev: false,
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
      {
        protocol: "https",
        hostname: "**",
      },
      {
        protocol: "http",
        hostname: "**",
      },
    ],
  },
};

export default nextConfig;
