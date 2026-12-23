import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, formatFirestoreError, OperationType } from '../firebase';
import {
  CustomLinesByFloor,
  InspectorSlotId,
  LineDayRecord,
} from '../types/inspection';
import { normalizeLineRecord, sanitizeLineCode } from './storage';

export const COLLECTION_LINE_INSPECTIONS = 'line_inspections';
export const COLLECTION_FACTORY_CONFIG = 'factory_config';
export const DOC_CUSTOM_LINES = 'custom_lines';

export type LineRecordPatch =
  | { kind: 'sheet'; slot: InspectorSlotId }
  | { kind: 'audit'; hourIndex: number }
  | { kind: 'operators' }
  | { kind: 'full' };

/**
 * Subscribes to live Firestore updates for sewing line inspection records.
 * Bounded with limit(300) to stay well within free-tier read budgets while
 * delivering live real-time updates to all viewers and inspectors.
 */
export function subscribeLineInspections(
  onUpdate: (cloudRecords: Record<string, LineDayRecord>) => void,
  onError: (info: { code?: string; message: string }) => void
): () => void {
  const q = query(collection(db, COLLECTION_LINE_INSPECTIONS), limit(300));

  return onSnapshot(
    q,
    (snapshot) => {
      const next: Record<string, LineDayRecord> = {};
      snapshot.forEach((docSnap) => {
        const normalized = normalizeLineRecord(docSnap.id, docSnap.data());
        if (normalized) {
          next[normalized.id] = normalized;
        }
      });
      onUpdate(next);
    },
    (error) => {
      const info = formatFirestoreError(
        error,
        OperationType.LIST,
        COLLECTION_LINE_INSPECTIONS
      );
      onError({ code: info.code, message: info.error });
    }
  );
}

/**
 * Subscribes to live custom extra lines (e.g. A1, A2) across all devices.
 */
export function subscribeCustomLines(
  onUpdate: (customLines: CustomLinesByFloor) => void
): () => void {
  const ref = doc(db, COLLECTION_FACTORY_CONFIG, DOC_CUSTOM_LINES);
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) return;
      const data = snap.data() as Partial<CustomLinesByFloor>;
      onUpdate({
        'sewing-01': Array.isArray(data['sewing-01'])
          ? data['sewing-01'].map(sanitizeLineCode).filter(Boolean)
          : [],
        'sewing-02': Array.isArray(data['sewing-02'])
          ? data['sewing-02'].map(sanitizeLineCode).filter(Boolean)
          : [],
        'sewing-03': Array.isArray(data['sewing-03'])
          ? data['sewing-03'].map(sanitizeLineCode).filter(Boolean)
          : [],
      });
    },
    () => {
      // Optional config sync; local custom lines remain active
    }
  );
}

export async function syncCustomLinesToFirestore(
  customLines: CustomLinesByFloor
): Promise<{ ok: boolean; code?: string }> {
  try {
    const ref = doc(db, COLLECTION_FACTORY_CONFIG, DOC_CUSTOM_LINES);
    await setDoc(
      ref,
      {
        ...customLines,
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );
    return { ok: true };
  } catch (error) {
    const code =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code?: unknown }).code)
        : undefined;
    return { ok: false, code };
  }
}

/**
 * Conflict-free merge write for a single line record.
 * - `sheet`: merges ONLY `sheets[slot]` so 2 or 3 inspectors work on the same line with zero conflict.
 * - `audit`: merges ONLY `auditEntries[hourIndex]` so auditors never overwrite inspector grids.
 * - `operators`: merges ONLY `operatorDefects` and `zeroDefectsOpCount`.
 */
export async function syncLineRecordToFirestore(
  record: LineDayRecord,
  patch: LineRecordPatch = { kind: 'full' }
): Promise<{ ok: boolean; code?: string; message?: string }> {
  const path = `${COLLECTION_LINE_INSPECTIONS}/${record.id}`;
  try {
    const docRef = doc(db, COLLECTION_LINE_INSPECTIONS, record.id);
    const now = new Date().toISOString();

    if (patch.kind === 'sheet') {
      await setDoc(
        docRef,
        {
          id: record.id,
          date: record.date,
          floorId: record.floorId,
          line: record.line,
          inspectionType: record.inspectionType,
          inspectorCount: record.inspectorCount,
          sheets: {
            [patch.slot]: record.sheets[patch.slot],
          },
          updatedAt: now,
        },
        { merge: true }
      );
    } else if (patch.kind === 'audit') {
      const entry = record.auditEntries[patch.hourIndex];
      await setDoc(
        docRef,
        {
          id: record.id,
          date: record.date,
          floorId: record.floorId,
          line: record.line,
          inspectionType: record.inspectionType,
          auditEntries: {
            [String(patch.hourIndex)]: entry,
          },
          updatedAt: now,
        },
        { merge: true }
      );
    } else if (patch.kind === 'operators') {
      await setDoc(
        docRef,
        {
          id: record.id,
          date: record.date,
          floorId: record.floorId,
          line: record.line,
          inspectionType: record.inspectionType,
          zeroDefectsOpCount: record.zeroDefectsOpCount,
          operatorDefects: record.operatorDefects,
          updatedAt: now,
        },
        { merge: true }
      );
    } else {
      // Convert auditEntries array to keyed map for safe merge with concurrent audit writes
      const auditMap: Record<string, unknown> = {};
      record.auditEntries.forEach((item, idx) => {
        auditMap[String(idx)] = item;
      });
      await setDoc(
        docRef,
        {
          ...record,
          auditEntries: auditMap,
          updatedAt: now,
        },
        { merge: true }
      );
    }

    return { ok: true };
  } catch (error) {
    const info = formatFirestoreError(error, OperationType.WRITE, path);
    return { ok: false, code: info.code, message: info.error };
  }
}

/**
 * Explicitly pushes a set of records to Firestore in a single batch (max 450 ops).
 */
export async function uploadRecordsToFirestore(
  records: Record<string, LineDayRecord>
): Promise<{ ok: boolean; count: number; code?: string; message?: string }> {
  const entries = Object.values(records);
  if (entries.length === 0) return { ok: true, count: 0 };

  try {
    const batch = writeBatch(db);
    const slice = entries.slice(0, 450);
    const now = new Date().toISOString();

    for (const rec of slice) {
      const ref = doc(db, COLLECTION_LINE_INSPECTIONS, rec.id);
      const auditMap: Record<string, unknown> = {};
      (rec.auditEntries || []).forEach((item, idx) => {
        auditMap[String(idx)] = item;
      });
      batch.set(
        ref,
        { ...rec, auditEntries: auditMap, updatedAt: now },
        { merge: true }
      );
    }

    await batch.commit();
    return { ok: true, count: slice.length };
  } catch (error) {
    const info = formatFirestoreError(
      error,
      OperationType.WRITE,
      COLLECTION_LINE_INSPECTIONS
    );
    return { ok: false, count: 0, code: info.code, message: info.error };
  }
}

/**
 * Instant live broadcast across open browser tabs / windows on the same device.
 */
export const LIVE_BROADCAST_CHANNEL_NAME = 'nfl-inspection-live-v1';

export type LiveBroadcastMessage =
  | { type: 'record-update'; record: LineDayRecord; slot?: InspectorSlotId; auditHour?: number }
  | { type: 'custom-lines-update'; customLines: CustomLinesByFloor };

export function postLiveBroadcast(msg: LiveBroadcastMessage): void {
  if (typeof window === 'undefined' || !('BroadcastChannel' in window)) return;
  try {
    const ch = new BroadcastChannel(LIVE_BROADCAST_CHANNEL_NAME);
    ch.postMessage(msg);
    ch.close();
  } catch {
    // Ignore unsupported environments
  }
}
