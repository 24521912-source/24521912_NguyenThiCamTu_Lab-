import { useEffect, useId, useRef } from 'react';
import type { ReactNode } from 'react';

interface DialogProps {
  title: string;
  onClose: () => void;
  className?: string;
  children: ReactNode;
}

/**
 * A native modal, open while it is mounted. The browser keeps focus inside, closes it on
 * Escape and returns focus to the control that opened it.
 */
export function Dialog({ title, onClose, className = '', children }: DialogProps) {
  const id = useId();
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    // Closing before React removes the element is what restores focus.
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className={`dialog ${className}`}
      aria-labelledby={id}
      // StrictMode closes and reopens the dialog once; that late event must not count.
      onClose={() => !ref.current?.open && onClose()}
    >
      <div className="dialog__head">
        <h2 id={id}>{title}</h2>
        <button type="button" onClick={() => ref.current?.close()}>
          Close
        </button>
      </div>
      {children}
    </dialog>
  );
}
