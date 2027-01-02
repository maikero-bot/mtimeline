"""Puts the files that pack.py made into the site's Cloudflare D1 database. Only what changed is sent.

    python3 scripts/comics/upload.py data/out   # needs CLOUDFLARE_API_TOKEN

The live site reads the database at once, without a deploy. The free plan allows 100,000 written rows a day,
and a full upload is about 30,000. If it stops halfway, run it again: it carries on where it was.
"""
import hashlib, json, os, re, sys, time, urllib.error, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

API = 'https://api.cloudflare.com/client/v4'
CONFIG = Path(__file__).parent.parent / 'worker' / 'wrangler.jsonc'
TABLE = 'CREATE TABLE IF NOT EXISTS file (key TEXT PRIMARY KEY, hash TEXT NOT NULL, body TEXT NOT NULL) WITHOUT ROWID'
PUT = 'INSERT INTO file (key, hash, body) VALUES (?, ?, ?) ON CONFLICT (key) DO UPDATE SET hash = excluded.hash, body = excluded.body'
REQUEST_SIZE, REQUEST_FILES = 1_500_000, 200


def call(path, body=None):
    # Behind a proxy that signs in by itself, any token will do.
    token = os.environ.get('CLOUDFLARE_API_TOKEN', 'dummy')
    request = urllib.request.Request(API + path, json.dumps(body).encode() if body is not None else None, {
        'authorization': f'Bearer {token}', 'content-type': 'application/json', 'user-agent': 'comics-upload'})
    for wait in (1, 3, 9, 27, 0):
        try:
            with urllib.request.urlopen(request, timeout=90) as r:
                return json.load(r)['result']
        except urllib.error.HTTPError as e:
            text = e.read().decode(errors='replace')[:500]
            if not wait or (e.code < 500 and e.code != 429):
                sys.exit(f'STOP: Cloudflare said {e.code}: {text}')
            # A busy account is told how long to wait, up to five minutes.
            wait = max(wait, int(e.headers.get('retry-after') or 0))
        except OSError as e:
            if not wait:
                sys.exit(f'STOP: {e}')
        time.sleep(wait)


def groups(files):
    now, size = [], 0
    for key, mark, body in files:
        if now and (size + len(body) > REQUEST_SIZE or len(now) == REQUEST_FILES):
            yield now
            now, size = [], 0
        now.append((key, mark, body))
        size += len(body)
    if now:
        yield now


def main(folder):
    files = []
    for path in sorted(Path(folder).rglob('*.json')):
        body = path.read_text(encoding='utf-8')
        files.append((path.relative_to(folder).with_suffix('').as_posix(), hashlib.sha256(body.encode()).hexdigest()[:16], body))
    # Only the companies in the folder are touched. Others may have been uploaded from another computer.
    here = {key.split('/')[0] for key, *_ in files}
    if not here or any(f'{c}/index' not in {key for key, *_ in files} for c in here):
        sys.exit('STOP: each company in the folder needs its index')

    database = re.search(r'"database_id":\s*"([0-9a-f-]{36})"', CONFIG.read_text())
    if not database:
        sys.exit(f'STOP: {CONFIG} has no database_id yet')
    account = call('/accounts')[0]['id']
    query = lambda body: call(f'/accounts/{account}/d1/database/{database[1]}/query', body)
    query({'sql': TABLE})
    there, last = {}, ''
    while rows := query({'sql': 'SELECT key, hash FROM file WHERE key > ? ORDER BY key LIMIT 10000', 'params': [last]})[0]['results']:
        there.update((r['key'], r['hash']) for r in rows if r['key'].split('/')[0] in here)
        last = rows[-1]['key']
    new = [f for f in files if there.get(f[0]) != f[1]]
    gone = sorted(there.keys() - {f[0] for f in files})
    # Losing many names at once means that something went wrong in a step before this one.
    if len(gone) > 0.1 * len(there) + 50:
        sys.exit(f'STOP: this would remove {len(gone)} of {len(there)} files')
    print(f'{len(new)} to send, {len(gone)} to remove, {len(files) - len(new)} unchanged', flush=True)
    with ThreadPoolExecutor(4) as pool:
        sent = 0
        for n in pool.map(lambda g: query({'batch': [{'sql': PUT, 'params': list(f)} for f in g]}) and len(g), groups(new)):
            sent += n
            if sent % 2000 < n:
                print(f'{sent} sent', flush=True)
    for at in range(0, len(gone), 90):
        part = gone[at:at + 90]
        query({'sql': f'DELETE FROM file WHERE key IN ({", ".join("?" * len(part))})', 'params': part})
    print('done')


if __name__ == '__main__':
    main(sys.argv[1])
