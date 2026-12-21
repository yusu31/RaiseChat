import { afterEach, expect, test, vi } from 'vitest'
import { cropImage } from './cropImage.ts'

/** jsdom には画像を描く機能が無いので、描いた結果だけを差し替える */
function stubCanvas(output = '') {
  const drawImage = vi.fn()
  const close = vi.fn()
  vi.stubGlobal('createImageBitmap', vi.fn().mockResolvedValue({ width: 2000, height: 1500, close }))
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ drawImage } as never)
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((done, type) => {
    done(new Blob(['切り抜いた中身'], { type: output || type }))
  })
  return { drawImage, close }
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

test('選んだ範囲を描き、大きい範囲は 512px 四方に縮める。形式と名前は保つ', async () => {
  const { drawImage, close } = stubCanvas()
  const result = await cropImage(new File(['元'], 'me.jpg', { type: 'image/jpeg' }), { x: 100, y: 50, width: 900, height: 900 })
  expect(drawImage).toHaveBeenCalledWith(expect.anything(), 100, 50, 900, 900, 0, 0, 512, 512)
  expect(close).toHaveBeenCalled()
  expect(await result.text()).toBe('切り抜いた中身')
  expect([result.type, result.name]).toEqual(['image/jpeg', 'me.jpg'])
})

test('512px より小さい範囲は、そのままの大きさで描く（引き伸ばさない）', async () => {
  const { drawImage } = stubCanvas()
  await cropImage(new File(['元'], 'me.png', { type: 'image/png' }), { x: 0, y: 0, width: 300.4, height: 300.4 })
  expect(drawImage).toHaveBeenCalledWith(expect.anything(), 0, 0, 300.4, 300.4, 0, 0, 300, 300)
})

test('書き出せない形式で PNG になったら、拡張子も合わせる', async () => {
  stubCanvas('image/png')
  const result = await cropImage(new File(['元'], 'me.webp', { type: 'image/webp' }), { x: 0, y: 0, width: 10, height: 10 })
  expect([result.type, result.name]).toEqual(['image/png', 'me.png'])
})

test('読み込めない画像は、理由をつけて失敗する', async () => {
  vi.stubGlobal('createImageBitmap', vi.fn().mockRejectedValue(new Error('壊れている')))
  await expect(cropImage(new File(['x'], 'a.png', { type: 'image/png' }), { x: 0, y: 0, width: 1, height: 1 })).rejects.toThrow(
    '画像を読み込めませんでした',
  )
})
