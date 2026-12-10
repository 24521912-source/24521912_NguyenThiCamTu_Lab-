export default function ScoreDisplay({
  score,
  remainingCount,
  historyCount,
}) {
  return (
    <section
      className="score-board"
      aria-label="Deck statistics"
      aria-live="polite"
    >
      <div>
        <span>Score</span>
        <strong
          data-testid="score"
          className={
            score > 0
              ? 'positive'
              : score < 0
                ? 'negative'
                : ''
          }
        >
          {score}
        </strong>
      </div>

      <div>
        <span>Remaining</span>
        <strong>{remainingCount}</strong>
      </div>

      <div>
        <span>Swiped</span>
        <strong>{historyCount}</strong>
      </div>
    </section>
  )
}