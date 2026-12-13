import { useEffect, useState } from "react";
import { api, eventDate, formatPrice, type Booking } from "./api";
import { Modal } from "./Modal";
import { Empty, Feedback } from "./ui";
import { useCurrentTime } from "./useCurrentTime";

export function BookingsPage({ token, onDiscover }: { token: string; onDiscover: () => void }) {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [selected, setSelected] = useState<Booking>();
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [cancelError, setCancelError] = useState("");
  const now = useCurrentTime();

  useEffect(() => {
    let active = true;
    api<{ bookings: Booking[] }>("/bookings/me", { token })
      .then(({ bookings }) => { if (active) setBookings(bookings); })
      .catch((error: Error) => { if (active) setError(error.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [token]);

  async function cancel(booking: Booking) {
    setBusy(true);
    setCancelError("");
    try {
      const result = await api<{ booking: Booking }>(`/bookings/${booking.id}/cancel`, { token, method: "POST" });
      setBookings((current) => current.map((item) => item.id === booking.id ? result.booking : item));
      setSelected(undefined);
    } catch (error) {
      setCancelError((error as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="record-page" aria-labelledby="bookings-title">
      <div className="page-heading"><h1 id="bookings-title">My bookings</h1><p>Review your tickets and reservation history.</p></div>
      {loading && <p className="empty" role="status">Loading bookings…</p>}
      {error && <Feedback message={error} />}
      {!loading && !error && !bookings.length && <Empty title="You have no bookings yet">
        <button type="button" className="button primary" onClick={onDiscover}>Explore events</button>
      </Empty>}
      <div className="records">
        {bookings.map((booking) => (
          <article className="record" key={booking.id} aria-label={booking.event.name}>
            <img src={`/art/${booking.event.category}.webp`} alt="" width="180" height="120" />
            <div className="record-content">
              <div className="flex flex-wrap gap-2">
                <span className={`pill ${booking.status}`}>{booking.status === "confirmed" ? "Confirmed" : "Cancelled"}</span>
                {booking.event.deleted && <span className="pill">Event removed from discovery</span>}
              </div>
              <h2>{booking.event.name}</h2>
              <p>{eventDate(booking.event.startsAt)} · {booking.event.venue}</p>
              <p>Booked {eventDate(booking.bookedAt)} · #{booking.id}</p>
            </div>
            <div className="record-buttons">
              <strong>{booking.totalPrice === null ? "Price unavailable" : formatPrice(booking.totalPrice)} · {booking.tickets} {booking.tickets === 1 ? "ticket" : "tickets"}</strong>
              {booking.canCancel && Date.parse(booking.event.startsAt) > now &&
                <button className="button secondary" onClick={() => { setSelected(booking); setCancelError(""); }}>Cancel booking</button>}
            </div>
          </article>
        ))}
      </div>
      {selected && <Modal title="Cancel your booking?" busy={busy} onClose={() => setSelected(undefined)}>
        <p className="dialog-intro">Cancel these tickets for {selected.event.name} and return the seats?</p>
        {cancelError && <Feedback message={cancelError} />}
        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <button className="button secondary" disabled={busy} onClick={() => setSelected(undefined)}>Keep booking</button>
          <button className="button destructive" disabled={busy} onClick={() => void cancel(selected)}>
            {busy ? "Cancelling…" : "Confirm cancellation"}
          </button>
        </div>
      </Modal>}
    </section>
  );
}
