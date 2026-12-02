"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ProfileForm } from "@/components/ProfileEditor";
import { useAccount } from "@/components/Account";
import { PageHeader } from "@/components/PageHeader";
import { ChangePasswordForm } from "@/components/ChangePasswordForm";

export default function ProfilePage() {
  const { account, loading, authAvailable, signIn, refresh } = useAccount();
  const router = useRouter();
  const [editing, setEditing] = useState<boolean | null>(null);
  const profileComplete = Boolean(account?.firstName?.trim() && account.lastName?.trim() && account.email?.trim());
  const showEditor = editing ?? !profileComplete;
  const goBack = () => {
    const previousPath = window.sessionStorage.getItem("job-tracker:last-portal-path");
    router.push(previousPath && previousPath !== "/profile" ? previousPath : "/");
  };

  return (
    <section className="view">
      <button type="button" className="btn sm" onClick={goBack} style={{ marginBottom: 14 }}>← Back</button>
      <PageHeader title="My profile" sub="Manage your personal details and organization." />
      {loading ? (
        <div className="card" aria-busy="true" />
      ) : account ? (
        <div className="card" style={{ maxWidth: 620 }}>
          {showEditor ? (
            <>
              <p className="hint" style={{ marginBottom: 14 }}>
                First name, last name, and email are required. Organization is optional. Email changes take effect after you confirm the link we send.
              </p>
              {account.pendingEmail && <p className="hint">Confirmation sent to {account.pendingEmail}. Your sign-in email stays {account.email} until you verify it.</p>}
              <ProfileForm
                account={account}
                onSaved={async () => {
                  await refresh();
                  setEditing(false);
                }}
                onCancel={() => setEditing(false)}
              />
            </>
          ) : (
            <>
              <div className="rowx">
                <div><b>First name</b><p>{account.firstName}</p></div>
              </div>
              <div className="rowx">
                <div><b>Last name</b><p>{account.lastName}</p></div>
              </div>
              <div className="rowx">
                <div><b>Email</b><p>{account.email}</p></div>
              </div>
              <div className="rowx">
                <div><b>Organization</b><p>{account.currentCompany || "Not added"}</p></div>
              </div>
              {account.pendingEmail && <p className="hint">Confirmation sent to {account.pendingEmail}. Your sign-in email stays {account.email} until you verify it.</p>}
              <button type="button" className="btn pri" onClick={() => setEditing(true)}>Edit profile</button>
            </>
          )}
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
      {account && <ChangePasswordForm />}
    </section>
  );
}
