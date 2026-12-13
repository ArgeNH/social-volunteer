// Where to go after signing in: only same-site paths, so `?next=` can't redirect off-site.
export function safeNext(value: string | string[] | undefined): string {
  return typeof value === 'string' && /^\/(?![/\\])/.test(value) ? value : ''
}
