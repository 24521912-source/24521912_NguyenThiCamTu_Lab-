import { useEffect, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';

/** Invented demonstration content. It describes no real person, place or event. */
const SAMPLE_STORIES = [
  { id: 'handrail', time: 'Day 1, 08:10', title: 'Loose handrail', text: 'A handrail on a library staircase came away from the wall. The staircase was closed and a repair was requested.' },
  { id: 'underpass', time: 'Day 1, 17:45', title: 'Flooded underpass', text: 'Heavy rain left water across a pedestrian underpass. People used the crossing above it until the drain was cleared.' },
  { id: 'streetlights', time: 'Day 2, 19:30', title: 'Dark footpath', text: 'Four street lights in a row were out along a footpath. Their pole numbers were noted for the maintenance team.' },
  { id: 'ramp', time: 'Day 3, 09:05', title: 'Blocked ramp', text: 'Delivery boxes covered an access ramp for part of the morning. They were moved after the front desk was told.' },
  { id: 'bus-stop', time: 'Day 4, 21:15', title: 'Skipped bus stop', text: 'A night bus passed a stop where three passengers were waiting. They wrote down the route and the time.' },
  { id: 'notice-board', time: 'Day 5, 12:00', title: 'Empty notice board', text: 'Every notice was removed from a community board overnight. Copies were put up again the next day.' },
];

export function StoriesCarousel() {
  const listRef = useRef<HTMLUListElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const story = openIndex === null ? undefined : SAMPLE_STORIES[openIndex];

  useEffect(() => {
    // The native dialog traps focus, closes on Escape and returns focus to the opener.
    if (story && !dialogRef.current?.open) dialogRef.current?.showModal();
  }, [story]);

  /** Wraps around, so the focused button never becomes disabled. */
  function showStory(index: number) {
    setOpenIndex((index + SAMPLE_STORIES.length) % SAMPLE_STORIES.length);
  }

  function scrollStrip(direction: 1 | -1) {
    const list = listRef.current;
    list?.scrollBy({ left: direction * list.clientWidth * 0.8 });
  }

  function handleKeyDown(event: KeyboardEvent<HTMLUListElement>) {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step) return;

    const buttons = [...event.currentTarget.querySelectorAll('button')];
    const next = buttons[buttons.findIndex((button) => button === document.activeElement) + step];
    if (next) {
      event.preventDefault();
      next.focus();
    }
  }

  return (
    <section className="stories" aria-labelledby="stories-title">
      <div className="section-head">
        <h2 id="stories-title">Incident stories</h2>
        <span className="tag">Sample content</span>
        <div className="stories__scroll">
          <button type="button" aria-label="Scroll stories back" onClick={() => scrollStrip(-1)}>
            <span aria-hidden="true">←</span>
          </button>
          <button type="button" aria-label="Scroll stories forward" onClick={() => scrollStrip(1)}>
            <span aria-hidden="true">→</span>
          </button>
        </div>
      </div>

      <ul ref={listRef} className="stories__list" onKeyDown={handleKeyDown}>
        {SAMPLE_STORIES.map((item, index) => (
          <li key={item.id}>
            <button type="button" className="story" aria-haspopup="dialog" onClick={() => setOpenIndex(index)}>
              <span className="story__time">{item.time}</span>
              <span className="story__title">{item.title}</span>
            </button>
          </li>
        ))}
      </ul>

      <dialog ref={dialogRef} className="story-dialog" aria-labelledby="story-title" onClose={() => setOpenIndex(null)}>
        {story && openIndex !== null && (
          <>
            <div aria-live="polite">
              <p className="hint">
                Sample story {openIndex + 1} of {SAMPLE_STORIES.length}, {story.time}
              </p>
              <h3 id="story-title">{story.title}</h3>
              <p>{story.text}</p>
            </div>
            <div className="actions">
              <button type="button" onClick={() => showStory(openIndex - 1)}>
                Previous
              </button>
              <button type="button" onClick={() => showStory(openIndex + 1)}>
                Next
              </button>
              <button type="button" className="primary" onClick={() => dialogRef.current?.close()}>
                Close
              </button>
            </div>
          </>
        )}
      </dialog>
    </section>
  );
}
