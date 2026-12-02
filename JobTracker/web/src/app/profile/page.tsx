"use client";

import { ProfileForm } from "@/components/ProfileEditor";
import { useAccount } from "@/components/Account";
import { PageHeader } from "@/components/PageHeader";

export default function ProfilePage() {
  const { account, loading, authAvailable, signIn, refresh } = useAccount();

  return (
    <section className="view">
      <PageHeader title="My profile" sub="Update your name, email, and current company." />
      {loading ? (
        <div className="card" aria-busy="true" />
      ) : account ? (
        <div className="card" style={{ maxWidth: 620 }}>
          <p className="hint" style={{ marginBottom: 14 }}>
            Email changes take effect after you confirm the link we send to the new address.
          </p>
          {account.pendingEmail && <p className="hint">Confirmation sent to {account.pendingEmail}. Your sign-in email stays {account.email} until you verify it.</p>}
          <ProfileForm account={account} onSaved={refresh} />
        </div>
      ) : (
        <div className="card" style={{ maxWidth: 620 }}>
          <p className="hint" style={{ marginBottom: 14 }}>Sign in to create and edit your profile.</p>
          <button
            type="button"
            className="btn pri"
            onClick={signIn}
            disabled={!authAvailable}
            title={authAvailable ? undefined : "Email sign-in isn’t set up on this server yet"}
          >
            Sign in or create account
          </button>
        </div>
      )}
    </section>
  );
}
