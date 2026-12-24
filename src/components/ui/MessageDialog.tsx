'use client';

import { useEffect, useRef } from 'react';

// A pop-up message in the middle of the screen. Used for form problems, which
// an inline error at the top or bottom of a long form would hide: the person
// keeps pressing "Send for review" without ever seeing why nothing happens.
export function MessageDialog({
  message,
  title = 'Please check your listing',
  onClose,
}: {
  message: string | null;
  title?: string;
  onClose: () => void;
}) {
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (message) button.current?.focus();
  }, [message]);

  useEffect(() => {
    if (!message) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [message, onClose]);

  if (!message) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 px-margin-mobile"
      onClick={onClose}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="message-dialog-title"
        aria-describedby="message-dialog-text"
        className="w-full max-w-md rounded-xl bg-surface-container-lowest p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-error/10">
          <span className="material-symbols-outlined text-error">error</span>
        </div>
        <h2 id="message-dialog-title" className="headline-md font-bold text-on-surface">
          {title}
        </h2>
        <p id="message-dialog-text" className="body-md mt-2 text-on-surface-variant">
          {message}
        </p>
        <button ref={button} type="button" onClick={onClose} className="btn-primary mt-5 w-full">
          OK, got it
        </button>
      </div>
    </div>
  );
}
