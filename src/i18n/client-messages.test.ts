import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'

import { expect, test } from 'vitest'

import en from '../../messages/en.json'
import es from '../../messages/es.json'

import { CLIENT_MESSAGE_NAMESPACES, pickClientMessages } from './client-messages'

function collectSourceFiles(dir: string): string[] {
  const out: string[] = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) out.push(...collectSourceFiles(full))
    else if (/\.(ts|tsx)$/.test(entry.name) && !entry.name.endsWith('.test.ts')) out.push(full)
  }
  return out
}

function collectClientNamespaces(srcDir: string): string[] {
  const namespaces = new Set<string>()
  for (const file of collectSourceFiles(srcDir)) {
    const content = readFileSync(file, 'utf8')
    if (!/^\s*['"]use client['"]/m.test(content)) continue
    for (const match of content.matchAll(/useTranslations\(\s*(?:['"]([^'"]+)['"])?\s*\)/g)) {
      const raw = match[1]
      if (!raw) throw new Error(`Unscoped useTranslations() call in client component: ${file}`)
      const topLevel = raw.split('.')[0]
      if (topLevel) namespaces.add(topLevel)
    }
  }
  return [...namespaces].sort()
}

test('every namespace consumed by client components is included in the client message subset', () => {
  const srcDir = path.resolve(import.meta.dirname, '..')
  const usedByClient = collectClientNamespaces(srcDir)

  expect(usedByClient.length).toBeGreaterThan(0)
  expect([...CLIENT_MESSAGE_NAMESPACES].sort()).toEqual(usedByClient)

  const pickedEs = pickClientMessages(es)
  const pickedEn = pickClientMessages(en)

  for (const ns of usedByClient) {
    expect(pickedEs).toHaveProperty(ns)
    expect(pickedEn).toHaveProperty(ns)
  }
})

test('pickClientMessages omits server-only namespaces from the client payload', () => {
  const picked = pickClientMessages(es)
  for (const serverOnly of ['meta', 'home', 'privacy', 'email']) {
    expect(picked).not.toHaveProperty(serverOnly)
  }
})
