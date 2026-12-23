import { useRef, useState } from 'react';
import { ArrowUpRight, CloudUpload, Download, Lock, Upload } from 'lucide-react';
import { FLOOR_BY_ID, FLOORS } from '../data/factoryConfig';
import { getText } from '../data/translations';
import {
  CustomLinesByFloor,
  FloorId,
  InspectionType,
  Language,
  LineDayRecord,
} from '../types/inspection';
import {
  buildFloorSummary,
  buildFloorSummaryCsv,
  calculateDhu,
  formatDhu,
} from '../utils/qualityMath';
import { validateImportedRecords } from '../utils/storage';
import { TopDefectsPanel } from './TopDefectsPanel';

interface FloorSummaryViewProps {
  floorId: FloorId;
  date: string;
  inspectionType: InspectionType;
  lang: Language;
  allRecords: Record<string, LineDayRecord>;
  customLines: CustomLinesByFloor;
  onSelectFloor: (floorId: FloorId) => void;
  onOpenLine: (floorId: FloorId, line: string) => void;
  onImportRecords: (records: Record<string, LineDayRecord>) => void;
  onSyncAllToCloud: () => Promise<{ ok: boolean; count: number; message?: string }>;
}

export function FloorSummaryView({
  floorId,
  date,
  inspectionType,
  lang,
  allRecords,
  customLines,
  onSelectFloor,
  onOpenLine,
  onImportRecords,
  onSyncAllToCloud,
}: FloorSummaryViewProps) {
  const t = getText(lang);
  const [scopeFilter, setScopeFilter] = useState<InspectionType | 'all'>(
    inspectionType
  );
  const [importMessage, setImportMessage] = useState<string>('');
  const [syncingCloud, setSyncingCloud] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const floorConfig = FLOOR_BY_ID[floorId];
  const summary = buildFloorSummary(
    allRecords,
    floorId,
    date,
    scopeFilter,
    customLines[floorId] || []
  );

  // Also calculate all 3 floors quick comparison strip
  const allFloorSummaries = FLOORS.map((f) => ({
    config: f,
    summary: buildFloorSummary(
      allRecords,
      f.id,
      date,
      scopeFilter,
      customLines[f.id] || []
    ),
  }));
  const totalFactoryLines = allFloorSummaries.reduce(
    (sum, f) => sum + f.summary.lines.length,
    0
  );

  const factoryTotalCheck = allFloorSummaries.reduce(
    (s, f) => s + f.summary.totalCheckQty,
    0
  );
  const factoryTotalDefects = allFloorSummaries.reduce(
    (s, f) => s + f.summary.totalDefects,
    0
  );
  const factoryDhu = calculateDhu(factoryTotalDefects, factoryTotalCheck);

  const handleDownloadCsv = () => {
    const csv = buildFloorSummaryCsv(summary);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `NFL_${floorConfig.nameEn}_${scopeFilter}_${date}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleBackupJson = () => {
    const blob = new Blob([JSON.stringify(allRecords, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Northern_Fashions_QC_Backup_${date}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSyncCloudClick = async () => {
    setSyncingCloud(true);
    setImportMessage('');
    try {
      const res = await onSyncAllToCloud();
      if (res.ok) {
        setImportMessage(
          lang === 'bn'
            ? `${res.count}টি লাইন রিপোর্ট Firebase ক্লাউডে সিঙ্ক হয়েছে।`
            : `Synced ${res.count} line records to Firebase Firestore.`
        );
      } else {
        setImportMessage(
          lang === 'bn'
            ? 'Firebase সিঙ্ক ব্যর্থ হয়েছে — অনুগ্রহ করে Firestore Rules যাচাই করুন।'
            : 'Firebase sync failed — check Firestore security rules in Firebase Console.'
        );
      }
    } finally {
      setSyncingCloud(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const valid = validateImportedRecords(parsed);
      if (!valid) {
        setImportMessage(
          lang === 'bn'
            ? 'সঠিক ব্যাকআপ JSON ফাইল পাওয়া যায়নি।'
            : 'Invalid backup JSON structure.'
        );
        return;
      }
      onImportRecords(valid);
      setImportMessage(
        lang === 'bn'
          ? `${Object.keys(valid).length}টি লাইন রিপোর্ট সফলভাবে ইমপোর্ট হয়েছে।`
          : `Imported ${Object.keys(valid).length} line records successfully.`
      );
    } catch {
      setImportMessage(
        lang === 'bn'
          ? 'ফাইল পড়তে সমস্যা হয়েছে।'
          : 'Failed to read JSON file.'
      );
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-orange-700">
            {t.factoryName} · {date}
          </p>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 mt-0.5">
            {t.floorSummaryTitle} —{' '}
            {lang === 'bn' ? floorConfig.nameBn : floorConfig.nameEn} (
            {floorConfig.lines[0]}–{floorConfig.lines[floorConfig.lines.length - 1]})
          </h1>
        </div>

        {/* Scope Filter + Export/Backup Actions */}
        <div className="no-print flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Summary inspection type filter"
            className="inline-flex items-center p-1 bg-slate-100 rounded-lg gap-1"
          >
            {(
              [
                { id: 'end-line', label: t.endLineShort },
                { id: 'in-line', label: t.inLineShort },
                { id: 'all', label: lang === 'bn' ? 'উভয়ই' : 'Combined' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setScopeFilter(opt.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  scopeFilter === opt.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleSyncCloudClick}
            disabled={syncingCloud}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap disabled:opacity-50"
          >
            <CloudUpload className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>
              {syncingCloud
                ? lang === 'bn'
                  ? 'সিঙ্ক হচ্ছে...'
                  : 'Syncing...'
                : lang === 'bn'
                ? 'ক্লাউডে সিঙ্ক'
                : 'Sync to Cloud'}
            </span>
          </button>

          <button
            type="button"
            onClick={handleDownloadCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-orange-600 hover:bg-orange-700 rounded-lg transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{t.downloadCsv}</span>
          </button>

          <button
            type="button"
            onClick={handleBackupJson}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{t.backupJson}</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{t.restoreJson}</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={handleFileChange}
            className="hidden"
          />
        </div>
      </div>

      {importMessage && (
        <p
          role="status"
          className="text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2"
        >
          {importMessage}
        </p>
      )}

      {/* All 3 Sewing Floors Comparison Strip + Factory Grand Total */}
      <section
        aria-label="All 3 Sewing Floors Comparison"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
      >
        {allFloorSummaries.map(({ config, summary: fSum }) => {
          const isCurrent = config.id === floorId;
          return (
            <button
              key={config.id}
              type="button"
              onClick={() => onSelectFloor(config.id)}
              className={`text-left p-4 rounded-xl border transition-colors ${
                isCurrent
                  ? 'bg-[#C2410C] text-white border-[#9A3412]'
                  : 'bg-white text-slate-900 border-slate-200 hover:border-orange-300'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`text-xs font-bold ${
                    isCurrent ? 'text-orange-100' : 'text-slate-600'
                  }`}
                >
                  {lang === 'bn' ? config.nameBn : config.nameEn} (
                  {config.lines[0]}–{config.lines[config.lines.length - 1]})
                </span>
                <span
                  className={`text-[11px] font-mono ${
                    isCurrent ? 'text-orange-200' : 'text-slate-400'
                  }`}
                >
                  {fSum.lines.length} Lines
                </span>
              </div>
              <div className="mt-2.5 flex items-baseline justify-between gap-2">
                <span className="text-2xl font-extrabold font-mono tabular-nums">
                  {formatDhu(fSum.floorDhu)}%
                </span>
                <span
                  className={`text-xs font-mono tabular-nums ${
                    isCurrent ? 'text-orange-100' : 'text-slate-500'
                  }`}
                >
                  {fSum.totalDefects} / {fSum.totalCheckQty}
                </span>
              </div>
            </button>
          );
        })}

        {/* Factory Overall 3-Floor Total */}
        <div className="p-4 rounded-xl bg-slate-900 text-white border border-slate-800">
          <p className="text-xs font-bold text-slate-300">
            {lang === 'bn'
              ? `সম্পূর্ণ ফ্যাক্টরি (৩ ফ্লোর · ${totalFactoryLines} লাইন)`
              : `Factory Total (3 Floors · ${totalFactoryLines} Lines)`}
          </p>
          <div className="mt-2.5 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-extrabold font-mono tabular-nums text-orange-400">
              {formatDhu(factoryDhu)}%
            </span>
            <span className="text-xs font-mono tabular-nums text-slate-300">
              {factoryTotalDefects} / {factoryTotalCheck}
            </span>
          </div>
        </div>
      </section>

      {/* Floor Line-by-Line End-of-Day Summary Table */}
      <section
        aria-label="Floor Line-by-Line Summary Table"
        className="bg-white border border-slate-200 rounded-xl overflow-hidden"
      >
        <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-slate-900">
            {lang === 'bn'
              ? `${floorConfig.nameBn} — লাইনভিত্তিক সারসংক্ষেপ (${floorConfig.lines[0]} থেকে ${floorConfig.lines[floorConfig.lines.length - 1]})`
              : `${floorConfig.nameEn} — Line-by-Line Breakdown (Lines ${floorConfig.lines[0]} to ${floorConfig.lines[floorConfig.lines.length - 1]})`}
          </h2>
          <span className="text-xs font-mono text-slate-500">
            {t.dhuFormulaLabel}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="bg-slate-100 text-slate-700 border-b border-slate-200 text-xs">
                <th className="py-2.5 px-4 text-left font-bold">{t.line}</th>
                <th className="py-2.5 px-3 text-center font-bold">
                  {lang === 'bn' ? 'ইন্সপেক্টর' : 'Inspectors'}
                </th>
                <th className="py-2.5 px-3 text-right font-bold">
                  {t.totalCheckQty}
                </th>
                <th className="py-2.5 px-3 text-right font-bold">
                  {t.totalDefectiveGmts}
                </th>
                <th className="py-2.5 px-3 text-right font-bold">
                  {t.totalDefectsQty}
                </th>
                <th className="py-2.5 px-3 text-right font-bold">
                  {t.dhu} (%)
                </th>
                <th className="py-2.5 px-3 text-right font-bold">
                  {t.defectsRectified}
                </th>
                <th className="py-2.5 px-3 text-right font-bold">
                  {t.defectsBalance}
                </th>
                <th className="py-2.5 px-3 text-right font-bold">
                  {lang === 'bn' ? 'জিরো OP' : 'Zero OP'}
                </th>
                <th className="py-2.5 px-3 text-left font-bold">
                  {lang === 'bn' ? 'সর্বোচ্চ ডিফেক্ট' : 'Top Defect'}
                </th>
                <th className="py-2.5 px-3 text-center font-bold">
                  {lang === 'bn' ? 'অবস্থা' : 'Status'}
                </th>
                <th className="no-print py-2.5 px-3 text-right font-bold">
                  {lang === 'bn' ? 'খুলুন' : 'Open'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {summary.lines.map((row) => (
                <tr
                  key={row.line}
                  className="hover:bg-orange-50/40 transition-colors"
                >
                  <td className="py-3 px-4 font-bold text-slate-900">
                    {lang === 'bn' ? `লাইন ${row.line}` : `Line ${row.line}`}
                  </td>
                  <td className="py-3 px-3 text-center font-mono text-xs text-slate-600 tabular-nums">
                    {row.activeInspectors}/{row.inspectorCount}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-900">
                    {row.totalCheckQty}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700">
                    {row.totalDefectiveGmts}
                  </td>
                  <td className="py-3 px-3 text-right font-mono font-bold tabular-nums text-slate-900">
                    {row.totalDefects}
                  </td>
                  <td
                    className={`py-3 px-3 text-right font-mono font-bold tabular-nums ${
                      row.dhu > 8
                        ? 'text-red-700'
                        : row.dhu > 5
                        ? 'text-orange-700'
                        : row.totalCheckQty > 0
                        ? 'text-emerald-700'
                        : 'text-slate-400'
                    }`}
                  >
                    {row.totalCheckQty > 0 ? `${formatDhu(row.dhu)}%` : '—'}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums text-emerald-700">
                    {row.totalRectified}
                  </td>
                  <td
                    className={`py-3 px-3 text-right font-mono font-semibold tabular-nums ${
                      row.totalBalance > 0 ? 'text-red-700' : 'text-slate-500'
                    }`}
                  >
                    {row.totalBalance}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700">
                    {row.zeroDefectsOpCount}p
                  </td>
                  <td className="py-3 px-3 text-xs text-slate-700">
                    {row.topDefectQty > 0
                      ? `${row.topDefectLabel} (${row.topDefectQty})`
                      : '—'}
                  </td>
                  <td className="py-3 px-3 text-center text-xs font-medium">
                    {row.lineFrozen ? (
                      <span className="inline-flex items-center gap-1 text-amber-800">
                        <Lock className="w-3 h-3" aria-hidden="true" />
                        <span>{t.frozenLabel}</span>
                      </span>
                    ) : row.totalCheckQty > 0 ? (
                      <span className="text-emerald-700">{t.openLabel}</span>
                    ) : (
                      <span className="text-slate-400">
                        {lang === 'bn' ? 'ফাঁকা' : 'No Data'}
                      </span>
                    )}
                  </td>
                  <td className="no-print py-3 px-3 text-right">
                    <button
                      type="button"
                      onClick={() => onOpenLine(floorId, row.line)}
                      aria-label={`Open Line ${row.line} inspection sheet`}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-orange-700 hover:text-orange-900 whitespace-nowrap"
                    >
                      <span>{lang === 'bn' ? 'দেখুন' : 'Inspect'}</span>
                      <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </td>
                </tr>
              ))}

              {/* Floor Grand Total Row */}
              <tr
                data-testid="floor-total-row"
                className="bg-orange-50 font-bold text-slate-900 border-t-2 border-orange-300"
              >
                <td className="py-3.5 px-4">
                  {lang === 'bn'
                    ? `${floorConfig.nameBn} মোট`
                    : `${floorConfig.nameEn} Total`}
                </td>
                <td className="py-3.5 px-3 text-center font-mono text-xs text-slate-500">
                  {summary.lines.length} Lines
                </td>
                <td className="py-3.5 px-3 text-right font-mono tabular-nums">
                  {summary.totalCheckQty}
                </td>
                <td className="py-3.5 px-3 text-right font-mono tabular-nums">
                  {summary.totalDefectiveGmts}
                </td>
                <td className="py-3.5 px-3 text-right font-mono tabular-nums">
                  {summary.totalDefects}
                </td>
                <td className="py-3.5 px-3 text-right font-mono text-base font-extrabold tabular-nums text-orange-700">
                  {formatDhu(summary.floorDhu)}%
                </td>
                <td className="py-3.5 px-3 text-right font-mono tabular-nums text-emerald-700">
                  {summary.totalRectified}
                </td>
                <td className="py-3.5 px-3 text-right font-mono tabular-nums text-red-700">
                  {summary.totalBalance}
                </td>
                <td className="py-3.5 px-3 text-right font-mono tabular-nums">
                  {summary.totalZeroDefectsOp}p
                </td>
                <td colSpan={3} className="py-3.5 px-3 text-xs text-slate-600">
                  {summary.top5Defects[0]?.qty > 0
                    ? `${lang === 'bn' ? 'প্রধান ডিফেক্ট' : 'Floor Top Defect'}: ${summary.top5Defects[0].labelEn} (${summary.top5Defects[0].qty})`
                    : '—'}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Floor Top 5 Defects Table & Chart */}
      <TopDefectsPanel
        top5Defects={summary.top5Defects}
        totalDefects={summary.totalDefects}
        totalCheckQty={summary.totalCheckQty}
        lang={lang}
        titleOverride={
          lang === 'bn'
            ? `${floorConfig.nameBn} — টপ ৫ ডিফেক্টস সামারি`
            : `${floorConfig.nameEn} — Floor Top 5 Defects Summary`
        }
      />
    </div>
  );
}
