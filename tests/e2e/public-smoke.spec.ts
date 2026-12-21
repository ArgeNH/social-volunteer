import { expect, test } from '@playwright/test'

const PUBLIC_ROUTES = [
  { path: '/es', heading: /mano/i },
  { path: '/en', heading: /hand/i },
  { path: '/es/buscar', heading: /fin de semana|voluntariados/i },
  { path: '/en/buscar', heading: /weekend|opportunities/i },
  { path: '/es/impacto', heading: /tablero de impacto/i },
  { path: '/en/impacto', heading: /impact/i },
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
