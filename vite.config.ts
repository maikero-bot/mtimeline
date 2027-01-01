import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vitest/config'

// One set of components, three pages. `--mode dc` and `--mode vertigo` build or test those, anything else the Marvel one.
export default defineConfig(({ mode }) => {
  const page = mode === 'dc' || mode === 'vertigo' ? mode : 'marvel'
  const html = { marvel: 'index.html', dc: 'dc/index.html', vertigo: 'dc/vertigo/index.html' }[page]
  return {
    base: './',
    plugins: [react(), tailwindcss()],
    resolve: { alias: { site: fileURLToPath(new URL(`./src/${page}/site.ts`, import.meta.url)) } },
    // Marvel is built first and clears dist. The others go next to it.
    build: { rollupOptions: { input: html }, emptyOutDir: page === 'marvel' },
    server: { open: page === 'marvel' ? undefined : `/${html.replace('index.html', '')}` },
    test: { include: page === 'marvel' ? ['src/*.test.ts'] : [`src/${page}/*.test.ts`] },
  }
})
