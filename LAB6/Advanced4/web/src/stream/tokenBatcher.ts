export interface TokenBatcher {
  /** Adds text to the next flush. */
  push(text: string): void;
  /** Flushes the remaining text now. Later chunks are ignored. */
  finish(): void;
  /** Drops the pending text and the scheduled frame. Later chunks are ignored. */
  cancel(): void;
}

/** Collects chunks and passes them on at most once per animation frame, in the order they arrived. */
export function createTokenBatcher(onFlush: (text: string) => void): TokenBatcher {
  let pending = '';
  let frame: number | null = null;
  let closed = false;

  const flush = () => {
    frame = null;
    const text = pending;
    pending = '';
    if (text) onFlush(text);
  };

  const close = () => {
    closed = true;
    if (frame !== null) cancelAnimationFrame(frame);
  };

  return {
    push(text) {
      if (closed) return;
      pending += text;
      frame ??= requestAnimationFrame(flush);
    },
    finish() {
      if (closed) return;
      close();
      // Synchronous, because frames do not run in a hidden tab.
      flush();
    },
    cancel() {
      close();
      pending = '';
    },
  };
}
