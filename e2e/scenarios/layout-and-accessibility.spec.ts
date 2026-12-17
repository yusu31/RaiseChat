import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { api, newId, signUp, workspaceWithChannel } from '../fixtures/users'

async function screens(owner: Page, partnerId: string) {
  const { wsId, channelId, path } = await workspaceWithChannel(owner, [partnerId])
  await api(owner, 'POST', `/api/channels/${channelId}/messages`, {
    body: `長い URL でも横にはみ出さない https://example.com/${'a'.repeat(200)}`,
  })
  const dm = await api<{ channelId: number }>(owner, 'POST', `/api/workspaces/${wsId}/dms`, { loginId: partnerId })
  return [path, `/w/${wsId}/c/${dm.channelId}`, `/w/${wsId}/members`, `/w/${wsId}/browse`, '/profile']
}

const ready = (page: Page) => expect(page.getByText('読み込み中…')).toHaveCount(0)

for (const width of [360, 1280]) {
  test(`幅 ${width}px で主な画面が横にはみ出さない`, async ({ browser }) => {
    const partnerId = newId('e2eb')
    await signUp(browser, partnerId)
    const owner = await signUp(browser, newId('e2ea'), { width, height: 800 })
    for (const path of await screens(owner, partnerId)) {
      await owner.goto(path)
      await owner.waitForLoadState('networkidle')
      await ready(owner)
      const over = await owner.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      expect(over, path).toBeLessThanOrEqual(0)
      await owner.screenshot({ path: `results/screens/${width}${path.replace(/\W+/g, '-')}.png` })
    }
  })
}

test('主な画面に WCAG 2.1 A・AA の違反が無い', async ({ browser }) => {
  const partnerId = newId('e2eb')
  await signUp(browser, partnerId)
  const owner = await signUp(browser, newId('e2ea'))
  const paths = await screens(owner, partnerId)
  const guest = await (await browser.newContext({ baseURL: 'http://localhost:5173' })).newPage()

  const found: string[] = []
  const check = async (page: Page, path: string) => {
    await page.goto(path)
    await page.waitForLoadState('networkidle')
    await ready(page)
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
    for (const v of violations) found.push(`${path} ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)
  }
  await check(guest, '/login')
  await check(guest, '/register')
  for (const path of paths) await check(owner, path)
  expect(found).toEqual([])
})
