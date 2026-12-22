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
  InspectorSlotId,
  LineDayRecord,
} from '../types/inspection';
import { normalizeLineRecord } from './storage';

export const COLLECTION_LINE_INSPECTIONS = 'line_inspections';

export type LineRecordPatch =
  | { kind: 'sheet'; slot: InspectorSlotId }
  | { kind: 'full' };

/**
 * Subscribes to live Firestore updates for sewing line inspection records.
 * Bounded with limit(250) to stay well within free-tier read budgets.
 */
export function subscribeLineInspections(
  onUpdate: (cloudRecords: Record<string, LineDayRecord>) => void,
  onError: (info: { code?: string; message: string }) => void
): () => void {
  const q = query(collection(db, COLLECTION_LINE_INSPECTIONS), limit(250));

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
 * Conflict-free merge write for a single line record.
 * When `patch.kind === 'sheet'`, only the modified inspector slot under `sheets`
 * is merged so Inspector 1, Inspector 2, and Inspector 3 can work simultaneously
 * on the same sewing line from separate devices without overwriting each other.
 */
export async function syncLineRecordToFirestore(
  record: LineDayRecord,
  patch: LineRecordPatch = { kind: 'full' }
): Promise<{ ok: boolean; code?: string; message?: string }> {
  const path = `${COLLECTION_LINE_INSPECTIONS}/${record.id}`;
  try {
    const docRef = doc(db, COLLECTION_LINE_INSPECTIONS, record.id);

    if (patch.kind === 'sheet') {
      const partialPayload = {
        id: record.id,
        date: record.date,
        floorId: record.floorId,
        line: record.line,
        inspectionType: record.inspectionType,
        inspectorCount: record.inspectorCount,
        sheets: {
          [patch.slot]: record.sheets[patch.slot],
        },
        updatedAt: new Date().toISOString(),
      };
      await setDoc(docRef, partialPayload, { merge: true });
    } else {
      await setDoc(
        docRef,
        {
          ...record,
          updatedAt: new Date().toISOString(),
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
 * Explicitly pushes a set of records to Firestore in a single batch (max 500 ops).
 * Used for explicit "Sync to Cloud" or JSON restore operations.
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
      batch.set(ref, { ...rec, updatedAt: now }, { merge: true });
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
