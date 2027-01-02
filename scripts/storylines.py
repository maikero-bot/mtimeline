"""Turns scripts/storylines.json into src/storylines/stories.json, with the facts of every issue.

    python3 scripts/storylines.py comics.sqlite

comics.sqlite is what scripts/comics/extract.py makes. It stops when an issue isn't there.
"""
import json, re, sqlite3, sys
from pathlib import Path

here = Path(__file__).parent
out = here.parent / 'src/storylines/stories.json'
db = sqlite3.connect(sys.argv[1])


def wanted(text):
    """'1-3 5' is 1, 2, 3 and 5. An empty one is a comic without a number."""
    for part in text.split() or ['']:
        a, _, b = part.partition('-')
        yield from map(str, range(int(a), int(b) + 1)) if b else [part]


def books(sid, text):
    have = {}
    for i, number, year, month, sale in db.execute('SELECT id, number, year, month, sale FROM issue WHERE series = ?', [sid]):
        # "26 (406)" has the old numbering after it, and 24.NOW is 24.
        have.setdefault(re.sub(r' \(.*|\.NOW$', '', number), ([i, sid, re.sub(r' \(.*', '', number), year, month], sale))
    for n in wanted(text):
        if n not in have:
            sys.exit(f'series {sid} has no issue "{n}"')
        yield have[n]


def when(found):
    """On sale, or about two months before the cover month where no day is known. A year alone counts as its summer."""
    (i, _, _, year, month), sale = found
    if len(sale or '') == 10:
        return sale
    y, m = divmod(year * 12 + (month or 8) - 1 - 2, 12)
    return f'{y}-{m + 1:02}-15'


result = []
for story in json.loads((here / 'storylines.json').read_text())['stories']:
    parts, series = [], {}
    for chapter in story['chapters']:
        found = []
        for sid, text in chapter['links']:
            # Some days in the source are off. An issue never comes before the one ahead of it in its link.
            day = ''
            for b in books(sid, text):
                day = max(day, when(b))
                found.append((day, b))
        if chapter.get('byDate'):
            found.sort(key=lambda f: f[0])
        found = [b for _, b in found]
        parts.append({'name': chapter['name'], 'books': [b for b, _ in found]})
    for p in parts:
        for b in p['books']:
            series.setdefault(b[1], list(db.execute('SELECT company, name, began FROM series WHERE id = ?', [b[1]]).fetchone()))
    ids = [b[0] for p in parts for b in p['books']]
    assert len(ids) == len(set(ids)), f"{story['id']} has an issue twice"
    result.append({**{k: story[k] for k in ('id', 'name', 'by', 'summary', 'rank') if k in story}, 'series': series, 'parts': parts})
    print(story['id'], len(ids), 'issues,', len(series), 'series')
out.write_text('[\n' + ',\n'.join(json.dumps(s, ensure_ascii=False, separators=(',', ':')) for s in result) + '\n]\n')
