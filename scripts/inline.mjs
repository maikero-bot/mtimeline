// Folds the built site into one HTML file, for previews that cannot serve assets.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
let html = readFileSync('dist/index.html', 'utf8')
const read = (p) => readFileSync('dist/' + p.replace(/^\.\//, ''), 'utf8')
let js = ''
html = html.replace(/<script type="module"[^>]*src="([^"]+)"[^>]*><\/script>/, (_, p) => ((js = read(p)), ''))
html = html.replace(/<link rel="stylesheet"[^>]*href="(\.\/[^"]+)"[^>]*>/, (_, p) => `<style>${read(p)}</style>`)
html = html.replace('</body>', () => `<script type="module">${js.replaceAll('</script', '<\\/script')}</script></body>`)
mkdirSync('preview', { recursive: true })
writeFileSync('preview/index.html', html)
