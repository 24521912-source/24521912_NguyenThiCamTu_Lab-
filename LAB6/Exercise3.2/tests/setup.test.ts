import { describe, expect, it } from 'vitest';

describe('workspace', () => {
  it('runs strict TypeScript tests', () => {
    const value: number = 1;
    expect(value).toBe(1);
  });
});
