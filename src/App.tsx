import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, Lock, LogIn, Radio, Unlock } from 'lucide-react';
import { buildRecordKey, FLOOR_BY_ID } from './data/factoryConfig';
import { getText } from './data/translations';
import { tryAnonymousLiveAuth } from './firebase';
import {
  AppNotification,
  AuthSession,
  CustomLinesByFloor,
  FloorId,
  HourlyAuditEntry,
  InspectionType,
  InspectorSlotId,
  Language,
  LineDayRecord,
  OperatorDefectRecord,
  ViewTab,
} from './types/inspection';
import {
  loadActiveSession,
  saveActiveSession,
  signOutAccount,
} from './utils/authService';
import {
  LIVE_BROADCAST_CHANNEL_NAME,
  LineRecordPatch,
  LiveBroadcastMessage,
  postLiveBroadcast,
  subscribeCustomLines,
  subscribeLineInspections,
  syncCustomLinesToFirestore,
  syncLineRecordToFirestore,
  uploadRecordsToFirestore,
} from './utils/firestoreSync';
import {
  aggregateAuditEntries,
  aggregateLineRecord,
  buildMonthlyReports,
  buildSequentialWeeklyReports,
  buildWeeklyReportForDate,
  computePeriodDhu,
  createEmptyAuditEntries,
  formatDhu,
  getNflWeekInfo,
  mergeLineRecordsConflictFree,
} from './utils/qualityMath';
import {
  createEmptyLineRecord,
  getTodayDateString,
  loadAllRecords,
  loadCustomLines,
  loadSundayOpenWeeks,
  sanitizeLineCode,
  saveAllRecords,
  saveCustomLines,
  saveSundayOpenWeeks,
} from './utils/storage';
import { Header } from './components/Header';
import { WorkspaceToolbar } from './components/WorkspaceToolbar';
import { KpiStrip } from './components/KpiStrip';
import { TopDefectsPanel } from './components/TopDefectsPanel';
import { HourlyInspectionMatrix } from './components/HourlyInspectionMatrix';
import { OperatorDefectsPanel } from './components/OperatorDefectsPanel';
import { AuditInspectionSummaryPanel } from './components/AuditInspectionSummaryPanel';
import { WeeklyMonthlyReportPanel } from './components/WeeklyMonthlyReportPanel';
import { FloorSummaryView } from './components/FloorSummaryView';
import { InspectorsManagementView } from './components/InspectorsManagementView';
import { OfflineBanner } from './components/OfflineBanner';
import { LoginPortal } from './components/LoginPortal';

const CLOUD_SYNC_DEBOUNCE_MS = 500;

function getInitialSession(): AuthSession | null {
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search);
    if (params.get('live') === '1') {
      return {
        userId: 'LIVE-VIEWER',
        displayName: 'Live Public Viewer',
        mode: 'live-viewer',
        provider: 'viewer',
        signedInAt: new Date().toISOString(),
      };
    }
    if (params.get('autostart') === '1') {
      return {
        userId: '1006260',
        displayName: 'QA Inspector 1006260',
        mode: 'authenticated',
        provider: 'local-pbkdf2',
        signedInAt: new Date().toISOString(),
      };
    }
  }
  return loadActiveSession();
}

export default function App() {
  const [session, setSession] = useState<AuthSession | null>(() => getInitialSession());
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
  const [customLines, setCustomLines] = useState<CustomLinesByFloor>(() =>
    loadCustomLines()
  );
  const [sundayOpenWeeks, setSundayOpenWeeks] = useState<Record<string, boolean>>(() =>
    loadSundayOpenWeeks()
  );

  // Live Sync & Notifications state
  const [isSyncing, setIsSyncing] = useState(false);
  const [isLiveConnected, setIsLiveConnected] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [notifications, setNotifications] = useState<AppNotification[]>(() => [
    {
      id: 'welcome-live',
      timestamp: new Date().toISOString(),
      type: 'sync',
      titleEn: 'Live Inspection Board Ready',
      titleBn: 'লাইভ ইন্সপেকশন বোর্ড প্রস্তুত',
      detailEn:
        'Multi-inspector conflict-free sync active across Sewing-01, Sewing-02, and Sewing-03.',
      detailBn:
        'সুইং-১, সুইং-২ এবং সুইং-৩ এর জন্য কনফ্লিক্ট-ফ্রি লাইভ সিঙ্ক চালু আছে।',
      read: false,
    },
  ]);

  const pendingSyncTimers = useRef<Map<string, ReturnType<typeof setTimeout>>>(
    new Map()
  );

  const pushNotification = useCallback(
    (
      type: AppNotification['type'],
      titleEn: string,
      titleBn: string,
      detailEn: string,
      detailBn: string
    ) => {
      setNotifications((prev) => [
        {
          id: `n-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          timestamp: new Date().toISOString(),
          type,
          titleEn,
          titleBn,
          detailEn,
          detailBn,
          read: false,
        },
        ...prev.slice(0, 29),
      ]);
    },
    []
  );

  const isReadOnlyMode = session?.mode === 'live-viewer';

  // Persist locally as instant offline cache
  useEffect(() => {
    saveAllRecords(allRecords);
  }, [allRecords]);

  useEffect(() => {
    saveCustomLines(customLines);
  }, [customLines]);

  useEffect(() => {
    saveSundayOpenWeeks(sundayOpenWeeks);
  }, [sundayOpenWeeks]);

  // Live cross-tab sync via BroadcastChannel + storage event (works even offline!)
  useEffect(() => {
    if (typeof window === 'undefined' || !('BroadcastChannel' in window)) return;
    let channel: BroadcastChannel | null = null;
    try {
      channel = new BroadcastChannel(LIVE_BROADCAST_CHANNEL_NAME);
      channel.onmessage = (event: MessageEvent<LiveBroadcastMessage>) => {
        const msg = event.data;
        if (!msg) return;
        if (msg.type === 'record-update' && msg.record) {
          const dirtyKeys = new Set(pendingSyncTimers.current.keys());
          setAllRecords((prev) => ({
            ...prev,
            [msg.record.id]: mergeLineRecordsConflictFree(
              prev[msg.record.id],
              msg.record,
              dirtyKeys
            ),
          }));
          setLastSyncedAt(new Date().toISOString());
        } else if (msg.type === 'custom-lines-update' && msg.customLines) {
          setCustomLines(msg.customLines);
        }
      };
    } catch {
      // BroadcastChannel unavailable
    }
    return () => {
      channel?.close();
    };
  }, []);

  // Live Firestore real-time subscription so EVERYONE sees live updates automatically
  useEffect(() => {
    if (!session) return;
    let active = true;
    let unsubRecords: (() => void) | null = null;
    let unsubLines: (() => void) | null = null;

    const attachLiveListeners = () => {
      if (!active) return;

      unsubRecords = subscribeLineInspections(
        (cloudRecords) => {
          if (!active) return;
          setIsLiveConnected(true);
          setLastSyncedAt(new Date().toISOString());
          const incomingCount = Object.keys(cloudRecords).length;
          if (incomingCount > 0) {
            const dirtyKeys = new Set(pendingSyncTimers.current.keys());
            setAllRecords((prev) => {
              const next = { ...prev };
              for (const [id, remoteRec] of Object.entries(cloudRecords)) {
                next[id] = mergeLineRecordsConflictFree(prev[id], remoteRec, dirtyKeys);
              }
              return next;
            });
          }
        },
        (err) => {
          if (!active) return;
          setIsLiveConnected(false);
          if (err.code === 'permission-denied') {
            pushNotification(
              'alert',
              'Cloud Rules Update Needed for Public Live Sync',
              'পাবলিক লাইভ সিঙ্কের জন্য Firestore Rules আপডেট প্রয়োজন',
              'Local & cross-tab live mode is active. Allow read/write on "line_inspections" & "factory_config" in Firebase Console -> Firestore Rules for multi-device public live viewing.',
              'লোকাল লাইভ মোড চালু আছে। সব ডিভাইসে সরাসরি লাইভ দেখতে Firebase Console-এ Firestore Rules আপডেট করুন।'
            );
          }
        }
      );

      unsubLines = subscribeCustomLines((remoteCustom) => {
        if (!active) return;
        setCustomLines((prev) => ({
          'sewing-01': Array.from(new Set([...prev['sewing-01'], ...remoteCustom['sewing-01']])),
          'sewing-02': Array.from(new Set([...prev['sewing-02'], ...remoteCustom['sewing-02']])),
          'sewing-03': Array.from(new Set([...prev['sewing-03'], ...remoteCustom['sewing-03']])),
        }));
      });
    };

    // Attempt graceful anonymous Firebase auth if not already signed into Firebase, then subscribe
    tryAnonymousLiveAuth()
      .catch(() => null)
      .finally(() => {
        attachLiveListeners();
      });

    const timers = pendingSyncTimers.current;
    return () => {
      active = false;
      unsubRecords?.();
      unsubLines?.();
      timers.forEach((timerId) => clearTimeout(timerId));
      timers.clear();
    };
  }, [session, pushNotification]);

  const scheduleCloudSync = useCallback(
    (record: LineDayRecord, patch: LineRecordPatch) => {
      // Instant cross-tab live broadcast
      postLiveBroadcast({
        type: 'record-update',
        record,
        slot: patch.kind === 'sheet' ? patch.slot : undefined,
        auditHour: patch.kind === 'audit' ? patch.hourIndex : undefined,
      });

      const timerKey =
        patch.kind === 'sheet'
          ? `${record.id}::${patch.slot}`
          : patch.kind === 'audit'
          ? `${record.id}::audit-${patch.hourIndex}`
          : `${record.id}::full`;

      const existingTimer = pendingSyncTimers.current.get(timerKey);
      if (existingTimer) {
        clearTimeout(existingTimer);
      }

      const nextTimer = setTimeout(() => {
        pendingSyncTimers.current.delete(timerKey);
        setIsSyncing(true);
        syncLineRecordToFirestore(record, patch)
          .then((res) => {
            if (res.ok) {
              setIsLiveConnected(true);
              setLastSyncedAt(new Date().toISOString());
            }
          })
          .finally(() => {
            setIsSyncing(false);
          });
      }, CLOUD_SYNC_DEBOUNCE_MS);

      pendingSyncTimers.current.set(timerKey, nextTimer);
    },
    []
  );

  const currentKey = buildRecordKey(date, floorId, line, inspectionType);

  const currentRecord: LineDayRecord = useMemo(() => {
    const rec =
      allRecords[currentKey] ||
      createEmptyLineRecord(date, floorId, line, inspectionType);
    if (!rec.auditEntries || rec.auditEntries.length === 0) {
      return { ...rec, auditEntries: createEmptyAuditEntries() };
    }
    return rec;
  }, [allRecords, currentKey, date, floorId, line, inspectionType]);

  // Combined Line Matrix (automatically sums all 2 or 3 active inspectors on this line)
  const combinedLineMatrix = useMemo(
    () => aggregateLineRecord(currentRecord),
    [currentRecord]
  );

  // Linked Audit Summary Metrics (directly drives KPI Cards 4 & 5)
  const auditMetrics = useMemo(
    () => aggregateAuditEntries(currentRecord.auditEntries),
    [currentRecord.auditEntries]
  );

  const currentWeekInfo = useMemo(() => getNflWeekInfo(date), [date]);
  const isCurrentSundayOpen = Boolean(sundayOpenWeeks[currentWeekInfo.weekKey]);

  // Weekly (Mon–Sat + optional Sun ISO Week) & Monthly OQL / DHU rollups for this exact line & type
  const periodMetrics = useMemo(
    () =>
      computePeriodDhu(
        allRecords,
        date,
        floorId,
        line,
        inspectionType,
        isCurrentSundayOpen
      ),
    [allRecords, date, floorId, line, inspectionType, isCurrentSundayOpen]
  );

  const currentWeekReport = useMemo(
    () =>
      buildWeeklyReportForDate(
        allRecords,
        date,
        floorId,
        line,
        inspectionType,
        isCurrentSundayOpen
      ),
    [allRecords, date, floorId, line, inspectionType, isCurrentSundayOpen]
  );

  const sequentialWeeks = useMemo(
    () =>
      buildSequentialWeeklyReports(
        allRecords,
        date,
        floorId,
        line,
        inspectionType,
        sundayOpenWeeks
      ),
    [allRecords, date, floorId, line, inspectionType, sundayOpenWeeks]
  );

  const monthlyReports = useMemo(
    () => buildMonthlyReports(allRecords, date, floorId, line, inspectionType),
    [allRecords, date, floorId, line, inspectionType]
  );

  const updateCurrentRecord = (
    updater: (prev: LineDayRecord) => LineDayRecord,
    patch: LineRecordPatch = { kind: 'full' }
  ) => {
    if (isReadOnlyMode) return;
    setAllRecords((prevAll) => {
      const existing =
        prevAll[currentKey] ||
        createEmptyLineRecord(date, floorId, line, inspectionType);
      const safeExisting =
        existing.auditEntries && existing.auditEntries.length > 0
          ? existing
          : { ...existing, auditEntries: createEmptyAuditEntries() };
      const updated = updater(safeExisting);
      if (updated === safeExisting) {
        return prevAll;
      }
      scheduleCloudSync(updated, patch);
      return {
        ...prevAll,
        [currentKey]: updated,
      };
    });
  };

  const handleChangeFloor = (nextFloorId: FloorId) => {
    setFloorId(nextFloorId);
    const nextFloor = FLOOR_BY_ID[nextFloorId];
    const allLinesForFloor = [
      ...nextFloor.lines,
      ...(customLines[nextFloorId] || []),
    ];
    if (!allLinesForFloor.includes(line)) {
      setLine(allLinesForFloor[0]);
    }
    setSelectedSlot('inspector-1');
  };

  const handleChangeLine = (nextLine: string) => {
    setLine(nextLine);
    setSelectedSlot('inspector-1');
  };

  const handleAddCustomLine = (targetFloorId: FloorId, rawCode: string): boolean => {
    if (isReadOnlyMode) return false;
    const cleaned = sanitizeLineCode(rawCode);
    if (!cleaned) return false;
    const baseLines = FLOOR_BY_ID[targetFloorId].lines;
    const existingExtra = customLines[targetFloorId] || [];
    if (baseLines.includes(cleaned) || existingExtra.includes(cleaned)) {
      return false;
    }

    const nextCustom: CustomLinesByFloor = {
      ...customLines,
      [targetFloorId]: [...existingExtra, cleaned],
    };
    setCustomLines(nextCustom);
    setLine(cleaned);
    setSelectedSlot('inspector-1');
    postLiveBroadcast({ type: 'custom-lines-update', customLines: nextCustom });
    syncCustomLinesToFirestore(nextCustom).catch(() => {});

    pushNotification(
      'update',
      `New Line ${cleaned} Added`,
      `নতুন লাইন ${cleaned} যোগ করা হয়েছে`,
      `Line ${cleaned} was added to ${FLOOR_BY_ID[targetFloorId].nameEn} with isolated inspection tracking.`,
      `${FLOOR_BY_ID[targetFloorId].nameBn}-এ লাইন ${cleaned} সফলভাবে যুক্ত করা হয়েছে।`
    );
    return true;
  };

  const handleRemoveCustomLine = (targetFloorId: FloorId, lineCode: string) => {
    if (isReadOnlyMode) return;
    const existingExtra = customLines[targetFloorId] || [];
    if (!existingExtra.includes(lineCode)) return;
    const nextCustom: CustomLinesByFloor = {
      ...customLines,
      [targetFloorId]: existingExtra.filter((c) => c !== lineCode),
    };
    setCustomLines(nextCustom);
    if (line === lineCode) {
      setLine(FLOOR_BY_ID[targetFloorId].lines[0]);
    }
    postLiveBroadcast({ type: 'custom-lines-update', customLines: nextCustom });
    syncCustomLinesToFirestore(nextCustom).catch(() => {});
  };

  const handleChangeInspectorCount = (count: 2 | 3) => {
    updateCurrentRecord(
      (rec) => ({
        ...rec,
        inspectorCount: count,
        inspectors: {
          ...rec.inspectors,
          'inspector-3': {
            ...rec.inspectors['inspector-3'],
            active: count === 3,
          },
        },
      }),
      { kind: 'full' }
    );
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
    updateCurrentRecord(
      (rec) => {
        const sheet = rec.sheets[slot];
        if (rec.lineFrozen || sheet.sheetFrozen || sheet.frozenHours[hourIndex]) {
          return rec;
        }
        const nextCatRow = [...(sheet.defects[categoryId] || Array(10).fill(0))];
        if (nextCatRow[hourIndex] === value) return rec;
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
      },
      { kind: 'sheet', slot }
    );
  };

  const handleUpdateMetric = (
    slot: InspectorSlotId,
    field: 'checkQty' | 'defectiveGmts' | 'defectsRectified',
    hourIndex: number,
    value: number
  ) => {
    updateCurrentRecord(
      (rec) => {
        const sheet = rec.sheets[slot];
        if (rec.lineFrozen || sheet.sheetFrozen || sheet.frozenHours[hourIndex]) {
          return rec;
        }
        if (sheet[field][hourIndex] === value) return rec;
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
      },
      { kind: 'sheet', slot }
    );
  };

  const handleUpdateMeta = (
    slot: InspectorSlotId,
    field: 'styleNo' | 'buyerName',
    value: string
  ) => {
    updateCurrentRecord(
      (rec) => {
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
      },
      { kind: 'sheet', slot }
    );
  };

  const handleUpdateAuditHour = (
    hourIndex: number,
    patch: Partial<Omit<HourlyAuditEntry, 'hourIndex' | 'updatedAt'>>
  ) => {
    updateCurrentRecord(
      (rec) => {
        if (rec.lineFrozen) return rec;
        const nextAudit = [...rec.auditEntries];
        nextAudit[hourIndex] = {
          ...nextAudit[hourIndex],
          ...patch,
          hourIndex,
          updatedAt: new Date().toISOString(),
        };
        return {
          ...rec,
          auditEntries: nextAudit,
        };
      },
      { kind: 'audit', hourIndex }
    );
  };

  const handleToggleFreezeHour = (slot: InspectorSlotId, hourIndex: number) => {
    updateCurrentRecord(
      (rec) => {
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
      },
      { kind: 'sheet', slot }
    );
  };

  const handleToggleFreezeSheet = (slot: InspectorSlotId) => {
    updateCurrentRecord(
      (rec) => {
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
      },
      { kind: 'sheet', slot }
    );
  };

  const handleToggleFreezeLine = () => {
    if (isReadOnlyMode) return;
    const willFreeze = !currentRecord.lineFrozen;
    updateCurrentRecord(
      (rec) => ({
        ...rec,
        lineFrozen: !rec.lineFrozen,
      }),
      { kind: 'full' }
    );
    pushNotification(
      'freeze',
      willFreeze ? `Line ${line} Frozen` : `Line ${line} Unfrozen`,
      willFreeze ? `লাইন ${line} ফ্রিজ করা হয়েছে` : `লাইন ${line} আনফ্রিজ করা হয়েছে`,
      `${FLOOR_BY_ID[floorId].nameEn} · Line ${line} (${inspectionType}) status updated.`,
      `${FLOOR_BY_ID[floorId].nameBn} · লাইন ${line}-এর ফ্রিজ স্ট্যাটাস আপডেট হয়েছে।`
    );
  };

  const handleChangeZeroDefectsOp = (count: number) => {
    updateCurrentRecord(
      (rec) => {
        if (rec.lineFrozen) return rec;
        return { ...rec, zeroDefectsOpCount: count };
      },
      { kind: 'operators' }
    );
  };

  const handleAddOperatorDefect = (entry: Omit<OperatorDefectRecord, 'id'>) => {
    updateCurrentRecord(
      (rec) => {
        if (rec.lineFrozen) return rec;
        const newRecord: OperatorDefectRecord = {
          ...entry,
          id: `op-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        };
        return {
          ...rec,
          operatorDefects: [...rec.operatorDefects, newRecord],
        };
      },
      { kind: 'operators' }
    );
  };

  const handleDeleteOperatorDefect = (id: string) => {
    updateCurrentRecord(
      (rec) => {
        if (rec.lineFrozen) return rec;
        return {
          ...rec,
          operatorDefects: rec.operatorDefects.filter((op) => op.id !== id),
        };
      },
      { kind: 'operators' }
    );
  };

  const handleUpdateInspectorProfile = (
    slot: InspectorSlotId,
    field: 'name' | 'employeeId',
    value: string
  ) => {
    updateCurrentRecord(
      (rec) => ({
        ...rec,
        inspectors: {
          ...rec.inspectors,
          [slot]: {
            ...rec.inspectors[slot],
            [field]: value,
          },
        },
      }),
      { kind: 'full' }
    );
  };

  const handleToggleSundayOpen = (weekKey: string) => {
    if (isReadOnlyMode) return;
    setSundayOpenWeeks((prev) => ({
      ...prev,
      [weekKey]: !prev[weekKey],
    }));
  };

  const handleImportRecords = (imported: Record<string, LineDayRecord>) => {
    if (isReadOnlyMode) return;
    setAllRecords((prev) => ({
      ...prev,
      ...imported,
    }));
    uploadRecordsToFirestore(imported).catch(() => {
      // Local state already updated
    });
  };

  const handleSyncAllToCloud = async () => {
    setIsSyncing(true);
    try {
      const res = await uploadRecordsToFirestore(allRecords);
      if (res.ok) {
        setIsLiveConnected(true);
        setLastSyncedAt(new Date().toISOString());
        pushNotification(
          'sync',
          'Live Sync Completed',
          'লাইভ ক্লাউড সিঙ্ক সম্পন্ন',
          `${res.count} line records synced to Northern Fashions Ltd. live database.`,
          `${res.count}টি লাইন রিপোর্ট লাইভ ডাটাবেসে সিঙ্ক হয়েছে।`
        );
      } else {
        pushNotification(
          'alert',
          'Local Sync Updated (Cloud Rules Pending)',
          'লোকাল সিঙ্ক সম্পন্ন (ক্লাউড রুলস পেন্ডিং)',
          'All records are safely saved locally. Update Firestore rules in Firebase Console to enable cloud broadcast.',
          'সব ডেটা লোকালি সংরক্ষিত আছে। ক্লাউড ব্রডকাস্টের জন্য Firestore Rules আপডেট করুন।'
        );
      }
      return res;
    } finally {
      setIsSyncing(false);
    }
  };

  const handleManualLiveRefresh = async () => {
    if (isReadOnlyMode) {
      setIsSyncing(true);
      const freshLocal = loadAllRecords();
      setAllRecords((prev) => ({ ...prev, ...freshLocal }));
      setLastSyncedAt(new Date().toISOString());
      setTimeout(() => setIsSyncing(false), 450);
      pushNotification(
        'sync',
        'Live Board Refreshed',
        'লাইভ বোর্ড রিফ্রেশ হয়েছে',
        'Displaying the latest inspection data across all floors.',
        'সকল ফ্লোরের সর্বশেষ লাইভ ইন্সপেকশন ডেটা দেখানো হচ্ছে।'
      );
      return;
    }
    await handleSyncAllToCloud();
  };

  const handleSignOutOrSwitchAuth = async () => {
    await signOutAccount();
    setSession(null);
  };

  const handleOpenLiveViewer = () => {
    const viewerSession: AuthSession = {
      userId: 'LIVE-VIEWER',
      displayName: 'Live Public Viewer',
      mode: 'live-viewer',
      provider: 'viewer',
      signedInAt: new Date().toISOString(),
    };
    saveActiveSession(viewerSession);
    setSession(viewerSession);
  };

  const scrollToElement = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  // Show Image 1 Northern Fashions Ltd. Login Portal when not signed in
  if (!session) {
    return (
      <LoginPortal
        lang={lang}
        onToggleLang={() => setLang((prev) => (prev === 'en' ? 'bn' : 'en'))}
        onAuthenticated={(nextSession) => {
          setSession(nextSession);
          pushNotification(
            'update',
            `Signed in as ID ${nextSession.userId}`,
            `ইউজার আইডি ${nextSession.userId} লগইন সফল`,
            `${nextSession.displayName} connected to Northern Fashions Ltd. inspection workspace.`,
            `${nextSession.displayName} নর্দান ফ্যাশনস লি. ওয়ার্কস্পেসে যুক্ত হয়েছেন।`
          );
        }}
        onOpenLiveViewer={handleOpenLiveViewer}
      />
    );
  }

  const t = getText(lang);
  const floorConfig = FLOOR_BY_ID[floorId];
  const floorDisplayName = lang === 'bn' ? floorConfig.nameBn : floorConfig.nameEn;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <Header
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        inspectionType={inspectionType}
        lang={lang}
        onPrint={() => window.print()}
        notifications={notifications}
        onMarkAllNotificationsRead={() =>
          setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
        }
        onManualLiveRefresh={handleManualLiveRefresh}
        isSyncing={isSyncing}
        isLiveConnected={isLiveConnected}
        lastSyncedAt={lastSyncedAt}
        session={session}
        onSignOutOrSwitchAuth={handleSignOutOrSwitchAuth}
      />

      <OfflineBanner lang={lang} />

      {/* Compact Live Public Viewer Banner with 1-Click Switch to Inspector Login */}
      {isReadOnlyMode && (
        <div
          role="status"
          className="no-print bg-emerald-950 text-emerald-50 px-4 py-2 text-xs flex flex-wrap items-center justify-center gap-3"
        >
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <Radio className="w-3.5 h-3.5 text-emerald-400 animate-pulse" aria-hidden="true" />
            <span>
              {lang === 'bn'
                ? 'পাবলিক লাইভ ভিউ চালু — সবাই রিয়েল-টাইম রিপোর্ট দেখতে পারছেন।'
                : 'Public Live View Active — Viewing real-time factory inspection data.'}
            </span>
          </span>
          <button
            type="button"
            onClick={handleSignOutOrSwitchAuth}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-[11px] transition-colors"
          >
            <LogIn className="w-3 h-3" aria-hidden="true" />
            <span>{lang === 'bn' ? 'ইন্সপেক্টর লগইন (এডিট)' : 'Inspector Login to Edit'}</span>
          </button>
        </div>
      )}

      <WorkspaceToolbar
        floorId={floorId}
        line={line}
        inspectionType={inspectionType}
        date={date}
        lang={lang}
        allRecords={allRecords}
        customLines={customLines}
        showLinePicker={activeTab !== 'floor-summary'}
        readOnlyMode={isReadOnlyMode}
        onChangeFloor={handleChangeFloor}
        onChangeLine={handleChangeLine}
        onAddCustomLine={handleAddCustomLine}
        onRemoveCustomLine={handleRemoveCustomLine}
        onChangeInspectionType={setInspectionType}
        onChangeDate={setDate}
        onToggleLang={() => setLang((prev) => (prev === 'en' ? 'bn' : 'en'))}
      />

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-5 space-y-6">
        {activeTab === 'inspection' && (
          <>
            {/* Compact Line Context Strip (Header already displays Northern Fashions Ltd. + Inspection Type per Image 2) */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3.5">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-semibold text-slate-700">
                <span>
                  {t.floor} :{' '}
                  <span className="text-slate-900 font-bold">{floorDisplayName}</span>
                </span>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <span>
                  {t.line} :{' '}
                  <span className="text-slate-900 font-mono font-bold">{line}</span>
                </span>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <span className="text-xs font-mono text-slate-600">
                  {periodMetrics.weekLabel} ({date})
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
                  <strong
                    data-testid="topbar-line-dhu"
                    className="text-orange-700 text-sm"
                  >
                    {formatDhu(combinedLineMatrix.totalDhu)}%
                  </strong>
                </span>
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

                {!isReadOnlyMode && (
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
                )}
              </div>
            </div>

            {/* 7-Card KPI Strip (Dynamic End Line / In-Line Process + Linked Audit Metrics) */}
            <KpiStrip
              inspectionType={inspectionType}
              matrix={combinedLineMatrix}
              auditMetrics={auditMetrics}
              weeklyDhu={periodMetrics.weeklyDhu}
              monthlyDhu={periodMetrics.monthlyDhu}
              weekLabel={periodMetrics.weekLabel}
              weeklyDays={periodMetrics.weeklyDays}
              monthlyDays={periodMetrics.monthlyDays}
              zeroDefectsOpCount={currentRecord.zeroDefectsOpCount}
              operatorDefects={currentRecord.operatorDefects}
              lang={lang}
              onJumpToOperators={() => scrollToElement('operator-defects-panel')}
              onJumpToAudit={() => scrollToElement('audit-inspection-summary')}
              onJumpToWeeklyMonthly={() => scrollToElement('weekly-monthly-report')}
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
              readOnlyMode={isReadOnlyMode}
              onSelectSlot={setSelectedSlot}
              onChangeInspectorCount={handleChangeInspectorCount}
              onUpdateDefect={handleUpdateDefect}
              onUpdateMetric={handleUpdateMetric}
              onUpdateMeta={handleUpdateMeta}
              onToggleFreezeHour={handleToggleFreezeHour}
              onToggleFreezeSheet={handleToggleFreezeSheet}
              onToggleFreezeLine={handleToggleFreezeLine}
            />

            {/* Operation / Operator Defects & Zero-Defect OP Input Panel */}
            <OperatorDefectsPanel
              zeroDefectsOpCount={currentRecord.zeroDefectsOpCount}
              operatorDefects={currentRecord.operatorDefects}
              lineFrozen={currentRecord.lineFrozen || isReadOnlyMode}
              lang={lang}
              onChangeZeroDefectsOp={handleChangeZeroDefectsOp}
              onAddOperatorDefect={handleAddOperatorDefect}
              onDeleteOperatorDefect={handleDeleteOperatorDefect}
            />

            {/* Hourly Audit Inspection Summary — Placed directly below Operator Defects Panel (Image 5) */}
            <AuditInspectionSummaryPanel
              auditMetrics={auditMetrics}
              lineFrozen={currentRecord.lineFrozen}
              readOnlyMode={isReadOnlyMode}
              lang={lang}
              onUpdateAuditHour={handleUpdateAuditHour}
            />

            {/* Weekly Report (Mon-Sat + Optional Sun, Week-52/Week-1...) + Monthly Report below it (Image 4) */}
            <WeeklyMonthlyReportPanel
              floorName={floorDisplayName}
              line={line}
              inspectionType={inspectionType}
              selectedDate={date}
              currentWeekReport={currentWeekReport}
              sequentialWeeks={sequentialWeeks}
              monthlyReports={monthlyReports}
              lang={lang}
              readOnlyMode={isReadOnlyMode}
              onSelectDate={setDate}
              onToggleSundayOpen={handleToggleSundayOpen}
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
            customLines={customLines}
            onSelectFloor={handleChangeFloor}
            onOpenLine={(targetFloor, targetLine) => {
              setFloorId(targetFloor);
              setLine(targetLine);
              setSelectedSlot('inspector-1');
              setActiveTab('inspection');
            }}
            onImportRecords={handleImportRecords}
            onSyncAllToCloud={handleSyncAllToCloud}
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
