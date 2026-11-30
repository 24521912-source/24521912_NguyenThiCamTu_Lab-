import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import ReelCard from './ReelCard'

const sampleReel = {
  id: 'reel-01',
  title: 'Demo Highlight 01',
  description: 'A sample video for testing.',
  videoSrc: '/videos/video-01.mp4',
  ticker: 'Sample ticker message',
  isDemo: true,
}

describe('ReelCard', () => {
  it('renders the reel title', () => {
    render(<ReelCard reel={sampleReel} />)

    expect(
      screen.getByRole('heading', {
        name: sampleReel.title,
      })
    ).toBeInTheDocument()
  })

  it('renders the reel description', () => {
    render(<ReelCard reel={sampleReel} />)

    expect(
      screen.getByText(sampleReel.description)
    ).toBeInTheDocument()
  })

  it('renders a video with the correct source', () => {
    const { container } = render(
      <ReelCard reel={sampleReel} />
    )

    const video = container.querySelector('video')

    expect(video).toBeInTheDocument()
    expect(video).toHaveAttribute('src', sampleReel.videoSrc)
  })

  it('uses a semantic article for the reel', () => {
    render(<ReelCard reel={sampleReel} />)

    expect(
      screen.getByRole('article')
    ).toBeInTheDocument()
  })

  it('identifies the video as demo content', () => {
    render(<ReelCard reel={sampleReel} />)

    expect(
      screen.getByText('Demo content')
    ).toBeInTheDocument()
  })

  it('renders the ticker text from the reel data', () => {
    render(<ReelCard reel={sampleReel} />)

    expect(
      screen.getByRole('region', {
        name: 'Reel information',
      })
    ).toBeInTheDocument()

    expect(
      screen.getAllByText(sampleReel.ticker)
    ).toHaveLength(2)
  })
})