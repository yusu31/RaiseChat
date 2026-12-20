type Props = { error: string; sending: boolean; label: string; danger?: boolean; onClose: () => void }

/** 窓の下の、失敗の理由と「やめる」「実行」 */
function FormFoot({ error, sending, label, danger, onClose }: Props) {
  return (
    <>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="foot">
        <button type="button" className="btn ghost" onClick={onClose}>
          やめる
        </button>
        <button className={danger ? 'btn danger' : 'btn'} disabled={sending}>
          {label}
        </button>
      </div>
    </>
  )
}

export default FormFoot
