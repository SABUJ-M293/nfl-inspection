import { useEffect, useMemo, useState } from 'react';
import { ArrowDown, Lock, Unlock } from 'lucide-react';
import { buildRecordKey, FLOOR_BY_ID } from './data/factoryConfig';
import { getText } from './data/translations';
import {
  FloorId,
  InspectionType,
  InspectorSlotId,
  Language,
  LineDayRecord,
  OperatorDefectRecord,
  ViewTab,
} from './types/inspection';
import {
  aggregateLineRecord,
  computePeriodDhu,
  formatDhu,
} from './utils/qualityMath';
import {
  createEmptyLineRecord,
  getTodayDateString,
  loadAllRecords,
  saveAllRecords,
} from './utils/storage';
import { Header } from './components/Header';
import { WorkspaceToolbar } from './components/WorkspaceToolbar';
import { KpiStrip } from './components/KpiStrip';
import { TopDefectsPanel } from './components/TopDefectsPanel';
import { HourlyInspectionMatrix } from './components/HourlyInspectionMatrix';
import { OperatorDefectsPanel } from './components/OperatorDefectsPanel';
import { FloorSummaryView } from './components/FloorSummaryView';
import { InspectorsManagementView } from './components/InspectorsManagementView';

export default function App() {
  const [activeTab, setActiveTab] = useState<ViewTab>('inspection');
  const [floorId, setFloorId] = useState<FloorId>('sewing-01');
  const [line, setLine] = useState<string>('A');
  const [inspectionType, setInspectionType] = useState<InspectionType>('end-line');
  const [date, setDate] = useState<string>(() => getTodayDateString());
  const [lang, setLang] = useState<Language>('en');
  const [selectedSlot, setSelectedSlot] = useState<InspectorSlotId | 'combined'>(
    'inspector-1'
  );
  const [allRecords, setAllRecords] = useState<Record<string, LineDayRecord>>(() =>
    loadAllRecords()
  );

  // Persist to localStorage whenever records change
  useEffect(() => {
    saveAllRecords(allRecords);
  }, [allRecords]);

  const currentKey = buildRecordKey(date, floorId, line, inspectionType);

  const currentRecord: LineDayRecord = useMemo(() => {
    return (
      allRecords[currentKey] ||
      createEmptyLineRecord(date, floorId, line, inspectionType)
    );
  }, [allRecords, currentKey, date, floorId, line, inspectionType]);

  // Combined Line Matrix (automatically sums all 2 or 3 active inspectors on this line)
  const combinedLineMatrix = useMemo(
    () => aggregateLineRecord(currentRecord),
    [currentRecord]
  );

  // Weekly & Monthly OQL / DHU rollups for this exact floor + line + inspection type
  const periodMetrics = useMemo(
    () =>
      computePeriodDhu(allRecords, date, floorId, line, inspectionType),
    [allRecords, date, floorId, line, inspectionType]
  );

  const updateCurrentRecord = (updater: (prev: LineDayRecord) => LineDayRecord) => {
    setAllRecords((prevAll) => {
      const existing =
        prevAll[currentKey] ||
        createEmptyLineRecord(date, floorId, line, inspectionType);
      const updated = updater(existing);
      return {
        ...prevAll,
        [currentKey]: updated,
      };
    });
  };

  const handleChangeFloor = (nextFloorId: FloorId) => {
    setFloorId(nextFloorId);
    const nextFloor = FLOOR_BY_ID[nextFloorId];
    if (!nextFloor.lines.includes(line)) {
      setLine(nextFloor.lines[0]);
    }
    setSelectedSlot('inspector-1');
  };

  const handleChangeLine = (nextLine: string) => {
    setLine(nextLine);
    setSelectedSlot('inspector-1');
  };

  const handleChangeInspectorCount = (count: 2 | 3) => {
    updateCurrentRecord((rec) => ({
      ...rec,
      inspectorCount: count,
      inspectors: {
        ...rec.inspectors,
        'inspector-3': {
          ...rec.inspectors['inspector-3'],
          active: count === 3,
        },
      },
    }));
    if (count === 2 && selectedSlot === 'inspector-3') {
      setSelectedSlot('inspector-1');
    }
  };

  const handleUpdateDefect = (
    slot: InspectorSlotId,
    categoryId: string,
    hourIndex: number,
    value: number
  ) => {
    updateCurrentRecord((rec) => {
      const sheet = rec.sheets[slot];
      if (rec.lineFrozen || sheet.sheetFrozen || sheet.frozenHours[hourIndex]) {
        return rec;
      }
      const nextCatRow = [...(sheet.defects[categoryId] || Array(10).fill(0))];
      nextCatRow[hourIndex] = value;
      return {
        ...rec,
        sheets: {
          ...rec.sheets,
          [slot]: {
            ...sheet,
            defects: {
              ...sheet.defects,
              [categoryId]: nextCatRow,
            },
            updatedAt: new Date().toISOString(),
          },
        },
      };
    });
  };

  const handleUpdateMetric = (
    slot: InspectorSlotId,
    field: 'checkQty' | 'defectiveGmts' | 'defectsRectified',
    hourIndex: number,
    value: number
  ) => {
    updateCurrentRecord((rec) => {
      const sheet = rec.sheets[slot];
      if (rec.lineFrozen || sheet.sheetFrozen || sheet.frozenHours[hourIndex]) {
        return rec;
      }
      const nextArr = [...sheet[field]];
      nextArr[hourIndex] = value;
      return {
        ...rec,
        sheets: {
          ...rec.sheets,
          [slot]: {
            ...sheet,
            [field]: nextArr,
            updatedAt: new Date().toISOString(),
          },
        },
      };
    });
  };

  const handleUpdateMeta = (
    slot: InspectorSlotId,
    field: 'styleNo' | 'buyerName',
    value: string
  ) => {
    updateCurrentRecord((rec) => {
      const sheet = rec.sheets[slot];
      if (rec.lineFrozen || sheet.sheetFrozen) return rec;
      return {
        ...rec,
        sheets: {
          ...rec.sheets,
          [slot]: {
            ...sheet,
            [field]: value,
            updatedAt: new Date().toISOString(),
          },
        },
      };
    });
  };

  const handleToggleFreezeHour = (slot: InspectorSlotId, hourIndex: number) => {
    updateCurrentRecord((rec) => {
      const sheet = rec.sheets[slot];
      if (rec.lineFrozen || sheet.sheetFrozen) return rec;
      const nextFrozen = [...sheet.frozenHours];
      nextFrozen[hourIndex] = !nextFrozen[hourIndex];
      return {
        ...rec,
        sheets: {
          ...rec.sheets,
          [slot]: {
            ...sheet,
            frozenHours: nextFrozen,
            updatedAt: new Date().toISOString(),
          },
        },
      };
    });
  };

  const handleToggleFreezeSheet = (slot: InspectorSlotId) => {
    updateCurrentRecord((rec) => {
      if (rec.lineFrozen) return rec;
      const sheet = rec.sheets[slot];
      return {
        ...rec,
        sheets: {
          ...rec.sheets,
          [slot]: {
            ...sheet,
            sheetFrozen: !sheet.sheetFrozen,
            updatedAt: new Date().toISOString(),
          },
        },
      };
    });
  };

  const handleToggleFreezeLine = () => {
    updateCurrentRecord((rec) => ({
      ...rec,
      lineFrozen: !rec.lineFrozen,
    }));
  };

  const handleChangeZeroDefectsOp = (count: number) => {
    updateCurrentRecord((rec) => {
      if (rec.lineFrozen) return rec;
      return { ...rec, zeroDefectsOpCount: count };
    });
  };

  const handleAddOperatorDefect = (entry: Omit<OperatorDefectRecord, 'id'>) => {
    updateCurrentRecord((rec) => {
      if (rec.lineFrozen) return rec;
      const newRecord: OperatorDefectRecord = {
        ...entry,
        id: `op-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      };
      return {
        ...rec,
        operatorDefects: [...rec.operatorDefects, newRecord],
      };
    });
  };

  const handleDeleteOperatorDefect = (id: string) => {
    updateCurrentRecord((rec) => {
      if (rec.lineFrozen) return rec;
      return {
        ...rec,
        operatorDefects: rec.operatorDefects.filter((op) => op.id !== id),
      };
    });
  };

  const handleUpdateInspectorProfile = (
    slot: InspectorSlotId,
    field: 'name' | 'employeeId',
    value: string
  ) => {
    updateCurrentRecord((rec) => ({
      ...rec,
      inspectors: {
        ...rec.inspectors,
        [slot]: {
          ...rec.inspectors[slot],
          [field]: value,
        },
      },
    }));
  };

  const handleImportRecords = (imported: Record<string, LineDayRecord>) => {
    setAllRecords((prev) => ({
      ...prev,
      ...imported,
    }));
  };

  const scrollToElement = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const t = getText(lang);
  const floorConfig = FLOOR_BY_ID[floorId];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <Header
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        lang={lang}
        onPrint={() => window.print()}
      />

      <WorkspaceToolbar
        floorId={floorId}
        line={line}
        inspectionType={inspectionType}
        date={date}
        lang={lang}
        allRecords={allRecords}
        showLinePicker={activeTab !== 'floor-summary'}
        onChangeFloor={handleChangeFloor}
        onChangeLine={handleChangeLine}
        onChangeInspectionType={setInspectionType}
        onChangeDate={setDate}
        onToggleLang={() => setLang((prev) => (prev === 'en' ? 'bn' : 'en'))}
      />

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        {activeTab === 'inspection' && (
          <>
            {/* Report Title Header (Matches Reference Image: End Line Inspection / Floor / Line) */}
            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-4">
              <div>
                <p className="text-xs font-semibold text-orange-700">
                  {t.factoryName} · {date}
                </p>
                <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 mt-0.5">
                  {inspectionType === 'end-line'
                    ? t.endLineInspection
                    : t.inLineInspection}
                </h1>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-semibold text-slate-700">
                  <span>
                    {t.floor} :{' '}
                    <span className="text-slate-900">
                      {lang === 'bn' ? floorConfig.nameBn : floorConfig.nameEn}
                    </span>
                  </span>
                  <span aria-hidden="true" className="text-slate-300">
                    ·
                  </span>
                  <span>
                    {t.line} :{' '}
                    <span className="text-slate-900 font-mono">{line}</span>
                  </span>
                  <span aria-hidden="true" className="text-slate-300">
                    ·
                  </span>
                  <span className="text-xs font-medium text-slate-500">
                    {currentRecord.inspectorCount}{' '}
                    {lang === 'bn' ? 'জন ইন্সপেক্টর' : 'Inspectors Assigned'}
                  </span>
                  <span aria-hidden="true" className="text-slate-300">
                    ·
                  </span>
                  <span className="text-xs font-mono text-slate-600">
                    {lang === 'bn' ? 'লাইন DHU' : 'Line DHU'}:{' '}
                    <strong className="text-orange-700">
                      {formatDhu(combinedLineMatrix.totalDhu)}%
                    </strong>
                  </span>
                </div>
              </div>

              <div className="no-print flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => scrollToElement('hourly-entry-matrix')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-orange-600 hover:bg-orange-700 rounded-lg transition-colors whitespace-nowrap"
                >
                  <ArrowDown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{t.jumpToInput}</span>
                </button>

                <button
                  type="button"
                  onClick={handleToggleFreezeLine}
                  aria-pressed={currentRecord.lineFrozen}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                    currentRecord.lineFrozen
                      ? 'bg-amber-600 text-white border-amber-700 hover:bg-amber-700'
                      : 'bg-white text-slate-800 border-slate-300 hover:bg-slate-100'
                  }`}
                >
                  {currentRecord.lineFrozen ? (
                    <Unlock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  ) : (
                    <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  )}
                  <span>
                    {currentRecord.lineFrozen
                      ? lang === 'bn'
                        ? 'লাইন আনফ্রিজ'
                        : 'Unfreeze Line'
                      : lang === 'bn'
                      ? 'লাইন ফ্রিজ'
                      : 'Freeze Line'}
                  </span>
                </button>
              </div>
            </div>

            {/* 7-Card KPI Strip (Auto-updated from bottom input matrix) */}
            <KpiStrip
              inspectionType={inspectionType}
              matrix={combinedLineMatrix}
              weeklyDhu={periodMetrics.weeklyDhu}
              monthlyDhu={periodMetrics.monthlyDhu}
              zeroDefectsOpCount={currentRecord.zeroDefectsOpCount}
              operatorDefects={currentRecord.operatorDefects}
              lang={lang}
              onJumpToOperators={() => scrollToElement('operator-defects-panel')}
            />

            {/* Top 5 Defects Table & Dual-Series Bar Chart (Auto-updated) */}
            <TopDefectsPanel
              top5Defects={combinedLineMatrix.top5Defects}
              totalDefects={combinedLineMatrix.totalDefects}
              totalCheckQty={combinedLineMatrix.totalCheckQty}
              lang={lang}
            />

            {/* Hourly Defects Entry Table (23 Categories x 10 Hours + Freeze + Summary Rows) */}
            <HourlyInspectionMatrix
              record={currentRecord}
              combinedMatrix={combinedLineMatrix}
              selectedSlot={selectedSlot}
              lang={lang}
              onSelectSlot={setSelectedSlot}
              onChangeInspectorCount={handleChangeInspectorCount}
              onUpdateDefect={handleUpdateDefect}
              onUpdateMetric={handleUpdateMetric}
              onUpdateMeta={handleUpdateMeta}
              onToggleFreezeHour={handleToggleFreezeHour}
              onToggleFreezeSheet={handleToggleFreezeSheet}
              onToggleFreezeLine={handleToggleFreezeLine}
            />

            {/* Bottom Operation / Operator Defects & Zero-Defect OP Input Panel */}
            <OperatorDefectsPanel
              zeroDefectsOpCount={currentRecord.zeroDefectsOpCount}
              operatorDefects={currentRecord.operatorDefects}
              lineFrozen={currentRecord.lineFrozen}
              lang={lang}
              onChangeZeroDefectsOp={handleChangeZeroDefectsOp}
              onAddOperatorDefect={handleAddOperatorDefect}
              onDeleteOperatorDefect={handleDeleteOperatorDefect}
            />
          </>
        )}

        {activeTab === 'floor-summary' && (
          <FloorSummaryView
            floorId={floorId}
            date={date}
            inspectionType={inspectionType}
            lang={lang}
            allRecords={allRecords}
            onSelectFloor={handleChangeFloor}
            onOpenLine={(targetFloor, targetLine) => {
              setFloorId(targetFloor);
              setLine(targetLine);
              setSelectedSlot('inspector-1');
              setActiveTab('inspection');
            }}
            onImportRecords={handleImportRecords}
          />
        )}

        {activeTab === 'inspectors-ops' && (
          <InspectorsManagementView
            floorId={floorId}
            line={line}
            date={date}
            inspectionType={inspectionType}
            record={currentRecord}
            lang={lang}
            onUpdateInspectorProfile={handleUpdateInspectorProfile}
            onChangeInspectorCount={handleChangeInspectorCount}
            onToggleFreezeSheet={handleToggleFreezeSheet}
            onToggleFreezeLine={handleToggleFreezeLine}
            onOpenInspectorSheet={(slot) => {
              setSelectedSlot(slot);
              setActiveTab('inspection');
            }}
          />
        )}
      </main>

      <footer className="no-print border-t border-slate-200 bg-white mt-8">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span>
            {t.factoryName} —{' '}
            {lang === 'bn'
              ? 'সুইং-১ (A–I) · সুইং-২ (J–R) · সুইং-৩ (S–ZA1)'
              : 'Sewing-01 (A–I) · Sewing-02 (J–R) · Sewing-03 (S–ZA1)'}
          </span>
          <span className="font-mono">{t.dhuFormulaLabel}</span>
        </div>
      </footer>
    </div>
  );
}
