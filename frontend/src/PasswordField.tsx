import { Eye, EyeOff } from 'lucide-react'
import { useId, useState, type InputHTMLAttributes, type ReactNode } from 'react'

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'id'> & { label: ReactNode }

/** パスワードの入力欄。打ち間違いを目で確かめられるように、表示と伏せ字を切り替える */
function PasswordField({ label, ...input }: Props) {
  const id = useId()
  const [shown, setShown] = useState(false)
  const Icon = shown ? EyeOff : Eye
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="secret">
        <input {...input} id={id} type={shown ? 'text' : 'password'} />
        <button
          type="button"
          aria-label="入力した文字を表示"
          title={shown ? '隠す' : '表示する'}
          aria-pressed={shown}
          onClick={() => setShown(!shown)}
        >
          <Icon aria-hidden className="icon" />
        </button>
      </div>
    </div>
  )
}

export default PasswordField
