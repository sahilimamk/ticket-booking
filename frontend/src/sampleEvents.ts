import type { EventDetails } from "./api";

const program = [
  { code: "AFTER-DARK", name: "After Dark Live", venue: "The Assembly, Bengaluru", category: "concert", days: 5, hour: 14, price: 1250, seatsAvailable: 88 },
  { code: "CITY-FINALS", name: "City League Finals", venue: "The Court House, Bengaluru", category: "sports", days: 8, hour: 11, price: 690, seatsAvailable: 27 },
  { code: "RED-CURTAIN", name: "Behind the Red Curtain", venue: "Lantern Theatre, Bengaluru", category: "theatre", days: 13, hour: 14, price: 850, seatsAvailable: 12 },
  { code: "DESIGN-WEEK", name: "Design Futures Forum", venue: "Civic Hall, Bengaluru", category: "conference", days: 16, hour: 5, price: 1750, seatsAvailable: 62 },
  { code: "FIRST-SET", name: "The First Set", venue: "North Studio, Bengaluru", category: "concert", days: 19, hour: 14, price: 840, seatsAvailable: 34 },
  { code: "COMEDY-ROOM", name: "Late Show Comedy", venue: "The Side Room, Bengaluru", category: "comedy", days: 22, hour: 14, price: 550, seatsAvailable: 0 },
] as const;

export function sampleEvents(now: Date): EventDetails[] {
  return program.map(({ days, hour, ...event }) => {
    const startsAt = new Date(now);
    startsAt.setUTCDate(startsAt.getUTCDate() + days);
    startsAt.setUTCHours(hour, 0, 0, 0);
    return { ...event, id: event.code, startsAt: startsAt.toISOString() };
  });
}
