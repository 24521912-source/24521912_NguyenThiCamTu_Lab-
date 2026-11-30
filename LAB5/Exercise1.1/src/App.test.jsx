import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import App from './App'
import { reels } from './data/reels'

describe('App', () => {
  it('uses a semantic main element', () => {
    render(<App />)

    expect(
      screen.getByRole('main')
    ).toBeInTheDocument()
  })

  it('renders the vertical video feed', () => {
    render(<App />)

    expect(
      screen.getByRole('region', {
        name: 'Vertical video feed',
      })
    ).toBeInTheDocument()
  })

  it('displays all demo reels', () => {
    render(<App />)

    expect(
      screen.getAllByRole('article')
    ).toHaveLength(reels.length)
  })
})