import { cleanup, render } from '@testing-library/react'
import { afterEach, expect, test } from 'vitest'
import MessageBody from './MessageBody.tsx'

afterEach(cleanup)

const show = (body: string, mentions: string[] = []) =>
  render(<MessageBody body={body} mentions={mentions} />).container

test.each([
  ['**太字**', 'strong', '太字'],
  ['*斜体*', 'em', '斜体'],
  ['~~消す~~', 'del', '消す'],
  ['`code`', 'code', 'code'],
  ['```\nconst a = 1\n```', 'pre', 'const a = 1\n'],
  ['- 一つ目', 'ul li', '一つ目'],
  ['1. 一番', 'ol li', '一番'],
  ['> 引用', 'blockquote', '\n引用\n'],
  ['[例](https://example.com)', 'a', '例'],
])('%s は装飾される', (body, selector, text) => {
  expect(show(body).querySelector(selector)?.textContent).toBe(text)
})

test('改行はそのまま改行になる', () => {
  expect(show('一行目\n二行目').querySelector('br')).toBeTruthy()
})

test('HTML は実行されず文字のまま出る', () => {
  const container = show('<img src=x onerror=alert(1)> <script>alert(2)</script>')
  expect(container.querySelector('img, script')).toBeNull()
  expect(container.textContent).toContain('<script>alert(2)</script>')
})

test('危ないリンク先は消し、画像は読み込まずにリンクにする。リンクは別のタブで開く', () => {
  const container = show('[押す](javascript:alert(1)) ![絵](https://example.com/x.png)')
  // 危ないリンク先の方は、リンクにせず文字だけ
  const [danger] = [...container.querySelectorAll('a')]
  expect(container.querySelectorAll('a')).toHaveLength(1)
  const image = danger
  expect(danger.textContent).toBe('絵')
  expect(container.textContent).toContain('押す')
  expect(container.querySelector('img')).toBeNull()
  expect(image.textContent).toBe('絵')
  expect(image.getAttribute('target')).toBe('_blank')
  expect(image.getAttribute('rel')).toContain('noopener')
})

test('メンションは装飾の中でも強調し、コードの中では強調しない', () => {
  const container = show('**@Sato** と `@sato` と a@sato と @other', ['sato'])
  expect([...container.querySelectorAll('.at')].map((e) => e.textContent)).toEqual(['@Sato'])
})
