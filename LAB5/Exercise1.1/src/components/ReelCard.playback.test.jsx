import { StrictMode } from 'react'
import { describe, it, expect, vi } from 'vitest'
import { render, act } from '@testing-library/react'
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

  const feed = result.container.querySelector('.reel-feed')
  const card = result.container.querySelector('.reel-card')
  const video = result.container.querySelector('video')

  return {
    ...result,
    feed,
    card,
    video,
  }
}

function emitVisibility(card, ratio, isIntersecting = true) {
  const observer = vi.mocked(IntersectionObserver)
  const callback = observer.mock.calls.at(-1)[0]

  callback([
    {
      target: card,
      isIntersecting,
      intersectionRatio: ratio,
    },
  ])
}

describe('ReelCard playback', () => {
  it('observes the reel with a threshold of 0.75', () => {
    const { feed, card } = renderReel()

    expect(IntersectionObserver).toHaveBeenCalledWith(
      expect.any(Function),
      {
        root: feed,
        threshold: 0.75,
      }
    )

    const observer = IntersectionObserver.mock.results[0].value

    expect(observer.observe).toHaveBeenCalledWith(card)
  })

  it('pauses when visibility is below 0.75', () => {
    const { card } = renderReel()

    emitVisibility(card, 0.74)

    expect(HTMLMediaElement.prototype.play)
      .not.toHaveBeenCalled()

    expect(HTMLMediaElement.prototype.pause)
      .toHaveBeenCalled()
  })

  it('plays when visibility is exactly 0.75', () => {
    const { card } = renderReel()

    emitVisibility(card, 0.75)

    expect(HTMLMediaElement.prototype.play)
      .toHaveBeenCalledTimes(1)
  })

  it('plays when visibility is above 0.75', () => {
    const { card } = renderReel()

    emitVisibility(card, 0.9)

    expect(HTMLMediaElement.prototype.play)
      .toHaveBeenCalledTimes(1)
  })

  it('pauses when a visible reel becomes inactive', () => {
    const { card } = renderReel()

    emitVisibility(card, 0.9)
    emitVisibility(card, 0.4)

    expect(HTMLMediaElement.prototype.play)
      .toHaveBeenCalledTimes(1)

    expect(HTMLMediaElement.prototype.pause)
      .toHaveBeenCalledTimes(1)
  })

  it('pauses when the reel is not intersecting', () => {
    const { card } = renderReel()

    emitVisibility(card, 0, false)

    expect(HTMLMediaElement.prototype.play)
      .not.toHaveBeenCalled()

    expect(HTMLMediaElement.prototype.pause)
      .toHaveBeenCalled()
  })

  it('disconnects the observer and pauses on unmount', () => {
    const { unmount } = renderReel()

    const observer = IntersectionObserver.mock.results[0].value

    unmount()

    expect(observer.disconnect)
      .toHaveBeenCalledTimes(1)

    expect(HTMLMediaElement.prototype.pause)
      .toHaveBeenCalled()
  })

  it('handles a rejected playback promise', async () => {
    const { card } = renderReel()

    HTMLMediaElement.prototype.play.mockRejectedValueOnce(
      new Error('Playback was blocked')
    )

    await act(async () => {
      emitVisibility(card, 0.9)
    })

    expect(HTMLMediaElement.prototype.play)
      .toHaveBeenCalledTimes(1)
  })

  it('cleans up observers in React Strict Mode', () => {
    const { unmount } = render(
      <StrictMode>
        <ReelCard reel={sampleReel} />
      </StrictMode>
    )

    expect(IntersectionObserver)
      .toHaveBeenCalledTimes(2)

    const observers = IntersectionObserver.mock.results.map(
      (result) => result.value
    )

    expect(observers[0].disconnect)
      .toHaveBeenCalledTimes(1)

    unmount()

    expect(observers[1].disconnect)
      .toHaveBeenCalledTimes(1)
  })
})