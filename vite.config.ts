import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: '/catz/',
  plugins: [
    VitePWA({
      manifest: false,
      injectRegister: false,
      workbox: {
        cacheId: 'catz',
        clientsClaim: true,
        globPatterns: ['**/*.{html,css,js,webmanifest,webp,png,mp3,txt}'],
      },
    }),
  ],
});
