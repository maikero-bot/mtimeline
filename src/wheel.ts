const open = (overflow: string) => overflow === 'auto' || overflow === 'scroll'

/** Whether there is anything left to show that way. */
function canScroll(el: Element, across: boolean, by: number): boolean {
  const style = getComputedStyle(el)
  if (!open(across ? style.overflowX : style.overflowY)) return false
  const [at, size, all] = across ? [el.scrollLeft, el.clientWidth, el.scrollWidth] : [el.scrollTop, el.clientHeight, el.scrollHeight]
  return by < 0 ? at > 0 : at + size < all - 1
}

/** What the wheel should move sideways, or null to leave it to the browser. */
export function sideways(from: Element | null, by: number, shift = false): Element | null {
  let across: Element | null = null
  for (let el = from; el; el = el.parentElement) {
    if (!shift && canScroll(el, false, by)) return null
    // A list that lies over a timeline keeps the wheel, also at its end.
    if (getComputedStyle(el).overscrollBehaviorY === 'contain' && el.scrollHeight > el.clientHeight) return null
    if (!across && canScroll(el, true, by)) across = el
  }
  return across
}

/** The wheel goes up and down where it can, and otherwise sideways. With Shift it always goes sideways. */
export function startWheel() {
  addEventListener('wheel', (ev) => {
    // With Ctrl it zooms. Tilting the wheel or swiping sideways already goes sideways.
    if (ev.defaultPrevented || ev.ctrlKey || ev.metaKey || Math.abs(ev.deltaX) > Math.abs(ev.deltaY)) return
    const el = sideways(ev.target as Element, ev.deltaY, ev.shiftKey)
    if (!el) return
    ev.preventDefault()
    el.scrollLeft += ev.deltaY * (ev.deltaMode ? 32 : 1)
  }, { passive: false })
}
