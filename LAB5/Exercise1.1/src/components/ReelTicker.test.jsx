import { describe, it, expect } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import ReelTicker from './ReelTicker'

describe('ReelTicker', () => {
  const message = 'Demo content | Not verified evidence'

  it('renders the supplied ticker text', () => {
    render(<ReelTicker text={message} />)

    expect(
      screen.getByRole('region', {
        name: 'Reel information',
      })
    ).toBeInTheDocument()

    expect(
      screen.getAllByText(message)
    ).toHaveLength(2)
  })

  it('hides duplicated text from assistive technology', () => {
    render(<ReelTicker text={message} />)

    const copies = screen.getAllByText(message)

    expect(copies[0])
      .not.toHaveAttribute('aria-hidden', 'true')

    expect(copies[1])
      .toHaveAttribute('aria-hidden', 'true')
  })

  it('does not render a ticker for empty text', () => {
    const { container, rerender } = render(
      <ReelTicker text="" />
    )

    expect(container).toBeEmptyDOMElement()

    rerender(<ReelTicker text="   " />)

    expect(container).toBeEmptyDOMElement()

    rerender(<ReelTicker />)

    expect(container).toBeEmptyDOMElement()
  })

  it('allows the user to pause and resume the animation', () => {
    const { container } = render(
      <ReelTicker text={message} />
    )

    const button = screen.getByRole('button', {
      name: 'Pause ticker animation',
    })

    const track = container.querySelector('.reel-ticker-track')

    expect(button)
      .toHaveAttribute('aria-pressed', 'false')

    fireEvent.click(button)

    expect(button)
      .toHaveAttribute('aria-pressed', 'true')

    expect(track)
      .toHaveClass('is-paused')

    fireEvent.click(button)

    expect(button)
      .toHaveAttribute('aria-pressed', 'false')

    expect(track)
      .not.toHaveClass('is-paused')
  })
})