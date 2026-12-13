import type { ReactNode } from "react";

const glyphs = {
  ticket: <><path d="M3 7a1 1 0 0 1 1-1h16a1 1 0 0 1 1 1v3a2 2 0 0 0 0 4v3a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-3a2 2 0 0 0 0-4Z"/><path d="M15 6v2m0 3v2m0 3v2"/></>,
  search: <><circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 4.5 4.5"/></>,
  filter: <><path d="M4 7h9m4 0h3M4 17h3m4 0h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/></>,
  arrow: <path d="M5 12h14m-5-5 5 5-5 5"/>,
  pin: <><path d="M18 10c0 4.5-6 9-6 9s-6-4.5-6-9a6 6 0 1 1 12 0Z"/><circle cx="12" cy="10" r="2"/></>,
  clock: <><circle cx="12" cy="12" r="8"/><path d="M12 7v5l3 2"/></>,
  close: <path d="m6 6 12 12M18 6 6 18"/>,
  check: <path d="m5 12 4 4L19 6"/>,
  plus: <path d="M12 5v14M5 12h14"/>,
} satisfies Record<string, ReactNode>;

export function Icon({ name, size = 20 }: { name: keyof typeof glyphs; size?: number }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{glyphs[name]}</svg>;
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="field"><span>{label}</span>{children}</label>;
}

export function Feedback({ message, retry }: { message: string; retry?: () => void }) {
  return <div className="feedback" role="alert">{message}{retry && <button type="button" onClick={retry}>Try again</button>}</div>;
}

export function Empty({ title, details, children }: { title: string; details?: string; children?: ReactNode }) {
  return <div className="empty">
    <span className="empty-mark"><Icon name="ticket" size={24}/></span>
    <h2>{title}</h2>{details && <p>{details}</p>}{children}
  </div>;
}
