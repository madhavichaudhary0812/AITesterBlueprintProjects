"use client";

import { useEffect, useRef, type ReactNode } from "react";

/** Native modal <dialog>: traps focus, closes on Esc, restores focus on close. */
export function Modal({ open, onClose, label, children, wide, id }: { open: boolean; onClose: () => void; label: string; children: ReactNode; wide?: boolean; id?: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} id={id} onClose={onClose} aria-label={label} style={wide ? { width: "min(860px, calc(100% - 24px))" } : undefined}>
      {open && children}
    </dialog>
  );
}
