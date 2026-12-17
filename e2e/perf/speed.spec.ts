import { expect, test, type Browser, type Page } from '@playwright/test'
import { api, newId, signUp, workspaceWithChannel } from '../fixtures/users'

// requirements.md §5 の上限（ミリ秒）
const LIMIT = { lcp: 2500, inp: 200, delivery: 1000, api: 1000 }

const percentile = (values: number[], p: number) =>
  [...values].sort((a, b) => a - b)[Math.ceil((p / 100) * values.length) - 1]

const report = (name: string, values: number[]) =>
  console.log(
    `[測定] ${name}: n=${values.length} p50=${Math.round(percentile(values, 50))} p75=${Math.round(percentile(values, 75))} p95=${Math.round(percentile(values, 95))} max=${Math.round(Math.max(...values))} (ms)`,
  )

/** Chrome DevTools の「Fast 4G」相当 */
async function throttle(page: Page) {
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Network.enable')
  await cdp.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: 165,
    downloadThroughput: (9_000_000 * 0.9) / 8,
    uploadThroughput: (1_500_000 * 0.9) / 8,
  })
}

async function prepare(browser: Browser) {
  const memberId = newId('e2eb')
  const member = await signUp(browser, memberId)
  const owner = await signUp(browser, newId('e2ea'))
  const ws = await workspaceWithChannel(owner, [memberId])
  await api(member, 'PUT', `/api/channels/${ws.channelId}/membership`)
  for (let i = 0; i < 50; i++) {
    await api(owner, 'POST', `/api/channels/${ws.channelId}/messages`, { body: `準備の投稿 ${i} **太字** @${memberId}` })
  }
  const dm = await api<{ channelId: number }>(owner, 'POST', `/api/workspaces/${ws.wsId}/dms`, { loginId: memberId })
  await api(owner, 'POST', `/api/channels/${dm.channelId}/messages`, { body: 'DM の投稿' })
  return { owner, member, ...ws, dmPath: `/w/${ws.wsId}/c/${dm.channelId}` }
}

test('画面の表示（LCP）: ログイン・チャンネル・DM を各 20 回', async ({ browser }) => {
  const { owner, path, dmPath } = await prepare(browser)
  const state = await owner.context().storageState()

  for (const [name, url, signedIn] of [
    ['ログイン', '/login', false],
    ['チャンネル', path, true],
    ['DM', dmPath, true],
  ] as const) {
    const values: number[] = []
    for (let i = 0; i < 20; i++) {
      // 毎回まっさらな入れ物で開く（キャッシュなし）
      const context = await browser.newContext({ baseURL: 'http://localhost:5173', storageState: signedIn ? state : undefined })
      const page = await context.newPage()
      await throttle(page)
      await page.goto(url)
      await page.waitForLoadState('networkidle')
      values.push(
        await page.evaluate(
          () =>
            new Promise<number>((resolve) => {
              new PerformanceObserver((list) => resolve(list.getEntries().at(-1)!.startTime)).observe({
                type: 'largest-contentful-paint',
                buffered: true,
              })
            }),
        ),
      )
      await context.close()
    }
    report(`LCP ${name}`, values)
    expect(percentile(values, 75)).toBeLessThanOrEqual(LIMIT.lcp)
  }
})

test('操作の応答（INP）と、相手に届くまで', async ({ browser }) => {
  const { owner, member, path, dmPath } = await prepare(browser)
  await owner.addInitScript(() => {
    const w = window as unknown as { __events: number[] }
    w.__events = []
    new PerformanceObserver((list) => {
      for (const e of list.getEntries() as PerformanceEventTiming[]) if (e.interactionId) w.__events.push(e.duration)
    }).observe({ type: 'event', durationThreshold: 16, buffered: true } as PerformanceObserverInit)
  })
  await owner.goto(path)
  await member.goto(path)
  await expect(member.getByText('準備の投稿 49')).toBeVisible()
  await expect(owner.getByText('準備の投稿 49')).toBeVisible()

  // その操作で起きた中でいちばん長いイベントを取る。16ms 未満は記録されないので 16 とする
  const interaction = async (act: () => Promise<unknown>) => {
    await owner.evaluate(() => ((window as unknown as { __events: number[] }).__events = []))
    await act()
    await owner.waitForTimeout(250)
    return owner.evaluate(() => Math.max(16, ...(window as unknown as { __events: number[] }).__events))
  }

  const delivery: number[] = []
  const send: number[] = []
  for (let i = 0; i < 100; i++) {
    const text = `届く速さ ${i} の確認`
    await owner.locator('textarea').fill(text)
    const arrived = member.evaluate(
      (wanted) =>
        new Promise<number>((resolve) => {
          const look = () => document.body.textContent!.includes(wanted)
          new MutationObserver((_, o) => {
            if (look()) (o.disconnect(), resolve(Date.now()))
          }).observe(document.body, { childList: true, subtree: true, characterData: true })
        }),
      text,
    )
    let sentAt = 0
    const took = await interaction(async () => {
      sentAt = Date.now()
      await owner.locator('textarea').press('Enter')
    })
    delivery.push((await arrived) - sentAt)
    if (i < 20) send.push(took)
  }

  const switching: number[] = []
  for (let i = 0; i < 20; i++) {
    const target = i % 2 === 0 ? dmPath : path
    switching.push(await interaction(() => owner.locator(`a[href="${target}"]`).click()))
    await expect(owner).toHaveURL(new RegExp(`${target}$`))
  }

  report('届くまで', delivery)
  report('INP 送信', send)
  report('INP チャンネル切り替え', switching)
  expect(percentile(delivery, 95)).toBeLessThanOrEqual(LIMIT.delivery)
  expect(Math.max(...send, ...switching)).toBeLessThanOrEqual(LIMIT.inp)
})

test('30 接続で送り続けて、エラー 0 件', async ({ browser, baseURL }) => {
  const owner = await signUp(browser, newId('e2ea'))
  const members: { id: string; page: Page }[] = []
  for (let i = 0; i < 29; i++) {
    const id = newId('e2em')
    members.push({ id, page: await signUp(browser, id) })
  }
  const { channelId } = await workspaceWithChannel(owner, members.map((m) => m.id))
  for (const m of members) await api(m.page, 'PUT', `/api/channels/${channelId}/membership`)
  const pages = [owner, ...members.map((m) => m.page)]

  let received = 0
  // 途中で失敗しても閉じられるように、作った時点で控える
  const sockets: WebSocket[] = []
  const took: number[] = []
  let errors = 0
  try {
    await Promise.all(
      pages.map(async (page) => {
        const cookies = await page.context().cookies()
        const headers = { Origin: baseURL!, Cookie: cookies.map((c) => `${c.name}=${c.value}`).join('; ') }
        // Node の WebSocket はヘッダーを渡せる（型の定義には無い）
        const socket = new WebSocket(`${baseURL!.replace('http', 'ws')}/ws`, { headers, protocols: ['v12.stomp'] } as never)
        sockets.push(socket)
        const token = cookies.find((c) => c.name === 'XSRF-TOKEN')!.value
        await new Promise<void>((resolve, reject) => {
          socket.onerror = () => reject(new Error('接続できない'))
          socket.onopen = () => socket.send(`CONNECT\naccept-version:1.2\nX-XSRF-TOKEN:${token}\n\n\0`)
          socket.onmessage = ({ data }) => {
            const frame = String(data)
            if (frame.startsWith('CONNECTED')) {
              socket.send(`SUBSCRIBE\nid:c\ndestination:/topic/channels/${channelId}\nreceipt:r\n\n\0`)
            } else if (frame.startsWith('RECEIPT')) resolve()
            else if (frame.startsWith('MESSAGE') && frame.includes('MESSAGE_CREATED')) received++
            else if (frame.startsWith('ERROR')) reject(new Error(frame))
          }
          // 内蔵ブローカーは RECEIPT を返さないことがあるので、少し待って先へ進む
          setTimeout(resolve, 3000)
        })
      }),
    )

    // 全員が 10 通ずつ（同時に 30 件を 10 回）
    for (let round = 0; round < 10; round++) {
      await Promise.all(
        pages.map(async (page, i) => {
          const started = Date.now()
          const token = (await page.context().cookies()).find((c) => c.name === 'XSRF-TOKEN')!.value
          const res = await page.request.post(`/api/channels/${channelId}/messages`, {
            data: { body: `負荷 ${round}-${i}` },
            headers: { 'X-XSRF-TOKEN': token },
          })
          took.push(Date.now() - started)
          if (!res.ok()) errors++
        }),
      )
    }
    await expect.poll(() => received, { timeout: 30_000 }).toBe(30 * 300)
    report('30 接続の投稿の応答', took)
    console.log(`[測定] 30 接続: 投稿 ${took.length} 件・エラー ${errors} 件・受信 ${received} 件（期待 ${30 * 300}）`)
  } finally {
    sockets.forEach((s) => s.close())
  }
  expect(errors).toBe(0)
  expect(percentile(took, 95)).toBeLessThanOrEqual(LIMIT.api)
})
