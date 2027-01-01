// Compares a data update with what is on main and stops it if something looks wrong, so that a broken
// source page can't remove or garble what the timeline already has. Prints what changed.
//
//   node scripts/check-update.mjs [--base origin/main] [--allow event-id,event-id]
//
// --allow lets a named older event change, for a correction that you have checked by hand.
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

/** One entry per timeline. `sources` are the sites an event may name as its source. */
const TIMELINES = [
  {
    name: 'Marvel',
    events: 'src/events.json',
    issues: 'src/issues.json',
    covers: 'src/covers.json',
    wanted: 'scripts/covers-wanted.json',
    sources: ['en.wikipedia.org', 'marvel.fandom.com', 'www.marvel.com', 'aiptcomics.com', 'bleedingcool.com', 'www.comicsbeat.com', 'graphicpolicy.com', 'icv2.com', 'www.laughingplace.com'],
  },
  {
    name: 'DC',
    events: 'src/dc/events.json',
    issues: 'src/dc/issues.json',
    covers: 'src/dc/covers.json',
    wanted: 'scripts/covers-wanted-dc.json',
    sources: ['en.wikipedia.org', 'comicvine.gamespot.com', 'dc.fandom.com', 'www.dc.com', 'dc.com', 'aiptcomics.com', 'bleedingcool.com', 'www.comicsbeat.com', 'www.howtolovecomics.com'],
  },
]
const MOST_NEW = 8
const option = (name) => process.argv[process.argv.indexOf(name) + 1]
const base = process.argv.includes('--base') ? option('--base') : 'origin/main'
const allow = process.argv.includes('--allow') ? option('--allow').split(',') : []
const git = (...a) => execFileSync('git', a, { encoding: 'utf8', maxBuffer: 1e8 })
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
const month = (ym) => Number(ym.slice(0, 4)) * 12 + Number(ym.slice(5, 7)) - 1
const now = new Date().getFullYear() * 12 + new Date().getMonth()
const size = (l) => l?.runs.reduce((n, r) => n + r[2].split(',').reduce((k, p) => k + (/^\s*(\d+)-(\d+)\s*$/.test(p) ? p.split('-')[1] - p.split('-')[0] + 1 : p.trim() ? 1 : 0), 0), 0) ?? 0

const wrong = []
const news = []
const data = new Set(TIMELINES.flatMap((t) => [t.events, t.issues, t.covers, t.wanted]))
const touched = [...git('diff', '--name-only', base).split('\n'), ...git('ls-files', '--others', '--exclude-standard').split('\n')].filter(Boolean)
for (const f of touched) if (!data.has(f)) wrong.push(`${f} changed. A data update changes only the data files.`)

const key = process.env.COMIC_VINE_KEY
for (const t of TIMELINES) {
  const was = (p) => JSON.parse(git('show', `${base}:${p}`))
  const is = (p) => JSON.parse(readFileSync(p, 'utf8'))
  for (const p of [t.events, t.issues, t.covers, t.wanted]) if (key && readFileSync(p, 'utf8').includes(key)) wrong.push(`${p} holds the Comic Vine key`)

  const old = new Map(was(t.events).map((e) => [e.id, e]))
  const events = is(t.events)
  const ids = new Map(events.map((e) => [e.id, e]))
  const fresh = events.filter((e) => !old.has(e.id))
  if (fresh.length > MOST_NEW) wrong.push(`${t.name}: ${fresh.length} new events at once`)
  for (const e of fresh) {
    news.push(`New event: ${e.name} (${e.start} to ${e.end})`)
    if (month(e.start) < now - 6) wrong.push(`${e.id}: new, but it began more than six months ago`)
  }
  const gone = (id) => !ids.has(id)
  for (const [id, e] of old) {
    if (gone(id)) { wrong.push(`${id}: removed`); continue }
    const n = ids.get(id)
    if (same(e, n)) continue
    const fields = [...new Set([...Object.keys(e), ...Object.keys(n)])].filter((k) => !same(e[k], n[k]))
    news.push(`Changed: ${n.name} (${fields.join(', ')})`)
    if (allow.includes(id)) continue
    if (month(e.end) < now - 12) wrong.push(`${id}: ended over a year ago, but its ${fields.join(', ')} changed`)
    if (fields.includes('name') || fields.includes('universe')) wrong.push(`${id}: its name or universe changed`)
    if (Math.abs(month(n.start) - month(e.start)) > 6 || Math.abs(month(n.end) - month(e.end)) > 9) wrong.push(`${id}: its dates moved by many months`)
  }
  for (const e of events) {
    if (same(old.get(e.id), e)) continue
    if (/[{}[\]<>|]|'''|https?:/.test([e.name, e.summary, e.format, e.note ?? '', ...e.core, ...e.writers, ...e.artists, ...e.characters].join(' '))) wrong.push(`${e.id}: has leftover markup or a link in its text`)
    if (e.summary.length > 320) wrong.push(`${e.id}: its summary is too long`)
    if (!t.sources.includes(new URL(e.source).hostname)) wrong.push(`${e.id}: its source is not one of the sites in TIMELINES`)
    if (e.onSale?.some((d) => !/^\d{4}-\d\d-\d\d$/.test(d) || Number.isNaN(Date.parse(d)))) wrong.push(`${e.id}: an on-sale day is not a date`)
    if (e.onSale?.[1] < e.onSale?.[0]) wrong.push(`${e.id}: its last issue goes on sale before its first`)
  }

  const oldIssues = was(t.issues)
  const issues = is(t.issues)
  for (const id of new Set([...Object.keys(oldIssues), ...Object.keys(issues)])) {
    const [a, b] = [oldIssues[id], issues[id]]
    if (same(a, b)) continue
    if (gone(id)) { wrong.push(`${id}: has issues but no event`); continue }
    news.push(`Issues of ${ids.get(id).name}: ${size(a)} to ${size(b)}${size(a) === size(b) ? ', regrouped' : ''}`)
    if (!b || size(b) < size(a) * 0.8) wrong.push(`${id}: its issue list shrank from ${size(a)} to ${size(b)}`)
    if (a && month(ids.get(id).end) < now - 12 && !allow.includes(id)) wrong.push(`${id}: ended over a year ago, but its issues changed`)
    if (b && /[{}[\]<>|]/.test(b.runs.map((r) => r[1] + r[2]).join(' '))) wrong.push(`${id}: its issue list has leftover markup`)
  }

  const oldCovers = was(t.covers)
  const covers = is(t.covers)
  for (const id of Object.keys(oldCovers)) if (!same(oldCovers[id], covers[id]) && !allow.includes(id)) wrong.push(`${id}: its cover was removed or replaced`)
  for (const id of Object.keys(covers)) if (!oldCovers[id]) {
    if (gone(id)) { wrong.push(`${id}: has a cover but no event`); continue }
    news.push(`Cover for ${ids.get(id).name}`)
    for (const u of [covers[id].image, covers[id].page]) if (!u.startsWith('https://comicvine.gamespot.com/')) wrong.push(`${id}: its cover is not from Comic Vine`)
  }
}
console.log(news.length ? news.join('\n') : 'Nothing changed.')
if (wrong.length) {
  console.error(`\nSTOP. Don't merge or deploy this:\n${wrong.map((w) => `- ${w}`).join('\n')}`)
  process.exit(1)
}
console.log('\nAll checks passed.')
