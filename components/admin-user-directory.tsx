"use client";

import { useEffect, useState } from "react";
import type { UserRole } from "@prisma/client";
import { useUiPreferences } from "@/app/providers";

type AdminUser = {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  isActive: boolean;
  createdAt: string;
};

const words = {
  sw: {
    roles: { ADMIN: "Msimamizi", LANDLORD: "Mwenye nyumba", TENANT: "Mpangaji" },
    directory: "Usimamizi wa watumiaji",
    description: "Tafuta akaunti, hariri wasifu na majukumu, au dhibiti hali ya akaunti.",
    search: "Tafuta jina au barua pepe...",
    searchLabel: "Tafuta kwa jina au barua pepe",
    loading: "Inapakia watumiaji...",
    showing: "Inaonyesha {shown} kati ya {total} akaunti",
    empty: "Hakuna akaunti zilizopatikana.",
    name: "Jina",
    email: "Barua pepe",
    role: "Jukumu",
    status: "Hali ya akaunti",
    active: "Hai",
    suspended: "Imesimamishwa",
    registered: "Imesajiliwa {date}",
    save: "Hifadhi",
    suspend: "Simamisha",
    reactivate: "Rudisha",
    delete: "Futa",
    passwordReset: "Tuma kiungo cha nenosiri",
    deleting: "Inafuta...",
    saveSuccess: "Mabadiliko ya {name} yamehifadhiwa.",
    statusSuccess: "Hali ya akaunti ya {name} imebadilishwa.",
    deleteSuccess: "Akaunti ya {name} imefutwa.",
    resetSuccess: "Kiungo cha kubadili nenosiri kimetumwa kwa barua pepe ya akaunti.",
    genericError: "Kitendo kimeshindwa. Jaribu tena.",
    deleteTitle: "Futa akaunti ya mwenye nyumba",
    deleteWarning: "Hatua hii haiwezi kutenduliwa. Majengo, wapangaji, mikataba, malipo na akaunti zinazohusiana na mwenye nyumba huyu zitafutwa kabisa.",
    confirmEmail: "Andika barua pepe ya akaunti kuthibitisha",
    cancel: "Ghairi",
    confirmDelete: "Futa akaunti kabisa",
    confirmMismatch: "Barua pepe iliyoingizwa lazima ilingane na akaunti.",
    roleAdmin: "Akaunti za wasimamizi haziwezi kufutwa.",
  },
  en: {
    roles: { ADMIN: "Administrator", LANDLORD: "Landlord", TENANT: "Tenant" },
    directory: "User management",
    description: "Search accounts, edit profiles and roles, or manage account status.",
    search: "Search name or email...",
    searchLabel: "Search by name or email",
    loading: "Loading users...",
    showing: "Showing {shown} of {total} accounts",
    empty: "No accounts found.",
    name: "Name",
    email: "Email address",
    role: "Role",
    status: "Account status",
    active: "Active",
    suspended: "Suspended",
    registered: "Registered {date}",
    save: "Save",
    suspend: "Suspend",
    reactivate: "Reactivate",
    delete: "Delete",
    passwordReset: "Send password reset link",
    deleting: "Deleting...",
    saveSuccess: "Changes for {name} have been saved.",
    statusSuccess: "Account status for {name} has been updated.",
    deleteSuccess: "The account for {name} was deleted.",
    resetSuccess: "A password reset link was sent to the account email.",
    genericError: "The action failed. Please try again.",
    deleteTitle: "Delete landlord account",
    deleteWarning: "This cannot be undone. This landlord's properties, tenants, leases, payments, and related accounts will be permanently deleted.",
    confirmEmail: "Type the account email to confirm",
    cancel: "Cancel",
    confirmDelete: "Delete account permanently",
    confirmMismatch: "The entered email must match the account.",
    roleAdmin: "Administrator accounts cannot be deleted.",
  },
} as const;

type Language = keyof typeof words;
type CopyKey = keyof Omit<typeof words.sw, "roles">;

const apiErrorTranslations: Record<string, { sw: string; en: string }> = {
  "Huna ruhusa ya kuona watumiaji.": { sw: "Huna ruhusa ya kuona watumiaji.", en: "You are not authorized to view users." },
  "Huna ruhusa ya kusimamia watumiaji.": { sw: "Huna ruhusa ya kusimamia watumiaji.", en: "You are not authorized to manage users." },
  "Taarifa zilizotumwa si sahihi.": { sw: "Taarifa zilizotumwa si sahihi.", en: "The submitted information is invalid." },
  "Jina, barua pepe, jukumu au hali ya akaunti si sahihi.": { sw: "Jina, barua pepe, jukumu au hali ya akaunti si sahihi.", en: "The name, email, role or account status is invalid." },
  "Akaunti haijapatikana.": { sw: "Akaunti haijapatikana.", en: "The account was not found." },
  "Akaunti ya mpangaji lazima ianzishwe kupitia mwaliko wa upangaji.": { sw: "Akaunti ya mpangaji lazima ianzishwe kupitia mwaliko wa upangaji.", en: "Tenant accounts must be created through a rental invitation." },
  "Huwezi kubadili jukumu au kuzima akaunti yako mwenyewe.": { sw: "Huwezi kubadili jukumu au kuzima akaunti yako mwenyewe.", en: "You cannot change your own role or deactivate your own account." },
  "Lazima kuwe na angalau msimamizi mmoja aliye hai.": { sw: "Lazima kuwe na angalau msimamizi mmoja aliye hai.", en: "At least one active administrator must remain." },
  "Barua pepe hii tayari inatumika.": { sw: "Barua pepe hii tayari inatumika.", en: "This email address is already in use." },
  "Akaunti imebadilishwa kwa wakati mmoja. Jaribu tena.": { sw: "Akaunti imebadilishwa kwa wakati mmoja. Jaribu tena.", en: "The account changed concurrently. Please try again." },
  "Imeshindikana kuhifadhi mabadiliko ya akaunti.": { sw: "Imeshindikana kuhifadhi mabadiliko ya akaunti.", en: "Could not save account changes." },
  "Huna ruhusa ya kuanzisha mabadiliko ya nenosiri.": { sw: "Huna ruhusa ya kuanzisha mabadiliko ya nenosiri.", en: "You are not authorized to request a password reset." },
  "Washa akaunti kabla ya kuanzisha mabadiliko ya nenosiri.": { sw: "Washa akaunti kabla ya kuanzisha mabadiliko ya nenosiri.", en: "Reactivate the account before requesting a password reset." },
  "Imeshindikana kutuma kiungo cha kubadili nenosiri.": { sw: "Imeshindikana kutuma kiungo cha kubadili nenosiri.", en: "Could not send the password reset link." },
  "Akaunti za wasimamizi haziwezi kufutwa.": { sw: "Akaunti za wasimamizi haziwezi kufutwa.", en: "Administrator accounts cannot be deleted." },
  "Thibitisha barua pepe sahihi ya mwenye nyumba.": { sw: "Thibitisha barua pepe sahihi ya mwenye nyumba.", en: "Confirm the landlord's exact email address." },
  "Akaunti hii si ya mwenye nyumba.": { sw: "Akaunti hii si ya mwenye nyumba.", en: "This account is not a landlord account." },
  "Akaunti ya mpangaji inayohusiana ina data nyingine. Futa au hamisha data hiyo kwanza.": { sw: "Akaunti ya mpangaji inayohusiana ina data nyingine. Futa au hamisha data hiyo kwanza.", en: "A related tenant account owns other data. Remove or transfer that data first." },
  "Imeshindikana kufuta akaunti ya mwenye nyumba.": { sw: "Imeshindikana kufuta akaunti ya mwenye nyumba.", en: "Could not delete the landlord account." },
};

function isUserRole(value: string): value is UserRole {
  return value === "ADMIN" || value === "LANDLORD" || value === "TENANT";
}

function translatedError(message: string | undefined, language: Language, fallback: string) {
  if (!message) return fallback;
  return apiErrorTranslations[message]?.[language] ?? fallback;
}

function caughtError(error: unknown, language: Language, fallback: string) {
  if (!(error instanceof Error)) return fallback;
  const localizedMessages = Object.values(apiErrorTranslations).map((messages) => messages[language]);
  return error.message === fallback || localizedMessages.includes(error.message) ? error.message : fallback;
}

export function AdminUserDirectory() {
  const { locale } = useUiPreferences();
  const language: Language = locale === "en" ? "en" : "sw";
  const copy = words[language];
  const [query, setQuery] = useState("");
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busyUserId, setBusyUserId] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<AdminUser | null>(null);
  const [confirmEmail, setConfirmEmail] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    const timeout = window.setTimeout(async () => {
      setLoading(true);
      setError("");
      try {
        const response = await fetch(`/api/admin/users?q=${encodeURIComponent(query)}`, { signal: controller.signal });
        const result = await response.json();
        if (!response.ok) throw new Error(translatedError(result.error, language, copy.genericError));
        setUsers(result.users);
        setTotal(result.total);
      } catch (loadError) {
        if (loadError instanceof Error && loadError.name !== "AbortError") setError(copy.genericError);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 250);
    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [query, language, copy.genericError]);

  function updateUser(id: string, patch: Partial<AdminUser>) {
    setUsers((current) => current.map((user) => user.id === id ? { ...user, ...patch } : user));
  }

  async function saveUser(user: AdminUser) {
    setBusyUserId(user.id);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/admin/users/${encodeURIComponent(user.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: user.name, email: user.email, role: user.role, isActive: user.isActive }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(translatedError(result.error, language, copy.genericError));
      updateUser(user.id, result.user);
      setNotice(copy.saveSuccess.replace("{name}", result.user.name));
    } catch (saveError) {
      setError(caughtError(saveError, language, copy.genericError));
    } finally {
      setBusyUserId("");
    }
  }

  async function setLandlordStatus(user: AdminUser, isActive: boolean) {
    setBusyUserId(user.id);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/admin/users/${encodeURIComponent(user.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(translatedError(result.error, language, copy.genericError));
      updateUser(user.id, result.user);
      setNotice(copy.statusSuccess.replace("{name}", result.user.name));
    } catch (statusError) {
      setError(caughtError(statusError, language, copy.genericError));
    } finally {
      setBusyUserId("");
    }
  }

  async function initiatePasswordReset(user: AdminUser) {
    setBusyUserId(user.id);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/admin/users/${encodeURIComponent(user.id)}/password-reset`, { method: "POST" });
      const result = await response.json();
      if (!response.ok) throw new Error(translatedError(result.error, language, copy.genericError));
      setNotice(language === "en" ? copy.resetSuccess : result.message);
    } catch (resetError) {
      setError(caughtError(resetError, language, copy.genericError));
    } finally {
      setBusyUserId("");
    }
  }

  async function deleteLandlord() {
    if (!deleteTarget || confirmEmail.trim().toLowerCase() !== deleteTarget.email.toLowerCase()) return;
    setBusyUserId(deleteTarget.id);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/admin/users/${encodeURIComponent(deleteTarget.id)}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmEmail }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(translatedError(result.error, language, copy.genericError));
      setUsers((current) => current.filter((user) => user.id !== deleteTarget.id));
      setTotal((current) => Math.max(0, current - 1));
      setNotice(copy.deleteSuccess.replace("{name}", deleteTarget.name));
      setDeleteTarget(null);
      setConfirmEmail("");
    } catch (deleteError) {
      setError(caughtError(deleteError, language, copy.genericError));
    } finally {
      setBusyUserId("");
    }
  }

  return (
    <section aria-labelledby="admin-users-title" className="panel admin-directory" id="users">
      <div className="admin-directory-heading">
        <div><h2 id="admin-users-title">{copy.directory}</h2><p>{copy.description}</p></div>
        <label className="admin-user-search">
          <span className="sr-only">{copy.searchLabel}</span>
          <input autoComplete="off" onChange={(event) => setQuery(event.target.value)} placeholder={copy.search} type="search" value={query} />
        </label>
      </div>
      {error && <p aria-live="polite" className="auth-error">{error}</p>}
      {notice && <p aria-live="polite" className="auth-success">{notice}</p>}
      <p className="admin-user-count">{loading ? copy.loading : copy.showing.replace("{shown}", String(users.length)).replace("{total}", String(total))}</p>
      <div className="admin-user-list">
        {!loading && users.length === 0 && <p className="admin-user-empty">{copy.empty}</p>}
        {users.map((user) => (
          <form
            className="admin-user-row-form"
            key={user.id}
            onSubmit={(event) => {
              event.preventDefault();
              void saveUser(user);
            }}
          >
            <label className="admin-user-field">
              <span>{copy.name}</span>
              <input maxLength={100} minLength={2} onChange={(event) => updateUser(user.id, { name: event.target.value })} required value={user.name} />
            </label>
            <label className="admin-user-field">
              <span>{copy.email}</span>
              <input maxLength={254} onChange={(event) => updateUser(user.id, { email: event.target.value })} required type="email" value={user.email} />
            </label>
            <label className="admin-user-field">
              <span>{copy.role}</span>
              <select onChange={(event) => {
                if (isUserRole(event.target.value)) updateUser(user.id, { role: event.target.value });
              }} value={user.role}>
                {Object.entries(copy.roles).map(([role, label]) => <option key={role} value={role}>{label}</option>)}
              </select>
            </label>
            <div className="admin-user-field">
              <span>{copy.status}</span>
              {user.role === "LANDLORD" ? (
                <span className={`admin-status-badge ${user.isActive ? "admin-status-active" : "admin-status-suspended"}`}>{user.isActive ? copy.active : copy.suspended}</span>
              ) : (
                <select aria-label={copy.status} onChange={(event) => updateUser(user.id, { isActive: event.target.value === "active" })} value={user.isActive ? "active" : "inactive"}>
                  <option value="active">{copy.active}</option><option value="inactive">{copy.suspended}</option>
                </select>
              )}
            </div>
            <span className="admin-user-created">{copy.registered.replace("{date}", new Date(user.createdAt).toLocaleDateString(language === "en" ? "en-TZ" : "sw-TZ"))}</span>
            <div className="admin-user-actions">
              <button className="button button-primary" disabled={busyUserId === user.id} type="submit">{copy.save}</button>
              {user.role === "LANDLORD" && (
                <>
                  <button className="button button-outline" disabled={busyUserId === user.id} onClick={() => void setLandlordStatus(user, !user.isActive)} type="button">
                    {user.isActive ? copy.suspend : copy.reactivate}
                  </button>
                  <button className="button button-danger" disabled={busyUserId === user.id} onClick={() => { setDeleteTarget(user); setConfirmEmail(""); }} type="button">{copy.delete}</button>
                </>
              )}
              <button className="button button-outline" disabled={busyUserId === user.id || !user.isActive} onClick={() => void initiatePasswordReset(user)} type="button">{copy.passwordReset}</button>
            </div>
          </form>
        ))}
      </div>
      {deleteTarget && (
        <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !busyUserId) setDeleteTarget(null); }}>
          <section aria-labelledby="delete-landlord-title" aria-modal="true" className="modal-card admin-delete-modal" role="dialog">
            <header className="modal-heading"><div><span className="eyebrow">{copy.delete}</span><h2 id="delete-landlord-title">{copy.deleteTitle}</h2></div></header>
            <p className="delete-warning">{copy.deleteWarning}</p>
            <p className="admin-delete-identity"><strong>{deleteTarget.name}</strong><br />{deleteTarget.email}</p>
            <label className="admin-user-field">
              <span>{copy.confirmEmail}</span>
              <input autoComplete="off" onChange={(event) => setConfirmEmail(event.target.value)} type="email" value={confirmEmail} />
            </label>
            {confirmEmail && confirmEmail.trim().toLowerCase() !== deleteTarget.email.toLowerCase() && <p className="auth-error">{copy.confirmMismatch}</p>}
            <div className="modal-actions">
              <button className="button button-outline" disabled={busyUserId === deleteTarget.id} onClick={() => { setDeleteTarget(null); setConfirmEmail(""); }} type="button">{copy.cancel}</button>
              <button className="button button-danger" disabled={busyUserId === deleteTarget.id || confirmEmail.trim().toLowerCase() !== deleteTarget.email.toLowerCase()} onClick={() => void deleteLandlord()} type="button">
                {busyUserId === deleteTarget.id ? copy.deleting : copy.confirmDelete}
              </button>
            </div>
          </section>
        </div>
      )}
    </section>
  );
}
