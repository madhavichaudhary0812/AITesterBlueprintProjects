"use client";

import { useMemo, useState, type FormEvent } from "react";
import { LoadSampleWorkspaceButton } from "@/components/LoadSampleWorkspaceButton";
import { PageHeader } from "@/components/PageHeader";
import { useToast } from "@/components/Toast";
import { db } from "@/lib/db";
import { nowIso } from "@/lib/dates";
import { useContacts } from "@/lib/hooks";
import type { Contact, ReferralStatus } from "@/lib/types";

const REFERRAL_STATUSES: ReferralStatus[] = ["None", "Asked", "Agreed", "Submitted"];
const localDate = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
const EMPTY_FORM = () => ({ name: "", company: "", role: "", lastContacted: localDate(), referralStatus: "None" as ReferralStatus });

export default function ContactsPage() {
  const contacts = useContacts();
  const toast = useToast();
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const visibleContacts = useMemo(() => (contacts ?? [])
    .filter((contact) => (!statusFilter || contact.referralStatus === statusFilter)
      && (!search.trim() || `${contact.name} ${contact.company} ${contact.role}`.toLowerCase().includes(search.trim().toLowerCase())))
    .sort((a, b) => b.lastContactedAt.localeCompare(a.lastContactedAt)), [contacts, search, statusFilter]);
  const editing = contacts?.find((contact) => contact.id === editingId);

  function startEdit(contact: Contact) {
    setEditingId(contact.id);
    setForm({
      name: contact.name,
      company: contact.company,
      role: contact.role,
      lastContacted: contact.lastContactedAt.slice(0, 10),
      referralStatus: contact.referralStatus,
    });
  }

  function cancelEdit() {
    setEditingId(null);
    setForm(EMPTY_FORM());
  }

  async function saveContact(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = form.name.trim();
    const company = form.company.trim();
    const role = form.role.trim();
    if (!name || !company || !role || !form.lastContacted) return;
    const now = nowIso();
    const values = {
      name,
      company,
      role,
      lastContactedAt: new Date(`${form.lastContacted}T12:00:00`).toISOString(),
      referralStatus: form.referralStatus,
      updatedAt: now,
      deleted: false,
    };
    if (editing) {
      await db.contacts.update(editing.id, values);
      toast("Contact updated.");
    } else {
      await db.contacts.add({ ...values, id: crypto.randomUUID(), isSample: false });
      toast("Contact added.");
    }
    cancelEdit();
  }

  async function removeContact(contact: Contact) {
    await db.contacts.delete(contact.id);
    if (editingId === contact.id) cancelEdit();
    toast(`${contact.name} removed.`);
  }

  return (
    <section className="view feature-page">
      <PageHeader title="Contacts" sub="Keep track of recruiters, referrers, and QA leaders in your network.">
        {contacts?.length === 0 && <LoadSampleWorkspaceButton />}
      </PageHeader>

      <section className="card feature-form-card">
        <h2>{editing ? "Edit contact" : "Add a contact"}</h2>
        <form className="fgrid" onSubmit={saveContact}>
          <label>
            Name
            <input required maxLength={100} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
          </label>
          <label>
            Company
            <input required maxLength={120} value={form.company} onChange={(event) => setForm({ ...form, company: event.target.value })} />
          </label>
          <label>
            Role
            <input required maxLength={120} placeholder="Recruiter, QA Director…" value={form.role} onChange={(event) => setForm({ ...form, role: event.target.value })} />
          </label>
          <label>
            Last contacted
            <input required type="date" value={form.lastContacted} onChange={(event) => setForm({ ...form, lastContacted: event.target.value })} />
          </label>
          <label>
            Referral status
            <select value={form.referralStatus} onChange={(event) => setForm({ ...form, referralStatus: event.target.value as ReferralStatus })}>
              {REFERRAL_STATUSES.map((status) => <option key={status}>{status}</option>)}
            </select>
          </label>
          <div className="feature-form-actions full">
            <button type="submit" className="btn pri">{editing ? "Save changes" : "Add contact"}</button>
            {editing && <button type="button" className="btn" onClick={cancelEdit}>Cancel</button>}
          </div>
        </form>
      </section>

      <section className="card">
        <div className="feature-list-head">
          <div><h2>Your contacts</h2><p className="hint">{contacts?.length ?? 0} saved contacts</p></div>
          <span className="chip">{visibleContacts.length}</span>
        </div>
        <div className="filters">
          <input type="search" aria-label="Search contacts" placeholder="Search name, company, role" value={search} onChange={(event) => setSearch(event.target.value)} />
          <select aria-label="Filter by referral status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
            <option value="">All referral statuses</option>
            {REFERRAL_STATUSES.map((status) => <option key={status}>{status}</option>)}
          </select>
        </div>
        {contacts === undefined ? <p className="empty">Loading contacts…</p> : visibleContacts.length === 0 ? (
          <p className="empty">{contacts.length ? "No contacts match these filters." : "No contacts yet. Add one above or load the QA sample workspace."}</p>
        ) : (
          <div className="scroll">
            <table>
              <thead><tr><th>Name</th><th>Company</th><th>Role</th><th>Last contacted</th><th>Referral</th><th>Actions</th></tr></thead>
              <tbody>
                {visibleContacts.map((contact) => (
                  <tr key={contact.id}>
                    <td><strong>{contact.name}</strong>{contact.isSample && <span className="chip sample-chip">Sample</span>}</td>
                    <td>{contact.company}</td>
                    <td>{contact.role}</td>
                    <td>{new Date(contact.lastContactedAt).toLocaleDateString()}</td>
                    <td><span className="chip">{contact.referralStatus}</span></td>
                    <td><div className="feature-row-actions"><button type="button" className="btn sm" onClick={() => startEdit(contact)}>Edit</button><button type="button" className="btn sm" onClick={() => removeContact(contact)}>Remove</button></div></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </section>
  );
}
