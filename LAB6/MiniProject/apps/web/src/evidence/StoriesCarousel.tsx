import { useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { Link } from 'react-router';

import { Dialog } from '../components/Dialog.tsx';
import { useLiveData } from '../state/LiveProvider.tsx';

/** Incident stories of every dossier, in a strip that scrolls and opens one story at a time. */
export function StoriesCarousel() {
  const { dossiers } = useLiveData();
  const listRef = useRef<HTMLUListElement>(null);
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const stories = dossiers.flatMap((dossier) => dossier.stories.map((story) => ({ ...story, dossier })));
  const open = openIndex === null ? undefined : stories[openIndex];
  if (stories.length === 0) return null;

  /** Wraps around, so the focused button never becomes disabled. */
  const show = (index: number) => setOpenIndex((index + stories.length) % stories.length);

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
        <button type="button" aria-label="Scroll stories back" onClick={() => scrollStrip(-1)}>
          <span aria-hidden="true">←</span>
        </button>
        <button type="button" aria-label="Scroll stories forward" onClick={() => scrollStrip(1)}>
          <span aria-hidden="true">→</span>
        </button>
      </div>
      <ul ref={listRef} onKeyDown={handleKeyDown}>
        {stories.map((story, index) => (
          <li key={story.id}>
            <button type="button" className="story" aria-haspopup="dialog" onClick={() => setOpenIndex(index)}>
              <span className="muted">{story.happenedAt}</span>
              <strong>{story.title}</strong>
              <span className="hint">{story.dossier.title}</span>
              {story.dossier.isDemo && <span className="tag">Demo</span>}
            </button>
          </li>
        ))}
      </ul>
      {open && openIndex !== null && (
        <Dialog title="Incident story" onClose={() => setOpenIndex(null)}>
          <div aria-live="polite">
            <p className="hint">
              Story {openIndex + 1} of {stories.length}, {open.happenedAt}
              {open.dossier.isDemo && ', invented for this demo'}
            </p>
            <h3>{open.title}</h3>
            <p>{open.text}</p>
          </div>
          <p>
            <Link to={`/dossier/${open.dossier.id}`}>Open the dossier “{open.dossier.title}”</Link>
          </p>
          <div className="actions">
            <button type="button" onClick={() => show(openIndex - 1)}>
              Previous
            </button>
            <button type="button" onClick={() => show(openIndex + 1)}>
              Next
            </button>
          </div>
        </Dialog>
      )}
    </section>
  );
}
