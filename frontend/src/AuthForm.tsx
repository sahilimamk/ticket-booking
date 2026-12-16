import { useState, type FormEvent } from "react";
import { api, type Session } from "./api";
import { startDemo } from "./demo";
import { Modal } from "./Modal";
import { Feedback, Field } from "./ui";

export type AuthMode = "login" | "register";

export function AuthForm({ mode, onSignIn, onSwitch, onClose }: {
  mode: AuthMode;
  onSignIn: (session: Session) => void;
  onSwitch: (mode: AuthMode) => void;
  onClose: () => void;
}) {
  const register = mode === "register";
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

  async function signInAsSampleCustomer(account: 1 | 2) {
    setBusy(true);
    setError("");
    try {
      onSignIn(await api<Session>("/auth/sample", { method: "POST", body: { account } }));
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return <Modal title={register ? "Create your account" : "Sign in"} busy={busy} onClose={onClose}>
    {error && <Feedback message={error} />}
    <p className="dialog-intro">{register ? "Book tickets and manage reservations in one place."
      : "Sign in to see availability and manage your bookings."}</p>
    <form className="form" onSubmit={submit}>
      {register && <Field label="Full name"><input name="name" required maxLength={100} autoComplete="name" autoFocus /></Field>}
      <Field label="Email address"><input type="email" name="email" required maxLength={254} autoComplete="email" autoFocus={!register} /></Field>
      <Field label="Password"><input type="password" name="password" minLength={register ? 8 : undefined}
        maxLength={128} autoComplete={register ? "new-password" : "current-password"} required /></Field>
      <button type="submit" className="button primary" disabled={busy}>
        {busy ? "Please wait…" : register ? "Create account" : "Sign in"}
      </button>
    </form>
    <p className="mode-switch">{register ? "Already registered?" : "New here?"}{" "}
      <button type="button" disabled={busy} onClick={() => onSwitch(register ? "login" : "register")}>
        {register ? "Sign in" : "Create an account"}
      </button>
    </p>
    {!register && <div className="demo-actions">
      <p>Test live availability with two shared customer accounts.</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="button secondary flex-1" disabled={busy} onClick={() => void signInAsSampleCustomer(1)}>Sample Customer 1</button>
        <button type="button" className="button secondary flex-1" disabled={busy} onClick={() => void signInAsSampleCustomer(2)}>Sample Customer 2</button>
      </div>
    </div>}
    {!register && <div className="demo-actions">
      <p>Try the demo</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="button secondary flex-1" disabled={busy} onClick={() => onSignIn(startDemo("guest"))}>Demo guest</button>
        <button type="button" className="button secondary flex-1" disabled={busy} onClick={() => onSignIn(startDemo("organizer"))}>Demo organizer</button>
      </div>
    </div>}
  </Modal>;
}
