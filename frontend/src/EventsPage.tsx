import { useEffect, useState, type FormEvent } from "react";
import { api, categories, eventDate, formatPrice, ticketTotal, type EventDetails } from "./api";
import { Modal } from "./Modal";
import { useCurrentTime } from "./useCurrentTime";

function BookEvent({ event, token, onClose, onBooked }: {
  event: EventDetails;
  token: string;
  onClose: () => void;
  onBooked: () => void;
}) {
  const [tickets, setTickets] = useState("1");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const count = Number(tickets);
  const valid = Number.isInteger(count) && count > 0 && count <= event.seatsAvailable;

  async function book(submission: FormEvent<HTMLFormElement>) {
    submission.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api(`/events/${event.id}/book`, { method: "POST", token, body: { tickets: count } });
      onBooked();
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal title={event.name} onClose={onClose} busy={busy}>
      <p className="text-muted">{event.venue} · {eventDate(event.startsAt)}</p>
      <form className="mt-5 grid gap-4" onSubmit={book}>
        <label>Tickets<input type="number" value={tickets} onChange={(change) => setTickets(change.target.value)}
          min={1} max={event.seatsAvailable} step={1} required /></label>
        <div className="flex justify-between rounded-xl bg-paper p-4 font-semibold">
          <span>Total</span><span>{valid ? ticketTotal(event.price, count) : "—"}</span>
        </div>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="button primary" disabled={busy || !valid}>{busy ? "Booking…" : "Confirm booking"}</button>
      </form>
    </Modal>
  );
}

function EventCard({ event, now, onBook }: { event: EventDetails; now: number; onBook: () => void }) {
  const date = new Date(event.startsAt);
  const started = +date <= now;
  const soldOut = event.seatsAvailable === 0;

  return (
    <article className="grid gap-4 rounded-2xl border border-line bg-white p-5 sm:grid-cols-[auto_1fr_auto] sm:items-center">
      <div className="grid min-w-16 place-content-center rounded-xl bg-lavender-100 py-2 text-center text-accent" aria-hidden="true">
        <span className="text-xs font-bold uppercase">{date.toLocaleDateString(undefined, { month: "short" })}</span>
        <span className="display text-3xl">{date.getDate()}</span>
      </div>
      <div className="min-w-0">
        <div className="mb-1 font-mono text-xs font-medium uppercase tracking-wide text-muted">{event.category} · {event.code}</div>
        <h3 className="display break-words text-3xl">{event.name}</h3>
        <p className="mt-1 text-sm text-muted">{event.venue} · {eventDate(event.startsAt)}</p>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-4 sm:justify-end">
        <div className="sm:text-right">
          <p className="font-semibold">{formatPrice(event.price)}</p>
          <p className="text-xs text-muted">{event.seatsAvailable} {event.seatsAvailable === 1 ? "seat" : "seats"} left</p>
        </div>
        <button className="button primary min-w-24" disabled={soldOut || started} onClick={onBook}>
          {started ? "Started" : soldOut ? "Sold out" : "Book"}
        </button>
      </div>
    </article>
  );
}

export function EventsPage({ token }: { token: string }) {
  const [events, setEvents] = useState<EventDetails[]>([]);
  const [selected, setSelected] = useState<EventDetails>();
  const [filter, setFilter] = useState("");
  const [filterOpen, setFilterOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [refresh, setRefresh] = useState(0);
  const now = useCurrentTime();

  useEffect(() => {
    const request = new AbortController();
    const path = filter ? "/events/search?" + filter : "/events";
    setLoading(true);
    setError("");
    api<{ events: EventDetails[] }>(path, { token, signal: request.signal })
      .then(({ events }) => { if (!request.signal.aborted) setEvents(events); })
      .catch((error: Error) => { if (!request.signal.aborted) setError(error.message); })
      .finally(() => { if (!request.signal.aborted) setLoading(false); });
    return () => request.abort();
  }, [filter, refresh, token]);

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const params = new URLSearchParams();
    for (const [name, value] of new FormData(event.currentTarget)) {
      if (String(value).trim()) params.set(name, String(value).trim());
    }
    setFilter(params.toString());
    setFilterOpen(false);
    setRefresh((value) => value + 1);
  }

  return (
    <>
      <section className="events-hero flex min-h-64 items-end rounded-3xl px-6 py-9 text-white sm:px-10">
        <div>
          <h1 className="display max-w-xl text-5xl sm:text-6xl">Find your next live event.</h1>
          <p className="mt-3 max-w-lg text-sm text-lavender-100 sm:text-base">Browse upcoming shows, talks and games, and reserve your seats.</p>
        </div>
      </section>
      <section className="mt-9 grid gap-6 lg:grid-cols-[16rem_minmax(0,1fr)]">
        <aside className="self-start" aria-label="Event filters">
          <button className="button secondary lg:hidden!" type="button" aria-controls="event-filters"
            aria-expanded={filterOpen} onClick={() => setFilterOpen(!filterOpen)}>
            {filterOpen ? "Hide filters" : "Show filters"}
          </button>
          <form id="event-filters" className={`rounded-2xl border border-line bg-white p-5 lg:block ${filterOpen ? "mt-2 block" : "hidden"}`}
            onSubmit={applyFilters}>
            <h2 className="display mb-4 text-2xl">Filters</h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
              <label>Event name<input name="name" placeholder="e.g. River Jazz" maxLength={120} /></label>
              <label>Venue<input name="venue" placeholder="Any venue" maxLength={120} /></label>
              <label>Category<select name="category"><option value="">All categories</option>
                {categories.map((category) => <option key={category} value={category}>{category}</option>)}
              </select></label>
              <label>From date<input type="date" name="dateFrom" /></label>
              <label>To date<input type="date" name="dateTo" /></label>
              <div className="grid grid-cols-2 gap-2">
                <label>Min price<input type="number" name="minPrice" placeholder="₹0" min={0} max={10000000} step="0.01" /></label>
                <label>Max price<input type="number" name="maxPrice" placeholder="Any" min={0} max={10000000} step="0.01" /></label>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <button className="button primary">Apply filters</button>
              <button type="reset" className="button secondary" onClick={() => setFilter("")}>Reset</button>
            </div>
          </form>
        </aside>
        <div>
          <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
            <h2 className="display text-4xl">Upcoming events</h2>
            <span className="text-sm text-muted">{events.length} {events.length === 1 ? "event" : "events"}</span>
          </div>
          {message && <p className="success mb-4" role="status">{message}</p>}
          {error && <p className="error" role="alert">{error}</p>}
          {loading && <p role="status" className="text-muted">Loading events…</p>}
          {!error && !loading && !events.length && <p className="empty">No events match your filters.</p>}
          <div className="grid gap-3" aria-busy={loading}>
            {events.map((event) => <EventCard key={event.id} event={event} now={now} onBook={() => setSelected(event)} />)}
          </div>
        </div>
      </section>
      {selected && <BookEvent event={selected} token={token} onClose={() => setSelected(undefined)} onBooked={() => {
        setSelected(undefined);
        setMessage("Your booking is confirmed. You can find it in My bookings.");
        setRefresh((value) => value + 1);
      }} />}
    </>
  );
}
