export type FloorId = 'sewing-01' | 'sewing-02' | 'sewing-03';

export type InspectionType = 'end-line' | 'in-line';

export type Language = 'bn' | 'en';

export type InspectorSlotId = 'inspector-1' | 'inspector-2' | 'inspector-3';

export type ViewTab = 'inspection' | 'floor-summary' | 'inspectors-ops';

export interface FloorConfig {
  id: FloorId;
  nameEn: string;
  nameBn: string;
  shortName: string;
  lines: string[];
}

export interface DefectCategory {
  id: string;
  labelEn: string;
  labelBn: string;
  group: 'stitch' | 'assembly' | 'material' | 'finishing';
}

export interface InspectorProfile {
  slotId: InspectorSlotId;
  name: string;
  employeeId: string;
  active: boolean;
}

export interface OperatorDefectRecord {
  id: string;
  operation: string;
  operatorName: string;
  checkQty: number;
  defectQty: number;
  hourIndex: number; // 0..9
}

export interface HourlyInspectorSheet {
  /** 23 defect category IDs -> array of 10 numbers (hours 1..10) */
  defects: Record<string, number[]>;
  /** 10 hourly values for Total Check QTY */
  checkQty: number[];
  /** 10 hourly values for Total Defective Gmts */
  defectiveGmts: number[];
  /** 10 hourly values for Defects Rectified */
  defectsRectified: number[];
  /** Which hours (0..9) are frozen/locked for this inspector */
  frozenHours: boolean[];
  /** Full sheet freeze lock */
  sheetFrozen: boolean;
  /** Optional style / buyer / PO note */
  styleNo?: string;
  buyerName?: string;
  updatedAt: string;
}

export interface HourlyAuditEntry {
  hourIndex: number; // 0..9
  checkQty: number;
  defects: number;
  defectiveGmts: number;
  auditorName: string;
  /** 'pass' | 'fail' | 'pending' */
  status: 'pass' | 'fail' | 'pending';
  remarks?: string;
  updatedAt: string;
}

export interface AuditSummaryMetrics {
  entries: HourlyAuditEntry[];
  auditedHoursCount: number;
  passedHoursCount: number;
  failedHoursCount: number;
  totalCheckQty: number;
  totalDefects: number;
  totalDefectiveGmts: number;
  auditDhu: number;
  auditPassRate: number;
  latestAuditedHourIndex: number;
  latestHourAuditDhu: number;
}

export interface LineDayRecord {
  /** Unique composite key: `${date}__${floorId}__${line}__${inspectionType}` */
  id: string;
  date: string; // YYYY-MM-DD
  floorId: FloorId;
  line: string;
  inspectionType: InspectionType;
  /** 2 or 3 configured inspectors for this line */
  inspectorCount: 2 | 3;
  inspectors: Record<InspectorSlotId, InspectorProfile>;
  sheets: Record<InspectorSlotId, HourlyInspectorSheet>;
  /** 10 hourly audit entries (linked directly to Hourly Audit OQL / DHU & Pass Rate KPIs) */
  auditEntries: HourlyAuditEntry[];
  /** Zero-defect operators count (e.g. 8p) */
  zeroDefectsOpCount: number;
  /** Operation / Operator highest defects entries */
  operatorDefects: OperatorDefectRecord[];
  /** Line-wide freeze override */
  lineFrozen: boolean;
}

export interface NflWeekInfo {
  isoYear: number;
  weekNumber: number;
  /** e.g. "Week-52", "Week-1" */
  weekLabel: string;
  /** Unique sortable key e.g. "2026-W52" */
  weekKey: string;
  /** Monday YYYY-MM-DD */
  mondayDate: string;
  /** Saturday YYYY-MM-DD */
  saturdayDate: string;
  /** Sunday YYYY-MM-DD (optional working day) */
  sundayDate: string;
  /** All 7 dates Mon..Sun */
  dates: string[];
}

export interface WeeklyDayRow {
  date: string;
  dayShortEn: string;
  dayShortBn: string;
  isSunday: boolean;
  totalCheckQty: number;
  totalDefectiveGmts: number;
  totalDefects: number;
  dhu: number;
  totalRectified: number;
  totalBalance: number;
  hasData: boolean;
}

export interface WeeklyReportSummary {
  week: NflWeekInfo;
  sundayOpen: boolean;
  days: WeeklyDayRow[];
  activeDaysCount: number;
  totalCheckQty: number;
  totalDefectiveGmts: number;
  totalDefects: number;
  weeklyDhu: number;
  totalRectified: number;
  totalBalance: number;
}

export interface MonthlyReportSummary {
  monthKey: string; // YYYY-MM
  monthLabelEn: string;
  monthLabelBn: string;
  activeDaysCount: number;
  weeksIncluded: string[];
  totalCheckQty: number;
  totalDefectiveGmts: number;
  totalDefects: number;
  monthlyDhu: number;
  totalRectified: number;
  totalBalance: number;
}

export type CustomLinesByFloor = Record<FloorId, string[]>;

export interface AppNotification {
  id: string;
  timestamp: string;
  type: 'update' | 'alert' | 'sync' | 'freeze';
  titleEn: string;
  titleBn: string;
  detailEn: string;
  detailBn: string;
  read: boolean;
}

export interface AuthSession {
  userId: string;
  displayName: string;
  mode: 'authenticated' | 'live-viewer';
  provider: 'firebase' | 'local-pbkdf2' | 'viewer';
  signedInAt: string;
}

export interface HistoricalPeriodMetric {
  floorId: FloorId;
  line: string;
  inspectionType: InspectionType;
  /** Past days in current week (excluding today) */
  priorWeekDefects: number;
  priorWeekCheckQty: number;
  /** Past days in current month (excluding today) */
  priorMonthDefects: number;
  priorMonthCheckQty: number;
}

export interface TopDefectItem {
  categoryId: string;
  labelEn: string;
  labelBn: string;
  qty: number;
  dhu: number;
}

export interface AggregatedMatrix {
  defects: Record<string, number[]>;
  categoryTotals: Record<string, { qty: number; dhu: number }>;
  hourlyDefects: number[];
  hourlyCheckQty: number[];
  hourlyDefectiveGmts: number[];
  hourlyDhu: number[];
  hourlyRectified: number[];
  hourlyBalance: number[];
  totalDefects: number;
  totalCheckQty: number;
  totalDefectiveGmts: number;
  totalDhu: number;
  totalRectified: number;
  totalBalance: number;
  activeHoursCount: number;
  latestActiveHourIndex: number;
  latestHourDhu: number;
  hourlyPassRate: number;
  top5Defects: TopDefectItem[];
}

export interface FloorLineSummaryRow {
  line: string;
  floorId: FloorId;
  inspectorCount: number;
  activeInspectors: number;
  totalCheckQty: number;
  totalDefectiveGmts: number;
  totalDefects: number;
  dhu: number;
  totalRectified: number;
  totalBalance: number;
  zeroDefectsOpCount: number;
  activeHoursCount: number;
  frozenHoursCount: number;
  lineFrozen: boolean;
  topDefectLabel: string;
  topDefectQty: number;
}

export interface FloorSummaryReport {
  floorId: FloorId;
  date: string;
  inspectionType: InspectionType | 'all';
  lines: FloorLineSummaryRow[];
  totalCheckQty: number;
  totalDefectiveGmts: number;
  totalDefects: number;
  floorDhu: number;
  totalRectified: number;
  totalBalance: number;
  totalZeroDefectsOp: number;
  top5Defects: TopDefectItem[];
}
