import type { Cover } from '../types'
import covers from './covers.json'
import stories from './stories.json'
import type { Story } from './story'

/** Made by scripts/storylines.py. */
export const STORIES = stories as unknown as Story[]
export const COVERS = covers as Record<string, Cover | undefined>
/** Where the ranks come from. */
export const POLL = { name: 'CBR’s 2024 reader poll of the best comic book runs', url: 'https://www.cbr.com/2024-top-comic-books-runs-of-all-time-the-master-list/' }
