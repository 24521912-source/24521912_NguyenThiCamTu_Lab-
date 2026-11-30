import { useEffect, useRef } from 'react'

function ReelCard({ reel }) {
  const cardRef = useRef(null)
  const videoRef = useRef(null)

  useEffect(() => {
    const card = cardRef.current
    const video = videoRef.current

    if (!card || !video) {
      return
    }

    const root = card.closest('.reel-feed')
    let disposed = false

    const observer = new IntersectionObserver(
      (entries) => {
        if (disposed) {
          return
        }

        entries.forEach((entry) => {
          if (entry.target !== card) {
            return
          }

          const isVisible =
            entry.isIntersecting &&
            entry.intersectionRatio >= 0.75

          if (isVisible) {
            video.play().catch(() => {
              // Playback may be blocked by the browser.
            })
          } else {
            video.pause()
          }
        })
      },
      {
        root,
        threshold: 0.75,
      }
    )

    observer.observe(card)

    return () => {
      disposed = true
      observer.disconnect()
      video.pause()
    }
  }, [])

  return (
    <article ref={cardRef} className="reel-card">
      <video
        ref={videoRef}
        className="reel-video"
        src={reel.videoSrc}
        aria-label={reel.title}
        muted
        playsInline
        preload="metadata"
      />

      <div className="reel-overlay">
        {reel.isDemo && (
          <span className="reel-badge">
            Demo content
          </span>
        )}

        <h2 className="reel-title">
          {reel.title}
        </h2>

        <p className="reel-description">
          {reel.description}
        </p>
      </div>
    </article>
  )
}

export default ReelCard