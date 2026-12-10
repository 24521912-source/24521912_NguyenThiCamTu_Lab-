import { useEffect, useRef } from 'react'

const KEY_DIRECTIONS = Object.freeze({
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'up',
})

const SWIPE_THRESHOLD = 50

function isEditableTarget(target) {
  if (!(target instanceof Element)) {
    return false
  }

  return Boolean(
    target.closest(
      'input, textarea, select, [role="textbox"], ' +
      '[contenteditable]:not([contenteditable="false"])'
    )
  )
}

export default function SwipeListeners({
  swipe,
  undoLastSwipe,
}) {
  useEffect(() => {
    function handleKeyDown(event) {
      if (
        event.defaultPrevented ||
        event.ctrlKey ||
        event.altKey ||
        event.metaKey ||
        event.shiftKey ||
        event.isComposing ||
        isEditableTarget(event.target)
      ) {
        return
      }

      const isSwipeKey = Object.hasOwn(
        KEY_DIRECTIONS,
        event.key
      )

      if (!isSwipeKey && event.key !== 'Backspace') {
        return
      }

      event.preventDefault()

      if (event.repeat) {
        return
      }

      if (event.key === 'Backspace') {
        undoLastSwipe()
        return
      }

      swipe(KEY_DIRECTIONS[event.key])
    }

    window.addEventListener('keydown', handleKeyDown)

    return () => {
      window.removeEventListener(
        'keydown',
        handleKeyDown
      )
    }
  }, [swipe, undoLastSwipe])

  return null
}

export function PointerSwipeArea({ swipe, children }) {
  const gesture = useRef(null)

  function handlePointerDown(event) {
    if (
      event.isPrimary === false ||
      event.button !== 0 ||
      gesture.current
    ) {
      return
    }

    gesture.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
    }

    try {
      event.currentTarget.setPointerCapture?.(
        event.pointerId
      )
    } catch {
      // Pointer capture may be unavailable.
    }
  }

  function handlePointerUp(event) {
    const current = gesture.current

    if (
      !current ||
      current.pointerId !== event.pointerId
    ) {
      return
    }

    gesture.current = null

    const dx = event.clientX - current.startX
    const dy = event.clientY - current.startY

    const absX = Math.abs(dx)
    const absY = Math.abs(dy)

    if (
      absX > absY &&
      absX > SWIPE_THRESHOLD
    ) {
      swipe(dx > 0 ? 'right' : 'left')
      return
    }

    if (
      absY > absX &&
      dy < -SWIPE_THRESHOLD
    ) {
      swipe('up')
    }
  }

  function cancelGesture(event) {
    if (
      gesture.current?.pointerId === event.pointerId
    ) {
      gesture.current = null
    }
  }

  function handlePointerLeave(event) {
    const hasCapture =
      event.currentTarget.hasPointerCapture?.(
        event.pointerId
      )

    if (!hasCapture) {
      cancelGesture(event)
    }
  }

  return (
    <div
      className="pointer-swipe-area"
      data-testid="pointer-swipe-area"
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerCancel={cancelGesture}
      onLostPointerCapture={cancelGesture}
      onPointerLeave={handlePointerLeave}
    >
      {children}
    </div>
  )
}