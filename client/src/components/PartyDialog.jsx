import { useEffect, useRef } from 'react';

/** Lies over the screen until it is closed. What has `data-first` gets the keyboard. */
export default function PartyDialog({ title, className = '', onClose, children }) {
  const dialog = useRef(null);
  useEffect(() => {
    const element = dialog.current;
    // The browser gives the keyboard back to the button once the dialog is closed.
    element.showModal();
    const first = element.querySelector('[data-first]');
    first?.focus();
    first?.select?.();
    return () => element.close();
  }, []);
  return (
    <dialog ref={dialog} className={`move-dialog party-dialog ${className}`} aria-label={title} onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => { if (event.target === dialog.current) onClose(); }}>
      <header>
        <h3>{title}</h3>
        <button type="button" className="dialog-close" aria-label="閉じる" onClick={onClose}>×</button>
      </header>
      {children}
    </dialog>
  );
}
