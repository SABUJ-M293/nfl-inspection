import { useState } from 'react';
import { Calendar, Check, Lock, Plus, ShieldCheck, X } from 'lucide-react';
import { FLOOR_BY_ID, FLOORS } from '../data/factoryConfig';
import { getText } from '../data/translations';
import {
  CustomLinesByFloor,
  FloorId,
  InspectionType,
  Language,
  LineDayRecord,
} from '../types/inspection';
import { aggregateLineRecord, formatDhu } from '../utils/qualityMath';
import { sanitizeLineCode } from '../utils/storage';
import { PWAInstallButton } from './PWAInstallButton';

interface WorkspaceToolbarProps {
  floorId: FloorId;
  line: string;
  inspectionType: InspectionType;
  date: string;
  lang: Language;
  allRecords: Record<string, LineDayRecord>;
  customLines: CustomLinesByFloor;
  showLinePicker: boolean;
  readOnlyMode: boolean;
  onChangeFloor: (floorId: FloorId) => void;
  onChangeLine: (line: string) => void;
  onAddCustomLine: (floorId: FloorId, lineCode: string) => boolean;
  onRemoveCustomLine: (floorId: FloorId, lineCode: string) => void;
  onChangeInspectionType: (type: InspectionType) => void;
  onChangeDate: (date: string) => void;
  onToggleLang: () => void;
}

export function WorkspaceToolbar({
  floorId,
  line,
  inspectionType,
  date,
  lang,
  allRecords,
  customLines,
  showLinePicker,
  readOnlyMode,
  onChangeFloor,
  onChangeLine,
  onAddCustomLine,
  onRemoveCustomLine,
  onChangeInspectionType,
  onChangeDate,
  onToggleLang,
}: WorkspaceToolbarProps) {
  const t = getText(lang);
  const currentFloor = FLOOR_BY_ID[floorId];
  const floorExtraLines = customLines[floorId] || [];
  const allFloorLines = Array.from(
    new Set([...currentFloor.lines, ...floorExtraLines])
  );

  const [addingLine, setAddingLine] = useState(false);
  const [newLineInput, setNewLineInput] = useState('');
  const [addError, setAddError] = useState<string | null>(null);

  const handleConfirmAddLine = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = sanitizeLineCode(newLineInput);
    if (!cleaned) {
      setAddError(lang === 'bn' ? 'লাইনের নাম লিখুন (যেমন A1)' : 'Enter line code (e.g. A1)');
      return;
    }
    if (allFloorLines.includes(cleaned)) {
      setAddError(
        lang === 'bn' ? `লাইন ${cleaned} ইতিমধ্যে আছে` : `Line ${cleaned} already exists`
      );
      return;
    }
    const ok = onAddCustomLine(floorId, cleaned);
    if (ok) {
      setNewLineInput('');
      setAddError(null);
      setAddingLine(false);
    }
  };

  return (
    <section
      aria-label="Floor, line, and inspection controls"
      className="no-print bg-white border-b border-slate-200"
    >
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-3.5 space-y-3">
        {/* Top Controls Row: Floor Tabs, Inspection Type, Date, Language (Sign In to Sync removed per Image 2) */}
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
                const extraCount = (customLines[floor.id] || []).length;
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
                      ? `${floor.nameBn} (${floor.lines[0]}–${floor.lines[floor.lines.length - 1]}${extraCount > 0 ? `+${extraCount}` : ''})`
                      : `${floor.shortName}${extraCount > 0 ? ` +${extraCount}` : ''}`}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Controls: Inspection Type + Date + Lang + PWA Install */}
          <div className="flex flex-wrap items-center gap-2.5">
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

            {/* PWA Install Action (auto-hidden when already installed) */}
            <PWAInstallButton lang={lang} />
          </div>
        </div>

        {/* Line Picker Strip + Dynamic Add Extra Line (A1, A2, etc.) */}
        {showLinePicker && (
          <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-semibold text-slate-500 mr-1.5">
                {t.line}:
              </span>
              {allFloorLines.map((lineCode) => {
                const isSelected = lineCode === line;
                const isCustom = floorExtraLines.includes(lineCode);
                const key = `${date}__${floorId}__${lineCode}__${inspectionType}`;
                const rec = allRecords[key];
                const agg = rec ? aggregateLineRecord(rec) : null;
                const hasData = agg ? agg.totalCheckQty > 0 || agg.totalDefects > 0 : false;
                const isFrozen = rec?.lineFrozen ?? false;

                return (
                  <div key={lineCode} className="inline-flex items-center">
                    <button
                      type="button"
                      onClick={() => onChangeLine(lineCode)}
                      aria-pressed={isSelected}
                      aria-label={`Select Line ${lineCode}${hasData ? `, DHU ${formatDhu(agg!.totalDhu)}%` : ''}`}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-600 ${
                        isCustom && !readOnlyMode ? 'rounded-l-md border-r-0' : 'rounded-md'
                      } ${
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
                    {isCustom && !readOnlyMode && (
                      <button
                        type="button"
                        onClick={() => onRemoveCustomLine(floorId, lineCode)}
                        title={lang === 'bn' ? `লাইন ${lineCode} মুছুন` : `Remove custom line ${lineCode}`}
                        aria-label={`Remove custom line ${lineCode}`}
                        className={`px-1.5 py-1.5 rounded-r-md border text-xs transition-colors ${
                          isSelected
                            ? 'bg-slate-800 text-slate-300 border-slate-900 hover:text-white'
                            : 'bg-slate-50 text-slate-400 border-slate-200 hover:text-red-600 hover:bg-red-50'
                        }`}
                      >
                        <X className="w-3 h-3" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                );
              })}

              {/* Add Extra Line Button / Inline Form (e.g. A1, A2) */}
              {!readOnlyMode && !addingLine && (
                <button
                  type="button"
                  onClick={() => {
                    setAddingLine(true);
                    setAddError(null);
                  }}
                  aria-label={lang === 'bn' ? 'অতিরিক্ত লাইন যোগ করুন' : 'Add extra line'}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-semibold border border-dashed border-orange-400 text-orange-700 bg-orange-50/40 hover:bg-orange-50 transition-colors whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{lang === 'bn' ? 'লাইন যোগ' : 'Add Line'}</span>
                </button>
              )}

              {!readOnlyMode && addingLine && (
                <form
                  onSubmit={handleConfirmAddLine}
                  className="inline-flex items-center gap-1 bg-orange-50 border border-orange-300 rounded-md px-1.5 py-0.5"
                >
                  <input
                    type="text"
                    value={newLineInput}
                    onChange={(e) => {
                      setNewLineInput(e.target.value.toUpperCase());
                      setAddError(null);
                    }}
                    placeholder="A1, A2"
                    aria-label="New line code"
                    autoFocus
                    className="w-20 px-1.5 py-1 text-xs font-mono font-bold bg-white border border-orange-200 rounded text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-orange-600"
                  />
                  <button
                    type="submit"
                    aria-label="Confirm add line"
                    className="p-1 rounded bg-orange-600 text-white hover:bg-orange-700"
                  >
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAddingLine(false);
                      setNewLineInput('');
                      setAddError(null);
                    }}
                    aria-label="Cancel add line"
                    className="p-1 rounded text-slate-500 hover:text-slate-900"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </form>
              )}
              {addError && (
                <span role="alert" className="text-[11px] font-semibold text-red-600 ml-1">
                  {addError}
                </span>
              )}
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
