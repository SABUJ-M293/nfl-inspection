import { buildRecordKey, DEFECT_CATEGORIES, FLOORS, HOUR_COUNT } from '../data/factoryConfig';
import {
  CustomLinesByFloor,
  FloorId,
  HourlyAuditEntry,
  HourlyInspectorSheet,
  InspectionType,
  InspectorProfile,
  InspectorSlotId,
  LineDayRecord,
} from '../types/inspection';
import { createEmptyAuditEntries, createEmptySheet } from './qualityMath';

export const STORAGE_KEY = 'nfl_qc_inspection_records_v1';
export const CUSTOM_LINES_STORAGE_KEY = 'nfl_qc_custom_lines_v1';
export const SUNDAY_OPEN_STORAGE_KEY = 'nfl_qc_sunday_open_weeks_v1';

export function getTodayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function offsetDate(baseDate: string, deltaDays: number): string {
  const dt = new Date(`${baseDate}T00:00:00`);
  dt.setDate(dt.getDate() + deltaDays);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function defaultInspectorsForLine(line: string): Record<InspectorSlotId, InspectorProfile> {
  return {
    'inspector-1': {
      slotId: 'inspector-1',
      name: `QI-${line}1 (Rasheda)`,
      employeeId: `NFL-${line}01`,
      active: true,
    },
    'inspector-2': {
      slotId: 'inspector-2',
      name: `QI-${line}2 (Sumaiya)`,
      employeeId: `NFL-${line}02`,
      active: true,
    },
    'inspector-3': {
      slotId: 'inspector-3',
      name: `QI-${line}3 (Kamrul)`,
      employeeId: `NFL-${line}03`,
      active: false,
    },
  };
}

export function createEmptyLineRecord(
  date: string,
  floorId: FloorId,
  line: string,
  inspectionType: InspectionType
): LineDayRecord {
  return {
    id: buildRecordKey(date, floorId, line, inspectionType),
    date,
    floorId,
    line,
    inspectionType,
    inspectorCount: 2,
    inspectors: defaultInspectorsForLine(line),
    sheets: {
      'inspector-1': createEmptySheet(),
      'inspector-2': createEmptySheet(),
      'inspector-3': createEmptySheet(),
    },
    auditEntries: createEmptyAuditEntries(),
    zeroDefectsOpCount: 0,
    operatorDefects: [],
    lineFrozen: false,
  };
}

function populateSheet(
  checkQty: number[],
  defectiveGmts: number[],
  defectsRectified: number[],
  defectEntries: Record<string, number[]>,
  frozenHoursCount = 0,
  styleNo = 'NFL-TS-204',
  buyerName = 'H&M Nordic'
): HourlyInspectorSheet {
  const sheet = createEmptySheet();
  sheet.checkQty = [...checkQty, ...Array(Math.max(0, HOUR_COUNT - checkQty.length)).fill(0)].slice(0, HOUR_COUNT);
  sheet.defectiveGmts = [...defectiveGmts, ...Array(Math.max(0, HOUR_COUNT - defectiveGmts.length)).fill(0)].slice(0, HOUR_COUNT);
  sheet.defectsRectified = [...defectsRectified, ...Array(Math.max(0, HOUR_COUNT - defectsRectified.length)).fill(0)].slice(0, HOUR_COUNT);
  sheet.styleNo = styleNo;
  sheet.buyerName = buyerName;

  for (const [catId, vals] of Object.entries(defectEntries)) {
    if (sheet.defects[catId]) {
      sheet.defects[catId] = [
        ...vals,
        ...Array(Math.max(0, HOUR_COUNT - vals.length)).fill(0),
      ].slice(0, HOUR_COUNT);
    }
  }

  for (let i = 0; i < Math.min(frozenHoursCount, HOUR_COUNT); i++) {
    sheet.frozenHours[i] = true;
  }

  return sheet;
}

/**
 * Generates deterministic initial factory seed data for Northern Fashions Ltd.
 * Includes Sewing-01 (Line A matching the reference sheet, plus B & C),
 * Sewing-02 (Line J & K), and Sewing-03 (Line S & ZA1), plus prior-day history
 * so Daily / Weekly / Monthly DHU and Floor Summary work immediately out of the box.
 */
export function buildInitialSeedRecords(today: string): Record<string, LineDayRecord> {
  const records: Record<string, LineDayRecord> = {};

  // 1. Sewing-01, Line A, End Line (Today) - Matches user's reference image numbers closely!
  // Combined Line A Total Check = 2425, Total Defects = 160 -> DHU = 6.60%
  // Top 5: Open Seam (50), Un cut Thread (50), Skip Stitch (30), Broken Stitch (20), Part Up Down (10)
  const lineAEnd = createEmptyLineRecord(today, 'sewing-01', 'A', 'end-line');
  lineAEnd.inspectorCount = 2;
  lineAEnd.inspectors['inspector-1'] = {
    slotId: 'inspector-1',
    name: 'Mst. Nasrin Akter',
    employeeId: 'NFL-A01',
    active: true,
  };
  lineAEnd.inspectors['inspector-2'] = {
    slotId: 'inspector-2',
    name: 'Md. Sohel Rana',
    employeeId: 'NFL-A02',
    active: true,
  };
  lineAEnd.sheets['inspector-1'] = populateSheet(
    [160, 155, 160, 150, 155, 150, 155, 140, 0, 0], // sum = 1225
    [10, 9, 10, 9, 9, 8, 9, 8, 0, 0],
    [10, 9, 10, 9, 9, 8, 8, 6, 0, 0],
    {
      broken_stitch: [2, 1, 2, 1, 2, 1, 1, 1, 0, 0], // 11
      skip_stitch: [2, 2, 2, 2, 2, 2, 2, 2, 0, 0], // 16
      open_seam: [4, 3, 4, 3, 3, 3, 3, 3, 0, 0], // 26
      uncut_thread: [4, 3, 3, 4, 3, 3, 3, 3, 0, 0], // 26
      part_up_down: [1, 1, 1, 0, 1, 0, 1, 0, 0, 0], // 5
    },
    4,
    'NFL-PK-412',
    'C&A Europe'
  );
  lineAEnd.sheets['inspector-2'] = populateSheet(
    [150, 150, 150, 150, 150, 150, 150, 150, 0, 0], // sum = 1200 -> line total 2425
    [9, 9, 8, 9, 8, 8, 8, 7, 0, 0],
    [9, 9, 8, 9, 8, 8, 7, 5, 0, 0],
    {
      broken_stitch: [1, 2, 1, 1, 1, 1, 1, 1, 0, 0], // 9 -> total 20
      skip_stitch: [2, 2, 2, 2, 2, 2, 1, 1, 0, 0], // 14 -> total 30
      open_seam: [3, 3, 3, 3, 3, 3, 3, 3, 0, 0], // 24 -> total 50
      uncut_thread: [3, 3, 3, 3, 3, 3, 3, 3, 0, 0], // 24 -> total 50
      part_up_down: [1, 0, 1, 1, 0, 1, 0, 1, 0, 0], // 5 -> total 10
    },
    4,
    'NFL-PK-412',
    'C&A Europe'
  );
  lineAEnd.zeroDefectsOpCount = 8;
  lineAEnd.auditEntries = createEmptyAuditEntries().map((entry, idx) => {
    if (idx < 8) {
      const defectsList = [2, 2, 3, 2, 2, 1, 2, 2];
      const defectiveList = [2, 2, 2, 2, 2, 1, 2, 1];
      return {
        ...entry,
        checkQty: 32,
        defects: defectsList[idx],
        defectiveGmts: defectiveList[idx],
        auditorName: 'Md. Rashed (QA)',
        status: defectsList[idx] <= 2 ? 'pass' : 'fail',
        remarks: defectsList[idx] > 2 ? 'Open seam follow-up' : 'OK',
        updatedAt: new Date().toISOString(),
      };
    }
    return entry;
  });
  lineAEnd.operatorDefects = [
    { id: 'op-1', operation: 'Neck Joint', operatorName: 'সকিনা', checkQty: 270, defectQty: 7, hourIndex: 7 },
    { id: 'op-2', operation: 'Side Joint', operatorName: 'তাসলিমা', checkQty: 270, defectQty: 5, hourIndex: 7 },
    { id: 'op-3', operation: 'Neck Top Stitch', operatorName: 'মার্জিন', checkQty: 265, defectQty: 5, hourIndex: 7 },
    { id: 'op-4', operation: 'Bottom Hem', operatorName: 'তানিয়া', checkQty: 265, defectQty: 5, hourIndex: 7 },
    { id: 'op-5', operation: 'Label Joint', operatorName: 'হাসিন', checkQty: 270, defectQty: 4, hourIndex: 7 },
  ];
  records[lineAEnd.id] = lineAEnd;

  // Prior day history for Line A End Line (yesterday in same week + last week) so Weekly & Monthly reports work immediately
  const prevDay1 = offsetDate(today, -1);
  const lineAEndPrev1 = createEmptyLineRecord(prevDay1, 'sewing-01', 'A', 'end-line');
  lineAEndPrev1.sheets['inspector-1'] = populateSheet(
    [250, 250, 250, 250, 250, 250, 250, 250, 0, 0],
    [14, 15, 13, 14, 13, 12, 13, 12, 0, 0],
    [14, 15, 13, 14, 13, 12, 13, 12, 0, 0],
    {
      open_seam: [5, 6, 5, 5, 5, 5, 5, 5, 0, 0],
      uncut_thread: [5, 5, 5, 5, 5, 4, 5, 4, 0, 0],
      skip_stitch: [4, 4, 4, 4, 4, 4, 4, 3, 0, 0],
      broken_stitch: [3, 3, 3, 3, 2, 2, 3, 3, 0, 0],
    },
    8
  );
  records[lineAEndPrev1.id] = lineAEndPrev1;

  const prevWeekDay = offsetDate(today, -7);
  const lineAEndPrevWeek = createEmptyLineRecord(prevWeekDay, 'sewing-01', 'A', 'end-line');
  lineAEndPrevWeek.sheets['inspector-1'] = populateSheet(
    [220, 220, 220, 220, 220, 220, 220, 220, 0, 0],
    [10, 10, 9, 10, 9, 9, 8, 9, 0, 0],
    [10, 10, 9, 10, 9, 9, 8, 9, 0, 0],
    {
      open_seam: [4, 4, 4, 4, 3, 3, 3, 3, 0, 0],
      uncut_thread: [4, 4, 3, 4, 4, 4, 3, 3, 0, 0],
      skip_stitch: [3, 3, 3, 3, 3, 3, 2, 3, 0, 0],
      broken_stitch: [2, 2, 2, 2, 2, 2, 2, 2, 0, 0],
    },
    8
  );
  records[lineAEndPrevWeek.id] = lineAEndPrevWeek;

  // Line A In-Line Process (Today) - Completely separate from End Line!
  const lineAInline = createEmptyLineRecord(today, 'sewing-01', 'A', 'in-line');
  lineAInline.inspectorCount = 2;
  lineAInline.inspectors['inspector-1'].name = 'Shirin Sultana';
  lineAInline.inspectors['inspector-2'].name = 'Md. Rakibul Islam';
  lineAInline.sheets['inspector-1'] = populateSheet(
    [120, 120, 120, 120, 120, 120, 120, 120, 0, 0],
    [5, 4, 5, 4, 4, 3, 4, 3, 0, 0],
    [5, 4, 5, 4, 4, 3, 4, 3, 0, 0],
    {
      skip_stitch: [2, 1, 2, 1, 2, 1, 1, 1, 0, 0],
      puckering_roping: [1, 2, 1, 1, 1, 1, 2, 1, 0, 0],
      raw_edge: [1, 1, 1, 1, 1, 1, 1, 1, 0, 0],
      broken_stitch: [1, 1, 1, 1, 0, 0, 1, 0, 0, 0],
    },
    3,
    'NFL-PK-412',
    'C&A Europe'
  );
  lineAInline.zeroDefectsOpCount = 11;
  lineAInline.operatorDefects = [
    { id: 'in-1', operation: 'Shoulder Join', operatorName: 'রোকেয়া', checkQty: 210, defectQty: 4, hourIndex: 6 },
    { id: 'in-2', operation: 'Sleeve Attach', operatorName: 'জাহানারা', checkQty: 205, defectQty: 3, hourIndex: 6 },
  ];
  records[lineAInline.id] = lineAInline;

  // Sewing-01, Line B, End Line (Today)
  const lineBEnd = createEmptyLineRecord(today, 'sewing-01', 'B', 'end-line');
  lineBEnd.inspectorCount = 3;
  lineBEnd.inspectors['inspector-3'].active = true;
  lineBEnd.sheets['inspector-1'] = populateSheet(
    [130, 130, 130, 130, 130, 130, 130, 130, 0, 0],
    [6, 5, 6, 5, 6, 5, 5, 4, 0, 0],
    [6, 5, 6, 5, 6, 5, 4, 3, 0, 0],
    {
      uncut_thread: [2, 2, 3, 2, 2, 2, 2, 1, 0, 0],
      skip_stitch: [2, 1, 2, 2, 2, 1, 1, 1, 0, 0],
      dirty_spot: [1, 1, 1, 0, 1, 1, 1, 1, 0, 0],
      broken_stitch: [1, 1, 1, 1, 1, 1, 1, 1, 0, 0],
    },
    6,
    'NFL-HD-108',
    'Next UK'
  );
  lineBEnd.sheets['inspector-2'] = populateSheet(
    [120, 120, 120, 120, 120, 120, 120, 120, 0, 0],
    [5, 4, 5, 4, 5, 4, 4, 4, 0, 0],
    [5, 4, 5, 4, 5, 4, 4, 3, 0, 0],
    {
      open_seam: [2, 1, 2, 1, 2, 1, 1, 1, 0, 0],
      uncut_thread: [2, 2, 2, 2, 2, 2, 2, 2, 0, 0],
      label_missing: [1, 1, 1, 1, 1, 1, 1, 1, 0, 0],
    },
    6,
    'NFL-HD-108',
    'Next UK'
  );
  lineBEnd.zeroDefectsOpCount = 10;
  lineBEnd.operatorDefects = [
    { id: 'op-b1', operation: 'Cuff Attach', operatorName: 'নাজমা', checkQty: 240, defectQty: 4, hourIndex: 7 },
    { id: 'op-b2', operation: 'Placket Stitch', operatorName: 'সাবিনা', checkQty: 235, defectQty: 3, hourIndex: 7 },
  ];
  records[lineBEnd.id] = lineBEnd;

  // Sewing-01, Line C, End Line (Today)
  const lineCEnd = createEmptyLineRecord(today, 'sewing-01', 'C', 'end-line');
  lineCEnd.sheets['inspector-1'] = populateSheet(
    [180, 180, 180, 180, 180, 180, 180, 180, 0, 0],
    [7, 6, 7, 6, 6, 6, 5, 5, 0, 0],
    [7, 6, 7, 6, 6, 6, 5, 4, 0, 0],
    {
      broken_stitch: [3, 2, 3, 2, 2, 2, 2, 2, 0, 0],
      puckering_roping: [2, 2, 2, 2, 2, 2, 2, 1, 0, 0],
      oil_spot: [2, 1, 2, 2, 1, 1, 1, 1, 0, 0],
      pleat: [1, 1, 1, 1, 1, 1, 0, 1, 0, 0],
    },
    8,
    'NFL-PL-319',
    'Bestseller'
  );
  lineCEnd.lineFrozen = true;
  lineCEnd.zeroDefectsOpCount = 12;
  records[lineCEnd.id] = lineCEnd;

  // Sewing-02, Line J, End Line (Today)
  const lineJEnd = createEmptyLineRecord(today, 'sewing-02', 'J', 'end-line');
  lineJEnd.sheets['inspector-1'] = populateSheet(
    [200, 200, 200, 200, 200, 200, 200, 200, 0, 0],
    [10, 9, 10, 9, 9, 8, 8, 7, 0, 0],
    [10, 9, 10, 9, 9, 8, 7, 6, 0, 0],
    {
      open_seam: [4, 3, 4, 3, 3, 3, 3, 2, 0, 0],
      skip_stitch: [3, 3, 3, 3, 3, 2, 2, 2, 0, 0],
      uncut_thread: [3, 3, 3, 3, 3, 3, 3, 3, 0, 0],
      button_problem: [1, 1, 1, 1, 1, 1, 1, 0, 0, 0],
    },
    5,
    'NFL-SH-702',
    'Zara Inditex'
  );
  lineJEnd.zeroDefectsOpCount = 9;
  lineJEnd.operatorDefects = [
    { id: 'op-j1', operation: 'Collar Attach', operatorName: 'ফাতেমা', checkQty: 260, defectQty: 6, hourIndex: 6 },
    { id: 'op-j2', operation: 'Button Hole', operatorName: 'রিনা', checkQty: 255, defectQty: 4, hourIndex: 6 },
  ];
  records[lineJEnd.id] = lineJEnd;

  // Sewing-02, Line K, End Line (Today)
  const lineKEnd = createEmptyLineRecord(today, 'sewing-02', 'K', 'end-line');
  lineKEnd.sheets['inspector-1'] = populateSheet(
    [175, 175, 175, 175, 175, 175, 175, 175, 0, 0],
    [6, 6, 5, 6, 5, 5, 5, 4, 0, 0],
    [6, 6, 5, 6, 5, 5, 5, 4, 0, 0],
    {
      uncut_thread: [3, 2, 2, 3, 2, 2, 2, 2, 0, 0],
      broken_stitch: [2, 2, 2, 2, 2, 2, 2, 1, 0, 0],
      poor_shape: [1, 2, 1, 1, 1, 1, 1, 1, 0, 0],
    },
    4,
    'NFL-SH-705',
    'Zara Inditex'
  );
  lineKEnd.zeroDefectsOpCount = 13;
  records[lineKEnd.id] = lineKEnd;

  // Sewing-03, Line S & ZA1, End Line (Today)
  const lineSEnd = createEmptyLineRecord(today, 'sewing-03', 'S', 'end-line');
  lineSEnd.sheets['inspector-1'] = populateSheet(
    [190, 190, 190, 190, 190, 190, 190, 190, 0, 0],
    [8, 8, 7, 8, 7, 7, 6, 6, 0, 0],
    [8, 8, 7, 8, 7, 7, 6, 5, 0, 0],
    {
      skip_stitch: [3, 3, 3, 3, 2, 2, 2, 2, 0, 0],
      raw_edge: [2, 2, 2, 2, 2, 2, 2, 2, 0, 0],
      uncut_thread: [3, 3, 2, 3, 3, 3, 2, 2, 0, 0],
      needle_cut: [1, 1, 1, 1, 1, 1, 1, 0, 0, 0],
    },
    5,
    'NFL-DN-880',
    'Primark'
  );
  lineSEnd.zeroDefectsOpCount = 10;
  lineSEnd.operatorDefects = [
    { id: 'op-s1', operation: 'Waistband Join', operatorName: 'মর্জিনা', checkQty: 245, defectQty: 5, hourIndex: 7 },
    { id: 'op-s2', operation: 'Pocket Rolling', operatorName: 'লিপি', checkQty: 240, defectQty: 4, hourIndex: 7 },
  ];
  records[lineSEnd.id] = lineSEnd;

  const lineZA1End = createEmptyLineRecord(today, 'sewing-03', 'ZA1', 'end-line');
  lineZA1End.sheets['inspector-1'] = populateSheet(
    [160, 160, 160, 160, 160, 160, 160, 160, 0, 0],
    [5, 5, 5, 4, 5, 4, 4, 4, 0, 0],
    [5, 5, 5, 4, 5, 4, 4, 4, 0, 0],
    {
      broken_stitch: [2, 2, 2, 2, 2, 1, 1, 1, 0, 0],
      uncut_thread: [2, 2, 2, 2, 2, 2, 2, 2, 0, 0],
      print_emb_problem: [1, 1, 1, 0, 1, 1, 1, 1, 0, 0],
    },
    3,
    'NFL-DN-885',
    'Primark'
  );
  lineZA1End.zeroDefectsOpCount = 14;
  records[lineZA1End.id] = lineZA1End;

  // Ensure every defect category exists on every sheet (defensive check)
  for (const rec of Object.values(records)) {
    for (const sheet of Object.values(rec.sheets)) {
      for (const cat of DEFECT_CATEGORIES) {
        if (!sheet.defects[cat.id]) {
          sheet.defects[cat.id] = Array(HOUR_COUNT).fill(0);
        }
      }
    }
  }

  return records;
}

export function loadAllRecords(): Record<string, LineDayRecord> {
  const today = getTodayDateString();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, LineDayRecord>;
      if (parsed && typeof parsed === 'object' && Object.keys(parsed).length > 0) {
        return parsed;
      }
    }
  } catch {
    // Fall back to fresh seed
  }
  const seeded = buildInitialSeedRecords(today);
  saveAllRecords(seeded);
  return seeded;
}

export function saveAllRecords(records: Record<string, LineDayRecord>): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function normalizeLineRecord(
  docId: string,
  raw: unknown
): LineDayRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const data = raw as Partial<LineDayRecord>;
  const validFloorIds = new Set(FLOORS.map((f) => f.id));

  if (
    typeof data.date !== 'string' ||
    !data.floorId ||
    !validFloorIds.has(data.floorId) ||
    typeof data.line !== 'string' ||
    (data.inspectionType !== 'end-line' && data.inspectionType !== 'in-line')
  ) {
    return null;
  }

  const base = createEmptyLineRecord(
    data.date,
    data.floorId,
    data.line,
    data.inspectionType
  );
  base.id = typeof data.id === 'string' && data.id ? data.id : docId;
  base.inspectorCount = data.inspectorCount === 3 ? 3 : 2;
  base.zeroDefectsOpCount =
    typeof data.zeroDefectsOpCount === 'number' && data.zeroDefectsOpCount >= 0
      ? data.zeroDefectsOpCount
      : 0;
  base.lineFrozen = Boolean(data.lineFrozen);
  base.operatorDefects = Array.isArray(data.operatorDefects)
    ? data.operatorDefects
    : [];

  if (data.inspectors && typeof data.inspectors === 'object') {
    for (const slot of ['inspector-1', 'inspector-2', 'inspector-3'] as const) {
      if (data.inspectors[slot]) {
        base.inspectors[slot] = {
          ...base.inspectors[slot],
          ...data.inspectors[slot],
          slotId: slot,
        };
      }
    }
  }

  if (data.sheets && typeof data.sheets === 'object') {
    for (const slot of ['inspector-1', 'inspector-2', 'inspector-3'] as const) {
      const incoming = data.sheets[slot];
      if (!incoming || typeof incoming !== 'object') continue;
      const hydrated = createEmptySheet();
      hydrated.checkQty = Array.isArray(incoming.checkQty)
        ? [...incoming.checkQty, ...Array(HOUR_COUNT).fill(0)].slice(0, HOUR_COUNT)
        : hydrated.checkQty;
      hydrated.defectiveGmts = Array.isArray(incoming.defectiveGmts)
        ? [...incoming.defectiveGmts, ...Array(HOUR_COUNT).fill(0)].slice(0, HOUR_COUNT)
        : hydrated.defectiveGmts;
      hydrated.defectsRectified = Array.isArray(incoming.defectsRectified)
        ? [...incoming.defectsRectified, ...Array(HOUR_COUNT).fill(0)].slice(0, HOUR_COUNT)
        : hydrated.defectsRectified;
      hydrated.frozenHours = Array.isArray(incoming.frozenHours)
        ? [...incoming.frozenHours, ...Array(HOUR_COUNT).fill(false)].slice(0, HOUR_COUNT)
        : hydrated.frozenHours;
      hydrated.sheetFrozen = Boolean(incoming.sheetFrozen);
      hydrated.styleNo = typeof incoming.styleNo === 'string' ? incoming.styleNo : '';
      hydrated.buyerName = typeof incoming.buyerName === 'string' ? incoming.buyerName : '';
      hydrated.updatedAt =
        typeof incoming.updatedAt === 'string'
          ? incoming.updatedAt
          : hydrated.updatedAt;

      if (incoming.defects && typeof incoming.defects === 'object') {
        for (const cat of DEFECT_CATEGORIES) {
          const row = incoming.defects[cat.id];
          if (Array.isArray(row)) {
            hydrated.defects[cat.id] = [
              ...row.map((n) => Math.max(0, Number(n) || 0)),
              ...Array(HOUR_COUNT).fill(0),
            ].slice(0, HOUR_COUNT);
          }
        }
      }
      base.sheets[slot] = hydrated;
    }
  }

  if (Array.isArray(data.auditEntries)) {
    base.auditEntries = createEmptyAuditEntries().map((empty, idx) => {
      const incoming = data.auditEntries?.[idx] as Partial<HourlyAuditEntry> | undefined;
      if (!incoming || typeof incoming !== 'object') return empty;
      return {
        hourIndex: idx,
        checkQty: Math.max(0, Number(incoming.checkQty) || 0),
        defects: Math.max(0, Number(incoming.defects) || 0),
        defectiveGmts: Math.max(0, Number(incoming.defectiveGmts) || 0),
        auditorName: typeof incoming.auditorName === 'string' ? incoming.auditorName : '',
        status:
          incoming.status === 'pass' || incoming.status === 'fail'
            ? incoming.status
            : 'pending',
        remarks: typeof incoming.remarks === 'string' ? incoming.remarks : '',
        updatedAt:
          typeof incoming.updatedAt === 'string' ? incoming.updatedAt : empty.updatedAt,
      };
    });
  } else if (data.auditEntries && typeof data.auditEntries === 'object') {
    // Support map-merged Firestore format { "0": {...}, "1": {...} }
    const mapObj = data.auditEntries as Record<string, Partial<HourlyAuditEntry>>;
    base.auditEntries = createEmptyAuditEntries().map((empty, idx) => {
      const incoming = mapObj[String(idx)];
      if (!incoming || typeof incoming !== 'object') return empty;
      return {
        hourIndex: idx,
        checkQty: Math.max(0, Number(incoming.checkQty) || 0),
        defects: Math.max(0, Number(incoming.defects) || 0),
        defectiveGmts: Math.max(0, Number(incoming.defectiveGmts) || 0),
        auditorName: typeof incoming.auditorName === 'string' ? incoming.auditorName : '',
        status:
          incoming.status === 'pass' || incoming.status === 'fail'
            ? incoming.status
            : 'pending',
        remarks: typeof incoming.remarks === 'string' ? incoming.remarks : '',
        updatedAt:
          typeof incoming.updatedAt === 'string' ? incoming.updatedAt : empty.updatedAt,
      };
    });
  }

  return base;
}

export function sanitizeLineCode(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '')
    .slice(0, 8);
}

export function loadCustomLines(): CustomLinesByFloor {
  const empty: CustomLinesByFloor = {
    'sewing-01': [],
    'sewing-02': [],
    'sewing-03': [],
  };
  try {
    const raw = localStorage.getItem(CUSTOM_LINES_STORAGE_KEY);
    if (!raw) return empty;
    const parsed = JSON.parse(raw) as Partial<CustomLinesByFloor>;
    return {
      'sewing-01': Array.isArray(parsed['sewing-01']) ? parsed['sewing-01'].map(sanitizeLineCode).filter(Boolean) : [],
      'sewing-02': Array.isArray(parsed['sewing-02']) ? parsed['sewing-02'].map(sanitizeLineCode).filter(Boolean) : [],
      'sewing-03': Array.isArray(parsed['sewing-03']) ? parsed['sewing-03'].map(sanitizeLineCode).filter(Boolean) : [],
    };
  } catch {
    return empty;
  }
}

export function saveCustomLines(customLines: CustomLinesByFloor): void {
  try {
    localStorage.setItem(CUSTOM_LINES_STORAGE_KEY, JSON.stringify(customLines));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadSundayOpenWeeks(): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(SUNDAY_OPEN_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveSundayOpenWeeks(map: Record<string, boolean>): void {
  try {
    localStorage.setItem(SUNDAY_OPEN_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

export function validateImportedRecords(
  payload: unknown
): Record<string, LineDayRecord> | null {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return null;
  }
  const out: Record<string, LineDayRecord> = {};
  for (const [key, value] of Object.entries(payload as Record<string, unknown>)) {
    const normalized = normalizeLineRecord(key, value);
    if (normalized) {
      out[normalized.id] = normalized;
    }
  }
  return Object.keys(out).length > 0 ? out : null;
}
