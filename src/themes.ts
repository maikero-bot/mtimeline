export interface Theme {
  id: string
  name: string
  /** Whether the page itself is the dark color. */
  dark: boolean
  paper: string
  ink: string
  soft: string
  hair: string
  accent: string
}

/** Next to the default, which is black, white and red and follows the device. Text has a contrast of at least 7 to 1, soft text and accent 4.5. */
export const THEMES: Theme[] = [
  { id: 'classic', name: 'Classic', dark: true, paper: '#10131b', ink: '#e6e8ef', soft: '#9aa3ba', hair: '#30374c', accent: '#f2d35c' },
  { id: 'navy-gold', name: 'Navy and gold', dark: true, paper: '#0d1b3d', ink: '#f4c95d', soft: '#bd9f55', hair: '#4a546e', accent: '#fff6dc' },
  { id: 'forest-cream', name: 'Forest and cream', dark: true, paper: '#12372a', ink: '#fbf0d3', soft: '#c3c4aa', hair: '#4d695f', accent: '#f0c35e' },
  { id: 'plum-peach', name: 'Plum and peach', dark: true, paper: '#35142f', ink: '#ffc9a8', soft: '#cf9e8b', hair: '#684f63', accent: '#fff1e6' },
  { id: 'teal-coral', name: 'Teal and coral', dark: true, paper: '#04292e', ink: '#ffb09c', soft: '#c39082', hair: '#435e62', accent: '#ffe3da' },
  { id: 'cream-oxblood', name: 'Cream and oxblood', dark: false, paper: '#fbf1e0', ink: '#6d1220', soft: '#8f484e', hair: '#d8b9b0', accent: '#c4263a' },
  { id: 'mint-pine', name: 'Mint and pine', dark: false, paper: '#e2f3e8', ink: '#0f3d3a', soft: '#426964', hair: '#adc6bc', accent: '#0b7a5c' },
]
const VARS = { paper: '--paper', ink: '--ink', soft: '--soft', hair: '--hair', accent: '--red' } as const
const KEY = 'timeline-theme'

/** Puts a theme's colors on the page. Null brings back the default. A value that isn't a plain color is left out. */
export function wear(theme: Theme | null, root = document.documentElement) {
  for (const [part, name] of Object.entries(VARS)) {
    const color = theme?.[part as keyof typeof VARS]
    if (color && /^#[0-9a-f]{6}$/i.test(color)) root.style.setProperty(name, color)
    else root.style.removeProperty(name)
  }
  // The build turns light-dark() into something that follows color-scheme in app.css, but not one set here.
  if (theme) root.dataset.paper = theme.dark ? 'dark' : 'light'
  else delete root.dataset.paper
}

/** A reader app that shows this page can choose the theme. Older versions of it can't. */
export const appChooses = () => typeof window.comicReader?.getTheme === 'function'

export function savedTheme(): string {
  try {
    return localStorage.getItem(KEY) ?? ''
  } catch {
    return ''
  }
}
export function pickTheme(id: string) {
  wear(THEMES.find((t) => t.id === id) ?? null)
  try {
    localStorage.setItem(KEY, id)
  } catch {
    // Storage can be turned off. The theme lasts until the page closes.
  }
}

/** Before the first drawing, so the page never flashes in other colors. */
export function startTheme() {
  const app = window.comicReader
  if (appChooses()) {
    wear(app!.getTheme!())
    app!.onThemeChange?.(wear)
  } else wear(THEMES.find((t) => t.id === savedTheme()) ?? null)
}
