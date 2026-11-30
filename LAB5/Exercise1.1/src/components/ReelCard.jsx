function ReelCard({ reel }) {
  return (
    <article className="reel-card">
      <video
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