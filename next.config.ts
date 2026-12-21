import type { NextConfig } from 'next';

const isStatic = process.env.BRM_STATIC === '1';
const proxyTarget = (process.env.BRM_SERVER || 'http://127.0.0.1:3010').replace(/\/$/, '');

const nextConfig: NextConfig = {
  reactStrictMode: true,
  images: {
    unoptimized: true,
  },
  ...(isStatic
    ? {
        output: 'export',
        distDir: 'out-desktop',
        trailingSlash: true,
      }
    : {
        async rewrites() {
          return [
            {
              source: '/api/:path*',
              destination: `${proxyTarget}/api/:path*`,
            },
          ];
        },
      }),
};

export default nextConfig;
