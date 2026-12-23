"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { signOut } from "next-auth/react";
import { AppLocale, useUiPreferences } from "@/app/providers";
import { ProfileForm } from "@/components/profile-form";
import { getLeaseRentPeriods, monthKey, periodPaid } from "@/lib/rent-periods";

type PaymentStatus = "Imelipwa" | "Inadaiwa" | "Inakaribia";
type ViewName = "Muhtasari" | "Majengo" | "Wapangaji" | "Malipo" | "Ukumbusho";
type TenantListView = "current" | "former";
type RoomFilter = "Vyote" | "Wazi" | "Kina Mpangaji";
type RoomStatus = "Wazi" | "Kina Mpangaji" | "Matengenezo";
type ToastStatus = "success" | "error" | "notice";
type Room = { id?: string; number: string; status: RoomStatus; rent: number };
type Building = { id: string | number; name: string; location: string; rent: number; rooms: Room[] };
type Transaction = { id: string | number; leaseId?: string; receiptId?: string | null; period: string; tenantName: string; room: string; amount: number; method: string; reference: string; paidAt: string; date: string; status: "Imerekodiwa" | "Inadaiwa" };
type Tenant = {
  id: string | number;
  leaseId?: string;
  roomId?: string;
  name: string;
  initials: string;
  phone: string;
  room: string;
  building: string;
  rent: number;
  expectedTotal: number;
  paidTotal: number;
  balance: number;
  balanceToDate: number;
  paidPercent: number;
  monthlyPaid: number;
  paidMonths: number;
  leaseMonths: number;
  leaseActive: boolean;
  leaseCoversPeriod: boolean;
  leaseHasStarted: boolean;
  billingPeriodDue: boolean;
  leaseStatus: "ACTIVE" | "ENDED" | "MOVED_OUT";
  movedOut: boolean;
  moveOutDate?: string;
  moveOutReason?: string;
  due: string;
  status: PaymentStatus;
  color: string;
  email?: string;
  identityNumber?: string;
  guarantorName?: string;
  guarantorPhone?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  leaseStart?: string;
  leaseEnd?: string;
  rentPeriods: { key: string; dueDate: string }[];
  paidByPeriod: Record<string, number>;
  paymentMethod?: string;
  paymentReference?: string;
  paymentDate?: string;
};

type ApiBuilding = {
  id: string;
  name: string;
  location: string;
  rent: number;
  rooms: { id: string; number: string; rent: number; status: "VACANT" | "OCCUPIED" | "MAINTENANCE" }[];
};

type ApiTenant = {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  guarantorName: string;
  guarantorPhone: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
  leases: {
    id: string;
    startDate: string;
    endDate: string;
    monthlyRent: number;
    status: "ACTIVE" | "ENDED" | "MOVED_OUT";
    moveOutDate: string | null;
    moveOutReason: string | null;
    room: { id: string; number: string; building: { id: string; name: string } };
  }[];
};

type ApiPayment = {
  id: string;
  leaseId: string;
  receiptId: string | null;
  period: string;
  amount: number;
  method: string;
  reference: string | null;
  paidAt: string;
  receipt: { id: string; amount: number } | null;
  lease: { tenant: { name: string }; room: { number: string } };
};
type InviteRoom = { roomId: string; roomNumber: string; buildingName: string; rent: number };

function DashboardSkeleton() {
  const { t } = useUiPreferences();
  return (
    <div aria-label={t("Inapakia taarifa za dashibodi")} className="dashboard-skeleton" role="status">
      <div className="skeleton-header"><span /><span /></div>
      <div className="skeleton-stats">{[1, 2, 3, 4].map((item) => <span key={item} />)}</div>
      <div className="skeleton-panel">
        <span className="skeleton-title" />
        {[1, 2, 3, 4, 5].map((item) => <span className="skeleton-row" key={item} />)}
      </div>
    </div>
  );
}

function TablePagination({
  page,
  pageSize,
  total,
  onPageChange,
  t,
}: {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
  t: (key: string) => string;
}) {
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  if (pageCount <= 1) return null;
  return (
    <div className="table-pagination">
      <button className="button button-quiet" disabled={page <= 0} onClick={() => onPageChange(page - 1)} type="button">{t("Iliyotangulia")}</button>
      <span>{t("Ukurasa")} {page + 1} {t("kati ya")} {pageCount}</span>
      <button className="button button-quiet" disabled={page + 1 >= pageCount} onClick={() => onPageChange(page + 1)} type="button">{t("Inayofuata")}</button>
    </div>
  );
}

function SupportModal({ ownerName, onClose }: { ownerName: string; onClose: () => void }) {
  const { t } = useUiPreferences();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  async function submitMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    const formData = new FormData(event.currentTarget);

    try {
      await apiRequest("/api/support", {
        method: "POST",
        body: JSON.stringify({
          subject: String(formData.get("subject")),
          message: String(formData.get("message")),
        }),
      });
      setSent(true);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Imeshindikana kutuma ujumbe.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section aria-labelledby="support-modal-title" aria-modal="true" className="modal-card" role="dialog">
        <div className="modal-heading">
          <div><span className="eyebrow">{t("MSAADA WA MPANGAJILINK")}</span><h2 id="support-modal-title">{t("Wasiliana nasi")}</h2></div>
          <button aria-label={t("Funga dirisha")} className="icon-button" onClick={onClose} type="button"><Icon name="close" /></button>
        </div>
        <div className="support-contact-card">
          <div className="support-contact-info">
            <span className="support-contact-label">ICT SUPPORT</span>
            <strong>AMON MAGANYA</strong>
            <a href="tel:+255768940971">0768940971</a>
          </div>
          <div className="support-contact-actions">
            <a aria-label="Piga simu ICT Support AMON MAGANYA" className="button button-outline" href="tel:+255768940971">Piga simu</a>
            <a aria-label="Fungua WhatsApp ya ICT Support AMON MAGANYA" className="button button-primary" href="https://wa.me/255768940971" rel="noopener noreferrer" target="_blank">WhatsApp</a>
          </div>
        </div>
        {sent ? (
          <div className="tenant-form">
            <p aria-live="polite" className="support-success">Asante {ownerName}. Ujumbe wako umetumwa kwa timu ya msaada.</p>
            <div className="modal-actions"><button className="button button-primary" onClick={onClose} type="button">Funga</button></div>
          </div>
        ) : (
          <form className="tenant-form" onSubmit={submitMessage}>
            <p className="form-note">Tuma swali au maoni kwa timu ya msaada. Tutawasiliana nawe kupitia email ya akaunti yako.</p>
            <label>{t("Mada")}<input autoComplete="off" maxLength={120} name="subject" required /></label>
            <label>{t("Ujumbe")}<textarea maxLength={5000} name="message" required rows={5} /></label>
            {error && <p aria-live="polite" className="support-error">{error}</p>}
            <div className="modal-actions">
              <button className="button button-quiet" onClick={onClose} type="button">{t("Ghairi")}</button>
              <button className="button button-primary" disabled={submitting} type="submit">{submitting ? "Inatuma..." : t("Tuma ujumbe")}</button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}

const roomStatusFromApi: Record<ApiBuilding["rooms"][number]["status"], RoomStatus> = {
  VACANT: "Wazi",
  OCCUPIED: "Kina Mpangaji",
  MAINTENANCE: "Matengenezo",
};

const paymentMethodToApi: Record<string, string> = {
  "M-Pesa": "MPESA",
  "Mixx by Yas": "MIXX_BY_YAS",
  "Airtel Money": "AIRTEL_MONEY",
  Benki: "BANK",
  "Taslimu (Cash)": "CASH",
};

async function apiRequest<T>(url: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    const method = init?.method?.toUpperCase() ?? "GET";
    response = await fetch(url, {
      ...init,
      signal: init?.signal ?? (method === "GET" ? AbortSignal.timeout(10000) : undefined),
      headers: { "Content-Type": "application/json", ...init?.headers },
    });
  } catch (error) {
    if (error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError")) {
      throw new Error("Ombi limechelewa kujibu. Jaribu tena baada ya muda mfupi.");
    }
    if (error instanceof TypeError) {
      throw new Error("Imeshindikana kuwasiliana na seva. Kagua muunganisho wako kisha ujaribu tena.");
    }
    throw error;
  }
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(result.error || "Ombi halikufanikiwa. Jaribu tena.");
  }
  return result as T;
}

function mapBuilding(building: ApiBuilding): Building {
  return {
    ...building,
    rooms: building.rooms.map((room) => ({
      ...room,
      status: roomStatusFromApi[room.status],
    })),
  };
}

function periodForDate(value: string | Date) {
  const date = value instanceof Date ? value : new Date(value);
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

function billingRangeLabel(transaction: Transaction, allTransactions: Transaction[], locale: AppLocale, dateLocale: Record<AppLocale, string>) {
  const related = allTransactions.filter((item) =>
    transaction.receiptId
      ? item.receiptId === transaction.receiptId
      : item.id === transaction.id || (
        item.leaseId === transaction.leaseId
        && item.paidAt === transaction.paidAt
        && item.method === transaction.method
        && item.reference === transaction.reference
      )
  );
  const periods = related.map((item) => item.period).sort();
  if (periods.length <= 1) {
    return new Intl.DateTimeFormat(dateLocale[locale], { month: "long", year: "numeric" }).format(new Date(`${transaction.period}-01T00:00:00`));
  }
  const start = periods[0];
  const end = periods[periods.length - 1];
  const format = (period: string) => new Intl.DateTimeFormat(dateLocale[locale], { month: "long", year: "numeric" }).format(new Date(`${period}-01T00:00:00`));
  return `${format(start)} – ${format(end)}`;
}

function paidMonthsLabel(tenant: Tenant, t: (key: string) => string) {
  if (tenant.balance <= 0 || tenant.paidMonths >= tenant.leaseMonths) return t("Amekamilisha kodi yote");
  if (tenant.paidMonths <= 0) return t("Bado hajaanza kulipa");
  return `${t("Amelipa mwezi")} ${tenant.paidMonths} ${t("kati ya")} ${tenant.leaseMonths}`;
}

function tenantPeriodStatusText(tenant: Tenant, t: (key: string) => string) {
  if (!tenant.leaseHasStarted) return `${t("Mkataba utaanza")}: ${tenant.leaseStart}`;
  if (!tenant.billingPeriodDue) return t("Tarehe ya malipo haijafika");
  if (tenant.monthlyPaid >= tenant.rent) return t("Wamelipa");
  if (tenant.monthlyPaid > 0) return t("Malipo ya sehemu");
  return t("Hajalipa mwezi huu");
}

function tenantPeriodStatusClass(tenant: Tenant) {
  if (!tenant.billingPeriodDue) return "pill-soon";
  if (tenant.monthlyPaid >= tenant.rent) return "pill-paid";
  return tenant.monthlyPaid > 0 ? "pill-soon" : "pill-overdue";
}

function greetingKeyForHour(hour: number) {
  if (hour < 12) return "Habari za asubuhi,";
  if (hour < 17) return "Habari za mchana,";
  return "Habari za jioni,";
}

function mapTenant(tenant: ApiTenant, paymentsByLease: ReadonlyMap<string, Transaction[]>, selectedPeriod: string): Tenant | null {
  const matchingLease = tenant.leases.find((candidate) => {
    return getLeaseRentPeriods(candidate.startDate, candidate.endDate).some((period) => period.key === selectedPeriod);
  });
  const lease = matchingLease ?? tenant.leases[0];
  if (!lease) return null;
  const rentPeriods = getLeaseRentPeriods(lease.startDate, lease.endDate);
  const leaseCoversPeriod = matchingLease !== undefined;
  const nameParts = tenant.name.trim().split(/\s+/);
  const initials = nameParts.slice(0, 2).map((part) => part[0] ?? "").join("").toLocaleUpperCase("sw");
  const endDate = new Date(lease.endDate);
  const leasePayments = paymentsByLease.get(lease.id) ?? [];
  const expectedTotal = lease.monthlyRent * rentPeriods.length;
  const paidTotal = leasePayments.reduce((total, payment) => total + payment.amount, 0);
  const monthlyPaid = leaseCoversPeriod
    ? leasePayments
      .filter((payment) => payment.period === selectedPeriod)
      .reduce((total, payment) => total + payment.amount, 0)
    : 0;
  const balance = Math.max(0, expectedTotal - paidTotal);
  const leaseMonths = rentPeriods.length;
  const [selectedYear, selectedMonth] = selectedPeriod.split("-").map(Number);
  const selectedCutoff = selectedPeriod < periodForDate(new Date())
    ? new Date(Date.UTC(selectedYear, selectedMonth, 0, 23, 59, 59, 999))
    : new Date();
  const dueThroughPeriods = rentPeriods.filter((period) => period.dueDate <= selectedCutoff);
  const balanceToDate = dueThroughPeriods.reduce((total, period) => (
    total + Math.max(0, lease.monthlyRent - periodPaid(period, leasePayments))
  ), 0);
  const paidByPeriod = Object.fromEntries(rentPeriods.map((period) => [
    period.key,
    periodPaid(period, leasePayments),
  ]));
  const paidMonths = rentPeriods.filter((period) => periodPaid(period, leasePayments) >= lease.monthlyRent).length;
  const paidPercent = expectedTotal > 0 ? Math.min(100, (paidTotal / expectedTotal) * 100) : 0;
  const selectedMonthStart = new Date(`${selectedPeriod}-01T00:00:00Z`);
  const daysUntilEnd = Math.ceil((endDate.getTime() - selectedMonthStart.getTime()) / 86400000);
  const leaseHasStarted = selectedPeriod >= periodForDate(lease.startDate);
  const billingPeriodDue = rentPeriods.some((period) => period.key === selectedPeriod && period.dueDate <= selectedCutoff);
  const status: PaymentStatus = !leaseHasStarted
    ? "Inakaribia"
    : leaseCoversPeriod && monthlyPaid >= lease.monthlyRent
      ? "Imelipwa"
      : !billingPeriodDue
        ? "Inakaribia"
      : leaseCoversPeriod && daysUntilEnd >= 0 && daysUntilEnd <= 30
        ? "Inakaribia"
        : "Inadaiwa";

  return {
    id: tenant.id,
    leaseId: lease.id,
    roomId: lease.room.id,
    name: tenant.name,
    initials,
    phone: tenant.phone,
    email: tenant.email ?? undefined,
    guarantorName: tenant.guarantorName,
    guarantorPhone: tenant.guarantorPhone,
    emergencyContactName: tenant.emergencyContactName,
    emergencyContactPhone: tenant.emergencyContactPhone,
    room: lease.room.number,
    building: lease.room.building.name,
    rent: lease.monthlyRent,
    expectedTotal,
    paidTotal,
    balance,
    balanceToDate,
    paidPercent,
    paidMonths,
    leaseMonths,
    monthlyPaid,
    leaseActive: lease.status === "ACTIVE" && leaseCoversPeriod,
    leaseCoversPeriod,
    leaseHasStarted,
    billingPeriodDue,
    leaseStatus: lease.status,
    movedOut: lease.status === "MOVED_OUT",
    moveOutDate: lease.moveOutDate?.slice(0, 10),
    moveOutReason: lease.moveOutReason ?? undefined,
    leaseStart: lease.startDate.slice(0, 10),
    leaseEnd: lease.endDate.slice(0, 10),
    rentPeriods: rentPeriods.map((period) => ({ key: period.key, dueDate: period.dueDate.toISOString() })),
    paidByPeriod,
    due: endDate.toLocaleDateString("sw-TZ", { day: "2-digit", month: "short", year: "numeric" }),
    status,
    color: "mint",
  };
}

const navItems = [
  { label: "Muhtasari" as ViewName, icon: "grid" },
  { label: "Majengo" as ViewName, icon: "building" },
  { label: "Wapangaji" as ViewName, icon: "users" },
  { label: "Malipo" as ViewName, icon: "wallet" },
  { label: "Ukumbusho" as ViewName, icon: "bell" },
];

function Icon({
  name,
  size = 20,
}: {
  name: string;
  size?: number;
}) {
  const common = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true as const,
  };

  const paths: Record<string, React.ReactNode> = {
    grid: (
      <>
        <rect x="3" y="3" width="7" height="7" rx="1.5" />
        <rect x="14" y="3" width="7" height="7" rx="1.5" />
        <rect x="3" y="14" width="7" height="7" rx="1.5" />
        <rect x="14" y="14" width="7" height="7" rx="1.5" />
      </>
    ),
    building: (
      <>
        <path d="M3 21h18M5 21V5l7-3 7 3v16M9 9h.01M15 9h.01M9 13h.01M15 13h.01M10 21v-4h4v4" />
      </>
    ),
    users: (
      <>
        <path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM20 8v6M23 11h-6" />
      </>
    ),
    wallet: (
      <>
        <rect x="3" y="5" width="18" height="15" rx="2" />
        <path d="M3 9h18M16 14h2M7 5V3h11" />
      </>
    ),
    bell: (
      <>
        <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" />
      </>
    ),
    search: (
      <>
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-4-4" />
      </>
    ),
    plus: <path d="M12 5v14M5 12h14" />,
    arrow: <path d="M5 12h14m-6-6 6 6-6 6" />,
    chevron: <path d="m9 18 6-6-6-6" />,
    dots: (
      <>
        <circle cx="5" cy="12" r="1" />
        <circle cx="12" cy="12" r="1" />
        <circle cx="19" cy="12" r="1" />
      </>
    ),
    "more-vertical": (
      <>
        <circle cx="12" cy="5" r="1" />
        <circle cx="12" cy="12" r="1" />
        <circle cx="12" cy="19" r="1" />
      </>
    ),
    edit: <><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z" /></>,
    trash: <><path d="M3 6h18M8 6V4h8v2m3 0-1 14H6L5 6m4 4v6m6-6v6" /></>,
    calendar: (
      <>
        <rect x="3" y="5" width="18" height="16" rx="2" />
        <path d="M16 3v4M8 3v4M3 10h18" />
      </>
    ),
    close: <path d="m18 6-12 12M6 6l12 12" />,
    check: <path d="m5 12 4 4L19 6" />,
    menu: <path d="M4 6h16M4 12h16M4 18h16" />,
    sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" /></>,
    moon: <path d="M20.9 13A9 9 0 0 1 11 3.1 9 9 0 1 0 20.9 13Z" />,
  };

  return <svg {...common}>{paths[name] ?? paths.grid}</svg>;
}

function formatCurrency(value: number) {
  return `TZS ${new Intl.NumberFormat("en-TZ").format(value)}`;
}

function Modal({
  onClose,
  onSubmit,
  buildings,
}: {
  onClose: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  buildings: Building[];
}) {
  const { t } = useUiPreferences();
  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <section
        aria-labelledby="modal-title"
        aria-modal="true"
        className="modal-card"
        onMouseDown={(event) => event.stopPropagation()}
        role="dialog"
      >
        <div className="modal-heading">
          <div>
            <span className="eyebrow">{t("Wapangaji")}</span>
            <h2 id="modal-title">{t("Ongeza mpangaji")}</h2>
          </div>
          <button aria-label={t("Funga dirisha")} className="icon-button" onClick={onClose} type="button">
            <Icon name="close" />
          </button>
        </div>
        <form className="tenant-form" onSubmit={onSubmit}>
          <label>
            {t("Jina kamili")}
            <input autoFocus name="name" placeholder="Mf. Amina Juma" required />
          </label>
          <label>
            {t("Namba ya simu")}
            <input name="phone" placeholder="07XX XXX XXX" required />
          </label>
          <label>
            {t("Barua pepe")}
            <input name="email" placeholder="amina@example.com" type="email" />
          </label>
          <label>
            NIDA / namba ya kitambulisho
            <input name="identityNumber" placeholder="Namba ya kitambulisho" required />
          </label>
          <div className="form-section-label">{t("Taarifa za mdhamini")}</div>
          <div className="form-row">
            <label>
              {t("Jina la mdhamini")}
              <input name="guarantorName" placeholder="Jina kamili" required />
            </label>
            <label>
              {t("Simu ya mdhamini")}
              <input name="guarantorPhone" placeholder="07XX XXX XXX" required />
            </label>
          </div>
          <div className="form-section-label">{t("Mtu wa dharura")}</div>
          <div className="form-row">
            <label>
              Jina la mtu wa dharura
              <input name="emergencyContactName" placeholder="Jina kamili" required />
            </label>
            <label>
              Simu ya dharura
              <input name="emergencyContactPhone" placeholder="07XX XXX XXX" required />
            </label>
          </div>
          <div className="form-row">
            <label>
              {t("Chagua chumba")}
              <select defaultValue="" name="roomId" required>
                <option disabled value="">{t("Chagua chumba")}</option>
                {buildings.flatMap((building) => building.rooms
                  .filter((room) => room.status === "Wazi" && room.id)
                  .map((room) => (
                    <option key={room.id} value={room.id}>{building.name} · {room.number}</option>
                  )))}
              </select>
            </label>
            <label>
              {t("Kodi kwa mwezi (TZS)")}
              <input min="1" name="rent" placeholder="450000" required type="number" />
            </label>
          </div>
          <div className="form-row">
            <label>
              {t("Tarehe ya kuanza kodi")}
              <input name="leaseStart" required type="date" />
            </label>
            <label>
              {t("Tarehe ya kuisha kodi")}
              <input name="leaseEnd" required type="date" />
            </label>
          </div>
          <div className="modal-actions">
            <button className="button button-quiet" onClick={onClose} type="button">
              {t("Ghairi")}
            </button>
            <button className="button button-primary" type="submit">
              <Icon name="plus" size={17} /> {t("Ongeza mpangaji")}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

function previewRentAllocation(
  periods: Tenant["rentPeriods"],
  paidByPeriod: Record<string, number>,
  monthlyRent: number,
  firstPeriod: string,
  amount: number,
) {
  let remaining = Number.isFinite(amount) && amount > 0 ? amount : 0;
  const startIndex = periods.findIndex((period) => period.key === firstPeriod);
  if (startIndex < 0) return [];
  const result: { key: string; amount: number }[] = [];

  for (const period of periods.slice(startIndex)) {
    if (remaining <= 0) break;
    const balance = Math.max(0, monthlyRent - (paidByPeriod[period.key] ?? 0));
    const allocated = Math.min(balance, remaining);
    if (allocated > 0) result.push({ key: period.key, amount: allocated });
    remaining -= allocated;
  }
  return result;
}

function PaymentModal({
  tenant,
  onClose,
  onSubmit,
}: {
  tenant: Tenant;
  onClose: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  const { t, locale } = useUiPreferences();
  const paymentDateLocale: Record<AppLocale, string> = {
    sw: "sw-TZ", en: "en-TZ", fr: "fr-FR", ru: "ru-RU", zh: "zh-CN", it: "it-IT",
  };
  const firstUnpaid = tenant.rentPeriods.find((period) => (tenant.paidByPeriod[period.key] ?? 0) < tenant.rent);
  const [billingPeriod, setBillingPeriod] = useState(firstUnpaid?.key ?? "");
  const firstPeriodBalance = firstUnpaid ? Math.max(0, tenant.rent - (tenant.paidByPeriod[firstUnpaid.key] ?? 0)) : 0;
  const [amount, setAmount] = useState(String(firstPeriodBalance));
  const selectedIndex = tenant.rentPeriods.findIndex((period) => period.key === billingPeriod);
  const availableBalance = tenant.rentPeriods.slice(Math.max(0, selectedIndex)).reduce((total, period) => (
    total + Math.max(0, tenant.rent - (tenant.paidByPeriod[period.key] ?? 0))
  ), 0);
  const allocation = previewRentAllocation(tenant.rentPeriods, tenant.paidByPeriod, tenant.rent, billingPeriod, Number(amount));

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <section
        aria-labelledby="payment-modal-title"
        aria-modal="true"
        className="modal-card"
        onMouseDown={(event) => event.stopPropagation()}
        role="dialog"
      >
        <div className="modal-heading">
          <div>
            <span className="eyebrow">{t("Malipo ya mwezi")}</span>
            <h2 id="payment-modal-title">{t("Rekodi malipo")}</h2>
          </div>
          <button aria-label={t("Funga dirisha")} className="icon-button" onClick={onClose} type="button">
            <Icon name="close" />
          </button>
        </div>
        <form className="tenant-form" onSubmit={onSubmit}>
          <div className="payment-tenant">
            <span className="avatar avatar-mint">{tenant.initials}</span>
            <span><strong>{tenant.name}</strong><small>Chumba {tenant.room} · {tenant.building}</small></span>
            <strong className="payment-amount">Salio {formatCurrency(tenant.balance)}</strong>
          </div>
          <label>
            {t("Mwezi wa kuanzia")}
            <select
              name="billingPeriod"
              onChange={(event) => {
                const nextPeriod = event.target.value;
                setBillingPeriod(nextPeriod);
                const nextIndex = tenant.rentPeriods.findIndex((period) => period.key === nextPeriod);
                const nextBalance = tenant.rentPeriods.slice(Math.max(0, nextIndex)).reduce((total, period) => (
                  total + Math.max(0, tenant.rent - (tenant.paidByPeriod[period.key] ?? 0))
                ), 0);
                setAmount(String(Math.min(Number(amount), nextBalance)));
              }}
              required
              value={billingPeriod}
            >
              {tenant.rentPeriods.map((period) => {
                const balance = Math.max(0, tenant.rent - (tenant.paidByPeriod[period.key] ?? 0));
                return (
                  <option disabled={balance === 0} key={period.key} value={period.key}>
                    {new Intl.DateTimeFormat(paymentDateLocale[locale], { month: "long", year: "numeric" }).format(new Date(period.dueDate))}
                    {balance === 0 ? ` · ${t("Imelipwa")}` : ` · ${t("Salio")}: ${formatCurrency(balance)}`}
                  </option>
                );
              })}
            </select>
          </label>
          <label>
            {t("Njia ya malipo")}
            <select defaultValue="" name="paymentMethod" required>
              <option disabled value="">{t("Chagua njia ya malipo")}</option>
              <option>M-Pesa</option>
              <option>Mixx by Yas</option>
              <option>Airtel Money</option>
              <option>Benki</option>
              <option>Taslimu (Cash)</option>
            </select>
          </label>
          <label>
            Namba ya muamala (si lazima)
            <input name="paymentReference" placeholder="Mf. QXY123ABC" />
          </label>
          <label>
            {t("Kiasi cha malipo (TZS)")}
            <input className="payment-amount-input" max={availableBalance} min="1" name="amountPaid" onChange={(event) => setAmount(event.target.value)} required type="number" value={amount} />
          </label>
          <label>
            {t("Tarehe ya malipo")}
            <input defaultValue={new Date().toISOString().slice(0, 10)} name="paymentDate" required type="date" />
          </label>
          <div className="form-note">
            <strong>{t("Mgao wa malipo")}:</strong>{" "}
            {allocation.length > 0
              ? allocation.map((item) => `${new Intl.DateTimeFormat(paymentDateLocale[locale], { month: "short", year: "numeric" }).format(new Date(`${item.key}-01T00:00:00Z`))} ${formatCurrency(item.amount)}`).join(" · ")
              : t("Ingiza kiasi ili kuona mgao wa miezi.")}
            <br />{t("Salio la mkataba")}: {formatCurrency(tenant.balance)} · {t("Salio kuanzia mwezi huu")}: {formatCurrency(availableBalance)}
            <br />{t("Stakabadhi moja itatolewa kwa kiasi chote kilichorekodiwa.")}
            <br />{t("Thibitisha kuwa umepokea malipo kabla ya kuyarekodi.")}
          </div>
          <div className="modal-actions">
            <button className="button button-quiet" onClick={onClose} type="button">
              {t("Ghairi")}
            </button>
            <button className="button button-primary" type="submit">
              <Icon name="check" size={17} /> {t("Rekodi malipo")}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

function BuildingModal({ onClose, onSubmit }: { onClose: () => void; onSubmit: (event: FormEvent<HTMLFormElement>) => void }) {
  const { t } = useUiPreferences();
  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <section aria-labelledby="building-modal-title" aria-modal="true" className="modal-card" onMouseDown={(event) => event.stopPropagation()} role="dialog">
        <div className="modal-heading"><div><span className="eyebrow">{t("Majengo")}</span><h2 id="building-modal-title">{t("Ongeza Jengo Jipya")}</h2></div><button aria-label={t("Funga dirisha")} className="icon-button" onClick={onClose} type="button"><Icon name="close" /></button></div>
        <form className="tenant-form" onSubmit={onSubmit}>
          <label>{t("Jina la jengo")}<input autoFocus name="name" placeholder="Umoja Heights" required /></label>
          <label>{t("Eneo la Dar es Salaam")}<input name="location" placeholder="Tegeta, Dar es Salaam" required /></label>
          <label>{t("Idadi ya vyumba")}<input min="1" max="200" name="roomCount" required type="number" defaultValue="4" /></label>
          <div className="form-note">{t("Kodi itawekwa wakati wa kumsajili mpangaji kwenye chumba. Vyumba vitaundwa kiotomatiki kwa msimbo wa jengo, kwa mfano A-01, A-02, A-03.")}</div>
          <div className="modal-actions"><button className="button button-quiet" onClick={onClose} type="button">{t("Ghairi")}</button><button className="button button-primary" type="submit"><Icon name="plus" size={17} /> {t("Ongeza Jengo Jipya")}</button></div>
        </form>
      </section>
    </div>
  );
}

function EditBuildingModal({
  building,
  onClose,
  onSubmit,
  saving,
}: {
  building: Building;
  onClose: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  saving: boolean;
}) {
  const { t } = useUiPreferences();
  return (
    <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) onClose(); }}>
      <section aria-labelledby="edit-building-title" aria-modal="true" className="modal-card" onMouseDown={(event) => event.stopPropagation()} role="dialog">
        <div className="modal-heading">
          <div><span className="eyebrow">{t("Majengo")}</span><h2 id="edit-building-title">{t("Hariri Jengo")}</h2></div>
          <button aria-label={t("Funga dirisha")} className="icon-button" disabled={saving} onClick={onClose} type="button"><Icon name="close" /></button>
        </div>
        <form className="tenant-form" onSubmit={onSubmit}>
          <label>{t("Jina la jengo")}<input autoFocus defaultValue={building.name} maxLength={120} name="name" required /></label>
          <label>{t("Eneo la Dar es Salaam")}<input defaultValue={building.location} maxLength={200} name="location" required /></label>
          <label>{t("Idadi ya vyumba")}<input defaultValue={building.rooms.length} min="1" max="200" name="roomCount" required type="number" /></label>
          <p className="form-note">{t("Vyumba visivyo na wapangaji, mikataba au mialiko ndivyo pekee vinavyoweza kuondolewa.")}</p>
          <div className="modal-actions">
            <button className="button button-quiet" disabled={saving} onClick={onClose} type="button">{t("Ghairi")}</button>
            <button className="button button-primary" disabled={saving} type="submit"><Icon name="check" size={17} /> {saving ? t("Inahifadhi...") : t("Hifadhi mabadiliko")}</button>
          </div>
        </form>
      </section>
    </div>
  );
}

function MoveOutModal({
  tenant,
  onClose,
  onSubmit,
  saving,
}: {
  tenant: Tenant;
  onClose: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  saving: boolean;
}) {
  const { t } = useUiPreferences();
  const today = new Date(Date.now() - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
  return (
    <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) onClose(); }}>
      <section aria-labelledby="move-out-title" aria-modal="true" className="modal-card" onMouseDown={(event) => event.stopPropagation()} role="dialog">
        <div className="modal-heading">
          <div><span className="eyebrow">{t("Wapangaji")}</span><h2 id="move-out-title">{t("Hamisha Mpangaji")}</h2></div>
          <button aria-label={t("Funga dirisha")} className="icon-button" disabled={saving} onClick={onClose} type="button"><Icon name="close" /></button>
        </div>
        <form className="tenant-form" onSubmit={onSubmit}>
          <div className="move-out-summary">
            <strong>{tenant.name}</strong>
            <span>{tenant.building} · {t("Chumba")} {tenant.room}</span>
            <span>{t("Salio la malipo")}: <strong>{formatCurrency(tenant.balance)}</strong></span>
          </div>
          <label>{t("Tarehe ya kuhama")}<input defaultValue={today} min={tenant.leaseStart} name="moveOutDate" required type="date" /></label>
          <label>{t("Sababu ya kuhama (si lazima)")}<textarea maxLength={1000} name="reason" rows={3} /></label>
          <p className="form-note">{t("Mkataba na rekodi za malipo zitahifadhiwa kwenye historia; chumba kitawekwa wazi.")}</p>
          <div className="modal-actions">
            <button className="button button-quiet" disabled={saving} onClick={onClose} type="button">{t("Ghairi")}</button>
            <button className="button button-primary" disabled={saving} type="submit">{saving ? t("Inahifadhi...") : t("Thibitisha kuhama")}</button>
          </div>
        </form>
      </section>
    </div>
  );
}

function TenantProfileModal({ tenant, transactions, onClose, onAddPayment }: { tenant: Tenant; transactions: Transaction[]; onClose: () => void; onAddPayment: (tenant: Tenant) => void }) {
  const { t } = useUiPreferences();
  const tenantPayments = transactions.filter((transaction) => transaction.leaseId === tenant.leaseId);
  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <section aria-labelledby="tenant-profile-title" aria-modal="true" className="modal-card tenant-profile" onMouseDown={(event) => event.stopPropagation()} role="dialog">
        <div className="modal-heading"><div><span className="eyebrow">{t("Wasifu wa mpangaji")}</span><h2 id="tenant-profile-title">{tenant.name}</h2></div><button aria-label={t("Funga dirisha")} className="icon-button" onClick={onClose} type="button"><Icon name="close" /></button></div>
        <div className="profile-identity"><span className={`avatar avatar-${tenant.color}`}>{tenant.initials}</span><div><strong>{tenant.name}</strong><span>{tenant.room} · {tenant.building}</span></div><span className={`status-pill ${tenant.movedOut ? "pill-moved-out" : !tenant.leaseHasStarted ? "pill-soon" : tenant.status === "Imelipwa" ? "pill-paid" : tenant.status === "Inadaiwa" ? "pill-overdue" : "pill-soon"}`}><i />{tenant.movedOut ? t("Amehama") : !tenant.leaseHasStarted ? `${t("Mkataba utaanza")}: ${tenant.leaseStart}` : t(tenant.status)}</span></div>
        <div className="profile-payment-summary">
          <div><span>{t("Imelipwa jumla")}</span><strong>{formatCurrency(tenant.paidTotal)}</strong></div>
          <div><span>{t("Deni linalobaki")}</span><strong>{formatCurrency(tenant.balance)}</strong></div>
          <div><span>{t("Hali ya miezi")}</span><strong>{paidMonthsLabel(tenant, t)}</strong><small>{tenant.paidPercent.toFixed(1)}%</small></div>
          {tenant.leaseActive && tenant.balance > 0 && <button className="button button-primary" onClick={() => onAddPayment(tenant)} type="button">+ {t("Ongeza Malipo")}</button>}
        </div>
        <div className="profile-grid">
          <div><span>{t("Simu")}</span><strong>{tenant.phone}</strong></div><div><span>{t("Barua pepe")}</span><strong>{tenant.email || "—"}</strong></div><div><span>{t("NIDA / namba ya kitambulisho")}</span><strong>{tenant.identityNumber || "—"}</strong></div><div><span>{t("Kodi kwa mwezi (TZS)")}</span><strong>{formatCurrency(tenant.rent)}</strong></div>
          <div><span>{t("Mdhamini")}</span><strong>{tenant.guarantorName || "—"}</strong><small>{tenant.guarantorPhone || ""}</small></div><div><span>{t("Mtu wa dharura")}</span><strong>{tenant.emergencyContactName || "—"}</strong><small>{tenant.emergencyContactPhone || ""}</small></div>
          <div><span>Kuanzia kodi</span><strong>{tenant.leaseStart || "—"}</strong></div><div><span>Kuisha kodi</span><strong>{tenant.leaseEnd || tenant.due}</strong></div>
          {tenant.movedOut && <><div><span>{t("Tarehe ya kuhama")}</span><strong>{tenant.moveOutDate || "—"}</strong></div><div><span>{t("Sababu ya kuhama")}</span><strong>{tenant.moveOutReason || "—"}</strong></div></>}
        </div>
        <div className="profile-payment-history">
          <div className="profile-history-heading"><strong>{t("Historia ya malipo")}</strong><small>{tenantPayments.length} {t("miamala")}</small></div>
          {tenantPayments.length > 0 ? tenantPayments.slice(0, 6).map((payment) => (
            <div className="profile-payment-row" key={payment.id}>
              <span><strong>{formatCurrency(payment.amount)}</strong><small>{payment.method}</small></span>
              <span><small>{t("Tarehe ya malipo")}</small><strong>{payment.date}</strong></span>
              <span><small>{t("Mwezi wa kodi")}</small><strong>{payment.period}</strong></span>
            </div>
          )) : <p>{t("Hakuna malipo yaliyorekodiwa.")}</p>}
        </div>
      </section>
    </div>
  );
}

function TenantInviteModal({
  room,
  inviteUrl,
  onClose,
  onSubmit,
}: {
  room: InviteRoom;
  inviteUrl: string;
  onClose: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  const { t } = useUiPreferences();
  const [copyFeedback, setCopyFeedback] = useState("");

  async function copyInviteLink() {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopyFeedback("Kiungo kimenakiliwa. Sasa unaweza kukituma kwa WhatsApp au SMS.");
    } catch {
      setCopyFeedback("Imeshindikana kunakili kiotomatiki. Chagua kiungo hapo juu kisha unakili.");
    }
  }

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <section aria-labelledby="invite-modal-title" aria-modal="true" className="modal-card" onMouseDown={(event) => event.stopPropagation()} role="dialog">
        <div className="modal-heading">
          <div><span className="eyebrow">{t("MWALIKO WA MPANGAJI")}</span><h2 id="invite-modal-title">{inviteUrl ? t("Mwaliko umetengenezwa") : t("Tengeneza invite link")}</h2></div>
          <button aria-label={t("Funga dirisha")} className="icon-button" onClick={onClose} type="button"><Icon name="close" /></button>
        </div>
        {inviteUrl ? (
          <div className="tenant-form">
            <p className="auth-success">Mwaliko umetengenezwa. Nakili kiungo na utume kwa mpangaji kupitia WhatsApp au SMS.</p>
            <label>{t("Kiungo cha mwaliko")}<input onFocus={(event) => event.currentTarget.select()} readOnly value={inviteUrl} /></label>
            <p className="form-note">Kiungo kinaisha baada ya siku 7 na kinaweza kutumika mara moja.</p>
            <div className="modal-actions">
              <button className="button button-outline" onClick={() => { void copyInviteLink(); }} type="button">{t("Nakili kiungo")}</button>
              <button className="button button-primary" onClick={onClose} type="button">{t("Imekamilika")}</button>
            </div>
            {copyFeedback && <p aria-live="polite" className={copyFeedback.startsWith("Kiungo") ? "auth-success" : "auth-error"}>{copyFeedback}</p>}
          </div>
        ) : (
          <form className="tenant-form" onSubmit={onSubmit}>
            <p className="form-note">{room.buildingName} · Chumba {room.roomNumber} · {formatCurrency(room.rent)} kwa mwezi</p>
            <label>{t("Barua pepe ya akaunti")}<input autoComplete="email" name="email" required type="email" /></label>
            <div className="form-row">
              <label>Tarehe ya kuanza<input defaultValue={new Date().toISOString().slice(0, 10)} name="startDate" required type="date" /></label>
              <label>Tarehe ya kuisha<input name="endDate" required type="date" /></label>
            </div>
            <label>Kodi kwa mwezi (TZS)<input defaultValue={room.rent || ""} min="1" name="monthlyRent" required type="number" /></label>
            <div className="modal-actions"><button className="button button-quiet" onClick={onClose} type="button">{t("Ghairi")}</button><button className="button button-primary" type="submit">{t("Tengeneza kiungo")}</button></div>
          </form>
        )}
      </section>
    </div>
  );
}

export default function Dashboard({ ownerName, ownerEmail }: { ownerName: string; ownerEmail: string }) {
  const { locale, theme, setLocale, toggleTheme, t } = useUiPreferences();
  const [tenantRecords, setTenantRecords] = useState<ApiTenant[]>([]);
  const [buildings, setBuildings] = useState<Building[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [selectedPeriod, setSelectedPeriod] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  });
  const [activeView, setActiveView] = useState<ViewName>("Muhtasari");
  const [paymentTenantPage, setPaymentTenantPage] = useState(0);
  const [transactionPage, setTransactionPage] = useState(0);
  const [expiringTenantPage, setExpiringTenantPage] = useState(0);
  const [overdueTenantPage, setOverdueTenantPage] = useState(0);
  const [showBuildingModal, setShowBuildingModal] = useState(false);
  const [buildingToEdit, setBuildingToEdit] = useState<Building | null>(null);
  const [buildingToDelete, setBuildingToDelete] = useState<Building | null>(null);
  const [deletingBuilding, setDeletingBuilding] = useState(false);
  const [savingBuilding, setSavingBuilding] = useState(false);
  const [openBuildingMenu, setOpenBuildingMenu] = useState<string | null>(null);
  const [selectedTenant, setSelectedTenant] = useState<Tenant | null>(null);
  const [activeFilter, setActiveFilter] = useState("Wote");
  const [tenantListView, setTenantListView] = useState<TenantListView>("current");
  const [dashboardTenantPage, setDashboardTenantPage] = useState(0);
  const [tenantPage, setTenantPage] = useState(0);
  const [formerTenantPage, setFormerTenantPage] = useState(0);
  const [roomFilter, setRoomFilter] = useState<RoomFilter>("Vyote");
  const [search, setSearch] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [paymentTenant, setPaymentTenant] = useState<Tenant | null>(null);
  const [inviteRoom, setInviteRoom] = useState<InviteRoom | null>(null);
  const [createdInvite, setCreatedInvite] = useState<{ url: string } | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [showProfileSettings, setShowProfileSettings] = useState(false);
  const accountMenuRef = useRef<HTMLDivElement | null>(null);
  const buildingMenuRef = useRef<HTMLDivElement | null>(null);
  const [greetingKey, setGreetingKey] = useState("");
  const [showSupportModal, setShowSupportModal] = useState(false);
  const [tenantToMoveOut, setTenantToMoveOut] = useState<Tenant | null>(null);
  const [movingOut, setMovingOut] = useState(false);
  const [toast, setToast] = useState("");
  const [toastStatus, setToastStatus] = useState<ToastStatus>("success");
  const [dataLoadError, setDataLoadError] = useState("");
  const [loading, setLoading] = useState(true);
  const dashboardHasLoaded = useRef(false);
  const dashboardRequestId = useRef(0);
  const toastTimer = useRef<number | null>(null);
  function notify(message: string, status: ToastStatus = "success") {
    setToast(message);
    setToastStatus(status);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(""), 3200);
  }
  useEffect(() => () => {
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
  }, []);
  const dateLocale: Record<AppLocale, string> = {
    sw: "sw-TZ", en: "en-TZ", fr: "fr-FR", ru: "ru-RU", zh: "zh-CN", it: "it-IT",
  };
  const todayLabel = new Intl.DateTimeFormat(dateLocale[locale], {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(new Date());
  const ownerInitials = ownerName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] ?? "")
    .join("")
    .toLocaleUpperCase("sw");

  async function refreshDashboard(): Promise<boolean> {
    const requestId = ++dashboardRequestId.current;
    if (!dashboardHasLoaded.current) setLoading(true);
    try {
      const results = await Promise.all([
        apiRequest<{ buildings: ApiBuilding[] }>("/api/buildings"),
        apiRequest<{ tenants: ApiTenant[] }>("/api/tenants"),
        apiRequest<{ payments: ApiPayment[] }>("/api/payments"),
      ]);
      if (requestId !== dashboardRequestId.current) return false;
      const [buildingResult, tenantResult, paymentResult] = results;
      setBuildings(buildingResult.buildings.map(mapBuilding));
      setTenantRecords(tenantResult.tenants);
      setTransactions(paymentResult.payments.map((payment) => ({
        id: payment.id,
        leaseId: payment.leaseId,
        receiptId: payment.receipt?.id ?? payment.id,
        period: periodForDate(payment.period),
        tenantName: payment.lease.tenant.name,
        room: payment.lease.room.number,
        amount: payment.amount,
        method: payment.method,
        reference: payment.reference || "—",
        paidAt: payment.paidAt,
        date: new Date(payment.paidAt).toLocaleDateString("sw-TZ", { day: "2-digit", month: "short", year: "numeric" }),
        status: "Imerekodiwa",
      })));
      setDataLoadError("");
      dashboardHasLoaded.current = true;
      return true;
    } catch (error) {
      if (requestId === dashboardRequestId.current) {
        const message = error instanceof Error ? t(error.message) : t("Imeshindikana kupakia taarifa.");
        setDataLoadError(`${t("Taarifa hazikuweza kupakiwa kutoka kwenye hifadhi.")} ${message}`);
      }
      return false;
    } finally {
      if (requestId === dashboardRequestId.current) {
        dashboardHasLoaded.current = true;
        setLoading(false);
      }
    }
  }

  useEffect(() => {
    void refreshDashboard();
  }, []);

  useEffect(() => {
    const updateGreeting = () => setGreetingKey(greetingKeyForHour(new Date().getHours()));
    updateGreeting();
    const intervalId = window.setInterval(updateGreeting, 60_000);
    return () => window.clearInterval(intervalId);
  }, []);

  useEffect(() => {
    if (!accountMenuOpen) return;
    const closeOnOutsideClick = (event: PointerEvent) => {
      if (event.target instanceof Node && !accountMenuRef.current?.contains(event.target)) {
        setAccountMenuOpen(false);
      }
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setAccountMenuOpen(false);
    };
    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [accountMenuOpen]);

  useEffect(() => {
    if (!openBuildingMenu) return;
    const closeOnOutsideClick = (event: PointerEvent) => {
      if (event.target instanceof Node && !buildingMenuRef.current?.contains(event.target)) {
        setOpenBuildingMenu(null);
      }
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpenBuildingMenu(null);
    };
    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [openBuildingMenu]);

  const tenants = useMemo(
    () => {
      const paymentsByLease = new Map<string, Transaction[]>();
      for (const payment of transactions) {
        if (!payment.leaseId) continue;
        const leasePayments = paymentsByLease.get(payment.leaseId) ?? [];
        leasePayments.push(payment);
        paymentsByLease.set(payment.leaseId, leasePayments);
      }
      return tenantRecords
        .map((tenant) => mapTenant(tenant, paymentsByLease, selectedPeriod))
        .filter((tenant): tenant is Tenant => tenant !== null);
    },
    [tenantRecords, transactions, selectedPeriod],
  );
  const monthlyTransactions = useMemo(
    () => transactions.filter((transaction) => transaction.period === selectedPeriod),
    [transactions, selectedPeriod],
  );
  const monthlyReceiptCount = new Set(monthlyTransactions.map((transaction) => transaction.receiptId ?? String(transaction.id))).size;
  const paymentTenantPageSize = 10;
  const transactionPageSize = 10;
  const paginatedPaymentTenants = tenants.slice(
    paymentTenantPage * paymentTenantPageSize,
    (paymentTenantPage + 1) * paymentTenantPageSize,
  );
  const paginatedMonthlyTransactions = monthlyTransactions.slice(
    transactionPage * transactionPageSize,
    (transactionPage + 1) * transactionPageSize,
  );
  useEffect(() => {
    setPaymentTenantPage((page) => Math.min(page, Math.max(0, Math.ceil(tenants.length / paymentTenantPageSize) - 1)));
    setTransactionPage((page) => Math.min(page, Math.max(0, Math.ceil(monthlyTransactions.length / transactionPageSize) - 1)));
  }, [monthlyTransactions.length, tenants.length]);
  const previousPeriod = useMemo(() => {
    const [year, month] = selectedPeriod.split("-").map(Number);
    const date = new Date(Date.UTC(year, month - 2, 1));
    return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
  }, [selectedPeriod]);
  const previousMonthTransactions = useMemo(
    () => transactions.filter((transaction) => transaction.period === previousPeriod),
    [transactions, previousPeriod],
  );
  const previousMonthCollected = previousMonthTransactions.reduce((total, transaction) => total + transaction.amount, 0);
  const expectedPeriodRent = tenants.reduce((total, tenant) => total + (tenant.leaseCoversPeriod && !tenant.movedOut ? tenant.rent : 0), 0);
  const collectedPeriodRent = tenants.reduce((total, tenant) => (
    total + (!tenant.movedOut && tenant.leaseCoversPeriod ? tenant.monthlyPaid : 0)
  ), 0);
  const hasPreviousMonthData = previousMonthTransactions.length > 0 && previousMonthCollected > 0;
  const previousMonthChange = hasPreviousMonthData
    ? ((collectedPeriodRent - previousMonthCollected) / previousMonthCollected) * 100
    : null;
  const expectedTermRent = tenants.reduce((total, tenant) => total + (tenant.movedOut ? 0 : tenant.expectedTotal), 0);
  const collectedTermRent = tenants.reduce((total, tenant) => total + (tenant.movedOut ? 0 : tenant.paidTotal), 0);
  const activeTenants = useMemo(() => tenants.filter((tenant) => !tenant.movedOut), [tenants]);
  const activeTenantByRoom = useMemo(
    () => new Map(activeTenants.filter((tenant) => tenant.leaseStatus === "ACTIVE").map((tenant) => [tenant.roomId, tenant] as const)),
    [activeTenants],
  );
  const expiringTenants = useMemo(
    () => activeTenants.filter((tenant) => tenant.leaseHasStarted && tenant.status === "Inakaribia"),
    [activeTenants],
  );
  const overdueReminderTenants = useMemo(
    () => activeTenants.filter((tenant) => tenant.leaseCoversPeriod && tenant.billingPeriodDue && tenant.monthlyPaid < tenant.rent),
    [activeTenants],
  );
  const reminderPageSize = 5;
  const paginatedExpiringTenants = expiringTenants.slice(
    expiringTenantPage * reminderPageSize,
    (expiringTenantPage + 1) * reminderPageSize,
  );
  const paginatedOverdueTenants = overdueReminderTenants.slice(
    overdueTenantPage * reminderPageSize,
    (overdueTenantPage + 1) * reminderPageSize,
  );

  const visibleTenants = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("sw");
    return activeTenants.filter((tenant) => {
      const matchesFilter =
        activeFilter === "Wote" ||
        (activeFilter === "Waliolipa" && tenant.leaseCoversPeriod && tenant.billingPeriodDue && tenant.monthlyPaid >= tenant.rent) ||
        (activeFilter === "Wanaodaiwa" && tenant.leaseCoversPeriod && tenant.billingPeriodDue && tenant.monthlyPaid < tenant.rent);
      const matchesSearch =
        !query ||
        `${tenant.name} ${tenant.room} ${tenant.building} ${tenant.phone}`
          .toLocaleLowerCase("sw")
          .includes(query);
      return matchesFilter && matchesSearch;
    });
  }, [activeFilter, activeTenants, search]);
  const formerTenants = useMemo(() => tenants.filter((tenant) => tenant.movedOut), [tenants]);
  const visibleFormerTenants = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("sw");
    return formerTenants.filter((tenant) =>
      `${tenant.name} ${tenant.room} ${tenant.building} ${tenant.phone}`.toLocaleLowerCase("sw").includes(query),
    );
  }, [formerTenants, search]);
  const tenantListRows = tenantListView === "current" ? visibleTenants : visibleFormerTenants;
  const tenantPageSize = 10;
  const dashboardTenantPageSize = 5;
  const paginatedDashboardTenants = visibleTenants.slice(
    dashboardTenantPage * dashboardTenantPageSize,
    (dashboardTenantPage + 1) * dashboardTenantPageSize,
  );
  const paginatedTenantRows = tenantListRows.slice(
    (tenantListView === "current" ? tenantPage : formerTenantPage) * tenantPageSize,
    (tenantListView === "current" ? tenantPage : formerTenantPage) * tenantPageSize + tenantPageSize,
  );
  useEffect(() => {
    setDashboardTenantPage((page) => Math.min(page, Math.max(0, Math.ceil(visibleTenants.length / dashboardTenantPageSize) - 1)));
    setTenantPage((page) => Math.min(page, Math.max(0, Math.ceil(visibleTenants.length / tenantPageSize) - 1)));
    setFormerTenantPage((page) => Math.min(page, Math.max(0, Math.ceil(visibleFormerTenants.length / tenantPageSize) - 1)));
  }, [visibleFormerTenants.length, visibleTenants.length]);
  useEffect(() => {
    setExpiringTenantPage((page) => Math.min(page, Math.max(0, Math.ceil(expiringTenants.length / reminderPageSize) - 1)));
    setOverdueTenantPage((page) => Math.min(page, Math.max(0, Math.ceil(overdueReminderTenants.length / reminderPageSize) - 1)));
  }, [expiringTenants.length, overdueReminderTenants.length]);
  useEffect(() => {
    setPaymentTenantPage((page) => Math.min(page, Math.max(0, Math.ceil(tenants.length / paymentTenantPageSize) - 1)));
    setTransactionPage((page) => Math.min(page, Math.max(0, Math.ceil(monthlyTransactions.length / transactionPageSize) - 1)));
  }, [monthlyTransactions.length, tenants.length]);

  async function addTenant(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const leaseStart = String(formData.get("leaseStart"));
    const leaseEnd = String(formData.get("leaseEnd"));
    if (leaseEnd <= leaseStart) {
      notify("Tarehe ya kuisha kodi lazima iwe baada ya tarehe ya kuanza.", "error");
      return;
    }
    try {
      const { tenant: createdTenant } = await apiRequest<{ tenant: ApiTenant }>("/api/tenants", {
        method: "POST",
        body: JSON.stringify({
          name: String(formData.get("name")).trim(),
          phone: String(formData.get("phone")),
          email: String(formData.get("email")) || undefined,
          identityNumber: String(formData.get("identityNumber")),
          guarantorName: String(formData.get("guarantorName")),
          guarantorPhone: String(formData.get("guarantorPhone")),
          emergencyContactName: String(formData.get("emergencyContactName")),
          emergencyContactPhone: String(formData.get("emergencyContactPhone")),
          roomId: String(formData.get("roomId")),
          monthlyRent: Number(formData.get("rent")),
          startDate: leaseStart,
          endDate: leaseEnd,
        }),
      });
      setTenantRecords((current) => [createdTenant, ...current]);
      setBuildings((current) => current.map((building) => ({
        ...building,
        rooms: building.rooms.map((room) => room.id === String(formData.get("roomId"))
          ? { ...room, status: "Kina Mpangaji", rent: Number(formData.get("rent")) }
          : room),
      })));
      setShowModal(false);
      notify(t("Mpangaji amehifadhiwa."));
      void refreshDashboard();
    } catch (error) {
      notify(error instanceof Error ? error.message : "Imeshindikana kuhifadhi mpangaji.", "error");
    }
  }

  async function addBuilding(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const name = String(formData.get("name")).trim();
    const roomCount = Number(formData.get("roomCount"));
    try {
      const { building } = await apiRequest<{ building: ApiBuilding }>("/api/buildings", {
        method: "POST",
        body: JSON.stringify({ name, location: String(formData.get("location")), roomCount }),
      });
      setBuildings((current) => [mapBuilding(building), ...current]);
      setShowBuildingModal(false);
      notify(`${t("Jengo")} ${name} ${t("limehifadhiwa na vyumba vimeundwa.")}`);
      void refreshDashboard();
    } catch (error) {
      notify(error instanceof Error ? error.message : "Imeshindikana kuhifadhi jengo.", "error");
    }
  }

  async function editBuilding(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!buildingToEdit) return;
    const formData = new FormData(event.currentTarget);
    const name = String(formData.get("name")).trim();
    const roomCount = Number(formData.get("roomCount"));
    setSavingBuilding(true);
    try {
      await apiRequest(`/api/buildings/${buildingToEdit.id}`, {
        method: "PATCH",
        body: JSON.stringify({ name, location: String(formData.get("location")), roomCount }),
      });
      setBuildings((current) => current.map((building) => building.id === buildingToEdit.id
        ? { ...building, name, location: String(formData.get("location")) }
        : building));
      setBuildingToEdit(null);
      notify(t("Jengo limehifadhiwa."));
      void refreshDashboard();
    } catch (error) {
      notify(error instanceof Error ? t(error.message) : t("Imeshindikana kuhifadhi jengo."), "error");
    } finally {
      setSavingBuilding(false);
    }
  }

  async function deleteBuilding() {
    if (!buildingToDelete) return;
    setDeletingBuilding(true);
    try {
      await apiRequest(`/api/buildings/${buildingToDelete.id}`, { method: "DELETE" });
      const buildingName = buildingToDelete.name;
      setBuildings((current) => current.filter((building) => building.id !== buildingToDelete.id));
      setBuildingToDelete(null);
      notify(`${t("Jengo")} ${buildingName} ${t("na vyumba vyake vimefutwa.")}`);
      void refreshDashboard();
    } catch (error) {
      notify(error instanceof Error ? t(error.message) : t("Imeshindikana kufuta jengo."), "error");
    } finally {
      setDeletingBuilding(false);
    }
  }

  async function recordPayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!paymentTenant?.leaseId) {
      notify("Mkataba wa mpangaji haupatikani.", "error");
      return;
    }
    const formData = new FormData(event.currentTarget);
    const paymentMethod = String(formData.get("paymentMethod"));
    const paymentReference = String(formData.get("paymentReference")) || "—";
    const paymentDate = String(formData.get("paymentDate"));
    try {
      const result = await apiRequest<{
        receipt: { id: string; receiptNumber: string };
        allocations: { period: string; amount: number }[];
      }>("/api/payments", {
        method: "POST",
        body: JSON.stringify({
          leaseId: paymentTenant.leaseId,
          method: paymentMethodToApi[paymentMethod],
          reference: paymentReference === "—" ? undefined : paymentReference,
          paidAt: paymentDate,
          period: String(formData.get("billingPeriod")),
          amountPaid: Number(formData.get("amountPaid")),
        }),
      });
      const optimisticTransactions: Transaction[] = result.allocations.map((payment, index) => ({
        id: `optimistic-${Date.now()}-${index}`,
        leaseId: paymentTenant.leaseId,
        receiptId: result.receipt.id,
        period: periodForDate(payment.period),
        tenantName: paymentTenant.name,
        room: paymentTenant.room,
        amount: payment.amount,
        method: paymentMethod,
        reference: paymentReference,
        paidAt: paymentDate,
        date: new Date(paymentDate).toLocaleDateString(dateLocale[locale], { day: "2-digit", month: "short", year: "numeric" }),
        status: "Imerekodiwa",
      }));
      setTransactions((current) => [...optimisticTransactions, ...current]);
      setPaymentTenant(null);
      notify(`${t("Malipo ya")} ${paymentTenant.name} ${t("yamehifadhiwa.")} ${result.receipt.receiptNumber}`);
      void refreshDashboard();
    } catch (error) {
      notify(error instanceof Error ? error.message : "Imeshindikana kuhifadhi malipo.", "error");
    }
  }

  async function moveOutTenant(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!tenantToMoveOut?.leaseId) return;
    const formData = new FormData(event.currentTarget);
    const moveOutDate = String(formData.get("moveOutDate"));
    const reason = String(formData.get("reason")).trim();
    setMovingOut(true);
    try {
      await apiRequest(`/api/tenants/${tenantToMoveOut.id}/move-out`, {
        method: "POST",
        body: JSON.stringify({ leaseId: tenantToMoveOut.leaseId, moveOutDate, reason: reason || undefined }),
      });
      setTenantRecords((current) => current.map((tenant) => tenant.id !== tenantToMoveOut.id
        ? tenant
        : {
          ...tenant,
          leases: tenant.leases.map((lease) => lease.id !== tenantToMoveOut.leaseId
            ? lease
            : { ...lease, status: "MOVED_OUT", endDate: moveOutDate, moveOutDate, moveOutReason: reason || null }),
        }));
      setBuildings((current) => current.map((building) => ({
        ...building,
        rooms: building.rooms.map((room) => room.id === tenantToMoveOut.roomId
          ? { ...room, status: "Wazi" }
          : room),
      })));
      setTenantToMoveOut(null);
      notify(t("Mpangaji amehama. Mkataba na malipo vimehifadhiwa kwenye historia."));
      void refreshDashboard();
    } catch (error) {
      notify(error instanceof Error ? t(error.message) : t("Imeshindikana kusajili kuhama kwa mpangaji."), "error");
    } finally {
      setMovingOut(false);
    }
  }

  async function showTenantProfile(tenant: Tenant) {
    setSelectedTenant(tenant);
    try {
      const result = await apiRequest<{ tenant: { identityNumber: string | null } }>(
        `/api/tenants/${tenant.id}`,
      );
      setSelectedTenant((current) =>
        current?.id === tenant.id
          ? { ...current, identityNumber: result.tenant.identityNumber ?? undefined }
          : current,
      );
    } catch (error) {
      notify(error instanceof Error ? error.message : "Imeshindikana kupakia wasifu.", "error");
    }
  }

  async function createTenantInvite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!inviteRoom) return;
    const formData = new FormData(event.currentTarget);
    try {
      const result = await apiRequest<{ inviteUrl: string; expiresAt: string }>("/api/invitations", {
        method: "POST",
        body: JSON.stringify({
          roomId: inviteRoom.roomId,
          email: String(formData.get("email")),
          startDate: String(formData.get("startDate")),
          endDate: String(formData.get("endDate")),
          monthlyRent: Number(formData.get("monthlyRent")),
        }),
      });
      setCreatedInvite({ url: result.inviteUrl });
    } catch (error) {
      notify(error instanceof Error ? error.message : "Imeshindikana kutengeneza mwaliko.", "error");
    }
  }

  const paidCount = activeTenants.filter((tenant) => tenant.leaseCoversPeriod && tenant.billingPeriodDue && tenant.monthlyPaid >= tenant.rent).length;
  const partialPaidCount = activeTenants.filter((tenant) => tenant.leaseCoversPeriod && tenant.monthlyPaid > 0 && tenant.monthlyPaid < tenant.rent).length;
  const owedCount = activeTenants.filter((tenant) => tenant.leaseCoversPeriod && tenant.billingPeriodDue && tenant.monthlyPaid < tenant.rent).length;
  const soonCount = expiringTenants.length;
  const reminderCount = owedCount + soonCount;
  const paidPercent = expectedTermRent ? Math.min(100, (collectedTermRent / expectedTermRent) * 100) : 0;
  const duePercent = expectedTermRent ? Math.max(0, 100 - paidPercent) : 0;
  const rentCollected = collectedPeriodRent;

  return (
    <main className="app-shell">
      <aside className={`sidebar ${menuOpen ? "sidebar-open" : ""}`}>
        <a aria-label="MpangajiLink mwanzo" className="brand" href="#">
          <span className="brand-mark">
            <Icon name="building" size={21} />
          </span>
          <span>
            <strong>mpangaji<span>link</span></strong>
            <small>{t("USIMAMIZI RAHISI")}</small>
          </span>
        </a>

        <div className="sidebar-label">{t("MENYU KUU")}</div>
        <nav aria-label={t("MENYU KUU")} className="main-nav">
          {navItems.map((item) => (
            <button
              aria-current={activeView === item.label ? "page" : undefined}
              className={`nav-item ${activeView === item.label ? "nav-active" : ""}`}
              key={item.label}
              onClick={() => {
                setActiveView(item.label);
                setMenuOpen(false);
              }}
              type="button"
            >
              <Icon name={item.icon} size={19} />
              <span>{t(item.label)}</span>
              {item.label === "Ukumbusho" && reminderCount > 0 && <span className="nav-count">{reminderCount}</span>}
            </button>
          ))}
        </nav>

        <div className="sidebar-help">
          <div className="help-orbit">?</div>
          <strong>{t("Unahitaji msaada?")}</strong>
          <p>{t("Tuko hapa kukusaidia kusimamia nyumba zako.")}</p>
          <button className="sidebar-help-action" onClick={() => setShowSupportModal(true)} type="button">
            <span>{t("Wasiliana nasi")}</span>
            <Icon name="arrow" size={15} />
          </button>
        </div>

        <span className="profile-card">
        <span className="avatar avatar-owner">{ownerInitials}</span>
          <span className="profile-copy">
          <strong>{ownerName}</strong>
            <small>{ownerEmail || t("Mwenye nyumba")}</small>
          </span>
          <Icon name="dots" size={18} />
        </span>
      </aside>

      <section className="main-area">
        <header className="topbar">
          <button
            aria-label={t("Fungua menyu")}
            className="icon-button mobile-menu"
            onClick={() => setMenuOpen((open) => !open)}
            type="button"
          >
            <Icon name="menu" />
          </button>
          <div className="breadcrumb">
            <span>{t("Dashibodi")}</span><Icon name="chevron" size={15} /><strong>{t(activeView)}</strong>
          </div>
          <div className="topbar-actions">
            <span className="today-date"><Icon name="calendar" size={16} /> {todayLabel}</span>
            <button
              aria-label={theme === "light" ? t("Giza") : t("Mwanga")}
              className="icon-button preference-button dark:text-slate-100 dark:hover:bg-slate-700"
              onClick={toggleTheme}
              title={theme === "light" ? t("Giza") : t("Mwanga")}
              type="button"
            >
              <Icon name={theme === "light" ? "moon" : "sun"} size={19} />
            </button>
            <label className="language-picker">
              <span className="sr-only">{t("Lugha")}</span>
              <select aria-label={t("Lugha")} className="dark:bg-slate-800 dark:text-slate-100" onChange={(event) => setLocale(event.target.value as AppLocale)} value={locale}>
                <option value="sw">Kiswahili</option>
                <option value="en">English</option>
                <option value="fr">Français</option>
                <option value="ru">Русский</option>
                <option value="zh">中文</option>
                <option value="it">Italiano</option>
              </select>
            </label>
            <button
              aria-label={t("Arifa 3")}
              className="notification-button"
              onClick={() => {
                notify(t("Una vikumbusho 3 vinavyohitaji kuangaliwa."), "notice");
              }}
              type="button"
            >
              <Icon name="bell" size={19} /><i />
            </button>
            <div className="account-menu-wrap" ref={accountMenuRef}>
              <button
                aria-expanded={accountMenuOpen}
                aria-haspopup="menu"
                aria-label={t("Menyu ya akaunti")}
                className="avatar avatar-top account-avatar-button"
                onClick={() => setAccountMenuOpen((open) => !open)}
                type="button"
              >
                {ownerInitials}
              </button>
              {accountMenuOpen && (
                <div className="account-dropdown account-popover" role="menu">
                  <div className="account-popover-identity">
                    <span className="avatar avatar-owner">{ownerInitials}</span>
                    <span><strong>{ownerName}</strong><small>{ownerEmail || t("Mwenye nyumba")}</small></span>
                  </div>
                  <div className="account-popover-property"><small>{t("Jengo linaloangaliwa")}</small><strong>{buildings.length === 1 ? buildings[0].name : buildings.length > 1 ? t("Majengo yote") : t("Hakuna jengo lililoongezwa")}</strong></div>
                  <button
                    onClick={() => {
                      setAccountMenuOpen(false);
                      setShowProfileSettings(true);
                    }}
                    role="menuitem"
                    type="button"
                  >
                    {t("Mipangilio ya Akaunti")}
                  </button>
                  <button onClick={() => { toggleTheme(); setAccountMenuOpen(false); }} role="menuitem" type="button">{theme === "light" ? t("Badilisha Muonekano · Giza") : t("Badilisha Muonekano · Mwanga")}</button>
                  <button onClick={() => { void signOut({ callbackUrl: "/login" }); }} role="menuitem" type="button">{t("Toka kwenye akaunti")}</button>
                </div>
              )}
            </div>
          </div>
        </header>

        <div className={`dashboard-content ${loading ? "dashboard-loading" : ""}`}>
          {loading && <DashboardSkeleton />}
          {dataLoadError && (
            <div aria-live="polite" className="data-load-error" role="alert">
              <span>{dataLoadError}</span>
              <button className="button button-outline" onClick={() => { void refreshDashboard(); }} type="button">{t("Jaribu tena")}</button>
            </div>
          )}
          {activeView === "Muhtasari" && (
            <>
          <section className="welcome-row">
            <div>
              <div className="eyebrow">{todayLabel.toLocaleUpperCase("sw-TZ")} <span className="live-dot" /></div>
              <h1>{greetingKey && t(greetingKey)} {ownerName.split(/\s+/)[0]} <span className="wave">✦</span></h1>
              <p>{t("Huu hapa muhtasari wa nyumba zako kwa mwezi huu.")}</p>
            </div>
            <div className="payment-page-actions">
              <label className="month-filter"><Icon name="calendar" size={16} /><span className="sr-only">{t("Chagua mwezi")}</span><input aria-label={t("Chagua mwezi")} onChange={(event) => setSelectedPeriod(event.target.value)} type="month" value={selectedPeriod} /></label>
              <button className="button button-primary" onClick={() => setShowModal(true)} type="button">
                <Icon name="plus" size={18} /> {t("Ongeza mpangaji")}
              </button>
            </div>
          </section>

          <section aria-label={t("Takwimu za mwezi")} className="stats-grid">
            <article className="stat-card">
              <div className="stat-heading"><span>{t("MAPATO YA MWEZI")}</span><span className="stat-icon stat-teal"><Icon name="wallet" size={18} /></span></div>
              <strong className="stat-value">{formatCurrency(rentCollected)}</strong>
              <div className="stat-foot">{previousMonthChange === null ? (
                <span>{t("Hakuna data ya mwezi uliopita")}</span>
              ) : (
                <><span className={previousMonthChange >= 0 ? "trend-up" : "status-text overdue-text"}>{previousMonthChange >= 0 ? "↗" : "↘"} {Math.abs(previousMonthChange).toFixed(1)}%</span><span>{t("ukilinganisha na mwezi uliopita")}</span></>
              )}</div>
              <div aria-hidden="true" className="sparkline spark-green"><svg viewBox="0 0 100 30"><path d="M2 25 C15 22 17 12 30 18 S43 23 53 12 68 19 78 7 91 12 98 3" /></svg></div>
            </article>
            <article className="stat-card">
              <div className="stat-heading"><span>{t("WAPANGAJI WOTE")}</span><span className="stat-icon stat-lilac"><Icon name="users" size={18} /></span></div>
              <strong className="stat-value">{String(activeTenants.length).padStart(2, "0")} <small>{t("wapangaji")}</small></strong>
              <div className="stat-foot"><span className="neutral-dot">●</span><span>{t("katika majengo")} {buildings.length}</span></div>
              <div aria-hidden="true" className="sparkline spark-purple"><svg viewBox="0 0 100 30"><path d="M2 24 C15 24 14 17 26 19 S41 8 50 15 64 12 74 9 88 17 98 4" /></svg></div>
            </article>
            <article className="stat-card">
              <div className="stat-heading"><span>{t("WAMELIPA KODI")}</span><span className="stat-icon stat-mint"><Icon name="check" size={19} /></span></div>
              <strong className="stat-value">{String(paidCount).padStart(2, "0")} <small>/ {String(activeTenants.length).padStart(2, "0")} {t("wapangaji")}</small></strong>
              <div className="stat-foot"><span className="status-text paid-text">● {t("Wamelipa")}</span><span>{partialPaidCount > 0 ? `${partialPaidCount} ${t("malipo ya sehemu")}` : t("kipindi hiki")}</span></div>
              <div className="progress-track"><span style={{ width: `${activeTenants.length ? (paidCount / activeTenants.length) * 100 : 0}%` }} /></div>
            </article>
            <article className="stat-card">
              <div className="stat-heading"><span>{t("WANAODAIWA")}</span><span className="stat-icon stat-amber"><Icon name="calendar" size={18} /></span></div>
              <strong className="stat-value">{String(owedCount).padStart(2, "0")} <small>{t("hawajalipa")}</small></strong>
              <div className="stat-foot"><span className="status-text overdue-text">● {t("Inadaiwa")}</span><span>{t("malipo ya mwezi huu")}</span></div>
              <div className="due-mini"><span /><span /><span /><span /><span className="due-filled" /></div>
            </article>
          </section>

          <section className="middle-grid">
            <article className="panel rent-panel">
              <div className="panel-heading">
                <div><h2>{t("Muhtasari wa kodi")}</h2><p>{t("Maendeleo ya kodi kwa kipindi chote cha mkataba")} · {new Intl.DateTimeFormat(dateLocale[locale], { month: "long", year: "numeric" }).format(new Date(`${selectedPeriod}-01T00:00:00`))}</p></div>
                <button aria-label={t("Chaguo zaidi")} className="icon-button subtle-button" type="button"><Icon name="dots" /></button>
              </div>
              <div className="rent-summary">
                <div className="donut-chart" style={{ background: `conic-gradient(#4c9b78 0 ${paidPercent}%, #d89c65 ${paidPercent}% ${paidPercent + duePercent}%, #e8eee9 ${paidPercent + duePercent}% 100%)` }}><div><strong>{Math.round(paidPercent)}%</strong><small>{t("IMELIPWA")}</small></div></div>
                <div className="rent-legend">
                  <div><span className="legend-dot legend-paid" /><span>{t("Imelipwa jumla")}</span><strong>{formatCurrency(collectedTermRent)}</strong></div>
                  <div><span className="legend-dot legend-due" /><span>{t("Deni linalobaki")}</span><strong>{formatCurrency(Math.max(0, expectedTermRent - collectedTermRent))}</strong></div>
                </div>
              </div>
              <div className="rent-total"><span>{t("Jumla ya kodi inayotarajiwa")}</span><strong>{formatCurrency(expectedTermRent)}</strong></div>
              <div className="term-payment-summary">
                <span>{t("Kodi ya kipindi")} <strong>{formatCurrency(expectedTermRent)}</strong></span>
                <span>{t("Imelipwa jumla")} <strong>{formatCurrency(collectedTermRent)}</strong></span>
                <span>{t("Deni linalobaki")} <strong>{formatCurrency(Math.max(0, expectedTermRent - collectedTermRent))}</strong></span>
                <span>{paidPercent.toFixed(1)}% {t("imelipwa kwa kipindi chote")}</span>
              </div>
            </article>

            <article className="panel reminders-panel">
              <div className="panel-heading">
                <div><h2>{t("Vikumbusho vya karibu")}</h2><p>{t("Wapangaji wanaohitaji ufuatiliaji")}</p></div>
                <span className="reminder-count">{expiringTenants.length}</span>
              </div>
              <div className="reminder-list">
                {expiringTenants.slice(0, 3).map((tenant) => {
                  const endDate = new Date(tenant.leaseEnd || "");
                  const daysLeft = Math.max(0, Math.ceil((endDate.getTime() - Date.now()) / 86400000));
                  return (
                    <div className="reminder-item" key={tenant.id}>
                      <span className="reminder-date"><strong>{endDate.toLocaleDateString("sw-TZ", { day: "2-digit" })}</strong><small>{endDate.toLocaleDateString("sw-TZ", { month: "short" }).toUpperCase()}</small></span>
                      <span className="reminder-info"><strong>{tenant.name}</strong><small>{tenant.building} · {tenant.room}</small></span>
                      <span className="reminder-days">{t("Siku")} {daysLeft}</span>
                    </div>
                  );
                })}
                {activeTenants.every((tenant) => tenant.status !== "Inakaribia") && (
                  <p className="empty-row">{t("Hakuna mkataba unaokaribia kuisha.")}</p>
                )}
              </div>
              <button
                className="text-link"
                onClick={() => {
                  setActiveView("Ukumbusho");
                }}
                type="button"
              >
                {t("Angalia vikumbusho vyote")} <Icon name="arrow" size={16} />
              </button>
            </article>
          </section>

          <section className="panel tenants-panel">
            <div className="panel-heading tenants-heading">
              <div><h2>{t("Wapangaji wangu")}</h2><p>{t("Orodha ya wapangaji na hali ya malipo yao")}</p></div>
              <div className="tenant-tools">
                <label className="search-field">
                  <Icon name="search" size={17} />
                  <input
                    aria-label={t("Tafuta mpangaji au chumba")}
                    onChange={(event) => { setSearch(event.target.value); setDashboardTenantPage(0); setTenantPage(0); setFormerTenantPage(0); }}
                    placeholder={t("Tafuta mpangaji...")}
                    value={search}
                  />
                </label>
                <label className="month-filter">
                  <Icon name="calendar" size={16} />
                  <span className="sr-only">{t("Chagua mwezi")}</span>
                  <input aria-label={t("Chagua mwezi")} onChange={(event) => setSelectedPeriod(event.target.value)} type="month" value={selectedPeriod} />
                </label>
              </div>
            </div>

            <div aria-label={t("Chuja wapangaji")} className="filter-tabs" role="tablist">
              {["Wote", "Waliolipa", "Wanaodaiwa"].map((filter) => (
                <button
                  aria-selected={activeFilter === filter}
                  className={activeFilter === filter ? "filter-active" : ""}
                  key={filter}
                  onClick={() => { setActiveFilter(filter); setDashboardTenantPage(0); setTenantPage(0); }}
                  role="tab"
                  type="button"
                >
                  {t(filter)}
                  <span>{filter === "Wote" ? activeTenants.length : filter === "Waliolipa" ? paidCount : owedCount}</span>
                </button>
              ))}
            </div>

            <div className="table-scroll">
              <table>
                <thead>
                  <tr><th>{t("MPANGAJI")}</th><th>{t("CHUMBA / JENGO")}</th><th>{t("Kodi ya mkataba")}</th><th>{t("Malipo ya mwezi")}</th><th>{t("Maendeleo")}</th><th>{t("HALI")}</th><th /></tr>
                </thead>
                <tbody>
                  {paginatedDashboardTenants.map((tenant) => (
                    <tr key={tenant.id}>
                      <td><div className="tenant-cell"><span className={`avatar avatar-${tenant.color}`}>{tenant.initials}</span><span><strong>{tenant.name}</strong><small>{tenant.phone}</small></span></div></td>
                      <td><span className="room-name">{tenant.room}</span><small className="table-subtext">{tenant.building}</small></td>
                      <td className="tenant-finance-cell"><strong>{formatCurrency(tenant.expectedTotal)}</strong><small>{t("Kodi ya mwezi")}: {formatCurrency(tenant.rent)} · {t("Salio la mkataba")}: {formatCurrency(tenant.balance)}</small></td>
                      <td className="tenant-finance-cell"><strong>{formatCurrency(tenant.monthlyPaid)} / {formatCurrency(tenant.rent)}</strong><small>{t("Deni la mwezi linalobaki")}: {formatCurrency(Math.max(0, tenant.rent - tenant.monthlyPaid))}</small></td>
                      <td><div className="tenant-payment-progress"><strong>{tenant.paidPercent.toFixed(1)}%</strong><span><i style={{ width: `${tenant.paidPercent}%` }} /></span><small>{paidMonthsLabel(tenant, t)}</small></div></td>
                      <td><span className={`status-pill ${tenant.movedOut ? "pill-moved-out" : tenantPeriodStatusClass(tenant)}`}><i />{tenant.movedOut ? t("Amehama") : tenantPeriodStatusText(tenant, t)}</span></td>
                      <td>
                        {tenant.balance > 0 && tenant.leaseActive ? (
                          <button aria-label={`Malizia malipo ya ${tenant.name}`} className="row-action" onClick={() => setPaymentTenant(tenant)} title="Malizia Malipo" type="button"><Icon name="wallet" size={17} /></button>
                        ) : (
                          <button aria-label={`${t("Tazama wasifu")} ${tenant.name}`} className="row-action" onClick={() => { void showTenantProfile(tenant); }} title={t("Tazama wasifu")} type="button"><Icon name="dots" size={18} /></button>
                        )}
                      </td>
                    </tr>
                  ))}
                  {paginatedDashboardTenants.length === 0 && (
                    <tr><td className="empty-row" colSpan={7}>{t("Hakuna mpangaji aliyepatikana kwa utafutaji huu.")}</td></tr>
                  )}
                </tbody>
              </table>
            </div>
            <footer className="table-footer">
              <span>{t("Inaonyesha")} <strong>{paginatedDashboardTenants.length}</strong> {t("kati ya")} <strong>{visibleTenants.length}</strong> {t("wapangaji")} · {t("Jumla iliyolipwa mwezi huu")}: <strong>{formatCurrency(collectedPeriodRent)}</strong></span>
              <div><TablePagination onPageChange={setDashboardTenantPage} page={dashboardTenantPage} pageSize={dashboardTenantPageSize} t={t} total={visibleTenants.length} /><button className="text-link" onClick={() => { setActiveFilter("Wote"); setTenantListView("current"); setActiveView("Wapangaji"); }} type="button">{t("Orodha yote")} <Icon name="arrow" size={15} /></button></div>
            </footer>
          </section>

          <footer className="page-footer">
            <span>© 2026 MpangajiLink</span><span>{t("Imeundwa kwa wamiliki wa nyumba Tanzania")} <span className="footer-heart">♥</span></span>
          </footer>
            </>
          )}

          {activeView === "Majengo" && (
            <>
              <section className="page-header">
                <div><div className="eyebrow">{t("USIMAMIZI WA NYUMBA")}</div><h1>{t("Majengo")}</h1><p>{t("Dhibiti majengo, vyumba na hadhi zao.")}</p></div>
                <button className="button button-primary" onClick={() => setShowBuildingModal(true)} type="button"><Icon name="plus" size={17} /> {t("Ongeza Jengo Jipya")}</button>
              </section>
              <div aria-label={t("Chuja vyumba")} className="filter-tabs room-filter-tabs" role="tablist">
                {(["Vyote", "Wazi", "Kina Mpangaji"] as RoomFilter[]).map((filter) => (
                  <button aria-selected={roomFilter === filter} className={roomFilter === filter ? "filter-active" : ""} key={filter} onClick={() => setRoomFilter(filter)} role="tab" type="button">
                    {t(filter === "Kina Mpangaji" ? "Vina Mpangaji" : filter)}<span>{buildings.reduce((count, building) => count + building.rooms.filter((room) => filter === "Vyote" || room.status === filter).length, 0)}</span>
                  </button>
                ))}
              </div>
              <section className="building-grid">
                {buildings.map((building) => {
                  const occupied = building.rooms.filter((room) => room.status === "Kina Mpangaji").length;
                  const vacant = building.rooms.filter((room) => room.status === "Wazi").length;
                  const maintenance = building.rooms.filter((room) => room.status === "Matengenezo").length;
                  return (
                    <article className="panel building-card" key={building.id}>
                      <div className="building-card-head">
                        <span className="building-large-icon"><Icon name="building" size={24} /></span>
                        <div><h2>{building.name}</h2><p>{building.location}</p></div>
                        <div className="building-actions" ref={openBuildingMenu === String(building.id) ? buildingMenuRef : null}>
                          <button
                            aria-label={`${t("Chaguo za jengo")}: ${building.name}`}
                            aria-expanded={openBuildingMenu === String(building.id)}
                            aria-haspopup="menu"
                            aria-controls={`building-menu-${building.id}`}
                            className="building-menu-trigger"
                            onClick={() => setOpenBuildingMenu((current) => current === String(building.id) ? null : String(building.id))}
                            type="button"
                          >
                            <Icon name="more-vertical" size={19} />
                          </button>
                          {openBuildingMenu === String(building.id) && (
                            <div className="building-dropdown" id={`building-menu-${building.id}`} role="menu">
                              <button role="menuitem" onClick={() => { setOpenBuildingMenu(null); setBuildingToEdit(building); }} type="button">
                                <Icon name="edit" size={16} />{t("Hariri Jengo")}
                              </button>
                              <button className="building-delete-action" role="menuitem" onClick={() => { setOpenBuildingMenu(null); setBuildingToDelete(building); }} type="button">
                                <Icon name="trash" size={16} />{t("Futa Jengo")}
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="building-stats">
                        <div><span>{t("Vyumba vyote")}</span><strong>{building.rooms.length}</strong></div>
                        <div><span>{t("Vilivyokaliwa")}</span><strong className="stat-occupied">{occupied}</strong></div>
                        <div><span>{t("Vilivyo wazi")}</span><strong className="stat-vacant">{vacant}</strong></div>
                      </div>
                      <div className="room-status-summary"><span>{maintenance} {t("Vyumba vipo kwenye matengenezo")}</span><span>{t("Kodi huwekwa mpangaji akisajiliwa")}</span></div>
                      <div className="room-grid">
                        {building.rooms.filter((room) => roomFilter === "Vyote" || room.status === roomFilter).map((room) => {
                          const roomTenant = activeTenantByRoom.get(room.id);
                          return (
                          <div className="room-box" key={room.number}>
                            <div><strong>{room.number}</strong><span className={`room-status room-${room.status.toLowerCase().replace(/\s/g, "-")}`}>{t(room.status)}</span></div>
                            <strong className="room-rent">{room.rent > 0 ? formatCurrency(room.rent) : t("Kodi huwekwa mpangaji akisajiliwa")}</strong>
                            {roomTenant && <span className="room-tenant-name">{roomTenant.name}</span>}
                            {room.status === "Kina Mpangaji" && roomTenant && (
                              <button className="button button-move-out" onClick={() => setTenantToMoveOut(roomTenant)} type="button">{t("Hamisha Mpangaji")}</button>
                            )}
                            {room.status === "Wazi" && room.id && (
                              <button
                                className="button button-outline room-invite-button"
                                onClick={() => {
                                  if (!room.id) return;
                                  setCreatedInvite(null);
                                  setInviteRoom({ roomId: room.id, roomNumber: room.number, buildingName: building.name, rent: room.rent });
                                }}
                                type="button"
                              >
                                {t("Alika mpangaji")}
                              </button>
                            )}
                          </div>
                          );
                        })}
                      </div>
                    </article>
                  );
                })}
              </section>
            </>
          )}

          {activeView === "Wapangaji" && (
            <>
              <section className="page-header">
                <div><div className="eyebrow">{t("USIMAMIZI WA WAPANGAJI")}</div><h1>{t("Wapangaji")}</h1><p>{t("Orodha kamili na maelezo ya wapangaji.")}</p></div>
                <button className="button button-primary" onClick={() => setShowModal(true)} type="button"><Icon name="plus" size={17} /> {t("Sajili Mpangaji Mpya")}</button>
              </section>
              <section className="panel tenants-panel full-page-panel">
                <div className="panel-heading tenants-heading">
                  <div><h2>{t("Orodha ya wapangaji")}</h2><p>{activeTenants.length} {t("wapangaji")} · {formerTenants.length} {t("Waliohama")}</p></div>
                  <div className="tenant-tools">
                    <label className="search-field"><Icon name="search" size={17} /><input aria-label={t("Tafuta wapangaji")} onChange={(event) => { setSearch(event.target.value); setTenantPage(0); setFormerTenantPage(0); }} placeholder={t("Tafuta jina, chumba au simu...")} value={search} /></label>
                    <label className="month-filter"><Icon name="calendar" size={16} /><span className="sr-only">{t("Chagua mwezi")}</span><input aria-label={t("Chagua mwezi")} onChange={(event) => setSelectedPeriod(event.target.value)} type="month" value={selectedPeriod} /></label>
                  </div>
                </div>
                <div style={{ alignItems: "flex-end", borderBottom: "1px solid #edf1ee", display: "flex", flexWrap: "wrap" }}>
                  <div aria-label={t("Orodha ya wapangaji")} className="filter-tabs tenant-list-tabs" role="tablist" style={{ borderBottom: 0, gap: 18, padding: "12px 18px 0" }}>
                    {([
                      { view: "current" as const, label: "Wapangaji wa sasa", count: activeTenants.length },
                      { view: "former" as const, label: "Waliohama", count: formerTenants.length },
                    ]).map(({ view, label, count }) => (
                      <button aria-selected={tenantListView === view} className={tenantListView === view ? "filter-active" : ""} key={view} onClick={() => setTenantListView(view)} role="tab" type="button">
                        {t(label)}<span>{count}</span>
                      </button>
                    ))}
                  </div>
                  {tenantListView === "current" && (
                    <div aria-label={t("Chuja wapangaji")} className="filter-tabs" role="tablist" style={{ borderBottom: 0, gap: 18, padding: "12px 18px 0" }}>
                      {["Wote", "Waliolipa", "Wanaodaiwa"].map((filter) => (
                        <button aria-selected={activeFilter === filter} className={activeFilter === filter ? "filter-active" : ""} key={filter} onClick={() => { setActiveFilter(filter); setTenantPage(0); }} role="tab" type="button">
                          {t(filter)}<span>{filter === "Wote" ? activeTenants.length : filter === "Waliolipa" ? paidCount : owedCount}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <div className="table-scroll">
                  <table>
                    <thead><tr><th>{t("MPANGAJI")}</th><th>{t("Chumba / jengo")}</th><th>{t("Kodi ya mkataba")}</th><th>{t("Malipo ya mwezi")}</th><th>{t("Maendeleo")}</th><th>{t("HALI")}</th><th /></tr></thead>
                    <tbody>{paginatedTenantRows.map((tenant) => (
                      <tr key={tenant.id}>
                        <td><button className="tenant-link" onClick={() => { void showTenantProfile(tenant); }} type="button"><span className={`avatar avatar-${tenant.color}`}>{tenant.initials}</span><span><strong>{tenant.name}</strong><small>{tenant.phone}</small></span></button></td>
                        <td><span className="room-name">{tenant.room}</span><small className="table-subtext">{tenant.building}</small></td>
                        <td className="tenant-finance-cell"><strong>{formatCurrency(tenant.expectedTotal)}</strong><small>{t("Kodi ya mwezi")}: {formatCurrency(tenant.rent)} · {t("Salio la mkataba")}: {formatCurrency(tenant.balance)}</small></td>
                        <td className="tenant-finance-cell"><strong>{formatCurrency(tenant.monthlyPaid)} / {formatCurrency(tenant.rent)}</strong><small>{t("Deni la mwezi linalobaki")}: {formatCurrency(Math.max(0, tenant.rent - tenant.monthlyPaid))}</small></td>
                        <td><div className="tenant-payment-progress"><strong>{tenant.paidPercent.toFixed(1)}%</strong><span><i style={{ width: `${tenant.paidPercent}%` }} /></span><small>{paidMonthsLabel(tenant, t)}</small></div></td>
                        <td><span className={`status-pill ${tenant.movedOut ? "pill-moved-out" : tenantPeriodStatusClass(tenant)}`}><i />{tenant.movedOut ? t("Amehama") : tenantPeriodStatusText(tenant, t)}</span></td>
                        <td><div className="tenant-row-actions">
                          {tenant.leaseStatus === "ACTIVE" && <button className="button button-move-out" onClick={() => setTenantToMoveOut(tenant)} type="button">{t("Hamisha Mpangaji")}</button>}
                          <button className="row-action" aria-label={`${t("Tazama wasifu")} ${tenant.name}`} onClick={() => setSelectedTenant(tenant)} type="button"><Icon name="chevron" size={16} /></button>
                        </div></td>
                      </tr>
                    ))}{paginatedTenantRows.length === 0 && <tr><td className="empty-row" colSpan={7}>{t("Hakuna mpangaji aliyepatikana kwa utafutaji huu.")}</td></tr>}</tbody>
                  </table>
                </div>
                <TablePagination
                  onPageChange={tenantListView === "current" ? setTenantPage : setFormerTenantPage}
                  page={tenantListView === "current" ? tenantPage : formerTenantPage}
                  pageSize={tenantPageSize}
                  t={t}
                  total={tenantListRows.length}
                />
              </section>
            </>
          )}

          {activeView === "Malipo" && (
            <>
              <section className="page-header">
                <div><div className="eyebrow">{t("MALIPO YA KODI")}</div><h1>{t("Malipo")}</h1><p>{t("Fuatilia miamala na deni za wapangaji.")}</p></div>
                <div className="payment-page-actions">
                  <label className="month-filter"><Icon name="calendar" size={16} /><span className="sr-only">{t("Chagua mwezi")}</span><input aria-label={t("Chagua mwezi")} onChange={(event) => setSelectedPeriod(event.target.value)} type="month" value={selectedPeriod} /></label>
                  <button className="button button-primary" disabled={!tenants.some((tenant) => tenant.leaseActive && tenant.balance > 0)} onClick={() => setPaymentTenant(tenants.find((tenant) => tenant.leaseActive && tenant.balance > 0) || null)} type="button"><Icon name="plus" size={17} /> {t("Ongeza Malipo")}</button>
                </div>
              </section>
              <section className="stats-grid payment-stats">
                <article className="stat-card"><div className="stat-heading"><span>{t("JUMLA ILIYOLIPWA")}</span><span className="stat-icon stat-mint"><Icon name="check" /></span></div><strong className="stat-value">{formatCurrency(rentCollected)}</strong></article>
                <article className="stat-card"><div className="stat-heading"><span>{t("DENI LA MWEZI")}</span><span className="stat-icon stat-amber"><Icon name="wallet" /></span></div><strong className="stat-value">{formatCurrency(Math.max(0, expectedPeriodRent - collectedPeriodRent))}</strong></article>
                <article className="stat-card"><div className="stat-heading"><span>{t("MIAMALA")}</span><span className="stat-icon stat-lilac"><Icon name="grid" /></span></div><strong className="stat-value">{monthlyReceiptCount}</strong></article>
              </section>
              <section className="panel full-page-panel">
                <div className="panel-heading tenants-heading"><div><h2>{t("Hali ya malipo kwa mwezi")}</h2><p>{new Intl.DateTimeFormat(dateLocale[locale], { month: "long", year: "numeric" }).format(new Date(`${selectedPeriod}-01T00:00:00`))} · {t("Jumla iliyolipwa mwezi huu")}: <strong>{formatCurrency(collectedPeriodRent)}</strong></p></div></div>
                <div className="table-scroll"><table><thead><tr><th>{t("MPANGAJI")}</th><th>{t("CHUMBA / JENGO")}</th><th>{t("Kodi inayotarajiwa")}</th><th>{t("Kiasi kilicholipwa")}</th><th>{t("Deni la mwezi linalobaki")}</th><th>{t("HALI")}</th><th>MALIPO</th></tr></thead><tbody>{paginatedPaymentTenants.map((tenant) => {
                  const monthlyBalance = tenant.leaseCoversPeriod ? Math.max(0, tenant.rent - tenant.monthlyPaid) : 0;
                  const monthlyStatus = !tenant.leaseCoversPeriod
                    ? tenant.leaseHasStarted ? "Nje ya kipindi cha mkataba" : `${t("Mkataba utaanza")}: ${tenant.leaseStart}`
                    : monthlyBalance === 0
                      ? t("Wamelipa")
                      : tenant.monthlyPaid > 0
                        ? t("Malipo ya sehemu")
                        : tenant.billingPeriodDue
                          ? t("Inadaiwa")
                          : t("Tarehe ya malipo haijafika");
                  const monthlyStatusClass = !tenant.leaseCoversPeriod
                    ? "pill-soon"
                    : monthlyBalance === 0
                      ? "pill-paid"
                      : tenant.monthlyPaid > 0 || !tenant.billingPeriodDue
                        ? "pill-soon"
                        : "pill-overdue";
                  return <tr key={tenant.id}><td><strong>{tenant.name}</strong></td><td>{tenant.room} · {tenant.building}</td><td className="rent-cell">{tenant.leaseCoversPeriod ? formatCurrency(tenant.rent) : "—"}</td><td className="rent-cell">{formatCurrency(tenant.monthlyPaid)}</td><td className="rent-cell">{tenant.leaseCoversPeriod ? formatCurrency(monthlyBalance) : "—"}</td><td><span className={`status-pill ${monthlyStatusClass}`}><i />{monthlyStatus}</span></td><td>{tenant.leaseActive && tenant.balance > 0 && <button className="button button-outline" onClick={() => setPaymentTenant(tenant)} type="button">{t("Malizia Malipo")}</button>}</td></tr>;
                })}{tenants.length === 0 && <tr><td className="empty-row" colSpan={7}>{t("Hakuna wapangaji waliokuwa kwenye mkataba katika mwezi huu.")}</td></tr>}</tbody></table></div>
                <TablePagination onPageChange={setPaymentTenantPage} page={paymentTenantPage} pageSize={paymentTenantPageSize} t={t} total={tenants.length} />
              </section>
              <section className="panel full-page-panel">
                <div className="panel-heading tenants-heading"><div><h2>{t("Mgao wa malipo kwa mwezi")}</h2><p>{t("Orodha ya shughuli za mwezi uliochaguliwa")}</p></div></div>
                <div className="table-scroll"><table><thead><tr><th>{t("MPANGAJI")}</th><th>{t("Chumba")}</th><th>{t("KIASI")}</th><th>{t("NJIA")}</th><th>{t("KUMBUKUMBU")}</th><th>{t("Mwezi wa kodi")}</th><th>{t("Tarehe ya malipo")}</th><th>{t("HALI")}</th><th>{t("Stakabadhi")}</th></tr></thead><tbody>{paginatedMonthlyTransactions.map((transaction) => (
                  <tr key={transaction.id}><td><strong>{transaction.tenantName}</strong></td><td>{transaction.room}</td><td className="rent-cell">{formatCurrency(transaction.amount)}</td><td>{transaction.method}</td><td>{transaction.reference}</td><td>{billingRangeLabel(transaction, transactions, locale, dateLocale)}</td><td>{transaction.date}</td><td><span className={`status-pill ${transaction.status === "Imerekodiwa" ? "pill-paid" : "pill-overdue"}`}><i />{t(transaction.status)}</span></td><td><a href={`/api/receipts/${encodeURIComponent(String(transaction.receiptId ?? transaction.id))}?locale=${locale}`} rel="noreferrer" target="_blank">{t("Pakua PDF")}</a></td></tr>
                ))}{monthlyTransactions.length === 0 && <tr><td className="empty-row" colSpan={9}>{t("Hakuna malipo yaliyorekodiwa kwa mwezi huu.")}</td></tr>}</tbody></table></div>
                <TablePagination onPageChange={setTransactionPage} page={transactionPage} pageSize={transactionPageSize} t={t} total={monthlyTransactions.length} />
              </section>
            </>
          )}

          {activeView === "Ukumbusho" && (
            <>
              <section className="page-header"><div><div className="eyebrow">{t("UKUMBUSHO WA Kodi")}</div><h1>{t("Ukumbusho")}</h1><p>{t("Wapangaji wanaokaribia kuisha kodi na waliochelewa.")}</p></div></section>
              <section className="reminder-columns">
                <article className="panel reminder-column">
                  <div className="panel-heading"><div><h2>{t("Wanaokaribia kuisha")}</h2><p>{t("Siku 3–4 kabla ya tarehe ya mwisho")}</p></div><span className="reminder-count">{expiringTenants.length}</span></div>
                  {paginatedExpiringTenants.map((tenant) => (
                    <div className="message-card" key={tenant.id}>
                      <div className="tenant-cell"><span className={`avatar avatar-${tenant.color}`}>{tenant.initials}</span><span><strong>{tenant.name}</strong><small>{tenant.room} · {tenant.building}</small></span></div>
                      <p className="reminder-message">Habari {tenant.name}, ukumbusho wa wema: muda wako wa kodi utaisha tarehe {tenant.due}. Tafadhali tunza kodi au lipa kwa njia yoyote ulioipendelea ili kuepuka kuvuruga makazi yako.</p>
                      <div className="message-actions">
                        <button className="button button-outline" onClick={() => { void navigator.clipboard?.writeText(`Habari ${tenant.name}, ukumbusho wa wema: muda wako wa kodi utaisha tarehe ${tenant.due}. Tafadhali tunza kodi au lipa kwa njia yoyote ulioipendelea.`); setToast("Ujumbe umenakiliwa."); window.setTimeout(() => setToast(""), 3200); }} type="button">Nakili Ujumbe</button>
                        <a className="button button-primary" href={`https://wa.me/255${tenant.phone.replace(/[^0-9]/g, "").replace(/^0/, "")}?text=${encodeURIComponent(`Habari ${tenant.name}, ukumbusho wa wema: muda wako wa kodi utaisha tarehe ${tenant.due}. Tafadhali lipa ili kuepuka kuvuruga makazi yako.`)}`} target="_blank" rel="noreferrer">Tuma WhatsApp</a>
                      </div>
                    </div>
                  ))}
                  <TablePagination onPageChange={setExpiringTenantPage} page={expiringTenantPage} pageSize={reminderPageSize} t={t} total={expiringTenants.length} />
                </article>
                <article className="panel reminder-column">
                  <div className="panel-heading"><div><h2>{t("Waliochelewa")}</h2><p>{t("Ufuatiliaji wa mara moja")}</p></div><span className="reminder-count overdue-count">{owedCount}</span></div>
                  {paginatedOverdueTenants.map((tenant) => {
                  const monthlyBalance = Math.max(0, tenant.rent - tenant.monthlyPaid);
                  const balanceLabel = new Intl.NumberFormat("en-TZ").format(monthlyBalance);
                  const message = `Habari ${tenant.name}, kodi ya chumba ${tenant.room} imechelewa. Tafadhali wasiliana na mwenye nyumba na lipa TZS ${balanceLabel} iliyobaki haraka iwezekanavyo.`;
                  return <div className="message-card overdue-card" key={tenant.id}><div className="tenant-cell"><span className={`avatar avatar-${tenant.color}`}>{tenant.initials}</span><span><strong>{tenant.name}</strong><small>{tenant.room} · {tenant.building}</small></span></div><p className="reminder-message">{message}</p><div className="message-actions"><button className="button button-outline" onClick={() => { void navigator.clipboard?.writeText(message); setToast("Ujumbe umenakiliwa."); window.setTimeout(() => setToast(""), 3200); }} type="button">Nakili Ujumbe</button><a className="button button-primary" href={`https://wa.me/255${tenant.phone.replace(/[^0-9]/g, "").replace(/^0/, "")}?text=${encodeURIComponent(message)}`} target="_blank" rel="noreferrer">Tuma WhatsApp</a></div></div>;
                  })}
                  <TablePagination onPageChange={setOverdueTenantPage} page={overdueTenantPage} pageSize={reminderPageSize} t={t} total={overdueReminderTenants.length} />
                </article>
              </section>
            </>
          )}
        </div>
      </section>

      {showModal && <Modal buildings={buildings} onClose={() => setShowModal(false)} onSubmit={addTenant} />}
      {showBuildingModal && <BuildingModal onClose={() => setShowBuildingModal(false)} onSubmit={addBuilding} />}
      {buildingToEdit && <EditBuildingModal building={buildingToEdit} onClose={() => setBuildingToEdit(null)} onSubmit={editBuilding} saving={savingBuilding} />}
      {tenantToMoveOut && <MoveOutModal tenant={tenantToMoveOut} onClose={() => setTenantToMoveOut(null)} onSubmit={moveOutTenant} saving={movingOut} />}
      {buildingToDelete && (
        <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !deletingBuilding) setBuildingToDelete(null); }}>
          <section aria-labelledby="delete-building-title" aria-modal="true" className="modal-card" role="alertdialog">
            <div className="modal-heading"><div><span className="eyebrow">{t("TAHADHARI")}</span><h2 id="delete-building-title">{t("Futa jengo?")}</h2></div><button aria-label={t("Funga dirisha")} className="icon-button" disabled={deletingBuilding} onClick={() => setBuildingToDelete(null)} type="button"><Icon name="close" /></button></div>
            <div className="tenant-form">
              <p className="delete-warning">{t("Ukithibitisha, jengo hili, vyumba vyake, mikataba na miamala inayohusiana navyo vitaondolewa kabisa.")}</p>
              <p className="delete-building-name"><strong>{buildingToDelete.name}</strong></p>
              <div className="modal-actions"><button className="button button-quiet" disabled={deletingBuilding} onClick={() => setBuildingToDelete(null)} type="button">{t("Ghairi")}</button><button className="button button-danger" disabled={deletingBuilding} onClick={() => { void deleteBuilding(); }} type="button"><Icon name="trash" size={16} />{deletingBuilding ? t("Inafuta...") : t("Thibitisha")}</button></div>
            </div>
          </section>
        </div>
      )}
      {selectedTenant && <TenantProfileModal onAddPayment={(tenant) => { setSelectedTenant(null); setPaymentTenant(tenant); }} onClose={() => setSelectedTenant(null)} tenant={selectedTenant} transactions={transactions} />}
      {paymentTenant && <PaymentModal onClose={() => setPaymentTenant(null)} onSubmit={recordPayment} tenant={paymentTenant} />}
      {inviteRoom && <TenantInviteModal inviteUrl={createdInvite?.url ?? ""} onClose={() => { setInviteRoom(null); setCreatedInvite(null); }} onSubmit={createTenantInvite} room={inviteRoom} />}
      {showSupportModal && <SupportModal onClose={() => setShowSupportModal(false)} ownerName={ownerName} />}
      {showProfileSettings && <ProfileForm onClose={() => setShowProfileSettings(false)} />}
      {toast && <div aria-live="polite" className={`toast toast-${toastStatus}`} role={toastStatus === "error" ? "alert" : "status"}><span className="toast-check"><Icon name={toastStatus === "error" ? "close" : toastStatus === "success" ? "check" : "bell"} size={15} /></span>{toast}</div>}
    </main>
  );
}
