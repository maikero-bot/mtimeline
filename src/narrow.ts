import { useEffect, useMemo, useState } from 'react'

/** True on a phone, and in a window as small as one. */
export function useNarrow() {
  const q = useMemo(() => matchMedia('(max-width: 760px)'), [])
  const [narrow, setNarrow] = useState(q.matches)
  useEffect(() => {
    const on = () => setNarrow(q.matches)
    q.addEventListener('change', on)
    return () => q.removeEventListener('change', on)
  }, [q])
  return narrow
}
