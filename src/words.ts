import type { Words } from './types'

/** What the Marvel and DC pages call things. */
export const eventWords = (publisher: string): Words => ({
  heading: `${publisher} events timeline`,
  many: 'events',
  search: 'Event, character or creator',
  tiers: { company: 'Company-wide', line: 'Line crossovers', minor: 'Smaller crossovers' },
  tierOne: { company: 'Company-wide event', line: 'Line crossover', minor: 'Smaller crossover' },
  sizes: 'Size of event',
  places: 'Family of books or universe',
  allPlaces: 'All books and universes',
  mainGroup: `Main ${publisher} universe`,
  otherGroup: 'Other universes',
  lanes: 'Subjects',
  listNote: "These months are as Wikipedia's list gives them. It doesn't say whether they are cover dates, so they may be about two months off.",
})
