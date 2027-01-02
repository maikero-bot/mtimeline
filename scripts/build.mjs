// Builds every page into dist/.
import { build } from 'vite'
import { PAGES } from './pages.mjs'

for (const mode of Object.keys(PAGES)) await build({ mode, logLevel: 'warn', build: { chunkSizeWarningLimit: 2000 } })
