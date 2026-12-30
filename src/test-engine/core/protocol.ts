import type {
  DetailedResultAnalytics,
  MockTest,
  ProctorEventRecord,
  Question,
  RiskLevel,
  SubjectName,
} from '../types';
import type { SupportedLanguageCode } from './languages';

export const ENGINE_PROTOCOL_CHANNEL = 'parikshabench:test-engine' as const;
export const ENGINE_PROTOCOL_VERSION = '1.0.0' as const;

export interface EngineInitPayload {
  test: MockTest;
  candidateName?: string;
  initialLanguage?: SupportedLanguageCode | string;
  cameraEnabled?: boolean;
  userId?: string;
  attemptId?: string;
  /** Optional explicit parent origin echoed on outbound postMessages (overrides query param). */
  parentOrigin?: string;
  /** Show a minimal launch screen with fullscreen button before starting (default: true). */
  requireStartClick?: boolean;
  /** Progress heartbeat interval in seconds (0 disables). Default: 10s. */
  heartbeatIntervalSec?: number;
}

export interface EngineSubmitPayload {
  attemptId: string;
  testId: string;
  userId: string;
  candidateName: string;
  status: 'completed' | 'auto_terminated' | 'force_submitted';
  language: string;
  answers: Record<string, string | null>;
  timings: Record<string, number>;
  events: ProctorEventRecord[];
  timeTakenSec: number;
  analytics: DetailedResultAnalytics;
  integrityScore: number;
  riskLevel: RiskLevel;
  submittedAtIso: string;
}

export interface EngineProgressPayload {
  attemptId: string;
  testId: string;
  remainingSec: number;
  answeredCount: number;
  markedCount: number;
  totalQuestions: number;
  currentQuestionNumber: number;
  strikes: number;
}

export interface EngineViolationPayload {
  attemptId: string;
  testId: string;
  event: ProctorEventRecord;
  strikes: number;
  maxStrikes: number;
  integrityScore: number;
}

export interface EngineStartedPayload {
  attemptId: string;
  testId: string;
  startedAtIso: string;
  durationSec: number;
}

export interface EngineReadyPayload {
  version: string;
  supportedLanguages: SupportedLanguageCode[];
}

export interface EngineErrorPayload {
  code: 'INVALID_PAYLOAD' | 'ORIGIN_DENIED' | 'RUNTIME_ERROR';
  message: string;
  details?: string[];
}

export interface EngineEnvelope<TType extends string, TPayload> {
  channel: typeof ENGINE_PROTOCOL_CHANNEL;
  version: typeof ENGINE_PROTOCOL_VERSION;
  type: TType;
  payload: TPayload;
}

export type HostToEngineMessage =
  | EngineEnvelope<'ENGINE_INIT', EngineInitPayload>
  | EngineEnvelope<'ENGINE_SET_LANGUAGE', { language: string }>
  | EngineEnvelope<'ENGINE_FORCE_SUBMIT', { reason?: string }>
  | EngineEnvelope<'ENGINE_PING', { nonce?: string }>;

export type EngineToHostMessage =
  | EngineEnvelope<'ENGINE_READY', EngineReadyPayload>
  | EngineEnvelope<'ENGINE_STARTED', EngineStartedPayload>
  | EngineEnvelope<'ENGINE_PROGRESS', EngineProgressPayload>
  | EngineEnvelope<'ENGINE_VIOLATION', EngineViolationPayload>
  | EngineEnvelope<'ENGINE_SUBMIT', EngineSubmitPayload>
  | EngineEnvelope<'ENGINE_ERROR', EngineErrorPayload>
  | EngineEnvelope<'ENGINE_PONG', { nonce?: string }>;

export function createEngineMessage<TType extends EngineToHostMessage['type']>(
  type: TType,
  payload: Extract<EngineToHostMessage, { type: TType }>['payload'],
): Extract<EngineToHostMessage, { type: TType }> {
  return {
    channel: ENGINE_PROTOCOL_CHANNEL,
    version: ENGINE_PROTOCOL_VERSION,
    type,
    payload,
  } as Extract<EngineToHostMessage, { type: TType }>;
}

export function createHostMessage<TType extends HostToEngineMessage['type']>(
  type: TType,
  payload: Extract<HostToEngineMessage, { type: TType }>['payload'],
): Extract<HostToEngineMessage, { type: TType }> {
  return {
    channel: ENGINE_PROTOCOL_CHANNEL,
    version: ENGINE_PROTOCOL_VERSION,
    type,
    payload,
  } as Extract<HostToEngineMessage, { type: TType }>;
}

/**
 * Checks whether an incoming postMessage origin matches the allowed list.
 * Supports:
 * - exact origin: "https://app.example.com"
 * - wildcard subdomain: "https://*.example.com"
 * - open wildcard: "*" (use only for local dev / public sandboxes)
 */
export function isOriginAllowed(origin: string, allowedOrigins: string[]): boolean {
  if (!origin) return false;
  if (allowedOrigins.length === 0) return false;
  for (const ruleRaw of allowedOrigins) {
    const rule = ruleRaw.trim();
    if (!rule) continue;
    if (rule === '*') return true;
    if (rule === origin) return true;
    if (rule.includes('*.')) {
      const escaped = rule
        .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
        .replace('\\*\\.', '(?:[a-zA-Z0-9-]+\\.)+');
      const regex = new RegExp(`^${escaped}$`);
      if (regex.test(origin)) return true;
    }
  }
  return false;
}

export function parseHostMessage(raw: unknown): HostToEngineMessage | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (obj.channel !== ENGINE_PROTOCOL_CHANNEL) return null;
  if (typeof obj.type !== 'string') return null;
  if (!obj.payload || typeof obj.payload !== 'object') {
    if (obj.type === 'ENGINE_FORCE_SUBMIT' || obj.type === 'ENGINE_PING') {
      return {
        channel: ENGINE_PROTOCOL_CHANNEL,
        version: ENGINE_PROTOCOL_VERSION,
        type: obj.type,
        payload: {},
      } as HostToEngineMessage;
    }
    return null;
  }
  const allowedTypes: HostToEngineMessage['type'][] = [
    'ENGINE_INIT',
    'ENGINE_SET_LANGUAGE',
    'ENGINE_FORCE_SUBMIT',
    'ENGINE_PING',
  ];
  if (!allowedTypes.includes(obj.type as HostToEngineMessage['type'])) return null;
  return obj as unknown as HostToEngineMessage;
}

export function parseEngineMessage(raw: unknown): EngineToHostMessage | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (obj.channel !== ENGINE_PROTOCOL_CHANNEL) return null;
  if (typeof obj.type !== 'string') return null;
  const allowedTypes: EngineToHostMessage['type'][] = [
    'ENGINE_READY',
    'ENGINE_STARTED',
    'ENGINE_PROGRESS',
    'ENGINE_VIOLATION',
    'ENGINE_SUBMIT',
    'ENGINE_ERROR',
    'ENGINE_PONG',
  ];
  if (!allowedTypes.includes(obj.type as EngineToHostMessage['type'])) return null;
  if (!obj.payload || typeof obj.payload !== 'object') return null;
  return obj as unknown as EngineToHostMessage;
}

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

function isNonEmptyString(val: unknown): val is string {
  return typeof val === 'string' && val.trim().length > 0;
}

function isValidQuestion(q: unknown, idx: number, errors: string[]): q is Question {
  const prefix = `questions[${idx}]`;
  if (!q || typeof q !== 'object') {
    errors.push(`${prefix} must be an object.`);
    return false;
  }
  const obj = q as Record<string, unknown>;
  if (!isNonEmptyString(obj.id)) errors.push(`${prefix}.id is required.`);
  if (typeof obj.number !== 'number' || !Number.isFinite(obj.number)) {
    errors.push(`${prefix}.number must be a number.`);
  }
  if (!isNonEmptyString(obj.subject)) errors.push(`${prefix}.subject is required.`);
  if (obj.type !== 'MCQ' && obj.type !== 'NUMERICAL') {
    errors.push(`${prefix}.type must be "MCQ" or "NUMERICAL".`);
  }
  if (typeof obj.positiveMarks !== 'number' || obj.positiveMarks <= 0) {
    errors.push(`${prefix}.positiveMarks must be > 0.`);
  }
  if (typeof obj.negativeMarks !== 'number' || obj.negativeMarks < 0) {
    errors.push(`${prefix}.negativeMarks must be >= 0.`);
  }
  if (!obj.text || typeof obj.text !== 'object' || !isNonEmptyString((obj.text as Record<string, unknown>).en)) {
    errors.push(`${prefix}.text.en is required.`);
  }
  if (obj.type === 'MCQ') {
    if (!Array.isArray(obj.options) || obj.options.length < 2) {
      errors.push(`${prefix}.options must contain at least 2 options for MCQ.`);
    }
  }
  if (!isNonEmptyString(obj.correctAnswer)) {
    errors.push(`${prefix}.correctAnswer is required.`);
  }
  return errors.length === 0;
}

/**
 * Validates and normalizes an incoming test payload received over postMessage or JSON API.
 */
export function validateEngineTest(raw: unknown): ValidationResult {
  const errors: string[] = [];
  if (!raw || typeof raw !== 'object') {
    return { valid: false, errors: ['Test payload must be a JSON object.'] };
  }
  const obj = raw as Record<string, unknown>;
  if (!isNonEmptyString(obj.id)) errors.push('test.id is required.');
  if (!isNonEmptyString(obj.title)) errors.push('test.title is required.');
  if (typeof obj.durationSec !== 'number' || !Number.isFinite(obj.durationSec) || obj.durationSec <= 0) {
    errors.push('test.durationSec must be a positive number of seconds.');
  }
  if (!Array.isArray(obj.questions) || obj.questions.length === 0) {
    errors.push('test.questions must be a non-empty array.');
  } else {
    obj.questions.forEach((q, idx) => isValidQuestion(q, idx, errors));
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Fills sensible defaults on a validated test object so minimal external JSON payloads work cleanly.
 */
export function normalizeEngineTest(raw: MockTest): MockTest {
  const derivedSubjects: SubjectName[] = [];
  for (const q of raw.questions) {
    if (!derivedSubjects.includes(q.subject)) derivedSubjects.push(q.subject);
  }
  const maxMarks = raw.questions.reduce((sum, q) => sum + (q.positiveMarks || 4), 0);
  return {
    ...raw,
    subtitle: raw.subtitle ?? '',
    examType: raw.examType ?? 'JEE_MAIN',
    code: raw.code ?? raw.id,
    subjects: Array.isArray(raw.subjects) && raw.subjects.length > 0 ? raw.subjects : derivedSubjects,
    languages: Array.isArray(raw.languages) && raw.languages.length > 0 ? raw.languages : ['en'],
    markingSummary: raw.markingSummary ?? '',
    difficulty: raw.difficulty ?? 'Medium',
    maxViolationsBeforeAutoSubmit:
      typeof raw.maxViolationsBeforeAutoSubmit === 'number' && raw.maxViolationsBeforeAutoSubmit > 0
        ? raw.maxViolationsBeforeAutoSubmit
        : 5,
    description: raw.description ?? '',
    syllabusTags: Array.isArray(raw.syllabusTags) ? raw.syllabusTags : [],
    benchmarkMean: typeof raw.benchmarkMean === 'number' ? raw.benchmarkMean : Math.round(maxMarks * 0.5),
    benchmarkStdDev: typeof raw.benchmarkStdDev === 'number' ? raw.benchmarkStdDev : Math.max(1, Math.round(maxMarks * 0.25)),
    questions: raw.questions.map((q, idx) => ({
      ...q,
      number: q.number || idx + 1,
      topic: q.topic ?? 'General',
      difficulty: q.difficulty ?? 'Medium',
      solution: q.solution ?? { en: '', hi: '', ta: '' },
    })),
  };
}

export interface IframeClientOptions {
  /** Expected origin of the embedded test engine iframe (e.g. "https://engine.yourdomain.com"). */
  engineOrigin: string;
  onReady?: (payload: EngineReadyPayload) => void;
  onStarted?: (payload: EngineStartedPayload) => void;
  onProgress?: (payload: EngineProgressPayload) => void;
  onViolation?: (payload: EngineViolationPayload) => void;
  onSubmit?: (payload: EngineSubmitPayload) => void;
  onError?: (payload: EngineErrorPayload) => void;
}

/**
 * Drop-in host-side client for communicating with an embedded Test Engine iframe.
 * Works in React, Vue, Angular, or plain vanilla JS.
 */
export function createIframeEngineClient(
  iframe: HTMLIFrameElement,
  options: IframeClientOptions,
) {
  const targetOrigin = options.engineOrigin || '*';

  const handleMessage = (event: MessageEvent) => {
    if (options.engineOrigin && options.engineOrigin !== '*' && event.origin !== options.engineOrigin) {
      return;
    }
    if (iframe.contentWindow && event.source !== iframe.contentWindow) {
      return;
    }
    const msg = parseEngineMessage(event.data);
    if (!msg) return;
    switch (msg.type) {
      case 'ENGINE_READY':
        options.onReady?.(msg.payload);
        break;
      case 'ENGINE_STARTED':
        options.onStarted?.(msg.payload);
        break;
      case 'ENGINE_PROGRESS':
        options.onProgress?.(msg.payload);
        break;
      case 'ENGINE_VIOLATION':
        options.onViolation?.(msg.payload);
        break;
      case 'ENGINE_SUBMIT':
        options.onSubmit?.(msg.payload);
        break;
      case 'ENGINE_ERROR':
        options.onError?.(msg.payload);
        break;
      case 'ENGINE_PONG':
        break;
    }
  };

  window.addEventListener('message', handleMessage);

  const post = (msg: HostToEngineMessage) => {
    iframe.contentWindow?.postMessage(msg, targetOrigin);
  };

  return {
    init: (payload: EngineInitPayload) => post(createHostMessage('ENGINE_INIT', payload)),
    setLanguage: (language: string) => post(createHostMessage('ENGINE_SET_LANGUAGE', { language })),
    forceSubmit: (reason?: string) => post(createHostMessage('ENGINE_FORCE_SUBMIT', { reason })),
    ping: (nonce?: string) => post(createHostMessage('ENGINE_PING', { nonce })),
    destroy: () => window.removeEventListener('message', handleMessage),
  };
}
