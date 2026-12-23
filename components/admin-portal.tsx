"use client";

import { AdminUserDirectory } from "@/components/admin-user-directory";
import { useUiPreferences } from "@/app/providers";
import { signOut } from "next-auth/react";

type AdminStats = {
  users: number;
  landlords: number;
  tenants: number;
  buildings: number;
  rooms: number;
  leases: number;
  paymentCount: number;
  paymentAmount: number;
};

const text = {
  sw: {
    navLabel: "Menyu ya msimamizi",
    mainMenu: "MENYU KUU",
    dashboard: "Dashibodi ya mfumo",
    users: "Watumiaji",
    safeManagement: "Usimamizi salama",
    safeManagementText: "Badilisha majukumu na hali za akaunti kwa uangalifu.",
    adminProfile: "Wasifu wa msimamizi",
    language: "Lugha",
    logout: "Toka",
    eyebrow: "MPANGAJILINK · ADMIN",
    title: "Dashibodi ya mfumo",
    description: "Takwimu za jumla na usimamizi wa akaunti.",
    allUsers: "Watumiaji wote",
    landlords: "Wamiliki wa nyumba",
    tenants: "Wapangaji",
    buildings: "Majengo",
    rooms: "Vyumba",
    leases: "Mikataba hai",
    payments: "Malipo yaliyorekodiwa",
    amount: "Jumla ya malipo",
  },
  en: {
    navLabel: "Administrator navigation",
    mainMenu: "MAIN MENU",
    dashboard: "System dashboard",
    users: "Users",
    safeManagement: "Secure administration",
    safeManagementText: "Change roles and account status carefully.",
    adminProfile: "Administrator profile",
    language: "Language",
    logout: "Sign out",
    eyebrow: "MPANGAJILINK · ADMIN",
    title: "System dashboard",
    description: "System-wide metrics and account management.",
    allUsers: "All users",
    landlords: "Landlords",
    tenants: "Tenants",
    buildings: "Properties",
    rooms: "Rooms",
    leases: "Active leases",
    payments: "Recorded payments",
    amount: "Total payments",
  },
} as const;

export function AdminPortal({ name, stats }: { name: string; stats: AdminStats }) {
  const { locale, setLocale } = useUiPreferences();
  const language = locale === "en" ? "en" : "sw";
  const copy = text[language];
  const displayName = name || (language === "en" ? "Administrator" : "Msimamizi");
  const numberLocale = language === "en" ? "en-TZ" : "sw-TZ";
  const values: [string, string][] = [
    [copy.allUsers, stats.users.toLocaleString(numberLocale)],
    [copy.landlords, stats.landlords.toLocaleString(numberLocale)],
    [copy.tenants, stats.tenants.toLocaleString(numberLocale)],
    [copy.buildings, stats.buildings.toLocaleString(numberLocale)],
    [copy.rooms, stats.rooms.toLocaleString(numberLocale)],
    [copy.leases, stats.leases.toLocaleString(numberLocale)],
    [copy.payments, stats.paymentCount.toLocaleString(numberLocale)],
    [copy.amount, `TZS ${new Intl.NumberFormat(numberLocale).format(stats.paymentAmount)}`],
  ];

  return (
    <div className="app-shell role-shell admin-portal-shell">
      <aside className="sidebar compact-role-sidebar" aria-label={copy.navLabel}>
        <a className="brand" href="/admin">
          <span className="brand-mark" aria-hidden="true">M</span>
          <span><strong>Mpangaji<span>Link</span></strong><small>ADMIN</small></span>
        </a>
        <span className="sidebar-label">{copy.mainMenu}</span>
        <nav className="main-nav" aria-label={copy.navLabel}>
          <a className="nav-item nav-active" href="/admin"><span aria-hidden="true">▦</span><span>{copy.dashboard}</span></a>
          <a className="nav-item" href="#users"><span aria-hidden="true">♙</span><span>{copy.users}</span></a>
        </nav>
        <div className="sidebar-help"><span className="help-orbit">i</span><strong>{copy.safeManagement}</strong><p>{copy.safeManagementText}</p></div>
        <a className="profile-card" href="/profile"><span className="avatar avatar-owner">{displayName.slice(0, 1)}</span><span className="profile-copy"><strong>{displayName}</strong><small>{copy.adminProfile}</small></span></a>
      </aside>
      <div className="main-area">
        <header className="topbar">
          <div className="breadcrumb"><strong>MpangajiLink</strong><span>›</span><span>{copy.dashboard}</span></div>
          <div className="topbar-actions">
            <label className="language-picker portal-language-picker">
              <span className="sr-only">{copy.language}</span>
              <select aria-label={copy.language} onChange={(event) => setLocale(event.target.value === "en" ? "en" : "sw")} value={language}>
                <option value="sw">SW</option>
                <option value="en">EN</option>
              </select>
            </label>
            <button className="button button-outline" onClick={() => { void signOut({ callbackUrl: "/login" }); }} type="button">{copy.logout}</button>
          </div>
        </header>
        <main className="dashboard-content">
          <header className="welcome-row">
            <div><span className="eyebrow"><span className="live-dot" />{copy.eyebrow}</span><h1>{copy.title}</h1><p>{copy.description}</p></div>
          </header>
          <section aria-label={copy.title} className="stats-grid admin-stats">
            {values.map(([label, value]) => <article className="stat-card admin-stat" key={label}><span className="stat-heading">{label}</span><strong className="stat-value">{value}</strong></article>)}
          </section>
          <AdminUserDirectory />
        </main>
      </div>
    </div>
  );
}
