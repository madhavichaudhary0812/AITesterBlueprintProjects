"use client";

import { signIn } from "next-auth/react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type FormEvent, type ReactNode } from "react";
import { passwordPolicyError } from "@/lib/password-policy";
import { useAccount } from "./Account";

function AuthFrame({ title, children }: { title: string; children: ReactNode }) {
  const pathname = usePathname();
  return (
    <main className="auth-page">
      <section className="auth-hero" aria-label="Job Tracker by Madhavi">
        <Link href="/login" className="auth-hero-brand">
          <span className="auth-logo" aria-hidden="true">
            <svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
              <rect x="3" y="7" width="18" height="14" rx="3" />
              <path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18M10 13v2h4v-2" />
            </svg>
          </span>
          <span>Job Tracker<small>By Madhavi</small></span>
        </Link>
        <div className="auth-hero-copy">
          <p className="auth-eyebrow">YOUR CAREER, ORGANIZED</p>
          <h2>Your next chapter<br />starts here.</h2>
          <p>Stay organized, take control of your job search and move one step closer to your next opportunity.</p>
          <ul className="auth-features">
            <li><span aria-hidden="true">✓</span>Track every job application in one place</li>
            <li><span aria-hidden="true">✓</span>Stay ahead of interviews and follow-ups</li>
            <li><span aria-hidden="true">✓</span>Turn your career goals into progress</li>
          </ul>
        </div>
        <p className="auth-hero-foot">Designed for your career journey.</p>
      </section>
      <section className="auth-panel">
        <div className="auth-formbox">
          <nav className="auth-tabs" aria-label="Account options">
            <Link href="/login" aria-current={pathname === "/login" ? "page" : undefined} className={pathname === "/login" ? "active" : ""}>Sign in</Link>
            <Link href="/signup" aria-current={pathname === "/signup" ? "page" : undefined} className={pathname === "/signup" ? "active" : ""}>Create account</Link>
          </nav>
          <div className="auth-content" aria-labelledby="auth-title">
            <h1 id="auth-title">{title}</h1>
            {children}
          </div>
          <p className="auth-secure">Private access to your job search</p>
        </div>
      </section>
    </main>
  );
}

function PasswordField({
  label,
  value,
  onChange,
  autoComplete,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: string;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <label className="auth-field">
      {label}
      <span className="auth-password">
        <input
          type={visible ? "text" : "password"}
          aria-label={label}
          autoComplete={autoComplete}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          required
        />
        <button type="button" className="btn sm" aria-label={visible ? "Hide password" : "Show password"} onClick={() => setVisible((shown) => !shown)}>
          {visible ? "Hide" : "Show"}
        </button>
      </span>
    </label>
  );
}

export function LoginForm() {
  const router = useRouter();
  const { authAvailable, refresh } = useAccount();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const result = await signIn("credentials", { email: email.trim(), password, redirect: false, redirectTo: "/" });
      if (!result?.ok || result.error) {
        setError("Email or password is incorrect. If your account is not verified, resend the verification link.");
        return;
      }
      await refresh();
      router.replace("/");
      router.refresh();
    } catch {
      setError("Sign in failed. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthFrame title="Welcome back.">
      <p className="auth-intro">Sign in to continue your career journey.</p>
      <form className="auth-form" onSubmit={submit}>
        <label className="auth-field">
          Email address
          <input type="email" autoComplete="email" maxLength={254} placeholder="you@example.com" required value={email} onChange={(event) => setEmail(event.target.value)} />
        </label>
        <PasswordField label="Password" value={password} onChange={setPassword} autoComplete="current-password" />
        {error && <p className="auth-error" role="alert">{error}</p>}
        {!authAvailable && <p className="auth-error" role="alert">Authentication is not configured on this server yet.</p>}
        <button type="submit" className="btn pri auth-submit auth-main-submit" aria-label="Log in" disabled={loading || !authAvailable}>
          {loading ? "Signing in…" : "Sign in"}
        </button>
      </form>
      <div className="auth-links">
        <Link href="/forgot-password">Forgot password?</Link>
        <Link href="/verify-email">Resend verification email</Link>
      </div>
      <p className="auth-footer">New here? <Link href="/signup">Create an account</Link></p>
    </AuthFrame>
  );
}

export function SignupForm() {
  const { authAvailable } = useAccount();
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const sendVerification = async (address: string) => {
    const result = await signIn("nodemailer", { email: address, redirect: false, redirectTo: "/" });
    if (!result?.ok || !result.url) throw new Error("We couldn't send the verification email. Try resending it.");
    setSentTo(address);
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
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
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ firstName, lastName, email, password }),
      });
      const result = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(result.error ?? "Account creation failed. Try again.");
        return;
      }
      try {
        await sendVerification(email.trim().toLowerCase());
      } catch (sendError) {
        setError(sendError instanceof Error ? sendError.message : "Account created, but the verification email could not be sent.");
      }
    } catch {
      setError("Account creation failed. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  };

  const resend = async () => {
    if (!sentTo) return;
    setLoading(true);
    setError(null);
    try {
      await sendVerification(sentTo);
    } catch (sendError) {
      setError(sendError instanceof Error ? sendError.message : "The verification email could not be sent.");
    } finally {
      setLoading(false);
    }
  };

  if (sentTo) {
    return (
      <AuthFrame title="Verify your email">
        <p className="auth-intro">If that address can receive email, a secure sign-in or verification link is on the way. Open it to continue to Today. If an account already exists, its password was not changed; use Forgot password to reset it.</p>
        {error && <p className="auth-error" role="alert">{error}</p>}
        <button type="button" className="btn pri auth-submit" onClick={resend} disabled={loading}>
          {loading ? "Sending…" : "Resend verification email"}
        </button>
        <p className="auth-footer"><Link href="/login">Back to login</Link></p>
      </AuthFrame>
    );
  }

  return (
    <AuthFrame title="Start your journey.">
      <p className="auth-intro">Create your account or request a secure sign-in link for an existing account.</p>
      <form className="auth-form" onSubmit={submit}>
        <div className="two">
          <label className="auth-field">
            First name
            <input autoComplete="given-name" maxLength={80} required value={firstName} onChange={(event) => setFirstName(event.target.value)} />
          </label>
          <label className="auth-field">
            Last name
            <input autoComplete="family-name" maxLength={80} required value={lastName} onChange={(event) => setLastName(event.target.value)} />
          </label>
        </div>
        <label className="auth-field">
          Email address
          <input type="email" autoComplete="email" maxLength={254} required value={email} onChange={(event) => setEmail(event.target.value)} />
        </label>
        <PasswordField label="Create password" value={password} onChange={setPassword} autoComplete="new-password" />
        <PasswordField label="Confirm password" value={confirmation} onChange={setConfirmation} autoComplete="new-password" />
        <p className="hint">Use at least 12 characters with lowercase, uppercase, a number, and a symbol.</p>
        {error && <p className="auth-error" role="alert">{error}</p>}
        <button type="submit" className="btn pri auth-submit auth-main-submit" aria-label="Create account" disabled={loading || !authAvailable}>
          {loading ? "Creating account…" : "Create account"}
        </button>
      </form>
      <p className="auth-footer">Already have an account? <Link href="/login">Log in</Link></p>
    </AuthFrame>
  );
}

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const result = (await response.json()) as { message?: string; error?: string };
      if (!response.ok) {
        setError(result.error ?? "We couldn't process the request. Try again.");
        return;
      }
      setSent(true);
    } catch {
      setError("We couldn't process the request. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthFrame title="Reset your password.">
      {sent ? (
        <p className="auth-intro">If a verified account matches that email, password reset instructions are on the way.</p>
      ) : (
        <>
          <p className="auth-intro">Enter your account email. If it is registered and verified, we’ll send a one-time reset link.</p>
          <form className="auth-form" onSubmit={submit}>
            <label className="auth-field">
              Email address
              <input type="email" autoComplete="email" maxLength={254} required value={email} onChange={(event) => setEmail(event.target.value)} />
            </label>
            {error && <p className="auth-error" role="alert">{error}</p>}
            <button type="submit" className="btn pri auth-submit" disabled={loading}>{loading ? "Sending…" : "Send reset link"}</button>
          </form>
        </>
      )}
      <p className="auth-footer"><Link href="/login">Back to login</Link></p>
    </AuthFrame>
  );
}

export function ResetPasswordForm({ token }: { token: string }) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState<string | null>(token ? null : "This reset link is invalid or expired.");
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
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
      const response = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const result = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(result.error ?? "Password reset failed. Request a new link.");
        return;
      }
      setDone(true);
      router.replace("/login?passwordReset=1");
    } catch {
      setError("Password reset failed. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthFrame title="Choose a new password.">
      {done ? <p className="auth-success" role="status">Password updated. You can now log in.</p> : (
        <form className="auth-form" onSubmit={submit}>
          <p className="auth-intro">Choose a new password for your account.</p>
          <PasswordField label="New password" value={password} onChange={setPassword} autoComplete="new-password" />
          <PasswordField label="Confirm new password" value={confirmation} onChange={setConfirmation} autoComplete="new-password" />
          <p className="hint">Use at least 12 characters with lowercase, uppercase, a number, and a symbol.</p>
          {error && <p className="auth-error" role="alert">{error}</p>}
          <button type="submit" className="btn pri auth-submit" disabled={loading || !token}>{loading ? "Updating…" : "Reset password"}</button>
        </form>
      )}
      {done && <p className="auth-footer"><Link href="/login">Go to login</Link></p>}
      {!token && <p className="auth-footer"><Link href="/forgot-password">Request another reset link</Link></p>}
    </AuthFrame>
  );
}

export function VerificationEmailForm() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const result = await signIn("nodemailer", { email: email.trim(), redirect: false, redirectTo: "/" });
      if (!result?.ok || !result.url) {
        setError("We couldn't send the email link. Try again later.");
        return;
      }
      setSent(true);
    } catch {
      setError("We couldn't send the email link. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthFrame title="Resend verification email">
      {sent ? <p className="auth-intro">If that address can receive email, a secure sign-in or verification link is on the way.</p> : (
        <>
          <p className="auth-intro">Enter your email and we’ll send a secure sign-in or verification link.</p>
          <form className="auth-form" onSubmit={submit}>
            <label className="auth-field">
              Email address
              <input type="email" autoComplete="email" maxLength={254} required value={email} onChange={(event) => setEmail(event.target.value)} />
            </label>
            {error && <p className="auth-error" role="alert">{error}</p>}
            <button type="submit" className="btn pri auth-submit" disabled={loading}>{loading ? "Sending…" : "Send email link"}</button>
          </form>
        </>
      )}
      <p className="auth-footer"><Link href="/login">Back to login</Link></p>
    </AuthFrame>
  );
}
