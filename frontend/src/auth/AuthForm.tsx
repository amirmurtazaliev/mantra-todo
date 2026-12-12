import { useState, type FormEvent } from "react";
import { auth, type Account } from "./api";
import { SiteHeader } from "../ui/SiteHeader";
import { Icon } from "../ui/Icon";
import "./auth.css";

export function AuthForm({ registering, onSignedIn }: { registering: boolean; onSignedIn: (account: Account) => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const emailField = event.currentTarget.elements.namedItem("email") as HTMLInputElement;
    if (!emailField.validity.valid) {
      setError("Enter a valid email address.");
      emailField.focus();
      return;
    }
    if (!password || (registering && password.length < 8)) {
      setError(registering ? "Use a password with at least 8 characters." : "Enter your password.");
      (event.currentTarget.elements.namedItem("password") as HTMLInputElement).focus();
      return;
    }
    setError("");
    setBusy(true);
    try {
      const account = await (registering ? auth.register : auth.login)({ email: email.trim(), password });
      onSignedIn(account);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "The request could not be completed.");
    } finally {
      setBusy(false);
    }
  }

  return <>
    <SiteHeader />
    <main className="site-container auth-main">
      <h1 id="auth-heading">{registering ? "Create an account" : "Sign in"}</h1>
      <form className="auth-form" aria-labelledby="auth-heading" noValidate onSubmit={submit}>
        <div>
          <label className="field-label" htmlFor="email">Email address</label>
          <input className="field-control" id="email" name="email" type="email" placeholder="you@example.com" autoComplete="email" required
            maxLength={254} value={email} disabled={busy} onChange={(event) => setEmail(event.target.value)} />
        </div>
        <div>
          <label className="field-label" htmlFor="password">Password</label>
          <div className="password-field">
            <input className="field-control" id="password" name="password" type={showPassword ? "text" : "password"}
              autoComplete={registering ? "new-password" : "current-password"} required minLength={registering ? 8 : undefined}
              maxLength={128} value={password} disabled={busy} aria-describedby={registering ? "password-hint" : undefined}
              onChange={(event) => setPassword(event.target.value)} />
            <button type="button" className="icon-button" aria-label={showPassword ? "Hide password" : "Show password"}
              onClick={() => setShowPassword(!showPassword)}>
              <Icon name={showPassword ? "hidden" : "eye"} />
            </button>
          </div>
          {registering && <p className="auth-hint" id="password-hint">Use at least 8 characters.</p>}
        </div>
        {error && <p className="field-error" role="alert">{error}</p>}
        <button className="primary-button auth-submit" type="submit" disabled={busy}>
          {busy ? (registering ? "Creating account…" : "Signing in…") : registering ? "Create account" : "Sign in"}
        </button>
      </form>
      <p className="auth-switch">
        {registering ? "Already have an account? " : "New to Mantra? "}
        <a className="text-button" href={registering ? "/sign-in" : "/register"}>
          {registering ? "Sign in" : "Create an account"}
        </a>
      </p>
    </main>
  </>;
}
