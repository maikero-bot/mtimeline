import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vitest/config'

// One set of components, two pages. `--mode dc` builds or tests the DC page, anything else the Marvel one.
export default defineConfig(({ mode }) => {
  const dc = mode === 'dc'
  return {
    base: './',
    plugins: [react(), tailwindcss()],
    resolve: { alias: { site: fileURLToPath(new URL(dc ? './src/dc/site.ts' : './src/marvel/site.ts', import.meta.url)) } },
    // DC goes into dist/dc, next to the Marvel page that was built first.
    build: { rollupOptions: { input: dc ? 'dc/index.html' : 'index.html' }, emptyOutDir: !dc },
    server: { open: dc ? '/dc/' : undefined },
    test: { include: dc ? ['src/dc/*.test.ts'] : ['src/*.test.ts'] },
  }
})
