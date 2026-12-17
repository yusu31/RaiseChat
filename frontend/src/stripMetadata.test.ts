import { afterEach, expect, test, vi } from 'vitest'
import { stripMetadata } from './stripMetadata.ts'

/** jsdom には画像を描く機能が無いので、描いた結果だけを差し替える */
function stubCanvas(output: string | null) {
  const close = vi.fn()
  vi.stubGlobal('createImageBitmap', vi.fn().mockResolvedValue({ width: 4, height: 3, close }))
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ drawImage: vi.fn() } as never)
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((done, type) => {
    done(output === null ? null : new Blob(['描き直した中身'], { type: output || type }))
  })
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

test.each(['image/jpeg', 'image/png', 'image/webp'])('%s は描き直した中身に差し替える', async (type) => {
  stubCanvas('')
  const result = await stripMetadata(new File(['位置情報'], 'a.img', { type }))
  expect(await result.text()).toBe('描き直した中身')
  expect(result.type).toBe(type)
  expect(result.name).toBe('a.img')
})

test('書き出せない形式で PNG になったら、拡張子も合わせる', async () => {
  stubCanvas('image/png')
  const result = await stripMetadata(new File(['x'], 'photo.webp', { type: 'image/webp' }))
  expect(result.name).toBe('photo.png')
})

test('GIF は動かなくなるので、そのまま返す', async () => {
  stubCanvas('')
  const file = new File(['x'], 'a.gif', { type: 'image/gif' })
  expect(await stripMetadata(file)).toBe(file)
  expect(createImageBitmap).not.toHaveBeenCalled()
})

test('描き直せなければ、元の画像を返さずに失敗する', async () => {
  stubCanvas(null)
  await expect(stripMetadata(new File(['x'], 'a.jpg', { type: 'image/jpeg' }))).rejects.toThrow(
    '画像を読み込めませんでした',
  )
})

test('描く場所を用意できなければ、空白の画像を送らずに失敗する', async () => {
  stubCanvas('')
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
  await expect(stripMetadata(new File(['x'], 'a.jpg', { type: 'image/jpeg' }))).rejects.toThrow(
    '画像を読み込めませんでした',
  )
})

test('拡張子の無い名前でも、PNG になったら .png を付ける', async () => {
  stubCanvas('image/png')
  const result = await stripMetadata(new File(['x'], 'photo', { type: 'image/webp' }))
  expect(result.name).toBe('photo.png')
})

test('写真の向きを反映して読み込む', async () => {
  stubCanvas('')
  const file = new File(['x'], 'a.jpg', { type: 'image/jpeg' })
  await stripMetadata(file)
  expect(createImageBitmap).toHaveBeenCalledWith(file, { imageOrientation: 'from-image' })
})
