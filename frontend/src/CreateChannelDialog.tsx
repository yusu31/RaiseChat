import { useState } from 'react'
import { createChannel, type Channel } from './api.ts'
import Dialog from './Dialog.tsx'
import FormFoot from './FormFoot.tsx'
import { useSubmit } from './useSubmit.ts'

type Props = { workspaceId: number; onCreated: (channel: Channel) => void; onClose: () => void }

function CreateChannelDialog({ workspaceId, onCreated, onClose }: Props) {
  const [name, setName] = useState('')
  const [visibility, setVisibility] = useState<Channel['kind']>('PUBLIC')
  const { error, sending, submit } = useSubmit(() => createChannel(workspaceId, name, visibility), onCreated)

  const choice = (value: Channel['kind'], label: string) => (
    <label>
      <input type="radio" name="visibility" checked={visibility === value} onChange={() => setVisibility(value)} />
      {label}
    </label>
  )

  return (
    <Dialog title="チャンネルを追加" onClose={onClose}>
      <form onSubmit={submit}>
        <label className="field">
          名前 <small>1〜30 文字</small>
          <input required value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <fieldset>
          <legend>公開の範囲</legend>
          {choice('PUBLIC', '公開（誰でも参加できる）')}
          {choice('PRIVATE', '非公開（招待した人だけ）')}
        </fieldset>
        <FormFoot error={error} sending={sending} label="追加" onClose={onClose} />
      </form>
    </Dialog>
  )
}

export default CreateChannelDialog
