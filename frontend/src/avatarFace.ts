import { Avatar, Style } from '@dicebear/core'
import thumbs from '@dicebear/styles/thumbs.json'

// 未設定のアバターの絵（DiceBear の thumbs・CC0）。「燐光」＝地は透明で、人ごとの色の生き物を淡く光らせる（#136）

const style = new Style(thumbs)
/** 生き物と光の色。toneOf の 1〜6 の順 */
const GLOWS = ['#69caff', '#93e4bf', '#f9c46b', '#f597b6', '#b9a7ff', '#8ed5fe']
/** 顔が動く幅（絵の大きさ 100 のうち） */
const REACH = 12
/** この距離（画面の px）より遠ければ、いっぱいまで向く */
const FAR = 300

/**
 * 人ごとのアバターの色の番号（1〜6）。ログイン ID で決めるので、どの画面でも同じ人は同じ色。
 * 飾りなので、値が欠けていても画面を落とさない（欠けたら 1 色目）
 */
export function toneOf(loginId: string | undefined): number {
  let h = 0
  for (const c of loginId ?? '') h = (h * 31 + c.codePointAt(0)!) >>> 0
  return (h % 6) + 1
}

export const glowOf = (loginId: string | undefined) => GLOWS[toneOf(loginId) - 1]

export const faceSvg = (loginId: string | undefined) =>
  new Avatar(style, {
    seed: loginId ?? '',
    backgroundColor: [],
    shapeColor: [glowOf(loginId)],
    scale: 0.9,
  }).toString()

const cache = new Map<string, string>()

/** img に入れる絵。一覧で同じ人を何度も描くので、作った物は持っておく */
export function faceUri(loginId: string | undefined): string {
  const key = loginId ?? ''
  let uri = cache.get(key)
  if (!uri) {
    uri = `data:image/svg+xml;utf8,${encodeURIComponent(faceSvg(loginId))}`
    cache.set(key, uri)
  }
  return uri
}

/**
 * 画面の上で (dx, dy) の方向にある物を向くときの、顔の動く量。
 * 顔は傾いた体（tilt 度）の中にあるので、その分を逆に回す
 */
export function lookOffset(dx: number, dy: number, tilt: number): { x: number; y: number } {
  const distance = Math.hypot(dx, dy) || 1
  const length = (Math.min(1, distance / FAR) * REACH) / distance
  const back = (-tilt * Math.PI) / 180
  return {
    x: (dx * Math.cos(back) - dy * Math.sin(back)) * length,
    y: (dx * Math.sin(back) + dy * Math.cos(back)) * length,
  }
}
