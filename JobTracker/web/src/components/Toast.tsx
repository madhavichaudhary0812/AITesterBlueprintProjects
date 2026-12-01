"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";

type ShowToast = (text: string, undo?: () => void | Promise<void>) => void;

const ToastContext = createContext<ShowToast>(() => {});

export const useToast = () => useContext(ToastContext);

/** Toast with an optional Undo, visible for 5 seconds (PRD: "Undo for 5 seconds"). */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const undoRef = useRef<(() => void | Promise<void>) | undefined>(undefined);
  const [hasUndo, setHasUndo] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const show = useCallback<ShowToast>((t, undo) => {
    undoRef.current = undo;
    setHasUndo(Boolean(undo));
    setText(t);
    setOpen(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setOpen(false);
      undoRef.current = undefined;
    }, 5000);
  }, []);

  useEffect(() => () => clearTimeout(timer.current), []);

  const onUndo = async () => {
    const undo = undoRef.current;
    undoRef.current = undefined;
    setOpen(false);
    clearTimeout(timer.current);
    if (undo) await undo();
  };

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div className={`toast${open ? " on" : ""}`} role="status" aria-live="polite" data-testid="toast">
        <span id="toastT">{text}</span>
        {hasUndo && open && (
          <button type="button" id="toastU" onClick={onUndo}>
            Undo
          </button>
        )}
      </div>
    </ToastContext.Provider>
  );
}
