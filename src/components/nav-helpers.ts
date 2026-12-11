/** Up to two capitals for the avatar: from the name, or the email's local part. */
export function initials(nameOrEmail: string): string {
  const words = (nameOrEmail.split('@')[0] ?? '').split(/\s+/).filter(Boolean)
  const letters = words.slice(0, 2).map((w) => w.charAt(0).toUpperCase())
  return letters.join('') || '?'
}

/** A nav link is current on its page and on the pages below it. */
export function isActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`)
}
