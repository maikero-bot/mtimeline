// Folds each built page into one HTML file, for previews and Workers that cannot serve assets.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

for (const page of ['index.html', 'marvel/index.html', 'dc/index.html', 'image/index.html', 'dc/vertigo/index.html', 'storylines/index.html', 'authors/index.html']) {
  const read = (p) => readFileSync(join('dist', dirname(page), p), 'utf8')
  let js = ''
  const html = readFileSync(join('dist', page), 'utf8')
    .replace(/<script type="module"[^>]*src="([^"]+)"[^>]*><\/script>/, (_, p) => ((js = read(p)), ''))
    .replace(/<link rel="stylesheet"[^>]*href="(\.[^"]+)"[^>]*>/, (_, p) => `<style>${read(p)}</style>`)
    .replace('</body>', () => `<script type="module">${js.replaceAll('</script', '<\\/script')}</script></body>`)
  mkdirSync(dirname(join('preview', page)), { recursive: true })
  writeFileSync(join('preview', page), html)
}
