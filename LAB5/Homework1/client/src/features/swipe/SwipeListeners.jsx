import { useEffect } from 'react'

const KEY_DIRECTIONS = Object.freeze({
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'up',
})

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