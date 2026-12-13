import { useEffect, useRef, type ReactNode } from "react";
import { Icon } from "./ui";

export function Modal({ title, children, onClose, busy = false }: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  busy?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  return <dialog ref={dialog} aria-labelledby="modal-title" onCancel={(event) => {
    event.preventDefault();
    if (!busy) onClose();
  }} onClick={(event) => { if (event.target === dialog.current && !busy) onClose(); }}>
    <div className="dialog-layout">
      <div className="dialog-heading">
        <h2 id="modal-title">{title}</h2>
        <button type="button" className="icon-btn" aria-label="Close dialog" disabled={busy} onClick={onClose}>
          <Icon name="close" />
        </button>
      </div>
      {children}
    </div>
  </dialog>;
}
