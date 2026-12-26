import { expect, test } from '@playwright/test'

import {
  canRunLocalE2E,
  createLocalUser,
  deleteLocalUser,
  isSubscribedToDigest,
  subscribeToDigest,
} from './helpers'

import { createUnsubscribeToken } from '@/features/digest/unsubscribe-token'

// The app under test must run with the same JOB_SECRET (README › .env.local).
const SECRET = process.env.JOB_SECRET ?? 'local-dev-job-secret'

test('opening the unsubscribe link asks first; only the button turns the digest off', async ({
  page,
  baseURL,
}) => {
  test.skip(!canRunLocalE2E(baseURL), 'Requires a local BASE_URL and local Amplify stack.')
  const user = await createLocalUser('digest', 'Digest E2E')
  const token = createUnsubscribeToken(user.id, SECRET)
  const status = page.getByRole('main').getByRole('status')
  const button = page.getByRole('button', { name: 'Dejar de recibirlo' })
  try {
    subscribeToDigest(user)

    await test.step('A tampered link offers nothing to confirm', async () => {
      await page.goto(`/es/baja-resumen?token=${token}x`)
      await expect(status).toContainText('Este enlace no es válido')
      await expect(button).toHaveCount(0)
    })

    await test.step('Opening it, directly or from the mail client, changes nothing', async () => {
      await page.goto(`/en/baja-resumen?token=${token}`)
      await expect(status).toContainText('Do you want to stop receiving the weekly digest?')
      await page.goto(`/api/digest/unsubscribe?token=${token}&locale=es`)
      await expect(page).toHaveURL(`/es/baja-resumen?token=${token}`)
      await expect(status).toContainText('¿Quieres dejar de recibir el resumen semanal?')
      expect(isSubscribedToDigest(user)).toBe(true)
    })

    await test.step('Confirming with the keyboard turns it off without a session', async () => {
      await button.focus()
      await page.keyboard.press('Enter')
      await expect(status).toContainText('ya no recibirás el resumen semanal')
      // The button is gone: the keyboard continues from the answer.
      await expect(status.getByRole('heading')).toBeFocused()
      expect(isSubscribedToDigest(user)).toBe(false)
    })

    await test.step('The one-click request of a mail client also does', async () => {
      subscribeToDigest(user)
      const res = await fetch(`${String(baseURL)}/api/digest/unsubscribe?token=${token}`, {
        method: 'POST',
        body: new URLSearchParams({ 'List-Unsubscribe': 'One-Click' }),
      })
      expect(res.status).toBe(200)
      expect(isSubscribedToDigest(user)).toBe(false)
    })
  } finally {
    deleteLocalUser(user.email)
  }
})
