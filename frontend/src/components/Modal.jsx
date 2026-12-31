import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";

export default function Modal({ title, onClose, children, small }) {
  const dialog = useRef(null);
  // The native dialog element provides focus trapping, Escape to close and an inert background.
  useEffect(() => { if (!dialog.current.open) dialog.current.showModal(); }, []);
  return createPortal(
    <dialog ref={dialog} className={`app-dialog ${small ? "small" : ""}`} aria-label={title}
      onCancel={(event) => { event.preventDefault(); onClose(); }}>
      <div className="dialog-head">
        <h2>{title}</h2>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Close"><i className="bi bi-x-lg" /></button>
      </div>
      <div className="dialog-body">{children}</div>
    </dialog>, document.body);
}
