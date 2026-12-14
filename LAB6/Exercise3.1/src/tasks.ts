export interface Task {
  id: string;
  title: string;
  done: boolean;
}

export const MAX_TITLE_LENGTH = 80;

/** Trims the title and collapses internal whitespace runs to one space. */
export function normalizeTitle(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ');
}

/** Returns a user-facing error message, or null when the title is acceptable. */
export function validateTitle(raw: string, tasks: readonly Task[]): string | null {
  const title = normalizeTitle(raw);
  if (title === '') return 'Task title is required.';
  if (title.length > MAX_TITLE_LENGTH) {
    return `Task title must be at most ${MAX_TITLE_LENGTH} characters.`;
  }
  const key = title.toLowerCase();
  if (tasks.some((task) => task.title.toLowerCase() === key)) {
    return 'This task already exists.';
  }
  return null;
}

export function addTask(tasks: readonly Task[], raw: string, id: string): Task[] {
  return [...tasks, { id, title: normalizeTitle(raw), done: false }];
}

export function toggleTask(tasks: readonly Task[], id: string): Task[] {
  return tasks.map((task) => (task.id === id ? { ...task, done: !task.done } : task));
}

export function removeTask(tasks: readonly Task[], id: string): Task[] {
  return tasks.filter((task) => task.id !== id);
}

export function countRemaining(tasks: readonly Task[]): number {
  return tasks.filter((task) => !task.done).length;
}
