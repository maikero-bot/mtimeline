"""Makes a preview of the whole site that works without a server: every page, and the comics in 60 files.

    npm run preview:file && python3 scripts/comics/preview.py <folder>

Publish the folder as an artifact. The details of single comics (credits and characters) are left out, to keep it small.
"""
import json, sys
from collections import defaultdict
from pathlib import Path

FILES = 60
out = Path(sys.argv[1])


def place(key):
    n = 0
    for c in key:
        n = (n * 31 + ord(c)) % 1000003
    return n % FILES


packs = defaultdict(list)
root = Path('data/out')
for p in sorted(root.rglob('*.json')):
    key = str(p.relative_to(root))[:-5]
    if key.split('/')[1] != 'issue':
        packs[place(key)].append(f'{json.dumps([key], ensure_ascii=False)[:-1]},{p.read_text()}]')
(out / 'p').mkdir(parents=True, exist_ok=True)
for n, rows in packs.items():
    (out / f'p/{n}.json').write_text('[' + ',\n'.join(rows) + ']')
# A preview has one address, so a link to another page puts that page in place of this one.
loader = '''<script>{
const files = new Map()
window.comicsFile = async (key) => {
  let n = 0
  for (const c of key) n = (n * 31 + c.codePointAt(0)) % 1000003
  n %= FILES
  if (!files.has(n)) files.set(n, fetch(`p/${n}.json`).then((r) => { if (!r.ok) throw new Error(r.status); return r.json() }).then((rows) => new Map(rows)))
  files.get(n).catch(() => files.delete(n))
  return (await files.get(n)).get(key)
}
addEventListener('click', async (ev) => {
  const href = ev.target.closest?.('a')?.getAttribute('href')
  if (!href || /^(#|https?:)/.test(href)) return
  ev.preventDefault()
  ev.stopPropagation()
  const to = new URL(href, 'https://x/AT')
  const html = await (await fetch(`pages/${to.pathname.slice(1).replaceAll('/', '-')}home.txt`)).text()
  history.replaceState(null, '', to.hash || '#')
  document.open()
  document.write(html)
  document.close()
}, true)
}</script>'''.replace('FILES', str(FILES))
(out / 'pages').mkdir(exist_ok=True)
pages = Path('preview')
for p in pages.rglob('index.html'):
    at = '' if p.parent == pages else f'{p.parent.relative_to(pages)}/'
    html = p.read_text().replace('<div id="root">', loader.replace('AT', at) + '<div id="root">', 1)
    (out / 'pages' / f'{at.replace("/", "-")}home.txt').write_text(html)
    if not at:
        (out / 'index.html').write_text(html)
print(len(packs), 'files,', round(sum(p.stat().st_size for p in out.rglob('*') if p.is_file()) / 1e6, 1), 'MB')
