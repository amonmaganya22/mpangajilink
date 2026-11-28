"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { signIn, useSession } from "next-auth/react";
import { useRouter } from "next/navigation";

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
      setError(submitError instanceof Error ? submitError.message : "Imeshindikana kukamilisha usajili.");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading || status === "loading") {
    return <main className="auth-page"><section className="auth-card"><p className="auth-message">Inapakia mwaliko...</p></section></main>;
  }

  if (!invitation) {
    return <main className="auth-page"><section className="auth-card"><Link className="auth-brand" href="/">Mpangaji<span>Link</span></Link><p className="auth-error">{error}</p></section></main>;
  }

  const signedInAsTenant = session?.user.role === "TENANT";
  const accountMismatch = Boolean(session?.user.email && session.user.email.toLowerCase() !== invitation.email.toLowerCase());

  return (
    <main className="auth-page">
      <section className="auth-card invite-card">
        <Link className="auth-brand" href="/">Mpangaji<span>Link</span></Link>
        <p className="eyebrow">MWALIKO WA UPANGAJI</p>
        <h1>Kamilisha usajili</h1>
        <p className="auth-description">{invitation.landlordName} amekualika kupanga chumba {invitation.roomNumber} katika {invitation.buildingName}.</p>
        <div className="invite-summary">
          <span>{invitation.location}</span>
          <strong>TZS {new Intl.NumberFormat("sw-TZ").format(invitation.monthlyRent)} / mwezi</strong>
          <span>{new Date(invitation.startDate).toLocaleDateString("sw-TZ")} – {new Date(invitation.endDate).toLocaleDateString("sw-TZ")}</span>
          <span>Mwaliko umetumwa kwa {invitation.email}</span>
        </div>

        {accountMismatch ? (
          <p className="auth-error">Ingia kwa akaunti ya mpangaji yenye barua pepe {invitation.email} ili kuendelea.</p>
        ) : session && !signedInAsTenant ? (
          <p className="auth-error">Mwaliko huu ni wa mpangaji. Toka kwenye akaunti hii kisha ingia kwa akaunti ya mpangaji.</p>
        ) : (
          <>
            {!session && <p className="auth-description">Tayari una akaunti? <Link href={`/login?callbackUrl=${encodeURIComponent(`/invite/${token}`)}`}>Ingia kwanza</Link></p>}
            <form className="auth-form" onSubmit={submit}>
              {!session && (
                <>
                  <label>Jina kamili<input autoComplete="name" maxLength={120} minLength={2} name="name" required /></label>
                  <label>Barua pepe<input autoComplete="email" readOnly value={invitation.email} /></label>
                </>
              )}
              <label>Namba ya simu<input autoComplete="tel" maxLength={30} minLength={7} name="phone" required /></label>
              <label>NIDA / namba ya kitambulisho<input autoComplete="off" maxLength={100} name="identityNumber" required /></label>
              <div className="form-section-label">Taarifa za mdhamini</div>
              <label>Jina la mdhamini<input name="guarantorName" required /></label>
              <label>Simu ya mdhamini<input autoComplete="tel" name="guarantorPhone" required /></label>
              <div className="form-section-label">Mtu wa dharura</div>
              <label>Jina la mtu wa dharura<input name="emergencyContactName" required /></label>
              <label>Simu ya dharura<input autoComplete="tel" name="emergencyContactPhone" required /></label>
              {!session && <label>Nenosiri<input autoComplete="new-password" minLength={12} name="password" required type="password" /><small>Angalau herufi 12.</small></label>}
              <p className="form-note">Namba ya kitambulisho itasimbwa kwa njia fiche kabla ya kuhifadhiwa.</p>
              {error && <p className="auth-error">{error}</p>}
              <button className="button button-primary auth-submit" disabled={submitting} type="submit">{submitting ? "Inahifadhi..." : "Kubali mwaliko na jisajili"}</button>
            </form>
          </>
        )}
      </section>
    </main>
  );
}
