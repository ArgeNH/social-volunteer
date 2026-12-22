import { randomUUID } from 'node:crypto'

import { expect, test, type Page } from '@playwright/test'

import {
  canRunLocalE2E,
  cleanupFixture,
  createE2EFixture,
  createLocalUser,
  deleteLocalUser,
  localEmailsTo,
  type E2EFixture,
  type E2EUser,
} from './helpers'

test.beforeEach(({ baseURL }) => {
  test.skip(!canRunLocalE2E(baseURL), 'Requires a local BASE_URL and local Amplify stack.')
})

async function submitSignIn(page: Page, user: Pick<E2EUser, 'email' | 'password'>) {
  await page.waitForURL(/\/ingresar/)
  await page.getByLabel('Correo').fill(user.email)
  await page.getByLabel('Contraseña').fill(user.password)
  await page.getByRole('button', { name: 'Ingresar', exact: true }).click()
}

test.describe('signing in returns to the page', () => {
  let data: E2EFixture
  test.beforeAll(async () => {
    data = await createE2EFixture()
  })
  test.afterAll(() => {
    cleanupFixture(data)
  })

  for (const path of [
    '/perfil',
    '/favoritos',
    '/mis-postulaciones',
    '/organizacion',
    '/organizacion/oportunidades/nueva',
  ])
    test(`from ${path}`, async ({ page }) => {
      await page.goto(`/es${path}`)
      await submitSignIn(page, data.orgUser)
      await page.waitForURL(`**/es${path}`)
    })

  test('from the edition of one opportunity', async ({ page }) => {
    const path = `/es/organizacion/oportunidades/${data.opportunityId}`
    await page.goto(path)
    await submitSignIn(page, data.orgUser)
    await page.waitForURL(`**${path}`)
  })

  test('from "Guardar" in the search, with its filters', async ({ page }) => {
    await page.goto(`/es/buscar?q=${encodeURIComponent(data.opportunityTitle)}`)
    await page
      .locator('li', { hasText: data.opportunityTitle })
      .getByRole('link', { name: 'Guardar' })
      .click()
    await submitSignIn(page, data.volunteerUser)
    await page.waitForURL(/\/es\/buscar\?/)
    expect(new URL(page.url()).searchParams.get('q')).toBe(data.opportunityTitle)
  })

  test('from "Reportar", also after switching the language', async ({ page }) => {
    await page.goto(`/es/voluntariados/${data.opportunityId}`)
    await page.getByRole('link', { name: 'Reportar' }).first().click()
    await page.waitForURL(/\/es\/ingresar\?next=/)
    await page.getByRole('button', { name: 'English' }).click()
    await page.waitForURL(/\/en\/ingresar\?next=/)
    await page.getByLabel('Email').fill(data.volunteerUser.email)
    await page.getByLabel('Password').fill(data.volunteerUser.password)
    await page.getByRole('button', { name: 'Sign in', exact: true }).click()
    await page.waitForURL(`**/en/voluntariados/${data.opportunityId}`)
  })

  test('never to another site', async ({ page }) => {
    await page.goto(`/es/ingresar?next=${encodeURIComponent('//example.org')}`)
    await submitSignIn(page, data.volunteerUser)
    await page.waitForURL(/\/es$/)
  })
})

test('the second confirmation email comes back to /ingresar in the language on screen', async ({
  page,
}) => {
  const user = await createLocalUser('second', 'Second E2E')
  try {
    // The local stack does not require a confirmed address; the deployed one answers this.
    await page.route('**/auth/sign-in/email', (route) =>
      route.fulfill({
        status: 403,
        headers: {
          'access-control-allow-origin': new URL(page.url()).origin,
          'access-control-allow-credentials': 'true',
        },
        json: { code: 'EMAIL_NOT_VERIFIED', message: 'Email not verified' },
      }),
    )
    await page.goto('/es/organizacion')
    await page.waitForURL(/\/es\/ingresar/)
    await page.getByRole('button', { name: 'English' }).click()
    await page.waitForURL(/\/en\/ingresar/)
    await page.getByLabel('Email').fill(user.email)
    await page.getByLabel('Password').fill(user.password)
    await page.getByRole('button', { name: 'Sign in', exact: true }).click()
    await expect(page.getByRole('main').getByRole('alert')).toContainText('Confirm your email')

    await expect.poll(async () => (await localEmailsTo(user.email)).length).toBe(1)
    const [message] = await localEmailsTo(user.email)
    expect(message?.Subject).toMatch(/verify|confirm/i)
    const html = decodeURIComponent((message?.HTML ?? '').replaceAll('&amp;', '&'))
    expect(html).toContain(`${new URL(page.url()).origin}/en/ingresar?next=`)
  } finally {
    deleteLocalUser(user.email)
  }
})

test('sign-up asks for its email in the language on screen, also after switching it', async ({
  page,
}) => {
  const email = `e2e-lang-${randomUUID().slice(0, 8)}@cerca.test`
  try {
    await page.goto('/es')
    await page.getByRole('link', { name: 'Ingresar' }).first().click()
    await page.waitForURL(/\/es\/ingresar/)
    await page.getByRole('button', { name: 'English' }).click()
    await page.waitForURL(/\/en\/ingresar/)
    await page.getByRole('link', { name: 'Sign up' }).click()
    await page.waitForURL(/\/en\/registro/)
    await page.getByLabel('Name').fill('Idioma E2E')
    await page.getByLabel('Email').fill(email)
    await page.getByLabel('Password').fill(`E2ePass-${randomUUID()}`)
    await page.getByRole('checkbox').check()
    const [request] = await Promise.all([
      page.waitForRequest((r) => r.url().includes('/auth/sign-up/email') && r.method() === 'POST'),
      page.getByRole('button', { name: 'Create account' }).click(),
    ])
    expect(await request.headerValue('x-amplifygen3-locale')).toBe('en')
    expect((request.postDataJSON() as { callbackURL: string }).callbackURL).toMatch(
      /\/en\/ingresar$/,
    )
    await page.waitForURL(/\/en$/)
  } finally {
    deleteLocalUser(email)
  }
})
