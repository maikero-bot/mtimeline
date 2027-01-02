// Finds the cover of the first issue of every Vertigo title and every title of the publishers below on Comic Vine.
//
//   COMIC_VINE_KEY=... node scripts/title-covers.mjs <titles folder> <cache folder> [most requests per resource] [Metron's file]
//
// The titles folder is what pack.py wrote (data/out), or holds the site's own lists as marvel.json and so on.
// Metron's file fills the gaps, and covers from it need no key. It is metron-issues.json, or a list of first
// issues as {company, id, series, began, number, cover, image}.
// Writes src/vertigo/covers.json and scripts/comics/covers/. A cover that is already there stays. Everything
// Comic Vine answers is kept in the cache folder, so the script can be stopped and run again. It asks for 100
// records at a time, and Comic Vine allows 200 requests per resource an hour. The key is never printed or saved.
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const key = process.env.COMIC_VINE_KEY
const [folder, cache, most = '190', metron] = process.argv.slice(2)
if (!folder || !cache) {
  console.error('Give the titles folder and a cache folder.')
  process.exit(1)
}
const root = new URL('..', import.meta.url).pathname
const read = (path, none) => (existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : none)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
class Limit extends Error {}
/** What Comic Vine shows for an issue with no cover yet. */
const BLANK = /6373148-blank\.png$/
const asked = {}

async function get(resource, params) {
  const kind = resource.split('/')[0]
  if (!key) throw new Error(`COMIC_VINE_KEY isn't set (${kind})`)
  if ((asked[kind] ?? 0) >= Number(most)) throw new Limit(kind)
  asked[kind] = (asked[kind] ?? 0) + 1
  const url = new URL(`https://comicvine.gamespot.com/api/${resource}/`)
  url.search = new URLSearchParams({ api_key: key, format: 'json', ...params }).toString()
  await sleep(1200)
  // An error's own text can hold the address, and with it the key.
  const res = await fetch(url, { headers: { 'User-Agent': 'events-timeline-covers/1.0' } }).catch(() => { throw new Error(`No answer from Comic Vine (${kind})`) })
  if (res.status === 420 || res.status === 429) throw new Limit(kind)
  if (!res.ok) throw new Error(`Comic Vine answered ${res.status} (${kind})`)
  const body = await res.json()
  if (body.status_code === 107) throw new Limit(kind)
  if (body.status_code !== 1) throw new Error(`Comic Vine: ${body.error} (${kind})`)
  return body.results
}

/** Records by id from the cache, asking for those it lacks or that weren't `whole` yet. Ids that Comic Vine doesn't return are kept as null. */
async function records(kind, ids, fields, trim, whole) {
  const path = join(cache, `${kind}.json`)
  const have = read(path, {})
  const all = [...new Set(ids)]
  const need = all.filter((id) => !(id in have) || (have[id] && !whole(have[id])))
  console.log(`${kind}: ${all.length - need.length} known, ${need.length} to ask for`)
  try {
    for (let i = 0; i < need.length; i += 100) {
      const some = need.slice(i, i + 100)
      const got = new Map((await get(kind, { filter: `id:${some.join('|')}`, field_list: fields, limit: '100' })).map((r) => [r.id, trim(r)]))
      if (!got.size) throw new Error(`Comic Vine returned none of 100 ${kind}`)
      for (const id of some) have[id] = got.get(id) ?? null
      writeFileSync(path, JSON.stringify(have))
    }
  } catch (err) {
    console.log(err instanceof Limit ? `${kind}: reached the hourly limit. Run it again in an hour.` : err.message)
  }
  return have
}

const plain = (s) => s.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/&/g, ' and ').replace(/['’.]/g, '').replace(/[^a-z0-9]+/g, ' ').trim()
const tight = (s) => plain(s).replace(/^(the|a|an) /, '').replace(/ /g, '')
const SMALL = new Set('the a an of and in no vol number issue one shot 1 comic comics edition'.split(' '))
const loose = (s) => plain(s).split(' ').filter((w) => !SMALL.has(w)).sort().join(' ')
const bare = (s) => s.replace(/\s*\((\d{4}|\w+ series|prose novella)\)$/, '')
const months = (ym) => Number(ym.slice(0, 4)) * 12 + Number(ym.slice(5, 7))

const SETS = {
  vertigo: { publisher: 'dc', out: 'src/vertigo/covers.json', titles: read(join(root, 'src/vertigo/titles.json')).map((t) => ({ id: t.id, name: bare(t.name), year: Number(t.start.slice(0, 4)), month: Number(t.start.slice(5, 7)) || 0, count: 0, from: /#(\d+)/.exec(t.core[0] ?? '')?.[1] })) },
}
/** Comic Vine's publishers for each of ours: Top Cow and WildStorm, for one, have lists of their own. */
const PUBLISHERS = { marvel: [31, 447], dc: [10, 708], image: [513, 606, 708, 9504], idw: [1190, 767], darkhorse: [364], boom: [1868, 1971], dynamite: [1859, 2708], titan: [4212] }
for (const p of Object.keys(PUBLISHERS)) SETS[p] = { publisher: p, out: `scripts/comics/covers/${p}.json`, titles: (read(join(folder, `${p}.json`)) ?? read(join(folder, p, 'titles.json'))).map(([id, name, year, month, , , count]) => ({ id, name, year, month, count })) }

mkdirSync(cache, { recursive: true })
const names = {}
for (const [p, ids] of Object.entries(PUBLISHERS)) {
  const by = { tight: new Map(), loose: new Map() }
  const list = []
  for (const id of ids) {
    const path = join(cache, `publisher-${id}.json`)
    // New volumes join these lists all the time.
    if (!existsSync(path) || Date.now() - statSync(path).mtimeMs > 5 * 86400e3) {
      try {
        writeFileSync(path, JSON.stringify((await get(`publisher/4010-${id}`, { field_list: 'volumes' })).volumes.map((v) => [v.id, v.name])))
      } catch (err) {
        console.log(err instanceof Limit ? 'publisher: reached the hourly limit.' : err.message)
      }
    }
    list.push(...read(path, []))
  }
  for (const [v, name] of list) for (const [how, f] of [['tight', tight], ['loose', loose]]) {
    const k = f(name)
    if (k) by[how].set(k, [...(by[how].get(k) ?? []), v])
  }
  names[p] = by
}

for (const s of Object.values(SETS)) {
  s.titles.sort((a, b) => b.year - a.year || b.month - a.month)
  const by = names[s.publisher]
  for (const t of s.titles) t.could = by.tight.get(tight(t.name)) ?? by.loose.get(loose(t.name)) ?? []
}
const volumes = await records('volumes', Object.values(SETS).flatMap((s) => s.titles.flatMap((t) => t.could)), 'id,start_year,count_of_issues,first_issue',
  (v) => ({ year: Number(v.start_year) || 0, count: v.count_of_issues, first: v.first_issue?.id, called: v.first_issue?.name ?? '', number: v.first_issue?.issue_number }), (v) => v.first)

const BOOK = /^(tpb|hc|sc|tp|gn|ogn|omnibus|hardcover|softcover|trade paperback|volume \w+|vol\.? ?\w+|book \w+)\b/i
for (const s of Object.values(SETS)) {
  // The closest year and then the closest number of issues wins, and no volume is used for two titles of a set.
  const pairs = s.titles.flatMap((t) => t.could.flatMap((id) => {
    const v = volumes[id]
    const off = v && Math.abs(v.year - t.year)
    return v?.first && off <= 1 ? [{ t, v, id, far: off * 1000 + (BOOK.test(v.called.trim()) ? 500 : 0) + (t.count ? Math.min(400, Math.abs(v.count - t.count)) : 0) }] : []
  })).sort((a, b) => a.far - b.far)
  const used = new Set()
  for (const { t, v, id } of pairs) if (!t.volume && !used.has(id)) { t.volume = { ...v, id }; used.add(id) }
}

// The event pages already have some of these covers.
const known = new Map()
for (const path of ['src/covers.json', 'src/dc/covers.json']) for (const c of Object.values(read(join(root, path), {}))) {
  const id = /\/4000-(\d+)\//.exec(c.page)?.[1]
  if (id) known.set(Number(id), c)
}
// Comic Vine sometimes names a later issue as a volume's first. Where it does, ask if the volume has a number 1.
const onesPath = join(cache, 'ones.json')
const ones = read(onesPath, {})
const late = Object.values(SETS).flatMap((s) => s.titles).filter((t) => t.volume && Number(t.volume.number) > 1)
try {
  const need = [...new Set(late.map((t) => t.volume.id))].filter((id) => !(id in ones))
  console.log(`ones: ${need.length} to ask for`)
  for (let i = 0; i < need.length; i += 80) {
    const some = need.slice(i, i + 80)
    const got = await get('issues', { filter: `volume:${some.join('|')},issue_number:1`, field_list: 'id,volume', limit: '100' })
    for (const id of some) ones[id] = got.find((r) => r.volume?.id === id)?.id ?? null
    writeFileSync(onesPath, JSON.stringify(ones))
  }
} catch (err) {
  console.log(err instanceof Limit ? 'ones: reached the hourly limit.' : err.message)
}
for (const t of late) if (ones[t.volume.id]) t.volume = { ...t.volume, first: ones[t.volume.id] }

for (const s of Object.values(SETS)) s.before = read(join(root, s.out), {})
const firsts = Object.values(SETS).flatMap((s) => s.titles.flatMap((t) => (t.volume && !s.before[t.id] ? [t.volume.first] : [])))
const issues = await records('issues', firsts.filter((id) => !known.has(id)), 'id,image,issue_number,cover_date,site_detail_url',
  (i) => ({ number: i.issue_number, date: i.cover_date, image: i.image?.medium_url, page: i.site_detail_url }), (i) => i.image && !BLANK.test(i.image))

// A series that joined Vertigo in the middle needs the first issue it had there, not its first ever. Some other
// titles are also only part of a longer volume on Comic Vine: starts.json gives their first number.
const starts = read(join(folder, 'starts.json'), {})
for (const p of Object.keys(PUBLISHERS)) for (const t of SETS[p].titles) if (!t.volume) t.from = starts[t.id]
const midway = join(cache, 'midway.json')
const middles = read(midway, {})
try {
  for (const t of Object.values(SETS).flatMap((s) => s.titles.filter((t) => !s.before[t.id]))) {
    if (!(Number(t.from) > 1)) continue
    t.volume = undefined
    if (!(t.id in middles)) {
      const could = t.could.filter((id) => volumes[id] && volumes[id].year <= t.year && volumes[id].count >= (t.count || 5))
      if (!could.length) continue
      const got = await get('issues', { filter: `volume:${could.join('|')},issue_number:${t.from}`, field_list: 'id,image,issue_number,cover_date,site_detail_url', limit: '100' })
      const far = (i) => (i.cover_date ? Math.abs(months(i.cover_date) - t.year * 12 - t.month) : 99)
      const i = got.filter((i) => far(i) <= 4).sort((a, b) => far(a) - far(b))[0]
      middles[t.id] = i ? i.id : null
      if (i) issues[i.id] = { number: i.issue_number, date: i.cover_date, image: i.image?.medium_url, page: i.site_detail_url }
      writeFileSync(midway, JSON.stringify(middles))
      writeFileSync(join(cache, 'issues.json'), JSON.stringify(issues))
    }
    if (middles[t.id]) t.volume = { first: middles[t.id] }
  }
} catch (err) {
  console.log(err instanceof Limit ? 'midway: reached the hourly limit.' : err.message)
}

const second = new Map()
/** The first issue of each series in Metron's file, for titles that came from Metron and have its id. */
const own = new Map()
const METRON = 50_000_000
const file = metron ? read(metron) : []
for (const row of Array.isArray(file) ? file : Object.values(file).find(Array.isArray)) {
  const m = row.series?.id ? { ...row, series: row.series.name, began: row.series.began, sid: row.series.id } : row
  if (!m.image || !m.cover) continue
  // Metron's weekly file has every issue, and a later one is not the cover of its title.
  if (m.sid && !/^[01]?$/.test(m.number)) continue
  if (m.sid && !(own.get(m.sid)?.cover <= m.cover)) own.set(m.sid, m)
  for (const k of [`${m.company} ${tight(m.series)}`, `${m.company} ~${loose(m.series)}`]) second.set(k, [...(second.get(k) ?? []), m])
}
/** Metron's first issue of a title. Its list has collected editions too, so the month has to be close. */
function fromMetron(publisher, t) {
  const far = (m) => (t.month ? Math.abs(months(m.cover) - t.year * 12 - t.month) : Math.abs(Number(m.cover.slice(0, 4)) - t.year) * 12)
  const same = second.get(`${publisher} ${tight(t.name)}`) ?? (loose(t.name) ? second.get(`${publisher} ~${loose(t.name)}`) : undefined) ?? []
  const m = own.get(t.id - METRON) ?? same.filter((m) => Math.abs(m.began - t.year) <= 1 && far(m) <= 3).sort((a, b) => far(a) - far(b))[0]
  return m && { issue: `${t.name} #${m.number}`, image: m.image, page: 'https://metron.cloud/' }
}

const missing = []
for (const [name, s] of Object.entries(SETS)) {
  const path = join(root, s.out)
  const { before } = s
  const out = {}
  const n = { 'no volume': 0, 'not asked yet': 0, 'no image': 0, 'wrong date': 0, 'from events': 0, 'from Metron': 0, kept: 0 }
  /** A cover from Comic Vine, or why there is none. */
  const look = (t) => {
    if (!t.volume) return 'no volume'
    const had = known.get(t.volume.first)
    if (had) { n['from events']++; return { issue: had.issue, image: had.image, page: had.page } }
    const i = issues[t.volume.first]
    if (i === undefined) return 'not asked yet'
    if (!i?.image || BLANK.test(i.image)) return 'no image'
    if (i.date && t.month && Number(i.date.slice(0, 4)) !== t.year && Math.abs(months(i.date) - (t.year * 12 + t.month)) > 6) return 'wrong date'
    return { issue: i.number ? `${t.name} #${i.number}` : t.name, image: i.image, page: i.page }
  }
  for (const t of s.titles) {
    // A cover that is already out stays. To replace a wrong one, delete its line first.
    if (before[t.id]) { out[t.id] = before[t.id]; n.kept++; continue }
    const found = look(t)
    if (typeof found === 'object') { out[t.id] = found; continue }
    const other = Number(t.from) > 1 ? undefined : fromMetron(s.publisher, t)
    if (other) { out[t.id] = other; n['from Metron']++; continue }
    n[found]++
    missing.push([name, t.id, t.name, t.year, t.could.length, found])
  }
  mkdirSync(join(path, '..'), { recursive: true })
  writeFileSync(path, `{\n${Object.entries(out).map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n')}\n}\n`)
  console.log(`${name}: ${Object.keys(out).length} of ${s.titles.length} covers.`, n)
}
writeFileSync(join(cache, 'missing.json'), JSON.stringify(missing))
