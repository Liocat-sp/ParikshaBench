import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import { auth, db } from '../firebase';
import type { AttemptRecord, Language, ProctorEventRecord, ReviewStatus } from '../types/exam';
import { OperationType, handleFirestoreError } from './firestoreErrors';

const LOCAL_STORAGE_KEY = 'parikshabench_attempts_v1';

function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return cleaned || 'id_0';
}

export function loadLocalAttempts(): AttemptRecord[] {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalAttempt(attempt: AttemptRecord): void {
  const existing = loadLocalAttempts().filter((a) => a.attemptId !== attempt.attemptId);
  const next = [attempt, ...existing].slice(0, 40);
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota issues
  }
}

export function updateLocalAttemptReview(
  attemptId: string,
  reviewStatus: ReviewStatus,
  reviewerNote: string,
): void {
  const next = loadLocalAttempts().map((a) =>
    a.attemptId === attemptId ? { ...a, reviewStatus, reviewerNote } : a,
  );
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota issues
  }
}

export async function ensureUserProfile(
  uid: string,
  displayName: string,
  email: string,
  preferredLanguage: Language,
): Promise<void> {
  if (!auth.currentUser) return;
  const path = `users/${uid}`;
  try {
    await setDoc(
      doc(db, 'users', sanitizeId(uid)),
      {
        uid: sanitizeId(uid),
        displayName: (displayName || 'Aspirant').slice(0, 120),
        email: (email || 'unknown@example.com').slice(0, 200),
        targetExam: 'BOTH',
        preferredLanguage,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
      { merge: false },
    );
  } catch (err) {
    // Profile likely already exists (update requires different field allowlist) — update non-immutable fields safely
    try {
      await updateDoc(doc(db, 'users', sanitizeId(uid)), {
        displayName: (displayName || 'Aspirant').slice(0, 120),
        preferredLanguage,
        updatedAt: serverTimestamp(),
      });
    } catch {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  }
}

export async function persistAttemptToCloud(attempt: AttemptRecord): Promise<boolean> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    saveLocalAttempt({ ...attempt, source: 'local' });
    return false;
  }

  const attemptId = sanitizeId(attempt.attemptId);
  const userId = sanitizeId(user.uid);
  const path = `attempts/${attemptId}`;

  try {
    const batch = writeBatch(db);
    const attemptRef = doc(db, 'attempts', attemptId);
    batch.set(attemptRef, {
      attemptId,
      userId,
      candidateName: (attempt.candidateName || 'Candidate').slice(0, 120),
      testId: sanitizeId(attempt.testId),
      testTitle: attempt.testTitle.slice(0, 160),
      examType: attempt.examType,
      language: attempt.language,
      status: attempt.status,
      score: Number(attempt.score),
      maxScore: Math.max(1, Number(attempt.maxScore)),
      correctCount: Math.max(0, Number(attempt.correctCount)),
      incorrectCount: Math.max(0, Number(attempt.incorrectCount)),
      unattemptedCount: Math.max(0, Number(attempt.unattemptedCount)),
      accuracy: Math.max(0, Math.min(100, Number(attempt.accuracy))),
      timeTakenSec: Math.max(0, Number(attempt.timeTakenSec)),
      totalDurationSec: Math.max(60, Number(attempt.totalDurationSec)),
      integrityScore: Math.max(0, Math.min(100, Number(attempt.integrityScore))),
      riskLevel: attempt.riskLevel,
      violationCount: Math.max(0, Number(attempt.violationCount)),
      reviewStatus: 'pending',
      reviewerNote: '',
      answers: attempt.answers,
      timings: attempt.timings,
      violationSummary: attempt.violationSummary,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const boundedEvents = attempt.events.slice(0, 40);
    for (const ev of boundedEvents) {
      const eventId = sanitizeId(ev.eventId);
      const evRef = doc(db, 'attempts', attemptId, 'events', eventId);
      batch.set(evRef, {
        eventId,
        attemptId,
        userId,
        type: ev.type,
        severity: ev.severity,
        questionNumber: Math.max(0, Math.min(300, Math.round(ev.questionNumber))),
        elapsedSec: Math.max(0, Math.round(ev.elapsedSec)),
        durationAwaySec: Math.max(0, Math.round(ev.durationAwaySec)),
        detail: ev.detail.slice(0, 240),
        createdAt: serverTimestamp(),
      });
    }

    await batch.commit();
    saveLocalAttempt({ ...attempt, userId, source: 'cloud' });
    return true;
  } catch (error) {
    saveLocalAttempt({ ...attempt, source: 'local' });
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchCloudAttempts(isAdmin: boolean): Promise<AttemptRecord[]> {
  const user = auth.currentUser;
  if (!user) return [];

  const path = 'attempts';
  try {
    const q = isAdmin
      ? query(collection(db, path), limit(50))
      : query(collection(db, path), where('userId', '==', user.uid), limit(50));

    const snap = await getDocs(q);
    const results: AttemptRecord[] = [];
    for (const docSnap of snap.docs) {
      const data = docSnap.data();
      const ts = data.createdAt as Timestamp | undefined;
      results.push({
        attemptId: data.attemptId,
        userId: data.userId,
        candidateName: data.candidateName,
        testId: data.testId,
        testTitle: data.testTitle,
        examType: data.examType,
        language: data.language,
        status: data.status,
        score: data.score,
        maxScore: data.maxScore,
        correctCount: data.correctCount,
        incorrectCount: data.incorrectCount,
        unattemptedCount: data.unattemptedCount,
        accuracy: data.accuracy,
        timeTakenSec: data.timeTakenSec,
        totalDurationSec: data.totalDurationSec,
        integrityScore: data.integrityScore,
        riskLevel: data.riskLevel,
        violationCount: data.violationCount,
        reviewStatus: data.reviewStatus,
        reviewerNote: data.reviewerNote ?? '',
        answers: data.answers ?? {},
        timings: data.timings ?? {},
        violationSummary: data.violationSummary ?? {},
        events: [],
        createdAtIso: ts?.toDate ? ts.toDate().toISOString() : new Date().toISOString(),
        source: 'cloud',
      });
    }
    return results.sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAttemptEvents(attemptId: string, isAdmin: boolean): Promise<ProctorEventRecord[]> {
  const user = auth.currentUser;
  if (!user) return [];
  const safeId = sanitizeId(attemptId);
  const path = `attempts/${safeId}/events`;
  try {
    const q = isAdmin
      ? query(collection(db, path), limit(50))
      : query(collection(db, path), where('userId', '==', user.uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        const ts = data.createdAt as Timestamp | undefined;
        return {
          eventId: data.eventId,
          attemptId: data.attemptId,
          userId: data.userId,
          type: data.type,
          severity: data.severity,
          questionNumber: data.questionNumber,
          elapsedSec: data.elapsedSec,
          durationAwaySec: data.durationAwaySec,
          detail: data.detail,
          timestampIso: ts?.toDate ? ts.toDate().toISOString() : new Date().toISOString(),
        };
      })
      .sort((a, b) => a.elapsedSec - b.elapsedSec);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateCloudAttemptReview(
  attemptId: string,
  reviewStatus: ReviewStatus,
  reviewerNote: string,
): Promise<void> {
  const safeId = sanitizeId(attemptId);
  const path = `attempts/${safeId}`;
  try {
    await updateDoc(doc(db, 'attempts', safeId), {
      reviewStatus,
      reviewerNote: reviewerNote.slice(0, 500),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
