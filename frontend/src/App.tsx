import { useEffect, useState } from "react";
import { api, type Session, type User } from "./api";
import { AdminPage } from "./AdminPage";
import { AuthForm } from "./AuthForm";
import { BookingsPage } from "./BookingsPage";
import { EventsPage } from "./EventsPage";

type Page = "events" | "bookings" | "admin";

export function App() {
  const [page, setPage] = useState<Page>("events");
  const [token, setToken] = useState(() => sessionStorage.getItem("ticket-booking-token") ?? "");
  const [user, setUser] = useState<User>();

  useEffect(() => {
    if (!token || user) return;
    let active = true;
    api<{ user: User }>("/auth/me", { token })
      .then(({ user }) => { if (active) setUser(user); })
      .catch(() => {
        if (!active) return;
        sessionStorage.removeItem("ticket-booking-token");
        setToken("");
      });
    return () => { active = false; };
  }, [token, user]);

  function signIn(session: Session) {
    sessionStorage.setItem("ticket-booking-token", session.token);
    setUser(session.user);
    setToken(session.token);
    setPage("events");
  }

  function signOut() {
    sessionStorage.removeItem("ticket-booking-token");
    setToken("");
    setUser(undefined);
  }

  return (
    <>
      <header className="border-b border-line bg-white">
        <div className="shell flex min-h-17 flex-wrap items-center justify-between gap-3 py-3">
          <div className="flex items-center gap-2 font-bold tracking-tight">
            <span className="grid size-8 place-items-center rounded-lg bg-accent text-white" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.7">
                <path d="M4 7h16v3a2 2 0 0 0 0 4v3H4v-3a2 2 0 0 0 0-4V7Z" />
                <path d="M13 7v2m0 2v2m0 2v2" />
              </svg>
            </span>
            Ticket Booking
          </div>
          {user && <>
            <nav aria-label="Main navigation" className="flex flex-wrap items-center gap-1">
              <button className="nav-item" aria-current={page === "events" ? "page" : undefined} onClick={() => setPage("events")}>Events</button>
              <button className="nav-item" aria-current={page === "bookings" ? "page" : undefined} onClick={() => setPage("bookings")}>My bookings</button>
              {user.role === "admin" && <button className="nav-item" aria-current={page === "admin" ? "page" : undefined}
                onClick={() => setPage("admin")}>Admin</button>}
            </nav>
            <div className="flex min-w-0 items-center gap-3">
              <span className="max-w-40 truncate text-sm text-muted">{user.name}</span>
              <button className="button secondary" onClick={signOut}>Sign out</button>
            </div>
          </>}
        </div>
      </header>
      <main className="shell py-6 sm:py-10">
        {!token && <AuthForm onSignIn={signIn} />}
        {token && !user && <p role="status">Checking your session…</p>}
        {user && page === "events" && <EventsPage token={token} />}
        {user && page === "bookings" && <BookingsPage token={token} />}
        {user?.role === "admin" && page === "admin" && <AdminPage token={token} />}
      </main>
    </>
  );
}
