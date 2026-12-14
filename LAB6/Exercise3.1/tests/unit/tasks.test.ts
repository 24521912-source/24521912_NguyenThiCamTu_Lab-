import { describe, expect, it } from 'vitest';

import {
  addTask,
  countRemaining,
  MAX_TITLE_LENGTH,
  normalizeTitle,
  removeTask,
  toggleTask,
  validateTitle,
  type Task,
} from '../../src/tasks';

const sample: Task[] = [
  { id: 'a', title: 'Read chapter 3', done: false },
  { id: 'b', title: 'Write lab report', done: true },
];

describe('normalizeTitle', () => {
  it('trims and collapses internal whitespace', () => {
    expect(normalizeTitle('  Read \t chapter   3 \n')).toBe('Read chapter 3');
  });
});

describe('validateTitle', () => {
  it('accepts a new non-empty title', () => {
    expect(validateTitle('Review notes', sample)).toBeNull();
  });

  it('rejects empty and whitespace-only titles', () => {
    expect(validateTitle('', sample)).toBe('Task title is required.');
    expect(validateTitle('   \t ', sample)).toBe('Task title is required.');
  });

  it('enforces the maximum length after normalization', () => {
    expect(validateTitle('x'.repeat(MAX_TITLE_LENGTH), [])).toBeNull();
    expect(validateTitle(`  ${'x'.repeat(MAX_TITLE_LENGTH)}  `, [])).toBeNull();
    expect(validateTitle('x'.repeat(MAX_TITLE_LENGTH + 1), [])).toMatch(/at most 80/);
  });

  // Regression: duplicates must be detected regardless of case and spacing.
  it('rejects duplicates ignoring case and extra whitespace', () => {
    expect(validateTitle('read   CHAPTER 3', sample)).toBe('This task already exists.');
  });
});

describe('task list operations', () => {
  it('adds a normalized, unfinished task without mutating the input', () => {
    const next = addTask(sample, '  Plan   sprint ', 'c');
    expect(next).toHaveLength(3);
    expect(next[2]).toEqual({ id: 'c', title: 'Plan sprint', done: false });
    expect(sample).toHaveLength(2);
  });

  it('toggles only the matching task', () => {
    const next = toggleTask(sample, 'a');
    expect(next.map((task) => task.done)).toEqual([true, true]);
    expect(sample[0]?.done).toBe(false);
  });

  it('removes only the matching task and ignores unknown ids', () => {
    expect(removeTask(sample, 'a').map((task) => task.id)).toEqual(['b']);
    expect(removeTask(sample, 'missing')).toEqual(sample);
  });

  // Regression: completed tasks must not count as remaining.
  it('counts only unfinished tasks', () => {
    expect(countRemaining([])).toBe(0);
    expect(countRemaining(sample)).toBe(1);
    expect(countRemaining(toggleTask(sample, 'b'))).toBe(2);
  });
});
