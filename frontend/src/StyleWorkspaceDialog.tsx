import { useState, type FormEvent } from 'react'
import { restyleWorkspace, type Workspace } from './api.ts'
import Dialog from './Dialog.tsx'
import WorkspaceLamp from './WorkspaceLamp.tsx'
import { COLORS, ICON_GROUPS } from './workspaceStyle.ts'

type Props = { workspace: Workspace; onSaved: (workspace: Workspace) => void; onClose: () => void }

/** オーナーが絵と色を選ぶ窓。絵は 7 種類の札で切り替え、絵の下に名前は出さない（読み上げ用の名前だけ持つ） */
function StyleWorkspaceDialog({ workspace, onSaved, onClose }: Props) {
  const [icon, setIcon] = useState(workspace.icon)
  const [color, setColor] = useState(workspace.color)
  const [group, setGroup] = useState(() => ICON_GROUPS.find((g) => g.icons.some((i) => i.key === workspace.icon))?.id ?? ICON_GROUPS[0].id)
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)
  const current = ICON_GROUPS.find((g) => g.id === group) ?? ICON_GROUPS[0]

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setSending(true)
    setError('')
    try {
      onSaved(await restyleWorkspace(workspace.id, icon, color))
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
      setSending(false)
    }
  }

  return (
    <Dialog title="ワークスペースの絵と色" onClose={onClose}>
      <form onSubmit={(e) => void handleSubmit(e)} className="stylepick">
        <p className="preview">
          <WorkspaceLamp icon={icon} color={color} size="lg" />
          <span>{workspace.name}</span>
        </p>
        <div role="tablist" aria-label="絵の種類" className="cats">
          {ICON_GROUPS.map((g) => (
            <button
              key={g.id}
              type="button"
              role="tab"
              aria-selected={g.id === group}
              className="cat"
              onClick={() => setGroup(g.id)}
            >
              {g.label}
            </button>
          ))}
        </div>
        <div role="group" aria-label={`${current.label}の絵`} className="picks">
          {current.icons.map(({ key, label, Icon }) => (
            <button
              key={key}
              type="button"
              className="pick"
              aria-label={label}
              title={label}
              aria-pressed={key === icon}
              onClick={() => setIcon(key)}
            >
              <Icon aria-hidden />
            </button>
          ))}
        </div>
        <div role="group" aria-label="色" className="dots">
          {COLORS.map((c) => (
            <button
              key={c.key}
              type="button"
              className="dot"
              style={{ background: c.value }}
              aria-label={c.label}
              title={c.label}
              aria-pressed={c.key === color}
              onClick={() => setColor(c.key)}
            />
          ))}
        </div>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <div className="foot">
          <button type="button" className="btn ghost" onClick={onClose}>
            やめる
          </button>
          <button className="btn" disabled={sending}>
            保存する
          </button>
        </div>
      </form>
    </Dialog>
  )
}

export default StyleWorkspaceDialog
