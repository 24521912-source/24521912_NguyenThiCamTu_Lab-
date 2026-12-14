import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import App from '../../src/App';

async function addTask(title: string) {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText('New task'), title);
  await user.click(screen.getByRole('button', { name: 'Add task' }));
  return user;
}

describe('App', () => {
  it('starts with an empty list', () => {
    render(<App />);
    expect(screen.getByRole('status')).toHaveTextContent('0 tasks remaining');
    expect(within(screen.getByRole('list', { name: 'Tasks' })).queryAllByRole('listitem')).toHaveLength(0);
  });

  it('adds a task, clears the input and updates the counter', async () => {
    render(<App />);
    await addTask('Read chapter 3');

    expect(screen.getByRole('checkbox', { name: 'Read chapter 3' })).not.toBeChecked();
    expect(screen.getByLabelText('New task')).toHaveValue('');
    expect(screen.getByRole('status')).toHaveTextContent('1 task remaining');
  });

  it('shows an accessible error for an empty title', async () => {
    render(<App />);
    await addTask('   ');

    expect(screen.getByRole('alert')).toHaveTextContent('Task title is required.');
    expect(screen.getByLabelText('New task')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.queryAllByRole('checkbox')).toHaveLength(0);
  });

  it('rejects a duplicate task', async () => {
    render(<App />);
    await addTask('Read chapter 3');
    await addTask('read chapter 3');

    expect(screen.getByRole('alert')).toHaveTextContent('This task already exists.');
    expect(screen.getAllByRole('checkbox')).toHaveLength(1);
  });

  it('completes and removes tasks', async () => {
    render(<App />);
    const user = await addTask('Read chapter 3');
    await addTask('Write lab report');

    await user.click(screen.getByRole('checkbox', { name: 'Read chapter 3' }));
    expect(screen.getByRole('status')).toHaveTextContent('1 task remaining');

    await user.click(screen.getByRole('button', { name: 'Remove Write lab report' }));
    expect(screen.queryByRole('checkbox', { name: 'Write lab report' })).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('0 tasks remaining');
  });
});
