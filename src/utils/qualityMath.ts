import { DEFECT_CATEGORIES, FLOOR_BY_ID, HOUR_COUNT, INSPECTOR_SLOTS } from '../data/factoryConfig';
import {
  AggregatedMatrix,
  AuditSummaryMetrics,
  FloorId,
  FloorLineSummaryRow,
  FloorSummaryReport,
  HourlyAuditEntry,
  HourlyInspectorSheet,
  InspectionType,
  InspectorSlotId,
  LineDayRecord,
  MonthlyReportSummary,
  NflWeekInfo,
  OperatorDefectRecord,
  TopDefectItem,
  WeeklyDayRow,
  WeeklyReportSummary,
} from '../types/inspection';

/**
 * Core DHU formula: (Total Defects / Total Check Qty) * 100
 * Returns 0 when checkQty <= 0 to prevent division by zero / NaN.
 */
export function calculateDhu(totalDefects: number, totalCheckQty: number): number {
  if (!Number.isFinite(totalDefects) || !Number.isFinite(totalCheckQty) || totalCheckQty <= 0) {
    return 0;
  }
  const raw = (Math.max(0, totalDefects) / totalCheckQty) * 100;
  return Math.round(raw * 100) / 100;
}

/**
 * Hourly or Daily Pass Rate: ((CheckQty - DefectiveGmts) / CheckQty) * 100
 */
export function calculatePassRate(totalCheckQty: number, totalDefectiveGmts: number): number {
  if (!Number.isFinite(totalCheckQty) || totalCheckQty <= 0) {
    return 0;
  }
  const safeDefective = Math.min(Math.max(0, totalDefectiveGmts), totalCheckQty);
  const raw = ((totalCheckQty - safeDefective) / totalCheckQty) * 100;
  return Math.round(raw * 100) / 100;
}

/**
 * Defects Balance: Total Defects - Defects Rectified (clamped >= 0)
 */
export function calculateDefectsBalance(totalDefects: number, defectsRectified: number): number {
  return Math.max(0, Math.round(totalDefects) - Math.max(0, Math.round(defectsRectified)));
}

export function formatDhu(value: number): string {
  if (!Number.isFinite(value)) return '0.00';
  return value.toFixed(2);
}

/**
 * Creates a clean empty 10-hour sheet with all 23 defect categories initialized to 0.
 */
export function createEmptySheet(): HourlyInspectorSheet {
  const defects: Record<string, number[]> = {};
  for (const cat of DEFECT_CATEGORIES) {
    defects[cat.id] = Array(HOUR_COUNT).fill(0);
  }
  return {
    defects,
    checkQty: Array(HOUR_COUNT).fill(0),
    defectiveGmts: Array(HOUR_COUNT).fill(0),
    defectsRectified: Array(HOUR_COUNT).fill(0),
    frozenHours: Array(HOUR_COUNT).fill(false),
    sheetFrozen: false,
    styleNo: '',
    buyerName: '',
    updatedAt: new Date(0).toISOString(),
  };
}

/**
 * Creates 10 empty hourly audit entries (1st..10th) for the Hourly Audit Inspection Summary.
 */
export function createEmptyAuditEntries(): HourlyAuditEntry[] {
  return Array.from({ length: HOUR_COUNT }, (_, hourIndex) => ({
    hourIndex,
    checkQty: 0,
    defects: 0,
    defectiveGmts: 0,
    auditorName: '',
    status: 'pending',
    remarks: '',
    updatedAt: new Date(0).toISOString(),
  }));
}

/**
 * Aggregates the 10-hour Audit Inspection Summary linked directly to
 * KPI Card 4 (Hourly Audit OQL / DHU) and KPI Card 5 (Hourly Audit Pass Rate).
 */
export function aggregateAuditEntries(entries: HourlyAuditEntry[] | undefined): AuditSummaryMetrics {
  const normalized: HourlyAuditEntry[] = Array.from({ length: HOUR_COUNT }, (_, idx) => {
    const found = entries?.[idx];
    if (!found) {
      return {
        hourIndex: idx,
        checkQty: 0,
        defects: 0,
        defectiveGmts: 0,
        auditorName: '',
        status: 'pending',
        remarks: '',
        updatedAt: new Date(0).toISOString(),
      };
    }
    return {
      hourIndex: idx,
      checkQty: Math.max(0, Number(found.checkQty) || 0),
      defects: Math.max(0, Number(found.defects) || 0),
      defectiveGmts: Math.max(0, Number(found.defectiveGmts) || 0),
      auditorName: typeof found.auditorName === 'string' ? found.auditorName : '',
      status:
        found.status === 'pass' || found.status === 'fail' ? found.status : 'pending',
      remarks: typeof found.remarks === 'string' ? found.remarks : '',
      updatedAt: typeof found.updatedAt === 'string' ? found.updatedAt : new Date(0).toISOString(),
    };
  });

  let auditedHoursCount = 0;
  let passedHoursCount = 0;
  let failedHoursCount = 0;
  let totalCheckQty = 0;
  let totalDefects = 0;
  let totalDefectiveGmts = 0;
  let latestAuditedHourIndex = -1;

  for (const item of normalized) {
    if (item.checkQty > 0 || item.defects > 0 || item.status !== 'pending') {
      auditedHoursCount++;
      latestAuditedHourIndex = item.hourIndex;
      totalCheckQty += item.checkQty;
      totalDefects += item.defects;
      totalDefectiveGmts += item.defectiveGmts;
      if (item.status === 'pass') {
        passedHoursCount++;
      } else if (item.status === 'fail') {
        failedHoursCount++;
      } else if (item.checkQty > 0) {
        // Auto-classify pending audited hour with checkQty > 0
        if (calculateDhu(item.defects, item.checkQty) <= 5.0) {
          passedHoursCount++;
        } else {
          failedHoursCount++;
        }
      }
    }
  }

  const auditDhu = calculateDhu(totalDefects, totalCheckQty);
  const latestHourAuditDhu =
    latestAuditedHourIndex >= 0
      ? calculateDhu(
          normalized[latestAuditedHourIndex].defects,
          normalized[latestAuditedHourIndex].checkQty
        )
      : 0;

  // Hourly Audit Pass Rate: garment pass rate when defectiveGmts > 0, else hour pass rate / (100 - auditDhu)
  const auditPassRate =
    totalCheckQty > 0
      ? totalDefectiveGmts > 0
        ? calculatePassRate(totalCheckQty, totalDefectiveGmts)
        : auditedHoursCount > 0 && passedHoursCount + failedHoursCount > 0
        ? Math.round((passedHoursCount / auditedHoursCount) * 10000) / 100
        : Math.max(0, Math.round((100 - auditDhu) * 100) / 100)
      : auditedHoursCount > 0
      ? Math.round((passedHoursCount / auditedHoursCount) * 10000) / 100
      : 0;

  return {
    entries: normalized,
    auditedHoursCount,
    passedHoursCount,
    failedHoursCount,
    totalCheckQty,
    totalDefects,
    totalDefectiveGmts,
    auditDhu,
    auditPassRate,
    latestAuditedHourIndex,
    latestHourAuditDhu,
  };
}

/**
 * Returns active inspector slot IDs based on line's configured inspector count (2 or 3).
 */
export function getActiveInspectorSlots(inspectorCount: 2 | 3): InspectorSlotId[] {
  return inspectorCount === 2 ? ['inspector-1', 'inspector-2'] : [...INSPECTOR_SLOTS];
}

/**
 * Aggregates one or more HourlyInspectorSheets into a unified matrix with
 * hourly sums, grand totals, DHU per hour & category, pass rate, and Top 5 Defects.
 */
export function aggregateSheets(sheets: HourlyInspectorSheet[]): AggregatedMatrix {
  const defects: Record<string, number[]> = {};
  for (const cat of DEFECT_CATEGORIES) {
    defects[cat.id] = Array(HOUR_COUNT).fill(0);
  }

  const hourlyCheckQty = Array(HOUR_COUNT).fill(0);
  const hourlyDefectiveGmts = Array(HOUR_COUNT).fill(0);
  const hourlyRectified = Array(HOUR_COUNT).fill(0);

  for (const sheet of sheets) {
    for (const cat of DEFECT_CATEGORIES) {
      const arr = sheet.defects[cat.id];
      if (!arr) continue;
      for (let h = 0; h < HOUR_COUNT; h++) {
        defects[cat.id][h] += Math.max(0, Number(arr[h]) || 0);
      }
    }
    for (let h = 0; h < HOUR_COUNT; h++) {
      hourlyCheckQty[h] += Math.max(0, Number(sheet.checkQty[h]) || 0);
      hourlyDefectiveGmts[h] += Math.max(0, Number(sheet.defectiveGmts[h]) || 0);
      hourlyRectified[h] += Math.max(0, Number(sheet.defectsRectified[h]) || 0);
    }
  }

  const hourlyDefects = Array(HOUR_COUNT).fill(0);
  for (let h = 0; h < HOUR_COUNT; h++) {
    let sum = 0;
    for (const cat of DEFECT_CATEGORIES) {
      sum += defects[cat.id][h];
    }
    hourlyDefects[h] = sum;
  }

  const totalDefects = hourlyDefects.reduce((a, b) => a + b, 0);
  const totalCheckQty = hourlyCheckQty.reduce((a, b) => a + b, 0);
  const totalDefectiveGmts = hourlyDefectiveGmts.reduce((a, b) => a + b, 0);
  const totalRectified = hourlyRectified.reduce((a, b) => a + b, 0);
  const totalBalance = calculateDefectsBalance(totalDefects, totalRectified);
  const totalDhu = calculateDhu(totalDefects, totalCheckQty);

  const hourlyDhu = hourlyDefects.map((d, h) => calculateDhu(d, hourlyCheckQty[h]));
  const hourlyBalance = hourlyDefects.map((d, h) =>
    calculateDefectsBalance(d, hourlyRectified[h])
  );

  let activeHoursCount = 0;
  let latestActiveHourIndex = -1;
  for (let h = 0; h < HOUR_COUNT; h++) {
    if (hourlyCheckQty[h] > 0 || hourlyDefects[h] > 0) {
      activeHoursCount++;
      latestActiveHourIndex = h;
    }
  }

  const latestHourDhu =
    latestActiveHourIndex >= 0 ? hourlyDhu[latestActiveHourIndex] : 0;

  const hourlyPassRate =
    totalCheckQty > 0
      ? totalDefectiveGmts > 0
        ? calculatePassRate(totalCheckQty, totalDefectiveGmts)
        : Math.max(0, Math.round((100 - totalDhu) * 100) / 100)
      : 0;

  const categoryTotals: Record<string, { qty: number; dhu: number }> = {};
  const ranked: TopDefectItem[] = [];

  for (const cat of DEFECT_CATEGORIES) {
    const qty = defects[cat.id].reduce((a, b) => a + b, 0);
    const dhu = calculateDhu(qty, totalCheckQty);
    categoryTotals[cat.id] = { qty, dhu };
    ranked.push({
      categoryId: cat.id,
      labelEn: cat.labelEn,
      labelBn: cat.labelBn,
      qty,
      dhu,
    });
  }

  ranked.sort((a, b) => b.qty - a.qty || b.dhu - a.dhu);
  const nonZeroTop = ranked.filter((item) => item.qty > 0).slice(0, 5);
  const top5Defects = nonZeroTop.length > 0 ? nonZeroTop : ranked.slice(0, 5);

  return {
    defects,
    categoryTotals,
    hourlyDefects,
    hourlyCheckQty,
    hourlyDefectiveGmts,
    hourlyDhu,
    hourlyRectified,
    hourlyBalance,
    totalDefects,
    totalCheckQty,
    totalDefectiveGmts,
    totalDhu,
    totalRectified,
    totalBalance,
    activeHoursCount,
    latestActiveHourIndex,
    latestHourDhu,
    hourlyPassRate,
    top5Defects,
  };
}

/**
 * Aggregates a LineDayRecord across all active inspectors (2 or 3) on that line.
 */
export function aggregateLineRecord(record: LineDayRecord): AggregatedMatrix {
  const slots = getActiveInspectorSlots(record.inspectorCount);
  const sheets = slots.map((slot) => record.sheets[slot]).filter(Boolean);
  return aggregateSheets(sheets);
}

/**
 * Sorts operator defect entries to get the Top 5 Highest Defects Operations / Operators.
 */
export function getTopOperatorDefects(
  records: OperatorDefectRecord[],
  limit = 5
): OperatorDefectRecord[] {
  return [...records]
    .sort((a, b) => b.defectQty - a.defectQty || b.checkQty - a.checkQty)
    .slice(0, limit);
}

// ============================================================================
// NORTHERN FASHIONS LTD. CALENDAR: MONDAY -> SATURDAY (+ OPTIONAL SUNDAY)
// ISO-8601 Week Numbering (Week-1 .. Week-52/53) & Monthly Rollups
// ============================================================================

const DAY_NAMES_EN = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
const DAY_NAMES_BN = ['সোম', 'মঙ্গল', 'বুধ', 'বৃহঃ', 'শুক্র', 'শনি', 'রবি'] as const;

const MONTH_NAMES_EN = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
] as const;

const MONTH_NAMES_BN = [
  'জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন',
  'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর',
] as const;

function parseDateUtc(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map((n) => parseInt(n, 10));
  return new Date(Date.UTC(y || 2026, (m || 1) - 1, d || 1));
}

function formatDateUtc(dt: Date): string {
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Computes Northern Fashions Ltd. ISO week metadata for any YYYY-MM-DD date.
 * Weeks ALWAYS start on Monday and run through Saturday (6 working days),
 * with Sunday as optional 7th day when factory is open.
 */
export function getNflWeekInfo(dateStr: string): NflWeekInfo {
  const dt = parseDateUtc(dateStr);
  // JS getUTCDay(): Sun=0, Mon=1, ..., Sat=6 -> convert to Mon=0..Sun=6
  const dayOffsetFromMon = (dt.getUTCDay() + 6) % 7;

  const monday = new Date(dt.getTime());
  monday.setUTCDate(dt.getUTCDate() - dayOffsetFromMon);

  const dates: string[] = [];
  for (let i = 0; i < 7; i++) {
    const cur = new Date(monday.getTime());
    cur.setUTCDate(monday.getUTCDate() + i);
    dates.push(formatDateUtc(cur));
  }

  // ISO-8601 week number: Thursday of this week determines ISO week-year
  const thursday = new Date(monday.getTime());
  thursday.setUTCDate(monday.getUTCDate() + 3);
  const isoYear = thursday.getUTCFullYear();

  const jan4 = new Date(Date.UTC(isoYear, 0, 4));
  const jan4Offset = (jan4.getUTCDay() + 6) % 7;
  const week1Monday = new Date(jan4.getTime());
  week1Monday.setUTCDate(jan4.getUTCDate() - jan4Offset);

  const diffDays = Math.round(
    (monday.getTime() - week1Monday.getTime()) / (24 * 60 * 60 * 1000)
  );
  const weekNumber = Math.floor(diffDays / 7) + 1;

  return {
    isoYear,
    weekNumber,
    weekLabel: `Week-${weekNumber}`,
    weekKey: `${isoYear}-W${String(weekNumber).padStart(2, '0')}`,
    mondayDate: dates[0],
    saturdayDate: dates[5],
    sundayDate: dates[6],
    dates,
  };
}

/**
 * Builds the 6-day (Mon–Sat) or 7-day (Mon–Sun when Sunday is open or has data)
 * Weekly Report for a specific line & inspection type.
 * Formula: Weekly DHU = (Total Defects over 6 or 7 days ÷ Total Check Qty) × 100
 */
export function buildWeeklyReportForDate(
  allRecords: Record<string, LineDayRecord>,
  selectedDate: string,
  floorId: FloorId,
  line: string,
  inspectionType: InspectionType,
  sundayOpenOverride = false
): WeeklyReportSummary {
  const week = getNflWeekInfo(selectedDate);

  const days: WeeklyDayRow[] = week.dates.map((dateStr, idx) => {
    const key = `${dateStr}__${floorId}__${line}__${inspectionType}`;
    const rec = allRecords[key];
    const agg = rec ? aggregateLineRecord(rec) : null;
    const hasData = Boolean(
      agg && (agg.totalCheckQty > 0 || agg.totalDefects > 0)
    );
    return {
      date: dateStr,
      dayShortEn: DAY_NAMES_EN[idx],
      dayShortBn: DAY_NAMES_BN[idx],
      isSunday: idx === 6,
      totalCheckQty: agg ? agg.totalCheckQty : 0,
      totalDefectiveGmts: agg ? agg.totalDefectiveGmts : 0,
      totalDefects: agg ? agg.totalDefects : 0,
      dhu: agg ? agg.totalDhu : 0,
      totalRectified: agg ? agg.totalRectified : 0,
      totalBalance: agg ? agg.totalBalance : 0,
      hasData,
    };
  });

  const sundayRow = days[6];
  const sundayOpen = Boolean(sundayOpenOverride || sundayRow.hasData);

  let activeDaysCount = 0;
  let totalCheckQty = 0;
  let totalDefectiveGmts = 0;
  let totalDefects = 0;
  let totalRectified = 0;

  for (const day of days) {
    if (day.isSunday && !sundayOpen) continue;
    if (day.hasData) {
      activeDaysCount++;
      totalCheckQty += day.totalCheckQty;
      totalDefectiveGmts += day.totalDefectiveGmts;
      totalDefects += day.totalDefects;
      totalRectified += day.totalRectified;
    }
  }

  return {
    week,
    sundayOpen,
    days,
    activeDaysCount,
    totalCheckQty,
    totalDefectiveGmts,
    totalDefects,
    weeklyDhu: calculateDhu(totalDefects, totalCheckQty),
    totalRectified,
    totalBalance: calculateDefectsBalance(totalDefects, totalRectified),
  };
}

/**
 * Generates sequential chronological weekly reports (e.g. Week-51, Week-52, Week-1...)
 * for a single line & inspection type, always including the selected date's week.
 */
export function buildSequentialWeeklyReports(
  allRecords: Record<string, LineDayRecord>,
  selectedDate: string,
  floorId: FloorId,
  line: string,
  inspectionType: InspectionType,
  sundayOpenMap: Record<string, boolean> = {}
): WeeklyReportSummary[] {
  const weekSeedDates = new Map<string, string>();
  const currentWeek = getNflWeekInfo(selectedDate);
  weekSeedDates.set(currentWeek.weekKey, currentWeek.mondayDate);

  for (const rec of Object.values(allRecords)) {
    if (
      rec.floorId !== floorId ||
      rec.line !== line ||
      rec.inspectionType !== inspectionType
    ) {
      continue;
    }
    const agg = aggregateLineRecord(rec);
    if (agg.totalCheckQty <= 0 && agg.totalDefects <= 0) continue;
    const wk = getNflWeekInfo(rec.date);
    if (!weekSeedDates.has(wk.weekKey)) {
      weekSeedDates.set(wk.weekKey, wk.mondayDate);
    }
  }

  const sortedKeys = Array.from(weekSeedDates.keys()).sort();
  return sortedKeys.map((wkKey) => {
    const mondayDate = weekSeedDates.get(wkKey)!;
    return buildWeeklyReportForDate(
      allRecords,
      mondayDate,
      floorId,
      line,
      inspectionType,
      Boolean(sundayOpenMap[wkKey])
    );
  });
}

/**
 * Generates chronological monthly reports (e.g. December 2026, January 2027...)
 * for a single line & inspection type.
 * Formula: Monthly DHU = (Sum of all defects in month ÷ Sum of all check qty in month) × 100
 */
export function buildMonthlyReports(
  allRecords: Record<string, LineDayRecord>,
  selectedDate: string,
  floorId: FloorId,
  line: string,
  inspectionType: InspectionType
): MonthlyReportSummary[] {
  const selectedMonthKey = selectedDate.slice(0, 7);
  const buckets = new Map<
    string,
    {
      activeDaysCount: number;
      weeks: Set<string>;
      totalCheckQty: number;
      totalDefectiveGmts: number;
      totalDefects: number;
      totalRectified: number;
    }
  >();

  buckets.set(selectedMonthKey, {
    activeDaysCount: 0,
    weeks: new Set<string>(),
    totalCheckQty: 0,
    totalDefectiveGmts: 0,
    totalDefects: 0,
    totalRectified: 0,
  });

  for (const rec of Object.values(allRecords)) {
    if (
      rec.floorId !== floorId ||
      rec.line !== line ||
      rec.inspectionType !== inspectionType
    ) {
      continue;
    }
    const agg = aggregateLineRecord(rec);
    if (agg.totalCheckQty <= 0 && agg.totalDefects <= 0) continue;
    const mKey = rec.date.slice(0, 7);
    if (!buckets.has(mKey)) {
      buckets.set(mKey, {
        activeDaysCount: 0,
        weeks: new Set<string>(),
        totalCheckQty: 0,
        totalDefectiveGmts: 0,
        totalDefects: 0,
        totalRectified: 0,
      });
    }
    const b = buckets.get(mKey)!;
    b.activeDaysCount++;
    b.weeks.add(getNflWeekInfo(rec.date).weekLabel);
    b.totalCheckQty += agg.totalCheckQty;
    b.totalDefectiveGmts += agg.totalDefectiveGmts;
    b.totalDefects += agg.totalDefects;
    b.totalRectified += agg.totalRectified;
  }

  return Array.from(buckets.keys())
    .sort()
    .map((monthKey) => {
      const b = buckets.get(monthKey)!;
      const [yStr, mStr] = monthKey.split('-');
      const mIdx = Math.max(0, Math.min(11, parseInt(mStr, 10) - 1));
      return {
        monthKey,
        monthLabelEn: `${MONTH_NAMES_EN[mIdx]} ${yStr}`,
        monthLabelBn: `${MONTH_NAMES_BN[mIdx]} ${yStr}`,
        activeDaysCount: b.activeDaysCount,
        weeksIncluded: Array.from(b.weeks),
        totalCheckQty: b.totalCheckQty,
        totalDefectiveGmts: b.totalDefectiveGmts,
        totalDefects: b.totalDefects,
        monthlyDhu: calculateDhu(b.totalDefects, b.totalCheckQty),
        totalRectified: b.totalRectified,
        totalBalance: calculateDefectsBalance(b.totalDefects, b.totalRectified),
      };
    });
}

/**
 * Computes Weekly (Mon–Sat + optional Sunday ISO week) and Monthly OQL / DHU
 * for a specific floor, line & inspection type (`end-line` OR `in-line`).
 */
export function computePeriodDhu(
  allRecords: Record<string, LineDayRecord>,
  selectedDate: string,
  floorId: FloorId,
  line: string,
  inspectionType: InspectionType,
  sundayOpen = false
): {
  weeklyDhu: number;
  monthlyDhu: number;
  weeklyDays: number;
  monthlyDays: number;
  weekLabel: string;
  weeklyDefects: number;
  weeklyCheckQty: number;
  monthlyDefects: number;
  monthlyCheckQty: number;
} {
  const weekly = buildWeeklyReportForDate(
    allRecords,
    selectedDate,
    floorId,
    line,
    inspectionType,
    sundayOpen
  );
  const monthlyList = buildMonthlyReports(
    allRecords,
    selectedDate,
    floorId,
    line,
    inspectionType
  );
  const selectedMonthKey = selectedDate.slice(0, 7);
  const monthly = monthlyList.find((m) => m.monthKey === selectedMonthKey);

  return {
    weeklyDhu: weekly.weeklyDhu,
    monthlyDhu: monthly ? monthly.monthlyDhu : 0,
    weeklyDays: weekly.activeDaysCount,
    monthlyDays: monthly ? monthly.activeDaysCount : 0,
    weekLabel: weekly.week.weekLabel,
    weeklyDefects: weekly.totalDefects,
    weeklyCheckQty: weekly.totalCheckQty,
    monthlyDefects: monthly ? monthly.totalDefects : 0,
    monthlyCheckQty: monthly ? monthly.totalCheckQty : 0,
  };
}

/**
 * Conflict-free merge between local LineDayRecord and incoming remote Firestore/tab record.
 * Protects any inspector slot currently being edited locally (`dirtySlots`), and otherwise
 * keeps the newest timestamp per inspector slot and per audit hour so 2 or 3 inspectors can
 * enter data on the exact same line simultaneously with zero conflict or lost keystrokes.
 */
export function mergeLineRecordsConflictFree(
  local: LineDayRecord | undefined,
  remote: LineDayRecord,
  dirtySlots: Set<string> = new Set()
): LineDayRecord {
  if (!local) return remote;

  const mergedSheets = { ...local.sheets };
  for (const slot of INSPECTOR_SLOTS) {
    const dirtyKey = `${remote.id}::${slot}`;
    if (dirtySlots.has(dirtyKey) || dirtySlots.has(`${remote.id}::full`)) {
      mergedSheets[slot] = local.sheets[slot];
      continue;
    }
    const localTime = Date.parse(local.sheets[slot]?.updatedAt || '') || 0;
    const remoteTime = Date.parse(remote.sheets[slot]?.updatedAt || '') || 0;
    mergedSheets[slot] = remoteTime >= localTime ? remote.sheets[slot] : local.sheets[slot];
  }

  // Hour-by-hour audit entry timestamp merge
  const mergedAudit: HourlyAuditEntry[] = Array.from({ length: HOUR_COUNT }, (_, idx) => {
    const localEntry = local.auditEntries?.[idx];
    const remoteEntry = remote.auditEntries?.[idx];
    if (dirtySlots.has(`${remote.id}::audit-${idx}`) || dirtySlots.has(`${remote.id}::full`)) {
      return localEntry || remoteEntry || createEmptyAuditEntries()[idx];
    }
    if (!localEntry) return remoteEntry || createEmptyAuditEntries()[idx];
    if (!remoteEntry) return localEntry;
    const localTime = Date.parse(localEntry.updatedAt || '') || 0;
    const remoteTime = Date.parse(remoteEntry.updatedAt || '') || 0;
    return remoteTime >= localTime ? remoteEntry : localEntry;
  });

  if (dirtySlots.has(`${remote.id}::full`)) {
    return {
      ...local,
      sheets: mergedSheets,
      auditEntries: mergedAudit,
    };
  }

  return {
    ...remote,
    sheets: mergedSheets,
    auditEntries: mergedAudit,
  };
}

/**
 * Builds the End-of-Day Floor Summary Report for a single floor (default lines + custom extra lines),
 * strictly aggregating only lines that belong to that floor.
 */
export function buildFloorSummary(
  allRecords: Record<string, LineDayRecord>,
  floorId: FloorId,
  date: string,
  inspectionTypeFilter: InspectionType | 'all',
  extraLines: string[] = []
): FloorSummaryReport {
  const floor = FLOOR_BY_ID[floorId];
  const floorLines = Array.from(new Set([...floor.lines, ...extraLines]));
  const typesToInclude: InspectionType[] =
    inspectionTypeFilter === 'all' ? ['end-line', 'in-line'] : [inspectionTypeFilter];

  const allFloorSheets: HourlyInspectorSheet[] = [];
  const lines: FloorLineSummaryRow[] = [];

  let totalCheckQty = 0;
  let totalDefectiveGmts = 0;
  let totalDefects = 0;
  let totalRectified = 0;
  let totalZeroDefectsOp = 0;

  for (const line of floorLines) {
    const lineSheets: HourlyInspectorSheet[] = [];
    let inspectorCount = 2;
    const activeInspectorsSet = new Set<string>();
    let zeroDefectsOpCount = 0;
    let lineFrozen = false;
    let frozenHoursMax = 0;

    for (const type of typesToInclude) {
      const key = `${date}__${floorId}__${line}__${type}`;
      const rec = allRecords[key];
      if (!rec) continue;

      inspectorCount = Math.max(inspectorCount, rec.inspectorCount);
      zeroDefectsOpCount += rec.zeroDefectsOpCount || 0;
      if (rec.lineFrozen) lineFrozen = true;

      const slots = getActiveInspectorSlots(rec.inspectorCount);
      for (const slot of slots) {
        const sheet = rec.sheets[slot];
        if (!sheet) continue;
        lineSheets.push(sheet);
        allFloorSheets.push(sheet);

        const sheetHasData =
          sheet.checkQty.some((v) => v > 0) ||
          Object.values(sheet.defects).some((arr) => arr.some((v) => v > 0));
        if (sheetHasData) {
          activeInspectorsSet.add(slot);
        }
        const frozenCount = sheet.sheetFrozen
          ? HOUR_COUNT
          : sheet.frozenHours.filter(Boolean).length;
        frozenHoursMax = Math.max(frozenHoursMax, frozenCount);
      }
    }

    const agg = aggregateSheets(lineSheets);
    const topDefect = agg.top5Defects[0];

    lines.push({
      line,
      floorId,
      inspectorCount,
      activeInspectors: activeInspectorsSet.size,
      totalCheckQty: agg.totalCheckQty,
      totalDefectiveGmts: agg.totalDefectiveGmts,
      totalDefects: agg.totalDefects,
      dhu: agg.totalDhu,
      totalRectified: agg.totalRectified,
      totalBalance: agg.totalBalance,
      zeroDefectsOpCount,
      activeHoursCount: agg.activeHoursCount,
      frozenHoursCount: frozenHoursMax,
      lineFrozen,
      topDefectLabel: topDefect && topDefect.qty > 0 ? topDefect.labelEn : '—',
      topDefectQty: topDefect ? topDefect.qty : 0,
    });

    totalCheckQty += agg.totalCheckQty;
    totalDefectiveGmts += agg.totalDefectiveGmts;
    totalDefects += agg.totalDefects;
    totalRectified += agg.totalRectified;
    totalZeroDefectsOp += zeroDefectsOpCount;
  }

  const floorAgg = aggregateSheets(allFloorSheets);

  return {
    floorId,
    date,
    inspectionType: inspectionTypeFilter,
    lines,
    totalCheckQty,
    totalDefectiveGmts,
    totalDefects,
    floorDhu: calculateDhu(totalDefects, totalCheckQty),
    totalRectified,
    totalBalance: calculateDefectsBalance(totalDefects, totalRectified),
    totalZeroDefectsOp,
    top5Defects: floorAgg.top5Defects,
  };
}

/**
 * Generates RFC 4180 CSV content for a Floor Summary Report.
 */
export function buildFloorSummaryCsv(summary: FloorSummaryReport): string {
  const floor = FLOOR_BY_ID[summary.floorId];
  const header = [
    'Factory',
    'Date',
    'Floor',
    'Inspection Type',
    'Line',
    'Inspectors Active',
    'Total Check Qty',
    'Total Defective Gmts',
    'Total Defects',
    'DHU (%)',
    'Defects Rectified',
    'Defects Balance',
    'Zero Defects OP',
    'Top Defect',
    'Status',
  ];

  const escapeCsv = (val: string | number) => {
    const str = String(val);
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = summary.lines.map((row) =>
    [
      'Northern Fashions Ltd.',
      summary.date,
      floor.nameEn,
      summary.inspectionType,
      row.line,
      `${row.activeInspectors}/${row.inspectorCount}`,
      row.totalCheckQty,
      row.totalDefectiveGmts,
      row.totalDefects,
      formatDhu(row.dhu),
      row.totalRectified,
      row.totalBalance,
      row.zeroDefectsOpCount,
      row.topDefectQty > 0 ? `${row.topDefectLabel} (${row.topDefectQty})` : 'None',
      row.lineFrozen ? 'Frozen' : 'Open',
    ]
      .map(escapeCsv)
      .join(',')
  );

  rows.push(
    [
      'Northern Fashions Ltd.',
      summary.date,
      floor.nameEn,
      summary.inspectionType,
      'FLOOR TOTAL',
      '',
      summary.totalCheckQty,
      summary.totalDefectiveGmts,
      summary.totalDefects,
      formatDhu(summary.floorDhu),
      summary.totalRectified,
      summary.totalBalance,
      summary.totalZeroDefectsOp,
      summary.top5Defects[0]?.qty ? summary.top5Defects[0].labelEn : 'None',
      '',
    ]
      .map(escapeCsv)
      .join(',')
  );

  return [header.map(escapeCsv).join(','), ...rows].join('\n');
}
