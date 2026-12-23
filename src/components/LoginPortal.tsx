import { useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Eye,
  EyeOff,
  Layers,
  Leaf,
  Lock,
  LogIn,
  Radio,
  ShieldCheck,
  User as UserIcon,
  UserPlus,
} from 'lucide-react';
import { AuthSession, Language } from '../types/inspection';
import {
  getRememberedUserId,
  registerUserAccount,
  setRememberedUserId,
  signInUserAccount,
  validatePassword,
  validateUserId,
} from '../utils/authService';

interface LoginPortalProps {
  lang: Language;
  onToggleLang: () => void;
  onAuthenticated: (session: AuthSession) => void;
  onOpenLiveViewer: () => void;
}

export function LoginPortal({
  lang,
  onToggleLang,
  onAuthenticated,
  onOpenLiveViewer,
}: LoginPortalProps) {
  const [authTab, setAuthTab] = useState<'login' | 'register'>('login');
  const [userId, setUserId] = useState<string>(() => getRememberedUserId());
  const [displayName, setDisplayName] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [rememberId, setRememberId] = useState<boolean>(() => Boolean(getRememberedUserId()));
  const [busy, setBusy] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Live password strength checklist indicators
  const pwHasMinLen = password.length >= 6;
  const pwHasLetter = /[A-Za-z]/.test(password);
  const pwHasDigit = /\d/.test(password);
  const pwHasSpecial = /[^A-Za-z0-9\s]/.test(password);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const idCheck = validateUserId(userId);
    if (!idCheck.valid) {
      setErrorMsg(lang === 'bn' ? idCheck.errorBn || '' : idCheck.errorEn || '');
      return;
    }

    const pwCheck = validatePassword(password);
    if (!pwCheck.valid) {
      setErrorMsg(lang === 'bn' ? pwCheck.errorBn || '' : pwCheck.errorEn || '');
      return;
    }

    setBusy(true);
    try {
      const result =
        authTab === 'register'
          ? await registerUserAccount(userId, password, displayName)
          : await signInUserAccount(userId, password);

      if (!result.ok || !result.session) {
        setErrorMsg(
          lang === 'bn'
            ? result.errorBn || 'লগইন ব্যর্থ হয়েছে।'
            : result.errorEn || 'Authentication failed.'
        );
        return;
      }

      setRememberedUserId(rememberId ? userId : null);
      onAuthenticated(result.session);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen relative overflow-hidden bg-[#081629] text-white flex flex-col justify-between">
      {/* Decorative Background Layers matching Image 1 */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,_rgba(22,163,74,0.14),_transparent_52%),radial-gradient(ellipse_at_bottom_right,_rgba(14,165,233,0.16),_transparent_55%)]"
      />
      {/* Top-right emerald & lime diagonal ribbon accent */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -right-24 w-[420px] h-[220px] rotate-[34deg] bg-gradient-to-r from-[#84CC16] via-[#10B981] to-[#0D9488] opacity-85"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-12 -right-36 w-[440px] h-[160px] rotate-[34deg] bg-[#0B2239]/55"
      />

      {/* Top Portal Bar */}
      <header className="relative z-10 max-w-[1360px] w-full mx-auto px-5 sm:px-8 pt-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#0F2540] border border-white/15 flex items-center justify-center shadow-sm">
            <Leaf className="w-5 h-5 text-[#4ADE80]" aria-hidden="true" />
          </div>
          <div>
            <p className="text-sm sm:text-base font-extrabold tracking-wide text-white leading-tight">
              NORTHERN FASHIONS LTD.
            </p>
            <p className="text-xs text-slate-300/80">
              {lang === 'bn' ? 'সুইং কোয়ালিটি ইন্সপেকশন' : 'NFL: Quality Inspection'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenLiveViewer}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#0B1F36]/90 border border-emerald-400/50 text-emerald-100 hover:bg-[#122C4A] shadow-sm transition-colors whitespace-nowrap"
          >
            <Radio className="w-3.5 h-3.5 text-emerald-400 animate-pulse" aria-hidden="true" />
            <span>{lang === 'bn' ? 'লাইভ রিপোর্ট দেখুন' : 'Live View'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleLang}
            className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#10253F]/90 border border-white/15 text-slate-200 hover:bg-[#173354] transition-colors whitespace-nowrap"
          >
            {lang === 'bn' ? 'English' : 'বাংলা'}
          </button>
        </div>
      </header>

      {/* Center Hero + Login Card Split Grid */}
      <main className="relative z-10 max-w-[1360px] w-full mx-auto px-5 sm:px-8 py-10 lg:py-14 grid grid-cols-1 lg:grid-cols-[1.15fr_0.85fr] gap-10 lg:gap-14 items-center">
        {/* Left Hero Column */}
        <section aria-label="Northern Fashions Inspection Overview" className="space-y-6">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#0F243E]/90 border border-emerald-400/25 text-xs font-semibold text-[#A3E635]">
            <span className="w-2 h-2 rounded-full bg-[#A3E635]" aria-hidden="true" />
            <span>
              {lang === 'bn'
                ? 'নর্দান ফ্যাশনস লি. • OQL ও DHU কমপ্লায়েন্স'
                : 'Northern Fashions Ltd. • Observed Quality Level & DHU'}
            </span>
          </div>

          <div className="space-y-1.5">
            <h1 className="text-4xl sm:text-5xl lg:text-[56px] font-extrabold tracking-tight text-white leading-[1.06]">
              NFL: Inspection
            </h1>
            <p className="text-3xl sm:text-4xl lg:text-[42px] font-extrabold tracking-tight text-[#A3E635] leading-[1.12]">
              (Garments Quality)
            </p>
          </div>

          <p className="max-w-xl text-sm sm:text-base text-slate-300 leading-relaxed">
            {lang === 'bn'
              ? 'নর্দান ফ্যাশনস লি.-এর ৩টি সুইং ফ্লোর (A–I, J–R, S–ZA1 ও অতিরিক্ত লাইন) এর জন্য রিয়েল-টাইম এন্ড-লাইন ও ইন-লাইন প্রসেস ইন্সপেকশন, ২৩টি মাস্টার ডিফেক্ট ক্যাটাগরি, ঘণ্টাভিত্তিক অডিট, সাপ্তাহিক (সোম–শনি) ও মাসিক DHU রিপোর্ট।'
              : 'Real-time End Line & In-Line Process quality inspection across 3 Sewing Floors (A–I, J–R, S–ZA1 & custom lines), 23 master defect classifications, hourly audit pass rates, and automated Weekly & Monthly DHU rollups for Northern Fashions Ltd.'}
          </p>

          {/* 3 Dark Glass Info Cards matching Image 1 */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-2">
            <div className="rounded-xl bg-[#0D1E35]/85 border border-white/10 p-4 space-y-2">
              <div className="flex items-center gap-2 text-[#A3E635] text-xs font-bold">
                <BarChart3 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{lang === 'bn' ? 'DHU ও OQL বিশ্লেষণ' : 'DHU & OQL Compliance'}</span>
              </div>
              <p className="text-xs text-slate-300/85 leading-relaxed">
                {lang === 'bn'
                  ? 'সূত্র: (মোট ডিফেক্ট ÷ মোট চেক) × ১০০ — দৈনিক, সাপ্তাহিক ও মাসিক অটো রিপোর্ট।'
                  : 'Formula: (Total Defects ÷ Check Qty) × 100 across Daily, Weekly & Monthly rollups.'}
              </p>
            </div>

            <div className="rounded-xl bg-[#0D1E35]/85 border border-white/10 p-4 space-y-2">
              <div className="flex items-center gap-2 text-[#38BDF8] text-xs font-bold">
                <Layers className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{lang === 'bn' ? '২৩টি মাস্টার ডিফেক্ট' : '23 Master Defect Groups'}</span>
              </div>
              <p className="text-xs text-slate-300/85 leading-relaxed">
                {lang === 'bn'
                  ? 'প্রতিটি লাইনে ২–৩ জন ইন্সপেক্টর একসাথে কনফ্লিক্ট ছাড়াই ডেটা এন্ট্রি করতে পারবেন।'
                  : 'Broken Stitch, Open Seam, Uncut Thread, Shading & more with 2–3 inspectors per line.'}
              </p>
            </div>

            <div className="rounded-xl bg-[#0D1E35]/85 border border-white/10 p-4 space-y-2">
              <div className="flex items-center gap-2 text-[#34D399] text-xs font-bold">
                <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{lang === 'bn' ? 'অডিট ও লাইভ সিঙ্ক' : 'Hourly Audit & Live Sync'}</span>
              </div>
              <p className="text-xs text-slate-300/85 leading-relaxed">
                {lang === 'bn'
                  ? 'ফ্রিজ লক, ঘণ্টাভিত্তিক অডিট সামারি ও সবার জন্য লাইভ রিপোর্ট দেখার সুবিধা।'
                  : 'Hour-level freeze locks, linked Hourly Audit summary, and instant live dashboard viewing.'}
              </p>
            </div>
          </div>
        </section>

        {/* Right Crisp White Login Card matching Image 1 */}
        <section
          aria-label="Inspector Login Card"
          className="w-full max-w-[440px] lg:ml-auto rounded-2xl bg-white text-slate-900 shadow-2xl border border-slate-200/80 p-6 sm:p-8"
        >
          {/* Card Brand Emblem */}
          <div className="text-center space-y-1.5 mb-6">
            <div className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 mx-auto">
              <Leaf className="w-5 h-5" aria-hidden="true" />
            </div>
            <h2 className="text-lg font-extrabold tracking-tight text-slate-900">
              NORTHERN FASHIONS LTD.
            </h2>
            <p className="text-xs font-medium text-slate-500">
              {lang === 'bn' ? 'NFL কোয়ালিটি ইন্সপেকশন পোর্টাল' : 'NFL: Quality Inspection'}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {/* User ID Input (Numeric ID e.g. 1006260) */}
            <div className="space-y-1.5">
              <label
                htmlFor="nfl-user-id"
                className="block text-[11px] font-bold uppercase tracking-wider text-slate-700"
              >
                {lang === 'bn' ? 'ইউজার আইডি (ডিজিট) *' : 'USER ID (NUMERIC) *'}
              </label>
              <div className="relative">
                <UserIcon
                  className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="nfl-user-id"
                  type="text"
                  inputMode="numeric"
                  autoComplete="username"
                  value={userId}
                  onChange={(e) => {
                    // Allow digits cleanly
                    const cleaned = e.target.value.replace(/[^\d]/g, '').slice(0, 12);
                    setUserId(cleaned);
                    setErrorMsg(null);
                  }}
                  placeholder="1006260"
                  required
                  className="w-full pl-10 pr-3.5 py-2.5 text-sm font-mono font-semibold text-slate-900 bg-white border border-slate-300 rounded-xl placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600"
                />
              </div>
            </div>

            {/* Optional Inspector Name on Register */}
            {authTab === 'register' && (
              <div className="space-y-1.5">
                <label
                  htmlFor="nfl-display-name"
                  className="block text-[11px] font-bold uppercase tracking-wider text-slate-700"
                >
                  {lang === 'bn' ? 'ইন্সপেক্টরের নাম (ঐচ্ছিক)' : 'INSPECTOR NAME (OPTIONAL)'}
                </label>
                <input
                  id="nfl-display-name"
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder={lang === 'bn' ? 'যেমন: মোঃ সবুজ' : 'e.g. Md. Sabuj'}
                  className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-xl placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600"
                />
              </div>
            )}

            {/* Password Input (6+ chars: Letter + Number + Special Character) */}
            <div className="space-y-1.5">
              <label
                htmlFor="nfl-password"
                className="block text-[11px] font-bold uppercase tracking-wider text-slate-700"
              >
                {lang === 'bn' ? 'পাসওয়ার্ড *' : 'PASSWORD *'}
              </label>
              <div className="relative">
                <Lock
                  className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="nfl-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={authTab === 'register' ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setErrorMsg(null);
                  }}
                  placeholder={lang === 'bn' ? '৬+ অক্ষর (যেমন: Nfl@26)' : 'Min 6 chars (e.g. Nfl@26)'}
                  required
                  className="w-full pl-10 pr-10 py-2.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-xl placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 rounded"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Eye className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
              </div>

              {/* Compact 6-char Letter + Number + Special requirement checklist */}
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-[11px]">
                <span className={pwHasMinLen ? 'text-emerald-700 font-semibold' : 'text-slate-400'}>
                  ✓ {lang === 'bn' ? '৬+ অক্ষর' : '6+ chars'}
                </span>
                <span className={pwHasLetter ? 'text-emerald-700 font-semibold' : 'text-slate-400'}>
                  ✓ {lang === 'bn' ? 'লেটার (A-Z)' : 'Letter'}
                </span>
                <span className={pwHasDigit ? 'text-emerald-700 font-semibold' : 'text-slate-400'}>
                  ✓ {lang === 'bn' ? 'সংখ্যা (0-9)' : 'Number'}
                </span>
                <span className={pwHasSpecial ? 'text-emerald-700 font-semibold' : 'text-slate-400'}>
                  ✓ {lang === 'bn' ? 'স্পেশাল (@#$)' : 'Special (@#$)'}
                </span>
              </div>
            </div>

            {/* Remember User ID */}
            <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={rememberId}
                onChange={(e) => setRememberId(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600"
              />
              <span>
                {lang === 'bn' ? 'ইউজার আইডি মনে রাখুন' : 'Remember User ID'}
              </span>
            </label>

            {/* Validation / Auth Error */}
            {errorMsg && (
              <div
                role="alert"
                className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs font-medium text-red-700"
              >
                {errorMsg}
              </div>
            )}

            {/* Primary Emerald CTA matching Image 1 */}
            <button
              type="submit"
              disabled={busy}
              className="w-full py-3 px-4 rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-sm font-bold flex items-center justify-center gap-2 shadow-sm transition-colors disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-emerald-600"
            >
              {authTab === 'login' ? (
                <LogIn className="w-4 h-4 shrink-0" aria-hidden="true" />
              ) : (
                <UserPlus className="w-4 h-4 shrink-0" aria-hidden="true" />
              )}
              <span>
                {busy
                  ? lang === 'bn'
                    ? 'যাচাই হচ্ছে...'
                    : 'Verifying...'
                  : authTab === 'login'
                  ? lang === 'bn'
                    ? 'ওয়ার্কস্পেসে সাইন ইন করুন'
                    : 'Sign In to Workspace'
                  : lang === 'bn'
                  ? 'নতুন অ্যাকাউন্ট তৈরি করুন'
                  : 'Register & Enter Workspace'}
              </span>
              <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </button>
          </form>

          {/* Sign In / Register Mode Switcher matching Image 1 */}
          <div
            role="tablist"
            aria-label="Authentication mode"
            className="mt-5 grid grid-cols-2 p-1 rounded-xl bg-slate-100 border border-slate-200 gap-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={authTab === 'login'}
              onClick={() => {
                setAuthTab('login');
                setErrorMsg(null);
              }}
              className={`py-2 px-2 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors ${
                authTab === 'login'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LogIn className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{lang === 'bn' ? 'সাইন ইন (Login)' : 'Sign In (Login)'}</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={authTab === 'register'}
              onClick={() => {
                setAuthTab('register');
                setErrorMsg(null);
              }}
              className={`py-2 px-2 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors ${
                authTab === 'register'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <UserPlus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{lang === 'bn' ? 'রেজিস্টার (নতুন)' : 'Register (New Account)'}</span>
            </button>
          </div>

          {/* Public Live Board Access so everyone can view live inspection data directly */}
          <div className="mt-4 pt-4 border-t border-slate-200 space-y-2.5">
            <button
              type="button"
              onClick={onOpenLiveViewer}
              className="w-full py-2.5 px-3 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors"
            >
              <Radio className="w-3.5 h-3.5 text-emerald-600 shrink-0" aria-hidden="true" />
              <span>
                {lang === 'bn'
                  ? 'লগইন ছাড়াই সরাসরি লাইভ রিপোর্ট দেখুন'
                  : 'Open Live Inspection Board (Public Live View)'}
              </span>
            </button>

            <p className="flex items-center justify-center gap-1.5 text-[11px] font-medium text-slate-500">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" aria-hidden="true" />
              <span>
                {lang === 'bn'
                  ? 'এনক্রিপ্টেড পাসওয়ার্ড ভেরিফিকেশন • সুরক্ষিত সেশন'
                  : 'Encrypted Password Verification • Protected Session'}
              </span>
            </p>
          </div>
        </section>
      </main>

      {/* Bottom Wave Accent & Copyright Bar matching Image 1 */}
      <footer className="relative z-10 w-full mt-auto">
        <svg
          viewBox="0 0 1440 70"
          preserveAspectRatio="none"
          aria-hidden="true"
          className="w-full h-10 sm:h-14 block"
        >
          <path
            d="M0,45 C320,10 640,65 1040,22 C1240,2 1360,12 1440,24"
            fill="none"
            stroke="#84CC16"
            strokeWidth="2.5"
          />
          <path
            d="M0,56 C380,22 760,68 1120,28 C1280,10 1380,18 1440,32"
            fill="none"
            stroke="#2563EB"
            strokeWidth="2.5"
          />
        </svg>
        <div className="max-w-[1360px] mx-auto px-5 sm:px-8 pb-4 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
          <span className="font-semibold text-slate-300">
            NORTHERN FASHIONS LTD. • NFL: Inspection
          </span>
          <span>© 2026 Northern Fashions Ltd. All Rights Reserved.</span>
        </div>
      </footer>
    </div>
  );
}
