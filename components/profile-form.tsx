"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";

type Profile = { name: string; email: string; role: "ADMIN" | "LANDLORD" | "TENANT" };

const roleLabels = { ADMIN: "Msimamizi", LANDLORD: "Mwenye nyumba", TENANT: "Mpangaji" };

export function ProfileForm() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch("/api/profile")
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Imeshindikana kupakia wasifu.");
        setProfile(result.profile);
      })
      .catch((loadError: unknown) => setError(loadError instanceof Error ? loadError.message : "Hitilafu imetokea."))
      .finally(() => setLoading(false));
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!profile) return;
    setSaving(true);
    setError("");
    setMessage("");
    const formData = new FormData(event.currentTarget);
    try {
      const response = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: formData.get("name") }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Imeshindikana kuhifadhi wasifu.");
      setProfile(result.profile);
      setMessage("Wasifu umehifadhiwa.");
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Hitilafu imetokea.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card">
        <Link className="auth-brand" href="/">Mpangaji<span>Link</span></Link>
        <p className="eyebrow">AKAUNTI YANGU</p>
        <h1>Wasifu</h1>
        {loading ? <p className="auth-message">Inapakia wasifu...</p> : profile ? (
          <>
            <p className="auth-description">{roleLabels[profile.role]} · {profile.email}</p>
            <form className="auth-form" onSubmit={submit}>
              <label>Jina kamili<input autoComplete="name" defaultValue={profile.name} maxLength={100} minLength={2} name="name" required /></label>
              {error && <p className="auth-error">{error}</p>}
              {message && <p className="auth-success">{message}</p>}
              <button className="button button-primary auth-submit" disabled={saving} type="submit">{saving ? "Inahifadhi..." : "Hifadhi mabadiliko"}</button>
            </form>
          </>
        ) : <p className="auth-error">{error || "Wasifu haupatikani."}</p>}
      </section>
    </main>
  );
}
