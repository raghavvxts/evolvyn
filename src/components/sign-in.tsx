"use client";
import { useState, type FormEvent } from "react";
import { ArrowUpRight, Mail } from "lucide-react";
import { api, errorMessage } from "./api";
export function SignIn({ setup }: { setup: boolean }) {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get("email"));
    setBusy(true);
    try {
      await api("/auth/sign-in", {
        method: "POST",
        body: JSON.stringify({ email }),
      });
      setMessage(
        "If this account can sign in, a link will arrive in your inbox. Open it in this browser.",
      );
    } catch (error) {
      setMessage(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="signin-panel">
      <div className="signin-copy">
        <span className="icon-tile">
          <Mail size={20} />
        </span>
        <div>
          <h3>
            {setup
              ? "Your workspace, ready for its cloud connection."
              : "Make this space yours."}
          </h3>
          <p className="muted">
            {setup
              ? "Account access needs server configuration. No personal data is stored in this preview."
              : "Sign in with an existing account to save your priorities and briefings."}
          </p>
        </div>
      </div>
      {!setup && (
        <form onSubmit={submit} className="signin-form">
          <label className="sr-only" htmlFor="signin-email">
            Email address
          </label>
          <input
            id="signin-email"
            name="email"
            type="email"
            autoComplete="email"
            required
            maxLength={254}
            placeholder="you@example.com"
          />
          <button className="button dark" disabled={busy}>
            {busy ? "Sending…" : "Send sign-in link"}
            <ArrowUpRight size={15} />
          </button>
        </form>
      )}
      {message && (
        <p role="status" className="form-message">
          {message}
        </p>
      )}
    </section>
  );
}
