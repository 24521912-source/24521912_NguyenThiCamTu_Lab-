import { describe, it, expect } from 'vitest'
import { reels } from './reels'

describe('Reel dataset', () => {
  it('contains three demo reels', () => {
    expect(reels).toHaveLength(3)
  })

  it('uses unique and stable IDs', () => {
    const ids = reels.map((reel) => reel.id)

    expect(ids.every((id) => typeof id === 'string' && id.length > 0))
      .toBe(true)

    expect(new Set(ids).size).toBe(reels.length)
  })

  it('uses local MP4 video paths', () => {
    reels.forEach((reel) => {
      expect(reel.videoSrc).toMatch(/^\/videos\/[\w-]+\.mp4$/)
    })
  })

  it('provides the required display information', () => {
    reels.forEach((reel) => {
      expect(reel.title).toEqual(expect.any(String))
      expect(reel.description).toEqual(expect.any(String))
      expect(reel.ticker).toEqual(expect.any(String))

      expect(reel.title.trim()).not.toBe('')
      expect(reel.description.trim()).not.toBe('')
      expect(reel.ticker.trim()).not.toBe('')
    })
  })

  it('identifies all reels as demo content', () => {
    reels.forEach((reel) => {
      expect(reel.isDemo).toBe(true)
    })
  })
})