"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { signIn, useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { AppLocale, useUiPreferences } from "@/app/providers";

type Invitation = {
  email: string;
  landlordName: string;
  buildingName: string;
  location: string;
  roomNumber: string;
  monthlyRent: number;
  startDate: string;
  endDate: string;
  expiresAt: string;
};

export function TenantInvitationPage({ token }: { token: string }) {
  const { locale, setLocale, t } = useUiPreferences();
  const { data: session, status } = useSession();
  const router = useRouter();
  const [invitation, setInvitation] = useState<Invitation | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    fetch(`/api/invitations/${encodeURIComponent(token)}`)
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Mwaliko haupatikani.");
        if (active) setInvitation(result.invitation);
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "Imeshindikana kupakia mwaliko.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [token]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!invitation) return;
    setError("");
    setSubmitting(true);
    const formData = new FormData(event.currentTarget);
    const password = String(formData.get("password") ?? "");

    try {
      const response = await fetch("/api/invitations/accept", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token,
          name: String(formData.get("name")),
          phone: String(formData.get("phone")),
          identityNumber: String(formData.get("identityNumber")),
          guarantorName: String(formData.get("guarantorName")),
          guarantorPhone: String(formData.get("guarantorPhone")),
          emergencyContactName: String(formData.get("emergencyContactName")),
          emergencyContactPhone: String(formData.get("emergencyContactPhone")),
          ...(status === "unauthenticated" ? { password } : {}),
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Imeshindikana kukubali mwaliko.");

      if (status === "unauthenticated") {
        const login = await signIn("credentials", {
          email: invitation.email,
          password,
          redirect: false,
          callbackUrl: "/tenant",
        });
        if (!login || login.error) {
          router.replace(`/login?callbackUrl=${encodeURIComponent("/tenant")}`);
          return;
        }
      }

      router.replace("/tenant");
      router.refresh();
    } catch (submitError) {
      setError(submitError instanceof Error ? t(submitError.message) : t("Imeshindikana kukamilisha usajili."));
    } finally {
      setSubmitting(false);
    }
  }

  if (loading || status === "loading") {
    return <main className="auth-page"><section className="auth-card"><p className="auth-message">{t("Inapakia mwaliko...")}</p></section></main>;
  }

  if (!invitation) {
    return <main className="auth-page"><section className="auth-card"><Link className="auth-brand" href="/">Mpangaji<span>Link</span></Link><p className="auth-error">{t(error)}</p></section></main>;
  }

  const signedInAsTenant = session?.user.role === "TENANT";
  const accountMismatch = Boolean(session?.user.email && session.user.email.toLowerCase() !== invitation.email.toLowerCase());
  const dateLocale: Record<AppLocale, string> = {
    sw: "sw-TZ",
    en: "en-TZ",
    fr: "fr-FR",
    ru: "ru-RU",
    zh: "zh-CN",
    it: "it-IT",
  };
  const formatDate = (date: string) => new Intl.DateTimeFormat(dateLocale[locale], {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(`${date}T00:00:00`));

  return (
    <main className="auth-page">
      <section className="auth-card invite-card">
        <div className="invite-topline">
          <Link className="auth-brand" href="/">Mpangaji<span>Link</span></Link>
          <label className="language-picker">
            <span className="sr-only">{t("Lugha")}</span>
            <select aria-label={t("Lugha")} onChange={(event) => setLocale(event.target.value as AppLocale)} value={locale}>
              <option value="sw">Kiswahili</option>
              <option value="en">English</option>
              <option value="fr">Français</option>
              <option value="ru">Русский</option>
              <option value="zh">中文</option>
              <option value="it">Italiano</option>
            </select>
          </label>
        </div>
        <p className="eyebrow">{t("MWALIKO WA UPANGAJI")}</p>
        <h1>{t("Kamilisha usajili")}</h1>
        <p className="auth-description">{invitation.landlordName} {t("amekualika kukamilisha upangaji wa chumba hiki.")}</p>
        <div className="invite-summary">
          <div><small>{t("Jengo")}</small><strong>{invitation.buildingName}</strong></div>
          <div><small>{t("Eneo")}</small><span>{invitation.location}</span></div>
          <div><small>{t("Chumba")}</small><strong>{invitation.roomNumber}</strong></div>
          <div><small>{t("Kodi ya mwezi")}</small><strong>TZS {new Intl.NumberFormat(dateLocale[locale]).format(invitation.monthlyRent)}</strong></div>
          <div><small>{t("Tarehe ya kuanza kodi")}</small><span>{formatDate(invitation.startDate)}</span></div>
          <div><small>{t("Tarehe ya kuisha kodi")}</small><span>{formatDate(invitation.endDate)}</span></div>
          <div className="invite-email"><small>{t("Barua pepe ya akaunti")}</small><span>{invitation.email}</span></div>
        </div>

        {accountMismatch ? (
          <p className="auth-error">{t("Ingia kwa akaunti ya mpangaji yenye barua pepe iliyoalikwa ili kuendelea.")}</p>
        ) : session && !signedInAsTenant ? (
          <p className="auth-error">{t("Mwaliko huu ni wa mpangaji. Toka kwenye akaunti hii kisha ingia kwa akaunti ya mpangaji.")}</p>
        ) : (
          <>
            {!session && <p className="auth-description">{t("Tayari una akaunti?")} <Link href={`/login?callbackUrl=${encodeURIComponent(`/invite/${token}`)}`}>{t("Ingia kwanza")}</Link></p>}
            <form className="auth-form" onSubmit={submit}>
              <label>{t("Jina kamili")}<input autoComplete="name" defaultValue={session?.user.name ?? ""} maxLength={120} minLength={2} name="name" required /></label>
              <label>{t("Barua pepe")}<input autoComplete="email" readOnly value={invitation.email} /></label>
              <label>{t("Namba ya simu")}<input autoComplete="tel" maxLength={30} minLength={7} name="phone" required /></label>
              <label>{t("NIDA / namba ya kitambulisho")}<input autoComplete="off" maxLength={100} name="identityNumber" required /></label>
              <div className="form-section-label">{t("Taarifa za mdhamini")}</div>
              <label>{t("Jina la mdhamini")}<input name="guarantorName" required /></label>
              <label>{t("Simu ya mdhamini")}<input autoComplete="tel" name="guarantorPhone" required /></label>
              <div className="form-section-label">{t("Mtu wa dharura")}</div>
              <label>{t("Jina la mtu wa dharura")}<input name="emergencyContactName" required /></label>
              <label>{t("Simu ya dharura")}<input autoComplete="tel" name="emergencyContactPhone" required /></label>
              {!session && <label>{t("Nenosiri")}<input autoComplete="new-password" minLength={12} name="password" required type="password" /><small>{t("Angalau herufi 12.")}</small></label>}
              <p className="form-note">{t("Namba ya kitambulisho itasimbwa kwa njia fiche kabla ya kuhifadhiwa.")}</p>
              {error && <p className="auth-error">{error}</p>}
              <button className="button button-primary auth-submit" disabled={submitting} type="submit">{submitting ? t("Inahifadhi...") : t("Kubali mwaliko na jisajili")}</button>
            </form>
          </>
        )}
      </section>
    </main>
  );
}
