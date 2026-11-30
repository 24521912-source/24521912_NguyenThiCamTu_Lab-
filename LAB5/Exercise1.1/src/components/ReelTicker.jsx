import { useState } from 'react'

function ReelTicker({ text }) {
  const [isPaused, setIsPaused] = useState(false)

  if (!text?.trim()) {
    return null
  }

  return (
    <section
      className="reel-ticker"
      aria-label="Reel information"
    >
      <div className="reel-ticker-viewport">
        <div
          className={
            `reel-ticker-track${isPaused ? ' is-paused' : ''}`
          }
        >
          <span className="reel-ticker-text">
            {text}
          </span>

          <span
            className="reel-ticker-text"
            aria-hidden="true"
          >
            {text}
          </span>
        </div>
      </div>

      <button
        type="button"
        className="reel-ticker-button"
        aria-label="Pause ticker animation"
        aria-pressed={isPaused}
        onClick={() => setIsPaused((previous) => !previous)}
      >
        Pause ticker
      </button>
    </section>
  )
}

export default ReelTicker