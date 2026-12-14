export interface Reel {
  /** Client-generated id that the server echoes back, so the optimistic copy and the event share it. */
  _id: string;
  caption: string;
}

/**
 * Minimal shape of a realtime channel (for example a Pusher channel bound to a
 * change-stream event). Tests use a local in-memory fixture; no live Pusher connection exists.
 */
export interface ReelChannel {
  subscribe(handler: (reel: Reel) => void): () => void;
}
