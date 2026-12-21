export type Area = { x: number; y: number; width: number; height: number }

/** 保存する大きさの上限。一覧の 18px から プロフィールの 72px まで、高精細の画面でもぼやけない大きさ */
const MAX_SIZE = 512

const failed = () => new Error('画像を読み込めませんでした')

/**
 * 選んだ範囲（元の画像の画素）を正方形で描き直す。描き直すので、撮影場所などの付帯情報（EXIF）も落ちる。
 * 大きい範囲は MAX_SIZE に縮め、小さい範囲は引き伸ばさない
 */
export async function cropImage(file: File, area: Area): Promise<File> {
  // 画面で見えている向きと同じにする（切り抜きの部品も向きを反映した画像で範囲を測る）
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => {
    throw failed()
  })
  const size = Math.max(1, Math.min(MAX_SIZE, Math.round(area.width)))
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const context = canvas.getContext('2d')
  context?.drawImage(bitmap, area.x, area.y, area.width, area.height, 0, 0, size, size)
  bitmap.close()
  if (!context) throw failed()
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, file.type, 0.92))
  if (!blob) throw failed()
  // ブラウザが書き出せない形式は PNG になるので、拡張子も合わせる（サーバーは中身と拡張子を照合する）
  const name = blob.type === file.type ? file.name : `${file.name.replace(/\.[^.]*$/, '')}.png`
  return new File([blob], name, { type: blob.type })
}
