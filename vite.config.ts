import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { readFile } from 'node:fs/promises'
import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'

/** While developing, /data/ comes from the folder that scripts/comics/pack.py writes. The Worker does this on the site. */
const comics: Plugin = {
  name: 'comics',
  configureServer(server) {
    server.middlewares.use('/data', async (req, res) => {
      const path = decodeURIComponent((req.url ?? '').split('?')[0])
      const body = /^\/[\p{L}\p{N}/_-]+\.json$/u.test(path) && (await readFile(`data/out${path}`).catch(() => null))
      res.statusCode = body ? 200 : 404
      res.end(body || '')
    })
  },
}

// One set of components, and a page for each mode. Tests without a mode use the Marvel one.
export default defineConfig(({ mode }) => {
  const page = mode === 'home' || mode === 'dc' || mode === 'image' || mode === 'vertigo' || mode === 'storylines' || mode === 'authors' ? mode : 'marvel'
  const html = { home: 'index.html', marvel: 'marvel/index.html', dc: 'dc/index.html', image: 'image/index.html', vertigo: 'dc/vertigo/index.html', storylines: 'storylines/index.html', authors: 'authors/index.html' }[page]
  return {
    base: './',
    plugins: [react(), tailwindcss(), comics],
    resolve: { alias: { site: fileURLToPath(new URL(`./src/${page === 'home' || page === 'storylines' || page === 'authors' ? 'marvel' : page}/site.ts`, import.meta.url)) } },
    // The home page is built first and clears dist. The others go next to it.
    build: { rollupOptions: { input: html }, emptyOutDir: page === 'home' },
    server: { open: `/${html.replace('index.html', '')}` },
    test: { include: page === 'marvel' ? ['src/*.test.ts', 'src/comics/*.test.ts', 'src/home/*.test.ts', 'src/storylines/*.test.ts', 'src/authors/*.test.ts'] : [`src/${page}/*.test.ts`] },
  }
})
