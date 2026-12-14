/**
 * The visitor's IP behind Amplify Gen 3 hosting, which is fronted by CloudFront. CloudFront
 * appends the address of the TCP connection it received to the END of X-Forwarded-For; anything
 * before it came from the client and can be forged, so the right-most entry is the one to trust.
 * shortcut: not verified on a deployed Amplify Gen 3 environment that its compute layer adds no
 * further hop after CloudFront; if the logged header on `preview` shows one, take the entry before it.
 */
export function clientIp(headers: Headers): string | null {
  const hops = (headers.get('x-forwarded-for') ?? '').split(',').map((s) => s.trim())
  return hops.filter(Boolean).at(-1) ?? null
}
