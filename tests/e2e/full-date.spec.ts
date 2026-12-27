import { expect, test } from '@playwright/test'

import {
  canRunLocalE2E,
  cleanupFixture,
  createE2EFixture,
  createLocalUser,
  deleteLocalUser,
  fillSession,
  signInInBrowser,
} from './helpers'

test.beforeEach(({ baseURL }) => {
  test.skip(!canRunLocalE2E(baseURL), 'Requires a local BASE_URL and local Amplify stack.')
})

test('a full date takes nobody else, and who had applied keeps their status', async ({
  browser,
  baseURL,
}) => {
  const options = baseURL ? { baseURL } : {}
  const contexts = await Promise.all([1, 2, 3, 4].map(() => browser.newContext(options)))
  const data = await createE2EFixture()
  const taken = await createLocalUser('taken', 'Taken E2E')
  const late = await createLocalUser('late', 'Late E2E')
  try {
    fillSession(data.sessionId, taken, data.volunteerUser)
    const [visitor, waitingPage, latePage, takenPage] = await Promise.all(
      contexts.map((c) => c.newPage()),
    )
    if (!visitor || !waitingPage || !latePage || !takenPage) throw new Error('no pages')
    const path = `/voluntariados/${data.opportunityId}`

    await test.step('A visitor sees it is full, in both languages', async () => {
      await visitor.goto(`/en${path}`)
      await expect(visitor.getByText('Full', { exact: true })).toBeVisible()
      await visitor.goto(`/es${path}`)
      await expect(visitor.getByText('Completo', { exact: true })).toBeVisible()
      // Whoever applied and has no session still gets back to their status.
      await expect(visitor.getByRole('link', { name: '¿Ya te postulaste? Ingresa' })).toBeVisible()
      await expect(visitor.getByRole('link', { name: 'Ingresa para postularte' })).toHaveCount(0)
    })

    await test.step('Who was waiting sees the status and cancels', async () => {
      await signInInBrowser(waitingPage, data.volunteerUser)
      await waitingPage.goto(`/es${path}`)
      await expect(waitingPage.getByText('Pendiente', { exact: true })).toBeVisible()
      await expect(waitingPage.getByText('Completo', { exact: true })).toBeVisible()
      await waitingPage.getByRole('button', { name: 'Cancelar', exact: true }).click()
      await expect(waitingPage.getByText('Pendiente', { exact: true })).toBeHidden()
      await expect(waitingPage.getByRole('button', { name: 'Postularme' })).toHaveCount(0)
    })

    await test.step('A canceled spot opens the date again', async () => {
      await signInInBrowser(latePage, late)
      await latePage.goto(`/es${path}`)
      await expect(latePage.getByText('Completo', { exact: true })).toBeVisible()
      await signInInBrowser(takenPage, taken)
      await takenPage.goto(`/es${path}`)
      await takenPage.getByRole('button', { name: 'Cancelar', exact: true }).click()
      await expect(takenPage.getByRole('button', { name: 'Postularme' })).toBeVisible()
      await latePage.reload()
      await expect(latePage.getByRole('button', { name: 'Postularme' })).toBeVisible()
    })
  } finally {
    await Promise.all(contexts.map((c) => c.close()))
    cleanupFixture(data)
    deleteLocalUser(taken.email)
    deleteLocalUser(late.email)
  }
})

test('a home city that is not found is announced and gets the focus', async ({ page }) => {
  const user = await createLocalUser('city', 'City E2E')
  try {
    await signInInBrowser(page, user)
    await page.goto('/es/perfil')
    const city = page.getByLabel('Ciudad base en Colombia')
    // It asks the real Amazon Location, which can take several seconds.
    const slow = { timeout: 15_000 }
    await city.fill('Ciudad Inventada')
    await page.getByRole('button', { name: 'Guardar' }).click()
    await expect(page.getByRole('main').getByRole('alert')).toContainText('esa ciudad', slow)
    await expect(city).toBeFocused()
    // A second failure is a new alert, not the same text left in place.
    const first = await page.locator('#profile-home-city-error').elementHandle()
    await city.fill('Otra Ciudad Inventada')
    await city.press('Enter')
    await expect.poll(() => first.evaluate((el) => el.isConnected)).toBe(false)
    await expect(page.getByRole('main').getByRole('alert')).toContainText('esa ciudad', slow)
    await expect(city).toBeFocused()
  } finally {
    deleteLocalUser(user.email)
  }
})
