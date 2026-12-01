import { PageHeader } from "@/components/PageHeader";

/** Shown by the service worker when a page that was never visited is opened offline. */
export default function OfflinePage() {
  return (
    <section className="view">
      <PageHeader title="Offline" sub="You’re offline. This page hasn’t been opened on this device yet, so it isn’t saved for offline use." />
    </section>
  );
}
