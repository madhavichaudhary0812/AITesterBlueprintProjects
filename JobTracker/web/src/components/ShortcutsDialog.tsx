"use client";

import { Modal } from "./Modal";

/** Keyboard shortcuts list, from the prototype. */
export function ShortcutsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const rows: [string[], string][] = [
    [["N"], "Add a new job"],
    [["/"], "Search"],
    [["?"], "Show this list"],
    [["Space"], "Pick up or drop the focused card on the board"],
    [["←", "→"], "While holding a card, move it to the previous or next stage"],
    [["Enter"], "Open the focused card"],
    [["Esc"], "Close a panel"],
  ];
  return (
    <Modal open={open} onClose={onClose} label="Keyboard shortcuts">
      <h2>Keyboard shortcuts</h2>
      <ul className="chk">
        {rows.map(([keys, text]) => (
          <li key={text}>
            {keys.map((k) => (
              <kbd key={k}>{k}</kbd>
            ))}
            <span>{text}</span>
          </li>
        ))}
      </ul>
      <div style={{ textAlign: "right", marginTop: 12 }}>
        <button type="button" className="btn" onClick={onClose}>
          Close
        </button>
      </div>
    </Modal>
  );
}
