import { HOURS_LABELS } from '../data/factoryConfig';
import { getText } from '../data/translations';
import {
  AggregatedMatrix,
  InspectionType,
  Language,
  OperatorDefectRecord,
} from '../types/inspection';
import { formatDhu, getTopOperatorDefects } from '../utils/qualityMath';

interface KpiStripProps {
  inspectionType: InspectionType;
  matrix: AggregatedMatrix;
  weeklyDhu: number;
  monthlyDhu: number;
  zeroDefectsOpCount: number;
  operatorDefects: OperatorDefectRecord[];
  lang: Language;
  onJumpToOperators: () => void;
}

export function KpiStrip({
  inspectionType,
  matrix,
  weeklyDhu,
  monthlyDhu,
  zeroDefectsOpCount,
  operatorDefects,
  lang,
  onJumpToOperators,
}: KpiStripProps) {
  const t = getText(lang);
  const topOps = getTopOperatorDefects(operatorDefects, 5);
  const typePrefix =
    inspectionType === 'end-line'
      ? lang === 'bn'
        ? 'এন্ড লাইন'
        : 'End Line'
      : lang === 'bn'
      ? 'ইন-লাইন'
      : 'In-Line';

  const latestHourLabel =
    matrix.latestActiveHourIndex >= 0
      ? HOURS_LABELS[matrix.latestActiveHourIndex]
      : '—';

  return (
    <section
      aria-label="Key Quality Indicators"
      className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-[1.25fr_1fr_1fr_1.2fr_1.4fr_1fr_2.4fr] gap-3 print-break-inside-avoid"
    >
      {/* 1. Daily OQL / DHU (Primary Highlight Card - Burnt Terracotta matching Reference) */}
      <div
        data-testid="kpi-daily-dhu"
        className="rounded-xl bg-[#C2410C] text-white p-4 flex flex-col justify-between border border-[#9A3412]"
      >
        <p className="text-xs font-semibold text-orange-100 leading-snug">
          {lang === 'bn' ? `দৈনিক ${typePrefix} OQL / DHU` : `Daily ${typePrefix} OQL / DHU`}
        </p>
        <div className="mt-3">
          <p className="text-3xl font-bold font-mono tabular-nums tracking-tight">
            {formatDhu(matrix.totalDhu)}
          </p>
          <p className="mt-1 text-[11px] text-orange-100/90 font-mono tabular-nums">
            {matrix.totalDefects} / {matrix.totalCheckQty} × 100
          </p>
        </div>
      </div>

      {/* 2. Weekly OQL / DHU */}
      <div
        data-testid="kpi-weekly-dhu"
        className="rounded-xl bg-[#EA580C] text-white p-4 flex flex-col justify-between border border-[#C2410C]"
      >
        <p className="text-xs font-semibold text-orange-50 leading-snug">
          {t.weeklyOql}
        </p>
        <p className="mt-3 text-2xl font-bold font-mono tabular-nums tracking-tight">
          {formatDhu(weeklyDhu)}
        </p>
      </div>

      {/* 3. Monthly OQL / DHU */}
      <div
        data-testid="kpi-monthly-dhu"
        className="rounded-xl bg-[#EA580C] text-white p-4 flex flex-col justify-between border border-[#C2410C]"
      >
        <p className="text-xs font-semibold text-orange-50 leading-snug">
          {t.monthlyOql}
        </p>
        <p className="mt-3 text-2xl font-bold font-mono tabular-nums tracking-tight">
          {formatDhu(monthlyDhu)}
        </p>
      </div>

      {/* 4. Hourly Audit OQL / DHU */}
      <div
        data-testid="kpi-hourly-dhu"
        className="rounded-xl bg-[#D9531E] text-white p-4 flex flex-col justify-between border border-[#B84315]"
      >
        <p className="text-xs font-semibold text-orange-50 leading-snug">
          {t.hourlyAuditDhu}
        </p>
        <div className="mt-3">
          <p className="text-2xl font-bold font-mono tabular-nums tracking-tight">
            {formatDhu(matrix.latestHourDhu)}
          </p>
          <p className="mt-1 text-[11px] text-orange-100">
            {lang === 'bn' ? `সর্বশেষ ঘণ্টা: ${latestHourLabel}` : `Latest Hour: ${latestHourLabel}`}
          </p>
        </div>
      </div>

      {/* 5. Hourly Audit Pass Rate */}
      <div
        data-testid="kpi-pass-rate"
        className="rounded-xl bg-[#E06422] text-white p-4 flex flex-col justify-between border border-[#C2410C]"
      >
        <p className="text-xs font-semibold text-orange-50 leading-snug">
          {t.hourlyPassRate}
        </p>
        <div className="mt-3">
          <p className="text-2xl font-bold font-mono tabular-nums tracking-tight whitespace-nowrap">
            <span>{matrix.activeHoursCount}hr</span>
            <span className="mx-1 text-orange-200">/</span>
            <span>{formatDhu(matrix.hourlyPassRate)}%</span>
          </p>
          <p className="mt-1 text-[11px] text-orange-100 font-mono tabular-nums">
            {lang === 'bn'
              ? `ডিফেক্টিভ: ${matrix.totalDefectiveGmts} পিস`
              : `Defective Gmts: ${matrix.totalDefectiveGmts}`}
          </p>
        </div>
      </div>

      {/* 6. Total Zero Defects OP */}
      <div
        data-testid="kpi-zero-op"
        className="rounded-xl bg-[#D96B27] text-white p-4 flex flex-col justify-between border border-[#B8541A]"
      >
        <p className="text-xs font-semibold text-orange-50 leading-snug">
          {t.totalZeroDefectsOp}
        </p>
        <div className="mt-3 flex items-baseline justify-between gap-1">
          <p className="text-2xl font-bold font-mono tabular-nums">
            {zeroDefectsOpCount}p
          </p>
          <button
            type="button"
            onClick={onJumpToOperators}
            className="no-print text-[11px] underline text-orange-100 hover:text-white whitespace-nowrap"
          >
            {lang === 'bn' ? 'এডিট' : 'Edit'}
          </button>
        </div>
      </div>

      {/* 7. Hourly Highest Defects Operation / Operator */}
      <div
        data-testid="kpi-top-operators"
        className="sm:col-span-2 lg:col-span-2 xl:col-span-1 rounded-xl bg-[#C2410C] text-white p-4 border border-[#9A3412] flex flex-col justify-between"
      >
        <div className="flex items-center justify-between gap-2 mb-2">
          <p className="text-xs font-bold text-white leading-snug">
            {t.hourlyHighestDefects}
          </p>
          <button
            type="button"
            onClick={onJumpToOperators}
            className="no-print text-[11px] font-semibold underline text-orange-100 hover:text-white whitespace-nowrap shrink-0"
          >
            {lang === 'bn' ? '+ যোগ করুন' : '+ Update'}
          </button>
        </div>

        {topOps.length === 0 ? (
          <p className="text-xs text-orange-100/90 py-2">
            {t.noOperatorDefects}
          </p>
        ) : (
          <ol className="space-y-1 text-xs">
            {topOps.map((op, index) => (
              <li
                key={op.id}
                className="flex items-center justify-between gap-2 border-b border-orange-300/25 last:border-b-0 pb-0.5 last:pb-0"
              >
                <span className="truncate text-orange-50 font-medium">
                  {index + 1}. {op.operation} — {op.operatorName}
                </span>
                <span className="font-mono font-bold tabular-nums text-white whitespace-nowrap shrink-0">
                  {op.checkQty} / {op.defectQty}
                </span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}
