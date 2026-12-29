import { expect, test, type Page } from '@playwright/test'

import { canRunLocalE2E, cleanupFixture, createE2EFixture, signInInBrowser } from './helpers'

// Some browsers cannot draw maps: the map gives way, never the page around it.
test.use({ launchOptions: { args: ['--disable-3d-apis'] } })

const unavailable = 'El mapa no está disponible en este momento. La lista sí funciona.'

/** The app tried to create the map and could not. It needs any LOCATION_API_KEY to try. */
const mapFails = (page: Page) =>
  page.waitForEvent('console', { predicate: (m) => m.text().startsWith('map error') })

test('the search keeps its list', async ({ page }) => {
  const failed = mapFails(page)
  await page.goto('/es/buscar?country=CO')
  await failed
  await expect(page.getByText(unavailable)).toBeVisible()
  await expect(page.getByRole('main').getByRole('article').first()).toBeVisible()
})

test('on a phone, opening the map keeps the search', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/es/buscar?country=CO')
  const failed = mapFails(page)
  await page.getByRole('button', { name: 'Mapa', exact: true }).click()
  await failed
  await expect(page.getByText(unavailable)).toBeVisible()
  await page.getByRole('button', { name: 'Lista', exact: true }).click()
  await expect(page.getByRole('main').getByRole('article').first()).toBeVisible()
})

test('the form of an opportunity still takes its coordinates', async ({ page, baseURL }) => {
  test.skip(!canRunLocalE2E(baseURL), 'Requires a local BASE_URL and local Amplify stack.')
  const data = await createE2EFixture()
  try {
    await signInInBrowser(page, data.orgUser)
    const failed = mapFails(page)
    await page.goto(`/es/organizacion/oportunidades/${data.opportunityId}`)
    await failed
    await page.getByLabel('Latitud').fill('4.65')
    await expect(page.getByLabel('Latitud')).toHaveValue('4.65')
  } finally {
    cleanupFixture(data)
  }
})
