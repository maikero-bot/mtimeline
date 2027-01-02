"""Takes the Marvel, DC and Image comics out of the Grand Comics Database's SQLite download.

    python3 scripts/comics/extract.py 2026-04-15.db comics.sqlite 2026-04-15

The download comes from https://www.comics.org/download/ (free account) or, a little older and with no
account, from the Library of Congress (https://www.loc.gov/item/2018487926/). Takes a few minutes.

What counts as a comic: every issue Marvel, DC or Image published in the US in English, once, whatever number of
covers it had. Collected editions and books are left out, except original graphic novels.
"""
import hashlib, json, re, sqlite3, sys, unicodedata
from collections import Counter, defaultdict
from multiprocessing import Pool
from pathlib import Path

SCHEMA = '''
CREATE TABLE about (key TEXT, value TEXT);
CREATE TABLE series (id INTEGER, company TEXT, name TEXT, began INTEGER, ended INTEGER, format TEXT, imprint TEXT);
CREATE TABLE issue (id INTEGER, company TEXT, series INTEGER, number TEXT, year INTEGER, month INTEGER, sale TEXT, names TEXT);
CREATE TABLE credit (issue INTEGER, who TEXT, name TEXT, part TEXT, again INTEGER);
CREATE TABLE "cast" (issue INTEGER, who TEXT, name TEXT, note TEXT, shown INTEGER, again INTEGER, guess INTEGER);
CREATE TABLE creator (who TEXT, filed TEXT);
'''
US, ENGLISH = 225, 25
COMPANY = {54: 'dc', 78: 'marvel', 709: 'image'}
COVER, STORIES = 6, (13, 19, 21)
ALIAS = 2
# Lines with a name of their own. Other brands are only logos or groups of ordinary books.
IMPRINTS = {'Vertigo', 'WildStorm', 'Epic', 'Marvel Knights', 'Black Label', 'Max Comics', 'CMX', 'Icon', 'Johnny DC', 'Milestone', 'Ultimate',
            'Elseworlds', 'Star Comics', "America's Best Comics", 'New Universe', 'Young Animal', 'Cliffhanger!', 'Tsunami', 'Impact Comics', '2099', 'Helix',
            'Paradox', 'Homage Comics', 'Piranha', 'Malibu', 'Razorline', 'Tangent Comics', 'Focus', 'Shadowline', 'Jinxworld', 'Minx', 'Wonder Comics', 'Zuda Comics', 'Crossgen'}
# The studios and partners that put their own name on Image comics.
IMAGE_LINES = {'Top Cow', 'Skybound', 'Shadowline', 'Giant Generator', 'Ghost Machine', "Joe's Comics", 'Todd McFarlane Productions', 'Desperado', 'Homage Comics', 'El Capitán',
               'Minotaur Press', 'Syzygy Publishing', 'Extreme Studios', 'Mad Ghost', 'Cliffhanger!', 'Gorilla', 'KLC Press', 'Avalon Studios', 'Dream Wave', 'Raw Studios', 'Flypaper Press',
               'Motown Machineworks', 'Millarworld', 'Collider', 'Hyperwerks', 'Ninth Circle', 'Atomeka'}
# Publisher records for what Image and its studios made with others, or under a studio's own name: with Wizard, Harris,
# Dynamic Forces, Tokyopop, Acclaim and Hero Illustrated, then Top Cow, WildStorm, Homage and Extreme.
# 865, 2806, 3088 and 3321 are with Marvel. The name is the line they belong to.
IMAGE_TOO = {819: '', 865: '', 3299: '', 4782: '', 6976: '', 7744: '', 9218: '', 983: 'Top Cow', 3088: '', 3123: 'Top Cow', 3321: 'Top Cow', 15349: 'WildStorm', 864: 'Homage Comics', 2806: 'Extreme Studios'}
# Image's records often leave out what kind of book a series is. These were sorted by hand, by series id.
# First, books of new work that would be taken for collected editions.
IMAGE_NEW = {5164, 10774, 13105, 31540, 30697, 63045, 73595, 78838, 92311, 98682, 110256, 125411, 151937, 161659, 162124, 162574, 163219, 166295, 168279, 168716, 178489, 183193, 189075,
             203376, 204703, 207811}
# Then, collected and second editions that would be taken for comics.
IMAGE_OLD = {42197, 67308, 7243, 76742, 97169, 30348, 51924, 118510, 64942, 72290, 80246, 27481, 29974, 229365, 224381, 181570, 30457, 168529, 133185, 133192, 153283, 229835, 177484, 73675,
             88539, 115525, 105487, 126877, 86837, 115523, 200353, 137367, 160419, 50349}
RENAMED = {'Max Comics': 'MAX', 'Impact Comics': '!mpact', 'Piranha': 'Piranha Press', 'Paradox': 'Paradox Press', 'Epic': 'Epic Comics'}
PARTS = {1: ['Writer'], 2: ['Penciler'], 3: ['Inker'], 4: ['Colorist'], 5: ['Letterer'], 6: ['Editor'], 7: ['Penciler', 'Inker'], 8: ['Penciler', 'Inker', 'Colorist'], 9: ['Painter'],
         10: ['Writer', 'Penciler', 'Inker'], 11: ['Writer', 'Penciler', 'Inker', 'Colorist'], 12: ['Writer', 'Penciler', 'Inker', 'Letterer'],
         13: ['Writer', 'Penciler', 'Inker', 'Colorist', 'Letterer'], 14: ['Penciler', 'Inker', 'Letterer']}
ORDER = ['Writer', 'Penciler', 'Painter', 'Inker', 'Colorist', 'Letterer', 'Editor', 'Cover artist']
TEXT_PARTS = ['Writer', 'Penciler', 'Inker', 'Colorist', 'Letterer', 'Editor']

source = None
keep = None


def connect():
    return sqlite3.connect(f'file:{source}?mode=ro', uri=True)


def scan(job):
    """One slice of a table, read in order, which is far quicker than looking up each row."""
    table, columns, field, where, a, b = job
    at = columns.split(', ').index(field)
    return [r for r in connect().execute(f'SELECT {columns} FROM {table} WHERE id >= ? AND id < ? AND deleted = 0 {where}', [a, b]) if r[at] in keep]


def rows(table, columns, field, wanted, where=''):
    """Rows whose `field` is one of `wanted`."""
    global keep
    keep = wanted
    top = connect().execute(f'SELECT max(id) FROM {table}').fetchone()[0] + 1
    step = top // 32 + 1
    with Pool(4) as pool:
        for part in pool.imap(scan, [(table, columns, field, where, a, a + step) for a in range(0, top, step)]):
            yield from part


def norm(s):
    s = unicodedata.normalize('NFKD', s)
    s = ''.join(c for c in s if not unicodedata.category(c).startswith('M')).lower()
    s = ' '.join(re.split(r'[\W_]+', re.sub(r"['’.]", '', s))).strip()
    return ' '.join({'mr': 'mister', 'dr': 'doctor'}.get(w, w) for w in s.removeprefix('the ').split())


def split(text):
    """Splits on semicolons that aren't inside brackets."""
    out, depth, now = [], 0, ''
    for c in text:
        depth += (c in '[(') - (c in '])')
        if c == ';' and depth <= 0:
            out.append(now)
            now, depth = '', 0
        else:
            now += c
    return [x.strip() for x in out + [now] if x.strip()]


def plain(s):
    """Without notes in round brackets, such as "(villain)"."""
    while True:
        t = re.sub(r'\([^()]*\)', '', s)
        if t == s:
            return re.sub(r'\s+', ' ', s).strip(' ,.;?')
        s = t


def made_up(kind, *parts):
    """An id for a name that the database only has as text."""
    return 't' + hashlib.sha1('|'.join([kind, *map(norm, parts)]).encode()).hexdigest()[:10]


def good_name(s):
    return 1 < len(s) <= 48 and re.match(r"[A-ZÀ-Þ]", s) and not re.match(r'(Un(known|named|identified)|Various|None|Others?|Narrator|Cameos?|Villains?|Introduction)\b', s)


def years_beside(db, wanted, series):
    """A year for each comic without one: that of the comic before it in the series, or after it, or when the series began."""
    runs, out = defaultdict(list), {}
    wanted = set(wanted)
    for i, sid, date in db.execute("SELECT id, series_id, substr(CASE WHEN key_date > '' THEN key_date ELSE on_sale_date END, 1, 4) FROM gcd_issue WHERE deleted = 0 AND variant_of_id IS NULL ORDER BY series_id, sort_code"):
        if sid in wanted:
            runs[sid].append((i, int(date) if (date or '').isdigit() else 0))
    for sid, run in runs.items():
        last = next((y for _, y in run if y), series[sid]['began'])
        for i, y in run:
            last = y or last
            if not y and last:
                out[i] = last
    return out


def main(path, out, as_of):
    global source
    source = path
    db = connect()
    series, imprints = {}, {}
    for sid, name, began, ended, fmt, kind, pub, pid in db.execute(f'''SELECT s.id, s.name, s.year_began, s.year_ended, lower(s.publishing_format), s.publication_type_id, p.name, p.id
            FROM gcd_series s JOIN gcd_publisher p ON p.id = s.publisher_id WHERE s.deleted = 0 AND s.country_id = ? AND s.language_id = ? AND s.is_comics_publication = 1
            AND (p.id IN ({', '.join(map(str, [*COMPANY, *IMAGE_TOO]))}) OR p.name LIKE 'Marvel;%' OR p.name LIKE '%; Marvel' OR p.name LIKE 'DC;%' OR p.name LIKE '%; DC')''', [US, ENGLISH]):
        if sid in IMAGE_OLD or sid not in IMAGE_NEW and ('collected' in fmt or (kind == 1 and 'graphic novel' not in fmt) or 'graphic novel' in fmt and 'reprint' in fmt):
            continue
        houses = [c for c, n in (('marvel', 'Marvel'), ('dc', 'DC')) if n in [x.strip() for x in pub.split(';')]] + ['image'] * (pid == 709 or pid in IMAGE_TOO)
        series[sid] = {'companies': houses, 'name': re.sub(r'\s*\[.*\]$', '', name) or name, 'began': began, 'ended': ended, 'format': fmt, 'line': IMAGE_TOO.get(pid)}

    issues, first_of, twice = {}, {}, set()
    undated = placed = 0
    beside = years_beside(db, [s for s, x in series.items() if x['companies'] == ['image']], series)
    for i, number, sid, key_date, sale, title in db.execute('SELECT id, number, series_id, key_date, on_sale_date, title FROM gcd_issue WHERE deleted = 0 AND variant_of_id IS NULL'):
        if sid not in series:
            continue
        year, month = (int(x) if x.isdigit() else 0 for x in ((key_date or '') + '--').split('-')[:2])
        if not year and re.match(r'\d{4}', sale or ''):
            year = int(sale[:4])
        if not year and 'one-shot' in series[sid]['format']:
            year = series[sid]['began']
        if not year and i in beside:
            year, month = beside[i], 0
            placed += 1
        # One comic from 1997 is down as 1987.
        if series[sid]['companies'] == ['image'] and year < (series[sid]['began'] or 0):
            year = series[sid]['began']
        if not year:
            undated += 1
            continue
        number = '' if number in ('[nn]', 'nn') else number.strip('[]') if re.fullmatch(r'\[[^\[\]]+\]', number) else re.sub(r' *\[.*\]$', '', number)
        month = month if 1 <= month <= 12 else 0
        # Some comics with several covers are listed as "1 [Cover A]", "1 [Cover B]". They are one comic, and share a record.
        same = (sid, number, year, month)
        if number and same in first_of:
            issues[i] = issues[first_of[same]]
            twice.add(i)
            continue
        first_of[same] = i
        issues[i] = {'series': sid, 'number': number, 'year': year, 'month': month, 'sale': re.sub(r'(-00)+$', '', sale or ''), 'title': title or '', 'names': [], 'cast': {}, 'credits': defaultdict(dict)}
    print(len(issues) - len(twice), 'comics;', undated, 'left out with no year;', placed, 'Image comics put in the year of their neighbours')

    brand = defaultdict(set)
    for emblem, name, parent in db.execute('SELECT e.brand_id, g.name, g.parent_id FROM gcd_brand_emblem_group e JOIN gcd_brand_group g ON g.id = e.brandgroup_id WHERE g.parent_id IS NOT NULL'):
        if name in (IMPRINTS if parent in (54, 78) else IMAGE_LINES):
            brand[emblem].add((parent in (54, 78), RENAMED.get(name, name)))
    votes = defaultdict(Counter)
    size = Counter(x['series'] for x in issues.values())
    for i, emblem in db.execute('SELECT issue_id, brand_id FROM gcd_issue_brand_emblem'):
        if i in issues:
            ours = series[issues[i]['series']]['companies'] != ['image']
            votes[issues[i]['series']].update(line for big_two, line in sorted(brand.get(emblem, ())) if big_two == ours)
    # A series belongs to a line that is on at least half of its issues.
    imprints = {s: v.most_common(1)[0][0] for s, v in votes.items() if v and v.most_common(1)[0][1] * 2 >= size[s]}

    stories = {}
    for r in rows('gcd_story', 'id, issue_id, type_id, sequence_number, title, title_inferred, characters, script, pencils, inks, colors, letters, editing', 'issue_id', issues.keys(), f'AND type_id IN ({COVER}, {", ".join(map(str, STORIES))})'):
        stories[r[0]] = r[1:]
    print(len(stories), 'stories and covers')
    # A story first printed in another comic on this list counts as an appearance there, not here.
    again = {t for t, o in db.execute('SELECT target_id, origin_id FROM gcd_reprint WHERE target_id IS NOT NULL AND origin_id IS NOT NULL') if t in stories and o in stories and stories[o][0] != stories[t][0]}

    # The official name can be in another script, such as 大友克洋. Katsuhiro Otomo is then the first name in Latin letters.
    latin = {}
    for who, name, filed in db.execute('SELECT creator_id, name, sort_name FROM gcd_creator_name_detail WHERE deleted = 0 ORDER BY id DESC'):
        if re.search('[A-Za-z]', name):
            latin[who] = name, filed
    creators = {who: (name, filed) if re.search('[A-Za-z]', name) else latin.get(who, (name, filed))
                for who, name, filed in db.execute('SELECT id, gcd_official_name, sort_name FROM gcd_creator WHERE deleted = 0')}
    creator_of = {r[0]: r[1] for r in db.execute('SELECT id, creator_id FROM gcd_creator_name_detail')}
    by_name = defaultdict(Counter)
    def credit(i, who, name, parts, again=False):
        # Work that is only in the comic as a reprint is marked.
        for p in parts:
            has = issues[i]['credits'][p]
            known = has.get(str(who))
            has[str(who)] = (known[0], known[1] and again) if known else (name, again)
    for _, sid, cid, kind in rows('gcd_story_credit', 'id, story_id, creator_id, credit_type_id', 'story_id', stories.keys()):
        who = creator_of.get(cid)
        if who in creators:
            name = creators[who][0]
            by_name[norm(name)][who] += 1
            cover = stories[sid][1] == COVER
            credit(stories[sid][0], who, name, ['Cover artist'] if cover and kind not in (4, 5, 6) else [] if cover else PARTS.get(kind, []), sid in again)
    for _, i, cid, kind in rows('gcd_issue_credit', 'id, issue_id, creator_id, credit_type_id', 'issue_id', issues.keys()):
        who = creator_of.get(cid)
        if who in creators:
            by_name[norm(creators[who][0])][who] += 1
            credit(i, who, creators[who][0], PARTS.get(kind, []))

    people = {r[0]: r[1:] for r in db.execute('SELECT c.id, c.name, c.disambiguation, u.name, u.designation FROM gcd_character c LEFT JOIN gcd_universe u ON u.id = c.universe_id WHERE c.deleted = 0')}
    person_of = {r[0]: r[1] for r in db.execute('SELECT id, character_id FROM gcd_character_name_detail')}
    real = defaultdict(set)
    for a, b in db.execute('SELECT from_character_id, to_character_id FROM gcd_character_relation WHERE relation_type_id = ?', [ALIAS]):
        real[a].add(b)
    groups = {norm(r[0]) for r in db.execute('SELECT name FROM gcd_group WHERE language_id = ?', [ENGLISH])}
    linked = {c: defaultdict(Counter) for c in COMPANY.values()}
    in_year = {c: defaultdict(Counter) for c in COMPANY.values()}
    def appears(i, who, name, note, again, guess=False):
        seen = issues[i]['cast'].get(who)
        issues[i]['cast'][who] = (name, note, again and (seen is None or seen[2]), guess and (seen is None or seen[3]))
    def note_of(who):
        _, note, universe, designation = people[who]
        place = universe if universe and universe != 'mainstream' else designation
        return ', '.join(x for x in (note, place if place and norm(place) not in norm(note) else '') if x)
    for _, sid, cid in rows('gcd_story_character', 'id, story_id, character_id', 'story_id', stories.keys()):
        who = person_of.get(cid)
        i, kind = stories[sid][:2]
        if who in people and kind != COVER:
            appears(i, str(who), people[who][0], note_of(who), sid in again)
            for c in series[issues[i]['series']]['companies']:
                linked[c][norm(people[who][0])][who] += 1
                in_year[c][norm(people[who][0]), issues[i]['year']][who] += 1
    for i in issues.values():
        # "Spider-Man" and "Peter Parker" are both listed when he wears the suit. Show the pair once.
        i['hidden'] = {str(b) for a in i['cast'] if a.isdigit() for b in real[int(a)]} & i['cast'].keys()

    # Older records name people only in a line of text, next to the linked ones.
    def match(company, year, name, who_is):
        """The linked character that a name in a text means, and if that is a guess. Nobody when it isn't clear."""
        found = linked[company].get(norm(name))
        if not found:
            return None, False
        if who_is:
            asked = norm(who_is).split()
            notes = [(w, norm(people[w][1]).split()) for w, _ in found.most_common()]
            fit = [w for w, has in notes if asked and set(asked) <= set(has)]
            if not fit and asked and len(asked[0]) > 3:
                near = [w for w, has in notes if asked[0] in has]
                fit = near if len(near) == 1 else []
            return (fit[0], False) if fit else (None, False)
        if len(found) == 1:
            return next(iter(found)), False
        # Several characters have had this name. Take the one who had it in nearly all comics of those years.
        near = Counter()
        for y in range(year - 3, year + 4):
            near.update(in_year[company].get((norm(name), y), {}))
        if not near:
            return None, False
        who, n = near.most_common(1)[0]
        clear = n >= 10 and n >= 0.95 * near.total() and 'unspecified' not in people[who][1]
        return (who, True) if clear else (None, False)
    def read(company, year, text, depth=0):
        for part in split(text.replace('\n', ' ')):
            m = re.match(r'^([^\[]+)\[(.*)\][^\]]*$', part)
            name = plain(m[1] if m else part.split('[')[0])
            inner = m[2] if m else ''
            name = re.sub(r'^[A-Z]{4,}: *', '', name)
            first = plain(re.split(r'[;\[]', re.sub(r'^also as\s+', '', inner))[0])
            if inner and depth < 3 and (norm(name) in groups or '[' in inner or inner.count(';') > 1) and not match(company, year, name, first)[0]:
                yield from read(company, year, inner, depth + 1)
            elif good_name(name) and norm(name) not in groups:
                yield name, first
    from_text = Counter()
    for sid, (i, kind, _, title, inferred, characters, *texts) in stories.items():
        if kind == COVER:
            continue
        if title and not inferred and title not in issues[i]['names'] and len(issues[i]['names']) < 12:
            issues[i]['names'].append(title)
        if (characters or '').strip():
            company = series[issues[i]['series']]['companies'][0]
            for name, first in read(company, issues[i]['year'], characters):
                who, guess = match(company, issues[i]['year'], name, first)
                from_text['guess' if guess else 'known' if who else 'text only'] += 1
                if who:
                    appears(i, str(who), people[who][0], note_of(who), sid in again, guess)
                else:
                    first = first if good_name(first or '') else ''
                    appears(i, made_up('character', name, first), name, first, sid in again)
        for part, text in zip(TEXT_PARTS, texts):
            for name in split(text or ''):
                name = plain(re.sub(r'\[.*?\]', '', name))
                if not good_name(name) or re.search(r'typeset|various|studio', name, re.I):
                    continue
                known = by_name.get(norm(name))
                if known and len(known) == 1:
                    credit(i, next(iter(known)), creators[next(iter(known))][0], [part], sid in again)
                elif not known:
                    credit(i, made_up('creator', name), name, [part], sid in again)
    print('names from text:', dict(from_text))

    for i in twice:
        del issues[i]
    Path(out).unlink(missing_ok=True)
    to = sqlite3.connect(out)
    to.executescript(SCHEMA)
    to.execute("INSERT INTO about VALUES ('asOf', ?)", [as_of])
    to.execute("INSERT INTO about VALUES ('placed image', ?)", [placed])
    used = {x['series'] for x in issues.values()}
    for company in COMPANY.values():
        # A comic by two of them companies is on both their lists, under the same id.
        to.executemany('INSERT INTO series VALUES (?,?,?,?,?,?,?)', [(s, company, x['name'], x['began'], x['ended'], x['format'], imprints.get(s) or x['line'] or None) for s, x in series.items() if s in used and company in x['companies']])
        to.executemany('INSERT INTO issue VALUES (?,?,?,?,?,?,?,?)', [(i, company, x['series'], x['number'], x['year'], x['month'], x['sale'], json.dumps(([x['title']] if x['title'] else []) + [n for n in x['names'] if n != x['title']], ensure_ascii=False))
                                                                  for i, x in issues.items() if company in series[x['series']]['companies']])
    to.executemany('INSERT INTO "cast" VALUES (?,?,?,?,?,?,?)', [(i, w, n, t, w not in x['hidden'], a, g) for i, x in issues.items() for w, (n, t, a, g) in x['cast'].items()])
    to.executemany('INSERT INTO credit VALUES (?,?,?,?,?)', [(i, w, n, p, a) for i, x in issues.items() for p in ORDER for w, (n, a) in x['credits'].get(p, {}).items()])
    credited = {w for x in issues.values() for p in x['credits'].values() for w in p}
    to.executemany('INSERT INTO creator VALUES (?,?)', [(str(w), filed) for w, (_, filed) in creators.items() if str(w) in credited])
    to.commit()


if __name__ == '__main__':
    main(*sys.argv[1:4])
