import { Lock, Unlock, UserCheck } from 'lucide-react';
import { FLOOR_BY_ID, INSPECTOR_SLOTS } from '../data/factoryConfig';
import { getText } from '../data/translations';
import {
  FloorId,
  InspectionType,
  InspectorSlotId,
  Language,
  LineDayRecord,
} from '../types/inspection';
import { aggregateSheets, formatDhu } from '../utils/qualityMath';

interface InspectorsManagementViewProps {
  floorId: FloorId;
  line: string;
  date: string;
  inspectionType: InspectionType;
  record: LineDayRecord;
  lang: Language;
  onUpdateInspectorProfile: (
    slot: InspectorSlotId,
    field: 'name' | 'employeeId',
    value: string
  ) => void;
  onChangeInspectorCount: (count: 2 | 3) => void;
  onToggleFreezeSheet: (slot: InspectorSlotId) => void;
  onToggleFreezeLine: () => void;
  onOpenInspectorSheet: (slot: InspectorSlotId) => void;
}

export function InspectorsManagementView({
  floorId,
  line,
  date,
  inspectionType,
  record,
  lang,
  onUpdateInspectorProfile,
  onChangeInspectorCount,
  onToggleFreezeSheet,
  onToggleFreezeLine,
  onOpenInspectorSheet,
}: InspectorsManagementViewProps) {
  const t = getText(lang);
  const floorConfig = FLOOR_BY_ID[floorId];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-orange-700">
            {t.factoryName} · {lang === 'bn' ? floorConfig.nameBn : floorConfig.nameEn} ·{' '}
            {lang === 'bn' ? `লাইন ${line}` : `Line ${line}`} ·{' '}
            {inspectionType === 'end-line' ? t.endLineShort : t.inLineShort} · {date}
          </p>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 mt-0.5">
            {lang === 'bn'
              ? `লাইন ${line} — কোয়ালিটি ইন্সপেক্টর ও ফ্রিজ নিয়ন্ত্রণ`
              : `Line ${line} — Quality Inspectors & Freeze Controls`}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center gap-2 bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-xs">
            <span className="font-semibold text-slate-700">
              {t.inspectorsPerLine}:
            </span>
            <button
              type="button"
              onClick={() => onChangeInspectorCount(2)}
              aria-pressed={record.inspectorCount === 2}
              className={`px-2.5 py-1 rounded font-mono font-bold ${
                record.inspectorCount === 2
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              2
            </button>
            <button
              type="button"
              onClick={() => onChangeInspectorCount(3)}
              aria-pressed={record.inspectorCount === 3}
              className={`px-2.5 py-1 rounded font-mono font-bold ${
                record.inspectorCount === 3
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              3
            </button>
          </div>

          <button
            type="button"
            onClick={onToggleFreezeLine}
            className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
              record.lineFrozen
                ? 'bg-amber-600 text-white border-amber-700 hover:bg-amber-700'
                : 'bg-white text-slate-800 border-slate-300 hover:bg-slate-50'
            }`}
          >
            {record.lineFrozen ? (
              <Unlock className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <Lock className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>
              {record.lineFrozen
                ? lang === 'bn'
                  ? 'লাইন আনফ্রিজ করুন'
                  : 'Unfreeze Line'
                : lang === 'bn'
                ? 'সম্পূর্ণ লাইন ফ্রিজ করুন'
                : 'Freeze Entire Line'}
            </span>
          </button>
        </div>
      </div>

      {/* 3 Inspector Slot Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {INSPECTOR_SLOTS.map((slot, idx) => {
          const isEnabled = idx < record.inspectorCount;
          const profile = record.inspectors[slot];
          const sheet = record.sheets[slot];
          const agg = aggregateSheets([sheet]);
          const isLocked = record.lineFrozen || sheet.sheetFrozen;

          return (
            <div
              key={slot}
              className={`bg-white border rounded-xl p-5 flex flex-col justify-between gap-4 ${
                isEnabled ? 'border-slate-200' : 'border-slate-200/70 opacity-60'
              }`}
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <UserCheck
                      className={`w-4 h-4 ${
                        isEnabled ? 'text-orange-600' : 'text-slate-400'
                      }`}
                      aria-hidden="true"
                    />
                    <h2 className="text-sm font-bold text-slate-900">
                      {lang === 'bn'
                        ? `কোয়ালিটি ইন্সপেক্টর ${idx + 1}`
                        : `Quality Inspector ${idx + 1}`}
                    </h2>
                  </div>
                  <span className="text-xs font-medium text-slate-500">
                    {!isEnabled
                      ? lang === 'bn'
                        ? 'নিষ্ক্রিয়'
                        : 'Inactive'
                      : isLocked
                      ? t.frozenLabel
                      : t.openLabel}
                  </span>
                </div>

                <div className="space-y-3">
                  <div>
                    <label
                      htmlFor={`qi-name-${slot}`}
                      className="block text-xs font-semibold text-slate-600 mb-1"
                    >
                      {lang === 'bn' ? 'ইন্সপেক্টরের নাম' : 'Inspector Name'}
                    </label>
                    <input
                      id={`qi-name-${slot}`}
                      type="text"
                      value={profile.name}
                      disabled={!isEnabled}
                      onChange={(e) =>
                        onUpdateInspectorProfile(slot, 'name', e.target.value)
                      }
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500 disabled:bg-slate-50"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor={`qi-id-${slot}`}
                      className="block text-xs font-semibold text-slate-600 mb-1"
                    >
                      {lang === 'bn' ? 'আইডি নং' : 'Employee ID'}
                    </label>
                    <input
                      id={`qi-id-${slot}`}
                      type="text"
                      value={profile.employeeId}
                      disabled={!isEnabled}
                      onChange={(e) =>
                        onUpdateInspectorProfile(slot, 'employeeId', e.target.value)
                      }
                      className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500 disabled:bg-slate-50"
                    />
                  </div>
                </div>

                {/* Live Inspector Performance Summary */}
                <div className="pt-3 border-t border-slate-100 grid grid-cols-3 gap-2 text-center">
                  <div>
                    <p className="text-[11px] text-slate-500">Check</p>
                    <p className="text-sm font-mono font-bold tabular-nums text-slate-900">
                      {agg.totalCheckQty}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-500">Defects</p>
                    <p className="text-sm font-mono font-bold tabular-nums text-slate-900">
                      {agg.totalDefects}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-500">DHU</p>
                    <p className="text-sm font-mono font-bold tabular-nums text-orange-700">
                      {formatDhu(agg.totalDhu)}%
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  disabled={!isEnabled}
                  onClick={() => onOpenInspectorSheet(slot)}
                  className="flex-1 px-3 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors disabled:opacity-40"
                >
                  {lang === 'bn' ? 'শিট খুলুন' : 'Open Sheet'}
                </button>
                <button
                  type="button"
                  disabled={!isEnabled || record.lineFrozen}
                  onClick={() => onToggleFreezeSheet(slot)}
                  className={`px-3 py-2 text-xs font-semibold rounded-lg border transition-colors disabled:opacity-40 ${
                    sheet.sheetFrozen
                      ? 'bg-amber-600 text-white border-amber-700'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {sheet.sheetFrozen ? t.unfreezeSheet : t.freezeSheet}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
