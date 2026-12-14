export interface CounterEventSource {
  subscribe(listener: () => void): () => void;
}

/** LOCAL EVENT FIXTURE: an in-memory event source standing in for a WebSocket or SSE stream. */
export function createLocalEventSource() {
  const listeners = new Set<() => void>();
  return {
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    emit() {
      for (const listener of [...listeners]) listener();
    },
    listenerCount: () => listeners.size,
  };
}
