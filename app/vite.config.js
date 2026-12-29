import { createHash } from 'node:crypto';
import { readFileSync, statSync } from 'node:fs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

const MEGABYTE = 1024 * 1024;
const ONLY_OWN_FILES = [
  "default-src 'none'",
  "script-src 'self' 'wasm-unsafe-eval'",
  "worker-src 'self'",
  "connect-src 'self'",
  "img-src 'self' blob: data:",
  "style-src 'self'",
  "manifest-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');
const READER_FILES = ['./public/model/squarenet.onnx', './node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm'];
const VERSIONED_FILES = ['engine/stockfish-19-lite-single.js', 'engine/stockfish-19-lite-single.wasm', 'model/squarenet.onnx'];

const readerBytes = READER_FILES.reduce((total, path) => total + statSync(new URL(path, import.meta.url)).size, 0);

const versionOf = (path) => createHash('sha256').update(readFileSync(new URL(`./public/${path}`, import.meta.url))).digest('hex').slice(0, 10);

const assetVersions = Object.fromEntries(VERSIONED_FILES.map((path) => [path, versionOf(path)]));

const png = (name, side, purpose) => ({ src: `icons/${name}.png`, sizes: `${side}x${side}`, type: 'image/png', purpose });

const securityRules = () => ({
  name: 'security-rules',
  apply: 'build',
  transformIndexHtml: () => [
    { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: ONLY_OWN_FILES }, injectTo: 'head-prepend' },
    { tag: 'meta', attrs: { name: 'referrer', content: 'no-referrer' }, injectTo: 'head-prepend' },
  ],
});

export default defineConfig({
  base: './',
  define: {
    'import.meta.env.READER_BYTES': JSON.stringify(readerBytes),
    'import.meta.env.ASSET_VERSIONS': JSON.stringify(assetVersions),
  },
  worker: { format: 'es' },
  optimizeDeps: { exclude: ['onnxruntime-web'] },
  plugins: [react(), securityRules(), VitePWA({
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
      globPatterns: ['**/*.{js,mjs,css,html,svg,png,wasm,onnx,txt}'],
      ignoreURLParametersMatching: [/^v$/],
      maximumFileSizeToCacheInBytes: 30 * MEGABYTE,
    },
  })],
});
