
import { useEffect, useRef, useState } from 'react'
import ReelTicker from './ReelTicker'

function ReelCard({ reel }) {
  const cardRef = useRef(null)
  const videoRef = useRef(null)
  const controllerRef = useRef(null)

  const [isPlaying, setIsPlaying] = useState(false)
  const [isActive, setIsActive] = useState(false)

  useEffect(() => {
    const card = cardRef.current
    const video = videoRef.current

    if (!card || !video) {
      return
    }

    const root = card.closest('.reel-feed')

    let disposed = false
    let active = false
    let manuallyPaused = false

    function canPlay() {
      return !disposed && active && !manuallyPaused
    }

    function pauseIfInactive() {
      if (!disposed && !canPlay()) {
        video.pause()
      }
    }

    async function requestPlayback() {
      if (!canPlay()) {
        return
      }

      try {
        await video.play()
        pauseIfInactive()
      } catch {
        // Playback may be blocked or interrupted.
      }
    }

    function handlePlay() {
      if (!canPlay()) {
        pauseIfInactive()
        return
      }

      setIsPlaying(true)
    }

    function handlePause() {
      if (!disposed) {
        setIsPlaying(false)
      }
    }

    function manualPause() {
      manuallyPaused = true
      video.pause()
    }

    function manualPlay() {
      manuallyPaused = false
      void requestPlayback()
    }

    controllerRef.current = {
      play: manualPlay,
      pause: manualPause,
    }

    video.addEventListener('play', handlePlay)
    video.addEventListener('pause', handlePause)
    video.addEventListener('ended', handlePause)

    const observer = new IntersectionObserver(
      (entries) => {
        if (disposed) {
          return
        }

        entries.forEach((entry) => {
          if (entry.target !== card) {
            return
          }

          active =
            entry.isIntersecting &&
            entry.intersectionRatio >= 0.75

          setIsActive(active)

          if (active) {
            void requestPlayback()
          } else {
            manuallyPaused = false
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
      active = false

      controllerRef.current = null

      observer.disconnect()

      video.removeEventListener('play', handlePlay)
      video.removeEventListener('pause', handlePause)
      video.removeEventListener('ended', handlePause)

      video.pause()
    }
  }, [])

  function handlePlaybackToggle() {
    const controller = controllerRef.current

    if (!controller || !isActive) {
      return
    }

    if (isPlaying) {
      controller.pause()
    } else {
      controller.play()
    }
  }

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

      <ReelTicker text={reel.ticker} />

      <div className="reel-overlay">
        <div className="reel-actions">
          <button
            type="button"
            className="reel-playback-button"
            aria-label="Toggle video playback"
            aria-pressed={isPlaying}
            disabled={!isActive}
            onClick={handlePlaybackToggle}
          >
            {isPlaying ? 'Pause' : 'Play'}
          </button>
        </div>

        <div className="reel-info">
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
      </div>
    </article>
  )
}

export default ReelCard
