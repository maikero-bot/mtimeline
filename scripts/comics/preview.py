"""Makes a preview of one company's page that works without a server: index.html and its comics in 60 files.

    npm run preview:file && python3 scripts/comics/preview.py marvel /tmp/preview-marvel '{"All DC": "https://..."}'

The last part says where the other pages are, since a preview holds only one. Publish the folder as an artifact.
"""
import json, sys
from collections import defaultdict
from pathlib import Path

FILES = 60
company, out, links = sys.argv[1], Path(sys.argv[2]), sys.argv[3] if len(sys.argv) > 3 else '{}'


def place(key):
    n = 0
    for c in key:
        n = (n * 31 + ord(c)) % 1000003
    return n % FILES


packs = defaultdict(list)
root = Path('data/out')
for p in sorted((root / company).rglob('*.json')):
    key = str(p.relative_to(root))[:-5]
    packs[place(key)].append(f'{json.dumps([key], ensure_ascii=False)[:-1]},{p.read_text()}]')
(out / 'p').mkdir(parents=True, exist_ok=True)
for n, rows in packs.items():
    (out / f'p/{n}.json').write_text('[' + ',\n'.join(rows) + ']')
loader = '''<script>{
const files = new Map()
window.previewPages = LINKS
window.comicsFile = async (key) => {
  let n = 0
  for (const c of key) n = (n * 31 + c.codePointAt(0)) % 1000003
  n %= FILES
  if (!files.has(n)) files.set(n, fetch(`p/${n}.json`).then((r) => { if (!r.ok) throw new Error(r.status); return r.json() }).then((rows) => new Map(rows)))
  files.get(n).catch(() => files.delete(n))
  return (await files.get(n)).get(key)
}
// Start with the comics, as the events are already on the site.
if (!location.hash) try { location.replace('#titles') } catch {}
}</script>'''.replace('LINKS', json.dumps(json.loads(links))).replace('FILES', str(FILES))
page = Path({'marvel': 'preview/index.html', 'dc': 'preview/dc/index.html', 'image': 'preview/image/index.html'}[company]).read_text()
(out / 'index.html').write_text(page.replace('<div id="root">', loader + '<div id="root">', 1))
print(len(packs), 'files,', round(sum(p.stat().st_size for p in (out / 'p').iterdir()) / 1e6, 1), 'MB')
