import { useState } from 'react';

import {
  fireEvent,
  render,
  screen,
} from '@testing-library/react';

import userEvent from '@testing-library/user-event';

import {
  describe,
  expect,
  it,
} from 'vitest';

import AuthDialog from '../src/components/AuthDialog';

function DialogProbe() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
      >
        Open dialog
      </button>

      <AuthDialog
        open={open}
        title="Test dialog"
        onClose={() => setOpen(false)}
      >
        <label htmlFor="test-email">
          Email address
        </label>

        <input
          id="test-email"
          type="email"
        />
      </AuthDialog>
    </>
  );
}

describe('Authentication dialog', () => {
  it('opens a named native dialog', async () => {
    const user = userEvent.setup();

    render(<DialogProbe />);

    await user.click(
      screen.getByRole('button', {
        name: 'Open dialog',
      }),
    );

    const dialog = screen.getByRole(
      'dialog',
      { name: 'Test dialog' },
    );

    expect(dialog.tagName).toBe('DIALOG');

    expect(dialog).toHaveAttribute('open');
  });

  it('focuses the first input when opened', async () => {
    const user = userEvent.setup();

    render(<DialogProbe />);

    await user.click(
      screen.getByRole('button', {
        name: 'Open dialog',
      }),
    );

    expect(
      screen.getByLabelText('Email address'),
    ).toHaveFocus();
  });

  it('closes the dialog and restores focus', async () => {
    const user = userEvent.setup();

    render(<DialogProbe />);

    const trigger = screen.getByRole(
      'button',
      { name: 'Open dialog' },
    );

    await user.click(trigger);

    await user.click(
      screen.getByRole('button', {
        name: 'Close dialog',
      }),
    );

    expect(
      screen.queryByRole('dialog'),
    ).not.toBeInTheDocument();

    expect(trigger).toHaveFocus();
  });

  it('handles native cancellation', async () => {
    const user = userEvent.setup();

    render(<DialogProbe />);

    await user.click(
      screen.getByRole('button', {
        name: 'Open dialog',
      }),
    );

    const dialog = screen.getByRole(
      'dialog',
    );

    fireEvent(
      dialog,
      new Event('cancel', {
        cancelable: true,
      }),
    );

    expect(
      screen.queryByRole('dialog'),
    ).not.toBeInTheDocument();
  });
});