import type { Book } from '../comics/data'
import { Book as Panel } from '../comics/BookPanel'
import { pageOf } from './links'
import type { From } from './story'

/** The details of a comic, with links that lead to its publisher's page. */
export const BookPanelOf = ({ book, from: [of, name, began], onClose }: { book: Book; from: From; onClose(): void }) => (
  <Panel key={book[0]} book={book} series={[name, began]} of={of} page={pageOf(of)} onClose={onClose} />
)
