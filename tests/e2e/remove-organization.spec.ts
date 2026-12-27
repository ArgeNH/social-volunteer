import { expect, test } from '@playwright/test'

import { canRunLocalE2E, createClaimFixture, signInInBrowser } from './helpers'

test('ask not to appear → approve → gone from every public surface', async ({
  browser,
  baseURL,
}) => {
  test.skip(!canRunLocalE2E(baseURL), 'Requires a local BASE_URL and local Amplify stack.')
  const options = baseURL ? { baseURL } : {}
  const contexts = await Promise.all([1, 2, 3].map(() => browser.newContext(options)))
  const data = await createClaimFixture()
  try {
    const [repPage, adminPage, visitor] = await Promise.all(contexts.map((c) => c.newPage()))
    if (!repPage || !adminPage || !visitor) throw new Error('no pages')
    const orgPath = `/es/organizaciones/${data.orgId}`
    const catalogs = ['/sitemap.xml', '/llms.txt', '/llms-full.txt']
    const listed = async (path: string) =>
      (await (await visitor.request.get(path)).text()).includes(data.opportunityId)

    await test.step('The form drops the NIT for this option', async () => {
      await signInInBrowser(repPage, data.representative)
      await repPage.goto(`${orgPath}/administrar`)
      await expect(repPage.getByLabel('NIT de la organización')).toBeVisible()
      await repPage.getByLabel('Prefiero que no aparezca').check()
      await expect(repPage.getByLabel('NIT de la organización')).toBeHidden()
      await repPage.getByLabel('Tu cargo').fill('Dirección')
      await repPage.getByLabel('Correo institucional').fill('contacto@example.org')
      await repPage.getByRole('button', { name: 'Enviar solicitud' }).click()
      await expect(repPage.getByText('Solicitud pendiente')).toBeVisible()
    })

    await test.step('The queue tells it apart and asks for an official channel', async () => {
      await signInInBrowser(adminPage, data.adminUser)
      await adminPage.goto('/es/admin?tab=solicitudes')
      const claim = adminPage.locator('li', { hasText: data.orgName })
      await expect(claim.getByText('Prefiero que no aparezca')).toBeVisible()
      await expect(claim.getByText('canal publicado en el sitio oficial')).toBeVisible()
      await claim.getByRole('button', { name: 'Aprobar y quitar' }).click()
      await expect(claim).toBeHidden()
    })

    await test.step('Nothing public shows it', async () => {
      expect((await visitor.goto(orgPath))?.status()).toBe(404)
      expect((await visitor.goto(`/es/voluntariados/${data.opportunityId}`))?.status()).toBe(404)
      for (const path of catalogs)
        await expect.poll(() => listed(path), { message: path }).toBe(false)
    })

    await test.step('The requester reads the result and manages nothing', async () => {
      await repPage.goto(`${orgPath}/administrar`)
      await expect(repPage.getByText('Solicitud aprobada')).toBeVisible()
      await expect(repPage.getByText('ya no aparecen en Una Mano')).toBeVisible()
      await repPage.goto('/es/organizacion')
      await expect(repPage.getByRole('link', { name: data.orgName })).toBeVisible()
      await expect(repPage.getByRole('link', { name: 'Registrar organización' })).toBeVisible()
    })
  } finally {
    await Promise.all(contexts.map((c) => c.close()))
    data.cleanup()
  }
})
