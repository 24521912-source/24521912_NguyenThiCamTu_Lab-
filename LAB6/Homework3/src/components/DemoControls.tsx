import { useState } from 'react';

import { demoUpdates } from '../data/demoFixtures.ts';

export function DemoControls({ onPlay }: { onPlay: (index: number) => void }) {
  const [nextIndex, setNextIndex] = useState(0);
  const next = demoUpdates[nextIndex];

  function playNext() {
    if (!next) return;
    onPlay(nextIndex);
    setNextIndex(nextIndex + 1);
  }

  return (
    <section className="demo-controls" aria-labelledby="demo-heading">
      <h2 id="demo-heading">Sample updates</h2>
      {/* aria-disabled keeps keyboard focus on the button after the last update. */}
      <button type="button" onClick={playNext} aria-disabled={!next} aria-describedby="demo-next">
        Play next update
      </button>
      <p id="demo-next">
        {next ? `Next: ${next.label}` : 'All sample updates have been played. Reload the page to start again.'}
      </p>
    </section>
  );
}
