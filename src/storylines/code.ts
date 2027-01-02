import { clean, type Story } from './story'

const through = async (bytes: Uint8Array<ArrayBuffer>, by: CompressionStream | DecompressionStream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(by)).arrayBuffer())

/** A storyline as a line of text that can be sent to someone, or to another computer. */
export async function toCode({ name, by, summary, series, parts }: Story): Promise<string> {
  const bytes = await through(new TextEncoder().encode(JSON.stringify({ name, by, summary, series, parts })), new CompressionStream('deflate-raw'))
  let raw = ''
  for (const b of bytes) raw += String.fromCharCode(b)
  return btoa(raw).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
}
/** Reads a code, or a link that ends in one. Null when it isn't one. */
export async function fromCode(text: string): Promise<Story | null> {
  const code = text.trim().replace(/^.*#code-/s, '')
  if (!/^[\w-]+$/.test(code)) return null
  try {
    const bytes = Uint8Array.from(atob(code.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0))
    const story = clean(JSON.parse(new TextDecoder().decode(await through(bytes, new DecompressionStream('deflate-raw')))))
    return story?.parts.some((p) => p.books.length) ? story : null
  } catch {
    return null
  }
}
