import { useState, type FormEvent } from "react";
import { api, eventDate, ticketTotal, type EventDetails } from "./api";
import { Modal } from "./Modal";
import { Feedback, Icon } from "./ui";

export function BookEvent({ event, token, now, onClose, onBooked }: {
  event: EventDetails;
  token: string;
  now: number;
  onClose: () => void;
  onBooked: (message: string) => void;
}) {
  const [tickets, setTickets] = useState("1");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const count = Number(tickets);
  const available = Date.parse(event.startsAt) > now;
  const valid = available && Number.isInteger(count) && count > 0 && count <= event.seatsAvailable;

  async function book(submission: FormEvent<HTMLFormElement>) {
    submission.preventDefault();
    if (!valid || busy) return;
    setBusy(true);
    setError("");
    try {
      await api(`/events/${event.id}/book`, { method: "POST", token, body: { tickets: count } });
      onBooked(`${count} ${count === 1 ? "ticket" : "tickets"} reserved for ${event.name}.`);
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return <Modal title="Book tickets" onClose={onClose} busy={busy}>
    {error && <Feedback message={error} />}
    <form className="form" onSubmit={book}>
      <div className="summary"><strong>{event.name}</strong><p>{eventDate(event.startsAt)} · {event.venue}</p></div>
      <div className="checkout-row">
        <div><label htmlFor="quantity">Quantity</label><p>{available ? `${event.seatsAvailable} available` : "Event started"}</p></div>
        <div className="quantity">
          <button type="button" disabled={busy || !available || count <= 1} onClick={() => setTickets(String(count - 1))}
            aria-label="Remove one ticket">−</button>
          <input id="quantity" type="number" min={1} max={event.seatsAvailable} step={1} value={tickets} required
            onChange={(change) => setTickets(change.target.value)} />
          <button type="button" disabled={busy || !available || count >= event.seatsAvailable} onClick={() => setTickets(String(count + 1))}
            aria-label="Add one ticket">+</button>
        </div>
      </div>
      <div className="checkout-row amount"><span>Total</span><strong>{valid ? ticketTotal(event.price, count) : "—"}</strong></div>
      <button type="submit" className="button primary" disabled={busy || !valid}>
        <Icon name="ticket" size={18} />{busy ? "Booking…" : "Confirm booking"}
      </button>
    </form>
  </Modal>;
}
