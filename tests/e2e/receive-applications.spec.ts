import { expect, test } from '@playwright/test'

import {
  applicationIdOf,
  approveAutomatically,
  canRunLocalE2E,
  createClaimFixture,
  loggedEmails,
  signInInBrowser,
} from './helpers'

test('claim → approve → add a Fecha → receive applications here → apply', async ({
  browser,
  baseURL,
}) => {
  test.skip(!canRunLocalE2E(baseURL), 'Requires a local BASE_URL and local Amplify stack.')
  const options = baseURL ? { baseURL } : {}
  const contexts = await Promise.all([1, 2, 3].map(() => browser.newContext(options)))
  const data = await createClaimFixture()
  try {
    const [repPage, adminPage, volunteerPage] = await Promise.all(contexts.map((c) => c.newPage()))
    if (!repPage || !adminPage || !volunteerPage) throw new Error('no pages')
    const detail = `/es/voluntariados/${data.opportunityId}`

    await test.step('The representative asks to manage the organization', async () => {
      await signInInBrowser(repPage, data.representative)
      // Registering an organization that is already listed leads to its request.
      await repPage.goto('/es/organizacion/registro')
      await repPage.getByLabel('Sitio web').fill('https://WWW.example.org/nosotros')
      await repPage.getByRole('link', { name: `Administrar ${data.orgName}` }).click()
      await repPage.waitForURL(`**/es/organizaciones/${data.orgId}/administrar`)
      await repPage.getByLabel('Tu cargo').fill('Coordinación')
      await repPage.getByLabel('NIT de la organización').fill('900.123.456-7')
      await repPage.getByLabel('Correo institucional').fill('contacto@example.org')
      await repPage.getByRole('button', { name: 'Enviar solicitud' }).click()
      await expect(repPage.getByText('Solicitud pendiente')).toBeVisible()
    })

    await test.step('An admin approves it', async () => {
      await signInInBrowser(adminPage, data.adminUser)
      await adminPage.goto('/es/admin?tab=solicitudes')
      const claim = adminPage.locator('li', { hasText: data.orgName })
      await claim.getByRole('button', { name: 'Aprobar' }).click()
      await expect(claim).toBeHidden()
    })

    await test.step('The Public Call still takes applications at its site', async () => {
      await signInInBrowser(volunteerPage, data.volunteerUser)
      await volunteerPage.goto(detail)
      await expect(volunteerPage.getByText('Convocatoria pública')).toBeVisible()
      await expect(
        volunteerPage.locator('a[href="https://example.org/voluntariado"]'),
      ).toBeVisible()
      await expect(volunteerPage.getByRole('button', { name: 'Postularme' })).toBeHidden()
    })

    const card = repPage.locator('li', {
      has: repPage.getByRole('heading', { name: data.opportunityTitle }),
    })
    const activate = async () => {
      await card.getByRole('button', { name: 'Recibir postulaciones aquí' }).click()
      await card.getByRole('button', { name: 'Sí, recibirlas aquí' }).click()
    }

    await test.step('The panel says what is missing', async () => {
      await repPage.goto('/es/organizacion')
      await activate()
      await expect(card.getByRole('alert')).toContainText('Confirmar los cupos de las fechas')
      await expect(card.getByRole('alert')).toContainText('Indicar la edad mínima')
    })

    await test.step('The representative adds a Fecha with spots', async () => {
      await card.getByRole('link', { name: 'Completar los datos' }).click()
      const spots = repPage.getByLabel('Cupos por fecha')
      await expect(spots).toHaveValue('')
      // The map loads on its own; without it the form has no coordinates to send.
      await expect(repPage.getByLabel('Latitud')).toBeVisible()
      const date = new Date(Date.now() + 10 * 86_400_000).toISOString().slice(0, 10)
      await repPage.getByLabel('Fecha', { exact: true }).fill(date)
      await repPage.getByLabel('Hora de inicio').fill('08:00')
      await repPage.getByLabel('Hora de fin').fill('11:00')
      await spots.fill('7')
      await repPage.getByLabel('Horas por jornada').fill('3')
      await repPage.getByLabel('Edad mínima').fill('18')
      await repPage.getByRole('button', { name: 'Guardar' }).click()
      await repPage.waitForURL(/\/es\/organizacion$/)
    })

    await test.step('It turns on and stops being a Public Call', async () => {
      await activate()
      await expect(card.getByRole('link', { name: 'sitio oficial' })).toBeHidden()
      await volunteerPage.goto(detail)
      await expect(volunteerPage.getByText('Convocatoria pública')).toBeHidden()
      await expect(volunteerPage.locator('a[href="https://example.org/voluntariado"]')).toHaveCount(
        0,
      )
    })

    await test.step('A volunteer applies in Una Mano', async () => {
      await volunteerPage.getByRole('button', { name: 'Postularme' }).click()
      const dialog = volunteerPage.getByRole('dialog')
      await dialog.getByRole('button', { name: 'Enviar postulación' }).click()
      await expect(volunteerPage.getByText('Pendiente', { exact: true })).toBeVisible()
      await repPage.reload()
      await expect(repPage.locator('li', { hasText: data.volunteerUser.name })).toBeVisible()
      expect(loggedEmails('application_id', applicationIdOf(data.volunteerUser))).toEqual([
        { kind: 'received', recipient: data.representative.email },
        { kind: 'application_pending', recipient: data.volunteerUser.email },
      ])
    })

    await test.step('Canceling tells the organization', async () => {
      await volunteerPage.goto('/es/mis-postulaciones')
      const cancel = volunteerPage.getByRole('button', { name: 'Cancelar', exact: true })
      await cancel.click()
      await expect(cancel).toHaveCount(0)
      expect(loggedEmails('application_id', applicationIdOf(data.volunteerUser))).toContainEqual({
        kind: 'volunteer_cancelled',
        recipient: data.representative.email,
      })
    })

    await test.step('An automatic approval only sends its own email', async () => {
      approveAutomatically(data.opportunityId)
      await adminPage.goto(detail)
      await adminPage.getByRole('button', { name: 'Postularme' }).click()
      const dialog = adminPage.getByRole('dialog')
      const adult = dialog.getByRole('checkbox')
      if (await adult.isVisible()) await adult.check()
      await dialog.getByRole('button', { name: 'Enviar postulación' }).click()
      await expect(dialog).toBeHidden()
      expect(loggedEmails('application_id', applicationIdOf(data.adminUser))).toEqual([
        { kind: 'received', recipient: data.representative.email },
        { kind: 'approved', recipient: data.adminUser.email },
      ])
    })
  } finally {
    await Promise.all(contexts.map((c) => c.close()))
    data.cleanup()
  }
})
