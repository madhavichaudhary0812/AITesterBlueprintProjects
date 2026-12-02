"use client";

import { useState, type FormEvent } from "react";
import { passwordPolicyError } from "@/lib/password-policy";

export function ChangePasswordForm() {
  const [currentPassword, setCurrentPassword] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setSaved(false);
    const policyError = passwordPolicyError(password);
    if (policyError) {
      setError(policyError);
      return;
    }
    if (password !== confirmation) {
      setError("Passwords do not match.");
      return;
    }
    setLoading(true);
    try {
      const response = await fetch("/api/account/password", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, password, confirmation }),
      });
      const result = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(result.error ?? "Password update failed. Try again.");
        return;
      }
      setCurrentPassword("");
      setPassword("");
      setConfirmation("");
      setSaved(true);
    } catch {
      setError("Password update failed. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="card password-card">
      <h2>Password</h2>
      <p className="auth-intro">Set a password for future sign-ins or change your existing password.</p>
      <form className="auth-form" onSubmit={submit}>
        <label className="auth-field">
          Current password <span className="hint">(leave blank if setting one for the first time)</span>
          <input type="password" autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} />
        </label>
        <label className="auth-field">
          New password
          <input type="password" autoComplete="new-password" required value={password} onChange={(event) => setPassword(event.target.value)} />
        </label>
        <label className="auth-field">
          Confirm new password
          <input type="password" autoComplete="new-password" required value={confirmation} onChange={(event) => setConfirmation(event.target.value)} />
        </label>
        <p className="hint">Use 12–128 characters with lowercase, uppercase, a number, and a symbol.</p>
        {error && <p className="auth-error" role="alert">{error}</p>}
        {saved && <p className="auth-success" role="status">Password updated successfully.</p>}
        <button type="submit" className="btn pri" disabled={loading}>{loading ? "Saving…" : "Update password"}</button>
      </form>
    </div>
  );
}
