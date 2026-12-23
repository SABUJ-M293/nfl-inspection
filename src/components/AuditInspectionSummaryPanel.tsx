import { CheckCircle2, ClipboardCheck, XCircle } from 'lucide-react';
import { HOURS_LABELS } from '../data/factoryConfig';
import {
  AuditSummaryMetrics,
  HourlyAuditEntry,
  Language,
} from '../types/inspection';
import {
  calculateDhu,
  calculatePassRate,
  formatDhu,
} from '../utils/qualityMath';

interface AuditInspectionSummaryPanelProps {
  auditMetrics: AuditSummaryMetrics;
  lineFrozen: boolean;
  readOnlyMode: boolean;
  lang: Language;
  onUpdateAuditHour: (
    hourIndex: number,
    patch: Partial<Omit<HourlyAuditEntry, 'hourIndex' | 'updatedAt'>>
  ) => void;
}

export function AuditInspectionSummaryPanel({
  auditMetrics,
  lineFrozen,
  readOnlyMode,
  lang,
  onUpdateAuditHour,
}: AuditInspectionSummaryPanelProps) {
  const locked = lineFrozen || readOnlyMode;

  const parseIntSafe = (raw: string): number => {
    if (raw === '') return 0;
    const n = parseInt(raw, 10);
    return Number.isNaN(n) || n < 0 ? 0 : n;
  };

  return (
    <section
      id="audit-inspection-summary"
      aria-label="Hourly Audit Inspection Summary"
      className="bg-white border border-slate-200 rounded-xl overflow-hidden print-break-inside-avoid"
    >
      {/* Header + Live Linked KPI Summary */}
      <div className="p-4 sm:px-5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-orange-100 text-orange-700 flex items-center justify-center shrink-0 mt-0.5">
            <ClipboardCheck className="w-4 h-4" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">
              {lang === 'bn'
                ? 'অডিট ইন্সপেকশন সামারি (Hourly Audit Summary)'
                : 'Audit Inspection Summary (Hourly Audit)'}
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              {lang === 'bn'
                ? 'এখানে প্রতি ঘণ্টার অডিট ডেটা দিলে উপরের Hourly Audit OQL / DHU এবং Hourly Audit Pass Rate স্বয়ংক্রিয়ভাবে আপডেট হবে।'
                : 'Hourly audit entries here link directly to the Hourly Audit OQL / DHU and Hourly Audit Pass Rate KPI cards above.'}
            </p>
          </div>
        </div>

        {/* Linked Live Totals */}
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <div className="px-3 py-1.5 rounded-lg bg-white border border-slate-200">
            <span className="text-slate-500 mr-1.5">
              {lang === 'bn' ? 'অডিট DHU' : 'Audit OQL/DHU'}:
            </span>
            <strong
              data-testid="audit-summary-dhu"
              className="font-mono text-sm text-orange-700"
            >
              {formatDhu(auditMetrics.auditDhu)}%
            </strong>
          </div>
          <div className="px-3 py-1.5 rounded-lg bg-white border border-slate-200">
            <span className="text-slate-500 mr-1.5">
              {lang === 'bn' ? 'অডিট পাস রেট' : 'Audit Pass Rate'}:
            </span>
            <strong
              data-testid="audit-summary-pass-rate"
              className="font-mono text-sm text-emerald-700"
            >
              {auditMetrics.auditedHoursCount}hr / {formatDhu(auditMetrics.auditPassRate)}%
            </strong>
          </div>
        </div>
      </div>

      {/* 10-Hour Audit Entry Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-xs border-collapse">
          <thead>
            <tr className="bg-slate-100 text-slate-700 border-b border-slate-200">
              <th className="py-2.5 px-3 text-left font-bold min-w-[70px]">
                {lang === 'bn' ? 'ঘণ্টা' : 'Hour'}
              </th>
              <th className="py-2.5 px-2.5 text-center font-bold min-w-[105px]">
                {lang === 'bn' ? 'অডিট চেক Qty' : 'Audit Check Qty'}
              </th>
              <th className="py-2.5 px-2.5 text-center font-bold min-w-[105px]">
                {lang === 'bn' ? 'অডিট ডিফেক্ট' : 'Audit Defects'}
              </th>
              <th className="py-2.5 px-2.5 text-center font-bold min-w-[115px]">
                {lang === 'bn' ? 'ডিফেক্টিভ Gmts' : 'Defective Gmts'}
              </th>
              <th className="py-2.5 px-2.5 text-right font-bold min-w-[85px]">
                {lang === 'bn' ? 'অডিট DHU %' : 'Audit DHU %'}
              </th>
              <th className="py-2.5 px-2.5 text-right font-bold min-w-[90px]">
                {lang === 'bn' ? 'পাস রেট %' : 'Pass Rate %'}
              </th>
              <th className="py-2.5 px-2.5 text-center font-bold min-w-[130px]">
                {lang === 'bn' ? 'অডিট ফলাফল' : 'Audit Status'}
              </th>
              <th className="py-2.5 px-3 text-left font-bold min-w-[140px]">
                {lang === 'bn' ? 'অডিটর নাম' : 'Auditor Name'}
              </th>
              <th className="py-2.5 px-3 text-left font-bold min-w-[160px]">
                {lang === 'bn' ? 'মন্তব্য' : 'Remarks'}
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100">
            {auditMetrics.entries.map((entry, idx) => {
              const hourLabel = HOURS_LABELS[idx];
              const rowDhu = calculateDhu(entry.defects, entry.checkQty);
              const rowPassRate =
                entry.checkQty > 0
                  ? entry.defectiveGmts > 0
                    ? calculatePassRate(entry.checkQty, entry.defectiveGmts)
                    : Math.max(0, Math.round((100 - rowDhu) * 100) / 100)
                  : 0;

              return (
                <tr key={hourLabel} className="hover:bg-slate-50/70 transition-colors">
                  <td className="py-1.5 px-3 font-mono font-bold text-slate-800">
                    {hourLabel}
                  </td>

                  <td className="py-1 px-2 text-center">
                    <input
                      type="number"
                      min={0}
                      step={1}
                      disabled={locked}
                      value={entry.checkQty === 0 ? '' : entry.checkQty}
                      placeholder="0"
                      aria-label={`Audit Check Qty Hour ${hourLabel}`}
                      onChange={(e) => {
                        const checkQty = parseIntSafe(e.target.value);
                        const nextStatus =
                          checkQty === 0
                            ? 'pending'
                            : entry.status === 'pending'
                            ? calculateDhu(entry.defects, checkQty) <= 5.0
                              ? 'pass'
                              : 'fail'
                            : entry.status;
                        onUpdateAuditHour(idx, { checkQty, status: nextStatus });
                      }}
                      className="w-20 py-1 px-2 text-center font-mono font-semibold bg-white border border-slate-200 rounded text-slate-900 disabled:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-orange-500"
                    />
                  </td>

                  <td className="py-1 px-2 text-center">
                    <input
                      type="number"
                      min={0}
                      step={1}
                      disabled={locked}
                      value={entry.defects === 0 ? '' : entry.defects}
                      placeholder="0"
                      aria-label={`Audit Defects Hour ${hourLabel}`}
                      onChange={(e) => {
                        const defects = parseIntSafe(e.target.value);
                        const nextStatus =
                          entry.checkQty > 0
                            ? calculateDhu(defects, entry.checkQty) <= 5.0
                              ? 'pass'
                              : 'fail'
                            : entry.status;
                        onUpdateAuditHour(idx, { defects, status: nextStatus });
                      }}
                      className="w-20 py-1 px-2 text-center font-mono font-semibold bg-white border border-slate-200 rounded text-slate-900 disabled:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-orange-500"
                    />
                  </td>

                  <td className="py-1 px-2 text-center">
                    <input
                      type="number"
                      min={0}
                      step={1}
                      disabled={locked}
                      value={entry.defectiveGmts === 0 ? '' : entry.defectiveGmts}
                      placeholder="0"
                      aria-label={`Audit Defective Gmts Hour ${hourLabel}`}
                      onChange={(e) =>
                        onUpdateAuditHour(idx, {
                          defectiveGmts: parseIntSafe(e.target.value),
                        })
                      }
                      className="w-20 py-1 px-2 text-center font-mono bg-white border border-slate-200 rounded text-slate-900 disabled:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-orange-500"
                    />
                  </td>

                  <td className="py-1.5 px-2.5 text-right font-mono font-bold tabular-nums text-orange-700">
                    {entry.checkQty > 0 ? `${formatDhu(rowDhu)}%` : '—'}
                  </td>

                  <td className="py-1.5 px-2.5 text-right font-mono font-semibold tabular-nums text-emerald-700">
                    {entry.checkQty > 0 ? `${formatDhu(rowPassRate)}%` : '—'}
                  </td>

                  <td className="py-1 px-2 text-center">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        disabled={locked}
                        onClick={() => onUpdateAuditHour(idx, { status: 'pass' })}
                        aria-label={`Mark Hour ${hourLabel} Audit Pass`}
                        aria-pressed={entry.status === 'pass'}
                        className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-bold border transition-colors disabled:opacity-50 ${
                          entry.status === 'pass'
                            ? 'bg-emerald-600 text-white border-emerald-700'
                            : 'bg-white text-slate-600 border-slate-200 hover:bg-emerald-50'
                        }`}
                      >
                        <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                        <span>Pass</span>
                      </button>
                      <button
                        type="button"
                        disabled={locked}
                        onClick={() => onUpdateAuditHour(idx, { status: 'fail' })}
                        aria-label={`Mark Hour ${hourLabel} Audit Fail`}
                        aria-pressed={entry.status === 'fail'}
                        className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-bold border transition-colors disabled:opacity-50 ${
                          entry.status === 'fail'
                            ? 'bg-red-600 text-white border-red-700'
                            : 'bg-white text-slate-600 border-slate-200 hover:bg-red-50'
                        }`}
                      >
                        <XCircle className="w-3 h-3" aria-hidden="true" />
                        <span>Fail</span>
                      </button>
                    </div>
                  </td>

                  <td className="py-1 px-2.5">
                    <input
                      type="text"
                      disabled={locked}
                      value={entry.auditorName}
                      placeholder={lang === 'bn' ? 'অডিটর' : 'Auditor'}
                      aria-label={`Auditor Name Hour ${hourLabel}`}
                      onChange={(e) =>
                        onUpdateAuditHour(idx, { auditorName: e.target.value })
                      }
                      className="w-full py-1 px-2 bg-white border border-slate-200 rounded text-slate-800 placeholder:text-slate-400 disabled:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-orange-500"
                    />
                  </td>

                  <td className="py-1 px-2.5">
                    <input
                      type="text"
                      disabled={locked}
                      value={entry.remarks || ''}
                      placeholder={lang === 'bn' ? 'নোট...' : 'Remarks...'}
                      aria-label={`Audit Remarks Hour ${hourLabel}`}
                      onChange={(e) =>
                        onUpdateAuditHour(idx, { remarks: e.target.value })
                      }
                      className="w-full py-1 px-2 bg-white border border-slate-200 rounded text-slate-800 placeholder:text-slate-400 disabled:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-orange-500"
                    />
                  </td>
                </tr>
              );
            })}

            {/* Audit Totals Row */}
            <tr className="bg-orange-50 font-bold text-slate-900 border-t-2 border-orange-200">
              <td className="py-2.5 px-3">
                {lang === 'bn' ? 'মোট অডিট' : 'Audit Total'}
              </td>
              <td className="py-2.5 px-2.5 text-center font-mono tabular-nums">
                {auditMetrics.totalCheckQty}
              </td>
              <td className="py-2.5 px-2.5 text-center font-mono tabular-nums">
                {auditMetrics.totalDefects}
              </td>
              <td className="py-2.5 px-2.5 text-center font-mono tabular-nums">
                {auditMetrics.totalDefectiveGmts}
              </td>
              <td className="py-2.5 px-2.5 text-right font-mono text-sm font-extrabold text-orange-700 tabular-nums">
                {formatDhu(auditMetrics.auditDhu)}%
              </td>
              <td className="py-2.5 px-2.5 text-right font-mono text-sm font-extrabold text-emerald-700 tabular-nums">
                {formatDhu(auditMetrics.auditPassRate)}%
              </td>
              <td className="py-2.5 px-2.5 text-center font-mono text-xs text-slate-700">
                {auditMetrics.passedHoursCount}P / {auditMetrics.failedHoursCount}F
              </td>
              <td colSpan={2} className="py-2.5 px-3 text-[11px] font-normal text-slate-600">
                {lang === 'bn'
                  ? `অডিটকৃত ঘণ্টা: ${auditMetrics.auditedHoursCount} / ১০ ঘণ্টা`
                  : `Audited Hours: ${auditMetrics.auditedHoursCount} / 10 hours`}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  );
}
