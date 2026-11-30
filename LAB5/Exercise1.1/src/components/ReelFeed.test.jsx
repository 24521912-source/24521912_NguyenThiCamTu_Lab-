import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import ReelFeed from './ReelFeed'
import { reels } from '../data/reels'

describe('ReelFeed', () => {
  it('renders all reels from the dataset', () => {
    render(<ReelFeed reels={reels} />)

    expect(
      screen.getAllByRole('article')
    ).toHaveLength(reels.length)
  })

  it('renders reels in dataset order', () => {
    render(<ReelFeed reels={reels} />)

    const headings = screen.getAllByRole('heading', {
      level: 2,
    })

    expect(
      headings.map((heading) => heading.textContent)
    ).toEqual(
      reels.map((reel) => reel.title)
    )
  })

  it('provides an accessible name for the feed', () => {
    render(<ReelFeed reels={reels} />)

    expect(
      screen.getByRole('region', {
        name: 'Vertical video feed',
      })
    ).toBeInTheDocument()
  })

  it('displays a message when there are no reels', () => {
    render(<ReelFeed reels={[]} />)

    expect(
      screen.getByText('No reels available.')
    ).toBeInTheDocument()
  })
})