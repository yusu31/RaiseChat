import { Download } from 'lucide-react'
import type { Attachment } from './api.ts'

const size = (bytes: number) =>
  bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.ceil(bytes / 1024)} KB`

/** 画像は縮小して表示、動画はその場で再生、ほかはダウンロード（AC-36）。PDF は新しいタブで開いて見ることもできる（#145） */
function AttachmentList({ attachments }: { attachments: Attachment[] }) {
  return (
    <div className="files">
      {attachments.map((a) => {
        const url = `/api/attachments/${a.id}`
        if (a.contentType.startsWith('image/'))
          return (
            <a key={a.id} href={url} target="_blank" rel="noopener noreferrer">
              <img src={url} alt={a.name} />
            </a>
          )
        if (a.contentType.startsWith('video/'))
          return <video key={a.id} src={url} controls preload="metadata" aria-label={a.name} />
        if (a.contentType === 'application/pdf')
          return (
            <span key={a.id} className="pdf">
              <a href={`${url}?preview=true`} target="_blank" rel="noopener noreferrer">
                {a.name}（{size(a.size)}）
              </a>
              <a className="save" href={url} download={a.name} aria-label={`${a.name} をダウンロード`}>
                <Download aria-hidden className="icon" />
              </a>
            </span>
          )
        return (
          <a key={a.id} href={url} download={a.name}>
            {a.name}（{size(a.size)}）
          </a>
        )
      })}
    </div>
  )
}

export default AttachmentList
