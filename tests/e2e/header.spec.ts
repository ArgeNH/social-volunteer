import { expect, test, type Page } from '@playwright/test'

// Without a graphics card, drawing the hands and the map holds the page for seconds, and the header
// arrives after the test gives up. Nothing here looks at them; no-webgl.spec.ts checks the pages.
test.use({ launchOptions: { args: ['--disable-3d-apis'] } })

const USER = {
  id: '00000000-0000-4000-8000-000000000001',
  email: 'prueba@example.com',
  name: 'Ana Prueba',
  emailVerified: true,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
}

const base64url = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url')

/** Signs in an administrator with an organization, with every answer of the backend made up. */
async function signInWithFakeBackend(page: Page, origin: string) {
  let release: () => void = () => undefined
  let held = Promise.resolve()
  const now = Math.floor(Date.now() / 1000)
  const claims = { sub: USER.id, email: USER.email, name: USER.name, role: 'authenticated' }
  const token = `${base64url({ alg: 'none' })}.${base64url({ ...claims, iat: now, exp: now + 900 })}.x`
  const answers: [path: RegExp, body: unknown][] = [
    [/\/sign-in\//, { token: 't', user: USER, redirect: false }],
    [
      /\/get-session$/,
      { session: { id: 's', userId: USER.id, token: 't', expiresAt: '2099-01-01' }, user: USER },
    ],
    [/\/auth\/token$/, { token }],
    [/\/my_organization$/, [{ id: 'o', name: 'Org' }]],
    [/\/profiles$/, [{ is_admin: true }]],
  ]
  await page.route(
    (url) => url.origin !== origin && /^\/(auth|rest)\//.test(url.pathname),
    async (route) => {
      const request = route.request()
      const path = new URL(request.url()).pathname
      if (request.method() !== 'OPTIONS') {
        await held
        // Slow enough for each answer to arrive on its own.
        await new Promise((done) => setTimeout(done, 150))
      }
      await route.fulfill({
        status: request.method() === 'OPTIONS' ? 204 : 200,
        headers: {
          'access-control-allow-origin': origin,
          'access-control-allow-headers':
            request.headers()['access-control-request-headers'] ?? '*',
          'access-control-allow-methods': '*',
          'access-control-allow-credentials': 'true',
          'access-control-expose-headers': 'X-AmplifyGen3-Set-Session',
          'content-type': 'application/json',
          ...(path.includes('/sign-in/') && {
            'X-AmplifyGen3-Set-Session': JSON.stringify([
              '__Host-amplifygen3.session_token=t; Max-Age=604800; Path=/',
            ]),
          }),
        },
        body: JSON.stringify(answers.find(([re]) => re.test(path))?.[1] ?? []),
      })
    },
  )
  await page.goto('/es/ingresar')
  await page.getByLabel('Correo').fill(USER.email)
  await page.getByLabel('Contraseña').fill('contrasena-de-prueba')
  await page.getByRole('button', { name: 'Ingresar', exact: true }).click()
  await page.waitForURL((url) => !url.pathname.endsWith('/ingresar'))
  return {
    /** Leaves the backend without answering until `release`. */
    hold: () => {
      held = new Promise((done) => {
        release = done
      })
    },
    release: () => {
      release()
    },
  }
}

test('the header keeps its links and their places while the session loads', async ({
  page,
  baseURL,
}) => {
  const answers = await signInWithFakeBackend(
    page,
    new URL(baseURL ?? 'http://localhost:3000').origin,
  )
  // Every place each visible piece of the header has been in.
  await page.addInitScript(() => {
    const seen: Record<string, string[]> = {}
    Object.assign(window, { seen })
    const look = () => {
      for (const el of document.querySelectorAll<HTMLElement>('header :is(a, button, summary)')) {
        if (!el.checkVisibility()) continue
        const { x, y, width } = el.getBoundingClientRect()
        const name = el.getAttribute('aria-label') ?? el.innerText
        const place = [x, y, width].map(Math.round).join()
        const places = (seen[name] ??= [])
        if (!places.includes(place)) places.push(place)
      }
      requestAnimationFrame(look)
    }
    look()
  })
  for (const width of [1024, 1440]) {
    await page.setViewportSize({ width, height: 800 })
    for (const path of ['/es', '/es/buscar', '/es/para-organizaciones']) {
      answers.hold()
      await page.goto(path)
      // Fonts move the text once; what matters is the session.
      await page.evaluate(() => document.fonts.ready)
      await page.evaluate(() => {
        const { seen } = window as unknown as { seen: Record<string, string[]> }
        for (const name of Object.keys(seen)) Reflect.deleteProperty(seen, name)
      })
      await page.waitForTimeout(200)
      await expect(page.getByRole('banner').getByText('Registrar organización')).toHaveCount(0)
      answers.release()
      await expect(page.getByRole('banner').getByText('Administración').first()).toBeAttached()
      await page.waitForTimeout(200)
      const seen = await page.evaluate(
        () => (window as unknown as { seen: Record<string, string[]> }).seen,
      )
      expect(Object.keys(seen).sort(), `${path} at ${String(width)}px`).toEqual(
        [
          'Buscar',
          'English',
          'Favoritos',
          'Impacto',
          'Para organizaciones',
          'Tu cuenta',
          'Una Mano',
        ].sort(),
      )
      for (const [name, places] of Object.entries(seen))
        expect(places, `${name} on ${path} at ${String(width)}px`).toHaveLength(1)
    }
  }

  const banner = page.getByRole('banner')
  const account = banner.getByRole('button', { name: 'Tu cuenta' })
  await expect(banner.getByText('Registrar organización')).toHaveCount(0)
  const admin = banner.getByRole('link', { name: 'Administración' })
  await account.click()
  await expect(admin).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(admin).toBeHidden()
  await expect(account).toBeFocused()
})

// Only Amplify had this fault, so it proves something with BASE_URL set to a deployed environment.
for (const [name, path] of [
  ['Favoritos', '/es/favoritos'],
  ['Aviso de privacidad', '/es/privacidad'],
  ['Créditos', '/es/creditos'],
] as const) {
  test(`going to ${path} keeps the document`, async ({ page, request }) => {
    const data = await request.get(`${path}?_rsc=e2e`, { headers: { rsc: '1' } })
    expect(data.headers()['content-type']).toContain('text/x-component')

    await page.goto('/es/buscar')
    await page.evaluate(() => {
      Object.assign(window, { same: true })
    })
    await page.getByRole('contentinfo').getByRole('link', { name }).click()
    // Signed out, favorites go on to the sign-in page.
    await expect(page).toHaveURL(new RegExp(`${path}|/es/ingresar`))
    expect(await page.evaluate(() => 'same' in window)).toBe(true)
  })
}
