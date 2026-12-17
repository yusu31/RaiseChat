import { useState, type FormEvent } from 'react'

/** 窓の中で送る。失敗したら理由を出して、窓は閉じない */
export function useSubmit<T>(action: () => Promise<T>, onDone: (result: T) => void) {
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    setSending(true)
    setError('')
    try {
      onDone(await action())
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
      setSending(false)
    }
  }

  return { error, sending, submit: (event: FormEvent) => void submit(event) }
}
