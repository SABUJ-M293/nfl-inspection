import { getText } from '../data/translations';
import { Language, TopDefectItem } from '../types/inspection';
import { formatDhu } from '../utils/qualityMath';

interface TopDefectsPanelProps {
  top5Defects: TopDefectItem[];
  totalDefects: number;
  totalCheckQty: number;
  lang: Language;
  titleOverride?: string;
}

export function TopDefectsPanel({
  top5Defects,
  totalDefects,
  totalCheckQty,
  lang,
  titleOverride,
}: TopDefectsPanelProps) {
  const t = getText(lang);

  const maxQty = Math.max(10, ...top5Defects.map((d) => d.qty));
  const maxDhu = Math.max(5, ...top5Defects.map((d) => d.dhu));
  const yAxisMax = Math.ceil(Math.max(maxQty, maxDhu) / 10) * 10 || 10;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((r) => Math.round(yAxisMax * r));

  // SVG chart geometry
  const chartWidth = 620;
  const chartHeight = 250;
  const padLeft = 42;
  const padRight = 18;
  const padTop = 26;
  const padBottom = 56;
  const plotW = chartWidth - padLeft - padRight;
  const plotH = chartHeight - padTop - padBottom;
  const groupCount = Math.max(1, top5Defects.length);
  const groupWidth = plotW / groupCount;
  const barWidth = Math.min(26, groupWidth * 0.26);

  return (
    <section
      aria-label="Top 5 Defects Analysis"
      className="bg-white border border-slate-200 rounded-xl overflow-hidden print-break-inside-avoid"
    >
      {/* Section Header Bar (Warm Industrial Orange matching Reference) */}
      <div className="px-5 py-3 bg-[#EA580C] text-white flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-bold tracking-tight">
          {titleOverride || t.top5Defects}
        </h2>
        <div className="flex items-center gap-3 text-xs text-orange-50 font-mono tabular-nums">
          <span>
            {lang === 'bn' ? 'মোট ডিফেক্টস' : 'Total Defects'}: {totalDefects}
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {lang === 'bn' ? 'মোট চেক' : 'Total Check'}: {totalCheckQty}
          </span>
        </div>
      </div>

      {/* 2-Column Body: Table Left + Bar Chart Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
        {/* Left: Top 5 Defects Table */}
        <div className="lg:col-span-5 overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="bg-orange-50 text-slate-800 border-b border-orange-200/80">
                <th className="py-2.5 px-4 text-left font-bold text-xs">
                  {t.defectsCategory}
                </th>
                <th className="py-2.5 px-3 text-right font-bold text-xs w-20">
                  {t.qty}
                </th>
                <th className="py-2.5 px-4 text-right font-bold text-xs w-24">
                  {t.dhu} (%)
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {top5Defects.map((item, idx) => (
                <tr
                  key={item.categoryId}
                  data-testid={`top5-row-${idx}`}
                  className="hover:bg-orange-50/40 transition-colors"
                >
                  <td className="py-3 px-4 font-semibold text-slate-900">
                    <span className="text-slate-400 font-mono text-xs mr-2">
                      {idx + 1}.
                    </span>
                    {lang === 'bn' ? `${item.labelEn}` : item.labelEn}
                    {lang === 'bn' && (
                      <span className="block text-[11px] font-normal text-slate-500 ml-5">
                        {item.labelBn}
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-3 text-right font-mono font-bold tabular-nums text-slate-900">
                    {item.qty}
                  </td>
                  <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-orange-700">
                    {formatDhu(item.dhu)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Right: Dual-Series Bar Chart (Qty in Steel Blue + DHU in Burnt Orange) */}
        <div className="lg:col-span-7 p-4 sm:p-5 flex flex-col justify-between bg-white">
          <div className="flex items-center justify-between gap-2 mb-2">
            <h3 className="text-xs font-bold text-slate-600">
              {lang === 'bn'
                ? 'টপ ৫ ডিফেক্টস চার্ট (সংখ্যা বনাম DHU %)'
                : 'Top 5 Defects Distribution (Qty vs DHU %)'}
            </h3>
            <div className="flex items-center gap-4 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-2.5 rounded-xs bg-[#2563EB] inline-block" />
                <span>{t.qty}</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-2.5 rounded-xs bg-[#EA580C] inline-block" />
                <span>{t.dhu} %</span>
              </span>
            </div>
          </div>

          <div className="w-full overflow-x-auto">
            <svg
              viewBox={`0 0 ${chartWidth} ${chartHeight}`}
              role="img"
              aria-label="Top 5 Defects Bar Chart comparing Defect Quantity and DHU percentage"
              className="w-full h-auto min-w-[420px] max-h-[260px]"
            >
              {/* Horizontal Gridlines & Y-Axis Labels */}
              {ticks.map((tickVal) => {
                const y = padTop + plotH - (tickVal / yAxisMax) * plotH;
                return (
                  <g key={tickVal}>
                    <line
                      x1={padLeft}
                      y1={y}
                      x2={chartWidth - padRight}
                      y2={y}
                      stroke="#E2E8F0"
                      strokeWidth="1"
                    />
                    <text
                      x={padLeft - 8}
                      y={y + 4}
                      textAnchor="end"
                      className="fill-slate-500 text-[11px] font-mono"
                    >
                      {tickVal}
                    </text>
                  </g>
                );
              })}

              {/* Bars */}
              {top5Defects.map((item, idx) => {
                const centerX = padLeft + groupWidth * idx + groupWidth / 2;
                const qtyHeight = Math.max(0, (item.qty / yAxisMax) * plotH);
                const dhuHeight = Math.max(0, (item.dhu / yAxisMax) * plotH);
                const qtyY = padTop + plotH - qtyHeight;
                const dhuY = padTop + plotH - dhuHeight;

                const shortLabel =
                  item.labelEn.length > 14
                    ? `${item.labelEn.slice(0, 13)}…`
                    : item.labelEn;

                return (
                  <g key={item.categoryId}>
                    {/* Qty Bar (Blue) */}
                    <rect
                      x={centerX - barWidth - 3}
                      y={qtyY}
                      width={barWidth}
                      height={qtyHeight}
                      rx="3"
                      fill="#2563EB"
                    />
                    {item.qty > 0 && (
                      <text
                        x={centerX - barWidth / 2 - 3}
                        y={qtyY - 5}
                        textAnchor="middle"
                        className="fill-slate-800 text-[11px] font-mono font-semibold"
                      >
                        {item.qty}
                      </text>
                    )}

                    {/* DHU Bar (Burnt Orange) */}
                    <rect
                      x={centerX + 3}
                      y={dhuY}
                      width={barWidth}
                      height={dhuHeight}
                      rx="3"
                      fill="#EA580C"
                    />
                    {item.dhu > 0 && (
                      <text
                        x={centerX + barWidth / 2 + 3}
                        y={dhuY - 5}
                        textAnchor="middle"
                        className="fill-orange-700 text-[10px] font-mono font-semibold"
                      >
                        {formatDhu(item.dhu)}
                      </text>
                    )}

                    {/* X-Axis Category Label */}
                    <text
                      x={centerX}
                      y={padTop + plotH + 20}
                      textAnchor="middle"
                      className="fill-slate-700 text-[11px] font-medium"
                    >
                      {shortLabel}
                    </text>
                  </g>
                );
              })}

              {/* Baseline */}
              <line
                x1={padLeft}
                y1={padTop + plotH}
                x2={chartWidth - padRight}
                y2={padTop + plotH}
                stroke="#94A3B8"
                strokeWidth="1.2"
              />
            </svg>
          </div>
        </div>
      </div>
    </section>
  );
}
