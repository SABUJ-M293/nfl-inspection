import test from 'node:test';
import assert from 'node:assert/strict';
import {
  aggregateAuditEntries,
  aggregateLineRecord,
  aggregateSheets,
  buildFloorSummary,
  buildFloorSummaryCsv,
  buildMonthlyReports,
  buildSequentialWeeklyReports,
  buildWeeklyReportForDate,
  calculateDefectsBalance,
  calculateDhu,
  calculatePassRate,
  computePeriodDhu,
  createEmptyAuditEntries,
  createEmptySheet,
  getNflWeekInfo,
  getTopOperatorDefects,
  mergeLineRecordsConflictFree,
} from './qualityMath';
import { buildInitialSeedRecords, createEmptyLineRecord } from './storage';
import { FLOORS } from '../data/factoryConfig';
import { validatePassword, validateUserId } from './authService';

test('calculateDhu follows exact formula (totalDefects / totalCheckQty) * 100', () => {
  assert.equal(calculateDhu(160, 2425), 6.6);
  assert.equal(calculateDhu(20, 200), 10);
  assert.equal(calculateDhu(0, 500), 0);
  assert.equal(calculateDhu(15, 0), 0);
  assert.equal(calculateDhu(-5, 100), 0);
});

test('user exact 2-hour DHU scenario computes 10.00 in Hour 1 and 11.84 cumulative', () => {
  const sheet = createEmptySheet();
  // Hour 1: Broken Stitch 6 + Chap Tuck Missing 3 + Number Mistake/Shading 8 = 17, Check Qty 170 -> DHU 10.00
  sheet.defects['broken_stitch'][0] = 6;
  sheet.defects['chap_tuck_missing'][0] = 3;
  sheet.defects['number_mistake_shading'][0] = 8;
  sheet.checkQty[0] = 170;

  const afterH1 = aggregateSheets([sheet]);
  assert.equal(afterH1.hourlyDefects[0], 17);
  assert.equal(afterH1.hourlyDhu[0], 10);
  assert.equal(afterH1.totalDhu, 10);

  // Hour 2: Skip Stitch 9 + Un cut Thread 16 + Pleat 3 = 28, Check Qty 210 -> Cumulative 45 / 380 * 100 = 11.84
  sheet.defects['skip_stitch'][1] = 9;
  sheet.defects['uncut_thread'][1] = 16;
  sheet.defects['pleat'][1] = 3;
  sheet.checkQty[1] = 210;

  const afterH2 = aggregateSheets([sheet]);
  assert.equal(afterH2.hourlyDefects[1], 28);
  assert.equal(afterH2.totalDefects, 45);
  assert.equal(afterH2.totalCheckQty, 380);
  assert.equal(afterH2.totalDhu, 11.84);
});

test('calculatePassRate and calculateDefectsBalance compute accurately', () => {
  assert.equal(calculatePassRate(1000, 66), 93.4);
  assert.equal(calculatePassRate(0, 10), 0);
  assert.equal(calculateDefectsBalance(160, 145), 15);
  assert.equal(calculateDefectsBalance(10, 20), 0);
});

test('aggregateSheets merges multiple inspectors without losing data and ranks Top 5 defects', () => {
  const s1 = createEmptySheet();
  const s2 = createEmptySheet();

  s1.checkQty[0] = 100;
  s1.defects['broken_stitch'][0] = 10;
  s1.defects['open_seam'][0] = 25;
  s1.defectsRectified[0] = 30;

  s2.checkQty[0] = 100;
  s2.defects['broken_stitch'][0] = 10;
  s2.defects['skip_stitch'][0] = 30;
  s2.defects['open_seam'][0] = 25;
  s2.defects['uncut_thread'][0] = 40;
  s2.defects['part_up_down'][0] = 10;
  s2.defectsRectified[0] = 100;

  const agg = aggregateSheets([s1, s2]);
  assert.equal(agg.totalCheckQty, 200);
  assert.equal(agg.totalDefects, 150);
  assert.equal(agg.totalDhu, 75);
  assert.equal(agg.totalRectified, 130);
  assert.equal(agg.totalBalance, 20);
  assert.equal(agg.top5Defects[0].categoryId, 'open_seam');
  assert.equal(agg.top5Defects[0].qty, 50);
  assert.equal(agg.top5Defects[0].dhu, 25);
  assert.equal(agg.top5Defects[1].categoryId, 'uncut_thread');
  assert.equal(agg.top5Defects[1].qty, 40);
  assert.equal(agg.top5Defects[2].categoryId, 'skip_stitch');
  assert.equal(agg.top5Defects[2].qty, 30);
});

test('multi-inspector line aggregation respects inspectorCount (2 vs 3)', () => {
  const rec = createEmptyLineRecord('2026-12-22', 'sewing-01', 'A', 'end-line');
  rec.inspectorCount = 2;
  rec.sheets['inspector-1'].checkQty[0] = 100;
  rec.sheets['inspector-1'].defects['broken_stitch'][0] = 5;
  rec.sheets['inspector-2'].checkQty[0] = 100;
  rec.sheets['inspector-2'].defects['broken_stitch'][0] = 3;
  rec.sheets['inspector-3'].checkQty[0] = 100;
  rec.sheets['inspector-3'].defects['broken_stitch'][0] = 12;

  const agg2 = aggregateLineRecord(rec);
  assert.equal(agg2.totalCheckQty, 200);
  assert.equal(agg2.totalDefects, 8);
  assert.equal(agg2.totalDhu, 4);

  rec.inspectorCount = 3;
  const agg3 = aggregateLineRecord(rec);
  assert.equal(agg3.totalCheckQty, 300);
  assert.equal(agg3.totalDefects, 20);
  assert.equal(agg3.totalDhu, 6.67);
});

test('floor configs cover exact lines A-I, J-R, S-ZA1 plus custom extra lines (A1, A2)', () => {
  assert.deepEqual(FLOORS[0].lines, ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I']);
  assert.deepEqual(FLOORS[1].lines, ['J', 'K', 'L', 'M', 'N', 'O', 'P', 'Q', 'R']);
  assert.deepEqual(FLOORS[2].lines, ['S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z', 'ZA1']);

  const records = buildInitialSeedRecords('2026-12-22');
  const recA1 = createEmptyLineRecord('2026-12-22', 'sewing-01', 'A1', 'end-line');
  recA1.sheets['inspector-1'].checkQty[0] = 100;
  recA1.sheets['inspector-1'].defects['open_seam'][0] = 5;
  records[recA1.id] = recA1;

  const floor1 = buildFloorSummary(records, 'sewing-01', '2026-12-22', 'end-line', ['A1', 'A2']);
  assert.equal(floor1.lines.length, 11);
  const a1Row = floor1.lines.find((l) => l.line === 'A1');
  assert.ok(a1Row);
  assert.equal(a1Row.totalCheckQty, 100);
  assert.equal(a1Row.totalDefects, 5);
  assert.equal(a1Row.dhu, 5);

  const csv = buildFloorSummaryCsv(floor1);
  assert.ok(csv.includes('Northern Fashions Ltd.'));
  assert.ok(csv.includes(',A1,'));
  assert.ok(csv.includes('FLOOR TOTAL'));
});

test('Northern Fashions ISO Week starts Monday, ends Saturday (+ optional Sunday) and rolls into Week-1', () => {
  const wk52 = getNflWeekInfo('2026-12-22');
  assert.equal(wk52.weekLabel, 'Week-52');
  assert.equal(wk52.mondayDate, '2026-12-21');
  assert.equal(wk52.saturdayDate, '2026-12-26');
  assert.equal(wk52.sundayDate, '2026-12-27');

  const wk1 = getNflWeekInfo('2027-01-05');
  assert.equal(wk1.weekLabel, 'Week-1');
  assert.equal(wk1.mondayDate, '2027-01-04');
  assert.equal(wk1.saturdayDate, '2027-01-09');

  const records: Record<string, ReturnType<typeof createEmptyLineRecord>> = {};
  const mon = createEmptyLineRecord('2026-12-21', 'sewing-01', 'A', 'end-line');
  mon.sheets['inspector-1'].checkQty[0] = 200;
  mon.sheets['inspector-1'].defects['open_seam'][0] = 10;
  records[mon.id] = mon;

  const tue = createEmptyLineRecord('2026-12-22', 'sewing-01', 'A', 'end-line');
  tue.sheets['inspector-1'].checkQty[0] = 300;
  tue.sheets['inspector-1'].defects['open_seam'][0] = 15;
  records[tue.id] = tue;

  // Weekly DHU = (10 + 15) / (200 + 300) * 100 = 5.00
  const weekly = buildWeeklyReportForDate(records, '2026-12-22', 'sewing-01', 'A', 'end-line');
  assert.equal(weekly.week.weekLabel, 'Week-52');
  assert.equal(weekly.activeDaysCount, 2);
  assert.equal(weekly.totalDefects, 25);
  assert.equal(weekly.totalCheckQty, 500);
  assert.equal(weekly.weeklyDhu, 5);
  assert.equal(weekly.sundayOpen, false);

  // Add optional Sunday data -> automatically counted as 7-day working week
  const sun = createEmptyLineRecord('2026-12-27', 'sewing-01', 'A', 'end-line');
  sun.sheets['inspector-1'].checkQty[0] = 500;
  sun.sheets['inspector-1'].defects['open_seam'][0] = 50;
  records[sun.id] = sun;

  const weeklyWithSun = buildWeeklyReportForDate(records, '2026-12-22', 'sewing-01', 'A', 'end-line');
  assert.equal(weeklyWithSun.sundayOpen, true);
  assert.equal(weeklyWithSun.activeDaysCount, 3);
  assert.equal(weeklyWithSun.weeklyDhu, 7.5); // 75 / 1000 * 100

  const seq = buildSequentialWeeklyReports(records, '2026-12-22', 'sewing-01', 'A', 'end-line');
  assert.equal(seq.length, 1);
  assert.equal(seq[0].week.weekLabel, 'Week-52');

  const months = buildMonthlyReports(records, '2026-12-22', 'sewing-01', 'A', 'end-line');
  assert.equal(months.length, 1);
  assert.equal(months[0].monthKey, '2026-12');
  assert.equal(months[0].monthlyDhu, 7.5);

  const period = computePeriodDhu(records, '2026-12-22', 'sewing-01', 'A', 'end-line');
  assert.equal(period.weeklyDhu, 7.5);
  assert.equal(period.monthlyDhu, 7.5);
});

test('aggregateAuditEntries computes Hourly Audit OQL/DHU and Pass Rate accurately', () => {
  const entries = createEmptyAuditEntries();
  entries[0] = {
    ...entries[0],
    checkQty: 50,
    defects: 2,
    defectiveGmts: 2,
    status: 'pass',
    auditorName: 'QA-1',
    updatedAt: new Date().toISOString(),
  };
  entries[1] = {
    ...entries[1],
    checkQty: 50,
    defects: 6,
    defectiveGmts: 4,
    status: 'fail',
    auditorName: 'QA-1',
    updatedAt: new Date().toISOString(),
  };

  const metrics = aggregateAuditEntries(entries);
  assert.equal(metrics.auditedHoursCount, 2);
  assert.equal(metrics.passedHoursCount, 1);
  assert.equal(metrics.failedHoursCount, 1);
  assert.equal(metrics.totalCheckQty, 100);
  assert.equal(metrics.totalDefects, 8);
  assert.equal(metrics.auditDhu, 8);
  assert.equal(metrics.auditPassRate, 94); // (100 - 6) / 100 * 100
});

test('mergeLineRecordsConflictFree preserves simultaneous edits from Inspector 1 and Inspector 2', () => {
  const local = createEmptyLineRecord('2026-12-22', 'sewing-01', 'A', 'end-line');
  local.sheets['inspector-1'].checkQty[0] = 170;
  local.sheets['inspector-1'].defects['broken_stitch'][0] = 6;
  local.sheets['inspector-1'].updatedAt = '2026-12-22T10:05:00.000Z';

  const remote = createEmptyLineRecord('2026-12-22', 'sewing-01', 'A', 'end-line');
  remote.sheets['inspector-2'].checkQty[0] = 210;
  remote.sheets['inspector-2'].defects['skip_stitch'][0] = 9;
  remote.sheets['inspector-2'].updatedAt = '2026-12-22T10:06:00.000Z';

  const dirty = new Set([`${local.id}::inspector-1`]);
  const merged = mergeLineRecordsConflictFree(local, remote, dirty);

  assert.equal(merged.sheets['inspector-1'].checkQty[0], 170);
  assert.equal(merged.sheets['inspector-1'].defects['broken_stitch'][0], 6);
  assert.equal(merged.sheets['inspector-2'].checkQty[0], 210);
  assert.equal(merged.sheets['inspector-2'].defects['skip_stitch'][0], 9);
});

test('validateUserId and validatePassword enforce numeric ID (1006260) and 6+ char letter+number+special password', () => {
  assert.equal(validateUserId('1006260').valid, true);
  assert.equal(validateUserId('1234').valid, false);
  assert.equal(validateUserId('abc1234').valid, false);

  assert.equal(validatePassword('Nfl@26').valid, true);
  assert.equal(validatePassword('Qa#9012').valid, true);
  assert.equal(validatePassword('Nfl@2').valid, false); // < 6 chars
  assert.equal(validatePassword('Nfl266').valid, false); // missing special char
  assert.equal(validatePassword('12345@').valid, false); // missing letter
  assert.equal(validatePassword('Nfl@@@').valid, false); // missing digit
});

test('getTopOperatorDefects sorts highest defects first', () => {
  const sorted = getTopOperatorDefects([
    { id: '1', operation: 'Hem', operatorName: 'A', checkQty: 100, defectQty: 2, hourIndex: 0 },
    { id: '2', operation: 'Neck', operatorName: 'B', checkQty: 100, defectQty: 7, hourIndex: 0 },
    { id: '3', operation: 'Side', operatorName: 'C', checkQty: 100, defectQty: 5, hourIndex: 0 },
  ]);
  assert.equal(sorted[0].operation, 'Neck');
  assert.equal(sorted[1].operation, 'Side');
  assert.equal(sorted[2].operation, 'Hem');
});
