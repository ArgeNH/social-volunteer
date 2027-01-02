import { expect, test } from '@playwright/test'

import {
  canRunLocalE2E,
  cleanupFixture,
  createClaimFixture,
  loggedEmails,
  organizationIdByName,
  setOrganizationIdentity,
  signInInBrowser,
} from './helpers'

test('register, report and decide: each one tells who has to know', async ({
  browser,
  baseURL,
}) => {
  test.skip(!canRunLocalE2E(baseURL), 'Requires a local BASE_URL and local Amplify stack.')
  const options = baseURL ? { baseURL } : {}
  const contexts = await Promise.all([1, 2].map(() => browser.newContext(options)))
  const data = await createClaimFixture()
  const name = `Registrada ${data.orgName}`
  // Of this run only, so that no other organization has it.
  const nit = `${String(Date.now())}-7`
  let orgId: string | undefined
  try {
    const [page, adminPage] = await Promise.all(contexts.map((c) => c.newPage()))
    if (!page || !adminPage) throw new Error('no pages')
    const toAdmin = { kind: 'to_review', recipient: data.adminUser.email }

    await test.step('Reporting tells the admin', async () => {
      await signInInBrowser(page, data.representative)
      await page.goto(`/es/voluntariados/${data.opportunityId}`)
      await page.getByRole('button', { name: 'Reportar' }).first().click()
      await page.getByRole('button', { name: 'Enviar reporte' }).click()
      await expect(page.getByRole('main').getByRole('status')).toBeVisible()
      expect(loggedEmails('report_target_id', data.opportunityId)).toContainEqual(toAdmin)
    })

    await test.step('Registering an organization tells the admin and whoever registered it', async () => {
      await page.goto('/es/organizacion/registro')
      await page.getByLabel('Nombre de la organización').fill(name)
      await page.getByLabel('NIT o identificación legal').fill(nit)
      await page.getByLabel('Descripción').fill('Organización registrada para la prueba E2E.')
      await page.getByLabel('Ciudad').fill('Cali')
      await page.getByLabel('Departamento').fill('Valle del Cauca')
      await page.getByLabel('Tu cargo').fill('Coordinación E2E')
      // The server refuses what the browser lets through, and says what to write.
      await page.getByLabel('Teléfono de contacto').fill('((((((()')
      await page.getByRole('button', { name: 'Enviar a revisión' }).click()
      await expect(page.getByText('Escribe un teléfono de 7 a 15 dígitos')).toBeVisible()
      await page.getByLabel('Teléfono de contacto').fill('+57 300 555 0100')
      await expect(page.getByRole('main').getByText(data.representative.email)).toBeVisible()
      await page.getByRole('button', { name: 'Enviar a revisión' }).click()
      await page.waitForURL(/\/es\/organizacion$/)
      orgId = organizationIdByName(name)
      expect(loggedEmails('organization_id', orgId)).toContainEqual(toAdmin)
      expect(loggedEmails('organization_id', orgId)).toContainEqual({
        kind: 'organization_received',
        recipient: data.representative.email,
      })
    })

    await test.step('Only an admin has the link, on desktop and on a phone', async () => {
      await page.reload()
      // The menu has loaded what it shows for this person.
      await expect(page.getByRole('banner').getByText('Mi organización').first()).toBeAttached()
      await expect(page.getByRole('banner').getByText('Administración')).toHaveCount(0)

      await signInInBrowser(adminPage, data.adminUser)
      const link = adminPage.getByRole('banner').getByRole('link', { name: 'Administración' })
      for (const [width, path] of [
        [390, '/es/perfil'],
        [1280, '/es/perfil'],
        [1536, '/es/perfil'],
        [1536, '/es'],
      ] as const) {
        await adminPage.setViewportSize({ width, height: 800 })
        await adminPage.goto(path)
        // Attached first: the link arrives once the header knows who this is.
        await expect(
          adminPage.getByRole('banner').getByText('Administración').first(),
        ).toBeAttached()
        const menu = adminPage.getByText('Menú', { exact: true })
        const account = adminPage.getByRole('button', { name: 'Tu cuenta' })
        await menu.or(account).filter({ visible: true }).click()
        await expect(link).toBeVisible()
        const extra = await adminPage.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        )
        expect(extra, `${path} at ${String(width)}px`).toBe(0)
      }
      await link.click()
      await adminPage.waitForURL(/\/es\/admin$/)
    })

    await test.step('The admin sees who registered it and what to check, and nothing blocks', async () => {
      const card = adminPage.locator('li', { hasText: name })
      await expect(card.getByText(data.representative.email)).toBeVisible()
      await expect(card.getByText('Coordinación E2E')).toBeVisible()
      await expect(card.getByRole('link', { name: '+57 300 555 0100' })).toHaveAttribute(
        'href',
        'tel:+573005550100',
      )
      await expect(card.getByText('No dio sitio web ni redes')).toBeVisible()
      await expect(card.getByText('Reenviada tras un rechazo')).toHaveCount(0)
      await expect(card.getByText('Mismo NIT')).toHaveCount(0)
      await expect(card.getByRole('link', { name: 'Abrir el RUES' })).toHaveAttribute(
        'href',
        'https://www.rues.org.co/',
      )
      await adminPage.context().grantPermissions(['clipboard-read', 'clipboard-write'])
      await card.getByRole('button', { name: 'Copiar NIT' }).click()
      await expect(card.getByText('NIT copiado')).toBeVisible()
      expect(await adminPage.evaluate(() => navigator.clipboard.readText())).toBe(nit)
      await expect(card.getByRole('checkbox')).toHaveCount(3)
      await expect(card.getByRole('button', { name: 'Aprobar' })).toBeEnabled()
      await expect(card.getByRole('button', { name: 'Rechazar' })).toBeEnabled()
    })

    await test.step('Rejecting tells its administrator', async () => {
      const card = adminPage.locator('li', { hasText: name })
      await card.getByRole('button', { name: 'Rechazar' }).click()
      await card.getByLabel('Motivo del rechazo').fill('Falta el sitio web')
      await card.getByRole('button', { name: 'Confirmar rechazo' }).click()
      await expect(card).toBeHidden()
      expect(loggedEmails('organization_id', String(orgId))).toContainEqual({
        kind: 'rejected',
        recipient: data.representative.email,
      })
    })

    await test.step('Sending it again confirms it again', async () => {
      await page.goto('/es/organizacion')
      await page.getByRole('tab', { name: 'Mi organización' }).click()
      const form = page.locator('form', { hasText: 'Reenviar a revisión' })
      await expect(form.getByText(data.representative.email)).toBeVisible()
      await expect(form.getByLabel('Tu cargo')).toHaveValue('Coordinación E2E')
      await form.getByLabel('Teléfono de contacto').fill('601 555 0199')
      // The website of an organization already listed, and written otherwise, the NIT of another.
      setOrganizationIdentity(data.orgId, nit.replace('-', '.'), 'https://duplicada.example.org')
      await form.getByLabel('Sitio web').fill('https://www.duplicada.example.org/inicio')
      await form.getByRole('button', { name: 'Reenviar a revisión' }).click()
      // Not the form: its button already changes while it is being sent.
      await expect(page.getByRole('heading', { name: 'Corregir y reenviar' })).toHaveCount(0)
      const received = loggedEmails('organization_id', String(orgId)).filter(
        (m) => m.kind === 'organization_received',
      )
      expect(received).toHaveLength(2)
    })

    await test.step('The admin is warned of the duplicate, and can approve all the same', async () => {
      await adminPage.goto('/es/admin')
      const card = adminPage.locator('li', { hasText: name })
      await expect(card.getByText('Reenviada tras un rechazo')).toBeVisible()
      await expect(card.getByText('601 555 0199')).toBeVisible()
      await expect(card.getByText('No dio sitio web ni redes')).toHaveCount(0)
      for (const warning of ['Mismo NIT', 'Mismo sitio web'])
        await expect(card.getByText(warning).locator('..')).toContainText(data.orgName)
      await card.getByRole('button', { name: 'Aprobar' }).click()
      await expect(card).toBeHidden()
    })
  } finally {
    await Promise.all(contexts.map((c) => c.close()))
    if (orgId) cleanupFixture({ orgId })
    data.cleanup()
  }
})
