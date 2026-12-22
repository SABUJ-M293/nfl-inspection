import { DEFECT_CATEGORIES, FLOOR_BY_ID, HOUR_COUNT, INSPECTOR_SLOTS } from '../data/factoryConfig';
import {
  AggregatedMatrix,
  FloorId,
  FloorLineSummaryRow,
  FloorSummaryReport,
  HourlyInspectorSheet,
  InspectionType,
  InspectorSlotId,
  LineDayRecord,
  OperatorDefectRecord,
  TopDefectItem,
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
    updatedAt: new Date().toISOString(),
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

/**
 * Computes Weekly and Monthly OQL / DHU for a specific line & inspection type
 * by summing all stored LineDayRecords in the 7-day window and calendar month up to `selectedDate`.
 */
export function computePeriodDhu(
  allRecords: Record<string, LineDayRecord>,
  selectedDate: string,
  floorId: FloorId,
  line: string,
  inspectionType: InspectionType
): { weeklyDhu: number; monthlyDhu: number; weeklyDays: number; monthlyDays: number } {
  const targetTime = new Date(`${selectedDate}T00:00:00`).getTime();
  const weekStartTime = targetTime - 6 * 24 * 60 * 60 * 1000;
  const monthPrefix = selectedDate.slice(0, 7); // YYYY-MM

  let weekDefects = 0;
  let weekCheck = 0;
  let weeklyDays = 0;

  let monthDefects = 0;
  let monthCheck = 0;
  let monthlyDays = 0;

  for (const rec of Object.values(allRecords)) {
    if (
      rec.floorId !== floorId ||
      rec.line !== line ||
      rec.inspectionType !== inspectionType
    ) {
      continue;
    }
    const recTime = new Date(`${rec.date}T00:00:00`).getTime();
    if (Number.isNaN(recTime) || recTime > targetTime) continue;

    const agg = aggregateLineRecord(rec);
    if (agg.totalCheckQty <= 0 && agg.totalDefects <= 0) continue;

    if (recTime >= weekStartTime) {
      weekDefects += agg.totalDefects;
      weekCheck += agg.totalCheckQty;
      weeklyDays++;
    }

    if (rec.date.startsWith(monthPrefix)) {
      monthDefects += agg.totalDefects;
      monthCheck += agg.totalCheckQty;
      monthlyDays++;
    }
  }

  return {
    weeklyDhu: calculateDhu(weekDefects, weekCheck),
    monthlyDhu: calculateDhu(monthDefects, monthCheck),
    weeklyDays,
    monthlyDays,
  };
}

/**
 * Builds the End-of-Day Floor Summary Report for a single floor (9 lines),
 * strictly aggregating only lines that belong to that floor.
 */
export function buildFloorSummary(
  allRecords: Record<string, LineDayRecord>,
  floorId: FloorId,
  date: string,
  inspectionTypeFilter: InspectionType | 'all'
): FloorSummaryReport {
  const floor = FLOOR_BY_ID[floorId];
  const typesToInclude: InspectionType[] =
    inspectionTypeFilter === 'all' ? ['end-line', 'in-line'] : [inspectionTypeFilter];

  const allFloorSheets: HourlyInspectorSheet[] = [];
  const lines: FloorLineSummaryRow[] = [];

  let totalCheckQty = 0;
  let totalDefectiveGmts = 0;
  let totalDefects = 0;
  let totalRectified = 0;
  let totalZeroDefectsOp = 0;

  for (const line of floor.lines) {
    const lineSheets: HourlyInspectorSheet[] = [];
    let inspectorCount = 2;
    let activeInspectorsSet = new Set<string>();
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
