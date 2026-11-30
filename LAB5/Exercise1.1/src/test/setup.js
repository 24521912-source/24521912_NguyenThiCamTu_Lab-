import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { beforeEach, afterEach, vi } from 'vitest'

beforeEach(() => {
  vi.stubGlobal(
    'IntersectionObserver',
    vi.fn(function () {
      return {
        observe: vi.fn(),
        disconnect: vi.fn(),
      }
    })
  )

  vi.spyOn(
    HTMLMediaElement.prototype,
    'play'
  ).mockResolvedValue(undefined)

  vi.spyOn(
    HTMLMediaElement.prototype,
    'pause'
  ).mockImplementation(() => {})
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})