import ReelCard from './ReelCard'
import '../styles/Reels.css'

function ReelFeed({ reels = [] }) {
  return (
    <section
      className="reel-feed"
      aria-label="Vertical video feed"
    >
      {reels.length === 0 ? (
        <p className="reel-empty">
          No reels available.
        </p>
      ) : (
        reels.map((reel) => (
          <ReelCard
            key={reel.id}
            reel={reel}
          />
        ))
      )}
    </section>
  )
}

export default ReelFeed