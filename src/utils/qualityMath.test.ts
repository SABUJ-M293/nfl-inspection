import test from 'node:test';
import assert from 'node:assert/strict';
import {
  aggregateLineRecord,
  aggregateSheets,
  buildFloorSummary,
  buildFloorSummaryCsv,
  calculateDefectsBalance,
  calculateDhu,
  calculatePassRate,
  computePeriodDhu,
  createEmptySheet,
  getTopOperatorDefects,
} from './qualityMath';
import { buildInitialSeedRecords, createEmptyLineRecord } from './storage';
import { FLOORS } from '../data/factoryConfig';

test('calculateDhu follows exact formula (totalDefects / totalCheckQty) * 100', () => {
  assert.equal(calculateDhu(160, 2425), 6.6);
  assert.equal(calculateDhu(20, 200), 10);
  assert.equal(calculateDhu(0, 500), 0);
  assert.equal(calculateDhu(15, 0), 0);
  assert.equal(calculateDhu(-5, 100), 0);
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
  const rec = createEmptyLineRecord('2026-12-21', 'sewing-01', 'A', 'end-line');
  rec.inspectorCount = 2;
  rec.sheets['inspector-1'].checkQty[0] = 100;
  rec.sheets['inspector-1'].defects['broken_stitch'][0] = 5;
  rec.sheets['inspector-2'].checkQty[0] = 100;
  rec.sheets['inspector-2'].defects['broken_stitch'][0] = 3;
  // Inspector 3 inactive when count is 2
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

test('floor configs cover exact requested lines A-I, J-R, and S-ZA1 with strict isolation', () => {
  assert.deepEqual(FLOORS[0].lines, ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I']);
  assert.deepEqual(FLOORS[1].lines, ['J', 'K', 'L', 'M', 'N', 'O', 'P', 'Q', 'R']);
  assert.deepEqual(FLOORS[2].lines, ['S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z', 'ZA1']);

  const records = buildInitialSeedRecords('2026-12-21');
  const floor1 = buildFloorSummary(records, 'sewing-01', '2026-12-21', 'end-line');
  const floor2 = buildFloorSummary(records, 'sewing-02', '2026-12-21', 'end-line');
  const floor3 = buildFloorSummary(records, 'sewing-03', '2026-12-21', 'end-line');

  assert.equal(floor1.lines.length, 9);
  assert.equal(floor2.lines.length, 9);
  assert.equal(floor3.lines.length, 9);

  // Line A is strictly on floor 1 and has 2425 check qty, 160 defects, 6.60 DHU
  const lineARow = floor1.lines.find((l) => l.line === 'A');
  assert.ok(lineARow);
  assert.equal(lineARow.totalCheckQty, 2425);
  assert.equal(lineARow.totalDefects, 160);
  assert.equal(lineARow.dhu, 6.6);

  // Floor 2 should NOT contain Line A data
  assert.equal(floor2.lines.some((l) => l.line === 'A'), false);
  assert.ok(floor2.lines.find((l) => l.line === 'J')!.totalCheckQty > 0);
  assert.ok(floor3.lines.find((l) => l.line === 'ZA1')!.totalCheckQty > 0);

  const csv = buildFloorSummaryCsv(floor1);
  assert.ok(csv.includes('Northern Fashions Ltd.'));
  assert.ok(csv.includes('FLOOR TOTAL'));
});

test('computePeriodDhu aggregates weekly and monthly totals for matching line and type only', () => {
  const records = buildInitialSeedRecords('2026-12-21');
  const period = computePeriodDhu(records, '2026-12-21', 'sewing-01', 'A', 'end-line');
  assert.equal(period.weeklyDays, 2);
  assert.equal(period.monthlyDays, 2);
  assert.ok(period.weeklyDhu > 0);
  assert.ok(period.monthlyDhu > 0);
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
