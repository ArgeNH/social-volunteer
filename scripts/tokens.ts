import { readFileSync } from 'node:fs'

const css = readFileSync('src/app/globals.css', 'utf8')

/** The value of a colour token: its first mention in globals.css is light, and the second is dark. */
export function token(name: string, mode: 'light' | 'dark'): string {
  const found = [...css.matchAll(new RegExp(`--${name}: (#[0-9a-f]{6});`, 'g'))]
  const value = found[mode === 'light' ? 0 : 1]?.[1]
  if (!value) throw new Error(`${name}: not in globals.css`)
  return value
}

/** The four colours of the ribbon or of the logo's hand, top to bottom. */
export const four = (name: 'ribbon' | 'hand', mode: 'light' | 'dark') =>
  [1, 2, 3, 4].map((i) => token(`${name}-${String(i)}`, mode))
