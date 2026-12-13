import { useCallback, useEffect, useState, type FormEvent } from "react";
import { api, categories, eventDate, formatPrice, type EventDetails } from "./api";
import { Modal } from "./Modal";

type Action =
  | { kind: "form"; event?: EventDetails }
  | { kind: "seats"; event: EventDetails }
  | { kind: "delete"; event: EventDetails };

function localInputDate(timestamp: string) {
  const date = new Date(timestamp);
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

function EventFields({ event, startDate }: { event?: EventDetails; startDate: string }) {
  return (
    <>
    <div className="grid gap-4 sm:grid-cols-2">
      <label>Event code<input name="code" required maxLength={40} defaultValue={event?.code} placeholder="e.g. RIVER-JAZZ" /></label>
      <label>Category<select name="category" required defaultValue={event?.category ?? "concert"}>
        {categories.map((category) => <option key={category} value={category}>{category}</option>)}
      </select></label>
    </div>
    <label>Event name<input name="name" required maxLength={120} defaultValue={event?.name} /></label>
    <label>Venue<input name="venue" required maxLength={120} defaultValue={event?.venue} /></label>
    <label>Start date and time<input type="datetime-local" name="startsAt" required defaultValue={startDate} /></label>
    <div className="grid gap-4 sm:grid-cols-2">
      <label>Ticket price<input type="number" name="price" required min={0} max={10000000} step=".01" defaultValue={event?.price} /></label>
      {!event && <label>Seats available<input type="number" name="seatsAvailable" required min={0} max={1000000000} step={1} /></label>}
    </div>
    </>
  );
}

function AdminDialog({ action, token, onClose, onSave }: {
  action: Action;
  token: string;
  onClose: () => void;
  onSave: (message: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const event = action.event;
  const initialDate = event ? localInputDate(event.startsAt) : "";
  const eventPath = event ? `/events/${event.id}` : "/events";

  async function submit(submission: FormEvent<HTMLFormElement>) {
    submission.preventDefault();
    const fields = new FormData(submission.currentTarget);
    setBusy(true);
    setError("");
    try {
      if (action.kind === "delete") {
        await api(eventPath, { token, method: "DELETE" });
        onSave("Event removed.");
        return;
      }
      if (action.kind === "seats") {
        await api(eventPath + "/add-seats", { token, method: "POST", body: { seats: Number(fields.get("seats")) } });
        onSave("Seats added.");
        return;
      }
      const date = String(fields.get("startsAt"));
      const details = {
        code: fields.get("code"),
        name: fields.get("name"),
        venue: fields.get("venue"),
        category: fields.get("category"),
        price: Number(fields.get("price")),
        ...(date !== initialDate ? { startsAt: new Date(date).toISOString() } : {}),
        ...(!event ? { seatsAvailable: Number(fields.get("seatsAvailable")) } : {}),
      };
      await api(eventPath, { token, method: event ? "PUT" : "POST", body: details });
      onSave(event ? "Event updated." : "Event added.");
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const labels = {
    form: { title: event ? "Edit event" : "Add event", confirm: "Save event" },
    seats: { title: "Add seats", confirm: "Confirm seats" },
    delete: { title: "Delete event", confirm: "Confirm deletion" },
  };
  const { title, confirm } = labels[action.kind];

  return (
    <Modal title={title} onClose={onClose} busy={busy}>
      <form className="grid gap-4" onSubmit={submit}>
        {action.kind === "form" && <EventFields event={event} startDate={initialDate} />}
        {action.kind === "seats" && <>
          <p className="text-muted">{action.event.name} currently has {action.event.seatsAvailable} seats available.</p>
          <label>Seats to add<input type="number" name="seats" required min={1} max={1000000000} step={1} /></label>
        </>}
        {action.kind === "delete" && <p className="text-muted">Remove {action.event.name} from the calendar? Existing bookings will stay in each customer’s history.</p>}
        {error && <p className="error" role="alert">{error}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <button className="button secondary" type="button" disabled={busy} onClick={onClose}>Close</button>
          <button className={action.kind === "delete" ? "button danger" : "button primary"} disabled={busy}>
            {busy ? "Saving…" : confirm}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export function AdminPage({ token }: { token: string }) {
  const [events, setEvents] = useState<EventDetails[]>([]);
  const [action, setAction] = useState<Action>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setEvents((await api<{ events: EventDetails[] }>("/events/manage", { token })).events);
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => { void load(); }, [load]);

  return (
    <section aria-labelledby="admin-title">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 id="admin-title" className="display text-5xl">Manage events</h1>
          <p className="mt-2 text-muted">Create listings, update event details and make more seats available.</p>
        </div>
        <button className="button primary" onClick={() => setAction({ kind: "form" })}>Add event</button>
      </div>
      <div className="mt-6 grid gap-3">
        {message && <p className="success" role="status">{message}</p>}
        {error && <p className="error" role="alert">{error}</p>}
        {loading && <p className="text-muted" role="status">Loading events…</p>}
        {!loading && !error && !events.length && <p className="empty">No events yet.</p>}
        {events.map((event) => (
          <article key={event.id} className="flex flex-wrap items-end justify-between gap-4 rounded-2xl border border-line bg-white p-5">
            <div className="min-w-0">
              <p className="font-mono text-xs uppercase tracking-wide text-muted">{event.code} · {event.category}</p>
              <h2 className="display mt-1 break-words text-3xl">{event.name}</h2>
              <p className="mt-2 text-sm text-muted">{event.venue} · {eventDate(event.startsAt)}</p>
              <p className="mt-1 text-sm">{formatPrice(event.price)} · <span>{event.seatsAvailable} seats left</span></p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button className="button secondary" onClick={() => setAction({ kind: "form", event })}>Edit</button>
              <button className="button secondary" onClick={() => setAction({ kind: "seats", event })}>Add seats</button>
              <button className="button secondary text-red-800!" onClick={() => setAction({ kind: "delete", event })}>Delete</button>
            </div>
          </article>
        ))}
      </div>
      {action && <AdminDialog action={action} token={token} onClose={() => setAction(undefined)} onSave={(message) => {
        setAction(undefined);
        setMessage(message);
        void load();
      }} />}
    </section>
  );
}
