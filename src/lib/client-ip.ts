/**
 * The visitor's IP behind Amplify Gen 3 hosting. Verified on `preview`: CloudFront overwrites
 * `CloudFront-Viewer-Address` (`IP:port`, IPv6 unbracketed), while X-Forwarded-For carries client
 * forgeries and ends in shared internal hops, so it is never read.
 */
export function clientIp(headers: Headers): string | null {
  const address = headers.get('cloudfront-viewer-address') ?? ''
  return address.slice(0, address.lastIndexOf(':')) || null
}
