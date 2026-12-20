import { cleanup, render } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'

// サイドバーのディザ（#108）。WebGL2 の有無で描く／描かないを分け、判定の文脈は 1 回だけ作って解放する

vi.mock('@paper-design/shaders-react', () => ({
  Dithering: (props: { colorBack: string; colorFront: string }) => (
    <canvas data-testid="dither" data-back={props.colorBack} data-front={props.colorFront} />
  ),
}))

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  vi.resetModules()
})

async function load() {
  return (await import('./SidebarDither.tsx')).default
}

function stubWebGl(context: unknown) {
  vi.stubGlobal('WebGL2RenderingContext', class {})
  const loseContext = vi.fn()
  const getContext = vi.fn((kind: string) => {
    if (kind !== 'webgl2') return null
    return context === null ? null : { getExtension: () => ({ loseContext }) }
  })
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(getContext as never)
  return { getContext, loseContext }
}

test('WebGL2 が無い環境では何も描かない', async () => {
  const SidebarDither = await load()
  const { container } = render(<SidebarDither />)
  expect(container.innerHTML).toBe('')
})

test('WebGL2 の文脈が作れない環境では何も描かない', async () => {
  stubWebGl(null)
  const SidebarDither = await load()
  const { container } = render(<SidebarDither />)
  expect(container.innerHTML).toBe('')
})

test('WebGL2 があれば、トークンの色でディザを描く', async () => {
  stubWebGl({})
  document.documentElement.style.setProperty('--rc-sidebar', '#01060a')
  document.documentElement.style.setProperty('--rc-sidebar-dither', '#001421')
  const SidebarDither = await load()
  const view = render(<SidebarDither />)
  const dither = await view.findByTestId('dither')
  expect([dither.dataset.back, dither.dataset.front]).toEqual(['#01060a', '#001421'])
})

test('描き直しを重ねても、判定の文脈は 1 回だけ作って解放する', async () => {
  const { getContext, loseContext } = stubWebGl({})
  const SidebarDither = await load()
  const view = render(<SidebarDither />)
  for (let i = 0; i < 5; i++) view.rerender(<SidebarDither />)
  render(<SidebarDither />)
  expect(getContext).toHaveBeenCalledTimes(1)
  expect(loseContext).toHaveBeenCalledTimes(1)
})
