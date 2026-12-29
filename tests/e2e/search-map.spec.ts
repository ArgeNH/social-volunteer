import { expect, test, type Locator, type Page } from '@playwright/test'

// The browser's searches are answered here, and the map gets an empty style: no AWS, no seed.
// The app needs any LOCATION_API_KEY: without one it does not try to load the map.
const CENTER = { lat: 4.65, lng: -74.1 }
const RADIUS_KM = 10
const SEARCH = `/es/buscar?lat=${String(CENTER.lat)}&lng=${String(CENTER.lng)}`

/** One result `eastKm` east of the centre, so its pin's place on the canvas is known. */
function row(n: number, eastKm: number) {
  return {
    id: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
    title: `Voluntariado ${String(n)}`,
    cause: 'environment',
    org_name: 'Organización de prueba',
    is_remote: false,
    is_sample: false,
    source_url: null,
    city: 'Bogotá',
    region: 'Bogotá D.C.',
    lat: CENTER.lat,
    lng: CENTER.lng + eastKm / (111.32 * Math.cos((CENTER.lat * Math.PI) / 180)),
    distance_km: Math.abs(eastKm),
    next_session_at: '2027-02-01T15:00:00Z',
  }
}

const ROWS = [0, 5, -5, 2.5, -2.5, 7, -7, 8.5].map((km, i) => row(i + 1, km))

/** Answers the map's requests with an empty style, and keeps their addresses. */
async function stubMap(page: Page, mapLoads = true) {
  const mapRequests: string[] = []
  await page.route('https://maps.geo.*/**', async (route) => {
    mapRequests.push(route.request().url())
    if (mapLoads) await route.fulfill({ json: { version: 8, sources: {}, layers: [] } })
    else await route.abort()
  })
  return mapRequests
}

async function openSearch(
  page: Page,
  {
    mapLoads = true,
    rows = ROWS,
    search = SEARCH,
  }: { mapLoads?: boolean; rows?: object[]; search?: string } = {},
) {
  const mapRequests = await stubMap(page, mapLoads)
  await page.route('**/rpc/search_opportunities**', (route) => route.fulfill({ json: rows }))
  await page.goto(search)
  // The first results come from the server: a change of filter asks from the browser.
  await page.getByRole('button', { name: 'Ambiente' }).click()
  await expect(card(page, 1)).toBeVisible()
  return mapRequests
}

const title = (page: Page, n: number) =>
  page.getByRole('link', { name: `Voluntariado ${String(n)}`, exact: true })

const card = (page: Page, n: number) => page.getByRole('article').filter({ has: title(page, n) })

const pageWidth = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth)

const canvas = (page: Page) => page.locator('canvas.maplibregl-canvas')

/** Where a pin is drawn while the map stays fitted to the search radius. Scrolls to show the map. */
async function pinPlace(map: Locator, eastKm: number) {
  const look = async () => {
    await map.evaluate((c) => {
      c.scrollIntoView({ block: 'center', behavior: 'instant' })
    })
    return map.boundingBox()
  }
  // A scroll to a card may still be running: wait until the map stays in its place.
  let box = await look()
  await expect
    .poll(async () => {
      const before = box
      await map.page().waitForTimeout(100)
      box = await look()
      return box !== null && box.y === before?.y && box.height === before.height
    })
    .toBe(true)
  if (!box) throw new Error('The map is not on screen')
  const pxPerKm = (Math.min(box.width, box.height) / 2 - 24) / RADIUS_KM
  return { x: box.x + box.width / 2 + eastKm * pxPerKm, y: box.y + box.height / 2 }
}

/** The cursor turns into a hand over a pin: true when one is under that point. */
async function expectPinAt(page: Page, at: { x: number; y: number }) {
  let nudge = 0
  await expect
    .poll(async () => {
      nudge = nudge === 0 ? 1 : 0
      await page.mouse.move(at.x + nudge, at.y)
      return canvas(page).evaluate((c) => c.style.cursor)
    })
    .toBe('pointer')
}

async function selectPin(page: Page, n: number, eastKm: number) {
  const at = await pinPlace(canvas(page), eastKm)
  await expectPinAt(page, at)
  await page.mouse.click(at.x, at.y)
  await expectSelected(page, n)
}

/** The one card marked as selected, or none. */
async function expectSelected(page: Page, n: number | null) {
  const current = page.locator('article[aria-current="true"]')
  await expect(current).toHaveCount(n === null ? 0 : 1)
  if (n !== null) await expect(card(page, n)).toHaveAttribute('aria-current', 'true')
}

/** Opens the map on a phone and taps the pin of the last card, the farthest down the list. */
async function tapLastPin(page: Page, beforeTap?: () => Promise<void>) {
  await page.getByRole('button', { name: 'Mapa', exact: true }).click()
  const pin = await pinPlace(canvas(page), 8.5)
  await expectPinAt(page, pin)
  await beforeTap?.()
  await page.touchscreen.tap(pin.x, pin.y)
  await expect(card(page, 8)).toBeVisible()
}

test.describe('Search map', () => {
  test('hovering or focusing a card does not move the map', async ({ page }) => {
    await openSearch(page)
    await expectPinAt(page, await pinPlace(canvas(page), 8.5))

    await card(page, 3).hover()
    // Longer than the map's own movement.
    await page.waitForTimeout(500)
    await expectPinAt(page, await pinPlace(canvas(page), 8.5))

    await title(page, 3).focus()
    await page.waitForTimeout(500)
    await expectPinAt(page, await pinPlace(canvas(page), 8.5))
  })

  test('a selected pin stays selected until the empty map or a new search', async ({ page }) => {
    await openSearch(page)
    await selectPin(page, 2, 5)
    // The pin was in view: the map stays where it was.
    await page.waitForTimeout(500)
    await expectPinAt(page, await pinPlace(canvas(page), 8.5))

    await card(page, 3).hover()
    await title(page, 4).focus()
    await expectSelected(page, 2)

    await selectPin(page, 3, -5)
    await expectSelected(page, 3)

    const empty = await pinPlace(canvas(page), 0)
    await page.mouse.click(empty.x, empty.y + 100)
    await expectSelected(page, null)

    await selectPin(page, 2, 5)
    await page.getByRole('button', { name: 'Animales' }).click()
    await expect(card(page, 2)).toBeVisible()
    await expectSelected(page, null)
    // Nor does it come back with the search it belonged to.
    await page.getByRole('button', { name: 'Ambiente' }).click()
    await expect(card(page, 2)).toBeVisible()
    await expectSelected(page, null)
  })

  test('the highlighted pin and the selected one look different', async ({ page }) => {
    await openSearch(page)
    await expectPinAt(page, await pinPlace(canvas(page), 5))
    await page.mouse.move(0, 0)
    const look = async () => {
      const at = await pinPlace(canvas(page), 5)
      const clip = { x: Math.round(at.x) - 20, y: Math.round(at.y) - 20, width: 40, height: 40 }
      return (await page.screenshot({ clip })).toString('base64')
    }
    const normal = await look()

    await title(page, 2).focus()
    await expect.poll(look).not.toBe(normal)
    await page.waitForTimeout(300)
    const highlighted = await look()
    await title(page, 2).blur()
    await expect.poll(look).toBe(normal)

    await selectPin(page, 2, 5)
    await page.mouse.move(0, 0)
    await expect.poll(look).not.toBe(normal)
    await page.waitForTimeout(300)
    const selected = await look()
    expect(selected).not.toBe(highlighted)
    // Selected wins when it is both.
    await title(page, 2).focus()
    await page.waitForTimeout(300)
    expect(await look()).toBe(selected)
  })

  test('the map moves to a selected pin that is out of view', async ({ page }) => {
    await openSearch(page)
    const pin = await pinPlace(canvas(page), 8.5)
    await expectPinAt(page, pin)
    const box = await canvas(page).boundingBox()
    if (!box) throw new Error('The map is not on screen')
    const edge = box.x + box.width

    // Drag until the pin's centre is 3px past the edge and only its rim shows.
    await page.mouse.move(pin.x - 50, pin.y + 100)
    await page.mouse.down()
    await page.mouse.move(pin.x, pin.y + 100, { steps: 5 })
    await page.mouse.move(edge + 3 - 50, pin.y + 100, { steps: 5 })
    await page.waitForTimeout(300) // Without inertia.
    await page.mouse.up()
    await expectPinAt(page, { x: edge - 3, y: pin.y })
    await page.mouse.click(edge - 3, pin.y)

    await expectSelected(page, 8)
    // Its neighbour, the pin at 7 km, is 1.5 km west of the new centre. Nothing was there before.
    await expectPinAt(page, await pinPlace(canvas(page), -1.5))
  })
})

test.describe('Search map on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })

  test('tapping a pin shows the list with its card in view', async ({ page }) => {
    const mapRequests = await openSearch(page)
    expect(mapRequests).toEqual([])
    await tapLastPin(page)
    await expectSelected(page, 8)
    await expect(card(page, 8)).toBeInViewport({ ratio: 0.9 })

    // The same pin again, after going back up to the map.
    await tapLastPin(page)
    await expect(card(page, 8)).toBeInViewport({ ratio: 0.9 })
  })

  for (const reducedMotion of ['reduce', 'no-preference'] as const) {
    test(`the list moves to the card with motion set to ${reducedMotion}`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion })
      await openSearch(page)
      await tapLastPin(page, async () => {
        await page.evaluate(() => {
          const seen = new Set<number>()
          const look = () => {
            seen.add(Math.round(window.scrollY))
            document.documentElement.dataset.places = String(seen.size)
            requestAnimationFrame(look)
          }
          look()
        })
      })
      await expect(card(page, 8)).toBeInViewport({ ratio: 0.9 })
      await page.waitForTimeout(500)
      const places = Number(await page.locator('html').getAttribute('data-places'))
      if (reducedMotion === 'reduce') expect(places).toBeLessThanOrEqual(2)
      else expect(places).toBeGreaterThan(2)
    })
  }

  test('the list works when the map cannot load', async ({ page }) => {
    await openSearch(page, { mapLoads: false })
    await page.getByRole('button', { name: 'Mapa', exact: true }).click()
    await expect(page.getByText('El mapa no está disponible en este momento.')).toBeVisible()
    await page.getByRole('button', { name: 'Lista', exact: true }).click()
    await expect(card(page, 8)).toBeVisible()
  })
})

/** `count` results, all remote but three: 1 (at the centre), 2 (5 km east) and 20 (8.5 km east). */
const manyRows = (count: number) =>
  Array.from({ length: count }, (_, i) => {
    const km = { 1: 0, 2: 5, 20: 8.5 }[i + 1]
    return km === undefined
      ? { ...row(i + 1, 0), is_remote: true, city: null, region: null, lat: null, lng: null }
      : row(i + 1, km)
  })

const pages = (page: Page) => page.getByRole('navigation', { name: 'Páginas de resultados' })

/** The cards on screen, by their first and last number, and the page the controls announce. */
async function expectPage(page: Page, n: number, first: number, last: number) {
  await expect(pages(page).locator('[aria-current="page"]')).toHaveText(String(n))
  const cards = page.getByRole('main').getByRole('article')
  await expect(cards).toHaveCount(last - first + 1)
  await expect(cards.first()).toContainText(`Voluntariado ${String(first)}`)
  await expect(cards.last()).toContainText(`Voluntariado ${String(last)}`)
}

/** Counts the searches asked from here on. */
function countSearches(page: Page) {
  const searches: string[] = []
  page.on('request', (r) => {
    if (r.url().includes('/rpc/search_opportunities')) searches.push(r.url())
  })
  return searches
}

const FILTERED = `${SEARCH}&cause=environment`

test.describe('Search pages', () => {
  test('pages go in the address and in the history, without searching again', async ({ page }) => {
    await openSearch(page, { rows: manyRows(30) })
    const searches = countSearches(page)
    await expectPage(page, 1, 1, 12)
    await expect(page).toHaveURL(FILTERED)
    await expect(pages(page).getByRole('button', { name: 'Página anterior' })).toBeDisabled()

    await pages(page).getByRole('button', { name: 'Página siguiente' }).click()
    await expectPage(page, 2, 13, 24)
    await expect(page).toHaveURL(`${FILTERED}&page=2`)
    const heading = page.locator('#results-heading')
    await expect(heading).toBeFocused()
    await expect(heading).toBeInViewport()
    await expect(heading).toHaveText('30 voluntariados, página 2 de 3')

    await pages(page).getByRole('button', { name: 'Página 3', exact: true }).click()
    await expectPage(page, 3, 25, 30)
    await expect(pages(page).getByRole('button', { name: 'Página siguiente' })).toBeDisabled()

    await page.goBack()
    await expectPage(page, 2, 13, 24)
    await page.goBack()
    await expectPage(page, 1, 1, 12)
    await expect(page).toHaveURL(FILTERED)
    expect(searches).toEqual([])
  })

  test('a new filter, order or sentence goes back to page 1, replacing the entry', async ({
    page,
  }) => {
    await openSearch(page, { rows: manyRows(30) })
    const next = pages(page).getByRole('button', { name: 'Página siguiente' })

    await next.click()
    await expectPage(page, 2, 13, 24)
    await page.getByLabel('Ordenar por').selectOption('date')
    await expectPage(page, 1, 1, 12)
    await expect(page).toHaveURL(`${FILTERED}&sort=date`)

    await next.click()
    await expectPage(page, 2, 13, 24)
    await page.getByRole('button', { name: 'Animales' }).click()
    await expectPage(page, 1, 1, 12)
    await expect(page).toHaveURL(`${SEARCH}&cause=animals&sort=date`)

    // The sentence's action fails here on purpose: it ends in a simple search.
    await page.route(/\/es\/buscar/, (route) =>
      route.request().method() === 'POST' ? route.abort() : route.fallback(),
    )
    await next.click()
    await expectPage(page, 2, 13, 24)
    await page.getByRole('searchbox').fill('leer')
    await page.getByRole('button', { name: 'Buscar', exact: true }).click()
    await expectPage(page, 1, 1, 12)
    await expect(page).toHaveURL(`${SEARCH}&cause=animals&q=leer&sort=date`)

    // Back reaches the search before: its box must not keep the later sentence.
    await page.goBack()
    await expect(page).toHaveURL(`${SEARCH}&cause=animals&sort=date`)
    await expect(page.getByRole('searchbox')).toHaveValue('')
    await expect(page.getByText('Búsqueda simple por ahora')).toHaveCount(0)
  })

  test('back works while a sentence is being understood', async ({ page }) => {
    await openSearch(page, { rows: manyRows(30) })
    await pages(page).getByRole('button', { name: 'Página siguiente' }).click()
    await expectPage(page, 2, 13, 24)
    const { promise: asked, resolve: answer } = Promise.withResolvers<undefined>()
    await page.route(/\/es\/buscar/, async (route) => {
      if (route.request().method() !== 'POST') return route.fallback()
      await asked
      await route.abort()
    })
    await page.getByRole('searchbox').fill('leer')
    await page.getByRole('button', { name: 'Buscar', exact: true }).click()
    await expect(page.getByRole('button', { name: 'Entendiendo…' })).toBeVisible()

    await page.goBack()
    await expectPage(page, 1, 1, 12)
    // Same keywords in both entries: what is being written stays.
    await expect(page.getByRole('searchbox')).toHaveValue('leer')
    answer(undefined)
    await expect(page).toHaveURL(/q=leer/)
    await expectPage(page, 1, 1, 12)
  })

  test('changing page does not move the map', async ({ page }) => {
    // The whole country: there the map is fitted to the results themselves, at its closest zoom.
    await openSearch(page, { rows: manyRows(30), search: '/es/buscar?country=CO' })
    const KM_PER_PX = (40_075 * Math.cos((CENTER.lat * Math.PI) / 180)) / (512 * 2 ** 12)
    /** The pin at the centre of the search, `down` px under where the fit leaves it. */
    const firstPin = async (down: number) => {
      const middle = await pinPlace(canvas(page), 0)
      return { x: middle.x - 4.25 / KM_PER_PX, y: middle.y + down }
    }
    const pin = await firstPin(0)
    await expectPinAt(page, pin)
    await page.mouse.move(pin.x + 60, pin.y + 60)
    await page.mouse.down()
    await page.mouse.move(pin.x + 60, pin.y + 160, { steps: 5 })
    await page.waitForTimeout(300) // Without inertia.
    await page.mouse.up()
    await expectPinAt(page, await firstPin(100))

    await pages(page).getByRole('button', { name: 'Página 2', exact: true }).click()
    await expectPage(page, 2, 13, 24)
    await page.waitForTimeout(500)
    await expectPinAt(page, await firstPin(100))
  })

  test('a pin of another page opens it at its card, and stays selected', async ({ page }) => {
    await openSearch(page, { rows: manyRows(30) })
    const searches = countSearches(page)
    await selectPin(page, 20, 8.5)
    await expectPage(page, 2, 13, 24)
    await expect(page).toHaveURL(`${FILTERED}&page=2`)
    await expect(card(page, 20)).toBeInViewport({ ratio: 0.9 })

    await pages(page).getByRole('button', { name: 'Página 1', exact: true }).click()
    await expectSelected(page, null)
    await pages(page).getByRole('button', { name: 'Página 2', exact: true }).click()
    await expectSelected(page, 20)
    expect(searches).toEqual([])
  })

  test('one page has no controls, and only a full search says there may be more', async ({
    page,
  }) => {
    const more = page.getByText('puede haber más')
    await openSearch(page, { rows: manyRows(12) })
    await expect(page.getByRole('main').getByRole('article')).toHaveCount(12)
    await expect(pages(page)).toHaveCount(0)
    await expect(more).toHaveCount(0)

    await page.unroute('**/rpc/search_opportunities**')
    await page.route('**/rpc/search_opportunities**', (route) =>
      route.fulfill({ json: manyRows(200) }),
    )
    await page.getByRole('button', { name: 'Animales' }).click()
    await expect(more).toBeVisible()
  })
})

test.describe('Search pages on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })

  test('the controls of 17 pages fit in one row', async ({ page }) => {
    await openSearch(page, { rows: manyRows(200) })
    await pages(page).getByRole('button', { name: 'Página 3', exact: true }).tap()
    const next = pages(page).getByRole('button', { name: 'Página siguiente' })
    for (let n = 4; n <= 9; n++) {
      await next.tap()
      await expect(pages(page).locator('[aria-current="page"]')).toHaveText(String(n))
    }
    const boxes = await pages(page)
      .getByRole('button')
      .evaluateAll((all) =>
        all.map((b) => {
          const { top, left, right, width, height } = b.getBoundingClientRect()
          return { top, left, right, width, height }
        }),
      )
    expect(new Set(boxes.map((b) => b.top)).size).toBe(1)
    for (const b of boxes) {
      expect(b.left).toBeGreaterThanOrEqual(0)
      expect(b.right).toBeLessThanOrEqual(390)
      expect(Math.min(b.width, b.height)).toBeGreaterThanOrEqual(44)
    }
    expect(await pageWidth(page)).toBe(390)
  })

  test('tapping a pin of another page shows its card in the list', async ({ page }) => {
    await openSearch(page, { rows: manyRows(30) })
    await page.getByRole('button', { name: 'Mapa', exact: true }).click()
    const pin = await pinPlace(canvas(page), 8.5)
    await expectPinAt(page, pin)
    await page.touchscreen.tap(pin.x, pin.y)
    await expectPage(page, 2, 13, 24)
    await expectSelected(page, 20)
    await expect(card(page, 20)).toBeInViewport({ ratio: 0.9 })
  })
})

const causes = (page: Page) => page.getByRole('group', { name: /^(Causa|Cause)$/ })

test.describe('Cause chips', () => {
  for (const lang of ['es', 'en']) {
    for (const width of [1440, 1280]) {
      test(`all nine are on screen at ${String(width)}px in ${lang}`, async ({ page }) => {
        await stubMap(page)
        await page.setViewportSize({ width, height: 900 })
        await page.goto(SEARCH.replace('/es/', `/${lang}/`))
        const chips = causes(page).getByRole('button')
        await expect(chips).toHaveCount(9)
        for (const chip of await chips.all()) {
          // Without scrolling to it: a chip past the edge of the row counts as hidden.
          await expect(chip).toBeInViewport({ ratio: 0.99 })
        }
        expect(await causes(page).evaluate((row) => row.scrollWidth - row.clientWidth)).toBe(0)
      })
    }
  }
})

test.describe('Cause chips on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })

  // The faded part of each side, and the focus ring outside a chip.
  const FADE = { left: 16, right: 40 }
  const RING = 5

  test('they slide under a faded edge that takes taps', async ({ page }) => {
    await openSearch(page)
    const row = causes(page)
    expect(await row.evaluate((r) => r.scrollWidth > r.clientWidth)).toBe(true)
    expect(await row.evaluate((r) => getComputedStyle(r).maskImage)).toContain('gradient')
    expect(await pageWidth(page)).toBe(390)

    // Slide until a chip starts just inside the faded part, and tap it there.
    const chip = row.getByRole('button', { name: 'Salud' })
    await chip.evaluate((c, x) => {
      c.parentElement?.scrollBy({ left: c.getBoundingClientRect().left - x, behavior: 'instant' })
    }, 390 - FADE.right)
    const box = await chip.boundingBox()
    if (!box) throw new Error('The chip is not on screen')
    await page.touchscreen.tap(390 - FADE.right / 2, box.y + box.height / 2)
    await expect(chip).toHaveAttribute('aria-pressed', 'true')
  })

  test('the keyboard brings each chip out of the faded edge', async ({ page }) => {
    await openSearch(page)
    const row = causes(page)
    const chips = await row.getByRole('button').all()
    const expectClear = async (chip: Locator) => {
      await expect(chip).toBeFocused()
      await expect
        .poll(async () => {
          const [c, r] = [await chip.boundingBox(), await row.boundingBox()]
          if (!c || !r) return false
          return (
            c.x - RING >= FADE.left &&
            c.x + c.width + RING <= 390 - FADE.right &&
            c.y - RING >= r.y &&
            c.y + c.height + RING <= r.y + r.height
          )
        })
        .toBe(true)
    }
    await chips[0]?.focus()
    for (const [i, chip] of chips.entries()) {
      if (i > 0) await page.keyboard.press('Tab')
      await expectClear(chip)
    }
    for (const chip of chips.slice(0, -1).reverse()) {
      await page.keyboard.press('Shift+Tab')
      await expectClear(chip)
    }
  })
})

for (const lang of ['es', 'en']) {
  test(`search is never wider than the screen in ${lang}`, async ({ page }) => {
    await stubMap(page)
    await page.goto(SEARCH.replace('/es/', `/${lang}/`))
    await expect(causes(page)).toBeVisible()
    for (const width of [320, 360, 390, 639, 640, 768, 1024, 1280, 1440]) {
      await page.setViewportSize({ width, height: 900 })
      expect(await pageWidth(page), `at ${String(width)}px`).toBeLessThanOrEqual(width)
    }
    // Open, the menu's button is wider.
    await page.setViewportSize({ width: 320, height: 900 })
    await page.locator('header summary').click()
    for (const width of [320, 360, 390]) {
      await page.setViewportSize({ width, height: 900 })
      expect(await pageWidth(page), `menu open at ${String(width)}px`).toBeLessThanOrEqual(width)
    }
  })
}
