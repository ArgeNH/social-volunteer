// Where to go after signing in: only same-site paths, so `?next=` can't redirect off-site.
export function safeNext(value: string | string[] | undefined): string {
  return typeof value === 'string' && /^\/(?![/\\])/.test(value) ? value : ''
}

/** An auth page that keeps where to go after signing in. */
export function withNext(pathname: string, next: string) {
  return { pathname, query: next ? { next } : {} }
}

/** The sign-in page that comes back to `next`: a path without the locale. */
export const signInHref = (next: string) => withNext('/ingresar', next)
