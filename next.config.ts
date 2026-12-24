import type { NextConfig } from 'next';

const isStatic = process.env.BRM_STATIC === '1';
const proxyTarget = (process.env.BRM_SERVER || 'http://127.0.0.1:3010').replace(/\/$/, '');

const nextConfig: NextConfig = {
  allowedDevOrigins: process.env.BRM_TAILSCALE_IP ? [process.env.BRM_TAILSCALE_IP] : [],
  webpack(config, { isServer }) {
    // Los lectores de etiquetas deben estar disponibles al desconectar la red.
    if (!isServer) config.module.rules.push({
      test: /[\\/]music-metadata[\\/]lib[\\/].*\.js$/,
      parser: { dynamicImportMode: 'eager' },
    });
    return config;
  },
  reactStrictMode: true,
  devIndicators: false,
  images: {
    unoptimized: true,
  },
  ...(isStatic
    ? {
        output: 'export',
        distDir: 'out-desktop',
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
