export default function SwipeControls({
  onSwipe,
  onUndo,
  canUndo,
  disabled,
}) {
  return (
    <div className="controls">
      <div className="swipe-actions">
        <button
          type="button"
          className="pass-button"
          disabled={disabled}
          onClick={() => onSwipe('left')}
        >
          Pass
        </button>

        <button
          type="button"
          className="super-button"
          disabled={disabled}
          onClick={() => onSwipe('up')}
        >
          Super Like
        </button>

        <button
          type="button"
          className="like-button"
          disabled={disabled}
          onClick={() => onSwipe('right')}
        >
          Like
        </button>
      </div>

      <button
        type="button"
        className="undo-button"
        disabled={!canUndo}
        onClick={onUndo}
      >
        Undo
      </button>
    </div>
  )
}