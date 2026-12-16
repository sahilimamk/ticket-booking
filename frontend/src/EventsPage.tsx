import { useEffect, useMemo, useState, type FormEvent } from "react";
import { api, categories, eventDate, formatPrice, type Category, type EventDetails } from "./api";
import { BookEvent } from "./BookEvent";
import { demoSession } from "./demo";
import { sampleEvents } from "./sampleEvents";
import { Empty, Feedback, Field, Icon } from "./ui";
import { useCurrentTime } from "./useCurrentTime";

const labels: Record<Category, string> = {
  concert: "Concerts", sports: "Sports", theatre: "Theatre", conference: "Conferences", comedy: "Comedy",
};
const emptyFilters = { dateFrom: "", dateTo: "", minPrice: "", maxPrice: "" };
const availabilityRefreshMs = 5000;
type FilterValues = typeof emptyFilters;

function EventFilters({ filters, apply }: { filters: FilterValues; apply: (value: FilterValues) => void }) {
  const [error, setError] = useState("");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const next = {
      dateFrom: String(form.get("dateFrom")), dateTo: String(form.get("dateTo")),
      minPrice: String(form.get("minPrice")), maxPrice: String(form.get("maxPrice")),
    };
    if (next.dateFrom && next.dateTo && next.dateFrom > next.dateTo) {
      setError("Choose an end date on or after the start date.");
      return;
    }
    if (next.minPrice && next.maxPrice && Number(next.minPrice) > Number(next.maxPrice)) {
      setError("Choose a maximum price at least as high as the minimum.");
      return;
    }
    apply(next);
  }

  return <form id="event-filters" className="filter-panel" onSubmit={submit}>
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <Field label="From date"><input type="date" name="dateFrom" max="9999-12-31" defaultValue={filters.dateFrom} /></Field>
      <Field label="To date"><input type="date" name="dateTo" max="9999-12-31" defaultValue={filters.dateTo} /></Field>
      <Field label="Minimum price"><input type="number" name="minPrice" min="0" max="10000000" step=".01" defaultValue={filters.minPrice} /></Field>
      <Field label="Maximum price"><input type="number" name="maxPrice" min="0" max="10000000" step=".01" defaultValue={filters.maxPrice} /></Field>
    </div>
    {error && <Feedback message={error} />}
    <div className="flex flex-wrap items-center justify-end gap-2">
      <button type="button" className="button secondary" onClick={() => apply(emptyFilters)}>Clear filters</button>
      <button type="submit" className="button primary">Apply filters</button>
    </div>
  </form>;
}

function eventQuery(text: string, category: Category | "", filters: FilterValues) {
  const query = new URLSearchParams();
  if (text) query.set("q", text);
  if (category) query.set("category", category);
  if (filters.dateFrom) query.set("dateFrom", new Date(filters.dateFrom + "T00:00:00").toISOString());
  if (filters.dateTo) query.set("dateTo", new Date(filters.dateTo + "T23:59:59.999").toISOString());
  if (filters.minPrice) query.set("minPrice", filters.minPrice);
  if (filters.maxPrice) query.set("maxPrice", filters.maxPrice);
  return query;
}

function EventCard({ event, now, onBook }: { event: EventDetails; now: number; onBook: () => void }) {
  const started = Date.parse(event.startsAt) <= now;
  const soldOut = event.seatsAvailable === 0;

  return <article aria-label={event.name} className="event-card">
    <div className="event-image">
      <img src={`/art/${event.category}.webp`} alt="" width="840" height="560" />
      <span className="category">{event.category}</span>
    </div>
    <div className="event-copy">
      <time dateTime={event.startsAt}><Icon name="clock" size={16} />{eventDate(event.startsAt)}</time>
      <h3>{event.name}</h3>
      <p><Icon name="pin" size={16} />{event.venue}</p>
    </div>
    <div className="event-action">
      <div><strong>{formatPrice(event.price)}</strong><small>
        {started ? "Event started" : soldOut ? "Unavailable" : `${event.seatsAvailable} left`}
      </small></div>
      <button type="button" className="button primary" disabled={soldOut || started} onClick={onBook}>
        {started ? "Started" : soldOut ? "Sold out" : "Book tickets"}<Icon name="arrow" size={16} />
      </button>
    </div>
  </article>;
}

export function EventsPage({ token, onSignIn }: { token: string; onSignIn: () => void }) {
  const [events, setEvents] = useState<EventDetails[]>([]);
  const [selectedId, setSelectedId] = useState<string>();
  const [text, setText] = useState("");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<Category | "">("");
  const [filters, setFilters] = useState(emptyFilters);
  const [filterOpen, setFilterOpen] = useState(false);
  const [loading, setLoading] = useState(Boolean(token));
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [refresh, setRefresh] = useState(0);
  const now = useCurrentTime();
  const preview = useMemo(() => sampleEvents(new Date()), []);
  const query = eventQuery(search, category, filters);
  const path = query.size ? "/events/search?" + query : "/events";
  const selected = events.find((event) => event.id === selectedId);

  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(text.trim()), 180);
    return () => window.clearTimeout(timer);
  }, [text]);

  useEffect(() => {
    if (!token) return;
    const request = new AbortController();
    let pending = false;
    setLoading(true);
    setError("");

    async function loadEvents(showError: boolean) {
      if (pending) return;
      pending = true;
      try {
        const { events } = await api<{ events: EventDetails[] }>(path, { token, signal: request.signal });
        if (request.signal.aborted) return;
        setEvents(events);
        setError("");
      } catch (error) {
        if (showError && !request.signal.aborted) setError((error as Error).message);
      } finally {
        pending = false;
        if (!request.signal.aborted) setLoading(false);
      }
    }

    void loadEvents(true);
    if (demoSession(token)) return () => request.abort();

    function refreshVisibleEvents() {
      if (document.visibilityState === "visible") void loadEvents(false);
    }

    const timer = window.setInterval(refreshVisibleEvents, availabilityRefreshMs);
    window.addEventListener("focus", refreshVisibleEvents);
    document.addEventListener("visibilitychange", refreshVisibleEvents);
    return () => {
      request.abort();
      window.clearInterval(timer);
      window.removeEventListener("focus", refreshVisibleEvents);
      document.removeEventListener("visibilitychange", refreshVisibleEvents);
    };
  }, [path, refresh, token]);

  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(() => setMessage(""), 5500);
    return () => window.clearTimeout(timer);
  }, [message]);

  const from = query.get("dateFrom");
  const to = query.get("dateTo");
  const visibleEvents = token ? events : preview.filter((event) =>
    `${event.name} ${event.venue}`.toLowerCase().includes(search.toLowerCase())
    && (!category || event.category === category)
    && (!from || event.startsAt >= from)
    && (!to || event.startsAt <= to)
    && (!filters.minPrice || event.price >= Number(filters.minPrice))
    && (!filters.maxPrice || event.price <= Number(filters.maxPrice)));

  function clearFilters() {
    setText("");
    setSearch("");
    setCategory("");
    setFilters(emptyFilters);
  }

  return <>
    <section className="hero" aria-labelledby="hero-heading">
      <div className="hero-content">
        <p className="hero-label"><span /> Tickets for live events</p>
        <h1 id="hero-heading">Good nights<br /><em>start here.</em></h1>
        <p>Find your next concert, game, or night at the theatre.</p>
        <a href="#events" className="button primary">Find an event <Icon name="arrow" size={18} /></a>
      </div>
    </section>
    <section className="catalog" id="events" aria-labelledby="catalog-heading">
      <div className="section-top">
        <div><h2 id="catalog-heading">Upcoming events</h2>
          {!token && <p>Sample listings. Sign in to see live availability.</p>}
        </div>
        {!error && !loading && <span>{visibleEvents.length} {visibleEvents.length === 1 ? "event" : "events"}</span>}
      </div>
      <div className="search-bar">
        <label className="search-field">
          <Icon name="search" />
          <input type="search" maxLength={120} value={text} onChange={(event) => setText(event.target.value)}
            aria-label="Search events or venues" placeholder="Search events or venues" />
        </label>
        <button type="button" className="button secondary" aria-controls="event-filters" aria-expanded={filterOpen}
          onClick={() => setFilterOpen(!filterOpen)}><Icon name="filter" size={18} /> Filters</button>
      </div>
      {filterOpen && <EventFilters filters={filters} apply={(value) => { setFilters(value); setFilterOpen(false); }} />}
      <div className="categories" role="group" aria-label="Event categories">
        <button type="button" className="chip" aria-pressed={!category} onClick={() => setCategory("")}>All events</button>
        {categories.map((item) => <button type="button" className="chip" key={item} aria-pressed={category === item}
          onClick={() => setCategory(category === item ? "" : item)}>{labels[item]}</button>)}
      </div>
      {error ? <Feedback message={error} retry={() => setRefresh((value) => value + 1)} />
        : loading ? <div className="empty" role="status">Loading events…</div>
        : visibleEvents.length ? <div className="event-grid">
          {visibleEvents.map((event) => <EventCard key={event.id} event={event} now={now}
            onBook={() => { if (token) setSelectedId(event.id); else onSignIn(); }} />)}
        </div>
        : <Empty title={query.size ? "No matching events" : "No upcoming events"}>
          {query.size > 0 && <button type="button" className="button secondary" onClick={clearFilters}>Clear search and filters</button>}
        </Empty>}
    </section>
    {selected && <BookEvent event={selected} token={token} now={now} onClose={() => setSelectedId(undefined)} onBooked={(notice) => {
      setSelectedId(undefined);
      setMessage(notice);
      setRefresh((value) => value + 1);
    }} />}
    {message && <div className="notice visible" role="status"><Icon name="check" size={19} />{message}
      <button type="button" className="icon-btn" aria-label="Dismiss notice" onClick={() => setMessage("")}><Icon name="close" size={16} /></button>
    </div>}
  </>;
}
