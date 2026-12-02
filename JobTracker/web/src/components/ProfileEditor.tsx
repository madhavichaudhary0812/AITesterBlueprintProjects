"use client";

import { useState, type FormEvent } from "react";
import type { AccountInfo } from "./Account";
import { Modal } from "./Modal";
import { useToast } from "./Toast";

export function ProfileEditor({
  account,
  open,
  onClose,
  onSaved,
}: {
  account: AccountInfo;
  open: boolean;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const toast = useToast();
  const [firstName, setFirstName] = useState(account.firstName ?? "");
  const [lastName, setLastName] = useState(account.lastName ?? "");
  const [email, setEmail] = useState(account.email ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const response = await fetch("/api/account", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ firstName, lastName, email }),
      });
      const result = (await response.json()) as { error?: string; pendingEmail?: string | null };
      if (!response.ok) {
        setError(result.error ?? "Couldn’t save your profile. Please try again.");
        return;
      }
      await onSaved();
      toast(result.pendingEmail ? `Profile saved. Verify ${result.pendingEmail} to change your sign-in email.` : "Profile saved.");
      onClose();
    } catch {
      setError("Couldn’t save your profile. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} label="Edit your profile">
      <h2>Edit your profile</h2>
      <p className="hint" style={{ marginBottom: 14 }}>
        Add your name for a personalized greeting. Email changes take effect after you confirm the link we send.
      </p>
      <form onSubmit={save} style={{ display: "grid", gap: 12 }}>
        <label>
          First name
          <input autoComplete="given-name" maxLength={80} required value={firstName} onChange={(event) => setFirstName(event.target.value)} />
        </label>
        <label>
          Last name
          <input autoComplete="family-name" maxLength={80} required value={lastName} onChange={(event) => setLastName(event.target.value)} />
        </label>
        <label>
          Email
          <input type="email" autoComplete="email" maxLength={254} required value={email} onChange={(event) => setEmail(event.target.value)} />
        </label>
        {error && <p role="alert" className="hint">{error}</p>}
        <div style={{ display: "flex", justifyContent: "end", gap: 8, marginTop: 4 }}>
          <button type="button" className="btn" onClick={onClose} disabled={saving}>Later</button>
          <button type="submit" className="btn pri" disabled={saving}>{saving ? "Saving…" : "Save profile"}</button>
        </div>
      </form>
    </Modal>
  );
}
