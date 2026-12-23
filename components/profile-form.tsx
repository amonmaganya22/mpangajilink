"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { useUiPreferences } from "@/app/providers";

type Profile = { name: string; email: string; role: "ADMIN" | "LANDLORD" | "TENANT" };

const roleLabels: Record<Profile["role"], string> = {
  ADMIN: "Msimamizi",
  LANDLORD: "Mwenye nyumba",
  TENANT: "Mpangaji",
};

export function ProfileForm({
  onClose,
  returnTo = "/dashboard",
}: {
  onClose?: () => void;
  returnTo?: string;
} = {}) {
  const { t } = useUiPreferences();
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

  useEffect(() => {
    const close = onClose;
    if (!close) return;
    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape" && typeof onClose === "function") onClose();
    }
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [onClose]);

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

  const profileContent = loading ? (
    <p className="auth-message">{t("Inapakia wasifu...")}</p>
  ) : profile ? (
    <>
      <p className="auth-description">{t(roleLabels[profile.role])} · {profile.email}</p>
      <form className="auth-form" onSubmit={submit}>
        <label>{t("Jina kamili")}<input autoComplete="name" defaultValue={profile.name} maxLength={100} minLength={2} name="name" required /></label>
        {error && <p className="auth-error">{t(error)}</p>}
        {message && <p className="auth-success">{t(message)}</p>}
        <button className="button button-primary auth-submit" disabled={saving} type="submit">
          {saving ? t("Inahifadhi...") : t("Hifadhi mabadiliko")}
        </button>
      </form>
    </>
  ) : <p className="auth-error">{t(error || "Wasifu haupatikani.")}</p>;

  if (onClose) {
    return (
      <div className="modal-backdrop" onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}>
        <section aria-labelledby="profile-settings-title" aria-modal="true" className="modal-card profile-settings-modal" role="dialog">
          <div className="modal-heading">
            <div><span className="eyebrow">{t("AKAUNTI YANGU")}</span><h2 id="profile-settings-title">{t("Wasifu")}</h2></div>
            <button aria-label={t("Funga dirisha")} className="icon-button" onClick={onClose} type="button">×</button>
          </div>
          <div className="profile-settings-content">{profileContent}</div>
        </section>
      </div>
    );
  }

  return (
    <main className="auth-page">
      <section className="auth-card">
        <div className="profile-page-heading">
          <Link className="button button-outline" href={returnTo}>{t("Rudi kwenye dashibodi")}</Link>
          <Link className="auth-brand" href="/">Mpangaji<span>Link</span></Link>
        </div>
        <p className="eyebrow">{t("AKAUNTI YANGU")}</p>
        <h1>{t("Wasifu")}</h1>
        {profileContent}
      </section>
    </main>
  );
}
