import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const isDesktop = mode === 'desktop';
  const proxyTarget = process.env.BRM_SERVER || 'http://127.0.0.1:3010';
  return {
    base: isDesktop ? './' : '/',
    plugins: [react()],
    define: {
      __BRM_PROFILE__: JSON.stringify(isDesktop ? 'desktop-local' : 'web'),
    },
    server: {
      port: 5173,
      proxy: {
        '/api': {
          target: proxyTarget,
          changeOrigin: true,
          ws: true,
        },
      },
    },
    build: {
      outDir: isDesktop ? 'dist-desktop' : 'dist',
      emptyOutDir: true,
      target: 'es2022',
    },
  };
});
