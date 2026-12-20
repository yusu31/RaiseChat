import { useState, type FormEvent } from 'react'
import { createWorkspace, type Workspace } from './api.ts'
import Dialog from './Dialog.tsx'

type Props = { onCreated: (workspace: Workspace) => void; onClose: () => void }

function CreateWorkspaceDialog({ onCreated, onClose }: Props) {
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setSending(true)
    setError('')
    try {
      onCreated(await createWorkspace(name))
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
      setSending(false)
    }
  }

  return (
    <Dialog title="ワークスペースを作る" onClose={onClose}>
      <form onSubmit={(e) => void handleSubmit(e)}>
        <label className="field">
          名前 <small>1〜30 文字</small>
          <input required value={name} onChange={(e) => setName(e.target.value)} />
        </label>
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
            作る
          </button>
        </div>
      </form>
    </Dialog>
  )
}

export default CreateWorkspaceDialog
