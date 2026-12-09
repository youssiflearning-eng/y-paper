"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";

/** A native modal supplies focus trapping, Escape and focus return without a UI kit. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const node = dialog.current;
    if (!node) return;
    node.showModal();
    const close = () => closeRef.current();
    node.addEventListener("close", close);
    return () => { node.removeEventListener("close", close); if (node.open) node.close(); };
  }, []);
  return <dialog ref={dialog} className="v3-sheet" aria-labelledby="sheet-title" onClick={event => {
    if (event.target === event.currentTarget) event.currentTarget.close();
  }}>
    <header className="v3-sheet-head"><h2 id="sheet-title">{title}</h2><button className="v3-icon-button" type="button" aria-label="Close" onClick={() => dialog.current?.close()}><X size={20} strokeWidth={1.5} /></button></header>
    <div className="v3-sheet-body">{children}</div>
  </dialog>;
}
