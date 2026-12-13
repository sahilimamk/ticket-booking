export const categories = ["concert", "conference", "sports", "theatre"] as const;
export type Category = typeof categories[number];

export type User = { id: string; name: string; email: string; role: "customer" | "admin" };
export type Session = { token: string; user: User };
export type EventDetails = {
  id: string;
  code: string;
  name: string;
  category: Category;
  venue: string;
  startsAt: string;
  price: number;
  seatsAvailable: number;
};
type DecimalPrice = `${number}`;

export type Booking = {
  id: string;
  tickets: number;
  totalPrice: DecimalPrice | null;
  bookedAt: string;
  status: "confirmed" | "cancelled";
  canCancel: boolean;
  event: Pick<EventDetails, "id" | "code" | "name" | "venue" | "startsAt"> & { deleted: boolean };
};

export async function api<T>(path: string, options: { token?: string; method?: string; body?: unknown; signal?: AbortSignal } = {}) {
  const response = await fetch("/api" + path, {
    method: options.method ?? "GET",
    signal: options.signal,
    headers: {
      ...(options.token ? { Authorization: "Bearer " + options.token } : {}),
      ...(options.body === undefined ? {} : { "Content-Type": "application/json" }),
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  if (response.status === 204) return undefined as T;
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.error?.message ?? "The request failed. Try again.");
  return payload as T;
}

const currency = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" });
export function formatPrice(amount: number | DecimalPrice) {
  return currency.format(amount);
}

export function eventDate(iso: string) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));
}

export function ticketTotal(price: number, count: number) {
  const totalCents = BigInt(Math.round(price * 100)) * BigInt(count);
  const remainder = (totalCents % 100n).toString().padStart(2, "0");
  return formatPrice(`${totalCents / 100n}.${remainder}` as DecimalPrice);
}
