import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, test } from 'vitest'
import App from './App.tsx'

afterEach(cleanup)

test('アプリ名が見出しに出る', () => {
  render(<App />)
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('RaiseChat')
})
