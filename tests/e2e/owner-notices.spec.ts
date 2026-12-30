import { expect, test } from '@playwright/test'

import {
  canRunLocalE2E,
  cleanupFixture,
  confirmHours,
  createE2EFixture,
  createLocalUser,
  deleteLocalUser,
  loggedEmails,
  makeAdmin,
  moveSessionToPast,
  reviewIdOf,
  signInInBrowser,
} from './helpers'

test('the owner hears of a new review, not of its edits, and of a hidden opportunity', async ({
  browser,
  baseURL,
}) => {
  test.skip(!canRunLocalE2E(baseURL), 'Requires a local BASE_URL and local Amplify stack.')
  const options = baseURL ? { baseURL } : {}
  const contexts = await Promise.all([1, 2].map(() => browser.newContext(options)))
  const data = await createE2EFixture()
  const admin = await createLocalUser('admin', 'Admin E2E avisos')
  try {
    makeAdmin(admin)
    const [page, adminPage] = await Promise.all(contexts.map((c) => c.newPage()))
    if (!page || !adminPage) throw new Error('no pages')

    await test.step('Reporting tells the owner nothing', async () => {
      await signInInBrowser(page, data.volunteerUser)
      await page.goto(`/es/voluntariados/${data.opportunityId}`)
      await page.getByRole('button', { name: 'Reportar' }).first().click()
      await page.getByRole('button', { name: 'Enviar reporte' }).click()
      await expect(page.getByRole('main').getByRole('status')).toBeVisible()
      expect(loggedEmails('opportunity_id', data.opportunityId)).toEqual([])
    })

    await test.step('Publishing a review tells the owner; editing it does not', async () => {
      moveSessionToPast(data.sessionId, 3)
      confirmHours(data.sessionId, data.volunteerUser, 3)
      await page.goto('/es/mis-postulaciones')
      const form = page.locator('form', { hasText: data.orgName })
      const saved = page.getByRole('status').filter({ hasText: 'Reseña guardada.' })
      await form.getByLabel('4 estrellas').check()
      await form.getByRole('button', { name: 'Publicar reseña' }).click()
      await expect(saved).toBeVisible()
      const once = [{ kind: 'review_created', recipient: data.orgUser.email }]
      const reviewId = reviewIdOf(data.volunteerUser)
      expect(loggedEmails('review_id', reviewId)).toEqual(once)

      await form.getByLabel('Comentario (opcional)').fill('Muy bien organizado')
      await form.getByRole('button', { name: 'Guardar cambios' }).click()
      await expect(saved).toBeHidden()
      await expect(saved).toBeVisible()
      expect(loggedEmails('review_id', reviewId)).toEqual(once)
    })

    await test.step('Hiding the opportunity tells the owner', async () => {
      await signInInBrowser(adminPage, admin)
      await adminPage.goto('/es/admin?tab=reportes')
      const card = adminPage.locator('li', { hasText: data.opportunityTitle })
      await card.getByRole('button', { name: 'Ocultar Voluntariado' }).click()
      await expect(card).toBeHidden()
      expect(loggedEmails('opportunity_id', data.opportunityId)).toEqual([
        { kind: 'opportunity_hidden', recipient: data.orgUser.email },
      ])
    })
  } finally {
    await Promise.all(contexts.map((c) => c.close()))
    try {
      cleanupFixture(data)
    } finally {
      deleteLocalUser(admin.email)
    }
  }
})
