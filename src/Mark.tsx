import type { Lane } from './timeline'

/** Original geometric marks, one per lane, drawn in a 24 by 24 box. */
const MARKS: Record<Lane, string> = {
  company: 'M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10ZM12 10.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3Z',
  avengers: 'M12 4.5 18.5 16h-13ZM12 4.5V22.5',
  'x-men': 'M5 4.6a10.5 10.5 0 0 1 0 14.8M19 4.6a10.5 10.5 0 0 0 0 14.8M1.5 12h21',
  'spider-man': 'M12 1.5v21M1.5 12h21M4.6 4.6l14.8 14.8M19.4 4.6 4.6 19.4M12 7l3.5 1.5L17 12l-1.5 3.5L12 17l-3.5-1.5L7 12l1.5-3.5Z',
  cosmic: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM3 17C8 20 21 11 21 7M3 17C1.5 14 14 4 21 7',
  other: 'M15 2a10.5 10.5 0 0 0 0 20M15 2a13 13 0 0 1 0 20',
  ultimate: 'M6 3.5v17M12 1.5v21M18 3.5v17',
  'marvel-2099': 'M1.5 12h21M12 12v10.5M12 12 4.6 4.6M12 12l7.4-7.4',
  worlds: 'M9 6.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11ZM15 6.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11Z',
}

export function Mark({ lane, size = 24, x, y }: { lane: Lane; size?: number; x?: number; y?: number }) {
  return (
    <svg className="mark" width={size} height={size} x={x} y={y} viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true">
      <circle cx="12" cy="12" r="10.5" vectorEffect="non-scaling-stroke" />
      <path d={MARKS[lane]} vectorEffect="non-scaling-stroke" />
    </svg>
  )
}
