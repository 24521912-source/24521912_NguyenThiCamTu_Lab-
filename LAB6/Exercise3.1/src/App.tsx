import { useState, type FormEvent } from 'react';

import {
  addTask,
  countRemaining,
  removeTask,
  toggleTask,
  validateTitle,
  type Task,
} from './tasks';

export default function App() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const title = String(new FormData(form).get('title') ?? '');
    const message = validateTitle(title, tasks);
    setError(message);
    if (message) return;
    setTasks((current) => addTask(current, title, crypto.randomUUID()));
    form.reset();
  }

  const remaining = countRemaining(tasks);

  return (
    <main className="app">
      <h1>Task Tracker</h1>

      <form onSubmit={handleSubmit} noValidate>
        <label htmlFor="task-title">New task</label>
        <div className="row">
          <input
            id="task-title"
            name="title"
            autoComplete="off"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? 'task-error' : undefined}
          />
          <button type="submit">Add task</button>
        </div>
        {error && (
          <p id="task-error" role="alert" className="error">
            {error}
          </p>
        )}
      </form>

      <p role="status">
        {remaining} {remaining === 1 ? 'task' : 'tasks'} remaining
      </p>

      <ul aria-label="Tasks">
        {tasks.map((task) => (
          <li key={task.id}>
            <label>
              <input
                type="checkbox"
                checked={task.done}
                onChange={() => setTasks((current) => toggleTask(current, task.id))}
              />
              <span className={task.done ? 'done' : undefined}>{task.title}</span>
            </label>
            <button
              type="button"
              aria-label={`Remove ${task.title}`}
              onClick={() => setTasks((current) => removeTask(current, task.id))}
            >
              Remove
            </button>
          </li>
        ))}
      </ul>
    </main>
  );
}
