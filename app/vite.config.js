import { statSync } from 'node:fs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

const MEGABYTE = 1024 * 1024;
const READER_FILES = ['./public/model/squarenet.onnx', './node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm'];

const readerBytes = READER_FILES.reduce((total, path) => total + statSync(new URL(path, import.meta.url)).size, 0);

const png = (name, side, purpose) => ({ src: `icons/${name}.png`, sizes: `${side}x${side}`, type: 'image/png', purpose });

export default defineConfig({
  base: './',
  define: { 'import.meta.env.READER_BYTES': JSON.stringify(readerBytes) },
  worker: { format: 'es' },
  optimizeDeps: { exclude: ['onnxruntime-web'] },
  plugins: [react(), VitePWA({
    registerType: 'prompt',
    injectRegister: null,
    includeManifestIcons: false,
    manifest: {
      name: 'Offline Chess Move Finder',
      short_name: 'Move Finder',
      description: 'Reads a chessboard screenshot and shows the best moves. Works without internet.',
      lang: 'en',
      display: 'standalone',
      start_url: './',
      scope: './',
      background_color: '#ffffff',
      theme_color: '#2f5d3a',
      icons: [
        png('icon-192', 192, 'any'),
        png('icon-512', 512, 'any'),
        png('maskable-512', 512, 'maskable'),
        { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml' },
      ],
    },
    workbox: {
      clientsClaim: true,
      globPatterns: ['**/*.{js,mjs,css,html,svg,png,wasm,onnx}'],
      maximumFileSizeToCacheInBytes: 30 * MEGABYTE,
    },
  })],
});
