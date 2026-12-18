// 見た目の見本（docs/design-system.md）。開発サーバーの /design-preview.html だけで開く。本番のビルドには入らない
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '../styles/theme.css'
import { Preview } from './Preview'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Preview />
  </StrictMode>,
)
