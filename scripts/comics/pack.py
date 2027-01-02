"""Packs the comics in a small SQLite file into the JSON files that the page reads.

    python3 scripts/comics/pack.py comics.sqlite data/out          # or only some: data/out image

The SQLite file is what extract.py makes: tables series, issue, credit, creator and cast (see SCHEMA there).
Every file is fetched whole, so each holds one thing a reader can ask for:

    marvel/index            comics per month
    marvel/titles           every series
    marvel/writers          everyone who wrote a comic, with how many a year
    marvel/year/1991        every comic of a year
    marvel/find/spi         names with a word that starts with "spi"
    marvel/character/12     lists for 64 neighbouring ids, or 1 where a long list has its own file
    marvel/character/one-9  that file
    marvel/cover/12         first covers for 64 neighbouring series, from covers/marvel.json next to this script
    marvel/issue/12         credits and characters for 64 neighbouring comics

src/comics/data.ts reads them. Keep the two in step.
"""
import json, re, sqlite3, sys, unicodedata, time
from collections import Counter, defaultdict
from pathlib import Path

# In the order of src/pages.ts. A comic by two of them counts for the first in lists of authors.
COMPANIES = ('marvel', 'dc', 'image', 'idw', 'darkhorse', 'boom', 'dynamite', 'titan')
GROUP = 64
OWN_FILE = 250
SHARD = 3
REPRINT = ' (reprint)'


def words(s):
    s = unicodedata.normalize('NFKD', s)
    s = ''.join(c for c in s if not unicodedata.category(c).startswith('M')).lower()
    return [w for w in re.split(r'[\W_]+', re.sub(r"['’.]", '', s)) if w]


def group(key):
    return str(int(key) // GROUP) if key.isdigit() else key[:3]


def kind_of(form, count):
    if re.search('ongoing|on-going', form):
        return 'ongoing'
    if re.search('limited|mini|maxi', form):
        return 'limited'
    if count == 1 or re.search('one-shot|graphic novel', form):
        return 'one'
    return 'ongoing' if count > 12 else 'limited'


def writers(db, company, creators):
    """Everyone with a story that was new in one of these comics, by last name."""
    filed = dict(db.execute('SELECT who, filed FROM creator'))
    elsewhere = defaultdict(list)
    for who, other in db.execute("SELECT DISTINCT c.who, i.company FROM credit c JOIN issue i ON i.id = c.issue WHERE i.company != ? AND c.part = 'Writer' AND NOT c.again ORDER BY i.company DESC", [company]):
        elsewhere[str(who)].append(other)
    # Some comics are by two publishers. Each has them in its list, so the later one says which the page shouldn't count again.
    earlier = COMPANIES[:COMPANIES.index(company)]
    shared = {i for i, in db.execute(f"SELECT a.id FROM issue a JOIN issue b ON a.id = b.id WHERE a.company = ? AND b.company IN ({', '.join('?' * len(earlier))})", [company, *earlier])}
    out = []
    for key, e in creators.items():
        mine = [b for b in e['books'] if 'Writer' in b[5].split(', ')]
        if mine:
            by_year = sorted(Counter(b[3] for b in mine).items())
            out.append([key, e['name'], filed.get(key) or last_first(e['name']), len(mine), len({b[1] for b in mine}), by_year, elsewhere.get(key, [])])
            twice = [b for b in mine if b[0] in shared]
            if twice:
                out[-1].append([len({b[1] for b in twice}), sorted(Counter(b[3] for b in twice).items())])
    return sorted(out, key=lambda w: (words(w[2]), w[0]))


def last_first(name):
    first, _, last = name.rpartition(' ')
    return f'{last}, {first}' if first else last


def pack(db, company, write):
    series = {r[0]: [r[1], r[2] or 0] + ([r[3]] if r[3] else []) for r in db.execute('SELECT id, name, began, imprint FROM series WHERE company = ?', [company])}
    books, extra = {}, {}
    for i, sid, number, year, month, sale, names in db.execute('SELECT id, series, number, year, month, sale, names FROM issue WHERE company = ? ORDER BY year, month, id', [company]):
        books[i] = [i, sid, number, year, month]
        extra[i] = {'names': json.loads(names or '[]'), 'sale': sale or '', 'credits': defaultdict(list), 'cast': []}

    people = {k: {} for k in ('character', 'creator', 'title')}
    def add(kind, key, name, note, book):
        e = people[kind].setdefault(str(key), {'name': name, 'note': note or '', 'series': {}, 'books': []})
        e['books'].append(book)
        e['series'][book[1]] = series[book[1]]

    # A name found in one comic only, and only as text, has no page of its own.
    times = Counter(w for w, in db.execute("SELECT who FROM \"cast\" WHERE who LIKE 't%'"))
    guesses = Counter()
    for i, key, name, note, shown, again, guess in db.execute('SELECT issue, who, name, note, shown, again, guess FROM "cast" ORDER BY rowid'):
        if i not in books:
            continue
        own = key[0] != 't' or times[key] > 1
        if shown:
            # An entity may have only reprints here, and then no page either.
            extra[i]['cast'].append([key if own else '', name + (f' ({note})' if note else '')])
        if own and not again:
            add('character', key, name, note, books[i])
            guesses[key] += guess
    for key, n in guesses.items():
        if n:
            people['character'][key]['guesses'] = n
    # A bare "Captain Marvel" next to five known ones needs a word of its own.
    shared = Counter(' '.join(words(e['name'])) for e in people['character'].values())
    for key, e in people['character'].items():
        if key[0] == 't' and not e['note'] and shared[' '.join(words(e['name']))] > 1:
            e['note'] = 'not said which one'
    for x in extra.values():
        x['cast'] = [[k if k in people['character'] else '', n] for k, n in x['cast']]
    parts = defaultdict(dict)
    for i, key, name, part, again in db.execute('SELECT issue, who, name, part, again FROM credit ORDER BY rowid'):
        if i in books:
            extra[i]['credits'][part].append([str(key), name])
            parts[(i, str(key))].setdefault('name', name)
            parts[(i, str(key))].setdefault('parts', []).append(part + REPRINT * again)
    for (i, key), p in parts.items():
        add('creator', key, p['name'], '', books[i] + [', '.join(p['parts'])])
    for b in books.values():
        name, began, *imprint = series[b[1]]
        add('title', b[1], name, ', '.join([str(began)] * bool(began) + imprint), b)

    write(f'{company}/writers', writers(db, company, people['creator']))

    write(f'{company}/titles', sorted(
        ([sid, name, e['books'][0][3], e['books'][0][4], e['books'][-1][3], e['books'][-1][4], len(e['books']), kind_of(form, len(e['books'])), imprint or '']
         for sid, name, form, imprint in db.execute('SELECT id, name, format, imprint FROM series WHERE company = ?', [company])
         for e in [people['title'][str(sid)]]), key=lambda t: (t[2], t[3], t[1])))

    found = Path(__file__).parent / 'covers' / f'{company}.json'
    covers = defaultdict(dict)
    for sid, cover in (json.loads(found.read_text()) if found.exists() else {}).items():
        if sid in people['title']:
            covers[group(sid)][sid] = cover
    for g, cs in covers.items():
        write(f'{company}/cover/{g}', cs)

    years = defaultdict(lambda: {'months': [0] * 13, 'cast': 0})
    shelf = defaultdict(lambda: {'series': {}, 'books': []})
    for b in books.values():
        y = years[b[3]]
        y['months'][(b[4] or 13) - 1] += 1
        y['cast'] += bool(extra[b[0]]['cast'])
        shelf[b[3]]['books'].append(b)
        shelf[b[3]]['series'][b[1]] = series[b[1]]
    about = dict(db.execute('SELECT key, value FROM about'))
    write(f'{company}/index', {'asOf': about['asOf'], 'made': int(time.time()), **({'placed': about[f'placed {company}']} if about.get(f'placed {company}') else {}), **({'metron': about['metron']} if 'metron' in about else {}), 'years': {y: years[y] for y in sorted(years)}})
    for y, s in shelf.items():
        s['books'].sort(key=lambda b: (b[4] or 13, words(series[b[1]][0]), b[1], b[0]))
        write(f'{company}/year/{y}', s)

    finds = defaultdict(list)
    for kind, every in people.items():
        groups = defaultdict(dict)
        for key, e in every.items():
            e['books'].sort(key=lambda b: (b[3], b[4] or 13, b[0]))
            if len(e['books']) > OWN_FILE:
                write(f'{company}/{kind}/one-{key}', e)
                groups[group(key)][key] = 1
            else:
                groups[group(key)][key] = e
            ys = [b[3] for b in e['books']]
            hit = [kind, key, e['name'], e['note'], len(ys), min(ys), max(ys)]
            for shard in {w[:SHARD] for w in words(f"{e['name']} {e['note'] if kind != 'title' else re.sub(r'[0-9]{4}', '', e['note'])}")}:
                finds[shard].append(hit)
        for g, es in groups.items():
            write(f'{company}/{kind}/{g}', es)
    for shard, hits in finds.items():
        write(f'{company}/find/{shard}', sorted(hits, key=lambda h: -h[4]))
    groups = defaultdict(dict)
    for i, x in extra.items():
        groups[i // GROUP][i] = {**x, 'credits': list(x['credits'].items())}
    for g, es in groups.items():
        write(f'{company}/issue/{g}', es)
    return len(books)


if __name__ == '__main__':
    source, out = sys.argv[1], Path(sys.argv[2])
    files = [0, 0]
    def write(key, data):
        p = out / f'{key}.json'
        p.parent.mkdir(parents=True, exist_ok=True)
        text = json.dumps(data, ensure_ascii=False, separators=(',', ':'))
        p.write_text(text)
        files[0] += 1
        files[1] += len(text.encode())
    db = sqlite3.connect(source)
    for company in sys.argv[3:] or COMPANIES:
        print(company, pack(db, company, write), 'comics')
    print(files[0], 'files,', round(files[1] / 1e6, 1), 'MB')
