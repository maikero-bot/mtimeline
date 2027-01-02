"""Adds comics that are newer than the Grand Comics Database copy, from Metron, to what extract.py made.

    python3 scripts/comics/metron.py comics.sqlite metron-issues.json [day]

Run it between extract.py and pack.py, on a fresh copy each time. Metron's data (https://metron.cloud) is under
CC BY-SA 4.0 and has to be credited. Only comics on sale by the given day (today) are added.

Both databases give most things an id of their own, so names are matched here. Metron tells people who share a
name apart with a word in brackets, and a bare name is the best known one.
"""
import json, re, sqlite3, sys
from collections import Counter, defaultdict
from datetime import date
from extract import COMPANY, made_up, norm

OWN = 50_000_000  # Added to Metron's ids, far above those of the Grand Comics Database.
BOOKS = re.compile('paperback|hardcover|omnibus|digital|collection', re.I)
REPRINT = re.compile(r'facsimile|true believers', re.I)
FORMAT = {'Single Issue': 'ongoing series', 'Ongoing Series': 'ongoing series', 'Annual': 'ongoing series', 'Limited Series': 'limited series', 'One-Shot': 'one-shot', 'Graphic Novel': 'graphic novel'}
IMPRINT = {'Vertigo Comics': 'Vertigo', 'DC Black Label': 'Black Label', 'Milestone Media': 'Milestone', 'Ultimate Comics': 'Ultimate', 'Top Cow': 'Top Cow', 'Archaia': 'Archaia', 'KaBOOM!': 'KaBOOM!', 'Hard Case Crime': 'Hard Case Crime', 'Top Shelf Productions': 'Top Shelf', 'IDW Dark': 'IDW Dark', 'Ghost Machine': 'Ghost Machine'}
PART = {'Writer': ['Writer'], 'Script': ['Writer'], 'Story': ['Writer'], 'Plot': ['Writer'], 'Artist': ['Penciler', 'Inker'], 'Penciller': ['Penciler'], 'Breakdowns': ['Penciler'],
        'Layouts': ['Penciler'], 'Illustrator': ['Penciler', 'Inker'], 'Painter': ['Painter'], 'Inker': ['Inker'], 'Finishes': ['Inker'], 'Embellisher': ['Inker'], 'Colorist': ['Colorist'],
        'Letterer': ['Letterer'], 'Editor': ['Editor'], 'Senior Editor': ['Editor'], 'Cover': ['Cover artist']}
NO_HINT = {'marvel', 'dc', 'image', 'comics', 'earth', 'of', 'the'}


class People:
    """The characters or creators of one company, to find the one that a name in Metron means."""

    def __init__(self, rows):
        self.about, self.uses = {}, Counter()
        self.named, self.noted = defaultdict(set), defaultdict(set)
        for who, name, note, n in rows:
            self.about[who] = (name, note or '')
            self.uses[who] = n
            self.named[norm(name)].add(who)
            if note:
                self.noted[norm(re.split('[,;]', note)[0])].add(who)
        self.votes = defaultdict(Counter)

    def find(self, key, text, learn=True):
        m = re.match(r'^(.*?)\s*\((.*)\)$', text)
        name, hint = (m[1], m[2]) if m else (text, '')
        told = [w for w in norm(hint).split() if w not in NO_HINT]
        pool = self.named.get(norm(name), set())
        votes = Counter({w: n for w, n in self.votes[key].items() if learn})
        if votes:
            who, n = votes.most_common(1)[0]
            if n >= 2 and n >= 0.7 * votes.total():
                return who
        if told:
            fit = [w for w in pool if set(told) & set(norm(self.about[w][1]).split())]
            return self.best(fit)
        alias = self.noted.get(norm(name), set())
        # "Carol Danvers" is Captain Marvel's own name. The costume wins when it is listed more.
        if alias and max(map(self.uses.__getitem__, alias)) > 2 * max([self.uses[w] for w in pool], default=0):
            pool = alias
        return self.best(pool)

    def best(self, pool):
        pool = [w for w in pool if 'unspecified' not in self.about[w][1]]
        # Those with a "t" are names that the older data couldn't place either.
        pool = [w for w in pool if w[0] != 't'] or list(pool)
        if len(pool) == 1:
            return pool[0]
        total = sum(self.uses[w] for w in pool)
        # The id settles a tie, so that every run gives the same answer.
        who = max(pool, key=lambda w: (self.uses[w], w), default=None)
        return who if total and 2 * self.uses[who] >= total else None


def month_of(i):
    y, m = (int(x) for x in i['cover'].split('-')[:2])
    return y, m


def main(path, source, day):
    db = sqlite3.connect(path)
    data = json.load(open(source))
    if db.execute("SELECT 1 FROM about WHERE key = 'metron'").fetchone():
        sys.exit('STOP: this file already has the comics from Metron')
    issues = [i for i in data['issues'] if i['cover'] and i['sale'] and i['sale'] <= day and i['series']['language'] == 'en' and not BOOKS.search(i['series']['type'])]

    known, slot, by_name = {}, {}, defaultdict(list)
    for i, company, series, number in db.execute('SELECT id, company, series, number FROM issue'):
        known[company, i] = series
        slot[company, series, number] = i
    for s, company, name, began in db.execute('SELECT id, company, name, began FROM series'):
        by_name[company, norm(name)].append((s, began))
    # A series is the one that its comics are in, or else one of the same name from the same year.
    votes = defaultdict(Counter)
    for i in issues:
        if (i['company'], i['gcd']) in known:
            votes[i['company'], i['series']['id']][known[i['company'], i['gcd']]] += 1
    series_of = {}
    for i in issues:
        key = i['company'], i['series']['id']
        if key not in series_of:
            near = [s for s, began in by_name[i['company'], norm(i['series']['name'])] if began and abs(began - i['series']['began']) <= 1]
            if len(near) > 1:
                # Savage Dragon had a short series in 1992 and the long one from 1993.
                near = [s for s, began in by_name[i['company'], norm(i['series']['name'])] if began == i['series']['began']]
            series_of[key] = votes[key].most_common(1)[0][0] if votes[key] else near[0] if len(near) == 1 else None
    same = {}
    for i in issues:
        key = i['company'], i['series']['id']
        if (i['company'], i['gcd']) in known:
            same[i['id']] = i['gcd']
        elif series_of[key] and (i['company'], series_of[key], i['number']) in slot:
            same[i['id']] = slot[i['company'], series_of[key], i['number']]

    has_cast = {r[0] for r in db.execute('SELECT DISTINCT issue FROM "cast"')}
    has_credit = {r[0] for r in db.execute('SELECT DISTINCT issue FROM credit')}
    cast, makers = {}, People(db.execute('SELECT who, min(name), \'\', count(DISTINCT issue) FROM credit GROUP BY who').fetchall())
    for company in COMPANY.values():
        cast[company] = People(db.execute('''SELECT c.who, c.name, c.note, sum(c.shown AND NOT c.again) FROM "cast" c JOIN issue i ON i.id = c.issue
            WHERE i.company = ? GROUP BY c.who''', [company]).fetchall())
    there, made = defaultdict(set), defaultdict(set)
    both = set(same.values())
    for i, who, shown in db.execute('SELECT issue, who, shown FROM "cast"'):
        if i in both and shown:
            there[i].add(who)
    for i, who in db.execute('SELECT issue, who FROM credit'):
        if i in both:
            made[i].add(who)
    # Comics that both have teach who is who.
    def learn(people, key, text, present):
        name = norm(re.sub(r'\s*\(.*\)$', '', text))
        fit = [w for w in present if name in (norm(people.about[w][0]), norm(re.split('[,;]', people.about[w][1])[0]))]
        if len(fit) == 1:
            people.votes[key][fit[0]] += 1
    for i in issues:
        if i['id'] in same:
            for key, text in i['characters']:
                learn(cast[i['company']], key, text, there[same[i['id']]])
            for _, text, _ in i['credits']:
                learn(makers, text, text, made[same[i['id']]])

    # How well the names alone do, on comics where the answer is known.
    right = wrong = 0
    for i in issues:
        g = same.get(i['id'])
        if g and there[g]:
            people = cast[i['company']]
            for key, text in i['characters']:
                who = people.find(key, text, learn=False)
                if who and who in there[g]:
                    right += 1
                elif who and {norm(people.about[w][0]) for w in there[g]} & {norm(people.about[who][0])}:
                    wrong += 1
                    print('  check:', text, '->', people.about[who], 'in', i['series']['name'], i['number'])
    print(f'names alone: {right} right, {wrong} the wrong person')

    counts = Counter()
    unknown = Counter()
    new_series = set()
    for i in issues:
        company, sid = i['company'], series_of[i['company'], i['series']['id']]
        issue = same.get(i['id'])
        if issue is None:
            if sid is None:
                sid = OWN + i['series']['id']
                if sid not in new_series:
                    new_series.add(sid)
                    db.execute('INSERT INTO series VALUES (?,?,?,?,?,?,?)', [sid, company, i['series']['name'], i['series']['began'], None, FORMAT.get(i['series']['type'], i['series']['type'].lower()), IMPRINT.get(i['imprint'])])
            issue = OWN + i['id']
            db.execute('INSERT INTO issue VALUES (?,?,?,?,?,?,?,?)', [issue, company, sid, i['number'], *month_of(i), i['sale'], json.dumps([n for n in i['names'] if n], ensure_ascii=False)])
            counts['new comics', company] += 1
        again = int(bool(REPRINT.search(i['series']['name'])))
        if issue not in has_cast and i['characters']:
            counts['character lists', company] += 1
            people, seen = cast[company], set()
            for key, text in i['characters']:
                who = people.find(key, text)
                if who:
                    name, note = people.about[who]
                else:
                    m = re.match(r'^(.*?)\s*\((.*)\)$', text)
                    name, note = (m[1], m[2]) if m else (text, '')
                    who = made_up('character', name, note)
                    unknown[text] += 1
                if who not in seen:
                    seen.add(who)
                    db.execute('INSERT INTO "cast" VALUES (?,?,?,?,1,?,0)', [issue, who, name, note, again])
        if issue not in has_credit:
            for _, text, roles in i['credits']:
                who = makers.find(text, text)
                name = makers.about[who][0] if who else text
                who = who or made_up('creator', text)
                for part in dict.fromkeys(p for r in roles for p in PART.get(r, [])):
                    db.execute('INSERT INTO credit VALUES (?,?,?,?,?)', [issue, who, name, part, again])
    db.execute("INSERT INTO about VALUES ('metron', ?)", [data['updated']])
    db.commit()
    print(dict(counts), len(new_series), 'new series')
    print('not in the older data:', sum(unknown.values()), 'of', sum(len(i['characters']) for i in issues), 'names, such as', ', '.join(f'{k} ({n})' for k, n in unknown.most_common(40)))


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2], sys.argv[3] if len(sys.argv) > 3 else date.today().isoformat())
