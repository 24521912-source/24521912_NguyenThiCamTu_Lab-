import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import App from './App'

describe('App', () => {
  it('renders the application heading', () => {
    render(<App />)

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Vertical Reels',
      })
    ).toBeInTheDocument()
  })

  it('displays an introductory message', () => {
    render(<App />)

    expect(
      screen.getByText('A simple vertical video experience.')
    ).toBeInTheDocument()
  })

  it('uses a semantic main element', () => {
    render(<App />)

    expect(screen.getByRole('main')).toBeInTheDocument()
  })
})