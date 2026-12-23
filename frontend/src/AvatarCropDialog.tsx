import { useState, type FormEvent } from 'react'
import Cropper from 'react-easy-crop'
import { cropImage, type Area } from './cropImage.ts'
import Dialog from './Dialog.tsx'
import FormFoot from './FormFoot.tsx'

/** 切り抜きの拡大の上限。部品の既定は 3 倍なので、部品にも渡す */
const MAX_ZOOM = 10

type Props = { file: File; onDone: (cropped: File) => void; onClose: () => void }

/** アバターの範囲を決める窓。ドラッグ・矢印キーで動かし、つまみ・ホイール・2 本指で拡大する */
function AvatarCropDialog({ file, onDone, onClose }: Props) {
  // 選んだ画像は手元で開くだけ。窓を閉じるときに URL を返す（親は窓ごと作り直すので、file は変わらない）
  const [url] = useState(() => URL.createObjectURL(file))
  const [crop, setCrop] = useState({ x: 0, y: 0 })
  const [zoom, setZoom] = useState(1)
  const [area, setArea] = useState<Area>()
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)

  const close = () => {
    URL.revokeObjectURL(url)
    onClose()
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!area) return
    setSending(true)
    setError('')
    try {
      const cropped = await cropImage(file, area)
      URL.revokeObjectURL(url)
      onDone(cropped)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
      setSending(false)
    }
  }

  return (
    <Dialog title="画像の範囲を決める" onClose={close}>
      <form onSubmit={(e) => void handleSubmit(e)}>
        <p>ドラッグ（矢印キー）で位置を、つまみで大きさを決めます</p>
        <div className="crop-area">
          <Cropper
            image={url}
            crop={crop}
            zoom={zoom}
            maxZoom={MAX_ZOOM}
            aspect={1}
            showGrid={false}
            keyboardStep={8}
            onCropChange={setCrop}
            onZoomChange={setZoom}
            onCropComplete={(_, pixels) => setArea(pixels)}
          />
        </div>
        <label className="field zoom">
          拡大
          <input
            type="range"
            min={1}
            max={MAX_ZOOM}
            step={0.05}
            value={zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
          />
        </label>
        <FormFoot error={error} sending={sending || !area} label="この範囲で使う" onClose={close} />
      </form>
    </Dialog>
  )
}

export default AvatarCropDialog
