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

  act(() => {
    callback([
      {
        target: card,
        isIntersecting,
        intersectionRatio: ratio,
      },
    ])
  })
}
function createDeferredPromise() {
  let resolve
  let reject

  const promise = new Promise((resolvePromise, rejectPromise) => {
    resolve = resolvePromise
    reject = rejectPromise
  })

  return {
    promise,
    resolve,
    reject,
  }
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

describe('ReelCard playback safety', () => {
  it('keeps an inactive reel paused after a pending play resolves', async () => {
    const { card } = renderReel()
    const pending = createDeferredPromise()

    HTMLMediaElement.prototype.play.mockReturnValueOnce(
      pending.promise
    )

    emitVisibility(card, 0.9)
    emitVisibility(card, 0.2)

    expect(HTMLMediaElement.prototype.pause)
      .toHaveBeenCalledTimes(1)

    await act(async () => {
      pending.resolve()
    })

    expect(HTMLMediaElement.prototype.pause)
      .toHaveBeenCalledTimes(2)
  })

  it('does not pause a newly active reel when an older play resolves', async () => {
    const { card } = renderReel()
    const firstRequest = createDeferredPromise()
    const secondRequest = createDeferredPromise()

    HTMLMediaElement.prototype.play
      .mockReturnValueOnce(firstRequest.promise)
      .mockReturnValueOnce(secondRequest.promise)

    emitVisibility(card, 0.9)
    emitVisibility(card, 0.2)
    emitVisibility(card, 0.9)

    await act(async () => {
      firstRequest.resolve()
      secondRequest.resolve()
    })

    expect(HTMLMediaElement.prototype.play)
      .toHaveBeenCalledTimes(2)

    expect(HTMLMediaElement.prototype.pause)
      .toHaveBeenCalledTimes(1)
  })

  it('ignores an observer callback after unmount', () => {
    const { card, unmount } = renderReel()

    const callback =
      IntersectionObserver.mock.calls[0][0]

    unmount()

    callback([
      {
        target: card,
        isIntersecting: true,
        intersectionRatio: 0.9,
      },
    ])

    expect(HTMLMediaElement.prototype.play)
      .not.toHaveBeenCalled()
  })

  it('handles a rejected play request after the reel becomes inactive', async () => {
    const { card } = renderReel()
    const pending = createDeferredPromise()

    HTMLMediaElement.prototype.play.mockReturnValueOnce(
      pending.promise
    )

    emitVisibility(card, 0.9)
    emitVisibility(card, 0.2)

    await act(async () => {
      pending.reject(
        new Error('Playback was interrupted')
      )
    })

    expect(HTMLMediaElement.prototype.pause)
      .toHaveBeenCalled()
  })

  it('stops unexpected playback while the reel is inactive', () => {
    const { video } = renderReel()

    video.dispatchEvent(new Event('play'))

    expect(HTMLMediaElement.prototype.pause)
      .toHaveBeenCalled()
  })

  it('does not recreate the observer on ordinary re-renders', () => {
    const { rerender } = renderReel()

    rerender(
      <section className="reel-feed">
        <ReelCard
          reel={{
            ...sampleReel,
            title: 'Updated demo title',
          }}
        />
      </section>
    )

    expect(IntersectionObserver)
      .toHaveBeenCalledTimes(1)
  })

  it('removes the playback safety listener on unmount', () => {
    const { video, unmount } = renderReel()

    unmount()

    HTMLMediaElement.prototype.pause.mockClear()

    video.dispatchEvent(new Event('play'))

    expect(HTMLMediaElement.prototype.pause)
      .not.toHaveBeenCalled()
  })
})