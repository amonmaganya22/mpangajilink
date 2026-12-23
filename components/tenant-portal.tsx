"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { useUiPreferences, type AppLocale } from "@/app/providers";
import { getLeaseRentPeriods, monthKey, periodPaid } from "@/lib/rent-periods";

type LeaseStatus = "ACTIVE" | "ENDED" | "MOVED_OUT";

export type TenantLease = {
  id: string;
  status: LeaseStatus;
  startDate: string;
  endDate: string;
  monthlyRent: number;
  room: { number: string; building: { name: string; location: string } };
  payments: {
    id: string;
    amount: number;
    method: string;
    paidAt: string;
    period: string;
    receipt: { id: string; amount: number } | null;
  }[];
};

export type TenantInfo = {
  name: string;
  phone: string;
  email: string | null;
  accountEmail: string | null;
  owner: { name: string; email: string };
  leases: TenantLease[];
};

const copy = {
  sw: {
    navLabel: "Menyu ya mpangaji",
    mainMenu: "MENYU KUU",
    dashboard: "Muhtasari",
    lease: "Mkataba na chumba",
    payments: "Malipo na stakabadhi",
    profile: "Taarifa zangu",
    support: "Taarifa za upangaji",
    supportText: "Tazama mkataba, kodi na historia ya malipo yako.",
    tenantProfile: "Wasifu wa mpangaji",
    logout: "Toka",
    portal: "MPANGAJILINK · MPANGAJI",
    language: "Lugha",
    swahili: "Kiswahili",
    english: "English",
    loading: "Inapakia taarifa...",
    loadError: "Imeshindikana kupakia taarifa.",
    noLease: "Hakuna mkataba hai",
    noLeaseText: "Hakuna taarifa ya upangaji inayoendelea kwenye akaunti yako.",
    status: "Hali ya pango",
    rentDue: "Deni lililofika tarehe",
    contractBalance: "Salio lote la mkataba",
    nextPayment: "Malipo yajayo",
    leaseSummary: "Muhtasari wa mkataba",
    property: "Jengo",
    location: "Eneo",
    room: "Chumba",
    monthlyRent: "Kodi ya mwezi",
    active: "Hai",
    ended: "Umeisha",
    movedOut: "Mpangaji amehama",
    due: "Inadaiwa",
    paid: "Imelipwa",
    partial: "Malipo ya sehemu",
    recorded: "Imerekodiwa na mwenye nyumba",
    notDue: "Bado muda haujafika",
    noOverdue: "Hakuna deni lililochelewa",
    coveredPeriods: "Vipindi vilivyolipiwa",
    downloadReceipt: "Pakua stakabadhi",
    receiptNumber: "Namba ya stakabadhi",
    rentSchedule: "Ratiba ya kodi",
    rentDueAmount: "Kodi ya kipindi",
    paidAmount: "Kiasi kilicholipwa",
    periodStatus: "Hali ya kipindi",
    contractBalanceDescription: "Kodi yote ya mkataba ambayo bado haijalipwa, pamoja na miezi ambayo muda wake haujafika.",
    overdueDescription: "Kodi ya vipindi ambavyo tarehe ya malipo imepita.",
    receiptSummary: "Orodha ya malipo yaliyorekodiwa na vipindi vya kodi vinavyohusika.",
    noDueDate: "Hakuna malipo yajayo",
    viewLease: "Tazama mkataba",
    pageLeaseTitle: "Mkataba na chumba",
    pageLeaseDescription: "Taarifa za mkataba wako wa upangaji na mwenye nyumba.",
    leaseDates: "Muda wa mkataba",
    startDate: "Tarehe ya kuanza",
    endDate: "Tarehe ya kuisha",
    landlord: "Mwenye nyumba",
    downloadContract: "Pakua mkataba rasmi (PDF)",
    contractNumber: "Namba ya mkataba",
    contractOnly: "Mkataba huu umetolewa na mfumo na umefungwa na mkataba wako wa upangaji.",
    noLeaseHistory: "Hakuna taarifa ya mkataba iliyopatikana.",
    pagePaymentsTitle: "Malipo na stakabadhi",
    pagePaymentsDescription: "Historia ya malipo yako, hali ya kila mwezi na salio.",
    period: "Kipindi",
    amount: "Kiasi",
    method: "Njia ya malipo",
    paymentDate: "Tarehe ya malipo",
    paymentStatus: "Hali",
    balance: "Salio",
    noPayments: "Bado hakuna malipo yaliyorekodiwa.",
    pageProfileTitle: "Taarifa zangu",
    pageProfileDescription: "Taarifa zako za mawasiliano na lugha ya mfumo.",
    fullName: "Jina kamili",
    phone: "Simu",
    email: "Barua pepe",
    languagePreference: "Chaguo la lugha",
    mpesa: "M-Pesa",
    mixx: "Mixx by Yas",
    airtel: "Airtel Money",
    bank: "Benki",
    cash: "Taslimu",
    unknownMethod: "Nyingine",
    failed: "Imeshindikana kupakia taarifa. Jaribu tena.",
  },
  en: {
    navLabel: "Tenant navigation",
    mainMenu: "MAIN MENU",
    dashboard: "Overview",
    lease: "Lease & room",
    payments: "Payments & receipts",
    profile: "My profile",
    support: "Rental information",
    supportText: "View your lease, rent and payment history.",
    tenantProfile: "Tenant profile",
    logout: "Sign out",
    portal: "MPANGAJILINK · TENANT",
    language: "Language",
    swahili: "Kiswahili",
    english: "English",
    loading: "Loading your information...",
    loadError: "Could not load your information.",
    noLease: "No active lease",
    noLeaseText: "There is no ongoing rental information on your account.",
    status: "Tenancy status",
    rentDue: "Overdue rent",
    contractBalance: "Remaining contract balance",
    nextPayment: "Next payment",
    leaseSummary: "Lease summary",
    property: "Property",
    location: "Location",
    room: "Room",
    monthlyRent: "Monthly rent",
    active: "Active",
    ended: "Ended",
    movedOut: "Moved out",
    due: "Due",
    paid: "Paid",
    partial: "Partially paid",
    recorded: "Recorded by landlord",
    notDue: "Not yet due",
    noOverdue: "No overdue rent",
    coveredPeriods: "Periods covered",
    downloadReceipt: "Download receipt",
    receiptNumber: "Receipt number",
    rentSchedule: "Rent schedule",
    rentDueAmount: "Rent due",
    paidAmount: "Amount paid",
    periodStatus: "Period status",
    contractBalanceDescription: "All contract rent that remains unpaid, including future months not yet due.",
    overdueDescription: "Rent for periods whose payment date has passed.",
    receiptSummary: "A list of recorded payments and the rent periods they cover.",
    noDueDate: "No upcoming payment",
    viewLease: "View lease",
    pageLeaseTitle: "Lease & room",
    pageLeaseDescription: "Details of your rental agreement and landlord.",
    leaseDates: "Lease term",
    startDate: "Start date",
    endDate: "End date",
    landlord: "Landlord",
    downloadContract: "Download official contract (PDF)",
    contractNumber: "Contract number",
    contractOnly: "This contract is issued by the system and linked to your rental agreement.",
    noLeaseHistory: "No lease information was found.",
    pagePaymentsTitle: "Payments & receipts",
    pagePaymentsDescription: "Your payment history, monthly status and balance.",
    period: "Period",
    amount: "Amount",
    method: "Payment method",
    paymentDate: "Payment date",
    paymentStatus: "Status",
    balance: "Balance",
    noPayments: "No payments have been recorded yet.",
    pageProfileTitle: "My profile",
    pageProfileDescription: "Your contact information and portal language.",
    fullName: "Full name",
    phone: "Phone",
    email: "Email",
    languagePreference: "Language preference",
    mpesa: "M-Pesa",
    mixx: "Mixx by Yas",
    airtel: "Airtel Money",
    bank: "Bank",
    cash: "Cash",
    unknownMethod: "Other",
    failed: "Could not load your information. Please try again.",
  },
} as const;

type CopyKey = keyof typeof copy.sw;
type PortalData = {
  tenant: TenantInfo | null;
  loading: boolean;
  error: string;
};

const TenantDataContext = createContext<PortalData>({ tenant: null, loading: true, error: "" });

export function TenantPortal({ name, children }: { name: string; children: React.ReactNode }) {
  const [tenant, setTenant] = useState<TenantInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    async function loadTenant() {
      try {
        const response = await fetch("/api/tenant/me", { signal: controller.signal });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Imeshindikana kupakia taarifa.");
        setTenant(result.tenant);
      } catch (loadError) {
        if (loadError instanceof Error && loadError.name !== "AbortError") {
          setError("Imeshindikana kupakia taarifa.");
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void loadTenant();
    return () => controller.abort();
  }, []);

  const data = useMemo(() => ({ tenant, loading, error }), [tenant, loading, error]);
  return (
    <TenantDataContext.Provider value={data}>
      <TenantShell name={name}>{children}</TenantShell>
    </TenantDataContext.Provider>
  );
}

function TenantShell({ name, children }: { name: string; children: React.ReactNode }) {
  const pathname = usePathname();
  const { locale, setLocale } = useUiPreferences();
  const language = locale === "en" ? "en" : "sw";
  const t = (key: CopyKey) => copy[language][key];
  const displayName = name || (language === "en" ? "Tenant" : "Mpangaji");
  const links: { href: string; key: CopyKey; icon: string }[] = [
    { href: "/tenant", key: "dashboard", icon: "▦" },
    { href: "/tenant/lease", key: "lease", icon: "⌂" },
    { href: "/tenant/payments", key: "payments", icon: "↗" },
    { href: "/tenant/profile", key: "profile", icon: "♙" },
  ];

  return (
    <div className="app-shell role-shell tenant-portal-shell">
      <aside className="sidebar compact-role-sidebar" aria-label={t("navLabel")}>
        <Link className="brand" href="/tenant">
          <span className="brand-mark" aria-hidden="true">M</span>
          <span><strong>Mpangaji<span>Link</span></strong><small>MPANGAJI</small></span>
        </Link>
        <span className="sidebar-label">{t("mainMenu")}</span>
        <nav className="main-nav tenant-main-nav" aria-label={t("navLabel")}>
          {links.map(({ href, key, icon }) => (
            <Link aria-current={pathname === href ? "page" : undefined} className={`nav-item${pathname === href ? " nav-active" : ""}`} href={href} key={href}>
              <span aria-hidden="true">{icon}</span><span>{t(key)}</span>
            </Link>
          ))}
        </nav>
        <div className="sidebar-help"><span className="help-orbit">i</span><strong>{t("support")}</strong><p>{t("supportText")}</p></div>
        <Link className="profile-card" href="/tenant/profile">
          <span className="avatar avatar-owner">{displayName.slice(0, 1)}</span>
          <span className="profile-copy"><strong>{displayName}</strong><small>{t("tenantProfile")}</small></span>
        </Link>
      </aside>
      <div className="main-area">
        <header className="topbar">
          <div className="breadcrumb"><strong>MpangajiLink</strong><span>›</span><span>{t(pathname === "/tenant/lease" ? "lease" : pathname === "/tenant/payments" ? "payments" : pathname === "/tenant/profile" ? "profile" : "dashboard")}</span></div>
          <div className="topbar-actions">
            <LanguageSwitcher label={t("language")} locale={language} setLocale={setLocale} />
            <button className="button button-outline" onClick={() => { void signOut({ callbackUrl: "/login" }); }} type="button">{t("logout")}</button>
          </div>
        </header>
        {children}
      </div>
    </div>
  );
}

export function LanguageSwitcher({
  label,
  locale,
  setLocale,
}: {
  label: string;
  locale: "sw" | "en";
  setLocale: (locale: "sw" | "en") => void;
}) {
  return (
    <label className="language-picker portal-language-picker">
      <span className="sr-only">{label}</span>
      <select aria-label={label} onChange={(event) => setLocale(event.target.value === "en" ? "en" : "sw")} value={locale}>
        <option value="sw">SW</option>
        <option value="en">EN</option>
      </select>
    </label>
  );
}

function useTenantPage(): {
  tenant: TenantInfo | null;
  loading: boolean;
  displayError: string;
  language: "sw" | "en";
  setLocale: (locale: AppLocale) => void;
  t: (key: CopyKey) => string;
} {
  const { tenant, loading, error } = useContext(TenantDataContext);
  const { locale, setLocale } = useUiPreferences();
  const language = locale === "en" ? "en" : "sw";
  const t = (key: CopyKey) => copy[language][key];
  const displayError = error === "Huna ruhusa ya kuona taarifa hizi."
    ? language === "en" ? "You are not authorized to view this information." : error
    : error === "Wasifu wa mpangaji haujapatikana."
      ? language === "en" ? "Tenant profile not found." : error
      : error === "Imeshindikana kusoma taarifa ya kitambulisho."
        ? language === "en" ? "Could not read the identity information." : error
        : error ? t("failed") : "";
  return { tenant, loading, displayError, language, setLocale, t };
}

function LoadingOrError() {
  const { tenant, loading, displayError, t } = useTenantPage();
  if (loading) return <main className="dashboard-content"><p className="auth-message">{t("loading")}</p></main>;
  if (displayError) return <main className="dashboard-content"><p aria-live="polite" className="auth-error">{displayError}</p></main>;
  if (!tenant) return <main className="dashboard-content"><p className="auth-error">{t("failed")}</p></main>;
  return null;
}

function formatCurrency(amount: number, language: "sw" | "en") {
  const locale = language === "en" ? "en-TZ" : "sw-TZ";
  return `TZS ${new Intl.NumberFormat(locale).format(amount)}`;
}

function formatDate(value: string, language: "sw" | "en", options?: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat(language === "en" ? "en-TZ" : "sw-TZ", options).format(new Date(value));
}

function paidForPeriod(lease: TenantLease, period: string) {
  return lease.payments
    .filter((payment) => monthKey(payment.period) === period)
    .reduce((sum, payment) => sum + payment.amount, 0);
}

function leaseContractBalance(lease: TenantLease) {
  const totalRent = getLeaseRentPeriods(lease.startDate, lease.endDate).length * lease.monthlyRent;
  const totalPaid = lease.payments.reduce((sum, payment) => sum + payment.amount, 0);
  return Math.max(0, totalRent - totalPaid);
}

function outstandingBalance(lease: TenantLease, now = new Date()) {
  return getLeaseRentPeriods(lease.startDate, lease.endDate)
    .filter(({ dueDate }) => dueDate <= now)
    .reduce((sum, period) => sum + Math.max(0, lease.monthlyRent - periodPaid(period, lease.payments)), 0);
}

function nextPaymentDate(lease: TenantLease) {
  const now = new Date();
  return getLeaseRentPeriods(lease.startDate, lease.endDate).find((period) => (
    period.dueDate >= now && periodPaid(period, lease.payments) < lease.monthlyRent
  ))?.dueDate;
}

function leaseStatusLabel(status: LeaseStatus, t: (key: CopyKey) => string) {
  if (status === "ENDED") return t("ended");
  if (status === "MOVED_OUT") return t("movedOut");
  return t("active");
}

export function TenantDashboard() {
  const { tenant, loading, displayError, language, t } = useTenantPage();
  if (loading || displayError || !tenant) return <LoadingOrError />;

  const lease = tenant.leases.find((item) => item.status === "ACTIVE");
  const due = lease ? outstandingBalance(lease) : 0;
  const contractBalance = lease ? leaseContractBalance(lease) : 0;
  const nextDue = lease ? nextPaymentDate(lease) : undefined;

  return (
    <main className="dashboard-content">
      <header className="welcome-row">
        <div><span className="eyebrow"><span className="live-dot" />MPANGAJILINK · {language === "en" ? "TENANT" : "MPANGAJI"}</span><h1>{language === "en" ? `Hello, ${tenant.name}` : `Habari, ${tenant.name}`}</h1><p>{language === "en" ? "Your property and rental summary." : "Muhtasari wa nyumba na upangaji wako."}</p></div>
      </header>
      {lease ? (
        <>
          <section aria-label={t("status")} className="stats-grid tenant-contract">
            <article className="stat-card tenant-stat">
              <span className="stat-heading">{t("status")}</span>
              <strong className="stat-value">{leaseStatusLabel(lease.status, t)}</strong>
              <small>{lease.room.building.name} · {t("room")} {lease.room.number}</small>
            </article>
            <article className="stat-card tenant-stat">
              <span className="stat-heading">{t("rentDue")}</span>
              <strong className="stat-value">{formatCurrency(due, language)}</strong>
              <small>{due > 0 ? t("due") : t("noOverdue")}</small>
            </article>
            <article className="stat-card tenant-stat">
              <span className="stat-heading">{t("contractBalance")}</span>
              <strong className="stat-value">{formatCurrency(contractBalance, language)}</strong>
              <small>{t("contractBalanceDescription")}</small>
            </article>
            <article className="stat-card tenant-stat">
              <span className="stat-heading">{t("nextPayment")}</span>
              <strong className="stat-value">{nextDue ? formatDate(nextDue.toISOString(), language) : t("noDueDate")}</strong>
              <small>{formatCurrency(lease.monthlyRent, language)} · {t("monthlyRent")} · {due > 0 ? t("due") : t("notDue")}</small>
            </article>
          </section>
          <section aria-labelledby="tenant-contract-summary" className="panel tenant-lease-summary">
            <div className="panel-heading"><div><h2 id="tenant-contract-summary">{t("leaseSummary")}</h2><p>{lease.room.building.name} · {lease.room.building.location}</p></div><Link className="button button-outline" href="/tenant/lease">{t("viewLease")}</Link></div>
            <div className="tenant-contract-details">
              <span>{t("room")} <strong>{lease.room.number}</strong></span>
              <span>{t("monthlyRent")} <strong>{formatCurrency(lease.monthlyRent, language)}</strong></span>
              <span>{t("startDate")} <strong>{formatDate(lease.startDate, language)}</strong></span>
              <span>{t("endDate")} <strong>{formatDate(lease.endDate, language)}</strong></span>
            </div>
          </section>
        </>
      ) : (
        <section className="panel tenant-empty"><h2>{t("noLease")}</h2><p>{t("noLeaseText")}</p></section>
      )}
    </main>
  );
}

export function TenantLeasePage() {
  const { tenant, loading, displayError, language, t } = useTenantPage();
  if (loading || displayError || !tenant) return <LoadingOrError />;
  const leases = [...tenant.leases].sort((a, b) => b.startDate.localeCompare(a.startDate));

  return (
    <main className="dashboard-content">
      <header className="welcome-row"><div><span className="eyebrow">{t("portal")}</span><h1>{t("pageLeaseTitle")}</h1><p>{t("pageLeaseDescription")}</p></div></header>
      {leases.length === 0 ? <section className="panel tenant-empty"><h2>{t("noLease")}</h2><p>{t("noLeaseHistory")}</p></section> : leases.map((lease) => (
        <section className="panel tenant-lease-panel" key={lease.id}>
          <div className="panel-heading">
            <div><h2>{lease.room.building.name} · {t("room")} {lease.room.number}</h2><p>{lease.room.building.location}</p></div>
            <span className={`status-pill ${lease.status === "ACTIVE" ? "pill-paid" : "pill-moved-out"}`}><i />{leaseStatusLabel(lease.status, t)}</span>
          </div>
          <div className="tenant-contract-details">
            <span>{t("monthlyRent")} <strong>{formatCurrency(lease.monthlyRent, language)}</strong></span>
            <span>{t("startDate")} <strong>{formatDate(lease.startDate, language)}</strong></span>
            <span>{t("endDate")} <strong>{formatDate(lease.endDate, language)}</strong></span>
            <span>{t("landlord")} <strong>{tenant.owner.name}</strong><small>{tenant.owner.email}</small></span>
          </div>
          <div className="tenant-contract-download">
            <span><strong>{t("contractNumber")}:</strong> ML-{lease.id.toUpperCase()}</span>
            <a className="button button-primary" href={`/api/tenant/leases/${encodeURIComponent(lease.id)}/contract?locale=${language}`}>{t("downloadContract")}</a>
            <small>{t("contractOnly")}</small>
          </div>
        </section>
      ))}
    </main>
  );
}

export function TenantPaymentsPage() {
  const { tenant, loading, displayError, language, t } = useTenantPage();
  if (loading || displayError || !tenant) return <LoadingOrError />;
  const receiptsById = new Map<string, {
    id: string;
    amount: number;
    method: string;
    paidAt: string;
    lease: TenantLease;
    allocations: TenantLease["payments"];
  }>();
  for (const lease of tenant.leases) {
    for (const payment of lease.payments) {
      const id = payment.receipt?.id ?? payment.id;
      const receipt = receiptsById.get(id);
      if (receipt) {
        receipt.allocations.push(payment);
      } else {
        receiptsById.set(id, {
          id,
          amount: payment.receipt?.amount ?? payment.amount,
          method: payment.method,
          paidAt: payment.paidAt,
          lease,
          allocations: [payment],
        });
      }
    }
  }
  const receipts = [...receiptsById.values()].sort((a, b) => b.paidAt.localeCompare(a.paidAt));
  const rentSchedule = tenant.leases.flatMap((lease) => getLeaseRentPeriods(lease.startDate, lease.endDate).map((period) => {
    const paid = periodPaid(period, lease.payments);
    const balance = Math.max(0, lease.monthlyRent - paid);
    const dueDate = period.dueDate;
    const status = balance === 0 ? t("paid") : paid > 0 ? t("partial") : dueDate <= new Date() ? t("due") : t("notDue");
    return { lease, period, paid, balance, status };
  })).sort((a, b) => b.period.dueDate.getTime() - a.period.dueDate.getTime());
  const contractBalance = tenant.leases.reduce((sum, lease) => sum + leaseContractBalance(lease), 0);
  const overdueBalance = tenant.leases.reduce((sum, lease) => sum + outstandingBalance(lease), 0);

  const methodLabels: Record<string, CopyKey> = {
    MPESA: "mpesa",
    MIXX_BY_YAS: "mixx",
    AIRTEL_MONEY: "airtel",
    BANK: "bank",
    CASH: "cash",
  };

  return (
    <main className="dashboard-content">
      <header className="welcome-row"><div><span className="eyebrow">{t("portal")}</span><h1>{t("pagePaymentsTitle")}</h1><p>{t("pagePaymentsDescription")}</p></div></header>
      <section className="stats-grid tenant-contract">
        <article className="stat-card tenant-stat"><span className="stat-heading">{t("contractBalance")}</span><strong className="stat-value">{formatCurrency(contractBalance, language)}</strong><small>{t("contractBalanceDescription")}</small></article>
        <article className="stat-card tenant-stat"><span className="stat-heading">{t("rentDue")}</span><strong className="stat-value">{formatCurrency(overdueBalance, language)}</strong><small>{t("overdueDescription")}</small></article>
      </section>
      <section className="panel tenant-payments">
        <div className="panel-heading"><div><h2>{t("pagePaymentsTitle")}</h2><p>{t("receiptSummary")}</p></div></div>
        {receipts.length === 0 ? <p className="auth-message">{t("noPayments")}</p> : (
          <div className="table-scroll"><table><thead><tr><th>{t("receiptNumber")}</th><th>{t("coveredPeriods")}</th><th>{t("amount")}</th><th>{t("method")}</th><th>{t("paymentDate")}</th><th>{t("paymentStatus")}</th><th>{t("balance")}</th><th>{t("downloadReceipt")}</th></tr></thead>
            <tbody>{receipts.map((receipt) => {
              const allocationsByPeriod = new Map(receipt.allocations.map((payment) => [monthKey(payment.period), payment]));
              const coveredPeriods = [...allocationsByPeriod.keys()].sort();
              const remaining = coveredPeriods.reduce((sum, period) => (
                sum + Math.max(0, receipt.lease.monthlyRent - paidForPeriod(receipt.lease, period))
              ), 0);
              const periodLabels = coveredPeriods.map((period) => formatDate(`${period}-01T00:00:00Z`, language, { month: "short", year: "numeric", timeZone: "UTC" })).join(", ");
              return (
                <tr key={receipt.id}>
                  <td>MLR-{receipt.id.toUpperCase()}</td>
                  <td>{periodLabels}</td>
                  <td>{formatCurrency(receipt.amount, language)}</td>
                  <td>{t(methodLabels[receipt.method] ?? "unknownMethod")}</td>
                  <td>{formatDate(receipt.paidAt, language)}</td>
                  <td><span className="status-pill pill-paid"><i />{t("recorded")}</span></td>
                  <td>{formatCurrency(remaining, language)}</td>
                  <td><a className="button button-outline" href={`/api/receipts/${encodeURIComponent(receipt.id)}?locale=${language}`}>{t("downloadReceipt")}</a></td>
                </tr>
              );
            })}</tbody>
          </table></div>
        )}
      </section>
      <section className="panel tenant-payments">
        <div className="panel-heading"><div><h2>{t("rentSchedule")}</h2><p>{t("overdueDescription")}</p></div></div>
        {rentSchedule.length === 0 ? <p className="auth-message">{t("noLeaseHistory")}</p> : (
          <div className="table-scroll"><table><thead><tr><th>{t("period")}</th><th>{t("room")} / {t("property")}</th><th>{t("rentDueAmount")}</th><th>{t("paidAmount")}</th><th>{t("balance")}</th><th>{t("periodStatus")}</th></tr></thead>
            <tbody>{rentSchedule.map(({ lease, period, paid, balance, status }) => (
              <tr key={`${lease.id}-${period.key}`}>
                <td>{formatDate(period.dueDate.toISOString(), language, { month: "long", year: "numeric" })}<small className="table-subtext">{formatDate(period.dueDate.toISOString(), language)}</small></td>
                <td>{lease.room.number} · {lease.room.building.name}</td>
                <td>{formatCurrency(lease.monthlyRent, language)}</td>
                <td>{formatCurrency(paid, language)}</td>
                <td>{formatCurrency(balance, language)}</td>
                <td><span className={`status-pill ${balance === 0 ? "pill-paid" : status === t("due") ? "pill-overdue" : "pill-soon"}`}><i />{status}</span></td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </section>
    </main>
  );
}

export function TenantProfilePage() {
  const { tenant, loading, displayError, language, setLocale, t } = useTenantPage();
  if (loading || displayError || !tenant) return <LoadingOrError />;

  return (
    <main className="dashboard-content">
      <header className="welcome-row"><div><span className="eyebrow">{t("portal")}</span><h1>{t("pageProfileTitle")}</h1><p>{t("pageProfileDescription")}</p></div></header>
      <section className="panel tenant-profile-panel">
        <div className="tenant-profile-fields">
          <div><span>{t("fullName")}</span><strong>{tenant.name}</strong></div>
          <div><span>{t("phone")}</span><strong>{tenant.phone}</strong></div>
          <div><span>{t("email")}</span><strong>{tenant.accountEmail || tenant.email || "—"}</strong></div>
        </div>
        <div className="tenant-language-setting"><div><strong>{t("languagePreference")}</strong><small>{language === "en" ? "Choose your portal language." : "Chagua lugha ya kutumia kwenye mfumo."}</small></div>
          <LanguageSwitcher label={t("language")} locale={language} setLocale={setLocale} />
        </div>
      </section>
    </main>
  );
}
