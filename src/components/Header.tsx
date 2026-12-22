import { Printer } from 'lucide-react';
import { Language, ViewTab } from '../types/inspection';
import { getText } from '../data/translations';

interface HeaderProps {
  activeTab: ViewTab;
  onSelectTab: (tab: ViewTab) => void;
  lang: Language;
  onPrint: () => void;
}

export function Header({ activeTab, onSelectTab, lang, onPrint }: HeaderProps) {
  const t = getText(lang);

  const navItems: { id: ViewTab; label: string }[] = [
    { id: 'inspection', label: t.navInspection },
    { id: 'floor-summary', label: t.navFloorSummary },
    { id: 'inspectors-ops', label: t.navInspectorsOps },
  ];

  return (
    <header className="no-print sticky top-0 z-30 bg-white border-b border-slate-200">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => onSelectTab('inspection')}
          className="text-lg font-extrabold tracking-tight text-slate-900 whitespace-nowrap shrink-0 hover:text-orange-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-600 rounded"
        >
          {t.factoryName}
        </button>

        {/* Zone 2: Clean Typography Nav Links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7"
        >
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative py-5 text-sm font-semibold whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-600 rounded ${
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

        {/* Zone 3: Single Primary Action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onPrint}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-slate-900"
          >
            <Printer className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{t.exportPrint}</span>
          </button>
        </div>
      </div>

      {/* Mobile Nav Row (keeps header clean & within mobile sticky cap) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden flex items-center justify-around border-t border-slate-100 px-2 bg-white"
      >
        {navItems.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`py-2.5 px-2 text-xs font-semibold whitespace-nowrap shrink-0 border-b-2 transition-colors ${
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
