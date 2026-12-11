import {
  useEffect,
  useId,
  useRef,
} from 'react';

import type {
  ReactNode,
} from 'react';

interface AuthDialogProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}

export default function AuthDialog({
  open,
  title,
  onClose,
  children,
}: AuthDialogProps) {
  const titleId = useId();

  const dialogRef =
    useRef<HTMLDialogElement>(null);

  const previousFocusRef =
    useRef<HTMLElement | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;

    if (!dialog) {
      return;
    }

    if (open && !dialog.open) {
      previousFocusRef.current =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;

      dialog.showModal();

      const firstInput =
        dialog.querySelector<HTMLInputElement>(
          'input:not([disabled])',
        );

      firstInput?.focus();
    }

    if (!open && dialog.open) {
      dialog.close();

      previousFocusRef.current?.focus();
      previousFocusRef.current = null;
    }

    return () => {
      if (dialog.open) {
        dialog.close();

        previousFocusRef.current?.focus();
        previousFocusRef.current = null;
      }
    };
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      className="auth-dialog"
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <div className="dialog-header">
        <h2 id={titleId}>{title}</h2>

        <button
          type="button"
          className="close-button"
          aria-label="Close dialog"
          onClick={onClose}
        >
          ×
        </button>
      </div>

      {open ? children : null}
    </dialog>
  );
}