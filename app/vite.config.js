import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  worker: { format: 'es' },
  optimizeDeps: { exclude: ['onnxruntime-web'] },
  plugins: [react(), VitePWA({
    registerType: 'autoUpdate',
    manifest: { name: 'Offline Chess Move Finder', short_name: 'Move Finder', display: 'standalone', start_url: '/', background_color: '#ffffff', theme_color: '#2f5d3a', icons: [{ src: 'icon.svg', sizes: 'any', type: 'image/svg+xml' }] },
    workbox: {
      globPatterns: ['**/*.{js,mjs,css,html,svg,wasm,onnx}'],
      maximumFileSizeToCacheInBytes: 30 * 1024 * 1024,   // default is 2 MB, too small for the 15 MB runtime
    },
  })],
});
