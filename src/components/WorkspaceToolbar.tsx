import { Calendar, Lock, LogIn, LogOut, ShieldCheck } from 'lucide-react';
import { FLOOR_BY_ID, FLOORS } from '../data/factoryConfig';
import { getText } from '../data/translations';
import {
  FloorId,
  InspectionType,
  Language,
  LineDayRecord,
} from '../types/inspection';
import { aggregateLineRecord, formatDhu } from '../utils/qualityMath';
import { PWAInstallButton } from './PWAInstallButton';

interface WorkspaceToolbarProps {
  floorId: FloorId;
  line: string;
  inspectionType: InspectionType;
  date: string;
  lang: Language;
  allRecords: Record<string, LineDayRecord>;
  showLinePicker: boolean;
  userEmail: string | null;
  authBusy: boolean;
  onChangeFloor: (floorId: FloorId) => void;
  onChangeLine: (line: string) => void;
  onChangeInspectionType: (type: InspectionType) => void;
  onChangeDate: (date: string) => void;
  onToggleLang: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
}

export function WorkspaceToolbar({
  floorId,
  line,
  inspectionType,
  date,
  lang,
  allRecords,
  showLinePicker,
  userEmail,
  authBusy,
  onChangeFloor,
  onChangeLine,
  onChangeInspectionType,
  onChangeDate,
  onToggleLang,
  onSignIn,
  onSignOut,
}: WorkspaceToolbarProps) {
  const t = getText(lang);
  const currentFloor = FLOOR_BY_ID[floorId];

  return (
    <section
      aria-label="Floor, line, and inspection controls"
      className="no-print bg-white border-b border-slate-200"
    >
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-3.5 space-y-3">
        {/* Top Controls Row: Floor Tabs, Inspection Type, Date, Language */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Floor Selector */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-slate-500 mr-1">
              {t.floor}:
            </span>
            <div
              role="tablist"
              aria-label="Select Sewing Floor"
              className="inline-flex items-center p-1 bg-slate-100 rounded-lg gap-1"
            >
              {FLOORS.map((floor) => {
                const active = floor.id === floorId;
                return (
                  <button
                    key={floor.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => onChangeFloor(floor.id)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-600 ${
                      active
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {lang === 'bn'
                      ? `${floor.nameBn} (${floor.lines[0]}–${floor.lines[floor.lines.length - 1]})`
                      : floor.shortName}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Controls: Inspection Type + Date + Lang */}
          <div className="flex flex-wrap items-center gap-3">
            {/* Inspection Type Segmented Toggle */}
            <div
              role="group"
              aria-label="Inspection Type"
              className="inline-flex items-center p-1 bg-slate-100 rounded-lg gap-1"
            >
              <button
                type="button"
                onClick={() => onChangeInspectionType('end-line')}
                aria-pressed={inspectionType === 'end-line'}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-600 ${
                  inspectionType === 'end-line'
                    ? 'bg-orange-600 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t.endLineShort}
              </button>
              <button
                type="button"
                onClick={() => onChangeInspectionType('in-line')}
                aria-pressed={inspectionType === 'in-line'}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-600 ${
                  inspectionType === 'in-line'
                    ? 'bg-orange-600 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t.inLineShort}
              </button>
            </div>

            {/* Date Picker */}
            <label className="inline-flex items-center gap-2 px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-700">
              <Calendar className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
              <span className="sr-only">{t.date}</span>
              <input
                type="date"
                value={date}
                onChange={(e) => {
                  if (e.target.value) onChangeDate(e.target.value);
                }}
                aria-label="Inspection Date"
                className="bg-transparent text-xs font-mono font-semibold text-slate-900 focus:outline-none"
              />
            </label>

            {/* Language Switch */}
            <button
              type="button"
              onClick={onToggleLang}
              aria-label="Switch interface language"
              className="px-3 py-1.5 text-xs font-semibold border border-slate-200 rounded-lg text-slate-700 hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-600"
            >
              {lang === 'bn' ? 'English' : 'বাংলা'}
            </button>

            {/* Firebase Cloud Auth Control */}
            {userEmail ? (
              <div className="inline-flex items-center gap-2 pl-2 border-l border-slate-200">
                <span className="text-xs font-medium text-slate-600 max-w-[140px] truncate hidden sm:inline">
                  {userEmail}
                </span>
                <button
                  type="button"
                  onClick={onSignOut}
                  disabled={authBusy}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold border border-slate-200 rounded-lg text-slate-700 hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
                >
                  <LogOut className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{lang === 'bn' ? 'সাইন আউট' : 'Sign Out'}</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={onSignIn}
                disabled={authBusy}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-slate-300 bg-white text-slate-800 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-600"
              >
                <LogIn className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {authBusy
                    ? lang === 'bn'
                      ? 'লগইন হচ্ছে...'
                      : 'Signing in...'
                    : lang === 'bn'
                    ? 'ক্লাউড সিঙ্ক লগইন'
                    : 'Sign In to Sync'}
                </span>
              </button>
            )}

            {/* PWA Install Action (auto-hidden when already installed) */}
            <PWAInstallButton lang={lang} />
          </div>
        </div>

        {/* Line Picker Strip (Only on Line Inspection & Inspectors views) */}
        {showLinePicker && (
          <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-semibold text-slate-500 mr-1.5">
                {t.line}:
              </span>
              {currentFloor.lines.map((lineCode) => {
                const isSelected = lineCode === line;
                const key = `${date}__${floorId}__${lineCode}__${inspectionType}`;
                const rec = allRecords[key];
                const agg = rec ? aggregateLineRecord(rec) : null;
                const hasData = agg ? agg.totalCheckQty > 0 || agg.totalDefects > 0 : false;
                const isFrozen = rec?.lineFrozen ?? false;

                return (
                  <button
                    key={lineCode}
                    type="button"
                    onClick={() => onChangeLine(lineCode)}
                    aria-pressed={isSelected}
                    aria-label={`Select Line ${lineCode}${hasData ? `, DHU ${formatDhu(agg!.totalDhu)}%` : ''}`}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-600 ${
                      isSelected
                        ? 'bg-slate-900 text-white border-slate-900'
                        : hasData
                        ? 'bg-orange-50/70 text-slate-900 border-orange-200 hover:border-orange-400'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50 hover:text-slate-900'
                    }`}
                  >
                    <span>{lineCode}</span>
                    {hasData && (
                      <span
                        className={`font-mono text-[11px] tabular-nums ${
                          isSelected ? 'text-orange-300' : 'text-orange-700'
                        }`}
                      >
                        {formatDhu(agg!.totalDhu)}
                      </span>
                    )}
                    {isFrozen && (
                      <Lock
                        className={`w-3 h-3 shrink-0 ${
                          isSelected ? 'text-amber-300' : 'text-slate-500'
                        }`}
                        aria-label="Frozen"
                      />
                    )}
                  </button>
                );
              })}
            </div>

            <div className="hidden xl:flex items-center gap-1.5 text-xs text-slate-500">
              <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
              <span>{t.lineIsolationNote}</span>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
