import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Maximize2, ShieldAlert } from 'lucide-react';
import { ExamEngineView, type ExamEngineFinishPayload } from '../components/ExamEngineView';
import { SUPPORTED_LANGUAGE_CODES } from '../core/languages';
import { classifyRiskLevel, computeIntegrityScore } from '../core/proctoring';
import {
  ENGINE_PROTOCOL_VERSION,
  createEngineMessage,
  isOriginAllowed,
  normalizeEngineTest,
  parseHostMessage,
  validateEngineTest,
  type EngineInitPayload,
  type EngineSubmitPayload,
} from '../core/protocol';
import { calculateTestResult, formatDuration } from '../core/scoring';
import type { Language, MockTest, ProctorEventRecord } from '../types';

export interface EmbedTestHostProps {
  /** Allowed parent origins for postMessage security. Defaults to query param `?parentOrigin=` or `['*']`. */
  allowedParentOrigins?: string[];
  /** Optional pre-loaded session (for direct React usage without postMessage). */
  initialSession?: EngineInitPayload;
  /** Optional callback invoked alongside postMessage when embedded inside a React app. */
  onSubmit?: (payload: EngineSubmitPayload) => void;
}

type HostPhase = 'waiting' | 'ready' | 'running' | 'submitted' | 'error';

function parseOriginsFromQuery(): string[] {
  if (typeof window === 'undefined') return ['*'];
  const params = new URLSearchParams(window.location.search);
  const raw = params.get('parentOrigin');
  if (!raw) return ['*'];
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

function parseAutoStartFromQuery(): boolean {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  return params.get('autoStart') === '1' || params.get('autoStart') === 'true';
}

export const EmbedTestHost: React.FC<EmbedTestHostProps> = ({
  allowedParentOrigins,
  initialSession,
  onSubmit,
}) => {
  const allowedOrigins = useMemo(
    () => allowedParentOrigins ?? parseOriginsFromQuery(),
    [allowedParentOrigins],
  );
  const queryAutoStart = useMemo(() => parseAutoStartFromQuery(), []);

  const [phase, setPhase] = useState<HostPhase>(
    initialSession ? (queryAutoStart || initialSession.requireStartClick === false ? 'running' : 'ready') : 'waiting',
  );
  const [test, setTest] = useState<MockTest | null>(() =>
    initialSession ? normalizeEngineTest(initialSession.test) : null,
  );
  const [session, setSession] = useState<Omit<EngineInitPayload, 'test'> | null>(() =>
    initialSession
      ? {
          candidateName: initialSession.candidateName ?? 'Candidate',
          initialLanguage: initialSession.initialLanguage ?? initialSession.test.languages[0] ?? 'en',
          cameraEnabled: Boolean(initialSession.cameraEnabled),
          userId: initialSession.userId ?? 'embed_user',
          attemptId:
            initialSession.attemptId ??
            `att_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          parentOrigin: initialSession.parentOrigin,
          requireStartClick: initialSession.requireStartClick,
          heartbeatIntervalSec: initialSession.heartbeatIntervalSec ?? 10,
        }
      : null,
  );
  const [controlledLanguage, setControlledLanguage] = useState<string | undefined>(undefined);
  const [forceSubmitSignal, setForceSubmitSignal] = useState(0);
  const [errorInfo, setErrorInfo] = useState<{ message: string; details?: string[] } | null>(null);
  const [submittedPayload, setSubmittedPayload] = useState<EngineSubmitPayload | null>(null);

  const parentOriginRef = useRef<string>(
    initialSession?.parentOrigin ?? (allowedOrigins.length === 1 ? allowedOrigins[0] : '*'),
  );
  const forceSubmittedRef = useRef(false);
  const lastProgressSentAtRef = useRef(0);
  const startedEmittedRef = useRef(false);

  const postToParent = useCallback(
    (msg: ReturnType<typeof createEngineMessage>) => {
      if (typeof window === 'undefined' || window.parent === window) return;
      const targetOrigin = parentOriginRef.current || '*';
      try {
        window.parent.postMessage(msg, targetOrigin);
      } catch {
        // Ignore cross-origin post failures safely
      }
    },
    [],
  );

  // Announce readiness to host iframe parent
  useEffect(() => {
    postToParent(
      createEngineMessage('ENGINE_READY', {
        version: ENGINE_PROTOCOL_VERSION,
        supportedLanguages: SUPPORTED_LANGUAGE_CODES,
      }),
    );
  }, [postToParent]);

  // Emit ENGINE_STARTED once entering running phase
  useEffect(() => {
    if (phase === 'running' && test && session && !startedEmittedRef.current) {
      startedEmittedRef.current = true;
      postToParent(
        createEngineMessage('ENGINE_STARTED', {
          attemptId: session.attemptId ?? '',
          testId: test.id,
          startedAtIso: new Date().toISOString(),
          durationSec: test.durationSec,
        }),
      );
    }
  }, [phase, postToParent, session, test]);

  // Listen for host commands
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      const msg = parseHostMessage(event.data);
      if (!msg) return;

      if (!isOriginAllowed(event.origin, allowedOrigins)) {
        postToParent(
          createEngineMessage('ENGINE_ERROR', {
            code: 'ORIGIN_DENIED',
            message: `Parent origin "${event.origin}" is not in allowedParentOrigins.`,
          }),
        );
        return;
      }

      // Lock outbound target origin to the verified host origin
      if (event.origin && event.origin !== 'null') {
        parentOriginRef.current = event.origin;
      }

      switch (msg.type) {
        case 'ENGINE_PING':
          postToParent(createEngineMessage('ENGINE_PONG', { nonce: msg.payload.nonce }));
          break;

        case 'ENGINE_INIT': {
          const check = validateEngineTest(msg.payload.test);
          if (!check.valid) {
            setErrorInfo({
              message: 'Invalid test payload sent via ENGINE_INIT.',
              details: check.errors,
            });
            setPhase('error');
            postToParent(
              createEngineMessage('ENGINE_ERROR', {
                code: 'INVALID_PAYLOAD',
                message: 'Invalid test payload sent via ENGINE_INIT.',
                details: check.errors,
              }),
            );
            return;
          }

          const normalized = normalizeEngineTest(msg.payload.test);
          const attemptId =
            msg.payload.attemptId ??
            `att_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
          const requireStartClick =
            msg.payload.requireStartClick !== undefined
              ? msg.payload.requireStartClick
              : !queryAutoStart;

          forceSubmittedRef.current = false;
          startedEmittedRef.current = false;
          setErrorInfo(null);
          setSubmittedPayload(null);
          setControlledLanguage(undefined);
          setTest(normalized);
          setSession({
            candidateName: msg.payload.candidateName ?? 'Candidate',
            initialLanguage: msg.payload.initialLanguage ?? normalized.languages[0] ?? 'en',
            cameraEnabled: Boolean(msg.payload.cameraEnabled),
            userId: msg.payload.userId ?? 'embed_user',
            attemptId,
            parentOrigin: msg.payload.parentOrigin,
            requireStartClick,
            heartbeatIntervalSec: msg.payload.heartbeatIntervalSec ?? 10,
          });
          setPhase(requireStartClick ? 'ready' : 'running');
          break;
        }

        case 'ENGINE_SET_LANGUAGE':
          if (msg.payload.language) {
            setControlledLanguage(msg.payload.language);
          }
          break;

        case 'ENGINE_FORCE_SUBMIT':
          forceSubmittedRef.current = true;
          setForceSubmitSignal((n) => n + 1);
          break;
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [allowedOrigins, postToParent, queryAutoStart]);

  const handleEngineEvent = useCallback(
    (event: ProctorEventRecord, strikes: number, integrityScore: number) => {
      if (!test || !session) return;
      postToParent(
        createEngineMessage('ENGINE_VIOLATION', {
          attemptId: session.attemptId ?? event.attemptId,
          testId: test.id,
          event,
          strikes,
          maxStrikes: test.maxViolationsBeforeAutoSubmit,
          integrityScore,
        }),
      );
    },
    [postToParent, session, test],
  );

  const handleEngineProgress = useCallback(
    (progress: {
      attemptId: string;
      remainingSec: number;
      answeredCount: number;
      markedCount: number;
      currentQuestionNumber: number;
      strikes: number;
    }) => {
      if (!test || !session) return;
      const intervalMs = (session.heartbeatIntervalSec ?? 10) * 1000;
      if (intervalMs <= 0) return;
      const now = Date.now();
      if (now - lastProgressSentAtRef.current < intervalMs) return;
      lastProgressSentAtRef.current = now;
      postToParent(
        createEngineMessage('ENGINE_PROGRESS', {
          attemptId: progress.attemptId,
          testId: test.id,
          remainingSec: progress.remainingSec,
          answeredCount: progress.answeredCount,
          markedCount: progress.markedCount,
          totalQuestions: test.questions.length,
          currentQuestionNumber: progress.currentQuestionNumber,
          strikes: progress.strikes,
        }),
      );
    },
    [postToParent, session, test],
  );

  const handleFinish = useCallback(
    (finish: ExamEngineFinishPayload) => {
      if (!test || !session) return;
      const analytics = calculateTestResult(test, finish.answers, finish.timings);
      const integrityScore = computeIntegrityScore(finish.events);
      const finalStatus: EngineSubmitPayload['status'] = forceSubmittedRef.current
        ? 'force_submitted'
        : finish.status;
      const payload: EngineSubmitPayload = {
        attemptId: session.attemptId ?? finish.events[0]?.attemptId ?? `att_${Date.now()}`,
        testId: test.id,
        userId: session.userId ?? 'embed_user',
        candidateName: session.candidateName ?? 'Candidate',
        status: finalStatus,
        language: finish.language,
        answers: finish.answers,
        timings: finish.timings,
        events: finish.events,
        timeTakenSec: finish.timeTakenSec,
        analytics,
        integrityScore,
        riskLevel: classifyRiskLevel(integrityScore),
        submittedAtIso: new Date().toISOString(),
      };
      setSubmittedPayload(payload);
      setPhase('submitted');
      onSubmit?.(payload);
      postToParent(createEngineMessage('ENGINE_SUBMIT', payload));
    },
    [onSubmit, postToParent, session, test],
  );

  if (phase === 'running' && test && session) {
    return (
      <ExamEngineView
        test={test}
        candidateName={session.candidateName ?? 'Candidate'}
        initialLanguage={(session.initialLanguage ?? test.languages[0] ?? 'en') as Language}
        cameraEnabled={Boolean(session.cameraEnabled)}
        userId={session.userId ?? 'embed_user'}
        attemptId={session.attemptId}
        controlledLanguage={controlledLanguage}
        forceSubmitSignal={forceSubmitSignal}
        onEvent={handleEngineEvent}
        onProgress={handleEngineProgress}
        onFinish={handleFinish}
      />
    );
  }

  return (
    <div
      className="min-h-screen w-full bg-[#F6F7F9] text-[#142033] flex items-center justify-center p-6"
      data-testid="engine-embed-shell"
    >
      <div className="max-w-md w-full bg-white border border-[#DFE3EA] rounded-2xl p-6 sm:p-7 shadow-xs space-y-5">
        {phase === 'waiting' && (
          <>
            <div className="space-y-1.5">
              <p className="text-[11px] font-mono uppercase tracking-wider text-[#526075]">
                Embeddable Test Engine · v{ENGINE_PROTOCOL_VERSION}
              </p>
              <h1 className="font-display text-xl font-bold text-[#142033]">
                Ready for session handshake
              </h1>
              <p className="text-sm text-[#526075] leading-relaxed">
                This standalone frame is listening for an{' '}
                <code className="font-mono text-xs bg-[#EEF1F5] px-1.5 py-0.5 rounded">
                  ENGINE_INIT
                </code>{' '}
                message from its host page via{' '}
                <code className="font-mono text-xs bg-[#EEF1F5] px-1.5 py-0.5 rounded">
                  postMessage
                </code>
                .
              </p>
            </div>
            <div className="rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] px-3.5 py-2.5 text-xs font-mono text-[#475569] space-y-1">
              <div>Channel: parikshabench:test-engine</div>
              <div>Allowed origins: {allowedOrigins.join(', ')}</div>
            </div>
          </>
        )}

        {phase === 'ready' && test && session && (
          <>
            <div className="space-y-1.5">
              <p className="text-[11px] font-mono uppercase tracking-wider text-[#526075]">
                {test.code || test.examType}
              </p>
              <h1 className="font-display text-xl font-bold text-[#142033]">{test.title}</h1>
              {test.subtitle && <p className="text-sm text-[#526075]">{test.subtitle}</p>}
            </div>

            <dl className="grid grid-cols-3 gap-3 py-3 border-y border-[#EEF1F5] text-center">
              <div>
                <dt className="text-[11px] text-[#526075]">Duration</dt>
                <dd className="font-mono text-sm font-bold tabular-nums">
                  {formatDuration(test.durationSec)}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] text-[#526075]">Questions</dt>
                <dd className="font-mono text-sm font-bold tabular-nums">
                  {test.questions.length}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] text-[#526075]">Max Strikes</dt>
                <dd className="font-mono text-sm font-bold tabular-nums">
                  {test.maxViolationsBeforeAutoSubmit}
                </dd>
              </div>
            </dl>

            <p className="text-xs text-[#526075]">
              Candidate: <span className="font-semibold text-[#142033]">{session.candidateName}</span>
            </p>

            <button
              type="button"
              onClick={() => {
                document.documentElement.requestFullscreen?.().catch(() => {});
                setPhase('running');
              }}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
            >
              <Maximize2 className="w-4 h-4" />
              Start Exam
            </button>
          </>
        )}

        {phase === 'submitted' && submittedPayload && (
          <>
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-6 h-6 text-[#047857] shrink-0 mt-0.5" />
              <div>
                <h1 className="font-display text-xl font-bold text-[#142033]">Exam Submitted</h1>
                <p className="text-sm text-[#526075] mt-1">
                  Your responses have been sent securely to the host application.
                </p>
              </div>
            </div>
            <dl className="grid grid-cols-2 gap-3 pt-3 border-t border-[#EEF1F5] text-sm">
              <div>
                <dt className="text-xs text-[#526075]">Status</dt>
                <dd className="font-semibold text-[#142033] capitalize">
                  {submittedPayload.status.replace('_', ' ')}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#526075]">Time Taken</dt>
                <dd className="font-mono font-semibold tabular-nums">
                  {formatDuration(submittedPayload.timeTakenSec)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#526075]">Score</dt>
                <dd className="font-mono font-semibold tabular-nums">
                  {submittedPayload.analytics.score} / {submittedPayload.analytics.maxScore}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#526075]">Integrity</dt>
                <dd className="font-mono font-semibold tabular-nums">
                  {submittedPayload.integrityScore}%
                </dd>
              </div>
            </dl>
          </>
        )}

        {phase === 'error' && errorInfo && (
          <>
            <div className="flex items-start gap-3">
              <ShieldAlert className="w-6 h-6 text-[#B91C1C] shrink-0 mt-0.5" />
              <div>
                <h1 className="font-display text-lg font-bold text-[#142033]">
                  Configuration Error
                </h1>
                <p className="text-sm text-[#334155] mt-1">{errorInfo.message}</p>
              </div>
            </div>
            {errorInfo.details && errorInfo.details.length > 0 && (
              <ul className="list-disc pl-5 text-xs text-[#991B1B] space-y-1 font-mono bg-[#FEF2F2] border border-[#FECACA] rounded-lg p-3">
                {errorInfo.details.map((d, i) => (
                  <li key={i}>{d}</li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    </div>
  );
};
