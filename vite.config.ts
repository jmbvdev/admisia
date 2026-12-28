import { copyFileSync, mkdirSync } from 'node:fs'
import { basename } from 'node:path'
import { localAI } from './server/inference.ts'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Use same-origin workers and WASM, including when assets are served by Netlify.
function prepareBrowserRuntime() {
  const target = 'public/inference'
  mkdirSync(target, { recursive: true })
  for (const asset of [
    'tesseract.js/dist/worker.min.js',
    ...['', 'simd-', 'relaxedsimd-'].map(
      (prefix) => 'tesseract.js-core/tesseract-core-' + prefix + 'lstm.wasm.js',
    ),
    ...['spa', 'eng'].map(
      (lang) =>
        '@tesseract.js-data/' +
        lang +
        '/4.0.0_best_int/' +
        lang +
        '.traineddata.gz',
    ),
    ...['mjs', 'wasm'].map(
      (ext) =>
        '@huggingface/transformers/dist/ort-wasm-simd-threaded.jsep.' + ext,
    ),
  ])
    copyFileSync('node_modules/' + asset, target + '/' + basename(asset))
}

export default defineConfig(({ mode }) => {
  if (mode !== 'test') prepareBrowserRuntime()
  return {
    plugins: [react(), mode !== 'web' && localAI],
    preview: {
      headers: {
        'Cross-Origin-Opener-Policy': 'same-origin',
        'Cross-Origin-Embedder-Policy': 'require-corp',
      },
    },
    worker: { format: 'es' },
  }
})
