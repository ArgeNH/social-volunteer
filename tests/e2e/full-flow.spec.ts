import { expect, test } from '@playwright/test'

import {
  applicationIdOf,
  canRunLocalE2E,
  cleanupFixture,
  createE2EFixture,
  loggedEmails,
  moveSessionToPast,
  signInInBrowser,
  type E2EFixture,
} from './helpers'

const CONFIRMED_HOURS = 3

test.describe('Full volunteering E2E flow', () => {
  test('search → detail → apply → approve → confirm hours → certificate → verify → impact', async ({
    browser,
    baseURL,
  }) => {
    test.skip(
      !canRunLocalE2E(baseURL),
      'Full E2E flow requires a local BASE_URL and local Amplify stack (amplify.local.json).',
    )

    let fixture: E2EFixture | undefined
    const contextOptions = baseURL ? { baseURL } : {}
    const volunteerContext = await browser.newContext(contextOptions)
    const orgContext = await browser.newContext(contextOptions)
    const anonContext = await browser.newContext(contextOptions)

    try {
      fixture = await createE2EFixture()
      const data = fixture
      const volunteerPage = await volunteerContext.newPage()
      const orgPage = await orgContext.newPage()
      const anonPage = await anonContext.newPage()

      await test.step('Volunteer signs in and opens the Voluntariado from /es/buscar', async () => {
        await signInInBrowser(volunteerPage, data.volunteerUser)
        // With the title: other results of the cause could leave it on another page.
        await volunteerPage.goto(
          `/es/buscar?cause=${data.cause}&q=${encodeURIComponent(data.opportunityTitle)}`,
        )
        const oppLink = volunteerPage.getByRole('link', { name: data.opportunityTitle })
        await expect(oppLink).toBeVisible()
        await oppLink.click()
        await expect(volunteerPage).toHaveURL(
          new RegExp(`/es/voluntariados/${data.opportunityId}$`),
        )
        await expect(volunteerPage.getByRole('heading', { level: 1 })).toHaveText(
          data.opportunityTitle,
        )
      })

      await test.step('Volunteer applies to the Session', async () => {
        await volunteerPage.getByRole('button', { name: 'Postularme' }).click()
        const dialog = volunteerPage.getByRole('dialog')
        await expect(dialog).toBeVisible()
        await dialog.getByRole('textbox').fill('¡Listo para colaborar en la jornada E2E!')
        const adultCheckbox = dialog.getByRole('checkbox')
        if (await adultCheckbox.isVisible()) {
          await adultCheckbox.check()
        }
        await dialog.getByRole('button', { name: 'Enviar postulación' }).click()
        await expect(dialog).toBeHidden()
        await expect(
          volunteerPage.getByRole('status').filter({ hasText: '¡Listo! Enviamos tu postulación.' }),
        ).toBeVisible()
        await expect(volunteerPage.getByText('Pendiente', { exact: true })).toBeVisible()
      })

      await test.step('Organization approves the application', async () => {
        await signInInBrowser(orgPage, data.orgUser)
        await orgPage.goto('/es/organizacion')
        await expect(orgPage.getByRole('heading', { level: 1 })).toHaveText(data.orgName)
        const appItem = orgPage.locator('li', { hasText: data.volunteerUser.name })
        await expect(appItem).toBeVisible()
        await appItem.getByRole('button', { name: 'Aprobar' }).click()
        await expect(appItem).toBeHidden()
      })

      await test.step('Organization confirms Horas confirmadas after Session ends', async () => {
        moveSessionToPast(data.sessionId, CONFIRMED_HOURS)
        // Where the reminder links: straight to the hours.
        await orgPage.goto('/es/organizacion?tab=horas')
        const hoursItem = orgPage.locator('li', { hasText: data.volunteerUser.name })
        await expect(hoursItem).toBeVisible()
        await expect(
          hoursItem.getByText('Al confirmar estas horas, autorizas su certificado.'),
        ).toBeVisible()
        await hoursItem.getByLabel('Horas').fill(String(CONFIRMED_HOURS))
        await hoursItem.getByRole('button', { name: 'Confirmar' }).click()
        await expect(hoursItem.getByText(`${String(CONFIRMED_HOURS)} h confirmadas`)).toBeVisible()
        expect(
          loggedEmails('application_id', applicationIdOf(data.volunteerUser)).filter(
            (m) => m.kind === 'certificate_available',
          ),
        ).toEqual([{ kind: 'certificate_available', recipient: data.volunteerUser.email }])
      })

      let verifyPath = ''
      let certificateCode = ''

      await test.step('Volunteer emits Certificado from /es/mis-postulaciones', async () => {
        await volunteerPage.goto('/es/mis-postulaciones')
        await volunteerPage.getByRole('tab', { name: /Historial/i }).click()
        const historyItem = volunteerPage.locator('li', { hasText: data.opportunityTitle })
        await expect(historyItem).toBeVisible()
        await expect(
          historyItem.getByText(`Horas confirmadas: ${String(CONFIRMED_HOURS)} h`),
        ).toBeVisible()
        await Promise.all([
          volunteerPage.waitForURL(/\/es\/verificar\/[A-Z0-9]+$/),
          historyItem.getByRole('button', { name: 'Obtener certificado' }).click(),
        ])
        const certUrl = new URL(volunteerPage.url())
        verifyPath = certUrl.pathname
        certificateCode = verifyPath.split('/').pop() ?? ''
        expect(certificateCode).toMatch(/^[A-Z0-9]{8,}$/)
      })

      await test.step('Anonymous visitor verifies Certificado at /es/verificar/[codigo]', async () => {
        const res = await anonPage.goto(verifyPath)
        expect(res?.status()).toBe(200)
        await expect(anonPage.getByRole('heading', { level: 1 })).toHaveText(
          'Certificado de voluntariado',
        )
        await expect(anonPage.getByText(data.volunteerUser.name)).toBeVisible()
        await expect(
          anonPage.getByText(`dio ${String(CONFIRMED_HOURS)} horas de voluntariado en`),
        ).toBeVisible()
        await expect(anonPage.getByText(data.opportunityTitle)).toBeVisible()
        await expect(anonPage.getByText(data.orgName)).toBeVisible()
        await expect(anonPage.getByText(certificateCode, { exact: true })).toBeVisible()
      })

      await test.step('Public /es/impacto reflects the confirmed hours and active volunteer', async () => {
        const res = await anonPage.goto('/es/impacto')
        expect(res?.status()).toBe(200)
        await expect(anonPage.getByRole('heading', { level: 1 })).toHaveText('Tablero de impacto')

        const expectedHours = data.baseline.confirmedHours + CONFIRMED_HOURS
        const expectedVolunteers = data.baseline.activeVolunteers + 1
        const expectedOrgs = data.baseline.verifiedOrganizations + 1
        const expectedOpps = data.baseline.publishedOpportunities + 1

        const fmt = new Intl.NumberFormat('es', {
          minimumFractionDigits: 0,
          maximumFractionDigits: 1,
        })

        const metricsSection = anonPage.locator('section[aria-label="Tablero de impacto"]')
        const metricCard = (heading: string) =>
          metricsSection.locator('div.panel', {
            has: anonPage.getByRole('heading', { name: heading, exact: true }),
          })

        await expect(metricCard('Horas confirmadas').locator('p').first()).toHaveText(
          fmt.format(expectedHours),
        )
        await expect(metricCard('Voluntarios activos').locator('p').first()).toHaveText(
          fmt.format(expectedVolunteers),
        )
        await expect(metricCard('Organizaciones verificadas').locator('p').first()).toHaveText(
          fmt.format(expectedOrgs),
        )
        await expect(metricCard('Voluntariados publicados').locator('p').first()).toHaveText(
          fmt.format(expectedOpps),
        )

        await expect(anonPage.getByText('El tablero apenas empieza a llenarse')).toBeHidden()
      })
    } finally {
      await Promise.all([volunteerContext.close(), orgContext.close(), anonContext.close()])
      if (fixture) cleanupFixture(fixture)
    }
  })
})
