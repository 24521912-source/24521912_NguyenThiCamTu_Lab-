import { describe, it, expect } from 'vitest'
import {
  render,
  screen,
  fireEvent,
  act,
} from '@testing-library/react'
import ReelCard from './ReelCard'

const sampleReel = {
  id: 'reel-01',
  title: 'Demo Highlight 01',
  description: 'A sample video for testing.',
  videoSrc: '/videos/video-01.mp4',
  ticker: 'Demo content',
  isDemo: true,
}

function renderReel() {
  const result = render(
    <section className="reel-feed">
      <ReelCard reel={sampleReel} />
    </section>
  )

  const card = result.container.querySelector('.reel-card')
  const video = result.container.querySelector('video')

  return {
    ...result,
    card,
    video,
  }
}

function emitVisibility(card, ratio) {
  const callback =
    IntersectionObserver.mock.calls.at(-1)[0]

  act(() => {
    callback([
      {
        target: card,
        isIntersecting: ratio > 0,
        intersectionRatio: ratio,
      },
    ])
  })
}

function getPlaybackButton() {
  return screen.getByRole('button', {
    name: 'Toggle video playback',
  })
}

describe('ReelCard playback controls', () => {
  it('renders a semantic playback button', () => {
    renderReel()

    expect(getPlaybackButton().tagName).toBe('BUTTON')

    expect(getPlaybackButton())
      .toHaveAttribute('type', 'button')
  })

  it('starts with aria-pressed set to false', () => {
    renderReel()

    expect(getPlaybackButton())
      .toHaveAttribute('aria-pressed', 'false')
  })

  it('updates the button when the video plays', () => {
    const { card, video } = renderReel()

    emitVisibility(card, 0.9)
    fireEvent.play(video)

    expect(getPlaybackButton())
      .toHaveAttribute('aria-pressed', 'true')

    expect(getPlaybackButton())
      .toHaveTextContent('Pause')
  })

  it('updates the button when the video pauses', () => {
    const { card, video } = renderReel()

    emitVisibility(card, 0.9)

    fireEvent.play(video)
    fireEvent.pause(video)

    expect(getPlaybackButton())
      .toHaveAttribute('aria-pressed', 'false')

    expect(getPlaybackButton())
      .toHaveTextContent('Play')
  })

  it('allows the user to pause an active video', () => {
    const { card, video } = renderReel()

    emitVisibility(card, 0.9)
    fireEvent.play(video)

    fireEvent.click(getPlaybackButton())

    expect(HTMLMediaElement.prototype.pause)
      .toHaveBeenCalled()

    fireEvent.pause(video)

    expect(getPlaybackButton())
      .toHaveAttribute('aria-pressed', 'false')
  })

  it('allows the user to resume an active video', () => {
    const { card } = renderReel()

    emitVisibility(card, 0.9)

    HTMLMediaElement.prototype.play.mockClear()

    fireEvent.click(getPlaybackButton())

    expect(HTMLMediaElement.prototype.play)
      .toHaveBeenCalledTimes(1)
  })

  it('prevents manual playback while the reel is inactive', () => {
    renderReel()

    expect(getPlaybackButton()).toBeDisabled()

    fireEvent.click(getPlaybackButton())

    expect(HTMLMediaElement.prototype.play)
      .not.toHaveBeenCalled()
  })

  it('respects manual pause while the reel remains active', () => {
    const { card, video } = renderReel()

    emitVisibility(card, 0.9)
    fireEvent.play(video)

    fireEvent.click(getPlaybackButton())
    fireEvent.pause(video)

    HTMLMediaElement.prototype.play.mockClear()

    emitVisibility(card, 0.95)

    expect(HTMLMediaElement.prototype.play)
      .not.toHaveBeenCalled()
  })

  it('allows autoplay again after leaving and returning', () => {
    const { card, video } = renderReel()

    emitVisibility(card, 0.9)
    fireEvent.play(video)

    fireEvent.click(getPlaybackButton())
    fireEvent.pause(video)

    emitVisibility(card, 0.2)

    HTMLMediaElement.prototype.play.mockClear()

    emitVisibility(card, 0.9)

    expect(HTMLMediaElement.prototype.play)
      .toHaveBeenCalledTimes(1)
  })

  it('keeps the button paused when playback is rejected', async () => {
    const { card } = renderReel()

    HTMLMediaElement.prototype.play.mockRejectedValue(
      new Error('Playback was blocked')
    )

    await act(async () => {
      emitVisibility(card, 0.9)
    })

    await act(async () => {
      fireEvent.click(getPlaybackButton())
    })

    expect(getPlaybackButton())
      .toHaveAttribute('aria-pressed', 'false')
  })

  it('updates the button when playback ends', () => {
    const { card, video } = renderReel()

    emitVisibility(card, 0.9)

    fireEvent.play(video)
    fireEvent.ended(video)

    expect(getPlaybackButton())
      .toHaveAttribute('aria-pressed', 'false')

    expect(getPlaybackButton())
      .toHaveTextContent('Play')
  })
})