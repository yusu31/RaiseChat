const failed = () => new Error('画像を読み込めませんでした')

/**
 * 写真に含まれる撮影場所などの情報（EXIF）を落とすために、画像を canvas に描き直す。
 * GIF は描き直すと動かなくなるので、そのまま返す。動く WebP・PNG は 1 枚目だけになる
 */
export async function stripMetadata(file: File): Promise<File> {
  if (file.type === 'image/gif') return file
  // 向きの情報は消える前に、読み込むときに反映する
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => {
    throw failed()
  })
  const canvas = document.createElement('canvas')
  canvas.width = bitmap.width
  canvas.height = bitmap.height
  const context = canvas.getContext('2d')
  context?.drawImage(bitmap, 0, 0)
  bitmap.close()
  if (!context) throw failed()
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, file.type, 0.92))
  if (!blob) throw failed()
  // ブラウザが書き出せない形式は PNG になるので、拡張子も合わせる（サーバーは中身と拡張子を照合する）
  const name = blob.type === file.type ? file.name : `${file.name.replace(/\.[^.]*$/, '')}.png`
  return new File([blob], name, { type: blob.type })
}
