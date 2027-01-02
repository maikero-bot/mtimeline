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

// One set of components, four pages. `--mode dc`, `--mode image` and `--mode vertigo` build or test those, anything else the Marvel one.
export default defineConfig(({ mode }) => {
  const page = mode === 'dc' || mode === 'image' || mode === 'vertigo' ? mode : 'marvel'
  const html = { marvel: 'index.html', dc: 'dc/index.html', image: 'image/index.html', vertigo: 'dc/vertigo/index.html' }[page]
  return {
    base: './',
    plugins: [react(), tailwindcss(), comics],
    resolve: { alias: { site: fileURLToPath(new URL(`./src/${page}/site.ts`, import.meta.url)) } },
    // Marvel is built first and clears dist. The others go next to it.
    build: { rollupOptions: { input: html }, emptyOutDir: page === 'marvel' },
    server: { open: page === 'marvel' ? undefined : `/${html.replace('index.html', '')}` },
    test: { include: page === 'marvel' ? ['src/*.test.ts', 'src/comics/*.test.ts'] : [`src/${page}/*.test.ts`] },
  }
})
