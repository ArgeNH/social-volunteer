import { expect, test } from '@playwright/test'

import {
  canRunLocalE2E,
  cleanupFixture,
  createE2EFixture,
  organizationIdentity,
  signInInBrowser,
} from './helpers'

test('a verified organization edits its public data, and everyone sees it at once', async ({
  browser,
  baseURL,
}) => {
  test.skip(!canRunLocalE2E(baseURL), 'Requires a local BASE_URL and local Amplify stack.')
  const data = await createE2EFixture()
  const before = organizationIdentity(data.orgId)
  const contexts = await Promise.all(
    [1, 2].map(() => browser.newContext(baseURL ? { baseURL } : {})),
  )
  try {
    const [page, visitor] = await Promise.all(contexts.map((c) => c.newPage()))
    if (!page || !visitor) throw new Error('no pages')
    await visitor.goto(`/es/organizaciones/${data.orgId}`)
    await expect(visitor.locator('body')).toContainText('Organización verificada creada')

    await signInInBrowser(page, data.orgUser)
    await page.goto('/es/organizacion')
    await page.getByRole('tab', { name: 'Mi organización' }).click()
    const form = page.locator('form', { hasText: 'Guardar cambios' })

    // What was verified stays, and says why.
    for (const [label, value] of [
      ['Nombre de la organización', before.name],
      ['NIT o identificación legal', before.legal_id],
    ] as const) {
      await expect(form.getByLabel(label)).toHaveValue(value)
      await expect(form.getByLabel(label)).not.toBeEditable()
    }
    await expect(form.getByText('no se pueden cambiar')).toBeVisible()
    // This one never gave them, and is not asked now.
    await expect(form.getByLabel('Tu cargo')).toHaveCount(0)
    await expect(form.getByLabel('Teléfono de contacto')).toHaveCount(0)

    await expect(form.getByLabel('Ciudad')).toHaveValue('Bogotá')
    await form.getByLabel('Descripción').fill('Ahora sembramos árboles nativos en los cerros.')
    await form.getByLabel('Ciudad').fill('Chía')
    await form.getByLabel('Departamento').fill('Cundinamarca')
    await form.getByLabel('Instagram').fill('https://www.instagram.com/e2e')
    await form.getByLabel('Sitio web').fill('http://sin-candado.example.org')
    await form.getByRole('button', { name: 'Guardar cambios' }).click()
    await expect(form.getByText('Escribe una dirección que empiece por https://.')).toBeVisible()
    await expect(form.getByText('Guardamos los cambios')).toHaveCount(0)

    await form.getByLabel('Sitio web').fill('https://nueva.example.org')
    await form.getByRole('button', { name: 'Guardar cambios' }).click()
    await expect(form.getByText('Guardamos los cambios')).toBeVisible()
    expect(organizationIdentity(data.orgId)).toEqual(before)

    await visitor.reload()
    const main = visitor.locator('body')
    await expect(main).toContainText('Ahora sembramos árboles nativos en los cerros.')
    await expect(main).toContainText('Chía')
    await expect(main.locator('a[href="https://nueva.example.org"]')).toBeVisible()
    await expect(main.locator('a[href="https://www.instagram.com/e2e"]')).toBeVisible()
    await visitor.goto(`/es/voluntariados/${data.opportunityId}`)
    expect(await visitor.content()).toContain('https://nueva.example.org')

    // Emptying an optional field removes it.
    await form.getByLabel('Sitio web').fill('')
    await form.getByRole('button', { name: 'Guardar cambios' }).click()
    await expect(page.locator('a[href="https://nueva.example.org"]')).toHaveCount(0)
  } finally {
    await Promise.all(contexts.map((c) => c.close()))
    cleanupFixture(data)
  }
})
