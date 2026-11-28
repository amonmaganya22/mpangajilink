"use client";

import { useEffect, useState } from "react";
import { signOut } from "next-auth/react";

type TenantInfo = {
  name: string;
  phone: string;
  email: string | null;
  owner: { name: string; email: string };
  leases: {
    startDate: string;
    endDate: string;
    monthlyRent: number;
    room: { number: string; building: { name: string; location: string } };
    payments: { id: string; amount: number; method: string; paidAt: string; period: string }[];
  }[];
};

function currency(amount: number) {
  return `TZS ${new Intl.NumberFormat("sw-TZ").format(amount)}`;
}

export function TenantHome({ name }: { name: string }) {
  const [tenant, setTenant] = useState<TenantInfo | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/tenant/me")
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Imeshindikana kupakia taarifa.");
        setTenant(result.tenant);
      })
      .catch((loadError: unknown) => setError(loadError instanceof Error ? loadError.message : "Hitilafu imetokea."));
  }, []);

  return (
    <main className="tenant-page">
      <header className="admin-header">
        <div><p className="eyebrow">MPANGAJILINK · MPANGAJI</p><h1>Habari, {name}</h1><p>Taarifa za nyumba na mkataba wako.</p></div>
        <button className="button button-outline" onClick={() => { void signOut({ callbackUrl: "/login" }); }} type="button">Logout</button>
      </header>
      {error ? <p className="auth-error">{error}</p> : !tenant ? <p className="auth-message">Inapakia taarifa...</p> : (
        <>
          {tenant.leases.map((lease) => (
            <section className="admin-stats tenant-contract" key={`${lease.room.number}-${lease.startDate}`}>
              <article className="admin-stat"><span>Jengo na eneo</span><strong>{lease.room.building.name}</strong><small>{lease.room.building.location}</small></article>
              <article className="admin-stat"><span>Chumba</span><strong>{lease.room.number}</strong></article>
              <article className="admin-stat"><span>Kodi kwa mwezi</span><strong>{currency(lease.monthlyRent)}</strong></article>
              <article className="admin-stat"><span>Mkataba</span><strong>{new Date(lease.startDate).toLocaleDateString("sw-TZ")} – {new Date(lease.endDate).toLocaleDateString("sw-TZ")}</strong></article>
              <article className="admin-stat"><span>Mwenye nyumba</span><strong>{tenant.owner.name}</strong><small>{tenant.owner.email}</small></article>
            </section>
          ))}
          <section className="panel tenant-payments">
            <h2>Malipo yako</h2>
            {tenant.leases.flatMap((lease) => lease.payments).length ? (
              <div className="table-scroll"><table><thead><tr><th>KIPINDI</th><th>KIASI</th><th>NJIA</th><th>TAREHE</th></tr></thead><tbody>
                {tenant.leases.flatMap((lease) => lease.payments).map((payment) => (
                  <tr key={payment.id}><td>{new Date(payment.period).toLocaleDateString("sw-TZ", { month: "long", year: "numeric" })}</td><td>{currency(payment.amount)}</td><td>{payment.method}</td><td>{new Date(payment.paidAt).toLocaleDateString("sw-TZ")}</td></tr>
                ))}
              </tbody></table></div>
            ) : <p className="auth-message">Bado hakuna malipo yaliyorekodiwa.</p>}
          </section>
        </>
      )}
    </main>
  );
}
