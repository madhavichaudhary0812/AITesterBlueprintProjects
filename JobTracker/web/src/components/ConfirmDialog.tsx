"use client";

import { useLayoutEffect, useRef } from "react";

export interface ConfirmButton {
  label: string;
  primary?: boolean;
  onClick?: () => void;
}

interface Props {
  open: boolean;
  title: string;
  body: string;
  buttons: ConfirmButton[];
  onClose: () => void;
}

/** In-app confirm dialog (no window.confirm). Native modal <dialog> traps focus and closes on Esc. */
export function ConfirmDialog({ open, title, body, buttons, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog ref={ref} onClose={onClose} aria-labelledby="cfmT">
      <h2 id="cfmT">{title}</h2>
      <p>{body}</p>
      <div style={{ display: "flex", gap: 8, justifyContent: "end", flexWrap: "wrap", marginTop: 12 }}>
        {buttons.map((b) => (
          <button
            key={b.label}
            type="button"
            className={`btn${b.primary ? " pri" : ""}`}
            onClick={() => {
              onClose();
              b.onClick?.();
            }}
          >
            {b.label}
          </button>
        ))}
      </div>
    </dialog>
  );
}
