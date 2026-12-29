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

async function openSearch(page: Page, { mapLoads = true } = {}) {
  const mapRequests: string[] = []
  await page.route('https://maps.geo.*/**', async (route) => {
    mapRequests.push(route.request().url())
    if (mapLoads) await route.fulfill({ json: { version: 8, sources: {}, layers: [] } })
    else await route.abort()
  })
  await page.route('**/rpc/search_opportunities**', (route) => route.fulfill({ json: ROWS }))
  await page.goto(SEARCH)
  // The first results come from the server: a change of filter asks from the browser.
  await page.getByRole('button', { name: 'Ambiente' }).click()
  await expect(card(page, 1)).toBeVisible()
  return mapRequests
}

const title = (page: Page, n: number) =>
  page.getByRole('link', { name: `Voluntariado ${String(n)}`, exact: true })

const card = (page: Page, n: number) => page.getByRole('article').filter({ has: title(page, n) })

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
