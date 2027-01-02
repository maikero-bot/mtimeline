import { useSyncExternalStore } from 'react'
import { clean, type Story } from './story'

const KEY = 'timeline-storylines'
let kept: Story[] | undefined
/** False when the browser refuses to store anything. What is made then lasts until the page closes. */
export let stored = true
const listeners = new Set<() => void>()

function read(): Story[] {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(list) ? list.map(clean).filter((s) => s !== null && /^my-/.test(s.id)) as Story[] : []
  } catch {
    return []
  }
}
export const mine = () => (kept ??= read())
function write(list: Story[]) {
  kept = list
  try {
    localStorage.setItem(KEY, JSON.stringify(list))
    stored = true
  } catch {
    stored = false
  }
  for (const l of listeners) l()
}
/** Another window of the same browser may have changed them. */
addEventListener('storage', (ev) => {
  if (ev.key !== KEY && ev.key !== null) return
  kept = undefined
  for (const l of listeners) l()
})
export const useMine = () => useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l) }, mine)

export const freshId = () => `my-${crypto.getRandomValues(new Uint32Array(2)).join('').slice(0, 14)}`
export const save = (s: Story) => write(mine().some((m) => m.id === s.id) ? mine().map((m) => (m.id === s.id ? s : m)) : [...mine(), s])
export const remove = (id: string) => write(mine().filter((m) => m.id !== id))
export const empty = (): Story => ({ id: freshId(), name: '', by: '', summary: '', series: {}, parts: [{ name: '', books: [] }] })
