import { expect, test } from '@playwright/test'

import {
  applicationIdOf,
  canRunLocalE2E,
  cleanupFixture,
  createE2EFixture,
  loggedEmails,
  signInInBrowser,
} from './helpers'

test('changing the date, then closing, with an approved person', async ({ browser, baseURL }) => {
  test.skip(!canRunLocalE2E(baseURL), 'Requires a local BASE_URL and local Amplify stack.')
  const options = baseURL ? { baseURL } : {}
  const contexts = await Promise.all([1, 2].map(() => browser.newContext(options)))
  const data = await createE2EFixture()
  try {
    const [orgPage, volunteerPage] = await Promise.all(contexts.map((c) => c.newPage()))
    if (!orgPage || !volunteerPage) throw new Error('no pages')
    const mine = volunteerPage.locator('li', { hasText: data.opportunityTitle })
    const card = orgPage.locator('li', {
      has: orgPage.getByRole('heading', { name: data.opportunityTitle }),
    })

    await test.step('A volunteer applies and is approved', async () => {
      await signInInBrowser(volunteerPage, data.volunteerUser)
      await volunteerPage.goto(`/es/voluntariados/${data.opportunityId}`)
      await volunteerPage.getByRole('button', { name: 'Postularme' }).click()
      const dialog = volunteerPage.getByRole('dialog')
      await dialog.getByRole('button', { name: 'Enviar postulación' }).click()
      await expect(volunteerPage.getByText('Pendiente', { exact: true })).toBeVisible()
      await signInInBrowser(orgPage, data.orgUser)
      await orgPage.goto('/es/organizacion')
      await orgPage.getByRole('button', { name: 'Aprobar' }).click()
      await expect(orgPage.getByRole('button', { name: 'Aprobar' })).toBeHidden()
    })

    await test.step('Changing the date asks what to do with that person', async () => {
      await orgPage.goto(`/es/organizacion/oportunidades/${data.opportunityId}`)
      // The map loads on its own; without it the form has no coordinates to send.
      await expect(orgPage.getByLabel('Latitud')).toBeVisible()
      const date = new Date(Date.now() + 20 * 86_400_000).toISOString().slice(0, 10)
      await orgPage.getByLabel('Fecha', { exact: true }).fill(date)
      await orgPage.getByLabel('Hora de inicio').fill('08:00')
      await orgPage.getByLabel('Hora de fin').fill('11:00')
      await orgPage.getByLabel('Edad mínima').fill('18')
      await orgPage.getByRole('button', { name: 'Guardar' }).click()
      const question = orgPage.getByRole('alert').filter({ hasText: '1 persona' })
      await expect(question).toBeVisible()
      // Editing again withdraws the question: it was about other values.
      await orgPage.getByLabel('Hora de fin').fill('12:00')
      await expect(question).toBeHidden()
      await orgPage.getByRole('button', { name: 'Guardar' }).click()
      await question.getByRole('button', { name: 'Pasarlas a la fecha nueva' }).click()
      await orgPage.waitForURL(/\/es\/organizacion$/)

      await volunteerPage.goto('/es/mis-postulaciones')
      await expect(mine).toHaveCount(1)
      await expect(mine).toContainText('Aprobada')
      await expect(mine).toContainText('8:00')
    })

    await test.step('Closing asks first and says how many people it affects', async () => {
      await orgPage.goto('/es/organizacion')
      await orgPage.getByRole('tab', { name: /Voluntariados/ }).click()
      await card.getByRole('button', { name: 'Cerrar', exact: true }).click()
      await expect(card.getByRole('alert')).toContainText('1 persona se postuló')
      await card.getByRole('button', { name: 'No cerrar' }).click()
      await expect(card.getByText('Publicadas')).toBeVisible()
      await card.getByRole('button', { name: 'Cerrar', exact: true }).click()
      await card.getByRole('button', { name: 'Sí, cerrar y avisar' }).click()
      await expect(card.getByText('Cerradas')).toBeVisible()
    })

    await test.step('The volunteer sees who canceled it, without a dead link', async () => {
      await volunteerPage.reload()
      await expect(mine).toContainText('Cancelada por la organización')
      await expect(mine.getByRole('link')).toHaveCount(0)
      const kinds = loggedEmails('application_id', applicationIdOf(data.volunteerUser)).map(
        (m) => m.kind,
      )
      expect(kinds).toContain('cancelled')
      // The organization is not told about what it canceled itself.
      expect(kinds).not.toContain('volunteer_cancelled')
    })
  } finally {
    await Promise.all(contexts.map((c) => c.close()))
    cleanupFixture(data)
  }
})
