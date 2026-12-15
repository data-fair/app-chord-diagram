import { test, expect } from '@playwright/test'
import { baseConfig, buildApplication, collectReports, setupMocks, TEST_DATASET } from './fixtures'

type CaptureWindow = { captures: number, triggerCapture: () => Promise<boolean> }

const missing = { key: 'commune', label: 'Commune' }
const notFound = 'La colonne « Commune » est introuvable dans le jeu de données.'
const cannotRender = "Cette visualisation ne peut pas s'afficher. "

test.describe('reports what keeps it from rendering', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as unknown as CaptureWindow
      w.captures = 0
      w.triggerCapture = async () => { w.captures++; return false }
    })
  })

  const cases = {
    'an incomplete configuration': {
      config: { sourceField: undefined },
      text: 'Veuillez sélectionner la colonne source',
      report: 'Configuration incomplète. Veuillez sélectionner la colonne source'
    },
    'a source column the dataset no longer has': { config: { sourceField: missing }, text: notFound, report: cannotRender + notFound },
    'a target column the dataset no longer has': { config: { targetField: missing }, text: notFound, report: cannotRender + notFound },
    'a filtered column the dataset no longer has': {
      config: { staticFilters: [{ type: 'in', field: missing, values: ['Vannes'] }] },
      text: notFound,
      report: cannotRender + notFound
    }
  }

  for (const [name, { config, text, report }] of Object.entries(cases)) {
    test(name, async ({ page }) => {
      const application = buildApplication(baseConfig(config))
      const reports = collectReports(page, application)
      await setupMocks(page, { application })
      await page.goto('/app/', { waitUntil: 'domcontentloaded' })

      await expect(page.locator('.v-empty-state__text')).toHaveText(text)
      await expect(page.locator('svg.chord-svg')).toHaveCount(0)
      await expect.poll(() => reports).toEqual([report])
      await expect.poll(() => page.evaluate(() => (window as unknown as CaptureWindow).captures)).toBe(1)
    })
  }

  test('a filter without value or a dataset without schema does not block', async ({ page }) => {
    const { schema, ...dataset } = TEST_DATASET
    const configs = [
      baseConfig({ staticFilters: [{ type: 'in', field: missing, values: [] }] }),
      baseConfig({ datasets: [dataset] })
    ]
    for (const config of configs) {
      await setupMocks(page, { application: buildApplication(config) })
      await page.goto('/app/', { waitUntil: 'domcontentloaded' })
      await expect(page.locator('.chord-arcs path')).toHaveCount(3)
    }
  })

  test('a deleted dataset, without a technical notification', async ({ page }) => {
    const application = buildApplication(baseConfig())
    const reports = collectReports(page, application)
    await setupMocks(page, { application })
    await page.route('**/values_agg**', (route) => route.fulfill({ status: 404, body: 'not found' }))
    await page.goto('/app/', { waitUntil: 'domcontentloaded' })

    const text = 'Le jeu de données de cette visualisation est introuvable.'
    await expect(page.locator('.v-empty-state__text')).toHaveText(text)
    await expect.poll(() => reports).toEqual([cannotRender + text])
    await expect(page.locator('.v-snackbar')).toHaveCount(0)
    await expect.poll(() => page.evaluate(() => (window as unknown as CaptureWindow).captures)).toBe(1)
  })
})
