import { useCallback, useEffect, useState, type FormEvent } from "react";
import { api, categories, eventDate, formatPrice, type EventDetails } from "./api";
import { Modal } from "./Modal";
import { Empty, Feedback, Field, Icon } from "./ui";
import { useCurrentTime } from "./useCurrentTime";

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
  return <>
    <Field label="Event name"><input name="name" required maxLength={120} defaultValue={event?.name} autoFocus /></Field>
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label="Event code"><input name="code" required maxLength={40} defaultValue={event?.code} placeholder="e.g. RIVER-JAZZ" /></Field>
      <Field label="Category"><select name="category" required defaultValue={event?.category ?? "concert"}>
        {categories.map((category) => <option key={category} value={category}>{category}</option>)}
      </select></Field>
    </div>
    <Field label="Venue"><input name="venue" required maxLength={120} defaultValue={event?.venue} /></Field>
    <Field label="Start date and time"><input type="datetime-local" name="startsAt" required defaultValue={startDate} /></Field>
    <small>Times use your device’s timezone.</small>
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label="Ticket price"><input type="number" name="price" required min={0} max={10000000} step=".01" defaultValue={event?.price} /></Field>
      {!event && <Field label="Seats available"><input type="number" name="seatsAvailable" required min={0} max={1000000000} step={1} /></Field>}
    </div>
  </>;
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
      <form className="form" onSubmit={submit}>
        {action.kind === "form" && <EventFields event={event} startDate={initialDate} />}
        {action.kind === "seats" && <>
          <p className="dialog-intro">{action.event.name} currently has {action.event.seatsAvailable} seats available.</p>
          <Field label="Seats to add"><input type="number" name="seats" required min={1} max={1000000000} step={1} autoFocus /></Field>
        </>}
        {action.kind === "delete" && <p className="dialog-intro">Remove {action.event.name} from the calendar? Existing bookings will stay in each customer’s history.</p>}
        {error && <Feedback message={error} />}
        <div className="flex flex-wrap justify-end gap-2">
          <button className="button secondary" type="button" disabled={busy} onClick={onClose}>Close</button>
          <button className={action.kind === "delete" ? "button destructive" : "button primary"} disabled={busy}>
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

  const now = useCurrentTime();

  return (
    <section className="record-page" aria-labelledby="admin-title">
      <div className="page-heading action-heading">
        <div><h1 id="admin-title">Manage events</h1><p>Manage listings, ticket prices, and available seats.</p></div>
        <button className="button primary" onClick={() => setAction({ kind: "form" })}>
          <Icon name="plus" size={18} /> Add event
        </button>
      </div>
      {error && <Feedback message={error} retry={() => void load()} />}
      {loading && <p className="empty" role="status">Loading events…</p>}
      {!loading && !error && !events.length && <Empty title="No events yet" />}
      <div className="records">
        {events.map((event) => (
          <article key={event.id} className="record" aria-label={event.name}>
            <img src={`/art/${event.category}.webp`} alt="" width="180" height="120" />
            <div className="record-content">
              <span className="pill">{event.code}</span>
              {Date.parse(event.startsAt) <= now && <span className="pill">Started</span>}
              <h2>{event.name}</h2>
              <p>{eventDate(event.startsAt)} · {event.venue}</p>
              <p>{formatPrice(event.price)} per ticket · <span>{event.seatsAvailable} seats left</span></p>
            </div>
            <div className="record-buttons">
              <button className="button secondary" onClick={() => setAction({ kind: "form", event })}>Edit event</button>
              <button className="button secondary" onClick={() => setAction({ kind: "seats", event })}>Add seats</button>
              <button className="button delete-link" onClick={() => setAction({ kind: "delete", event })}>Delete event</button>
            </div>
          </article>
        ))}
      </div>
      {message && <div className="notice visible" role="status"><Icon name="check" size={19} />{message}
        <button type="button" className="icon-btn" aria-label="Dismiss notice" onClick={() => setMessage("")}><Icon name="close" size={16} /></button>
      </div>}
      {action && <AdminDialog action={action} token={token} onClose={() => setAction(undefined)} onSave={(message) => {
        setAction(undefined);
        setMessage(message);
        void load();
      }} />}
    </section>
  );
}
