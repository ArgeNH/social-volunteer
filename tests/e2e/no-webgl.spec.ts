import { expect, test } from '@playwright/test'

import { canRunLocalE2E, cleanupFixture, createE2EFixture, signInInBrowser } from './helpers'

// Some browsers cannot draw maps: the map gives way, never the page around it.
// The app needs any LOCATION_API_KEY: without one it does not try to create the map.
test.use({ launchOptions: { args: ['--disable-3d-apis'] } })

const unavailable = 'El mapa no está disponible en este momento. La lista sí funciona.'

test('the search keeps its list', async ({ page }) => {
  await page.goto('/es/buscar?country=CO')
  await expect(page.getByText(unavailable)).toBeVisible()
  await expect(page.getByRole('main').getByRole('article').first()).toBeVisible()
})

test('on a phone, opening the map keeps the search', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/es/buscar?country=CO')
  await page.getByRole('button', { name: 'Mapa', exact: true }).click()
  await expect(page.getByText(unavailable)).toBeVisible()
  await page.getByRole('button', { name: 'Lista', exact: true }).click()
  await expect(page.getByRole('main').getByRole('article').first()).toBeVisible()
})

test('the form of a Voluntariado still takes its coordinates', async ({ page, baseURL }) => {
  test.skip(!canRunLocalE2E(baseURL), 'Requires a local BASE_URL and local Amplify stack.')
  const data = await createE2EFixture()
  try {
    await signInInBrowser(page, data.orgUser)
    await page.goto(`/es/organizacion/oportunidades/${data.opportunityId}`)
    // The map, loaded apart from the form, has been tried once its place is gone.
    await expect(page.getByLabel('Latitud')).toBeVisible()
    await expect(
      page.getByRole('region', { name: 'Mapa para ubicar el voluntariado' }),
    ).toHaveCount(0)
    await page.getByLabel('Latitud').fill('4.65')
    await expect(page.getByLabel('Latitud')).toHaveValue('4.65')
  } finally {
    cleanupFixture(data)
  }
})
