"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";

export function PasswordRecoveryForm({ mode, token = "" }: { mode: "forgot" | "reset"; token?: string }) {
  const isReset = mode === "reset";
  const [validToken, setValidToken] = useState(!isReset);
  const [loading, setLoading] = useState(isReset);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isReset) return;
    if (!token) {
      setLoading(false);
      setValidToken(false);
      return;
    }

    let active = true;
    fetch(`/api/auth/reset-password?token=${encodeURIComponent(token)}`)
      .then(async (response) => response.json())
      .then((result: { valid: boolean }) => {
        if (active) setValidToken(result.valid);
      })
      .catch(() => {
        if (active) setValidToken(false);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, [isReset, token]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    setSubmitting(true);
    const formData = new FormData(event.currentTarget);

    try {
      const response = await fetch(`/api/auth/${isReset ? "reset-password" : "forgot-password"}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(isReset
          ? { token, password: String(formData.get("password")) }
          : { email: String(formData.get("email")) }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Ombi halikufanikiwa.");
      setMessage(result.message);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Hitilafu imetokea.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="auth-page">
      <section aria-labelledby="recovery-title" className="auth-card">
        <Link className="auth-brand" href="/login">Mpangaji<span>Link</span></Link>
        <p className="eyebrow">USALAMA WA AKAUNTI</p>
        <h1 id="recovery-title">{isReset ? "Weka nenosiri jipya" : "Umesahau nenosiri?"}</h1>
        <p className="auth-description">
          {isReset ? "Chagua nenosiri jipya lenye angalau herufi 12." : "Tutakutumia kiungo salama cha kubadili nenosiri kwa barua pepe."}
        </p>

        {loading ? <p className="auth-message">Inathibitisha kiungo...</p> : null}
        {isReset && !loading && !validToken ? (
          <div className="auth-error">Kiungo hiki si halali au muda wake umeisha. Omba kiungo kipya.</div>
        ) : null}

        {(!isReset || (!loading && validToken)) && (
          <form className="auth-form" onSubmit={submit}>
            {isReset ? (
              <label>
                Nenosiri jipya
                <input autoComplete="new-password" minLength={12} name="password" required type="password" />
              </label>
            ) : (
              <label>
                Barua pepe
                <input autoComplete="email" name="email" required type="email" />
              </label>
            )}
            {error && <p aria-live="polite" className="auth-error">{error}</p>}
            {message && <p aria-live="polite" className="auth-success">{message}</p>}
            <button className="button button-primary auth-submit" disabled={submitting} type="submit">
              {submitting ? "Subiri..." : isReset ? "Badili nenosiri" : "Tuma kiungo"}
            </button>
          </form>
        )}

        {message && isReset ? (
          <p className="auth-switch"><Link href="/login">Ingia</Link></p>
        ) : null}
        {isReset && !loading && !validToken ? (
          <p className="auth-switch"><Link href="/forgot-password">Omba kiungo kipya</Link></p>
        ) : null}
        {!isReset && <p className="auth-switch"><Link href="/login">Rudi kuingia</Link></p>}
      </section>
    </main>
  );
}
