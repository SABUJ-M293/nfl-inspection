import { useState } from 'react';
import { Lock, Pin, PinOff, Search, Unlock, Users } from 'lucide-react';
import { DEFECT_CATEGORIES, HOURS_LABELS, HOUR_COUNT } from '../data/factoryConfig';
import { getText } from '../data/translations';
import {
  AggregatedMatrix,
  InspectorSlotId,
  Language,
  LineDayRecord,
} from '../types/inspection';
import {
  aggregateSheets,
  formatDhu,
  getActiveInspectorSlots,
} from '../utils/qualityMath';

interface HourlyInspectionMatrixProps {
  record: LineDayRecord;
  combinedMatrix: AggregatedMatrix;
  selectedSlot: InspectorSlotId | 'combined';
  lang: Language;
  readOnlyMode?: boolean;
  onSelectSlot: (slot: InspectorSlotId | 'combined') => void;
  onChangeInspectorCount: (count: 2 | 3) => void;
  onUpdateDefect: (
    slot: InspectorSlotId,
    categoryId: string,
    hourIndex: number,
    value: number
  ) => void;
  onUpdateMetric: (
    slot: InspectorSlotId,
    field: 'checkQty' | 'defectiveGmts' | 'defectsRectified',
    hourIndex: number,
    value: number
  ) => void;
  onUpdateMeta: (
    slot: InspectorSlotId,
    field: 'styleNo' | 'buyerName',
    value: string
  ) => void;
  onToggleFreezeHour: (slot: InspectorSlotId, hourIndex: number) => void;
  onToggleFreezeSheet: (slot: InspectorSlotId) => void;
  onToggleFreezeLine: () => void;
}

export function HourlyInspectionMatrix({
  record,
  combinedMatrix,
  selectedSlot,
  lang,
  readOnlyMode = false,
  onSelectSlot,
  onChangeInspectorCount,
  onUpdateDefect,
  onUpdateMetric,
  onUpdateMeta,
  onToggleFreezeHour,
  onToggleFreezeSheet,
  onToggleFreezeLine,
}: HourlyInspectionMatrixProps) {
  const t = getText(lang);
  const [freezeCategoryCol, setFreezeCategoryCol] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  const activeSlots = getActiveInspectorSlots(record.inspectorCount);
  const isCombined = selectedSlot === 'combined';
  const activeSheet = !isCombined ? record.sheets[selectedSlot] : null;
  const displayMatrix = isCombined
    ? combinedMatrix
    : aggregateSheets(activeSheet ? [activeSheet] : []);

  const isSheetLocked =
    readOnlyMode || record.lineFrozen || (activeSheet ? activeSheet.sheetFrozen : false);

  const filteredCategories = DEFECT_CATEGORIES.filter((cat) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      cat.labelEn.toLowerCase().includes(q) ||
      cat.labelBn.toLowerCase().includes(q)
    );
  });

  const parseIntSafe = (raw: string): number => {
    if (raw === '') return 0;
    const parsed = parseInt(raw, 10);
    return Number.isNaN(parsed) || parsed < 0 ? 0 : parsed;
  };

  return (
    <section
      id="hourly-entry-matrix"
      aria-label="Hourly Defect Inspection Matrix"
      className="bg-white border border-slate-200 rounded-xl overflow-hidden"
    >
      {/* Matrix Toolbar: Title, Inspector Tabs, Freeze Controls */}
      <div className="p-4 sm:px-5 border-b border-slate-200 space-y-3 bg-slate-50/70">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              {t.entryMatrixTitle}
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              {isCombined ? t.combinedReadOnlyHint : t.entryMatrixHint}
            </p>
          </div>

          {/* Freeze & Column Pin Controls */}
          <div className="no-print flex flex-wrap items-center gap-2">
            {/* Toggle Sticky Category Column Freeze */}
            <button
              type="button"
              onClick={() => setFreezeCategoryCol((prev) => !prev)}
              aria-pressed={freezeCategoryCol}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                freezeCategoryCol
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              {freezeCategoryCol ? (
                <Pin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <PinOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              )}
              <span>{t.freezeCategoryCol}</span>
            </button>

            {/* Freeze Current Inspector Sheet OR Entire Line */}
            {!readOnlyMode && !isCombined ? (
              <button
                type="button"
                onClick={() => onToggleFreezeSheet(selectedSlot)}
                disabled={record.lineFrozen}
                aria-pressed={activeSheet?.sheetFrozen ?? false}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 ${
                  activeSheet?.sheetFrozen
                    ? 'bg-amber-600 text-white border-amber-700 hover:bg-amber-700'
                    : 'bg-white text-slate-800 border-slate-300 hover:bg-slate-100'
                }`}
              >
                {activeSheet?.sheetFrozen ? (
                  <Unlock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                ) : (
                  <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                )}
                <span>
                  {activeSheet?.sheetFrozen ? t.unfreezeSheet : t.freezeSheet}
                </span>
              </button>
            ) : !readOnlyMode ? (
              <button
                type="button"
                onClick={onToggleFreezeLine}
                aria-pressed={record.lineFrozen}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                  record.lineFrozen
                    ? 'bg-amber-600 text-white border-amber-700 hover:bg-amber-700'
                    : 'bg-white text-slate-800 border-slate-300 hover:bg-slate-100'
                }`}
              >
                {record.lineFrozen ? (
                  <Unlock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                ) : (
                  <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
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
            ) : null}
          </div>
        </div>

        {/* Row 2: Multi-Inspector Slot Tabs (2 or 3 Inspectors) + Filter Search + Style/Buyer */}
        <div className="no-print flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200/80">
          <div className="flex flex-wrap items-center gap-2">
            {/* Inspector Slot Tabs */}
            <div
              role="tablist"
              aria-label="Inspector Sheet Selector"
              className="inline-flex flex-wrap items-center p-1 bg-slate-200/70 rounded-lg gap-1"
            >
              {activeSlots.map((slot, idx) => {
                const profile = record.inspectors[slot];
                const sheetAgg = aggregateSheets([record.sheets[slot]]);
                const active = selectedSlot === slot;
                const locked = record.lineFrozen || record.sheets[slot].sheetFrozen;
                return (
                  <button
                    key={slot}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => onSelectSlot(slot)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <span>
                      {lang === 'bn' ? `ইন্সপেক্টর ${idx + 1}` : `Inspector ${idx + 1}`}
                    </span>
                    <span className="text-[11px] font-normal text-slate-500 hidden sm:inline max-w-[110px] truncate">
                      ({profile.name})
                    </span>
                    <span className="font-mono text-[11px] tabular-nums text-orange-700">
                      {sheetAgg.totalDefects}
                    </span>
                    {locked && (
                      <Lock className="w-3 h-3 text-amber-600 shrink-0" aria-label="Frozen" />
                    )}
                  </button>
                );
              })}

              <button
                type="button"
                role="tab"
                aria-selected={isCombined}
                onClick={() => onSelectSlot('combined')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  isCombined
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-700 hover:text-slate-900'
                }`}
              >
                <Users className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{t.combinedLine}</span>
              </button>
            </div>

            {/* 2 vs 3 Inspectors Selector */}
            <div className="inline-flex items-center gap-1 text-xs text-slate-600 ml-1">
              <span>{t.inspectorsPerLine}:</span>
              <button
                type="button"
                onClick={() => onChangeInspectorCount(2)}
                aria-pressed={record.inspectorCount === 2}
                className={`px-2 py-1 rounded text-xs font-mono font-semibold border ${
                  record.inspectorCount === 2
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                }`}
              >
                2
              </button>
              <button
                type="button"
                onClick={() => onChangeInspectorCount(3)}
                aria-pressed={record.inspectorCount === 3}
                className={`px-2 py-1 rounded text-xs font-mono font-semibold border ${
                  record.inspectorCount === 3
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                }`}
              >
                3
              </button>
            </div>
          </div>

          {/* Search Category + Optional Style/Buyer */}
          <div className="flex flex-wrap items-center gap-2">
            {!isCombined && activeSheet && (
              <>
                <input
                  type="text"
                  value={activeSheet.buyerName || ''}
                  disabled={isSheetLocked}
                  onChange={(e) =>
                    onUpdateMeta(selectedSlot, 'buyerName', e.target.value)
                  }
                  placeholder={lang === 'bn' ? 'বায়ার (Buyer)' : 'Buyer'}
                  aria-label="Buyer Name"
                  className="w-28 px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md text-slate-800 placeholder:text-slate-400 disabled:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
                <input
                  type="text"
                  value={activeSheet.styleNo || ''}
                  disabled={isSheetLocked}
                  onChange={(e) =>
                    onUpdateMeta(selectedSlot, 'styleNo', e.target.value)
                  }
                  placeholder={lang === 'bn' ? 'স্টাইল নং' : 'Style No.'}
                  aria-label="Style Number"
                  className="w-28 px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-200 rounded-md text-slate-800 placeholder:text-slate-400 disabled:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
              </>
            )}

            <label className="relative flex items-center">
              <Search
                className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={lang === 'bn' ? 'ডিফেক্ট খুঁজুন...' : 'Filter defect...'}
                aria-label="Filter defect categories"
                className="pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-md text-slate-800 placeholder:text-slate-400 w-40 focus:outline-none focus:ring-2 focus:ring-orange-500"
              />
            </label>
          </div>
        </div>

        {/* Frozen Status Notice */}
        {isSheetLocked && (
          <div
            role="status"
            className="flex items-center justify-between gap-2 px-3 py-2 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900"
          >
            <div className="flex items-center gap-2 font-medium">
              <Lock className="w-3.5 h-3.5 text-amber-700 shrink-0" aria-hidden="true" />
              <span>
                {record.lineFrozen
                  ? lang === 'bn'
                    ? 'এই লাইনের সম্পূর্ণ রিপোর্ট ফ্রিজ (লক) করা আছে। পরিবর্তন করতে আনফ্রিজ করুন।'
                    : 'This entire line report is frozen (locked). Unfreeze the line to make edits.'
                  : lang === 'bn'
                  ? 'এই ইন্সপেক্টরের ডিফেক্ট শিট ফ্রিজ করা আছে। পরিবর্তন করতে "আনফ্রিজ করুন" বাটনে ক্লিক করুন।'
                  : 'This inspector sheet is frozen (locked). Click "Unfreeze Sheet" to edit values.'}
              </span>
            </div>
            {record.lineFrozen && (
              <button
                type="button"
                onClick={onToggleFreezeLine}
                className="no-print text-xs font-semibold underline text-amber-900 hover:text-amber-700 whitespace-nowrap"
              >
                {lang === 'bn' ? 'আনফ্রিজ করুন' : 'Unfreeze Line'}
              </button>
            )}
          </div>
        )}
      </div>

      {/* Scrollable Hourly Defects Matrix Table */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-xs">
          <thead>
            {/* Group Header Row matching Reference Image */}
            <tr className="bg-slate-100 text-slate-800 border-b border-slate-300">
              <th
                rowSpan={2}
                className={`py-2.5 px-3 text-left font-bold text-xs border-r border-slate-300 min-w-[195px] bg-slate-100 ${
                  freezeCategoryCol ? 'sticky left-0 z-20 shadow-[2px_0_4px_-2px_rgba(15,23,42,0.12)]' : ''
                }`}
              >
                {t.defectsCategory}
              </th>
              <th
                colSpan={HOUR_COUNT}
                className="py-1.5 px-2 text-center font-bold text-xs bg-sky-50/90 text-slate-900 border-r border-slate-300 border-b border-slate-200"
              >
                {t.hour}
              </th>
              <th
                colSpan={2}
                className="py-1.5 px-2 text-center font-bold text-xs bg-orange-50 text-slate-900 border-b border-slate-200"
              >
                {t.totalQty}
              </th>
            </tr>

            {/* Individual Hour Columns (1st..10th) with Hour-level Freeze Toggles + Total Defects & DHU */}
            <tr className="bg-slate-50 text-slate-700 border-b border-slate-300">
              {HOURS_LABELS.map((label, hourIdx) => {
                const isHourFrozen =
                  record.lineFrozen ||
                  (activeSheet
                    ? activeSheet.sheetFrozen || activeSheet.frozenHours[hourIdx]
                    : false);
                return (
                  <th
                    key={label}
                    className={`py-1.5 px-1 text-center font-bold border-r border-slate-200 min-w-[66px] ${
                      isHourFrozen ? 'bg-amber-50/90 text-amber-900' : 'bg-sky-50/40'
                    }`}
                  >
                    <div className="flex flex-col items-center gap-1">
                      <span className="font-mono text-[11px]">{label}</span>
                      {!isCombined && activeSheet && (
                        <button
                          type="button"
                          onClick={() => onToggleFreezeHour(selectedSlot, hourIdx)}
                          disabled={record.lineFrozen || activeSheet.sheetFrozen}
                          title={
                            isHourFrozen
                              ? `Unfreeze ${label} Hour`
                              : `Freeze ${label} Hour`
                          }
                          aria-label={
                            isHourFrozen
                              ? `Unfreeze ${label} Hour`
                              : `Freeze ${label} Hour`
                          }
                          className={`no-print inline-flex items-center justify-center w-5 h-5 rounded transition-colors disabled:opacity-50 ${
                            isHourFrozen
                              ? 'bg-amber-600 text-white hover:bg-amber-700'
                              : 'text-slate-400 hover:text-slate-700 hover:bg-slate-200/70'
                          }`}
                        >
                          {isHourFrozen ? (
                            <Lock className="w-3 h-3" aria-hidden="true" />
                          ) : (
                            <Unlock className="w-3 h-3" aria-hidden="true" />
                          )}
                        </button>
                      )}
                    </div>
                  </th>
                );
              })}
              <th className="py-2 px-2 text-right font-bold bg-orange-50/80 border-r border-slate-200 min-w-[68px]">
                {t.defects}
              </th>
              <th className="py-2 px-2 text-right font-bold bg-orange-50/80 min-w-[68px]">
                {t.dhu}
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-200">
            {/* 23 Exact Defect Category Rows */}
            {filteredCategories.map((cat) => {
              const rowVals = displayMatrix.defects[cat.id] || Array(HOUR_COUNT).fill(0);
              const catSummary = displayMatrix.categoryTotals[cat.id] || { qty: 0, dhu: 0 };

              return (
                <tr
                  key={cat.id}
                  className="hover:bg-slate-50/80 transition-colors"
                >
                  <td
                    className={`py-1.5 px-3 font-medium text-slate-900 border-r border-slate-300 bg-white ${
                      freezeCategoryCol
                        ? 'sticky left-0 z-10 shadow-[2px_0_4px_-2px_rgba(15,23,42,0.08)]'
                        : ''
                    }`}
                  >
                    <div className="leading-tight">
                      <span>{cat.labelEn}</span>
                      {lang === 'bn' && (
                        <span className="block text-[10px] text-slate-500">
                          {cat.labelBn}
                        </span>
                      )}
                    </div>
                  </td>

                  {rowVals.map((val, hourIdx) => {
                    const cellLocked =
                      readOnlyMode ||
                      isCombined ||
                      record.lineFrozen ||
                      (activeSheet
                        ? activeSheet.sheetFrozen || activeSheet.frozenHours[hourIdx]
                        : true);

                    return (
                      <td
                        key={hourIdx}
                        className={`p-0.5 border-r border-slate-200 text-center ${
                          cellLocked && !isCombined
                            ? 'bg-amber-50/40'
                            : val > 0
                            ? 'bg-orange-50/50'
                            : ''
                        }`}
                      >
                        {isCombined ? (
                          <span
                            className={`block py-1.5 font-mono tabular-nums ${
                              val > 0
                                ? 'font-bold text-slate-900'
                                : 'text-slate-300'
                            }`}
                          >
                            {val > 0 ? val : ''}
                          </span>
                        ) : (
                          <input
                            type="number"
                            min={0}
                            step={1}
                            value={val === 0 ? '' : val}
                            disabled={cellLocked}
                            placeholder="0"
                            aria-label={`${cat.labelEn} Hour ${HOURS_LABELS[hourIdx]}`}
                            onChange={(e) =>
                              onUpdateDefect(
                                selectedSlot,
                                cat.id,
                                hourIdx,
                                parseIntSafe(e.target.value)
                              )
                            }
                            className={`w-full py-1 px-1 text-center font-mono tabular-nums text-xs rounded transition-colors focus:outline-none focus:ring-2 focus:ring-orange-500 ${
                              cellLocked
                                ? 'bg-transparent text-slate-500 cursor-not-allowed'
                                : val > 0
                                ? 'bg-white font-bold text-slate-900 border border-orange-200'
                                : 'bg-transparent text-slate-800 placeholder:text-slate-300 hover:bg-slate-100/70'
                            }`}
                          />
                        )}
                      </td>
                    );
                  })}

                  <td className="py-1.5 px-2 text-right font-mono font-bold tabular-nums text-slate-900 bg-orange-50/30 border-r border-slate-200">
                    {catSummary.qty}
                  </td>
                  <td className="py-1.5 px-2 text-right font-mono font-semibold tabular-nums text-orange-700 bg-orange-50/30">
                    {formatDhu(catSummary.dhu)}
                  </td>
                </tr>
              );
            })}

            {/* Divider Spacer Row before Summary Block (Matching Reference Sheet Structure) */}
            <tr className="bg-slate-200/80 h-2">
              <td colSpan={HOUR_COUNT + 3} className="p-0" />
            </tr>

            {/* Summary Row 1: Total Defects QTY (Auto-summed) */}
            <tr
              data-testid="summary-total-defects"
              className="bg-slate-100 font-bold text-slate-900"
            >
              <td
                className={`py-2 px-3 border-r border-slate-300 bg-slate-100 ${
                  freezeCategoryCol
                    ? 'sticky left-0 z-10 shadow-[2px_0_4px_-2px_rgba(15,23,42,0.1)]'
                    : ''
                }`}
              >
                {t.totalDefectsQty}
              </td>
              {displayMatrix.hourlyDefects.map((val, idx) => (
                <td
                  key={idx}
                  className="py-2 px-1 text-center font-mono tabular-nums border-r border-slate-200"
                >
                  {val}
                </td>
              ))}
              <td className="py-2 px-2 text-right font-mono tabular-nums bg-orange-100/70 border-r border-slate-200">
                {displayMatrix.totalDefects}
              </td>
              <td className="py-2 px-2 text-right font-mono tabular-nums bg-orange-100/70 text-slate-500">
                —
              </td>
            </tr>

            {/* Summary Row 2: Total Check QTY (Editable Input per Hour) */}
            <tr
              data-testid="summary-total-check"
              className="bg-white font-semibold text-slate-900"
            >
              <td
                className={`py-2 px-3 border-r border-slate-300 bg-white ${
                  freezeCategoryCol
                    ? 'sticky left-0 z-10 shadow-[2px_0_4px_-2px_rgba(15,23,42,0.1)]'
                    : ''
                }`}
              >
                {t.totalCheckQty}
              </td>
              {displayMatrix.hourlyCheckQty.map((val, hourIdx) => {
                const cellLocked =
                  readOnlyMode ||
                  isCombined ||
                  record.lineFrozen ||
                  (activeSheet
                    ? activeSheet.sheetFrozen || activeSheet.frozenHours[hourIdx]
                    : true);

                return (
                  <td
                    key={hourIdx}
                    className={`p-0.5 border-r border-slate-200 text-center ${
                      cellLocked && !isCombined ? 'bg-amber-50/40' : 'bg-sky-50/30'
                    }`}
                  >
                    {isCombined ? (
                      <span className="block py-1.5 font-mono tabular-nums">
                        {val}
                      </span>
                    ) : (
                      <input
                        type="number"
                        min={0}
                        step={1}
                        value={val === 0 ? '' : val}
                        disabled={cellLocked}
                        placeholder="0"
                        aria-label={`Total Check QTY Hour ${HOURS_LABELS[hourIdx]}`}
                        onChange={(e) =>
                          onUpdateMetric(
                            selectedSlot,
                            'checkQty',
                            hourIdx,
                            parseIntSafe(e.target.value)
                          )
                        }
                        className={`w-full py-1 px-1 text-center font-mono font-bold tabular-nums text-xs rounded focus:outline-none focus:ring-2 focus:ring-sky-600 ${
                          cellLocked
                            ? 'bg-transparent text-slate-500 cursor-not-allowed'
                            : 'bg-white text-slate-900 border border-sky-200'
                        }`}
                      />
                    )}
                  </td>
                );
              })}
              <td className="py-2 px-2 text-right font-mono font-bold tabular-nums bg-sky-50 border-r border-slate-200">
                {displayMatrix.totalCheckQty}
              </td>
              <td className="py-2 px-2 text-right font-mono tabular-nums bg-sky-50 text-slate-500">
                —
              </td>
            </tr>

            {/* Summary Row 3: Total Defective Gmts (Editable Input per Hour) */}
            <tr
              data-testid="summary-defective-gmts"
              className="bg-white font-medium text-slate-900"
            >
              <td
                className={`py-2 px-3 border-r border-slate-300 bg-white ${
                  freezeCategoryCol
                    ? 'sticky left-0 z-10 shadow-[2px_0_4px_-2px_rgba(15,23,42,0.1)]'
                    : ''
                }`}
              >
                {t.totalDefectiveGmts}
              </td>
              {displayMatrix.hourlyDefectiveGmts.map((val, hourIdx) => {
                const cellLocked =
                  readOnlyMode ||
                  isCombined ||
                  record.lineFrozen ||
                  (activeSheet
                    ? activeSheet.sheetFrozen || activeSheet.frozenHours[hourIdx]
                    : true);

                return (
                  <td
                    key={hourIdx}
                    className={`p-0.5 border-r border-slate-200 text-center ${
                      cellLocked && !isCombined ? 'bg-amber-50/40' : ''
                    }`}
                  >
                    {isCombined ? (
                      <span className="block py-1.5 font-mono tabular-nums">
                        {val}
                      </span>
                    ) : (
                      <input
                        type="number"
                        min={0}
                        step={1}
                        value={val === 0 ? '' : val}
                        disabled={cellLocked}
                        placeholder="0"
                        aria-label={`Total Defective Gmts Hour ${HOURS_LABELS[hourIdx]}`}
                        onChange={(e) =>
                          onUpdateMetric(
                            selectedSlot,
                            'defectiveGmts',
                            hourIdx,
                            parseIntSafe(e.target.value)
                          )
                        }
                        className={`w-full py-1 px-1 text-center font-mono tabular-nums text-xs rounded focus:outline-none focus:ring-2 focus:ring-orange-500 ${
                          cellLocked
                            ? 'bg-transparent text-slate-500 cursor-not-allowed'
                            : 'bg-white text-slate-900 border border-slate-200'
                        }`}
                      />
                    )}
                  </td>
                );
              })}
              <td className="py-2 px-2 text-right font-mono font-bold tabular-nums bg-slate-50 border-r border-slate-200">
                {displayMatrix.totalDefectiveGmts}
              </td>
              <td className="py-2 px-2 text-right font-mono tabular-nums bg-slate-50 text-slate-500">
                —
              </td>
            </tr>

            {/* Summary Row 4: DHU (Auto-calculated: Total Defects / Total Check Qty * 100) */}
            <tr
              data-testid="summary-dhu-row"
              className="bg-orange-50 font-bold text-orange-950"
            >
              <td
                className={`py-2.5 px-3 border-r border-slate-300 bg-orange-50 ${
                  freezeCategoryCol
                    ? 'sticky left-0 z-10 shadow-[2px_0_4px_-2px_rgba(15,23,42,0.1)]'
                    : ''
                }`}
              >
                {t.dhu} (%)
              </td>
              {displayMatrix.hourlyDhu.map((val, idx) => (
                <td
                  key={idx}
                  className="py-2.5 px-1 text-center font-mono tabular-nums border-r border-orange-200/70"
                >
                  {displayMatrix.hourlyCheckQty[idx] > 0 ? formatDhu(val) : '—'}
                </td>
              ))}
              <td className="py-2.5 px-2 text-right font-mono tabular-nums bg-orange-100 border-r border-orange-200 text-slate-600">
                %
              </td>
              <td
                data-testid="matrix-total-dhu"
                className="py-2.5 px-2 text-right font-mono text-sm font-extrabold tabular-nums bg-orange-600 text-white"
              >
                {formatDhu(displayMatrix.totalDhu)}
              </td>
            </tr>

            {/* Summary Row 5: Defects Rectified (Editable Input per Hour) */}
            <tr
              data-testid="summary-rectified"
              className="bg-white font-medium text-slate-900"
            >
              <td
                className={`py-2 px-3 border-r border-slate-300 bg-white ${
                  freezeCategoryCol
                    ? 'sticky left-0 z-10 shadow-[2px_0_4px_-2px_rgba(15,23,42,0.1)]'
                    : ''
                }`}
              >
                {t.defectsRectified}
              </td>
              {displayMatrix.hourlyRectified.map((val, hourIdx) => {
                const cellLocked =
                  readOnlyMode ||
                  isCombined ||
                  record.lineFrozen ||
                  (activeSheet
                    ? activeSheet.sheetFrozen || activeSheet.frozenHours[hourIdx]
                    : true);

                return (
                  <td
                    key={hourIdx}
                    className={`p-0.5 border-r border-slate-200 text-center ${
                      cellLocked && !isCombined ? 'bg-amber-50/40' : ''
                    }`}
                  >
                    {isCombined ? (
                      <span className="block py-1.5 font-mono tabular-nums text-emerald-700">
                        {val}
                      </span>
                    ) : (
                      <input
                        type="number"
                        min={0}
                        step={1}
                        value={val === 0 ? '' : val}
                        disabled={cellLocked}
                        placeholder="0"
                        aria-label={`Defects Rectified Hour ${HOURS_LABELS[hourIdx]}`}
                        onChange={(e) =>
                          onUpdateMetric(
                            selectedSlot,
                            'defectsRectified',
                            hourIdx,
                            parseIntSafe(e.target.value)
                          )
                        }
                        className={`w-full py-1 px-1 text-center font-mono tabular-nums text-xs rounded focus:outline-none focus:ring-2 focus:ring-emerald-600 ${
                          cellLocked
                            ? 'bg-transparent text-slate-500 cursor-not-allowed'
                            : 'bg-white text-emerald-800 border border-slate-200'
                        }`}
                      />
                    )}
                  </td>
                );
              })}
              <td className="py-2 px-2 text-right font-mono font-bold tabular-nums text-emerald-700 bg-emerald-50/50 border-r border-slate-200">
                {displayMatrix.totalRectified}
              </td>
              <td className="py-2 px-2 text-right font-mono tabular-nums bg-emerald-50/50 text-slate-400">
                —
              </td>
            </tr>

            {/* Summary Row 6: Defects Balance (Auto: Total Defects - Defects Rectified) */}
            <tr
              data-testid="summary-balance"
              className="bg-slate-50 font-bold text-slate-900"
            >
              <td
                className={`py-2 px-3 border-r border-slate-300 bg-slate-50 ${
                  freezeCategoryCol
                    ? 'sticky left-0 z-10 shadow-[2px_0_4px_-2px_rgba(15,23,42,0.1)]'
                    : ''
                }`}
              >
                {t.defectsBalance}
              </td>
              {displayMatrix.hourlyBalance.map((val, idx) => (
                <td
                  key={idx}
                  className={`py-2 px-1 text-center font-mono tabular-nums border-r border-slate-200 ${
                    val > 0 ? 'text-red-700' : 'text-slate-500'
                  }`}
                >
                  {val}
                </td>
              ))}
              <td
                className={`py-2 px-2 text-right font-mono font-bold tabular-nums border-r border-slate-200 ${
                  displayMatrix.totalBalance > 0
                    ? 'bg-red-50 text-red-700'
                    : 'bg-emerald-50 text-emerald-700'
                }`}
              >
                {displayMatrix.totalBalance}
              </td>
              <td className="py-2 px-2 text-right font-mono tabular-nums bg-slate-50 text-slate-400">
                —
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Formula Footer */}
      <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
        <span className="font-mono">{t.dhuFormulaLabel}</span>
        <span className="text-slate-500">
          {lang === 'bn'
            ? 'প্রতি ঘণ্টার লক আইকনে ক্লিক করে আলাদাভাবে ফ্রিজ করা যাবে।'
            : 'Click the lock icon in any hour column header to freeze individual hours after inspection.'}
        </span>
      </div>
    </section>
  );
}
