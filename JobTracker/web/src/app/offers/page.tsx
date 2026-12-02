"use client";

import { useMemo, useState, type FormEvent } from "react";
import { LoadSampleWorkspaceButton } from "@/components/LoadSampleWorkspaceButton";
import { PageHeader } from "@/components/PageHeader";
import { useToast } from "@/components/Toast";
import { db } from "@/lib/db";
import { nowIso } from "@/lib/dates";
import { useApplications, useOffers } from "@/lib/hooks";
import type { Application, Offer } from "@/lib/types";

type OfferForm = {
  applicationId: string;
  base: string;
  bonus: string;
  stock: string;
  noticePeriod: string;
  joiningDate: string;
  location: string;
  deadline: string;
  benefits: string;
};
const localDate = (offset = 0) => {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
};
const EMPTY_APPLICATIONS: Application[] = [];
const EMPTY_FORM = (): OfferForm => ({
  applicationId: "",
  base: "",
  bonus: "0",
  stock: "0",
  noticePeriod: "",
  joiningDate: localDate(30),
  location: "",
  deadline: localDate(7),
  benefits: "",
});

export default function OffersPage() {
  const applications = useApplications() ?? EMPTY_APPLICATIONS;
  const offers = useOffers();
  const toast = useToast();
  const [form, setForm] = useState<OfferForm>(EMPTY_FORM);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const appById = useMemo(() => new Map(applications.map((app) => [app.id, app])), [applications]);
  const visibleOffers = useMemo(() => (offers ?? [])
    .filter((offer) => {
      const app = appById.get(offer.applicationId);
      return !search.trim() || `${app?.company ?? ""} ${app?.role ?? ""} ${offer.location}`.toLowerCase().includes(search.trim().toLowerCase());
    })
    .sort((a, b) => a.deadline.localeCompare(b.deadline)), [offers, appById, search]);
  const editing = offers?.find((offer) => offer.id === editingId);
  const totalAnnual = (offer: Offer) => offer.base + offer.bonus + offer.stock;

  function startEdit(offer: Offer) {
    setEditingId(offer.id);
    setForm({
      applicationId: offer.applicationId,
      base: String(offer.base),
      bonus: String(offer.bonus),
      stock: String(offer.stock),
      noticePeriod: offer.noticePeriod,
      joiningDate: offer.joiningDate,
      location: offer.location,
      deadline: offer.deadline,
      benefits: offer.benefits,
    });
  }

  function clearForm() {
    setEditingId(null);
    setForm(EMPTY_FORM());
  }

  async function saveOffer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const base = Number(form.base);
    const bonus = Number(form.bonus);
    const stock = Number(form.stock);
    if (!appById.has(form.applicationId) || !Number.isFinite(base) || base < 0 || !Number.isFinite(bonus) || bonus < 0 || !Number.isFinite(stock) || stock < 0) return;
    const values = {
      applicationId: form.applicationId,
      base,
      bonus,
      stock,
      noticePeriod: form.noticePeriod.trim(),
      joiningDate: form.joiningDate,
      location: form.location.trim(),
      deadline: form.deadline,
      benefits: form.benefits.trim(),
      updatedAt: nowIso(),
      deleted: false,
    };
    if (editing) {
      await db.offers.update(editing.id, values);
      toast("Offer updated.");
    } else {
      await db.offers.add({ ...values, id: crypto.randomUUID(), isSample: false });
      toast("Offer added.");
    }
    clearForm();
  }

  async function removeOffer(offer: Offer) {
    await db.offers.delete(offer.id);
    if (editingId === offer.id) clearForm();
    toast("Offer removed.");
  }

  return (
    <section className="view feature-page">
      <PageHeader title="Offers" sub="Compare compensation and keep offer deadlines in view. Amounts are in lakhs per year (LPA).">
        {offers?.length === 0 && <LoadSampleWorkspaceButton />}
      </PageHeader>
      <section className="card feature-form-card">
        <h2>{editing ? "Edit offer" : "Add an offer"}</h2>
        {applications.length === 0 ? (
          <p className="empty">Add a job application or load QA sample data before recording an offer.</p>
        ) : (
          <form className="fgrid" onSubmit={saveOffer}>
            <label className="full">
              Job application
              <select required value={form.applicationId} onChange={(event) => setForm({ ...form, applicationId: event.target.value })}>
                <option value="">Choose a role</option>
                {applications.map((app) => <option key={app.id} value={app.id}>{app.company} · {app.role}</option>)}
              </select>
            </label>
            <label>Base salary (LPA)<input required type="number" min={0} step="0.1" value={form.base} onChange={(event) => setForm({ ...form, base: event.target.value })} /></label>
            <label>Annual bonus (LPA)<input type="number" min={0} step="0.1" value={form.bonus} onChange={(event) => setForm({ ...form, bonus: event.target.value })} /></label>
            <label>Annual stock (LPA)<input type="number" min={0} step="0.1" value={form.stock} onChange={(event) => setForm({ ...form, stock: event.target.value })} /></label>
            <label>Notice period<input maxLength={60} placeholder="e.g. 30 days" value={form.noticePeriod} onChange={(event) => setForm({ ...form, noticePeriod: event.target.value })} /></label>
            <label>Offer deadline<input required type="date" value={form.deadline} onChange={(event) => setForm({ ...form, deadline: event.target.value })} /></label>
            <label>Joining date<input required type="date" value={form.joiningDate} onChange={(event) => setForm({ ...form, joiningDate: event.target.value })} /></label>
            <label>Location<input maxLength={120} placeholder="City · work mode" value={form.location} onChange={(event) => setForm({ ...form, location: event.target.value })} /></label>
            <label className="full">Benefits<textarea rows={2} maxLength={500} placeholder="Health cover, learning budget…" value={form.benefits} onChange={(event) => setForm({ ...form, benefits: event.target.value })} /></label>
            <div className="feature-form-actions full">
              <button type="submit" className="btn pri">{editing ? "Save changes" : "Add offer"}</button>
              {editing && <button type="button" className="btn" onClick={clearForm}>Cancel</button>}
            </div>
          </form>
        )}
      </section>

      <section className="card">
        <div className="feature-list-head">
          <div><h2>Offer comparison</h2><p className="hint">{offers?.length ?? 0} offers tracked · total annual compensation includes base, bonus, and stock</p></div>
          <span className="chip">{visibleOffers.length}</span>
        </div>
        <div className="filters"><input type="search" aria-label="Search offers" placeholder="Search company, role, location" value={search} onChange={(event) => setSearch(event.target.value)} /></div>
        {offers === undefined ? <p className="empty">Loading offers…</p> : visibleOffers.length === 0 ? (
          <p className="empty">{offers.length ? "No offers match your search." : "No offers yet. Add one above or load the QA sample workspace."}</p>
        ) : (
          <div className="offer-grid">
            {visibleOffers.map((offer) => {
              const app = appById.get(offer.applicationId);
              return (
                <article className="card offer-card" key={offer.id}>
                  <div className="feature-list-head">
                    <div><h3>{app?.company ?? "Application unavailable"}</h3><p className="hint">{app?.role ?? "This offer is linked to a missing application"}</p></div>
                    <div className="feature-row-actions"><button type="button" className="btn sm" onClick={() => startEdit(offer)}>Edit</button><button type="button" className="btn sm" onClick={() => removeOffer(offer)}>Remove</button></div>
                  </div>
                  {offer.isSample && <span className="chip sample-chip">Sample offer</span>}
                  <div className="offer-total"><span>Total annual compensation</span><strong>₹{totalAnnual(offer).toFixed(1)} LPA</strong></div>
                  <dl className="offer-details">
                    <div><dt>Base</dt><dd>₹{offer.base.toFixed(1)} LPA</dd></div>
                    <div><dt>Bonus</dt><dd>₹{offer.bonus.toFixed(1)} LPA</dd></div>
                    <div><dt>Stock</dt><dd>₹{offer.stock.toFixed(1)} LPA</dd></div>
                    <div><dt>Reply by</dt><dd>{new Date(`${offer.deadline}T12:00:00`).toLocaleDateString()}</dd></div>
                    <div><dt>Joining</dt><dd>{new Date(`${offer.joiningDate}T12:00:00`).toLocaleDateString()}</dd></div>
                    <div><dt>Notice</dt><dd>{offer.noticePeriod || "Not specified"}</dd></div>
                  </dl>
                  {offer.location && <p className="hint">{offer.location}</p>}
                  {offer.benefits && <p className="offer-benefits">{offer.benefits}</p>}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </section>
  );
}
