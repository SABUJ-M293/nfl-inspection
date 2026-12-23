import { useEffect, useRef, useState } from 'react';
import {
  Bell,
  CheckCheck,
  Clock,
  LogIn,
  LogOut,
  Printer,
  Radio,
  RefreshCw,
} from 'lucide-react';
import {
  AppNotification,
  AuthSession,
  InspectionType,
  Language,
  ViewTab,
} from '../types/inspection';
import { getText } from '../data/translations';

interface HeaderProps {
  activeTab: ViewTab;
  onSelectTab: (tab: ViewTab) => void;
  inspectionType: InspectionType;
  lang: Language;
  onPrint: () => void;
  notifications: AppNotification[];
  onMarkAllNotificationsRead: () => void;
  onManualLiveRefresh: () => void;
  isSyncing: boolean;
  isLiveConnected: boolean;
  lastSyncedAt: string | null;
  session: AuthSession | null;
  onSignOutOrSwitchAuth: () => void;
}

function formatLiveDateTime(now: Date, lang: Language): { dateStr: string; timeStr: string } {
  const locale = lang === 'bn' ? 'bn-BD' : 'en-GB';
  const dateStr = now.toLocaleDateString(locale, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const timeStr = now.toLocaleTimeString(locale, {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });
  return { dateStr, timeStr };
}

export function Header({
  activeTab,
  onSelectTab,
  inspectionType,
  lang,
  onPrint,
  notifications,
  onMarkAllNotificationsRead,
  onManualLiveRefresh,
  isSyncing,
  isLiveConnected,
  lastSyncedAt,
  session,
  onSignOutOrSwitchAuth,
}: HeaderProps) {
  const t = getText(lang);
  const [now, setNow] = useState<Date>(() => new Date());
  const [notifOpen, setNotifOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!notifOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [notifOpen]);

  const unreadCount = notifications.filter((n) => !n.read).length;
  const { dateStr, timeStr } = formatLiveDateTime(now, lang);

  const inspectionTitle =
    inspectionType === 'end-line' ? t.endLineInspection : t.inLineInspection;

  const navItems: { id: ViewTab; label: string }[] = [
    { id: 'inspection', label: t.navInspection },
    { id: 'floor-summary', label: t.navFloorSummary },
    { id: 'inspectors-ops', label: t.navInspectorsOps },
  ];

  return (
    <header className="no-print sticky top-0 z-30 bg-white border-b border-slate-200">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 min-h-16 py-2 flex items-center justify-between gap-4">
        {/* Zone 1: Brand + Dynamic Inspection Type directly underneath + Live Date/Time beside it */}
        <div className="flex items-center gap-4 min-w-0">
          <button
            type="button"
            onClick={() => onSelectTab('inspection')}
            className="text-left shrink-0 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-600 rounded"
          >
            <span className="block text-base sm:text-lg font-extrabold tracking-tight text-slate-900 leading-tight group-hover:text-orange-700 transition-colors">
              {t.factoryName}
            </span>
            <span
              data-testid="header-inspection-mode"
              className="block text-xs sm:text-[13px] font-bold text-orange-700 leading-tight mt-0.5"
            >
              {inspectionTitle}
            </span>
          </button>

          {/* Live Ticking Date & Time beside Northern Fashions Ltd. (Image 2 annotation) */}
          <div
            data-testid="header-live-clock"
            aria-label="Live Date and Time"
            className="hidden sm:flex items-center gap-2 pl-3.5 border-l border-slate-200 text-xs text-slate-700 shrink-0"
          >
            <Clock className="w-3.5 h-3.5 text-orange-600 shrink-0" aria-hidden="true" />
            <div className="leading-tight">
              <div className="font-semibold text-slate-800 whitespace-nowrap">{dateStr}</div>
              <div className="font-mono text-[11px] tabular-nums text-slate-500 whitespace-nowrap">
                {timeStr}
              </div>
            </div>
          </div>
        </div>

        {/* Zone 2: Clean Typography Nav Links */}
        <nav
          aria-label="Primary navigation"
          className="hidden lg:flex items-center gap-6"
        >
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative py-4 text-sm font-semibold whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-600 rounded ${
                  isActive
                    ? 'text-orange-700'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {item.label}
                {isActive && (
                  <span className="absolute inset-x-0 bottom-0 h-0.5 bg-orange-600" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Notification Bell + Live Update Icon (Left of Print Report) + Print Report + User */}
        <div className="flex items-center gap-2 shrink-0">
          {/* Notification Bell with Popover */}
          <div ref={notifRef} className="relative">
            <button
              type="button"
              onClick={() => setNotifOpen((prev) => !prev)}
              aria-label={lang === 'bn' ? 'নোটিফিকেশন দেখুন' : 'Notifications'}
              aria-expanded={notifOpen}
              className="relative inline-flex items-center justify-center w-9 h-9 rounded-lg border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-600"
            >
              <Bell className="w-4 h-4" aria-hidden="true" />
              {unreadCount > 0 && (
                <span
                  aria-label={`${unreadCount} unread notifications`}
                  className="absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-orange-600 text-white text-[10px] font-bold font-mono flex items-center justify-center"
                >
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div
                role="dialog"
                aria-label="Live inspection notifications"
                className="absolute right-0 mt-2 w-80 sm:w-96 rounded-xl bg-white border border-slate-200 shadow-xl z-50 overflow-hidden"
              >
                <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900">
                    {lang === 'bn' ? 'লাইভ নোটিফিকেশন ও আপডেট' : 'Live Notifications & Updates'}
                  </span>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={onMarkAllNotificationsRead}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-orange-700 hover:text-orange-900"
                    >
                      <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{lang === 'bn' ? 'সব পড়া হয়েছে' : 'Mark all read'}</span>
                    </button>
                  )}
                </div>

                <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                  {notifications.length === 0 ? (
                    <p className="p-4 text-xs text-slate-500 text-center">
                      {lang === 'bn'
                        ? 'এখনো কোনো নোটিফিকেশন নেই।'
                        : 'No recent notifications yet.'}
                    </p>
                  ) : (
                    notifications.slice(0, 12).map((item) => (
                      <div
                        key={item.id}
                        className={`px-4 py-2.5 text-xs ${
                          item.read ? 'bg-white' : 'bg-orange-50/50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-slate-900">
                            {lang === 'bn' ? item.titleBn : item.titleEn}
                          </span>
                          <span className="font-mono text-[10px] text-slate-400 shrink-0">
                            {new Date(item.timestamp).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>
                        <p className="text-slate-600 mt-0.5 leading-snug">
                          {lang === 'bn' ? item.detailBn : item.detailEn}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Live Update / Sync Symbol Button (Left of Print Report per Image 2) */}
          <button
            type="button"
            onClick={onManualLiveRefresh}
            disabled={isSyncing}
            title={
              lastSyncedAt
                ? `${lang === 'bn' ? 'সর্বশেষ লাইভ আপডেট' : 'Last live sync'}: ${new Date(
                    lastSyncedAt
                  ).toLocaleTimeString()}`
                : lang === 'bn'
                ? 'লাইভ আপডেট / সিঙ্ক করুন'
                : 'Live Update & Sync'
            }
            aria-label={lang === 'bn' ? 'লাইভ আপডেট এবং সিঙ্ক' : 'Live update and sync'}
            className={`relative inline-flex items-center justify-center w-9 h-9 rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-600 ${
              isLiveConnected
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
            }`}
          >
            <RefreshCw
              className={`w-4 h-4 ${isSyncing ? 'animate-spin text-orange-600' : ''}`}
              aria-hidden="true"
            />
            <span
              aria-hidden="true"
              className={`absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full border-2 border-white ${
                isLiveConnected ? 'bg-emerald-500' : 'bg-amber-400'
              }`}
            />
          </button>

          {/* Primary Action: Print Report */}
          <button
            type="button"
            onClick={onPrint}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-slate-900"
          >
            <Printer className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">{t.exportPrint}</span>
          </button>

          {/* Compact User Session / Live Viewer Switch */}
          {session && (
            <button
              type="button"
              onClick={onSignOutOrSwitchAuth}
              title={
                session.mode === 'authenticated'
                  ? `ID: ${session.userId} (${session.displayName}) — Click to Sign Out`
                  : 'Public Live View — Click to Inspector Login'
              }
              aria-label={
                session.mode === 'authenticated'
                  ? `Sign out user ${session.userId}`
                  : 'Switch to Inspector Login'
              }
              className="inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-semibold rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0"
            >
              {session.mode === 'authenticated' ? (
                <>
                  <span className="font-mono text-[11px] text-slate-800 hidden xl:inline">
                    {session.userId}
                  </span>
                  <LogOut className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
                </>
              ) : (
                <>
                  <Radio className="w-3.5 h-3.5 text-emerald-600 shrink-0" aria-hidden="true" />
                  <span className="hidden xl:inline">
                    {lang === 'bn' ? 'লগইন' : 'Login'}
                  </span>
                  <LogIn className="w-3.5 h-3.5 text-slate-500 xl:hidden shrink-0" aria-hidden="true" />
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Compact Mobile Live Date & Time Sub-Bar */}
      <div
        aria-label="Mobile live date and time"
        className="sm:hidden border-t border-slate-100 px-4 py-1.5 bg-slate-50/80 flex items-center justify-between text-[11px] text-slate-600"
      >
        <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
          <Clock className="w-3 h-3 text-orange-600 shrink-0" aria-hidden="true" />
          <span>{dateStr}</span>
        </span>
        <span className="font-mono font-semibold tabular-nums text-slate-700">
          {timeStr}
        </span>
      </div>

      {/* Mobile Nav Row (full width, no clipping) */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden flex items-center justify-around border-t border-slate-100 px-2 bg-white overflow-x-auto"
      >
        {navItems.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`py-2.5 px-2.5 text-xs font-semibold whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                isActive
                  ? 'text-orange-700 border-orange-600'
                  : 'text-slate-600 border-transparent hover:text-slate-900'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
