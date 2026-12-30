import type { MockTest, ProctorEventRecord, QuestionStatus } from '../types';
import { calculateTestResult } from './scoring';
import { classifyRiskLevel, computeIntegrityScore } from './proctoring';
import type { EngineSubmitPayload } from './protocol';

export interface HeadlessEngineState {
  attemptId: string;
  userId: string;
  candidateName: string;
  language: string;
  currentIdx: number;
  remainingSec: number;
  answers: Record<string, string | null>;
  statuses: Record<string, QuestionStatus>;
  timings: Record<string, number>;
  events: ProctorEventRecord[];
  finished: boolean;
}

export function createInitialEngineState(params: {
  test: MockTest;
  candidateName?: string;
  userId?: string;
  initialLanguage?: string;
  attemptId?: string;
}): HeadlessEngineState {
  const { test } = params;
  const answers: Record<string, string | null> = {};
  const statuses: Record<string, QuestionStatus> = {};
  test.questions.forEach((q, idx) => {
    answers[q.id] = null;
    statuses[q.id] = idx === 0 ? 'not_answered' : 'not_visited';
  });
  return {
    attemptId: params.attemptId ?? `att_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    userId: params.userId ?? 'guest_local',
    candidateName: params.candidateName ?? 'Candidate',
    language: params.initialLanguage ?? test.languages[0] ?? 'en',
    currentIdx: 0,
    remainingSec: Math.max(1, Math.floor(test.durationSec)),
    answers,
    statuses,
    timings: {},
    events: [],
    finished: false,
  };
}

export function navigateState(
  state: HeadlessEngineState,
  test: MockTest,
  targetIdx: number,
): HeadlessEngineState {
  if (state.finished || targetIdx < 0 || targetIdx >= test.questions.length) return state;
  const targetQ = test.questions[targetIdx];
  return {
    ...state,
    currentIdx: targetIdx,
    statuses: {
      ...state.statuses,
      [targetQ.id]: state.statuses[targetQ.id] === 'not_visited' ? 'not_answered' : state.statuses[targetQ.id],
    },
  };
}

export function saveAnswerState(
  state: HeadlessEngineState,
  questionId: string,
  value: string | null,
  markForReview = false,
): HeadlessEngineState {
  if (state.finished) return state;
  const normalized = value && value.trim() !== '' ? value.trim() : null;
  const status: QuestionStatus = markForReview
    ? normalized
      ? 'answered_marked'
      : 'marked'
    : normalized
      ? 'answered'
      : 'not_answered';
  return {
    ...state,
    answers: { ...state.answers, [questionId]: normalized },
    statuses: { ...state.statuses, [questionId]: status },
  };
}

export function clearAnswerState(
  state: HeadlessEngineState,
  questionId: string,
): HeadlessEngineState {
  if (state.finished) return state;
  return {
    ...state,
    answers: { ...state.answers, [questionId]: null },
    statuses: { ...state.statuses, [questionId]: 'not_answered' },
  };
}

export function tickTimerState(state: HeadlessEngineState, test: MockTest): HeadlessEngineState {
  if (state.finished) return state;
  const qId = test.questions[state.currentIdx]?.id;
  const nextRemaining = Math.max(0, state.remainingSec - 1);
  return {
    ...state,
    remainingSec: nextRemaining,
    timings: qId ? { ...state.timings, [qId]: (state.timings[qId] ?? 0) + 1 } : state.timings,
  };
}

export function countPaletteStatuses(statuses: Record<string, QuestionStatus>) {
  const counts = { not_visited: 0, not_answered: 0, answered: 0, marked: 0, answered_marked: 0 };
  Object.values(statuses).forEach((st) => {
    counts[st] += 1;
  });
  return counts;
}

export function buildSubmitPayload(
  state: HeadlessEngineState,
  test: MockTest,
  status: EngineSubmitPayload['status'],
  finalEvents?: ProctorEventRecord[],
): EngineSubmitPayload {
  const events = finalEvents ?? state.events;
  const analytics = calculateTestResult(test, state.answers, state.timings);
  const integrityScore = computeIntegrityScore(events);
  const timeTakenSec = Math.max(1, test.durationSec - state.remainingSec);
  return {
    attemptId: state.attemptId,
    testId: test.id,
    userId: state.userId,
    candidateName: state.candidateName,
    status,
    language: state.language,
    answers: { ...state.answers },
    timings: { ...state.timings },
    events: [...events],
    timeTakenSec,
    analytics,
    integrityScore,
    riskLevel: classifyRiskLevel(integrityScore),
    submittedAtIso: new Date().toISOString(),
  };
}
