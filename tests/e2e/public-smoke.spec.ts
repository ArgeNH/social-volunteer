import { expect, test, type Page } from '@playwright/test'

const PUBLIC_ROUTES = [
  { path: '/es', heading: /mano/i },
  { path: '/en', heading: /hand/i },
  { path: '/es/buscar', heading: /fin de semana|voluntariados/i },
  { path: '/en/buscar', heading: /weekend|opportunities/i },
  { path: '/es/impacto', heading: /tablero de impacto/i },
  { path: '/en/impacto', heading: /impact/i },
  { path: '/es/privacidad', heading: /aviso de privacidad/i },
  { path: '/en/privacidad', heading: /privacy notice/i },
] as const

test.describe('Public smoke (ES & EN)', () => {
  for (const route of PUBLIC_ROUTES) {
    test(`${route.path} loads cleanly with 200 and no console or network errors`, async ({
      page,
      baseURL,
    }) => {
      const origin = new URL(baseURL ?? 'http://localhost:3000').origin
      const consoleErrors: string[] = []
      const pageErrors: string[] = []
      const failedRequests: string[] = []
      const errorResponses: string[] = []

      page.on('console', (msg) => {
        if (msg.type() !== 'error') return
        const text = msg.text()
        // External Amazon Location map tiles can 403 when tested from a non-whitelisted local port.
        if (text.includes('maps.geo.') && text.includes('amazonaws.com')) return
        consoleErrors.push(text)
      })
      page.on('pageerror', (err) => {
        pageErrors.push(err.message)
      })
      page.on('requestfailed', (req) => {
        const failure = req.failure()?.errorText ?? 'unknown'
        // Ignore navigation-aborted requests or map tile cancellations on route teardown.
        if (failure === 'net::ERR_ABORTED') return
        if (req.url().includes('maps.geo.') && req.url().includes('amazonaws.com')) return
        failedRequests.push(`${req.method()} ${req.url()} (${failure})`)
      })
      page.on('response', (res) => {
        const status = res.status()
        if (status >= 400 && res.url().startsWith(origin)) {
          errorResponses.push(`${String(status)} ${res.url()}`)
        }
      })

      const response = await page.goto(route.path, { waitUntil: 'load' })
      expect(response?.status(), `HTTP status for ${route.path}`).toBe(200)

      const heading = page.locator('h1').first()
      await expect(heading).toBeVisible()
      await expect(heading).toHaveText(route.heading)
      await expect(page.getByRole('main')).toBeVisible()

      // Allow client hydration to settle without hanging on streaming map tiles.
      await page.waitForTimeout(500)

      expect(pageErrors, `Uncaught page errors on ${route.path}`).toEqual([])
      expect(consoleErrors, `Console errors on ${route.path}`).toEqual([])
      expect(failedRequests, `Failed requests on ${route.path}`).toEqual([])
      expect(errorResponses, `HTTP >=400 responses on ${route.path}`).toEqual([])
    })
  }
})

const MISSING_ROUTES = [
  { path: '/es/no-existe', lang: 'es', heading: /no encontramos esta página/i },
  { path: '/en/does/not-exist', lang: 'en', heading: /couldn't find this page/i },
] as const

test.describe('Missing pages (ES & EN)', () => {
  for (const { path, lang, heading } of MISSING_ROUTES) {
    test(`${path} responds 404 with the site's own page`, async ({ page }) => {
      const response = await page.goto(path)
      expect(response?.status()).toBe(404)

      await expect(page.locator('html')).toHaveAttribute('lang', lang)
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(heading)
      await expect(page.getByRole('banner')).toBeVisible()
      await expect(page.getByRole('contentinfo')).toBeVisible()

      // The header and footer link to the search too: check the page's own way out.
      await page.getByRole('main').getByRole('link').click()
      await expect(page).toHaveURL(new RegExp(`/${lang}/buscar$`))
    })
  }
})

const FOLDED_FILTERS = [
  {
    lang: 'es',
    name: 'Filtros',
    active: 'Filtros: 2 activos',
    mode: 'Modalidad',
    day: 'sábado',
    clear: 'Limpiar filtros',
  },
  {
    lang: 'en',
    name: 'Filters',
    active: 'Filters: 2 active',
    mode: 'Format',
    day: 'Saturday',
    clear: 'Clear filters',
  },
] as const

/** The header offers to sign in, folded in the menu on a phone, once JavaScript has read the session. */
const sessionKnown = (page: Page) =>
  page.getByRole('link', { name: 'Ingresar', includeHidden: true }).first()

/** The map, shown or not. Without a map key, as in a local stack, a notice takes its place. */
const mapOrNotice = (page: Page) =>
  page
    .getByRole('region', { name: 'Mapa', includeHidden: true })
    .or(page.getByText('El mapa no está disponible en este momento.'))

test.describe('Search filters on a phone (ES & EN)', () => {
  test.use({ viewport: { width: 390, height: 844 } })

  for (const { lang, name, active, mode, day, clear } of FOLDED_FILTERS) {
    test(`/${lang}/buscar shows a result first and folds the filters`, async ({ page }) => {
      await page.goto(`/${lang}/buscar`)
      const toggle = page.getByRole('button', { name, exact: true })
      await expect(toggle).toHaveAttribute('aria-expanded', 'false')
      await expect(page.getByLabel(mode)).toBeHidden()
      await expect(page.getByRole('main').getByRole('article').first()).toBeInViewport()

      // Filters chosen by hand survive folding, and the button says how many there are.
      await toggle.press('Enter')
      await expect(toggle).toHaveAttribute('aria-expanded', 'true')
      await page.getByLabel(mode).selectOption('remote')
      await page.getByRole('button', { name: day }).click()
      const counted = page.getByRole('button', { name: active, exact: true })
      await counted.press('Enter')
      await expect(counted).toHaveAttribute('aria-expanded', 'false')
      await expect(page.getByLabel(mode)).toBeHidden()
      await counted.press('Enter')
      await expect(page.getByLabel(mode)).toHaveValue('remote')

      await page.getByRole('button', { name: clear }).click()
      await expect(page.getByRole('button', { name, exact: true })).toBeVisible()
    })
  }

  test('filters chosen in a row are all kept, without asking the server for the page', async ({
    page,
  }) => {
    await page.goto('/es/buscar')
    await page.getByRole('button', { name: 'Filtros', exact: true }).press('Enter')
    await expect(page.getByLabel('Modalidad')).toBeVisible()
    // Left unanswered on purpose. Several in flight can answer out of order, and Next then reloads
    // an older address. The bare address with _rsc is only the header link's prefetch.
    const pageRequests: string[] = []
    await page.route(/\/es\/buscar\?(?!_rsc)/, (route) => {
      pageRequests.push(route.request().url())
    })

    await page.getByLabel('Modalidad').selectOption('remote')
    await page.getByRole('button', { name: 'sábado' }).click()
    await page.getByRole('button', { name: 'domingo' }).click()
    await page.getByRole('button', { name: 'Educación' }).click()
    await page.getByLabel('Ordenar por').selectOption('date')

    await expect(page.getByRole('button', { name: 'Filtros: 2 activos' })).toBeVisible()
    await expect(page.locator('#results-heading')).not.toHaveText('Buscando voluntariados…')
    await expect(page).toHaveURL('/es/buscar?cause=education&mode=remote&days=0%2C6&sort=date')
    expect(pageRequests).toEqual([])
  })

  test('going back from a result returns to the same place in the filtered list', async ({
    page,
  }) => {
    await page.goto('/es/buscar')
    await page.getByRole('button', { name: 'Filtros', exact: true }).press('Enter')
    const results = page.locator('#results-heading')
    const all = await results.innerText()
    await page.getByLabel('Modalidad').selectOption('remote')
    await expect(results).not.toHaveText(new RegExp(`^(${all}|Buscando.*)$`))

    const last = page.getByRole('article').last()
    const title = await last.getByRole('link').first().innerText()
    await last.getByRole('link').first().click()
    await expect(page).toHaveURL(/\/es\/voluntariados\//)
    await page.goBack()
    await expect(page).toHaveURL('/es/buscar?mode=remote')
    await expect(page.getByRole('link', { name: title }).first()).toBeInViewport()
  })

  test('a page of the address is there from the first paint', async ({ request }) => {
    // The HTML as the server sends it, before any script runs.
    const sent = async (asked: string) => {
      const html = await (await request.get(`/es/buscar?country=CO&page=${asked}`)).text()
      return {
        cards: html.match(/<article/g)?.length ?? 0,
        page: Number(/<button[^>]*aria-current="page"[^>]*>(\d+)</.exec(html)?.[1]),
      }
    }
    expect(await sent('2')).toEqual({ cards: 12, page: 2 })
    expect(await sent('0')).toEqual({ cards: 12, page: 1 })
    // Past the end, the last page.
    const last = await sent('999')
    expect(last.page).toBeGreaterThan(2)
    expect(last.cards).toBeGreaterThan(0)
  })

  for (const way of ['browser', 'link'] as const) {
    test(`going back with the ${way} returns to the same place of the page`, async ({ page }) => {
      const link = page.getByRole('link', { name: 'Volver a la búsqueda' })
      await page.goto('/es/buscar?country=CO')
      await page.getByRole('button', { name: 'Página 2', exact: true }).click()
      await expect(page).toHaveURL('/es/buscar?country=CO&page=2')
      // The list is still moving to its start (16px from the top): leaving now would save that place.
      await expect
        .poll(async () => Math.round((await page.locator('#results').boundingBox())?.y ?? 0))
        .toBe(16)
      const last = page.getByRole('main').getByRole('article').last()
      const title = await last.getByRole('link').first().innerText()
      await last.getByRole('link').first().click()
      await expect(page).toHaveURL(/\/es\/voluntariados\//)
      const opportunity = page.url()
      await (way === 'link' ? link.click() : page.goBack())
      await expect(page).toHaveURL('/es/buscar?country=CO&page=2')
      await expect(page.getByRole('link', { name: title }).first()).toBeInViewport()

      // Without a search before it, the link opens a new one.
      await page.goto('/es')
      await page.goto(opportunity)
      await link.click()
      await expect(page).toHaveURL('/es/buscar')
    })
  }

  test('choosing the same page in the menu closes it', async ({ page }) => {
    await page.goto('/es/buscar?mode=remote')
    await expect(sessionKnown(page)).toBeAttached()
    await page.getByText('Menú', { exact: true }).click()
    const link = page.getByRole('banner').getByRole('link', { name: 'Buscar', exact: true })
    await link.click()
    await expect(link).toBeHidden()
  })

  test('the map loads only once it is opened, and only once', async ({ page }) => {
    const map = mapOrNotice(page)
    const paid: string[] = []
    page.on('request', (r) => {
      if (r.url().includes('maps.geo.')) paid.push(r.url())
    })
    await page.goto('/es/buscar')
    // This link needs JavaScript: from here on a hidden map would load.
    await expect(sessionKnown(page)).toBeAttached()
    await page.waitForTimeout(1000)
    await expect(map).toHaveCount(0)
    expect(paid).toEqual([])

    for (let i = 0; i < 2; i++) {
      await page.getByRole('button', { name: 'Mapa' }).click()
      await expect(map).toBeVisible()
      await page.getByRole('button', { name: 'Lista' }).click()
      await expect(map).toBeHidden()
      await expect(map).toHaveCount(1)
    }
    expect(paid.filter((url) => url.includes('/descriptor')).length).toBeLessThanOrEqual(1)
  })

  test('a shared link shows the results of the server, without searching again', async ({
    page,
  }) => {
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    let searches = 0
    page.on('request', (r) => {
      if (r.method() === 'POST' && r.url().includes('/rpc/search_opportunities')) searches++
    })
    // As the hosting does: the server gets the parameters sorted, the browser keeps its own order.
    await page.addInitScript(() => {
      history.replaceState(null, '', '/es/buscar?mode=remote&days=6')
    })
    await page.goto('/es/buscar?days=6&mode=remote')
    await expect(sessionKnown(page)).toBeAttached()
    await page.waitForTimeout(1000)
    expect(errors).toEqual([])
    expect(searches).toBe(0)
  })

  test('on a desktop the filters and the map stay in view, without the buttons', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto('/es/buscar')
    await expect(page.getByLabel('Modalidad')).toBeVisible()
    await expect(page.getByRole('button', { name: /^Filtros/ })).toBeHidden()
    await expect(mapOrNotice(page)).toBeVisible()
  })
})

test.describe('The hands of the home', () => {
  const list = (page: Page) => page.getByRole('main').getByRole('heading', { level: 2 }).first()

  test('are drawn in 3D over their stills, and choose the cause of the list', async ({ page }) => {
    await page.goto('/es')
    const arms = page.getByRole('group', { name: 'Causas' })
    await expect(page.locator('main canvas').first()).toBeAttached({ timeout: 20_000 })
    await expect(arms.locator('.arm-still').first()).toBeHidden()
    await expect(arms.locator('[aria-pressed=true]')).toHaveCount(1)
    await arms.getByRole('button', { name: 'Animales' }).click()
    await expect(arms.locator('[aria-pressed=true]')).toHaveText('Animales')
    await expect(list(page)).toContainText('Animales')
  })

  test('on a phone, the arrows bring the next cause to the middle', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/es')
    const pressed = page.getByRole('group', { name: 'Causas' }).locator('[aria-pressed=true]')
    const before = await pressed.innerText()
    await page.getByRole('button', { name: 'Causa siguiente' }).click()
    await expect(pressed).not.toHaveText(before)
    await expect(list(page)).toContainText(await pressed.innerText())
    await expect(pressed).toBeInViewport({ ratio: 0.9 })
  })

  test('on a phone, two quick taps on an arrow move two causes', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/es')
    const arms = page.getByRole('group', { name: 'Causas' })
    const labels = await arms.getByRole('button').allInnerTexts()
    const from = labels.indexOf(await arms.locator('[aria-pressed=true]').innerText())
    await page.getByRole('button', { name: 'Causa siguiente' }).dblclick()
    await expect(arms.locator('[aria-pressed=true]')).toHaveText(
      labels[(from + 2) % labels.length] ?? '',
    )
  })

  test('stay as stills with reduced motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/es', { waitUntil: 'networkidle' })
    const stills = page.getByRole('group', { name: 'Causas' }).locator('.arm-still')
    await expect(stills.first()).toBeVisible()
    await expect(page.locator('main canvas')).toHaveCount(0)
  })

  test('on a phone, open centred on the chosen cause before hydration', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.route(/\.js(\?|$)/, (route) => route.abort()) // only the page's inline scripts run
    await page.goto('/es')
    const chosen = page.getByRole('group', { name: 'Causas' }).locator('[aria-pressed=true]')
    await expect(chosen).toBeInViewport()
    const box = await chosen.boundingBox()
    expect((box?.x ?? 0) + (box?.width ?? 0) / 2).toBeCloseTo(195, 0)
  })

  test('on a phone, a swipe or a turn before hydration is respected', async ({ page }) => {
    let hydrate: () => void = () => undefined
    const openHeld = async () => {
      const held = new Promise<void>((done) => (hydrate = done))
      await page.unrouteAll()
      await page.route(/\.js(\?|$)/, async (route) => {
        await held
        await route.continue()
      })
      await page.goto('/es', { waitUntil: 'commit' })
      // It comes after the script that centres the hands, which waits for the styles.
      await expect(list(page)).toBeVisible()
    }
    const arms = page.getByRole('group', { name: 'Causas' })
    const pressed = arms.locator('[aria-pressed=true]')

    await page.setViewportSize({ width: 390, height: 844 })
    await openHeld()
    const initial = await pressed.innerText()
    const other = initial === 'Emergencias' ? 'Ambiente' : 'Emergencias'
    await arms.getByRole('button', { name: other }).evaluate((arm) => {
      arm.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'instant' })
    })
    hydrate()
    await expect(pressed).toHaveText(other)
    await expect(list(page)).toContainText(other)

    // Wide enough for the row, then turned upright.
    await page.setViewportSize({ width: 844, height: 390 })
    await openHeld()
    await expect(pressed).toHaveText(initial)
    await page.setViewportSize({ width: 390, height: 844 })
    hydrate()
    await expect(page.locator('main canvas').first()).toBeAttached({ timeout: 20_000 })
    await expect(pressed).toHaveText(initial)
    await expect(pressed).toBeInViewport({ ratio: 0.9 })
  })
})
