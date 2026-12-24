/**
 * The entries known to this page, one per content ID. A removed entry stays as a mark without
 * an item, so an older event or response cannot bring it back.
 */
function merge(entries, event) {
  const { kind, id, updatedAt } = event.type === 'upsert' ? event.item : event;
  const key = `${kind}/${id}`;
  const known = entries.get(key);
  // ISO timestamps in UTC sort as text.
  if (known && known.updatedAt > updatedAt) return;
  entries.set(key, { updatedAt, item: event.type === 'upsert' ? event.item : null });
}

export class FeedState {
  #entries = new Map();
  #latestLoad = 0;
  /** Events that arrived while the feed is being loaded, otherwise null. */
  #arrived = null;

  apply(event) {
    merge(this.#entries, event);
    this.#arrived?.push(event);
  }

  /**
   * Replaces everything with the answer of the API, which also drops entries that were removed
   * while the page was offline. Events that arrived during the request are applied on top.
   */
  async load(fetchItems) {
    const load = (this.#latestLoad += 1);
    this.#arrived = [];
    const items = await fetchItems();
    if (load !== this.#latestLoad) return;

    const entries = new Map();
    for (const item of items) merge(entries, { type: 'upsert', item });
    for (const event of this.#arrived) merge(entries, event);
    this.#entries = entries;
    this.#arrived = null;
  }

  /** Visible items, newest first. */
  items() {
    return [...this.#entries.values()]
      .flatMap(({ item }) => item ?? [])
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }
}
