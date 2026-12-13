import { useState, type FormEvent } from "react";
import { api, type Session } from "./api";

export function AuthForm({ onSignIn }: { onSignIn: (session: Session) => void }) {
  const [register, setRegister] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const inputs = new FormData(event.currentTarget);
    const credentials = { email: inputs.get("email"), password: inputs.get("password") };
    setBusy(true);
    setError("");
    try {
      if (register) {
        await api("/auth/register", { method: "POST", body: { ...credentials, name: inputs.get("name") } });
      }
      onSignIn(await api<Session>("/auth/login", { method: "POST", body: credentials }));
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto grid max-w-5xl overflow-hidden rounded-3xl border border-line bg-white shadow-sm md:grid-cols-[1.1fr_1fr]">
      <div className="auth-photo flex min-h-56 flex-col justify-end p-7 text-white sm:p-10">
        <h1 className="display max-w-sm text-5xl sm:text-6xl">The next good night out.</h1>
        <p className="mt-4 max-w-xs text-sm text-lavender-100">Book tickets for concerts, theatre, talks and matches.</p>
      </div>
      <section className="p-7 sm:p-10" aria-labelledby="account-title">
        <h2 className="display text-4xl" id="account-title">{register ? "Join Ticket Booking" : "Welcome back"}</h2>
        <form className="mt-6 grid gap-4" onSubmit={submit}>
          {register && <label>Name<input name="name" autoComplete="name" required maxLength={100} /></label>}
          <label>Email<input name="email" type="email" autoComplete="email" required maxLength={254} /></label>
          <label>Password<input name="password" type="password" autoComplete={register ? "new-password" : "current-password"}
            minLength={register ? 8 : undefined} maxLength={128} required /></label>
          {error && <p className="error" role="alert">{error}</p>}
          <button className="button primary w-full" disabled={busy}>
            {busy ? "Working…" : register ? "Create account" : "Sign in"}
          </button>
        </form>
        <button className="mt-5 text-sm font-semibold text-accent underline underline-offset-4" type="button"
          disabled={busy} onClick={() => { setRegister(!register); setError(""); }}>
          {register ? "Sign in instead" : "Create account"}
        </button>
      </section>
    </div>
  );
}
