"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { signOut } from "next-auth/react";

type PaymentStatus = "Imelipwa" | "Inadaiwa" | "Inakaribia";
type ViewName = "Muhtasari" | "Majengo" | "Wapangaji" | "Malipo" | "Ukumbusho";
type RoomStatus = "Wazi" | "Kina Mpangaji" | "Matengenezo";
type Room = { id?: string; number: string; status: RoomStatus; rent: number };
type Building = { id: string | number; name: string; location: string; rent: number; rooms: Room[] };
type Transaction = { id: string | number; leaseId?: string; tenantName: string; room: string; amount: number; method: string; reference: string; date: string; status: "Imelipwa" | "Inadaiwa" };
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

function mapTenant(tenant: ApiTenant, paidLeaseIds: Set<string>): Tenant | null {
  const lease = tenant.leases[0];
  if (!lease) return null;
  const nameParts = tenant.name.trim().split(/\s+/);
  const initials = nameParts.slice(0, 2).map((part) => part[0] ?? "").join("").toLocaleUpperCase("sw");
  const endDate = new Date(lease.endDate);
  const today = new Date();
  const status: PaymentStatus = paidLeaseIds.has(lease.id)
    ? "Imelipwa"
    : endDate.getTime() - today.getTime() < 5 * 24 * 60 * 60 * 1000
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
  { label: "Ukumbusho" as ViewName, icon: "bell", count: "3" },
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
            <span className="eyebrow">Wapangaji</span>
            <h2 id="modal-title">Ongeza mpangaji</h2>
          </div>
          <button aria-label="Funga dirisha" className="icon-button" onClick={onClose} type="button">
            <Icon name="close" />
          </button>
        </div>
        <form className="tenant-form" onSubmit={onSubmit}>
          <label>
            Jina kamili
            <input autoFocus name="name" placeholder="Mf. Amina Juma" required />
          </label>
          <label>
            Namba ya simu
            <input name="phone" placeholder="07XX XXX XXX" required />
          </label>
          <label>
            Barua pepe
            <input name="email" placeholder="amina@example.com" type="email" />
          </label>
          <label>
            NIDA / namba ya kitambulisho
            <input name="identityNumber" placeholder="Namba ya kitambulisho" required />
          </label>
          <div className="form-section-label">Taarifa za mdhamini</div>
          <div className="form-row">
            <label>
              Jina la mdhamini
              <input name="guarantorName" placeholder="Jina kamili" required />
            </label>
            <label>
              Simu ya mdhamini
              <input name="guarantorPhone" placeholder="07XX XXX XXX" required />
            </label>
          </div>
          <div className="form-section-label">Mtu wa dharura</div>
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
              Chumba kilicho wazi
              <select defaultValue="" name="roomId" required>
                <option disabled value="">Chagua chumba</option>
                {buildings.flatMap((building) => building.rooms
                  .filter((room) => room.status === "Wazi" && room.id)
                  .map((room) => (
                    <option key={room.id} value={room.id}>{building.name} · {room.number}</option>
                  )))}
              </select>
            </label>
            <label>
              Kodi kwa mwezi (TZS)
              <input min="1" name="rent" placeholder="450000" required type="number" />
            </label>
          </div>
          <div className="form-row">
            <label>
              Tarehe ya kuanza kodi
              <input name="leaseStart" required type="date" />
            </label>
            <label>
              Tarehe ya kuisha kodi
              <input name="leaseEnd" required type="date" />
            </label>
          </div>
          <div className="form-note">
            Taarifa zitahifadhiwa kwenye akaunti yako. Namba ya kitambulisho itasimbwa kwa njia fiche.
          </div>
          <div className="modal-actions">
            <button className="button button-quiet" onClick={onClose} type="button">
              Ghairi
            </button>
            <button className="button button-primary" type="submit">
              <Icon name="plus" size={17} /> Ongeza mpangaji
            </button>
          </div>
        </form>
      </section>
    </div>
  );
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
            <span className="eyebrow">Malipo ya mwezi</span>
            <h2 id="payment-modal-title">Rekodi malipo</h2>
          </div>
          <button aria-label="Funga dirisha" className="icon-button" onClick={onClose} type="button">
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
            Njia ya malipo
            <select defaultValue="" name="paymentMethod" required>
              <option disabled value="">Chagua njia ya malipo</option>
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
            Tarehe ya malipo
            <input defaultValue={new Date().toISOString().slice(0, 10)} name="paymentDate" required type="date" />
          </label>
          <div className="form-note">
            Hii ni rekodi ya mfano tu. Malipo hayathibitishwi wala kuhifadhiwa kwenye seva.
          </div>
          <div className="modal-actions">
            <button className="button button-quiet" onClick={onClose} type="button">
              Ghairi
            </button>
            <button className="button button-primary" type="submit">
              <Icon name="check" size={17} /> Thibitisha malipo
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

function BuildingModal({ onClose, onSubmit }: { onClose: () => void; onSubmit: (event: FormEvent<HTMLFormElement>) => void }) {
  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <section aria-labelledby="building-modal-title" aria-modal="true" className="modal-card" onMouseDown={(event) => event.stopPropagation()} role="dialog">
        <div className="modal-heading"><div><span className="eyebrow">Majengo</span><h2 id="building-modal-title">Ongeza Jengo Jipya</h2></div><button aria-label="Funga dirisha" className="icon-button" onClick={onClose} type="button"><Icon name="close" /></button></div>
        <form className="tenant-form" onSubmit={onSubmit}>
          <label>Jina la jengo<input autoFocus name="name" placeholder="Mf. Umoja Heights" required /></label>
          <label>Eneo la Dar es Salaam<input name="location" placeholder="Mf. Tegeta, Dar es Salaam" required /></label>
          <div className="form-row"><label>Idadi ya vyumba<input min="1" max="200" name="roomCount" required type="number" defaultValue="4" /></label><label>Kodi ya msingi (TZS)<input min="1" name="rent" required type="number" placeholder="450000" /></label></div>
          <div className="form-note">Vyumba vitaundwa kiotomatiki kwa msimbo wa jengo, kwa mfano A-01, A-02, A-03.</div>
          <div className="modal-actions"><button className="button button-quiet" onClick={onClose} type="button">Ghairi</button><button className="button button-primary" type="submit"><Icon name="plus" size={17} /> Ongeza jengo</button></div>
        </form>
      </section>
    </div>
  );
}

function TenantProfileModal({ tenant, onClose }: { tenant: Tenant; onClose: () => void }) {
  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <section aria-labelledby="tenant-profile-title" aria-modal="true" className="modal-card tenant-profile" onMouseDown={(event) => event.stopPropagation()} role="dialog">
        <div className="modal-heading"><div><span className="eyebrow">Wasifu wa mpangaji</span><h2 id="tenant-profile-title">{tenant.name}</h2></div><button aria-label="Funga dirisha" className="icon-button" onClick={onClose} type="button"><Icon name="close" /></button></div>
        <div className="profile-identity"><span className={`avatar avatar-${tenant.color}`}>{tenant.initials}</span><div><strong>{tenant.name}</strong><span>{tenant.room} · {tenant.building}</span></div><span className={`status-pill ${tenant.status === "Imelipwa" ? "pill-paid" : tenant.status === "Inadaiwa" ? "pill-overdue" : "pill-soon"}`}><i />{tenant.status}</span></div>
        <div className="profile-grid">
          <div><span>Simu</span><strong>{tenant.phone}</strong></div><div><span>Email</span><strong>{tenant.email || "—"}</strong></div><div><span>NIDA / kitambulisho</span><strong>{tenant.identityNumber || "—"}</strong></div><div><span>Kodi ya mwezi</span><strong>{formatCurrency(tenant.rent)}</strong></div>
          <div><span>Mdhamini</span><strong>{tenant.guarantorName || "—"}</strong><small>{tenant.guarantorPhone || ""}</small></div><div><span>Mtu wa dharura</span><strong>{tenant.emergencyContactName || "—"}</strong><small>{tenant.emergencyContactPhone || ""}</small></div>
          <div><span>Kuanzia kodi</span><strong>{tenant.leaseStart || "—"}</strong></div><div><span>Kuisha kodi</span><strong>{tenant.leaseEnd || tenant.due}</strong></div>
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
  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <section aria-labelledby="invite-modal-title" aria-modal="true" className="modal-card" onMouseDown={(event) => event.stopPropagation()} role="dialog">
        <div className="modal-heading">
          <div><span className="eyebrow">MWALIKO WA MPANGAJI</span><h2 id="invite-modal-title">{inviteUrl ? "Mwaliko umetengenezwa" : "Tengeneza invite link"}</h2></div>
          <button aria-label="Funga dirisha" className="icon-button" onClick={onClose} type="button"><Icon name="close" /></button>
        </div>
        {inviteUrl ? (
          <div className="tenant-form">
            <p className={emailSent ? "auth-success" : "auth-error"}>
              {emailSent ? "Kiungo kimetumwa kwa barua pepe ya mpangaji." : "Email haikutumwa. Nakili na utume kiungo hiki mwenyewe."}
            </p>
            <label>Kiungo cha mwaliko<input readOnly value={inviteUrl} /></label>
            <p className="form-note">Kiungo kinaisha baada ya siku 7 na kinaweza kutumika mara moja.</p>
            <div className="modal-actions">
              <button className="button button-outline" onClick={() => { void navigator.clipboard.writeText(inviteUrl); }} type="button">Nakili kiungo</button>
              <button className="button button-primary" onClick={onClose} type="button">Imekamilika</button>
            </div>
          </div>
        ) : (
          <form className="tenant-form" onSubmit={onSubmit}>
            <p className="form-note">{room.buildingName} · Chumba {room.roomNumber} · {formatCurrency(room.rent)} kwa mwezi</p>
            <label>Email ya mpangaji<input autoComplete="email" name="email" required type="email" /></label>
            <div className="form-row">
              <label>Tarehe ya kuanza<input defaultValue={new Date().toISOString().slice(0, 10)} name="startDate" required type="date" /></label>
              <label>Tarehe ya kuisha<input name="endDate" required type="date" /></label>
            </div>
            <label>Kodi kwa mwezi (TZS)<input defaultValue={room.rent} min="1" name="monthlyRent" required type="number" /></label>
            <div className="modal-actions"><button className="button button-quiet" onClick={onClose} type="button">Ghairi</button><button className="button button-primary" type="submit">Tuma mwaliko</button></div>
          </form>
        )}
      </section>
    </div>
  );
}

export default function Dashboard({ ownerName }: { ownerName: string }) {
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [buildings, setBuildings] = useState<Building[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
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
  const [toast, setToast] = useState("");
  const [loading, setLoading] = useState(true);
  const todayLabel = new Intl.DateTimeFormat("sw-TZ", {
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
      const now = new Date();
      const currentPeriod = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
      const currentPayments = paymentResult.payments.filter((payment) => payment.period.startsWith(currentPeriod));
      const paidLeaseIds = new Set(currentPayments.map((payment) => payment.leaseId));
      setBuildings(buildingResult.buildings.map(mapBuilding));
      setTenants(tenantResult.tenants
        .map((tenant) => mapTenant(tenant, paidLeaseIds))
        .filter((tenant): tenant is Tenant => tenant !== null));
      setTransactions(paymentResult.payments.map((payment) => ({
        id: payment.id,
        leaseId: payment.leaseId,
        tenantName: payment.lease.tenant.name,
        room: payment.lease.room.number,
        amount: payment.amount,
        method: payment.method,
        reference: payment.reference || "—",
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

  const paidCount = tenants.filter((tenant) => tenant.status === "Imelipwa").length;
  const owedCount = tenants.filter((tenant) => tenant.status === "Inadaiwa").length;
  const soonCount = tenants.filter((tenant) => tenant.status === "Inakaribia").length;
  const paidPercent = tenants.length ? (paidCount / tenants.length) * 100 : 0;
  const duePercent = tenants.length ? (owedCount / tenants.length) * 100 : 0;
  const rentCollected = tenants
    .filter((tenant) => tenant.status === "Imelipwa")
    .reduce((sum, tenant) => sum + tenant.rent, 0);

  return (
    <main className="app-shell">
      <aside className={`sidebar ${menuOpen ? "sidebar-open" : ""}`}>
        <a aria-label="MpangajiLink mwanzo" className="brand" href="#">
          <span className="brand-mark">
            <Icon name="building" size={21} />
          </span>
          <span>
            <strong>mpangaji<span>link</span></strong>
            <small>USIMAMIZI RAHISI</small>
          </span>
        </a>

        <div className="sidebar-label">MENYU KUU</div>
        <nav aria-label="Menyu kuu" className="main-nav">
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
              <span>{item.label}</span>
              {item.count && <span className="nav-count">{item.count}</span>}
            </button>
          ))}
        </nav>

        <div className="sidebar-label property-label">USIMAMIZI WA NYUMBA</div>
        <div className="property-switcher">
          <span className="property-icon"><Icon name="building" size={18} /></span>
          <span className="property-copy">
            <strong>Majengo yangu</strong>
            <small>{buildings.length} majengo</small>
          </span>
          <Icon name="chevron" size={16} />
        </div>

        <div className="sidebar-help">
          <div className="help-orbit">?</div>
          <strong>Unahitaji msaada?</strong>
          <p>Tuko hapa kukusaidia kusimamia nyumba zako.</p>
          <button
            onClick={() => {
              setToast("Karibu! Timu ya msaada itapatikana hivi karibuni.");
              window.setTimeout(() => setToast(""), 3200);
            }}
            type="button"
          >
            Wasiliana nasi <Icon name="arrow" size={15} />
          </button>
        </div>

        <a className="profile-card" href="/profile">
        <span className="avatar avatar-owner">{ownerInitials}</span>
          <span className="profile-copy">
          <strong>{ownerName}</strong>
            <small>Mwenye nyumba</small>
          </span>
          <Icon name="dots" size={18} />
        </a>
      </aside>

      <section className="main-area">
        <header className="topbar">
          <button
            aria-label="Fungua menyu"
            className="icon-button mobile-menu"
            onClick={() => setMenuOpen((open) => !open)}
            type="button"
          >
            <Icon name="menu" />
          </button>
          <div className="breadcrumb">
            <span>Dashibodi</span><Icon name="chevron" size={15} /><strong>{activeView}</strong>
          </div>
          <div className="topbar-actions">
            <span className="today-date"><Icon name="calendar" size={16} /> {todayLabel}</span>
            <button
              aria-label="Arifa 3"
              className="notification-button"
              onClick={() => {
                setToast("Una vikumbusho 3 vinavyohitaji kuangaliwa.");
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
                aria-label="Menyu ya akaunti"
                className="avatar avatar-top account-avatar-button"
                onClick={() => setAccountMenuOpen((open) => !open)}
                type="button"
              >
                {ownerInitials}
              </button>
              {accountMenuOpen && (
                <div className="account-dropdown" role="menu">
                  <a href="/profile" onClick={() => setAccountMenuOpen(false)} role="menuitem">Profile</a>
                  <button onClick={() => { void signOut({ callbackUrl: "/login" }); }} role="menuitem" type="button">Logout</button>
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
              <h1>Habari za asubuhi, {ownerName.split(/\s+/)[0]} <span className="wave">✦</span></h1>
              <p>Huu hapa muhtasari wa nyumba zako kwa mwezi huu.</p>
            </div>
            <button className="button button-primary" onClick={() => setShowModal(true)} type="button">
              <Icon name="plus" size={18} /> Ongeza mpangaji
            </button>
          </section>

          <section aria-label="Takwimu za mwezi" className="stats-grid">
            <article className="stat-card">
              <div className="stat-heading"><span>MAPATO YA MWEZI</span><span className="stat-icon stat-teal"><Icon name="wallet" size={18} /></span></div>
              <strong className="stat-value">{formatCurrency(rentCollected)}</strong>
              <div className="stat-foot"><span className="trend-up">↗ 8.2%</span><span>ukilinganisha na mwezi uliopita</span></div>
              <div aria-hidden="true" className="sparkline spark-green"><svg viewBox="0 0 100 30"><path d="M2 25 C15 22 17 12 30 18 S43 23 53 12 68 19 78 7 91 12 98 3" /></svg></div>
            </article>
            <article className="stat-card">
              <div className="stat-heading"><span>WAPANGAJI WOTE</span><span className="stat-icon stat-lilac"><Icon name="users" size={18} /></span></div>
              <strong className="stat-value">{String(tenants.length).padStart(2, "0")} <small>wapangaji</small></strong>
              <div className="stat-foot"><span className="neutral-dot">●</span><span>katika majengo {buildings.length}</span></div>
              <div aria-hidden="true" className="sparkline spark-purple"><svg viewBox="0 0 100 30"><path d="M2 24 C15 24 14 17 26 19 S41 8 50 15 64 12 74 9 88 17 98 4" /></svg></div>
            </article>
            <article className="stat-card">
              <div className="stat-heading"><span>WAMELIPA KODI</span><span className="stat-icon stat-mint"><Icon name="check" size={19} /></span></div>
              <strong className="stat-value">{String(paidCount).padStart(2, "0")} <small>/ {String(tenants.length).padStart(2, "0")} wapangaji</small></strong>
              <div className="stat-foot"><span className="status-text paid-text">● Wamelipa</span><span>kipindi hiki</span></div>
              <div className="progress-track"><span style={{ width: `${tenants.length ? (paidCount / tenants.length) * 100 : 0}%` }} /></div>
            </article>
            <article className="stat-card">
              <div className="stat-heading"><span>WANADAiwa</span><span className="stat-icon stat-amber"><Icon name="calendar" size={18} /></span></div>
              <strong className="stat-value">{String(owedCount).padStart(2, "0")} <small>hawajalipa</small></strong>
              <div className="stat-foot"><span className="status-text overdue-text">● Inadaiwa</span><span>malipo ya mwezi huu</span></div>
              <div className="due-mini"><span /><span /><span /><span /><span className="due-filled" /></div>
            </article>
          </section>

          <section className="middle-grid">
            <article className="panel rent-panel">
              <div className="panel-heading">
                <div><h2>Muhtasari wa kodi</h2><p>Hali ya malipo ya mwezi wa Novemba</p></div>
                <button aria-label="Chaguo zaidi" className="icon-button subtle-button" type="button"><Icon name="dots" /></button>
              </div>
              <div className="rent-summary">
                <div className="donut-chart" style={{ background: `conic-gradient(#4c9b78 0 ${paidPercent}%, #d89c65 ${paidPercent}% ${paidPercent + duePercent}%, #e8eee9 ${paidPercent + duePercent}% 100%)` }}><div><strong>{Math.round(paidPercent)}%</strong><small>IMELIPWA</small></div></div>
                <div className="rent-legend">
                  <div><span className="legend-dot legend-paid" /><span>Wamelipa</span><strong>{paidCount}</strong></div>
                  <div><span className="legend-dot legend-due" /><span>Hawajalipa</span><strong>{owedCount}</strong></div>
                  <div><span className="legend-dot legend-soon" /><span>Inakaribia</span><strong>{soonCount}</strong></div>
                </div>
              </div>
              <div className="rent-total"><span>Jumla ya kodi inayotarajiwa</span><strong>{formatCurrency(tenants.reduce((sum, tenant) => sum + tenant.rent, 0))}</strong></div>
            </article>

            <article className="panel reminders-panel">
              <div className="panel-heading">
                <div><h2>Vikumbusho vya karibu</h2><p>Wapangaji wanaohitaji ufuatiliaji</p></div>
                <span className="reminder-count">{tenants.filter((tenant) => tenant.status === "Inakaribia").length}</span>
              </div>
              <div className="reminder-list">
                {tenants.filter((tenant) => tenant.status === "Inakaribia").slice(0, 3).map((tenant) => {
                  const endDate = new Date(tenant.leaseEnd || "");
                  const daysLeft = Math.max(0, Math.ceil((endDate.getTime() - Date.now()) / 86400000));
                  return (
                    <div className="reminder-item" key={tenant.id}>
                      <span className="reminder-date"><strong>{endDate.toLocaleDateString("sw-TZ", { day: "2-digit" })}</strong><small>{endDate.toLocaleDateString("sw-TZ", { month: "short" }).toUpperCase()}</small></span>
                      <span className="reminder-info"><strong>{tenant.name}</strong><small>{tenant.building} · {tenant.room}</small></span>
                      <span className="reminder-days">Siku {daysLeft}</span>
                    </div>
                  );
                })}
                {tenants.every((tenant) => tenant.status !== "Inakaribia") && (
                  <p className="empty-row">Hakuna mkataba unaokaribia kuisha.</p>
                )}
              </div>
              <button
                className="text-link"
                onClick={() => {
                  setToast("Vikumbusho ni vya mfano; havijatumwa kwa mpangaji.");
                  window.setTimeout(() => setToast(""), 3200);
                }}
                type="button"
              >
                Angalia vikumbusho vyote <Icon name="arrow" size={16} />
              </button>
            </article>
          </section>

          <section className="panel tenants-panel">
            <div className="panel-heading tenants-heading">
              <div><h2>Wapangaji wangu</h2><p>Orodha ya wapangaji na hali ya malipo yao</p></div>
              <div className="tenant-tools">
                <label className="search-field">
                  <Icon name="search" size={17} />
                  <input
                    aria-label="Tafuta mpangaji au chumba"
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Tafuta mpangaji..."
                    value={search}
                  />
                </label>
                <button
                  className="button button-outline"
                  onClick={() => {
                    setToast("Ripoti ya malipo itaongezwa kwenye toleo lijalo.");
                    window.setTimeout(() => setToast(""), 3200);
                  }}
                  type="button"
                >
                  <Icon name="calendar" size={16} /> {new Intl.DateTimeFormat("sw-TZ", { month: "long", year: "numeric" }).format(new Date())}
                </button>
              </div>
            </div>

            <div aria-label="Chuja wapangaji" className="filter-tabs" role="tablist">
              {["Wote", "Wamelipa", "Wanaodaiwa"].map((filter) => (
                <button
                  aria-selected={activeFilter === filter}
                  className={activeFilter === filter ? "filter-active" : ""}
                  key={filter}
                  onClick={() => setActiveFilter(filter)}
                  role="tab"
                  type="button"
                >
                  {filter}
                  <span>{filter === "Wote" ? tenants.length : filter === "Wamelipa" ? paidCount : owedCount}</span>
                </button>
              ))}
            </div>

            <div className="table-scroll">
              <table>
                <thead>
                  <tr><th>MPANGAJI</th><th>CHUMBA / JENGO</th><th>KODI YA MWEZI</th><th>TAREHE YA KULIPA</th><th>HALI</th><th /></tr>
                </thead>
                <tbody>
                  {visibleTenants.map((tenant) => (
                    <tr key={tenant.id}>
                      <td><div className="tenant-cell"><span className={`avatar avatar-${tenant.color}`}>{tenant.initials}</span><span><strong>{tenant.name}</strong><small>{tenant.phone}</small></span></div></td>
                      <td><span className="room-name">{tenant.room}</span><small className="table-subtext">{tenant.building}</small></td>
                      <td className="rent-cell">{formatCurrency(tenant.rent)}</td>
                      <td><span className="due-date">{tenant.due}</span></td>
                      <td><span className={`status-pill ${tenant.status === "Imelipwa" ? "pill-paid" : tenant.status === "Inadaiwa" ? "pill-overdue" : "pill-soon"}`}><i />{tenant.status}</span></td>
                      <td>
                        {tenant.status !== "Imelipwa" ? (
                          <button aria-label={`Rekodi malipo ya ${tenant.name}`} className="row-action" onClick={() => setPaymentTenant(tenant)} title="Rekodi malipo" type="button"><Icon name="wallet" size={17} /></button>
                        ) : (
                          <button aria-label={`Tazama wasifu wa ${tenant.name}`} className="row-action" onClick={() => { void showTenantProfile(tenant); }} title="Tazama wasifu" type="button"><Icon name="dots" size={18} /></button>
                        )}
                      </td>
                    </tr>
                  ))}
                  {visibleTenants.length === 0 && (
                    <tr><td className="empty-row" colSpan={6}>Hakuna mpangaji aliyepatikana kwa utafutaji huu.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
            <footer className="table-footer">
              <span>Inaonyesha <strong>{visibleTenants.length}</strong> kati ya <strong>{tenants.length}</strong> wapangaji</span>
              <button className="text-link" onClick={() => setActiveFilter("Wote")} type="button">Orodha yote <Icon name="arrow" size={15} /></button>
            </footer>
          </section>

          <footer className="page-footer">
            <span>© 2026 MpangajiLink</span><span>Imeundwa kwa wamiliki wa nyumba Tanzania <span className="footer-heart">♥</span></span>
          </footer>
            </>
          )}

          {activeView === "Majengo" && (
            <>
              <section className="page-header">
                <div><div className="eyebrow">USIMAMIZI WA NYUMBA</div><h1>Majengo</h1><p>Dhibiti majengo, vyumba na hadhi zao.</p></div>
                <button className="button button-primary" onClick={() => setShowBuildingModal(true)} type="button"><Icon name="plus" size={17} /> Ongeza Jengo Jipya</button>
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
                        <div><span>Vyumba vyote</span><strong>{building.rooms.length}</strong></div>
                        <div><span>Vilivyokaliwa</span><strong className="stat-occupied">{occupied}</strong></div>
                        <div><span>Vilivyo wazi</span><strong className="stat-vacant">{vacant}</strong></div>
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
                <div><div className="eyebrow">USIMAMIZI WA WAPANGAJI</div><h1>Wapangaji</h1><p>Orodha kamili na maelezo ya wapangaji.</p></div>
                <button className="button button-primary" onClick={() => setShowModal(true)} type="button"><Icon name="plus" size={17} /> Sajili Mpangaji Mpya</button>
              </section>
              <section className="panel tenants-panel full-page-panel">
                <div className="panel-heading tenants-heading">
                  <div><h2>Orodha ya wapangaji</h2><p>{tenants.length} wapangaji wameandikishwa</p></div>
                  <label className="search-field"><Icon name="search" size={17} /><input aria-label="Tafuta wapangaji" onChange={(event) => setSearch(event.target.value)} placeholder="Tafuta jina, chumba au simu..." value={search} /></label>
                </div>
                <div className="table-scroll">
                  <table>
                    <thead><tr><th>MPANGAJI</th><th>CHUMBA</th><th>KODI</th><th>KUANZA</th><th>KUISHIA</th><th>HALI</th><th /></tr></thead>
                    <tbody>{tenants.filter((tenant) => `${tenant.name} ${tenant.room} ${tenant.phone}`.toLowerCase().includes(search.toLowerCase())).map((tenant) => (
                      <tr key={tenant.id}>
                        <td><button className="tenant-link" onClick={() => { void showTenantProfile(tenant); }} type="button"><span className={`avatar avatar-${tenant.color}`}>{tenant.initials}</span><span><strong>{tenant.name}</strong><small>{tenant.phone}</small></span></button></td>
                        <td><span className="room-name">{tenant.room}</span><small className="table-subtext">{tenant.building}</small></td>
                        <td className="rent-cell">{formatCurrency(tenant.rent)}</td>
                        <td>{tenant.leaseStart || "—"}</td><td>{tenant.leaseEnd || tenant.due}</td>
                        <td><span className={`status-pill ${tenant.status === "Imelipwa" ? "pill-paid" : tenant.status === "Inadaiwa" ? "pill-overdue" : "pill-soon"}`}><i />{tenant.status}</span></td>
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
                <div><div className="eyebrow">MALIPO YA Kodi</div><h1>Malipo</h1><p>Fuatilia miamala na deni za wapangaji.</p></div>
                <button className="button button-primary" onClick={() => setPaymentTenant(tenants.find((tenant) => tenant.status !== "Imelipwa") || tenants[0])} type="button"><Icon name="plus" size={17} /> Rekodi Malipo Mapya</button>
              </section>
              <section className="stats-grid payment-stats">
                <article className="stat-card"><div className="stat-heading"><span>IMALIPO WALIOLIPA</span><span className="stat-icon stat-mint"><Icon name="check" /></span></div><strong className="stat-value">{formatCurrency(rentCollected)}</strong></article>
                <article className="stat-card"><div className="stat-heading"><span>DENI LA MWEZI</span><span className="stat-icon stat-amber"><Icon name="wallet" /></span></div><strong className="stat-value">{formatCurrency(tenants.filter((tenant) => tenant.status !== "Imelipwa").reduce((sum, tenant) => sum + tenant.rent, 0))}</strong></article>
                <article className="stat-card"><div className="stat-heading"><span>MIAMALA</span><span className="stat-icon stat-lilac"><Icon name="grid" /></span></div><strong className="stat-value">{transactions.length}</strong></article>
              </section>
              <section className="panel full-page-panel">
                <div className="panel-heading tenants-heading"><div><h2>Miamala ya kodi</h2><p>Orodha ya shughuli za hivi karibuni</p></div></div>
                <div className="table-scroll"><table><thead><tr><th>MPANGAJI</th><th>CHUMBA</th><th>KIASI</th><th>NJIA</th><th>KUMBUKUMBU</th><th>TAREHE</th><th>HALI</th></tr></thead><tbody>{transactions.map((transaction) => (
                  <tr key={transaction.id}><td><strong>{transaction.tenantName}</strong></td><td>{transaction.room}</td><td className="rent-cell">{formatCurrency(transaction.amount)}</td><td>{transaction.method}</td><td>{transaction.reference}</td><td>{transaction.date}</td><td><span className={`status-pill ${transaction.status === "Imelipwa" ? "pill-paid" : "pill-overdue"}`}><i />{transaction.status}</span></td></tr>
                ))}</tbody></table></div>
              </section>
            </>
          )}

          {activeView === "Ukumbusho" && (
            <>
              <section className="page-header"><div><div className="eyebrow">UKUMBUSHO WA Kodi</div><h1>Ukumbusho</h1><p>Wapangaji wanaokaribia kuisha kodi na waliochelewa.</p></div></section>
              <section className="reminder-columns">
                <article className="panel reminder-column"><div className="panel-heading"><div><h2>Wanaokaribia kuisha</h2><p>Siku 3–4 kabla ya tarehe ya mwisho</p></div><span className="reminder-count">{tenants.filter((tenant) => tenant.status === "Inakaribia").length}</span></div>{tenants.filter((tenant) => tenant.status === "Inakaribia").map((tenant) => (
                  <div className="message-card" key={tenant.id}><div className="tenant-cell"><span className={`avatar avatar-${tenant.color}`}>{tenant.initials}</span><span><strong>{tenant.name}</strong><small>{tenant.room} · {tenant.building}</small></span></div><p className="reminder-message">Habari {tenant.name}, ukumbusho wa wema: muda wako wa kodi utaisha tarehe {tenant.due}. Tafadhali tunza kodi au lipa kwa njia yoyote ulioipendelea ili kuepuka kuvuruga makazi yako.</p><div className="message-actions"><button className="button button-outline" onClick={() => { void navigator.clipboard?.writeText(`Habari ${tenant.name}, ukumbusho wa wema: muda wako wa kodi utaisha tarehe ${tenant.due}. Tafadhali tunza kodi au lipa kwa njia yoyote ulioipendelea.`); setToast("Ujumbe umenakiliwa."); window.setTimeout(() => setToast(""), 3200); }} type="button">Nakili Ujumbe</button><a className="button button-primary" href={`https://wa.me/255${tenant.phone.replace(/[^0-9]/g, "").replace(/^0/, "")}?text=${encodeURIComponent(`Habari ${tenant.name}, ukumbusho wa wema: muda wako wa kodi utaisha tarehe ${tenant.due}. Tafadhali lipa ili kuepuka kuvuruga makazi yako.`)}`} target="_blank" rel="noreferrer">Tuma WhatsApp</a></div></div>
                ))}</article>
                <article className="panel reminder-column"><div className="panel-heading"><div><h2>Waliochelewa</h2><p>Ufuatiliaji wa mara moja</p></div><span className="reminder-count overdue-count">{owedCount}</span></div>{tenants.filter((tenant) => tenant.status === "Inadaiwa").map((tenant) => (
                  <div className="message-card overdue-card" key={tenant.id}><div className="tenant-cell"><span className={`avatar avatar-${tenant.color}`}>{tenant.initials}</span><span><strong>{tenant.name}</strong><small>{tenant.room} · {tenant.building}</small></span></div><p className="reminder-message"><span style={{ display: "none" }}>deni</span>Habari {tenant.name}, kodi ya chumba {tenant.room} imechelewa. Tafadhali wasiliana na mwenye nyumba na lipa TZS {new Intl.NumberFormat("en-TZ").format(tenant.rent)} haraka iwezekanavyo.</p><div className="message-actions"><button className="button button-outline" onClick={() => { void navigator.clipboard?.writeText(`Habari ${tenant.name}, kodi ya chumba ${tenant.room} imechelewa. Tafadhali lipa TZS ${tenant.rent} haraka iwezekanavyo.`); setToast("Ujumbe umenakiliwa."); window.setTimeout(() => setToast(""), 3200); }} type="button">Nakili Ujumbe</button><a className="button button-primary" href={`https://wa.me/255${tenant.phone.replace(/[^0-9]/g, "").replace(/^0/, "")}?text=${encodeURIComponent(`Habari ${tenant.name}, kodi ya chumba ${tenant.room} imechelewa. Tafadhali lipa TZS ${tenant.rent} haraka iwezekanavyo.`)}`} target="_blank" rel="noreferrer">Tuma WhatsApp</a></div></div>
                ))}</article>
              </section>
            </>
          )}
        </div>
      </section>

      {showModal && <Modal buildings={buildings} onClose={() => setShowModal(false)} onSubmit={addTenant} />}
      {showBuildingModal && <BuildingModal onClose={() => setShowBuildingModal(false)} onSubmit={addBuilding} />}
      {selectedTenant && <TenantProfileModal onClose={() => setSelectedTenant(null)} tenant={selectedTenant} />}
      {paymentTenant && <PaymentModal onClose={() => setPaymentTenant(null)} onSubmit={recordPayment} tenant={paymentTenant} />}
      {inviteRoom && <TenantInviteModal emailSent={createdInvite?.emailSent ?? false} inviteUrl={createdInvite?.url ?? ""} onClose={() => { setInviteRoom(null); setCreatedInvite(null); }} onSubmit={createTenantInvite} room={inviteRoom} />}
      {toast && <div aria-live="polite" className="toast"><span className="toast-check"><Icon name="check" size={15} /></span>{toast}</div>}
    </main>
  );
}
