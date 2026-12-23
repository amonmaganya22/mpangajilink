"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useUiPreferences } from "@/app/providers";
import type { AppLocale } from "@/app/providers";

const authCopy: Record<AppLocale, {
  language: string;
  signup: string;
  welcome: string;
  signupDescription: string;
  loginDescription: string;
  message: string;
  name: string;
  email: string;
  password: string;
  passwordHint: string;
  wait: string;
  login: string;
  join: string;
  hasAccount: string;
  noAccount: string;
  forgotPassword: string;
  signupError: string;
  emailExists: string;
  accountCreatedError: string;
  loginError: string;
  suspendedError: string;
  genericError: string;
}> = {
  sw: {
    language: "Lugha",
    signup: "Fungua akaunti",
    welcome: "Karibu tena",
    signupDescription: "Anza kusimamia majengo, wapangaji na malipo yako.",
    loginDescription: "Ingia ili kuendelea kusimamia nyumba zako.",
    message: "Mfumo huu hukusaidia kusimamia nyumba, wapangaji na malipo yako.",
    name: "Jina kamili",
    email: "Barua pepe",
    password: "Nenosiri",
    passwordHint: "Tumia angalau herufi 12.",
    wait: "Subiri...",
    login: "Ingia",
    join: "Jisajili",
    hasAccount: "Tayari una akaunti?",
    noAccount: "Huna akaunti?",
    forgotPassword: "Umesahau nenosiri?",
    signupError: "Imeshindikana kusajili akaunti.",
    emailExists: "Barua pepe hii tayari imesajiliwa.",
    accountCreatedError: "Akaunti imetengenezwa lakini kuingia hakukufaulu. Jaribu kuingia.",
    loginError: "Barua pepe au nenosiri si sahihi.",
    suspendedError: "Akaunti yako imesimamishwa. Wasiliana na msimamizi ili irejeshwe.",
    genericError: "Hitilafu imetokea. Jaribu tena.",
  },
  en: {
    language: "Language",
    signup: "Create an account",
    welcome: "Welcome back",
    signupDescription: "Start managing your properties, tenants, and payments.",
    loginDescription: "Sign in to continue managing your properties.",
    message: "This system helps you manage properties, tenants, and rent payments.",
    name: "Full name",
    email: "Email address",
    password: "Password",
    passwordHint: "Use at least 12 characters.",
    wait: "Please wait...",
    login: "Sign in",
    join: "Register",
    hasAccount: "Already have an account?",
    noAccount: "Don't have an account?",
    forgotPassword: "Forgot your password?",
    signupError: "We couldn't create your account.",
    emailExists: "This email address is already registered.",
    accountCreatedError: "Your account was created, but sign-in failed. Please sign in.",
    loginError: "Email or password is incorrect.",
    suspendedError: "Your account is suspended. Contact an administrator to reactivate it.",
    genericError: "Something went wrong. Please try again.",
  },
  fr: {
    language: "Langue",
    signup: "Créer un compte",
    welcome: "Bon retour",
    signupDescription: "Commencez à gérer vos logements, locataires et paiements.",
    loginDescription: "Connectez-vous pour gérer vos logements.",
    message: "Ce système vous aide à gérer vos logements, locataires et loyers.",
    name: "Nom complet",
    email: "Adresse e-mail",
    password: "Mot de passe",
    passwordHint: "Utilisez au moins 12 caractères.",
    wait: "Veuillez patienter...",
    login: "Se connecter",
    join: "S’inscrire",
    hasAccount: "Vous avez déjà un compte ?",
    noAccount: "Vous n’avez pas encore de compte ?",
    forgotPassword: "Mot de passe oublié ?",
    signupError: "Impossible de créer le compte.",
    emailExists: "Cette adresse e-mail est déjà inscrite.",
    accountCreatedError: "Compte créé, mais connexion impossible. Veuillez vous connecter.",
    loginError: "Adresse e-mail ou mot de passe incorrect.",
    suspendedError: "Votre compte est suspendu. Contactez un administrateur pour le réactiver.",
    genericError: "Une erreur est survenue. Veuillez réessayer.",
  },
  ru: {
    language: "Язык",
    signup: "Создать аккаунт",
    welcome: "С возвращением",
    signupDescription: "Начните управлять недвижимостью, арендаторами и платежами.",
    loginDescription: "Войдите, чтобы продолжить управление недвижимостью.",
    message: "Эта система помогает управлять недвижимостью, арендаторами и арендной платой.",
    name: "Полное имя",
    email: "Электронная почта",
    password: "Пароль",
    passwordHint: "Не менее 12 символов.",
    wait: "Подождите...",
    login: "Войти",
    join: "Зарегистрироваться",
    hasAccount: "Уже есть аккаунт?",
    noAccount: "Ещё нет аккаунта?",
    forgotPassword: "Забыли пароль?",
    signupError: "Не удалось создать аккаунт.",
    emailExists: "Этот адрес электронной почты уже зарегистрирован.",
    accountCreatedError: "Аккаунт создан, но войти не удалось. Попробуйте войти.",
    loginError: "Неверная почта или пароль.",
    suspendedError: "Ваш аккаунт заблокирован. Обратитесь к администратору для его восстановления.",
    genericError: "Произошла ошибка. Попробуйте ещё раз.",
  },
  zh: {
    language: "语言",
    signup: "创建账户",
    welcome: "欢迎回来",
    signupDescription: "开始管理您的房产、租户和付款。",
    loginDescription: "登录以继续管理您的房产。",
    message: "本系统帮助您管理房产、租户和租金付款。",
    name: "姓名",
    email: "电子邮箱",
    password: "密码",
    passwordHint: "至少使用 12 个字符。",
    wait: "请稍候...",
    login: "登录",
    join: "注册",
    hasAccount: "已有账户？",
    noAccount: "还没有账户？",
    forgotPassword: "忘记密码？",
    signupError: "无法创建账户。",
    emailExists: "此邮箱已注册。",
    accountCreatedError: "账户已创建，但登录失败。请重新登录。",
    loginError: "邮箱或密码不正确。",
    suspendedError: "您的账户已暂停。请联系管理员恢复账户。",
    genericError: "发生错误，请重试。",
  },
  it: {
    language: "Lingua",
    signup: "Crea un account",
    welcome: "Bentornato",
    signupDescription: "Inizia a gestire immobili, inquilini e pagamenti.",
    loginDescription: "Accedi per continuare a gestire i tuoi immobili.",
    message: "Questo sistema ti aiuta a gestire immobili, inquilini e pagamenti dell’affitto.",
    name: "Nome completo",
    email: "Indirizzo email",
    password: "Password",
    passwordHint: "Usa almeno 12 caratteri.",
    wait: "Attendi...",
    login: "Accedi",
    join: "Registrati",
    hasAccount: "Hai già un account?",
    noAccount: "Non hai ancora un account?",
    forgotPassword: "Password dimenticata?",
    signupError: "Impossibile creare l’account.",
    emailExists: "Questo indirizzo email è già registrato.",
    accountCreatedError: "Account creato, ma accesso non riuscito. Accedi.",
    loginError: "Email o password non corretti.",
    suspendedError: "Il tuo account è sospeso. Contatta un amministratore per riattivarlo.",
    genericError: "Si è verificato un errore. Riprova.",
  },
};

const localeNames: Record<AppLocale, string> = {
  sw: "Kiswahili",
  en: "English",
  fr: "Français",
  ru: "Русский",
  zh: "中文",
  it: "Italiano",
};

const loginPanelCopy = {
  sw: {
    headline: "Simamia nyumba kwa urahisi.",
    proofOne: "Fuatilia kodi, mikataba na madeni kwa sehemu moja.",
    proofTwo: "Pata taarifa za wapangaji na malipo kwa haraka.",
    signingIn: "Inaingia...",
  },
  en: {
    headline: "Property management, simplified.",
    proofOne: "Keep rent, leases, and balances in one place.",
    proofTwo: "Get clear updates on tenants and payments.",
    signingIn: "Signing in...",
  },
};

const passwordToggleCopy: Record<AppLocale, { show: string; hide: string }> = {
  sw: { show: "Onyesha nenosiri", hide: "Ficha nenosiri" },
  en: { show: "Show password", hide: "Hide password" },
  fr: { show: "Afficher le mot de passe", hide: "Masquer le mot de passe" },
  ru: { show: "Показать пароль", hide: "Скрыть пароль" },
  zh: { show: "显示密码", hide: "隐藏密码" },
  it: { show: "Mostra password", hide: "Nascondi password" },
};

function isAppLocale(value: string): value is AppLocale {
  return value === "sw" || value === "en" || value === "fr" || value === "ru" || value === "zh" || value === "it";
}

function HouseIcon({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" className={className} fill="none" viewBox="0 0 24 24">
      <path d="m3.75 10.25 8.25-6.5 8.25 6.5v9a1 1 0 0 1-1 1h-5.5v-6h-3.5v6h-5.5a1 1 0 0 1-1-1v-9Z" />
      <path d="M8.25 9.5h.01M15.75 9.5h.01" />
    </svg>
  );
}

function EyeIcon({ visible }: { visible: boolean }) {
  return (
    <svg aria-hidden="true" fill="none" viewBox="0 0 24 24">
      {visible ? (
        <>
          <path d="M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8" />
          <path d="M9.9 5.2A10.7 10.7 0 0 1 12 5c5.1 0 8.6 4.7 9.5 6-.4.6-1.4 2-3 3.4M6.2 6.2C3.9 7.7 2.5 9.7 2 11c.9 1.3 4.4 6 10 6 1 0 1.9-.2 2.8-.5" />
        </>
      ) : (
        <>
          <path d="M2.5 12s3.4-6 9.5-6 9.5 6 9.5 6-3.4 6-9.5 6-9.5-6-9.5-6Z" />
          <circle cx="12" cy="12" r="2.5" />
        </>
      )}
    </svg>
  );
}

export function AuthForm({ mode }: { mode: "sign-in" | "sign-up" }) {
  const isSignUp = mode === "sign-up";
  const isSignIn = !isSignUp;
  const router = useRouter();
  const { locale, setLocale } = useUiPreferences();
  const loginLocale = locale === "en" ? "en" : "sw";
  const copy = authCopy[isSignIn ? loginLocale : locale];
  const loginCopy = loginPanelCopy[loginLocale];
  const passwordCopy = passwordToggleCopy[isSignIn ? loginLocale : locale];
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSubmitting(true);

    const formData = new FormData(event.currentTarget);
    const name = String(formData.get("name") ?? "").trim();
    const email = String(formData.get("email") ?? "").trim();
    const password = String(formData.get("password") ?? "");
    let redirecting = false;

    try {
      if (isSignUp) {
        const response = await fetch("/api/auth/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name, email, password }),
        });
        if (!response.ok) {
          throw new Error(response.status === 409 ? copy.emailExists : copy.signupError);
        }
      }

      const result = await signIn("credentials", {
        email,
        password,
        redirect: false,
        callbackUrl: isSignUp
          ? "/dashboard"
          : (() => {
              const requested = new URLSearchParams(window.location.search).get("callbackUrl");
              return requested?.startsWith("/") && !requested.startsWith("//")
                ? requested
                : "/";
            })(),
      });
      if (!result || result.error) {
        if (result?.error === "ACCOUNT_SUSPENDED") throw new Error(copy.suspendedError);
        throw new Error(isSignUp ? copy.accountCreatedError : copy.loginError);
      }

      redirecting = true;
      router.replace(result.url || (isSignUp ? "/dashboard" : "/"));
      router.refresh();
    } catch (submitError) {
      redirecting = false;
      setError(submitError instanceof Error ? submitError.message : copy.genericError);
    } finally {
      if (!redirecting || isSignUp) setSubmitting(false);
    }
  }

  return (
    <main aria-busy={isSignIn && submitting} className={`auth-page ${isSignIn ? "auth-page-login" : "auth-page-signup"}`}>
      {isSignIn && (
        <aside aria-label={loginCopy.headline} className="auth-brand-panel">
          <div className="auth-brand-content">
            <h2>{loginCopy.headline}</h2>
            <ul className="auth-proof-list">
              {[loginCopy.proofOne, loginCopy.proofTwo].map((point) => (
                <li key={point}>
                  <span aria-hidden="true" className="auth-proof-check">✓</span>
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      )}
      <div className={`auth-main-column ${isSignIn ? "auth-main-column-login" : "auth-main-column-signup"}`}>
        <section aria-labelledby="auth-title" className="auth-card" inert={isSignIn && submitting}>
        <div className="auth-topbar">
          <Link className="auth-brand" href="/">Mpangaji<span>Link</span></Link>
          {isSignIn ? (
            <div aria-label={copy.language} className="auth-locale-toggle" role="group">
              <button aria-pressed={loginLocale === "sw"} disabled={submitting} onClick={() => setLocale("sw")} type="button">SW</button>
              <button aria-pressed={loginLocale === "en"} disabled={submitting} onClick={() => setLocale("en")} type="button">EN</button>
            </div>
          ) : (
            <label className="language-picker">
              <span className="sr-only">{copy.language}</span>
              <select aria-label={copy.language} onChange={(event) => {
                if (isAppLocale(event.target.value)) setLocale(event.target.value);
              }} value={locale}>
                {Object.entries(localeNames).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
          )}
        </div>
        {isSignUp && <p className="eyebrow">{copy.message}</p>}
        <h1 id="auth-title">{isSignUp ? copy.signup : copy.welcome}</h1>
        <p className="auth-description">
          {isSignUp ? copy.signupDescription : copy.loginDescription}
        </p>

        <form aria-busy={submitting} className="auth-form" onSubmit={submit}>
          {isSignUp && (
            <label className="auth-field">
              {copy.name}
              <input autoComplete="name" disabled={submitting} maxLength={100} minLength={2} name="name" required />
            </label>
          )}
          <label className="auth-field">
            {copy.email}
            <input autoComplete="email" disabled={submitting} name="email" required type="email" />
          </label>
          <div className="auth-field">
            <div className="auth-field-heading">
              <label htmlFor="auth-password">{copy.password}</label>
              {isSignIn && <Link href="/forgot-password">{copy.forgotPassword}</Link>}
            </div>
            <div className="auth-password-control">
              <input
                autoComplete={isSignUp ? "new-password" : "current-password"}
                disabled={submitting}
                id="auth-password"
                minLength={isSignUp ? 12 : undefined}
                name="password"
                required
                type={showPassword ? "text" : "password"}
              />
              <button
                aria-label={showPassword ? passwordCopy.hide : passwordCopy.show}
                className="auth-password-toggle"
                disabled={submitting}
                onClick={() => setShowPassword((visible) => !visible)}
                type="button"
              >
                <EyeIcon visible={showPassword} />
              </button>
            </div>
            {isSignUp && <small>{copy.passwordHint}</small>}
          </div>
          {error && <p aria-live="polite" className="auth-error">{error}</p>}
          <button className="button button-primary auth-submit" disabled={submitting} type="submit">
            {submitting ? isSignUp ? copy.wait : loginCopy.signingIn : isSignUp ? copy.join : copy.login}
          </button>
        </form>

        <p className="auth-switch">
          {isSignUp ? copy.hasAccount : copy.noAccount}{" "}
          <Link href={isSignUp ? "/login" : "/sign-up"}>{isSignUp ? copy.login : copy.join}</Link>
        </p>
        </section>
      </div>
      {isSignIn && submitting && (
        <div aria-label={loginCopy.signingIn} aria-live="polite" className="auth-loading-overlay" role="status">
          <div className="auth-loading-content">
            <span aria-hidden="true" className="auth-loading-mark">
              <span className="auth-loading-ring" />
              <HouseIcon />
            </span>
            <p>{loginCopy.signingIn}</p>
          </div>
        </div>
      )}
    </main>
  );
}
