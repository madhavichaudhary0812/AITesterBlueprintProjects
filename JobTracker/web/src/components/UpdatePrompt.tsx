"use client";

import { useSerwist } from "@serwist/turbopack/react";
import { useEffect, useRef, useState } from "react";

/** PRD: a new version asks "Reload to update?" instead of reloading by itself. */
export function UpdatePrompt() {
  const { serwist } = useSerwist();
  const [waiting, setWaiting] = useState(false);
  const accepted = useRef(false);

  useEffect(() => {
    if (!serwist) return;
    const onWaiting = () => setWaiting(true);
    // The first install also takes control of the page; only reload after the user chose Reload.
    const onControlling = () => {
      if (accepted.current) window.location.reload();
    };
    serwist.addEventListener("waiting", onWaiting);
    serwist.addEventListener("controlling", onControlling);
    return () => {
      serwist.removeEventListener("waiting", onWaiting);
      serwist.removeEventListener("controlling", onControlling);
    };
  }, [serwist]);

  if (!waiting) return null;
  return (
    <div className="card updatebar" role="alert">
      <span>Reload to update?</span>
      <button type="button" className="btn sm pri" onClick={() => {
          accepted.current = true;
          serwist?.messageSkipWaiting();
        }}
      >
        Reload
      </button>
    </div>
  );
}
