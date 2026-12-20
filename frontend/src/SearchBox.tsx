import { Search } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'

/** 上の帯の検索の入力欄（F-16） */
function SearchBox({ workspaceId }: { workspaceId: number }) {
  const [q, setQ] = useState('')
  const navigate = useNavigate()

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (q.trim()) void navigate(`/w/${workspaceId}/search?q=${encodeURIComponent(q)}`)
  }

  return (
    <form role="search" className="search" onSubmit={handleSubmit}>
      <Search aria-hidden className="icon" />
      <input
        type="search"
        aria-label="メッセージを検索"
        placeholder="検索"
        maxLength={100}
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
    </form>
  )
}

export default SearchBox
