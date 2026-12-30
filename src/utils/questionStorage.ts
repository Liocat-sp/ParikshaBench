import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Timestamp,
} from 'firebase/firestore';
import { auth, db } from '../firebase';
import type { DiagramSpec, Question } from '../types/exam';
import { OperationType, handleFirestoreError } from './firestoreErrors';
import { SUPPORTED_LANGUAGE_CODES } from './languages';
import type { CustomQuestionRecord } from './questionBuilder';

const STORAGE_KEY = 'parikshabench_custom_questions_v1';

function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return cleaned || 'cq_0';
}

function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefined(v);
      }
    }
    return out as T;
  }
  return value;
}

export function loadLocalCustomQuestions(): CustomQuestionRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalCustomQuestion(record: CustomQuestionRecord): void {
  const rest = loadLocalCustomQuestions().filter((r) => r.questionId !== record.questionId);
  const next = [record, ...rest].slice(0, 100);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore quota errors
  }
}

export function deleteLocalCustomQuestion(questionId: string): void {
  const next = loadLocalCustomQuestions().filter((r) => r.questionId !== questionId);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore quota errors
  }
}

function clampLocalizedMap(
  input: Record<string, string | undefined>,
  maxLen: number,
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const code of SUPPORTED_LANGUAGE_CODES) {
    const val = input[code];
    if (code === 'en' || code === 'hi' || code === 'ta') {
      out[code] = (val ?? '').slice(0, maxLen);
    } else if (typeof val === 'string' && val.trim().length > 0) {
      out[code] = val.slice(0, maxLen);
    }
  }
  return out;
}

function toFirestorePayload(record: CustomQuestionRecord, userId: string) {
  const q = record.question;
  const diagramMap = q.diagram
    ? (stripUndefined(q.diagram) as unknown as Record<string, unknown>)
    : {};
  return {
    questionId: sanitizeId(record.questionId),
    userId: sanitizeId(userId),
    testId: sanitizeId(record.testId),
    subject: q.subject,
    topic: q.topic.slice(0, 80),
    difficulty: q.difficulty,
    type: q.type,
    positiveMarks: Math.max(1, Math.min(20, Number(q.positiveMarks) || 4)),
    negativeMarks: Math.max(0, Math.min(10, Number(q.negativeMarks) || 0)),
    text: clampLocalizedMap(q.text, 1500),
    options:
      q.type === 'MCQ' && q.options
        ? q.options.slice(0, 4).map((o) => ({
            id: o.id,
            text: clampLocalizedMap(o.text, 500),
          }))
        : [],
    correctAnswer: q.correctAnswer.slice(0, 40),
    numericTolerance: Math.max(0, Math.min(100, Number(q.numericTolerance ?? 0.01))),
    solution: clampLocalizedMap(q.solution, 1500),
    hasDiagram: Boolean(q.diagram),
    diagram: diagramMap,
  };
}

export async function persistCustomQuestionToCloud(
  record: CustomQuestionRecord,
  isUpdate: boolean,
): Promise<boolean> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    saveLocalCustomQuestion({ ...record, source: 'local' });
    return false;
  }

  const questionId = sanitizeId(record.questionId);
  const path = `custom_questions/${questionId}`;
  const payload = toFirestorePayload(record, user.uid);

  try {
    if (isUpdate) {
      const { questionId: _qid, userId: _uid, ...mutableFields } = payload;
      await updateDoc(doc(db, 'custom_questions', questionId), {
        ...mutableFields,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'custom_questions', questionId), {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    saveLocalCustomQuestion({ ...record, userId: sanitizeId(user.uid), source: 'cloud' });
    return true;
  } catch (err) {
    saveLocalCustomQuestion({ ...record, source: 'local' });
    handleFirestoreError(err, isUpdate ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteCustomQuestionFromCloud(questionId: string): Promise<void> {
  deleteLocalCustomQuestion(questionId);
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return;

  const safeId = sanitizeId(questionId);
  const path = `custom_questions/${safeId}`;
  try {
    await deleteDoc(doc(db, 'custom_questions', safeId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function fetchCloudCustomQuestions(isAdmin: boolean): Promise<CustomQuestionRecord[]> {
  const user = auth.currentUser;
  if (!user) return [];

  const path = 'custom_questions';
  try {
    const q = isAdmin
      ? query(collection(db, path), limit(50))
      : query(collection(db, path), where('userId', '==', user.uid), limit(50));

    const snap = await getDocs(q);
    return snap.docs
      .map((docSnap) => {
        const d = docSnap.data();
        const createdTs = d.createdAt as Timestamp | undefined;
        const updatedTs = d.updatedAt as Timestamp | undefined;
        const question: Question = {
          id: d.questionId,
          number: 1,
          subject: d.subject,
          topic: d.topic,
          difficulty: d.difficulty,
          type: d.type,
          positiveMarks: d.positiveMarks,
          negativeMarks: d.negativeMarks,
          text: d.text,
          ...(d.hasDiagram && d.diagram && Object.keys(d.diagram).length > 0
            ? { diagram: d.diagram as DiagramSpec }
            : {}),
          ...(d.type === 'MCQ' ? { options: d.options } : {}),
          correctAnswer: d.correctAnswer,
          ...(d.type === 'NUMERICAL' ? { numericTolerance: d.numericTolerance } : {}),
          solution: d.solution,
        };
        return {
          questionId: d.questionId,
          userId: d.userId,
          testId: d.testId,
          question,
          createdAtIso: createdTs?.toDate ? createdTs.toDate().toISOString() : new Date().toISOString(),
          updatedAtIso: updatedTs?.toDate ? updatedTs.toDate().toISOString() : new Date().toISOString(),
          source: 'cloud' as const,
        };
      })
      .sort((a, b) => b.updatedAtIso.localeCompare(a.updatedAtIso));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}
