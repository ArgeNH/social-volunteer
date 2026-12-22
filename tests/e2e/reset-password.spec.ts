import { randomUUID } from 'node:crypto'

import { expect, test, type Page } from '@playwright/test'

import {
  canRunLocalE2E,
  createLocalUser,
  deleteLocalUser,
  localEmailsTo,
  signInInBrowser,
} from './helpers'

const SENT = 'Si hay una cuenta con ese correo'

async function requestLink(page: Page, email: string) {
  await page.goto('/es/perfil')
  await page.waitForURL(/\/es\/ingresar/)
  await page.getByRole('link', { name: '¿Olvidaste tu contraseña?' }).click()
  await page.waitForURL(/\/es\/restablecer/)
  await page.getByLabel('Correo').fill(email)
  await page.getByRole('button', { name: 'Enviar enlace' }).click()
  await expect(page.getByRole('main').getByRole('status')).toContainText(SENT)
  return page.getByRole('main').getByRole('status').textContent()
}

async function resetLink(email: string): Promise<string> {
  await expect.poll(async () => (await localEmailsTo(email)).length).toBe(1)
  const [message] = await localEmailsTo(email)
  const href = /href="([^"]*\/reset-password\/[^"]*)"/.exec(message?.HTML ?? '')?.[1]
  if (!href) throw new Error('The email has no reset link')
  return href.replaceAll('&amp;', '&')
}

async function setPassword(page: Page, password: string) {
  await page.getByLabel('Contraseña nueva').fill(password)
  await page.getByRole('button', { name: 'Guardar contraseña' }).click()
}

test('forgot password → email → new password works, the old one does not', async ({
  page,
  baseURL,
}) => {
  test.skip(!canRunLocalE2E(baseURL), 'Requires a local BASE_URL and local Amplify stack.')
  const user = await createLocalUser('reset', 'Reset E2E')
  const unknown = `e2e-nobody-${randomUUID().slice(0, 8)}@cerca.test`
  const newPassword = `Nueva-${randomUUID()}`
  try {
    await test.step('The answer is the same with and without an account', async () => {
      expect(await requestLink(page, unknown)).toBe(await requestLink(page, user.email))
    })

    const link = await resetLink(user.email)
    expect((await localEmailsTo(user.email))[0]?.Subject).toMatch(/contraseña/i)
    expect(await localEmailsTo(unknown)).toHaveLength(0)

    // Opened before the token is spent, to submit it again later.
    const stale = await page.context().newPage()
    await stale.goto(link)

    await test.step('The link opens the form with the sign-up minimum length', async () => {
      await page.goto(link)
      await expect(page).toHaveURL(/\/es\/restablecer\?.*token=/)
      await expect(page.getByLabel('Contraseña nueva')).toHaveAttribute('minlength', '10')
      await setPassword(page, newPassword)
      await expect(page.getByRole('main').getByRole('status')).toContainText('Tu contraseña cambió')
      // Still on the way to the private page it all started from.
      await expect(
        page.getByRole('main').getByRole('link', { name: 'Ingresar', exact: true }),
      ).toHaveAttribute('href', '/es/ingresar?next=%2Fperfil')
    })

    await test.step('A used link says so and offers another', async () => {
      await setPassword(stale, `Otra-${randomUUID()}`)
      await expect(stale.getByRole('main').getByRole('alert')).toContainText('ya no funciona')
      await stale.getByRole('link', { name: 'Pedir otro enlace' }).click()
      await expect(stale.getByRole('button', { name: 'Enviar enlace' })).toBeVisible()
    })

    await test.step('Only the new password signs in', async () => {
      await page.goto('/es/ingresar')
      await page.getByLabel('Correo').fill(user.email)
      await page.getByLabel('Contraseña').fill(user.password)
      await page.getByRole('button', { name: 'Ingresar' }).click()
      await expect(page.getByRole('main').getByRole('alert')).toContainText('incorrectos')
      await signInInBrowser(page, { email: user.email, password: newPassword })
    })
  } finally {
    deleteLocalUser(user.email)
  }
})

test('the email follows the language on screen, also after switching it', async ({
  page,
  baseURL,
}) => {
  test.skip(!canRunLocalE2E(baseURL), 'Requires a local BASE_URL and local Amplify stack.')
  const user = await createLocalUser('reset-en', 'Reset E2E')
  try {
    await page.goto('/es/ingresar')
    await page.getByRole('button', { name: 'English' }).click()
    await page.getByRole('link', { name: 'Forgot your password?' }).click()
    await page.waitForURL('**/en/restablecer')
    await page.getByLabel('Email').fill(user.email)
    await page.getByRole('button', { name: 'Send link' }).click()
    await expect(page.getByRole('main').getByRole('status')).toBeVisible()
    expect(await resetLink(user.email)).toContain(encodeURIComponent('/en/restablecer'))
    const [message] = await localEmailsTo(user.email)
    expect(message?.Subject).toMatch(/password/i)
  } finally {
    deleteLocalUser(user.email)
  }
})
