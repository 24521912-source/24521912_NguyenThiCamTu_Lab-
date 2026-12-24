import { describe, expect, it } from 'vitest';

import { FeedState } from '../../public/feedState.js';

const at = (second) => `2026-01-01T00:00:0${second}.000Z`;
const item = (id, updated = 1, text = id) => ({ kind: 'posts', id, text, createdAt: at(1), updatedAt: at(updated) });
const upsert = (...args) => ({ type: 'upsert', eventId: 'e', item: item(...args) });
const remove = (id, updated) => ({ type: 'remove', eventId: 'e', kind: 'posts', id, updatedAt: at(updated) });
const texts = (feed) => feed.items().map((entry) => entry.text);

describe('FeedState', () => {
  it('shows a repeated event once and ignores an older version', () => {
    const feed = new FeedState();
    for (const event of [upsert('a', 2, 'new'), upsert('a', 2, 'new'), upsert('a', 1, 'old')]) feed.apply(event);
    expect(texts(feed)).toEqual(['new']);
  });

  it('keeps an entry removed until a newer version arrives', () => {
    const feed = new FeedState();
    feed.apply(upsert('a', 1));
    feed.apply(remove('a', 2));
    feed.apply(upsert('a', 1));
    expect(texts(feed)).toEqual([]);
    feed.apply(upsert('a', 3, 'restored'));
    expect(texts(feed)).toEqual(['restored']);
  });

  it('applies events that arrive during loading on top of the response', async () => {
    const feed = new FeedState();
    await feed.load(async () => {
      feed.apply(remove('hidden', 2));
      feed.apply(upsert('live', 2));
      return [item('hidden', 1), item('stored', 1)];
    });
    expect(texts(feed).sort()).toEqual(['live', 'stored']);
  });

  it('drops entries that disappeared while no events arrived', async () => {
    const feed = new FeedState();
    feed.apply(upsert('gone'));
    await feed.load(async () => [item('stored')]);
    expect(texts(feed)).toEqual(['stored']);
  });

  it('ignores the response of an earlier load', async () => {
    const feed = new FeedState();
    let finishFirst;
    const first = feed.load(() => new Promise((resolve) => (finishFirst = resolve)));
    await feed.load(async () => [item('second')]);
    finishFirst([item('first')]);
    await first;
    expect(texts(feed)).toEqual(['second']);
  });
});
