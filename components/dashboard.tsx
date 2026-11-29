"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { signOut } from "next-auth/react";
import { AppLocale, useUiPreferences } from "@/app/providers";

type PaymentStatus = "Imelipwa" | "Inadaiwa" | "Inakaribia";
type ViewName = "Muhtasari" | "Majengo" | "Wapangaji" | "Malipo" | "Ukumbusho";
type RoomStatus = "Wazi" | "Kina Mpangaji" | "Matengenezo";
type Room = { id?: string; number: string; status: RoomStatus; rent: number };
type Building = { id: string | number; name: string; location: string; rent: number; rooms: Room[] };
type Transaction = { id: string | number; leaseId?: string; period: string; tenantName: string; room: string; amount: number; method: string; reference: string; paidAt: string; date: string; status: "Imelipwa" | "Inadaiwa" };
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
  paidPercent: number;
  monthlyPaid: number;
  paidMonths: number;
  leaseMonths: number;
  leaseActive: boolean;
  leaseCoversPeriod: boolean;
  leaseHasStarted: boolean;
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
    status: "ACTIVE" | "ENDED";
    room: { id: string; number: string; building: { id: string; name: string } };
  }[];
};

type ApiPayment = {
  id: string;
  leaseId: string;
  period: string;
  amount: number;
  method: string;
  reference: string | null;
  paidAt: string;
  lease: { tenant: { name: string }; room: { number: string } };
};
type InviteRoom = { roomId: string; roomNumber: string; buildingName: string; rent: number };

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

const roomStatusToApi: Record<RoomStatus, ApiBuilding["rooms"][number]["status"]> = {
  Wazi: "VACANT",
  "Kina Mpangaji": "OCCUPIED",
  Matengenezo: "MAINTENANCE",
};

const paymentMethodToApi: Record<string, string> = {
  "M-Pesa": "MPESA",
  "Mixx by Yas": "MIXX_BY_YAS",
  "Airtel Money": "AIRTEL_MONEY",
  Benki: "BANK",
  "Taslimu (Cash)": "CASH",
};

async function apiRequest<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers },
  });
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
    item.leaseId === transaction.leaseId
    && item.paidAt === transaction.paidAt
    && item.method === transaction.method
    && item.reference === transaction.reference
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

function monthsInLease(startDate: string, endDate: string) {
  const start = new Date(startDate);
  const end = new Date(endDate);

  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) return 1;

  let months =
    (end.getUTCFullYear() - start.getUTCFullYear()) * 12
    + (end.getUTCMonth() - start.getUTCMonth());

  if (end.getUTCDate() < start.getUTCDate()) months -= 1;

  return Math.max(1, months);
}

function mapTenant(tenant: ApiTenant, payments: Transaction[], selectedPeriod: string): Tenant | null {
  const matchingLease = tenant.leases.find((candidate) => {
    const startPeriod = periodForDate(candidate.startDate);
    const endPeriod = periodForDate(candidate.endDate);
    return selectedPeriod >= startPeriod && selectedPeriod <= endPeriod;
  });
  const lease = matchingLease ?? tenant.leases[0];
  if (!lease) return null;
  const leaseStartPeriod = periodForDate(lease.startDate);
  const leaseEndPeriod = periodForDate(lease.endDate);
  const leaseCoversPeriod = matchingLease !== undefined && selectedPeriod >= leaseStartPeriod && selectedPeriod <= leaseEndPeriod;
  const nameParts = tenant.name.trim().split(/\s+/);
  const initials = nameParts.slice(0, 2).map((part) => part[0] ?? "").join("").toLocaleUpperCase("sw");
  const endDate = new Date(lease.endDate);
  const leasePayments = payments.filter((payment) => payment.leaseId === lease.id);
  const expectedTotal = lease.monthlyRent * monthsInLease(lease.startDate, lease.endDate);
  const paidTotal = leasePayments.reduce((total, payment) => total + payment.amount, 0);
  const monthlyPaid = leaseCoversPeriod
    ? leasePayments
      .filter((payment) => payment.period === selectedPeriod)
      .reduce((total, payment) => total + payment.amount, 0)
    : 0;
  const balance = Math.max(0, expectedTotal - paidTotal);
  const leaseMonths = monthsInLease(lease.startDate, lease.endDate);
  const paidMonths = Math.min(leaseMonths, Math.floor(paidTotal / lease.monthlyRent));
  const paidPercent = expectedTotal > 0 ? Math.min(100, (paidTotal / expectedTotal) * 100) : 0;
  const selectedMonthStart = new Date(`${selectedPeriod}-01T00:00:00Z`);
  const daysUntilEnd = Math.ceil((endDate.getTime() - selectedMonthStart.getTime()) / 86400000);
  const leaseHasStarted = selectedPeriod >= leaseStartPeriod;
  const status: PaymentStatus = !leaseHasStarted
    ? "Inakaribia"
    : leaseCoversPeriod && monthlyPaid >= lease.monthlyRent
      ? "Imelipwa"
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
    paidPercent,
    paidMonths,
    leaseMonths,
    monthlyPaid,
    leaseActive: lease.status === "ACTIVE" && leaseCoversPeriod,
    leaseCoversPeriod,
    leaseHasStarted,
    leaseStart: lease.startDate.slice(0, 10),
    leaseEnd: lease.endDate.slice(0, 10),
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
          <div className="form-note">
            Taarifa zitahifadhiwa kwenye akaunti yako. Namba ya kitambulisho itasimbwa kwa njia fiche.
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

function PaymentModal({
  tenant,
  billingPeriod,
  onClose,
  onSubmit,
}: {
  tenant: Tenant;
  billingPeriod: string;
  onClose: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  const { t } = useUiPreferences();
  const [monthsPaid, setMonthsPaid] = useState(1);
  const [lumpAmount, setLumpAmount] = useState(tenant.rent);

  function updateLumpAmount(value: string) {
    const amount = Number(value);
    setLumpAmount(Number.isFinite(amount) ? amount : 0);
    setMonthsPaid(amount > 0 ? Math.max(1, Math.floor(amount / tenant.rent)) : 1);
  }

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
            <strong className="payment-amount">{formatCurrency(tenant.rent)}</strong>
          </div>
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
          <div className="form-row">
            <label>
              {t("Mwezi wa kuanzia")}
              <input defaultValue={billingPeriod} name="billingPeriod" required type="month" />
            </label>
            <label>
              {t("Idadi ya Miezi")}
              <input max="120" min="1" name="monthsPaid" onChange={(event) => {
                const months = Math.max(1, Number(event.target.value) || 1);
                setMonthsPaid(months);
                setLumpAmount(months * tenant.rent);
              }} required type="number" value={monthsPaid} />
            </label>
          </div>
          <label>
            {t("Kiasi cha mkupuo (TZS)")}
            <input min={tenant.rent} name="amountPaid" onChange={(event) => updateLumpAmount(event.target.value)} required type="number" value={lumpAmount} />
          </label>
          <label>
            {t("Tarehe ya malipo")}
            <input defaultValue={new Date().toISOString().slice(0, 10)} name="paymentDate" required type="date" />
          </label>
          <div className="form-note">
            Malipo yatahusishwa kwa miezi {monthsPaid} kuanzia mwezi uliochaguliwa, jumla TZS {new Intl.NumberFormat("en-TZ").format(monthsPaid * tenant.rent)}.
          </div>
          <div className="modal-actions">
            <button className="button button-quiet" onClick={onClose} type="button">
              {t("Ghairi")}
            </button>
            <button className="button button-primary" type="submit">
              <Icon name="check" size={17} /> {t("Thibitisha malipo")}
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
          <label>{t("Jina la jengo")}<input autoFocus name="name" placeholder="Mf. Umoja Heights" required /></label>
          <label>Eneo la Dar es Salaam<input name="location" placeholder="Mf. Tegeta, Dar es Salaam" required /></label>
          <div className="form-row"><label>Idadi ya vyumba<input min="1" max="200" name="roomCount" required type="number" defaultValue="4" /></label><label>Kodi ya msingi (TZS)<input min="1" name="rent" required type="number" placeholder="450000" /></label></div>
          <div className="form-note">Vyumba vitaundwa kiotomatiki kwa msimbo wa jengo, kwa mfano A-01, A-02, A-03.</div>
          <div className="modal-actions"><button className="button button-quiet" onClick={onClose} type="button">{t("Ghairi")}</button><button className="button button-primary" type="submit"><Icon name="plus" size={17} /> {t("Ongeza Jengo Jipya")}</button></div>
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
        <div className="profile-identity"><span className={`avatar avatar-${tenant.color}`}>{tenant.initials}</span><div><strong>{tenant.name}</strong><span>{tenant.room} · {tenant.building}</span></div><span className={`status-pill ${!tenant.leaseHasStarted ? "pill-soon" : tenant.status === "Imelipwa" ? "pill-paid" : tenant.status === "Inadaiwa" ? "pill-overdue" : "pill-soon"}`}><i />{!tenant.leaseHasStarted ? `${t("Mkataba utaanza")}: ${tenant.leaseStart}` : tenant.status}</span></div>
        <div className="profile-payment-summary">
          <div><span>{t("Imelipwa jumla")}</span><strong>{formatCurrency(tenant.paidTotal)}</strong></div>
          <div><span>{t("Deni linalobaki")}</span><strong>{formatCurrency(tenant.balance)}</strong></div>
          <div><span>{t("Hali ya miezi")}</span><strong>{paidMonthsLabel(tenant, t)}</strong><small>{tenant.paidPercent.toFixed(1)}%</small></div>
          <button className="button button-primary" onClick={() => onAddPayment(tenant)} type="button">+ {t("Ongeza Malipo")}</button>
        </div>
        <div className="profile-grid">
          <div><span>{t("Simu")}</span><strong>{tenant.phone}</strong></div><div><span>{t("Barua pepe")}</span><strong>{tenant.email || "—"}</strong></div><div><span>{t("NIDA / namba ya kitambulisho")}</span><strong>{tenant.identityNumber || "—"}</strong></div><div><span>{t("Kodi kwa mwezi (TZS)")}</span><strong>{formatCurrency(tenant.rent)}</strong></div>
          <div><span>{t("Mdhamini")}</span><strong>{tenant.guarantorName || "—"}</strong><small>{tenant.guarantorPhone || ""}</small></div><div><span>{t("Mtu wa dharura")}</span><strong>{tenant.emergencyContactName || "—"}</strong><small>{tenant.emergencyContactPhone || ""}</small></div>
          <div><span>Kuanzia kodi</span><strong>{tenant.leaseStart || "—"}</strong></div><div><span>Kuisha kodi</span><strong>{tenant.leaseEnd || tenant.due}</strong></div>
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
  emailSent,
  onClose,
  onSubmit,
}: {
  room: InviteRoom;
  inviteUrl: string;
  emailSent: boolean;
  onClose: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  const { t } = useUiPreferences();
  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <section aria-labelledby="invite-modal-title" aria-modal="true" className="modal-card" onMouseDown={(event) => event.stopPropagation()} role="dialog">
        <div className="modal-heading">
          <div><span className="eyebrow">{t("MWALIKO WA MPANGAJI")}</span><h2 id="invite-modal-title">{inviteUrl ? t("Mwaliko umetengenezwa") : t("Tengeneza invite link")}</h2></div>
          <button aria-label={t("Funga dirisha")} className="icon-button" onClick={onClose} type="button"><Icon name="close" /></button>
        </div>
        {inviteUrl ? (
          <div className="tenant-form">
            <p className={emailSent ? "auth-success" : "auth-error"}>
              {emailSent ? "Kiungo kimetumwa kwa barua pepe ya mpangaji." : "Email haikutumwa. Nakili na utume kiungo hiki mwenyewe."}
            </p>
            <label>{t("Kiungo cha mwaliko")}<input readOnly value={inviteUrl} /></label>
            <p className="form-note">Kiungo kinaisha baada ya siku 7 na kinaweza kutumika mara moja.</p>
            <div className="modal-actions">
              <button className="button button-outline" onClick={() => { void navigator.clipboard.writeText(inviteUrl); }} type="button">{t("Nakili kiungo")}</button>
              <button className="button button-primary" onClick={onClose} type="button">{t("Imekamilika")}</button>
            </div>
          </div>
        ) : (
          <form className="tenant-form" onSubmit={onSubmit}>
            <p className="form-note">{room.buildingName} · Chumba {room.roomNumber} · {formatCurrency(room.rent)} kwa mwezi</p>
            <label>{t("Email ya mpangaji")}<input autoComplete="email" name="email" required type="email" /></label>
            <div className="form-row">
              <label>Tarehe ya kuanza<input defaultValue={new Date().toISOString().slice(0, 10)} name="startDate" required type="date" /></label>
              <label>Tarehe ya kuisha<input name="endDate" required type="date" /></label>
            </div>
            <label>Kodi kwa mwezi (TZS)<input defaultValue={room.rent} min="1" name="monthlyRent" required type="number" /></label>
            <div className="modal-actions"><button className="button button-quiet" onClick={onClose} type="button">{t("Ghairi")}</button><button className="button button-primary" type="submit">{t("Tuma mwaliko")}</button></div>
          </form>
        )}
      </section>
    </div>
  );
}

export default function Dashboard({ ownerName }: { ownerName: string }) {
  const { locale, theme, setLocale, toggleTheme, t } = useUiPreferences();
  const [tenantRecords, setTenantRecords] = useState<ApiTenant[]>([]);
  const [buildings, setBuildings] = useState<Building[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [selectedPeriod, setSelectedPeriod] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  });
  const [activeView, setActiveView] = useState<ViewName>("Muhtasari");
  const [showBuildingModal, setShowBuildingModal] = useState(false);
  const [selectedTenant, setSelectedTenant] = useState<Tenant | null>(null);
  const [activeFilter, setActiveFilter] = useState("Wote");
  const [search, setSearch] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [paymentTenant, setPaymentTenant] = useState<Tenant | null>(null);
  const [inviteRoom, setInviteRoom] = useState<InviteRoom | null>(null);
  const [createdInvite, setCreatedInvite] = useState<{ url: string; emailSent: boolean } | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [showSupportModal, setShowSupportModal] = useState(false);
  const [toast, setToast] = useState("");
  const [loading, setLoading] = useState(true);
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

  async function refreshDashboard() {
    try {
      const [buildingResult, tenantResult, paymentResult] = await Promise.all([
        apiRequest<{ buildings: ApiBuilding[] }>("/api/buildings"),
        apiRequest<{ tenants: ApiTenant[] }>("/api/tenants"),
        apiRequest<{ payments: ApiPayment[] }>("/api/payments"),
      ]);
      setBuildings(buildingResult.buildings.map(mapBuilding));
      setTenantRecords(tenantResult.tenants);
      setTransactions(paymentResult.payments.map((payment) => ({
        id: payment.id,
        leaseId: payment.leaseId,
        period: periodForDate(payment.period),
        tenantName: payment.lease.tenant.name,
        room: payment.lease.room.number,
        amount: payment.amount,
        method: payment.method,
        reference: payment.reference || "—",
        paidAt: payment.paidAt,
        date: new Date(payment.paidAt).toLocaleDateString("sw-TZ", { day: "2-digit", month: "short", year: "numeric" }),
        status: "Imelipwa",
      })));
    } catch (error) {
      setToast(error instanceof Error ? error.message : "Imeshindikana kupakia taarifa.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refreshDashboard();
  }, []);

  const tenants = useMemo(
    () => tenantRecords
      .map((tenant) => mapTenant(tenant, transactions, selectedPeriod))
      .filter((tenant): tenant is Tenant => tenant !== null),
    [tenantRecords, transactions, selectedPeriod],
  );
  const monthlyTransactions = useMemo(
    () => transactions.filter((transaction) => transaction.period === selectedPeriod),
    [transactions, selectedPeriod],
  );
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
  const expectedPeriodRent = tenants.reduce((total, tenant) => total + (tenant.leaseCoversPeriod ? tenant.rent : 0), 0);
  const collectedPeriodRent = monthlyTransactions.reduce((total, transaction) => total + transaction.amount, 0);
  const hasPreviousMonthData = previousMonthTransactions.length > 0 && previousMonthCollected > 0;
  const previousMonthChange = hasPreviousMonthData
    ? ((collectedPeriodRent - previousMonthCollected) / previousMonthCollected) * 100
    : null;
  const expectedTermRent = tenants.reduce((total, tenant) => total + tenant.expectedTotal, 0);
  const collectedTermRent = tenants.reduce((total, tenant) => total + tenant.paidTotal, 0);

  const visibleTenants = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("sw");
    return tenants.filter((tenant) => {
      const matchesFilter =
        activeFilter === "Wote" ||
        (activeFilter === "Wamelipa" && tenant.status === "Imelipwa") ||
        (activeFilter === "Wanaodaiwa" && tenant.status === "Inadaiwa");
      const matchesSearch =
        !query ||
        `${tenant.name} ${tenant.room} ${tenant.building} ${tenant.phone}`
          .toLocaleLowerCase("sw")
          .includes(query);
      return matchesFilter && matchesSearch;
    });
  }, [activeFilter, search, tenants]);

  async function addTenant(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const leaseStart = String(formData.get("leaseStart"));
    const leaseEnd = String(formData.get("leaseEnd"));
    if (leaseEnd <= leaseStart) {
      setToast("Tarehe ya kuisha kodi lazima iwe baada ya tarehe ya kuanza.");
      window.setTimeout(() => setToast(""), 3200);
      return;
    }
    try {
      await apiRequest("/api/tenants", {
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
      await refreshDashboard();
      setShowModal(false);
      setToast("Mpangaji amehifadhiwa.");
    } catch (error) {
      setToast(error instanceof Error ? error.message : "Imeshindikana kuhifadhi mpangaji.");
    }
    window.setTimeout(() => setToast(""), 3200);
  }

  async function addBuilding(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const name = String(formData.get("name")).trim();
    const roomCount = Number(formData.get("roomCount"));
    const rent = Number(formData.get("rent"));
    try {
      await apiRequest("/api/buildings", {
        method: "POST",
        body: JSON.stringify({ name, location: String(formData.get("location")), roomCount, rent }),
      });
      await refreshDashboard();
      setShowBuildingModal(false);
      setToast(`Jengo ${name} limehifadhiwa na vyumba ${roomCount} vimeundwa.`);
    } catch (error) {
      setToast(error instanceof Error ? error.message : "Imeshindikana kuhifadhi jengo.");
    }
    window.setTimeout(() => setToast(""), 3200);
  }

  async function recordPayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!paymentTenant?.leaseId) {
      setToast("Mkataba wa mpangaji haupatikani.");
      return;
    }
    const formData = new FormData(event.currentTarget);
    const paymentMethod = String(formData.get("paymentMethod"));
    try {
      await apiRequest("/api/payments", {
        method: "POST",
        body: JSON.stringify({
          leaseId: paymentTenant.leaseId,
          method: paymentMethodToApi[paymentMethod],
          reference: String(formData.get("paymentReference")) || undefined,
          paidAt: String(formData.get("paymentDate")),
          period: String(formData.get("billingPeriod")),
          monthsPaid: Number(formData.get("monthsPaid")),
          amountPaid: Number(formData.get("amountPaid")),
        }),
      });
      await refreshDashboard();
      setPaymentTenant(null);
      setToast(`Malipo ya ${paymentTenant.name} yamehifadhiwa.`);
    } catch (error) {
      setToast(error instanceof Error ? error.message : "Imeshindikana kuhifadhi malipo.");
    }
    window.setTimeout(() => setToast(""), 3200);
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
      setToast(error instanceof Error ? error.message : "Imeshindikana kupakia wasifu.");
    }
  }

  async function updateRoomStatus(room: Room, status: RoomStatus) {
    if (!room.id) return;
    try {
      await apiRequest(`/api/rooms/${room.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: roomStatusToApi[status] }),
      });
      await refreshDashboard();
    } catch (error) {
      setToast(error instanceof Error ? error.message : "Imeshindikana kubadili hali ya chumba.");
    }
  }

  async function createTenantInvite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!inviteRoom) return;
    const formData = new FormData(event.currentTarget);
    try {
      const result = await apiRequest<{ inviteUrl: string; emailSent: boolean }>("/api/invitations", {
        method: "POST",
        body: JSON.stringify({
          roomId: inviteRoom.roomId,
          email: String(formData.get("email")),
          startDate: String(formData.get("startDate")),
          endDate: String(formData.get("endDate")),
          monthlyRent: Number(formData.get("monthlyRent")),
        }),
      });
      setCreatedInvite({ url: result.inviteUrl, emailSent: result.emailSent });
    } catch (error) {
      setToast(error instanceof Error ? error.message : "Imeshindikana kutengeneza mwaliko.");
    }
  }

  if (loading) {
    return <main className="auth-page"><p className="auth-message">Inapakia taarifa za dashibodi...</p></main>;
  }

  const paidCount = tenants.filter((tenant) => tenant.leaseCoversPeriod && tenant.monthlyPaid > 0).length;
  const partialPaidCount = tenants.filter((tenant) => tenant.leaseCoversPeriod && tenant.monthlyPaid > 0 && tenant.monthlyPaid < tenant.rent).length;
  const owedCount = tenants.filter((tenant) => tenant.leaseCoversPeriod && tenant.leaseHasStarted && tenant.monthlyPaid <= 0).length;
  const soonCount = tenants.filter((tenant) => tenant.leaseHasStarted && tenant.status === "Inakaribia").length;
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
          <button onClick={() => setShowSupportModal(true)} type="button">
            {t("Wasiliana nasi")} <Icon name="arrow" size={15} />
          </button>
        </div>

        <a className="profile-card" href="/profile">
        <span className="avatar avatar-owner">{ownerInitials}</span>
          <span className="profile-copy">
          <strong>{ownerName}</strong>
            <small>{t("Mwenye nyumba")}</small>
          </span>
          <Icon name="dots" size={18} />
        </a>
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
                setToast(t("Una vikumbusho 3 vinavyohitaji kuangaliwa."));
                window.setTimeout(() => setToast(""), 3200);
              }}
              type="button"
            >
              <Icon name="bell" size={19} /><i />
            </button>
            <div className="account-menu-wrap">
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
                <div className="account-dropdown" role="menu">
                  <a href="/profile" onClick={() => setAccountMenuOpen(false)} role="menuitem">{t("Profile")}</a>
                  <button onClick={() => { void signOut({ callbackUrl: "/login" }); }} role="menuitem" type="button">{t("Logout")}</button>
                </div>
              )}
            </div>
          </div>
        </header>

        <div className="dashboard-content">
          {activeView === "Muhtasari" && (
            <>
          <section className="welcome-row">
            <div>
              <div className="eyebrow">{todayLabel.toLocaleUpperCase("sw-TZ")} <span className="live-dot" /></div>
              <h1>{t("Habari za asubuhi,")} {ownerName.split(/\s+/)[0]} <span className="wave">✦</span></h1>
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
              <strong className="stat-value">{String(tenants.length).padStart(2, "0")} <small>{t("wapangaji")}</small></strong>
              <div className="stat-foot"><span className="neutral-dot">●</span><span>{t("katika majengo")} {buildings.length}</span></div>
              <div aria-hidden="true" className="sparkline spark-purple"><svg viewBox="0 0 100 30"><path d="M2 24 C15 24 14 17 26 19 S41 8 50 15 64 12 74 9 88 17 98 4" /></svg></div>
            </article>
            <article className="stat-card">
              <div className="stat-heading"><span>{t("WAMELIPA KODI")}</span><span className="stat-icon stat-mint"><Icon name="check" size={19} /></span></div>
              <strong className="stat-value">{String(paidCount).padStart(2, "0")} <small>/ {String(tenants.length).padStart(2, "0")} {t("wapangaji")}</small></strong>
              <div className="stat-foot"><span className="status-text paid-text">● {t("Wamelipa")}</span><span>{partialPaidCount > 0 ? `${partialPaidCount} ${t("malipo ya sehemu")}` : t("kipindi hiki")}</span></div>
              <div className="progress-track"><span style={{ width: `${tenants.length ? (paidCount / tenants.length) * 100 : 0}%` }} /></div>
            </article>
            <article className="stat-card">
              <div className="stat-heading"><span>{t("WANAODAIWA")}</span><span className="stat-icon stat-amber"><Icon name="calendar" size={18} /></span></div>
              <strong className="stat-value">{String(owedCount).padStart(2, "0")} <small>{t("hawajalipa")}</small></strong>
              <div className="stat-foot"><span className="status-text overdue-text">● Inadaiwa</span><span>{t("malipo ya mwezi huu")}</span></div>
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
                <span className="reminder-count">{tenants.filter((tenant) => tenant.leaseHasStarted && tenant.status === "Inakaribia").length}</span>
              </div>
              <div className="reminder-list">
                                {tenants.filter((tenant) => tenant.leaseHasStarted && tenant.status === "Inakaribia").slice(0, 3).map((tenant) => {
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
                {tenants.every((tenant) => tenant.status !== "Inakaribia") && (
                  <p className="empty-row">{t("Hakuna mkataba unaokaribia kuisha.")}</p>
                )}
              </div>
              <button
                className="text-link"
                onClick={() => {
                  setToast(t("Vikumbusho ni vya mfano; havijatumwa kwa mpangaji."));
                  window.setTimeout(() => setToast(""), 3200);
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
                    onChange={(event) => setSearch(event.target.value)}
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
              {["Wote", "Wamelipa", "Wanaodaiwa"].map((filter) => (
                <button
                  aria-selected={activeFilter === filter}
                  className={activeFilter === filter ? "filter-active" : ""}
                  key={filter}
                  onClick={() => setActiveFilter(filter)}
                  role="tab"
                  type="button"
                >
                  {t(filter)}
                  <span>{filter === "Wote" ? tenants.length : filter === "Wamelipa" ? paidCount : owedCount}</span>
                </button>
              ))}
            </div>

            <div className="table-scroll">
              <table>
                <thead>
                  <tr><th>{t("MPANGAJI")}</th><th>{t("CHUMBA / JENGO")}</th><th>{t("Kodi ya kipindi")}</th><th>{t("Imelipwa jumla")}</th><th>{t("Deni linalobaki")}</th><th>{t("Asilimia imelipwa")}</th><th>{t("Miezi iliyolipwa")}</th><th>{t("Imelipwa mwezi huu")}</th><th>{t("HALI")}</th><th /></tr>
                </thead>
                <tbody>
                  {visibleTenants.map((tenant) => (
                    <tr key={tenant.id}>
                      <td><div className="tenant-cell"><span className={`avatar avatar-${tenant.color}`}>{tenant.initials}</span><span><strong>{tenant.name}</strong><small>{tenant.phone}</small></span></div></td>
                      <td><span className="room-name">{tenant.room}</span><small className="table-subtext">{tenant.building}</small></td>
                      <td className="rent-cell">{formatCurrency(tenant.expectedTotal)}</td>
                      <td className="rent-cell">{formatCurrency(tenant.paidTotal)}</td>
                      <td className="rent-cell">{formatCurrency(tenant.balance)}</td>
                      <td><div className="tenant-payment-progress"><strong>{tenant.paidPercent.toFixed(1)}%</strong><span><i style={{ width: `${tenant.paidPercent}%` }} /></span></div></td>
                      <td><strong>{paidMonthsLabel(tenant, t)}</strong></td>
                      <td className="rent-cell">{formatCurrency(tenant.monthlyPaid)} <small className="table-subtext">/ {formatCurrency(tenant.rent)}</small></td>
                      <td><span className={`status-pill ${!tenant.leaseHasStarted ? "pill-soon" : tenant.status === "Imelipwa" ? "pill-paid" : "pill-overdue"}`}><i />{!tenant.leaseHasStarted ? `${t("Mkataba utaanza")}: ${tenant.leaseStart}` : tenant.status === "Imelipwa" ? t("Wamelipa") : t("Hajalipa mwezi huu")}</span></td>
                      <td>
                        {tenant.status !== "Imelipwa" && tenant.leaseActive ? (
                          <button aria-label={`${t("Rekodi malipo")} ${tenant.name}`} className="row-action" onClick={() => setPaymentTenant(tenant)} title={t("Rekodi malipo")} type="button"><Icon name="wallet" size={17} /></button>
                        ) : (
                          <button aria-label={`${t("Tazama wasifu")} ${tenant.name}`} className="row-action" onClick={() => { void showTenantProfile(tenant); }} title={t("Tazama wasifu")} type="button"><Icon name="dots" size={18} /></button>
                        )}
                      </td>
                    </tr>
                  ))}
                  {visibleTenants.length === 0 && (
                    <tr><td className="empty-row" colSpan={10}>{t("Hakuna mpangaji aliyepatikana kwa utafutaji huu.")}</td></tr>
                  )}
                </tbody>
              </table>
            </div>
            <footer className="table-footer">
              <span>{t("Inaonyesha")} <strong>{visibleTenants.length}</strong> {t("kati ya")} <strong>{tenants.length}</strong> {t("wapangaji")} · {t("Jumla iliyolipwa mwezi huu")}: <strong>{formatCurrency(collectedPeriodRent)}</strong></span>
              <button className="text-link" onClick={() => setActiveFilter("Wote")} type="button">{t("Orodha yote")} <Icon name="arrow" size={15} /></button>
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
                <div><div className="eyebrow">USIMAMIZI WA NYUMBA</div><h1>{t("Majengo")}</h1><p>{t("Dhibiti majengo, vyumba na hadhi zao.")}</p></div>
                <button className="button button-primary" onClick={() => setShowBuildingModal(true)} type="button"><Icon name="plus" size={17} /> {t("Ongeza Jengo Jipya")}</button>
              </section>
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
                        <button aria-label={`Chaguo za ${building.name}`} className="icon-button" type="button"><Icon name="dots" /></button>
                      </div>
                      <div className="building-stats">
                        <div><span>{t("Vyumba vyote")}</span><strong>{building.rooms.length}</strong></div>
                        <div><span>{t("Vilivyokaliwa")}</span><strong className="stat-occupied">{occupied}</strong></div>
                        <div><span>{t("Vilivyo wazi")}</span><strong className="stat-vacant">{vacant}</strong></div>
                      </div>
                      <div className="room-status-summary"><span>{maintenance} yamefungwa kwa matengenezo</span><strong>{formatCurrency(building.rent)}</strong></div>
                      <div className="room-grid">
                        {building.rooms.map((room) => (
                          <div className="room-box" key={room.number}>
                            <div><strong>{room.number}</strong><span className={`room-status room-${room.status.toLowerCase().replace(/\s/g, "-")}`}>{room.status}</span></div>
                            <strong>{formatCurrency(room.rent)}</strong>
                            <select
                              aria-label={`Badili hadhi ya chumba ${room.number}`}
                              value={room.status}
                              onChange={(event) => { void updateRoomStatus(room, event.target.value as RoomStatus); }}
                            >
                              <option>Wazi</option><option>Kina Mpangaji</option><option>Matengenezo</option>
                            </select>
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
                                Alika mpangaji
                              </button>
                            )}
                          </div>
                        ))}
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
                  <div><h2>{t("Orodha ya wapangaji")}</h2><p>{tenants.length} {t("wapangaji")} wameandikishwa</p></div>
                  <div className="tenant-tools">
                    <label className="search-field"><Icon name="search" size={17} /><input aria-label={t("Tafuta wapangaji")} onChange={(event) => setSearch(event.target.value)} placeholder={t("Tafuta jina, chumba au simu...")} value={search} /></label>
                    <label className="month-filter"><Icon name="calendar" size={16} /><span className="sr-only">{t("Chagua mwezi")}</span><input aria-label={t("Chagua mwezi")} onChange={(event) => setSelectedPeriod(event.target.value)} type="month" value={selectedPeriod} /></label>
                  </div>
                </div>
                <div className="table-scroll">
                  <table>
                    <thead><tr><th>{t("MPANGAJI")}</th><th>{t("Chumba")}</th><th>{t("Kodi ya kipindi")}</th><th>{t("Imelipwa jumla")}</th><th>{t("Deni linalobaki")}</th><th>{t("Asilimia imelipwa")}</th><th>{t("Miezi iliyolipwa")}</th><th>{t("Imelipwa mwezi huu")}</th><th>{t("HALI")}</th><th /></tr></thead>
                    <tbody>{tenants.filter((tenant) => `${tenant.name} ${tenant.room} ${tenant.phone}`.toLowerCase().includes(search.toLowerCase())).map((tenant) => (
                      <tr key={tenant.id}>
                        <td><button className="tenant-link" onClick={() => { void showTenantProfile(tenant); }} type="button"><span className={`avatar avatar-${tenant.color}`}>{tenant.initials}</span><span><strong>{tenant.name}</strong><small>{tenant.phone}</small></span></button></td>
                        <td><span className="room-name">{tenant.room}</span><small className="table-subtext">{tenant.building}</small></td>
                        <td className="rent-cell">{formatCurrency(tenant.expectedTotal)}</td>
                        <td className="rent-cell">{formatCurrency(tenant.paidTotal)}</td>
                        <td className="rent-cell">{formatCurrency(tenant.balance)}</td>
                        <td><div className="tenant-payment-progress"><strong>{tenant.paidPercent.toFixed(1)}%</strong><span><i style={{ width: `${tenant.paidPercent}%` }} /></span></div></td>
                        <td><strong>{paidMonthsLabel(tenant, t)}</strong></td>
                        <td className="rent-cell">{formatCurrency(tenant.monthlyPaid)} / {formatCurrency(tenant.rent)}</td>
                        <td><span className={`status-pill ${!tenant.leaseHasStarted ? "pill-soon" : tenant.status === "Imelipwa" ? "pill-paid" : "pill-overdue"}`}><i />{!tenant.leaseHasStarted ? `${t("Mkataba utaanza")}: ${tenant.leaseStart}` : tenant.status === "Imelipwa" ? t("Wamelipa") : t("Hajalipa mwezi huu")}</span></td>
                        <td><button className="row-action" aria-label={`Angalia wasifu wa ${tenant.name}`} onClick={() => setSelectedTenant(tenant)} type="button"><Icon name="chevron" size={16} /></button></td>
                      </tr>
                    ))}</tbody>
                  </table>
                </div>
              </section>
            </>
          )}

          {activeView === "Malipo" && (
            <>
              <section className="page-header">
                <div><div className="eyebrow">{t("MALIPO YA KODI")}</div><h1>{t("Malipo")}</h1><p>{t("Fuatilia miamala na deni za wapangaji.")}</p></div>
                <div className="payment-page-actions">
                  <label className="month-filter"><Icon name="calendar" size={16} /><span className="sr-only">{t("Chagua mwezi")}</span><input aria-label={t("Chagua mwezi")} onChange={(event) => setSelectedPeriod(event.target.value)} type="month" value={selectedPeriod} /></label>
                  <button className="button button-primary" disabled={!tenants.some((tenant) => tenant.leaseActive && tenant.status !== "Imelipwa")} onClick={() => setPaymentTenant(tenants.find((tenant) => tenant.leaseActive && tenant.status !== "Imelipwa") || null)} type="button"><Icon name="plus" size={17} /> {t("Rekodi Malipo Mapya")}</button>
                </div>
              </section>
              <section className="stats-grid payment-stats">
                <article className="stat-card"><div className="stat-heading"><span>{t("JUMLA ILIYOLIPWA")}</span><span className="stat-icon stat-mint"><Icon name="check" /></span></div><strong className="stat-value">{formatCurrency(rentCollected)}</strong></article>
                <article className="stat-card"><div className="stat-heading"><span>{t("DENI LA MWEZI")}</span><span className="stat-icon stat-amber"><Icon name="wallet" /></span></div><strong className="stat-value">{formatCurrency(Math.max(0, expectedPeriodRent - collectedPeriodRent))}</strong></article>
                <article className="stat-card"><div className="stat-heading"><span>MIAMALA</span><span className="stat-icon stat-lilac"><Icon name="grid" /></span></div><strong className="stat-value">{monthlyTransactions.length}</strong></article>
              </section>
              <section className="panel full-page-panel">
                <div className="panel-heading tenants-heading"><div><h2>{t("Hali ya malipo kwa mwezi")}</h2><p>{new Intl.DateTimeFormat(dateLocale[locale], { month: "long", year: "numeric" }).format(new Date(`${selectedPeriod}-01T00:00:00`))} · {t("Jumla iliyolipwa mwezi huu")}: <strong>{formatCurrency(collectedPeriodRent)}</strong></p></div></div>
                <div className="table-scroll"><table><thead><tr><th>{t("MPANGAJI")}</th><th>{t("CHUMBA / JENGO")}</th><th>{t("Kodi inayotarajiwa")}</th><th>{t("Kiasi kilicholipwa")}</th><th>{t("Deni la mwezi linalobaki")}</th><th>{t("HALI")}</th></tr></thead><tbody>{tenants.map((tenant) => {
                  const monthlyBalance = tenant.leaseHasStarted ? Math.max(0, tenant.rent - tenant.monthlyPaid) : 0;
                  const monthlyStatus = !tenant.leaseHasStarted
                    ? `${t("Mkataba utaanza")}: ${tenant.leaseStart}`
                    : monthlyBalance === 0
                      ? t("Wamelipa")
                      : tenant.monthlyPaid > 0
                        ? t("Malipo ya sehemu")
                        : t("Hajalipa mwezi huu");
                  return <tr key={tenant.id}><td><strong>{tenant.name}</strong></td><td>{tenant.room} · {tenant.building}</td><td className="rent-cell">{tenant.leaseHasStarted ? formatCurrency(tenant.rent) : "—"}</td><td className="rent-cell">{formatCurrency(tenant.monthlyPaid)}</td><td className="rent-cell">{tenant.leaseHasStarted ? formatCurrency(monthlyBalance) : "—"}</td><td><span className={`status-pill ${!tenant.leaseHasStarted ? "pill-soon" : monthlyBalance === 0 ? "pill-paid" : tenant.monthlyPaid > 0 ? "pill-soon" : "pill-overdue"}`}><i />{monthlyStatus}</span></td></tr>;
                })}{tenants.length === 0 && <tr><td className="empty-row" colSpan={6}>{t("Hakuna wapangaji waliokuwa kwenye mkataba katika mwezi huu.")}</td></tr>}</tbody></table></div>
              </section>
              <section className="panel full-page-panel">
                <div className="panel-heading tenants-heading"><div><h2>{t("Miamala ya kodi")}</h2><p>{t("Orodha ya shughuli za mwezi uliochaguliwa")}</p></div></div>
                <div className="table-scroll"><table><thead><tr><th>{t("MPANGAJI")}</th><th>{t("Chumba")}</th><th>{t("KIASI")}</th><th>{t("NJIA")}</th><th>{t("KUMBUKUMBU")}</th><th>{t("Mwezi wa kodi")}</th><th>{t("Tarehe ya malipo")}</th><th>{t("HALI")}</th></tr></thead><tbody>{monthlyTransactions.map((transaction) => (
                  <tr key={transaction.id}><td><strong>{transaction.tenantName}</strong></td><td>{transaction.room}</td><td className="rent-cell">{formatCurrency(transaction.amount)}</td><td>{transaction.method}</td><td>{transaction.reference}</td><td>{billingRangeLabel(transaction, transactions, locale, dateLocale)}</td><td>{transaction.date}</td><td><span className={`status-pill ${transaction.status === "Imelipwa" ? "pill-paid" : "pill-overdue"}`}><i />{transaction.status}</span></td></tr>
                ))}{monthlyTransactions.length === 0 && <tr><td className="empty-row" colSpan={8}>{t("Hakuna malipo yaliyorekodiwa kwa mwezi huu.")}</td></tr>}</tbody></table></div>
              </section>
            </>
          )}

          {activeView === "Ukumbusho" && (
            <>
              <section className="page-header"><div><div className="eyebrow">{t("UKUMBUSHO WA Kodi")}</div><h1>{t("Ukumbusho")}</h1><p>{t("Wapangaji wanaokaribia kuisha kodi na waliochelewa.")}</p></div></section>
              <section className="reminder-columns">
                <article className="panel reminder-column"><div className="panel-heading"><div><h2>{t("Wanaokaribia kuisha")}</h2><p>{t("Siku 3–4 kabla ya tarehe ya mwisho")}</p></div><span className="reminder-count">{tenants.filter((tenant) => tenant.leaseHasStarted && tenant.status === "Inakaribia").length}</span></div>{tenants.filter((tenant) => tenant.leaseHasStarted && tenant.status === "Inakaribia").map((tenant) => (
                  <div className="message-card" key={tenant.id}><div className="tenant-cell"><span className={`avatar avatar-${tenant.color}`}>{tenant.initials}</span><span><strong>{tenant.name}</strong><small>{tenant.room} · {tenant.building}</small></span></div><p className="reminder-message">Habari {tenant.name}, ukumbusho wa wema: muda wako wa kodi utaisha tarehe {tenant.due}. Tafadhali tunza kodi au lipa kwa njia yoyote ulioipendelea ili kuepuka kuvuruga makazi yako.</p><div className="message-actions"><button className="button button-outline" onClick={() => { void navigator.clipboard?.writeText(`Habari ${tenant.name}, ukumbusho wa wema: muda wako wa kodi utaisha tarehe ${tenant.due}. Tafadhali tunza kodi au lipa kwa njia yoyote ulioipendelea.`); setToast("Ujumbe umenakiliwa."); window.setTimeout(() => setToast(""), 3200); }} type="button">Nakili Ujumbe</button><a className="button button-primary" href={`https://wa.me/255${tenant.phone.replace(/[^0-9]/g, "").replace(/^0/, "")}?text=${encodeURIComponent(`Habari ${tenant.name}, ukumbusho wa wema: muda wako wa kodi utaisha tarehe ${tenant.due}. Tafadhali lipa ili kuepuka kuvuruga makazi yako.`)}`} target="_blank" rel="noreferrer">Tuma WhatsApp</a></div></div>
                ))}</article>
                <article className="panel reminder-column"><div className="panel-heading"><div><h2>{t("Waliochelewa")}</h2><p>{t("Ufuatiliaji wa mara moja")}</p></div><span className="reminder-count overdue-count">{owedCount}</span></div>{tenants.filter((tenant) => tenant.leaseHasStarted && tenant.status === "Inadaiwa").map((tenant) => (
                  <div className="message-card overdue-card" key={tenant.id}><div className="tenant-cell"><span className={`avatar avatar-${tenant.color}`}>{tenant.initials}</span><span><strong>{tenant.name}</strong><small>{tenant.room} · {tenant.building}</small></span></div><p className="reminder-message"><span style={{ display: "none" }}>deni</span>Habari {tenant.name}, kodi ya chumba {tenant.room} imechelewa. Tafadhali wasiliana na mwenye nyumba na lipa TZS {new Intl.NumberFormat("en-TZ").format(tenant.rent)} haraka iwezekanavyo.</p><div className="message-actions"><button className="button button-outline" onClick={() => { void navigator.clipboard?.writeText(`Habari ${tenant.name}, kodi ya chumba ${tenant.room} imechelewa. Tafadhali lipa TZS ${tenant.rent} haraka iwezekanavyo.`); setToast("Ujumbe umenakiliwa."); window.setTimeout(() => setToast(""), 3200); }} type="button">Nakili Ujumbe</button><a className="button button-primary" href={`https://wa.me/255${tenant.phone.replace(/[^0-9]/g, "").replace(/^0/, "")}?text=${encodeURIComponent(`Habari ${tenant.name}, kodi ya chumba ${tenant.room} imechelewa. Tafadhali lipa TZS ${tenant.rent} haraka iwezekanavyo.`)}`} target="_blank" rel="noreferrer">Tuma WhatsApp</a></div></div>
                ))}</article>
              </section>
            </>
          )}
        </div>
      </section>

      {showModal && <Modal buildings={buildings} onClose={() => setShowModal(false)} onSubmit={addTenant} />}
      {showBuildingModal && <BuildingModal onClose={() => setShowBuildingModal(false)} onSubmit={addBuilding} />}
      {selectedTenant && <TenantProfileModal onAddPayment={(tenant) => { setSelectedTenant(null); setPaymentTenant(tenant); }} onClose={() => setSelectedTenant(null)} tenant={selectedTenant} transactions={transactions} />}
      {paymentTenant && <PaymentModal billingPeriod={selectedPeriod} onClose={() => setPaymentTenant(null)} onSubmit={recordPayment} tenant={paymentTenant} />}
      {inviteRoom && <TenantInviteModal emailSent={createdInvite?.emailSent ?? false} inviteUrl={createdInvite?.url ?? ""} onClose={() => { setInviteRoom(null); setCreatedInvite(null); }} onSubmit={createTenantInvite} room={inviteRoom} />}
      {showSupportModal && <SupportModal onClose={() => setShowSupportModal(false)} ownerName={ownerName} />}
      {toast && <div aria-live="polite" className="toast"><span className="toast-check"><Icon name="check" size={15} /></span>{toast}</div>}
    </main>
  );
}
