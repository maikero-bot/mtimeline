import { site } from 'site'
import type { Lane } from './types'

export function Mark({ lane, size = 24, x, y }: { lane: Lane; size?: number; x?: number; y?: number }) {
  return (
    <svg className="mark" width={size} height={size} x={x} y={y} viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true">
      <circle cx="12" cy="12" r="10.5" vectorEffect="non-scaling-stroke" />
      <path d={site.marks[lane]} vectorEffect="non-scaling-stroke" />
    </svg>
  )
}
