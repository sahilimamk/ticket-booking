import { useEffect, useState, type MouseEvent } from "react";
import { api, type Session, type User } from "./api";
import { AdminPage } from "./AdminPage";
import { AuthForm, type AuthMode } from "./AuthForm";
import { demoSession } from "./demo";
import { BookingsPage } from "./BookingsPage";
import { EventsPage } from "./EventsPage";
import { Empty, Icon } from "./ui";

const pages = {
  events: { path: "/", label: "Discover" },
  bookings: { path: "/bookings", label: "My bookings" },
  admin: { path: "/admin", label: "Manage events" },
};
type Page = keyof typeof pages;

function locationPage(): Page {
  if (window.location.pathname === pages.bookings.path) return "bookings";
  if (window.location.pathname === pages.admin.path) return "admin";
  return "events";
}

export function App() {
  const [page, setPage] = useState(locationPage);
  const [token, setToken] = useState(() => sessionStorage.getItem("ticket-booking-token") ?? "");
  const [user, setUser] = useState<User>();
  const [authMode, setAuthMode] = useState<AuthMode>();

  useEffect(() => {
    function followHistory() { setPage(locationPage()); }
    window.addEventListener("popstate", followHistory);
    return () => window.removeEventListener("popstate", followHistory);
  }, []);

  useEffect(() => {
    if (!token || user) return;
    const request = new AbortController();
    api<{ user: User }>("/auth/me", { token, signal: request.signal })
      .then(({ user }) => { if (!request.signal.aborted) setUser(user); })
      .catch(() => {
        if (request.signal.aborted) return;
        sessionStorage.removeItem("ticket-booking-token");
        setToken("");
      });
    return () => request.abort();
  }, [token, user]);

  function go(next: Page) {
    const path = pages[next].path;
    if (window.location.pathname !== path || window.location.hash) window.history.pushState(null, "", path);
    setPage(next);
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  function follow(event: MouseEvent<HTMLAnchorElement>, next: Page) {
    if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    go(next);
  }

  function signIn(session: Session) {
    sessionStorage.setItem("ticket-booking-token", session.token);
    setUser(session.user);
    setToken(session.token);
    setAuthMode(undefined);
  }

  function signOut() {
    sessionStorage.removeItem("ticket-booking-token");
    setToken("");
    setUser(undefined);
    go("events");
  }

  const navPages: Page[] = user?.role === "admin" ? ["events", "bookings", "admin"] : ["events", "bookings"];

  return <>
    <a className="skip" href="#main">Skip to content</a>
    <header className="masthead"><div className="shell masthead-inner">
      <div className="brand">
        <a href="/" onClick={(event) => follow(event, "events")} aria-label="Showline home">
          <span><Icon name="ticket" size={24} /></span>showline<span className="brand-period">.</span>
        </a>
      </div>
      <nav aria-label="Primary navigation">
        {navPages.map((item) => (
          <a key={item} href={pages[item].path} onClick={(event) => follow(event, item)}
            aria-current={item === page ? "page" : undefined}>{pages[item].label}</a>
        ))}
      </nav>
      <div className="session-controls">
        {user ? <>
          <span className="session-name" title={user.name}>{user.name}</span>
          <button type="button" className="button secondary" onClick={signOut}>Sign out</button>
        </> : <>
          <button type="button" className="button plain" onClick={() => setAuthMode("login")}>Sign in</button>
          <button type="button" className="button primary" onClick={() => setAuthMode("register")}>Create account</button>
        </>}
      </div>
    </div></header>
    {demoSession(token) && <aside className="demo-strip">
      <div className="shell"><strong>Demo mode</strong><span>Changes stay in this browser tab.</span></div>
    </aside>}
    <main className="shell body-main" id="main" tabIndex={-1}>
      {token && !user ? <p className="empty mt-6" role="status">Checking your session…</p>
        : page === "events" ? <EventsPage key={user?.id ?? "guest"} token={token} onSignIn={() => setAuthMode("login")} />
        : !user ? <section className="record-page">
          <div className="page-heading"><h1>{pages[page].label}</h1></div>
          <Empty title="Sign in to continue">
            <button type="button" className="button primary" onClick={() => setAuthMode("login")}>Sign in</button>
          </Empty>
        </section>
        : page === "bookings" ? <BookingsPage token={token} onDiscover={() => go("events")} />
        : user.role === "admin" ? <AdminPage token={token} />
        : <section className="record-page">
          <div className="page-heading"><h1>Manage events</h1></div>
          <Empty title="Organizer access required" />
        </section>}
    </main>
    <footer><div className="shell footer-inner"><strong>Showline</strong><span>Event times are shown in your local timezone.</span></div></footer>
    {authMode && <AuthForm key={authMode} mode={authMode} onSignIn={signIn} onSwitch={setAuthMode}
      onClose={() => setAuthMode(undefined)} />}
  </>;
}
