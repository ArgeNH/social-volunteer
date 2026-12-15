import { createHmac, timingSafeEqual } from 'node:crypto'

const PURPOSE = 'digest-unsubscribe:'
const BASE64URL = /^[A-Za-z0-9_-]+$/

function sign(userId: string, secret: string): Buffer {
  return createHmac('sha256', secret).update(`${PURPOSE}${userId}`).digest()
}

export function createUnsubscribeToken(userId: string, secret: string): string {
  if (!userId) throw new Error('userId is required')
  if (!secret) throw new Error('secret is required')
  const payload = Buffer.from(userId, 'utf8').toString('base64url')
  const signature = sign(userId, secret).toString('base64url')
  return `${payload}.${signature}`
}

export function verifyUnsubscribeToken(token: string, secret: string): string | null {
  if (!token || !secret) return null
  const parts = token.split('.')
  if (parts.length !== 2) return null
  const [payload, sig] = parts
  if (!payload || !sig || !BASE64URL.test(payload) || !BASE64URL.test(sig)) return null
  const userId = Buffer.from(payload, 'base64url').toString('utf8')
  if (!userId) return null
  const expected = sign(userId, secret)
  const actual = Buffer.from(sig, 'base64url')
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null
  return userId
}
