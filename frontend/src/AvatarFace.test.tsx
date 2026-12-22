import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { act } from 'react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import Avatar from './Avatar.tsx'
import { faceSvg, lookOffset } from './avatarFace.ts'
import TrackingFace from './TrackingFace.tsx'

// 未設定のアバターの絵（燐光・#136）と、プロフィールだけの目の追従

let reduced = false
beforeEach(() => {
  reduced = false
  vi.stubGlobal('matchMedia', () => ({ matches: reduced }))
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const picture = (loginId: string, displayName = '佐藤') => {
  const { container, unmount } = render(<Avatar loginId={loginId} displayName={displayName} hasAvatar={false} alt="" />)
  const src = container.querySelector('img')!.getAttribute('src')!
  const initial = container.querySelector('[data-initial]')!.getAttribute('data-initial')
  unmount()
  return { src, initial }
}

test('未設定なら絵と頭文字を出す。同じ人は同じ絵、違う人は違う絵', () => {
  const sato = picture('sato1221')
  expect(sato.src.startsWith('data:image/svg+xml')).toBe(true)
  expect(sato.initial).toBe('佐')
  expect(picture('sato1221').src).toBe(sato.src)
  expect(picture('suzuki1221').src).not.toBe(sato.src)
})

test('設定済みは、サーバーの画像を出して、絵と頭文字は出さない', () => {
  const { container } = render(<Avatar loginId="sato" displayName="佐藤" hasAvatar alt="佐藤のアバター" />)
  expect(screen.getByAltText('佐藤のアバター').getAttribute('src')).toBe('/api/users/sato/avatar')
  expect(container.querySelector('[data-initial]')).toBeNull()
})

test.each([
  ['右の遠く（これ以上は増えない）', 1000, 0, 0, 12, 0],
  ['下の遠く', 0, 1000, 0, 0, 12],
  ['右へ 150（半分）', 150, 0, 0, 6, 0],
  ['真ん中', 0, 0, 0, 0, 0],
  ['体が 90 度傾いていても、画面の右を向く', 1000, 0, 90, 0, -12],
])('顔の動く量: %s', (_, dx, dy, tilt, x, y) => {
  const offset = lookOffset(dx, dy, tilt)
  expect(offset.x).toBeCloseTo(x)
  expect(offset.y).toBeCloseTo(y)
})

const face = () => {
  const { container } = render(<TrackingFace loginId="sato1221" displayName="佐藤" />)
  const head = () => container.querySelector('[data-dicebear-component="head"]')!.getAttribute('transform')
  return { head, rest: head() }
}
// jsdom に PointerEvent が無いので、pointerType を足したイベントを投げる
const pointer = (type: string, pointerType: string, clientX = 500) =>
  fireEvent(window, Object.assign(new MouseEvent(type, { clientX, clientY: 0 }), { pointerType }))

test('指やマウスの方向へ顔が動き、指を離すと 0.4 秒で正面に戻る', () => {
  vi.useFakeTimers()
  const { head, rest } = face()
  pointer('pointermove', 'touch')
  expect(head()).not.toBe(rest)
  pointer('pointerup', 'touch')
  act(() => {
    vi.advanceTimersByTime(399)
  })
  expect(head()).not.toBe(rest)
  act(() => {
    vi.advanceTimersByTime(1)
  })
  expect(head()).toBe(rest)
})

test('マウスはボタンを離しても向いたまま。画面の外に出たら戻る', () => {
  vi.useFakeTimers()
  const { head, rest } = face()
  pointer('pointermove', 'mouse')
  pointer('pointerup', 'mouse')
  act(() => {
    vi.advanceTimersByTime(1000)
  })
  expect(head()).not.toBe(rest)
  fireEvent.mouseLeave(document.documentElement)
  act(() => {
    vi.runAllTimers()
  })
  expect(head()).toBe(rest)
})

test('「動きを減らす」設定では動かさない', () => {
  reduced = true
  const { head, rest } = face()
  pointer('pointermove', 'mouse')
  expect(head()).toBe(rest)
})

// プロフィールはこの文字列を HTML として差し込むので、ID の文字がそのまま混ざらないことを守る
test('ログイン ID に記号があっても、絵の中にそのまま出ない', () => {
  expect(faceSvg('"><img src=x onerror=alert(1)>')).not.toMatch(/onerror|<img/)
})
