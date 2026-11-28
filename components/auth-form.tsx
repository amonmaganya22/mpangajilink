"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";

export function AuthForm({ mode }: { mode: "sign-in" | "sign-up" }) {
  const isSignUp = mode === "sign-up";
  const router = useRouter();
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSubmitting(true);

    const formData = new FormData(event.currentTarget);
    const name = String(formData.get("name") ?? "").trim();
    const email = String(formData.get("email") ?? "").trim();
    const password = String(formData.get("password") ?? "");

    try {
      if (isSignUp) {
        const response = await fetch("/api/auth/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name, email, password }),
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Imeshindikana kusajili akaunti.");
      }

      const result = await signIn("credentials", {
        email,
        password,
        redirect: false,
        callbackUrl: isSignUp
          ? "/dashboard"
          : (() => {
              const requested = new URLSearchParams(window.location.search).get("callbackUrl");
              return requested?.startsWith("/") && !requested.startsWith("//")
                ? requested
                : "/";
            })(),
      });
      if (!result || result.error) {
        throw new Error(isSignUp ? "Akaunti imetengenezwa lakini kuingia hakukufaulu. Jaribu kuingia." : "Barua pepe au nenosiri si sahihi.");
      }

      router.replace(result.url || (isSignUp ? "/dashboard" : "/"));
      router.refresh();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Hitilafu imetokea. Jaribu tena.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="auth-page">
      <section aria-labelledby="auth-title" className="auth-card">
        <Link className="auth-brand" href="/">Mpangaji<span>Link</span></Link>
        <p className="eyebrow">USIMAMIZI RAHISI WA NYUMBA</p>
        <h1 id="auth-title">{isSignUp ? "Fungua akaunti" : "Karibu tena"}</h1>
        <p className="auth-description">
          {isSignUp ? "Anza kusimamia majengo, wapangaji na malipo yako." : "Ingia ili kuendelea kusimamia nyumba zako."}
        </p>

        <form className="auth-form" onSubmit={submit}>
          {isSignUp && (
            <label>
              Jina kamili
              <input autoComplete="name" maxLength={100} minLength={2} name="name" required />
            </label>
          )}
          <label>
            Barua pepe
            <input autoComplete="email" name="email" required type="email" />
          </label>
          <label>
            Nenosiri
            <input autoComplete={isSignUp ? "new-password" : "current-password"} minLength={isSignUp ? 12 : undefined} name="password" required type="password" />
            {isSignUp && <small>Tumia angalau herufi 12.</small>}
          </label>
          {error && <p aria-live="polite" className="auth-error">{error}</p>}
          <button className="button button-primary auth-submit" disabled={submitting} type="submit">
            {submitting ? "Subiri..." : isSignUp ? "Jisajili" : "Ingia"}
          </button>
        </form>

        <p className="auth-switch">
          {isSignUp ? "Tayari una akaunti?" : "Huna akaunti bado?"}{" "}
          <Link href={isSignUp ? "/login" : "/sign-up"}>{isSignUp ? "Ingia" : "Jisajili"}</Link>
        </p>
        {!isSignUp && <p className="auth-switch"><Link href="/forgot-password">Umesahau nenosiri?</Link></p>}
      </section>
    </main>
  );
}
