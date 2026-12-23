import { ArrowUpRight, CalendarDays, CalendarRange, Sun } from 'lucide-react';
import {
  InspectionType,
  Language,
  MonthlyReportSummary,
  WeeklyReportSummary,
} from '../types/inspection';
import { formatDhu } from '../utils/qualityMath';

interface WeeklyMonthlyReportPanelProps {
  floorName: string;
  line: string;
  inspectionType: InspectionType;
  selectedDate: string;
  currentWeekReport: WeeklyReportSummary;
  sequentialWeeks: WeeklyReportSummary[];
  monthlyReports: MonthlyReportSummary[];
  lang: Language;
  readOnlyMode: boolean;
  onSelectDate: (date: string) => void;
  onToggleSundayOpen: (weekKey: string) => void;
}

export function WeeklyMonthlyReportPanel({
  floorName,
  line,
  inspectionType,
  selectedDate,
  currentWeekReport,
  sequentialWeeks,
  monthlyReports,
  lang,
  readOnlyMode,
  onSelectDate,
  onToggleSundayOpen,
}: WeeklyMonthlyReportPanelProps) {
  const modeLabel =
    inspectionType === 'end-line'
      ? lang === 'bn'
        ? 'এন্ড লাইন'
        : 'End Line'
      : lang === 'bn'
      ? 'ইন-লাইন প্রসেস'
      : 'In-Line Process';

  const currentMonthKey = selectedDate.slice(0, 7);

  return (
    <div id="weekly-monthly-report" className="space-y-6 print-break-inside-avoid">
      {/* PART 1: WEEKLY REPORT (Monday -> Saturday, Optional Sunday, Auto Week-52 / Week-1...) */}
      <section
        aria-label="Weekly Line Inspection Report"
        className="bg-white border border-slate-200 rounded-xl overflow-hidden"
      >
        {/* Header */}
        <div className="p-4 sm:px-5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-orange-600 text-white flex items-center justify-center shrink-0 mt-0.5">
              <CalendarRange className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {lang === 'bn'
                  ? `সাপ্তাহিক রিপোর্ট (${currentWeekReport.week.weekLabel}) — ${floorName} · লাইন ${line} (${modeLabel})`
                  : `Weekly Report (${currentWeekReport.week.weekLabel}) — ${floorName} · Line ${line} (${modeLabel})`}
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                {lang === 'bn'
                  ? `নর্দান ফ্যাশনস সপ্তাহ: সোমবার (${currentWeekReport.week.mondayDate}) থেকে শনিবার (${currentWeekReport.week.saturdayDate}) · রবিবার সাপ্তাহিক বন্ধ (প্রয়োজনে খোলা করা যাবে)`
                  : `NFL Working Week: Monday (${currentWeekReport.week.mondayDate}) to Saturday (${currentWeekReport.week.saturdayDate}) · Sunday weekly holiday (optional open)`}
              </p>
            </div>
          </div>

          <div className="no-print flex flex-wrap items-center gap-2.5">
            {/* Optional Sunday Working Day Toggle */}
            <button
              type="button"
              disabled={readOnlyMode}
              onClick={() => onToggleSundayOpen(currentWeekReport.week.weekKey)}
              aria-pressed={currentWeekReport.sundayOpen}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors disabled:opacity-60 ${
                currentWeekReport.sundayOpen
                  ? 'bg-emerald-600 text-white border-emerald-700 hover:bg-emerald-700'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
              }`}
            >
              <Sun className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                {currentWeekReport.sundayOpen
                  ? lang === 'bn'
                    ? 'রবিবার খোলা (৭ দিন)'
                    : 'Sunday Open (7-Day Week)'
                  : lang === 'bn'
                  ? 'রবিবার বন্ধ (৬ দিন)'
                  : 'Sunday Holiday (6-Day Week)'}
              </span>
            </button>

            <div className="px-3 py-1.5 rounded-lg bg-orange-600 text-white text-xs font-bold font-mono tabular-nums">
              {currentWeekReport.week.weekLabel} DHU:{' '}
              <span data-testid="weekly-report-dhu">
                {formatDhu(currentWeekReport.weeklyDhu)}%
              </span>
            </div>
          </div>
        </div>

        {/* Day-by-Day Breakdown for Current Week (Mon..Sat + Sun) */}
        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="bg-slate-100 text-slate-700 border-b border-slate-200">
                <th className="py-2.5 px-4 text-left font-bold">
                  {lang === 'bn' ? 'বার' : 'Day'}
                </th>
                <th className="py-2.5 px-3 text-left font-bold">
                  {lang === 'bn' ? 'তারিখ' : 'Date'}
                </th>
                <th className="py-2.5 px-3 text-right font-bold">
                  {lang === 'bn' ? 'মোট চেক Qty' : 'Total Check Qty'}
                </th>
                <th className="py-2.5 px-3 text-right font-bold">
                  {lang === 'bn' ? 'ডিফেক্টিভ Gmts' : 'Defective Gmts'}
                </th>
                <th className="py-2.5 px-3 text-right font-bold">
                  {lang === 'bn' ? 'মোট ডিফেক্টস' : 'Total Defects'}
                </th>
                <th className="py-2.5 px-3 text-right font-bold">DHU (%)</th>
                <th className="py-2.5 px-3 text-right font-bold">
                  {lang === 'bn' ? 'সংশোধিত' : 'Rectified'}
                </th>
                <th className="py-2.5 px-3 text-right font-bold">
                  {lang === 'bn' ? 'ব্যালেন্স' : 'Balance'}
                </th>
                <th className="no-print py-2.5 px-3 text-right font-bold">
                  {lang === 'bn' ? 'আপডেট' : 'Action'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {currentWeekReport.days.map((day) => {
                const isSelectedDay = day.date === selectedDate;
                const isSundayOff = day.isSunday && !currentWeekReport.sundayOpen;

                return (
                  <tr
                    key={day.date}
                    className={`transition-colors ${
                      isSelectedDay
                        ? 'bg-orange-50/70'
                        : isSundayOff
                        ? 'bg-slate-50/70 text-slate-400'
                        : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="py-2 px-4 font-bold">
                      <span>{lang === 'bn' ? day.dayShortBn : day.dayShortEn}</span>
                      {day.isSunday && (
                        <span
                          className={`ml-2 text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                            currentWeekReport.sundayOpen
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-slate-200 text-slate-600'
                          }`}
                        >
                          {currentWeekReport.sundayOpen
                            ? lang === 'bn'
                              ? 'খোলা'
                              : 'Open'
                            : lang === 'bn'
                            ? 'সাপ্তাহিক বন্ধ'
                            : 'Weekly Off'}
                        </span>
                      )}
                    </td>
                    <td className="py-2 px-3 font-mono tabular-nums">{day.date}</td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums">
                      {isSundayOff ? '—' : day.totalCheckQty}
                    </td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums">
                      {isSundayOff ? '—' : day.totalDefectiveGmts}
                    </td>
                    <td className="py-2 px-3 text-right font-mono font-bold tabular-nums">
                      {isSundayOff ? '—' : day.totalDefects}
                    </td>
                    <td className="py-2 px-3 text-right font-mono font-bold tabular-nums text-orange-700">
                      {isSundayOff
                        ? '—'
                        : day.totalCheckQty > 0
                        ? `${formatDhu(day.dhu)}%`
                        : '0.00%'}
                    </td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums text-emerald-700">
                      {isSundayOff ? '—' : day.totalRectified}
                    </td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums text-red-700">
                      {isSundayOff ? '—' : day.totalBalance}
                    </td>
                    <td className="no-print py-2 px-3 text-right">
                      {!isSundayOff && (
                        <button
                          type="button"
                          onClick={() => onSelectDate(day.date)}
                          className={`inline-flex items-center gap-1 text-xs font-semibold ${
                            isSelectedDay
                              ? 'text-slate-500'
                              : 'text-orange-700 hover:text-orange-900'
                          }`}
                        >
                          <span>
                            {isSelectedDay
                              ? lang === 'bn'
                                ? 'চলমান'
                                : 'Active'
                              : lang === 'bn'
                              ? 'খুলুন'
                              : 'Open'}
                          </span>
                          {!isSelectedDay && (
                            <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                          )}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}

              {/* Weekly Grand Total Row */}
              <tr className="bg-orange-50 font-bold text-slate-900 border-t-2 border-orange-300">
                <td colSpan={2} className="py-2.5 px-4">
                  {currentWeekReport.week.weekLabel}{' '}
                  {lang === 'bn'
                    ? `মোট (${currentWeekReport.activeDaysCount} দিন)`
                    : `Total (${currentWeekReport.activeDaysCount} active days)`}
                </td>
                <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                  {currentWeekReport.totalCheckQty}
                </td>
                <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                  {currentWeekReport.totalDefectiveGmts}
                </td>
                <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                  {currentWeekReport.totalDefects}
                </td>
                <td className="py-2.5 px-3 text-right font-mono text-sm font-extrabold text-orange-700 tabular-nums">
                  {formatDhu(currentWeekReport.weeklyDhu)}%
                </td>
                <td className="py-2.5 px-3 text-right font-mono text-emerald-700 tabular-nums">
                  {currentWeekReport.totalRectified}
                </td>
                <td className="py-2.5 px-3 text-right font-mono text-red-700 tabular-nums">
                  {currentWeekReport.totalBalance}
                </td>
                <td className="no-print py-2.5 px-3 text-right font-mono text-[11px] text-slate-500">
                  {currentWeekReport.sundayOpen ? '7d' : '6d'}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Auto-Generated Sequential Weeks Ledger (Week-51, Week-52, Week-1, ...) */}
        <div className="border-t border-slate-200 bg-slate-50/70 p-4 sm:px-5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
              {lang === 'bn'
                ? 'অটো সাপ্তাহিক রিপোর্ট তালিকা (Week-51, Week-52, Week-1 ...)'
                : 'Sequential Auto-Generated Weekly Reports (Week-51, Week-52, Week-1 ...)'}
            </h3>
            <span className="text-[11px] font-mono text-slate-500">
              {lang === 'bn'
                ? 'সাপ্তাহিক DHU = (৬/৭ দিনের মোট ডিফেক্ট ÷ মোট চেক) × ১০০'
                : 'Weekly DHU = (6/7-Day Total Defects ÷ Total Check Qty) × 100'}
            </span>
          </div>

          <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-slate-100 text-slate-700 border-b border-slate-200">
                  <th className="py-2 px-3 text-left font-bold">
                    {lang === 'bn' ? 'সপ্তাহ' : 'Week Name'}
                  </th>
                  <th className="py-2 px-3 text-left font-bold">
                    {lang === 'bn' ? 'তারিখ সীমা (সোম–শনি/রবি)' : 'Date Range (Mon–Sat/Sun)'}
                  </th>
                  <th className="py-2 px-3 text-center font-bold">
                    {lang === 'bn' ? 'কার্যদিবস' : 'Days'}
                  </th>
                  <th className="py-2 px-3 text-right font-bold">
                    {lang === 'bn' ? 'মোট চেক' : 'Check Qty'}
                  </th>
                  <th className="py-2 px-3 text-right font-bold">
                    {lang === 'bn' ? 'মোট ডিফেক্ট' : 'Defects'}
                  </th>
                  <th className="py-2 px-3 text-right font-bold">
                    {lang === 'bn' ? 'সাপ্তাহিক DHU %' : 'Weekly DHU %'}
                  </th>
                  <th className="no-print py-2 px-3 text-right font-bold">
                    {lang === 'bn' ? 'দেখুন' : 'Open'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sequentialWeeks.map((wk) => {
                  const isCurrent = wk.week.weekKey === currentWeekReport.week.weekKey;
                  const endDate = wk.sundayOpen ? wk.week.sundayDate : wk.week.saturdayDate;
                  return (
                    <tr
                      key={wk.week.weekKey}
                      className={isCurrent ? 'bg-orange-50/70 font-semibold' : 'hover:bg-slate-50'}
                    >
                      <td className="py-2 px-3 font-mono font-bold text-slate-900">
                        {wk.week.weekLabel}
                        <span className="ml-1.5 text-[10px] font-normal text-slate-500">
                          ({wk.week.isoYear})
                        </span>
                      </td>
                      <td className="py-2 px-3 font-mono text-slate-600 tabular-nums">
                        {wk.week.mondayDate} → {endDate}
                      </td>
                      <td className="py-2 px-3 text-center font-mono text-slate-600">
                        {wk.activeDaysCount}/{wk.sundayOpen ? '7' : '6'}
                      </td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums">
                        {wk.totalCheckQty}
                      </td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums">
                        {wk.totalDefects}
                      </td>
                      <td className="py-2 px-3 text-right font-mono font-bold text-orange-700 tabular-nums">
                        {formatDhu(wk.weeklyDhu)}%
                      </td>
                      <td className="no-print py-2 px-3 text-right">
                        <button
                          type="button"
                          onClick={() => onSelectDate(wk.week.mondayDate)}
                          className="text-xs font-semibold text-orange-700 hover:text-orange-900"
                        >
                          {isCurrent
                            ? lang === 'bn'
                              ? 'বর্তমান'
                              : 'Current'
                            : lang === 'bn'
                            ? 'দেখুন'
                            : 'View'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* PART 2: MONTHLY REPORT (Directly Below Weekly Report) */}
      <section
        aria-label="Monthly Line Inspection Report"
        className="bg-white border border-slate-200 rounded-xl overflow-hidden"
      >
        <div className="p-4 sm:px-5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0 mt-0.5">
              <CalendarDays className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {lang === 'bn'
                  ? `মাসিক রিপোর্ট (Monthly Report) — ${floorName} · লাইন ${line} (${modeLabel})`
                  : `Monthly Report — ${floorName} · Line ${line} (${modeLabel})`}
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                {lang === 'bn'
                  ? 'মাসিক DHU = (মাসের সকল দিনের মোট ডিফেক্ট ÷ মাসের মোট চেক সংখ্যা) × ১০০ — প্রতিটি লাইনের জন্য এককভাবে আপডেট হয়।'
                  : 'Monthly DHU = (All-Month Total Defects ÷ All-Month Check Qty) × 100 — tracked individually per line and inspection type.'}
              </p>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="bg-slate-100 text-slate-700 border-b border-slate-200">
                <th className="py-2.5 px-4 text-left font-bold">
                  {lang === 'bn' ? 'মাস' : 'Month'}
                </th>
                <th className="py-2.5 px-3 text-left font-bold">
                  {lang === 'bn' ? 'সপ্তাহসমূহ' : 'Weeks Included'}
                </th>
                <th className="py-2.5 px-3 text-center font-bold">
                  {lang === 'bn' ? 'কার্যদিবস' : 'Active Days'}
                </th>
                <th className="py-2.5 px-3 text-right font-bold">
                  {lang === 'bn' ? 'মোট চেক Qty' : 'Total Check Qty'}
                </th>
                <th className="py-2.5 px-3 text-right font-bold">
                  {lang === 'bn' ? 'ডিফেক্টিভ Gmts' : 'Defective Gmts'}
                </th>
                <th className="py-2.5 px-3 text-right font-bold">
                  {lang === 'bn' ? 'মোট ডিফেক্টস' : 'Total Defects'}
                </th>
                <th className="py-2.5 px-3 text-right font-bold">
                  {lang === 'bn' ? 'মাসিক DHU (%)' : 'Monthly DHU (%)'}
                </th>
                <th className="py-2.5 px-3 text-right font-bold">
                  {lang === 'bn' ? 'সংশোধিত' : 'Rectified'}
                </th>
                <th className="py-2.5 px-3 text-right font-bold">
                  {lang === 'bn' ? 'ব্যালেন্স' : 'Balance'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {monthlyReports.map((m) => {
                const isSelectedMonth = m.monthKey === currentMonthKey;
                return (
                  <tr
                    key={m.monthKey}
                    className={
                      isSelectedMonth
                        ? 'bg-orange-50/70 font-semibold text-slate-900'
                        : 'hover:bg-slate-50 text-slate-800'
                    }
                  >
                    <td className="py-2.5 px-4 font-bold">
                      {lang === 'bn' ? m.monthLabelBn : m.monthLabelEn}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-slate-600">
                      {m.weeksIncluded.length > 0 ? m.weeksIncluded.join(', ') : '—'}
                    </td>
                    <td className="py-2.5 px-3 text-center font-mono tabular-nums">
                      {m.activeDaysCount}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {m.totalCheckQty}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {m.totalDefectiveGmts}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold tabular-nums">
                      {m.totalDefects}
                    </td>
                    <td
                      data-testid={isSelectedMonth ? 'monthly-report-dhu' : undefined}
                      className="py-2.5 px-3 text-right font-mono text-sm font-extrabold text-orange-700 tabular-nums"
                    >
                      {formatDhu(m.monthlyDhu)}%
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-emerald-700">
                      {m.totalRectified}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-red-700">
                      {m.totalBalance}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
