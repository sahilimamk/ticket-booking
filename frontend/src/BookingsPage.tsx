import { useEffect, useState } from "react";
import { api, eventDate, formatPrice, type Booking } from "./api";
import { Modal } from "./Modal";

export function BookingsPage({ token }: { token: string }) {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [selected, setSelected] = useState<Booking>();
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [cancelError, setCancelError] = useState("");
  const [now, setNow] = useState(Date.now);

  useEffect(() => {
    let active = true;
    api<{ bookings: Booking[] }>("/bookings/me", { token })
      .then(({ bookings }) => { if (active) setBookings(bookings); })
      .catch((error: Error) => { if (active) setError(error.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [token]);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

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
    <section aria-labelledby="bookings-title">
      <h1 className="display text-5xl" id="bookings-title">My bookings</h1>
      <p className="mt-2 text-muted">View your tickets and cancel before the event starts.</p>
      <div className="mt-6 grid gap-3">
        {loading && <p role="status">Loading bookings…</p>}
        {error && <p className="error" role="alert">{error}</p>}
        {!loading && !error && !bookings.length && <p className="empty">You haven’t booked any tickets yet.</p>}
        {bookings.map((booking) => (
          <article className="rounded-2xl border border-line bg-white p-5" key={booking.id}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-muted">Booking #{booking.id}</span>
              <span className={booking.status === "confirmed" ? "status confirmed" : "status cancelled"}>
                {booking.status === "confirmed" ? "Confirmed" : "Cancelled"}
              </span>
            </div>
            <h2 className="display mt-2 text-3xl">{booking.event.name}</h2>
            <p className="mt-1 text-sm text-muted">{booking.event.venue} · {eventDate(booking.event.startsAt)}</p>
            {booking.event.deleted && <p className="mt-2 text-sm text-muted">This event was removed from the calendar.</p>}
            <div className="mt-4 flex flex-wrap items-end justify-between gap-2 border-t border-line pt-4">
              <div>
                <p className="font-semibold">
                  {booking.tickets} {booking.tickets === 1 ? "ticket" : "tickets"} · {booking.totalPrice === null ? "Price unavailable" : formatPrice(booking.totalPrice)}
                </p>
                <p className="mt-1 text-xs text-muted">Booked {eventDate(booking.bookedAt)}</p>
              </div>
              {booking.canCancel && Date.parse(booking.event.startsAt) > now &&
                <button className="button secondary" onClick={() => { setSelected(booking); setCancelError(""); }}>Cancel booking</button>}
            </div>
          </article>
        ))}
      </div>
      {selected && <Modal title="Cancel booking" busy={busy} onClose={() => setSelected(undefined)}>
        <p className="text-muted">Cancel these tickets for {selected.event.name} and return the seats?</p>
        {cancelError && <p className="error mt-4" role="alert">{cancelError}</p>}
        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <button className="button secondary" disabled={busy} onClick={() => setSelected(undefined)}>Keep booking</button>
          <button className="button danger" disabled={busy} onClick={() => void cancel(selected)}>
            {busy ? "Cancelling…" : "Confirm cancellation"}
          </button>
        </div>
      </Modal>}
    </section>
  );
}
