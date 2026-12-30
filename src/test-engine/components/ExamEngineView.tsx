import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Clock,
  Globe2,
  Maximize2,
  ShieldAlert,
  Menu,
  X,
} from 'lucide-react';
import {
  getLanguageDisplayLabel,
  getLanguageMeta,
  resolveLocalizedValue,
} from '../core/languages';
import type {
  Language,
  MockTest,
  ProctorEventRecord,
  QuestionStatus,
  SubjectName,
  ViolationType,
} from '../types';
import { formatDuration } from '../core/scoring';
import {
  VIOLATION_META,
  computeIntegrityScore,
  countStrikes,
  shouldAutoTerminate,
} from '../core/proctoring';
import { DiagramRenderer } from './DiagramRenderer';
import { MathText } from './MathText';

export interface ExamEngineFinishPayload {
  status: 'completed' | 'auto_terminated';
  language: Language;
  answers: Record<string, string | null>;
  timings: Record<string, number>;
  events: ProctorEventRecord[];
  timeTakenSec: number;
}

export interface ExamEngineViewProps {
  test: MockTest;
  candidateName: string;
  initialLanguage: Language;
  cameraEnabled: boolean;
  userId: string;
  onFinish: (payload: ExamEngineFinishPayload) => void;
  /** Optional externally assigned attempt ID (used by iframe host integrations). */
  attemptId?: string;
  /** Optional controlled language push from host via postMessage. */
  controlledLanguage?: string;
  /** Increment to force-submit the running exam from a host/iframe command. */
  forceSubmitSignal?: number;
  /** Optional live proctoring event stream callback. */
  onEvent?: (event: ProctorEventRecord, strikes: number, integrityScore: number) => void;
  /** Optional periodic progress callback (fired on question/answer/timer updates). */
  onProgress?: (progress: {
    attemptId: string;
    remainingSec: number;
    answeredCount: number;
    markedCount: number;
    currentQuestionNumber: number;
    strikes: number;
  }) => void;
}

export const ExamEngineView: React.FC<ExamEngineViewProps> = ({
  test,
  candidateName,
  initialLanguage,
  cameraEnabled,
  userId,
  onFinish,
  attemptId,
  controlledLanguage,
  forceSubmitSignal,
  onEvent,
  onProgress,
}) => {
  const [language, setLanguage] = useState<string>(initialLanguage);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [remainingSec, setRemainingSec] = useState(test.durationSec);
  const [answers, setAnswers] = useState<Record<string, string | null>>(() => {
    const init: Record<string, string | null> = {};
    test.questions.forEach((q) => (init[q.id] = null));
    return init;
  });
  const [draftNumeric, setDraftNumeric] = useState('');
  const [statuses, setStatuses] = useState<Record<string, QuestionStatus>>(() => {
    const init: Record<string, QuestionStatus> = {};
    test.questions.forEach((q, idx) => (init[q.id] = idx === 0 ? 'not_answered' : 'not_visited'));
    return init;
  });
  const [timings, setTimings] = useState<Record<string, number>>({});
  const [events, setEvents] = useState<ProctorEventRecord[]>([]);
  const [activeWarning, setActiveWarning] = useState<{
    title: string;
    detail: string;
    isFullscreenPrompt: boolean;
  } | null>(null);
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [mobilePaletteOpen, setMobilePaletteOpen] = useState(false);

  const attemptIdRef = useRef(
    attemptId || `att_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
  );
  const currentIdxRef = useRef(currentIdx);
  const remainingRef = useRef(remainingSec);
  const answersRef = useRef(answers);
  const timingsRef = useRef(timings);
  const eventsRef = useRef(events);
  const finishedRef = useRef(false);
  const hiddenAtRef = useRef<number | null>(null);
  const lastActivityRef = useRef(Date.now());
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    currentIdxRef.current = currentIdx;
  }, [currentIdx]);
  useEffect(() => {
    remainingRef.current = remainingSec;
  }, [remainingSec]);
  useEffect(() => {
    answersRef.current = answers;
  }, [answers]);
  useEffect(() => {
    timingsRef.current = timings;
  }, [timings]);
  useEffect(() => {
    eventsRef.current = events;
  }, [events]);

  const currentQuestion = test.questions[currentIdx];

  useEffect(() => {
    if (currentQuestion.type === 'NUMERICAL') {
      setDraftNumeric(answers[currentQuestion.id] ?? '');
    }
  }, [currentQuestion.id, currentQuestion.type, answers]);

  const finalizeExam = useCallback(
    (status: 'completed' | 'auto_terminated', finalEvents?: ProctorEventRecord[]) => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      }
      const timeTakenSec = Math.max(1, test.durationSec - remainingRef.current);
      onFinish({
        status,
        language: language as Language,
        answers: answersRef.current,
        timings: timingsRef.current,
        events: finalEvents ?? eventsRef.current,
        timeTakenSec,
      });
    },
    [language, onFinish, test.durationSec],
  );

  // Sync language when pushed externally by an iframe host
  useEffect(() => {
    if (controlledLanguage && controlledLanguage !== language) {
      setLanguage(controlledLanguage);
    }
  }, [controlledLanguage, language]);

  // Honor host force-submit commands cleanly
  const lastForceSignalRef = useRef(forceSubmitSignal ?? 0);
  useEffect(() => {
    if (
      typeof forceSubmitSignal === 'number' &&
      forceSubmitSignal > lastForceSignalRef.current
    ) {
      lastForceSignalRef.current = forceSubmitSignal;
      finalizeExam('completed');
    }
  }, [finalizeExam, forceSubmitSignal]);

  const recordViolation = useCallback(
    (type: ViolationType, detail: string, durationAwaySec = 0, showModal = true) => {
      if (finishedRef.current) return;
      const meta = VIOLATION_META[type];
      const elapsedSec = Math.max(0, test.durationSec - remainingRef.current);
      const ev: ProctorEventRecord = {
        eventId: `ev_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        attemptId: attemptIdRef.current,
        userId,
        type,
        severity: meta.severity,
        questionNumber: test.questions[currentIdxRef.current]?.number ?? 1,
        elapsedSec,
        durationAwaySec,
        detail,
        timestampIso: new Date().toISOString(),
      };
      const nextEvents = [...eventsRef.current, ev];
      eventsRef.current = nextEvents;
      setEvents(nextEvents);
      onEvent?.(ev, countStrikes(nextEvents), computeIntegrityScore(nextEvents));

      if (shouldAutoTerminate(nextEvents, test.maxViolationsBeforeAutoSubmit)) {
        const termEv: ProctorEventRecord = {
          eventId: `ev_term_${Date.now()}`,
          attemptId: attemptIdRef.current,
          userId,
          type: 'AUTO_TERMINATED',
          severity: 'critical',
          questionNumber: ev.questionNumber,
          elapsedSec,
          durationAwaySec: 0,
          detail: `Exceeded maximum strike threshold (${test.maxViolationsBeforeAutoSubmit}). Exam auto-submitted.`,
          timestampIso: new Date().toISOString(),
        };
        finalizeExam('auto_terminated', [...nextEvents, termEv]);
        return;
      }

      if (showModal) {
        setActiveWarning({
          title: meta.label,
          detail,
          isFullscreenPrompt: type === 'FULLSCREEN_EXIT',
        });
      }
    },
    [finalizeExam, onEvent, test.durationSec, test.maxViolationsBeforeAutoSubmit, test.questions, userId],
  );

  // Countdown + per-question timer
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (finishedRef.current) return;
      setRemainingSec((prev) => {
        if (prev <= 1) {
          finalizeExam('completed');
          return 0;
        }
        return prev - 1;
      });
      const qId = test.questions[currentIdxRef.current]?.id;
      if (qId) {
        setTimings((prev) => ({ ...prev, [qId]: (prev[qId] ?? 0) + 1 }));
      }
      // Check inactivity (>90s)
      if (Date.now() - lastActivityRef.current > 90000) {
        lastActivityRef.current = Date.now();
        recordViolation('IDLE_ANOMALY', 'No mouse or keyboard interaction for 90 seconds.', 90, false);
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [finalizeExam, recordViolation, test.questions]);

  // Strict Anti-Cheating Listeners
  useEffect(() => {
    const markActivity = () => {
      lastActivityRef.current = Date.now();
    };

    const handleVisibility = () => {
      if (document.hidden) {
        hiddenAtRef.current = Date.now();
      } else if (hiddenAtRef.current !== null) {
        const away = Math.max(1, Math.round((Date.now() - hiddenAtRef.current) / 1000));
        hiddenAtRef.current = null;
        recordViolation(
          'TAB_SWITCH',
          `Switched away from the exam tab for ${away} second${away === 1 ? '' : 's'}.`,
          away,
        );
      }
    };

    const handleBlur = () => {
      // Only log blur if document isn't already hidden (visibilitychange handles tab switches)
      if (!document.hidden && !finishedRef.current) {
        recordViolation('WINDOW_BLUR', 'Exam window lost keyboard/display focus.', 2, false);
      }
    };

    const handleFullscreen = () => {
      if (!document.fullscreenElement && !finishedRef.current) {
        recordViolation(
          'FULLSCREEN_EXIT',
          'You exited fullscreen mode. Please re-enter fullscreen to continue safely.',
          0,
        );
      }
    };

    const handleCopy = (e: ClipboardEvent) => {
      e.preventDefault();
      recordViolation('COPY_ATTEMPT', `Clipboard ${e.type} attempt was blocked and recorded.`);
    };

    const handleContextMenu = (e: MouseEvent) => {
      e.preventDefault();
      recordViolation('CONTEXT_MENU', 'Right-click context menu is disabled during the exam.', 0, false);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      markActivity();
      const ctrl = e.ctrlKey || e.metaKey;
      const blockedCombo =
        e.key === 'F12' ||
        e.key === 'PrintScreen' ||
        (ctrl && ['c', 'v', 'x', 'u', 'p', 's'].includes(e.key.toLowerCase())) ||
        (ctrl && e.shiftKey && ['i', 'j', 'c'].includes(e.key.toLowerCase()));

      if (blockedCombo) {
        e.preventDefault();
        recordViolation(
          'SHORTCUT_BLOCKED',
          `Restricted shortcut (${ctrl ? 'Ctrl+' : ''}${e.shiftKey ? 'Shift+' : ''}${e.key}) was blocked.`,
        );
      }
    };

    window.addEventListener('mousemove', markActivity, { passive: true });
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('blur', handleBlur);
    document.addEventListener('visibilitychange', handleVisibility);
    document.addEventListener('fullscreenchange', handleFullscreen);
    document.addEventListener('copy', handleCopy);
    document.addEventListener('cut', handleCopy);
    document.addEventListener('paste', handleCopy);
    document.addEventListener('contextmenu', handleContextMenu);

    return () => {
      window.removeEventListener('mousemove', markActivity);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('blur', handleBlur);
      document.removeEventListener('visibilitychange', handleVisibility);
      document.removeEventListener('fullscreenchange', handleFullscreen);
      document.removeEventListener('copy', handleCopy);
      document.removeEventListener('cut', handleCopy);
      document.removeEventListener('paste', handleCopy);
      document.removeEventListener('contextmenu', handleContextMenu);
    };
  }, [recordViolation]);

  // Optional live camera monitor preview
  useEffect(() => {
    if (!cameraEnabled) return;
    let activeStream: MediaStream | null = null;
    navigator.mediaDevices
      ?.getUserMedia({ video: true, audio: false })
      .then((stream) => {
        activeStream = stream;
        if (videoRef.current) videoRef.current.srcObject = stream;
      })
      .catch(() => {
        recordViolation('CAMERA_LOST', 'Webcam feed became unavailable during exam.', 0, false);
      });
    return () => {
      activeStream?.getTracks().forEach((t) => t.stop());
    };
  }, [cameraEnabled, recordViolation]);

  const navigateTo = (targetIdx: number) => {
    if (targetIdx < 0 || targetIdx >= test.questions.length) return;
    setCurrentIdx(targetIdx);
    const targetQ = test.questions[targetIdx];
    setStatuses((prev) => ({
      ...prev,
      [targetQ.id]: prev[targetQ.id] === 'not_visited' ? 'not_answered' : prev[targetQ.id],
    }));
    setMobilePaletteOpen(false);
  };

  const selectOption = (optionId: string) => {
    setAnswers((prev) => ({ ...prev, [currentQuestion.id]: optionId }));
  };

  const handleSaveAndNext = () => {
    const val =
      currentQuestion.type === 'NUMERICAL'
        ? draftNumeric.trim() || null
        : answers[currentQuestion.id];
    setAnswers((prev) => ({ ...prev, [currentQuestion.id]: val }));
    setStatuses((prev) => ({
      ...prev,
      [currentQuestion.id]: val ? 'answered' : 'not_answered',
    }));
    if (currentIdx < test.questions.length - 1) navigateTo(currentIdx + 1);
  };

  const handleSaveAndMark = () => {
    const val =
      currentQuestion.type === 'NUMERICAL'
        ? draftNumeric.trim() || null
        : answers[currentQuestion.id];
    setAnswers((prev) => ({ ...prev, [currentQuestion.id]: val }));
    setStatuses((prev) => ({
      ...prev,
      [currentQuestion.id]: val ? 'answered_marked' : 'marked',
    }));
    if (currentIdx < test.questions.length - 1) navigateTo(currentIdx + 1);
  };

  const handleMarkAndNext = () => {
    const val =
      currentQuestion.type === 'NUMERICAL'
        ? draftNumeric.trim() || null
        : answers[currentQuestion.id];
    setStatuses((prev) => ({
      ...prev,
      [currentQuestion.id]: val ? 'answered_marked' : 'marked',
    }));
    if (currentIdx < test.questions.length - 1) navigateTo(currentIdx + 1);
  };

  const handleClear = () => {
    setAnswers((prev) => ({ ...prev, [currentQuestion.id]: null }));
    setDraftNumeric('');
    setStatuses((prev) => ({ ...prev, [currentQuestion.id]: 'not_answered' }));
  };

  const paletteCounts = useMemo(() => {
    const counts = { not_visited: 0, not_answered: 0, answered: 0, marked: 0, answered_marked: 0 };
    Object.values(statuses).forEach((st) => {
      counts[st] += 1;
    });
    return counts;
  }, [statuses]);

  const activeSubject: SubjectName = currentQuestion.subject;
  const isRtl = Boolean(getLanguageMeta(language).rtl);
  const strikes = countStrikes(events);
  const integrityScore = computeIntegrityScore(events);
  const timerUrgency = remainingSec <= 120 ? 'danger' : remainingSec <= 300 ? 'warn' : 'normal';

  useEffect(() => {
    if (!onProgress || finishedRef.current) return;
    onProgress({
      attemptId: attemptIdRef.current,
      remainingSec,
      answeredCount: paletteCounts.answered + paletteCounts.answered_marked,
      markedCount: paletteCounts.marked + paletteCounts.answered_marked,
      currentQuestionNumber: currentQuestion.number,
      strikes,
    });
  }, [
    currentQuestion.number,
    onProgress,
    paletteCounts.answered,
    paletteCounts.answered_marked,
    paletteCounts.marked,
    remainingSec,
    strikes,
  ]);

  const getPaletteStyle = (status: QuestionStatus, isCurrent: boolean) => {
    const ring = isCurrent ? 'ring-2 ring-offset-1 ring-[#1D4ED8]' : '';
    switch (status) {
      case 'answered':
        return `rounded-t-lg border border-[#047857] bg-[#D1FAE5] text-[#065F46] ${ring}`;
      case 'not_answered':
        return `rounded-b-lg border border-[#B91C1C] bg-[#FEE2E2] text-[#991B1B] ${ring}`;
      case 'marked':
        return `rounded-full border border-[#6D28D9] bg-[#EDE9FE] text-[#5B21B6] ${ring}`;
      case 'answered_marked':
        return `rounded-full border-2 border-[#047857] bg-[#6D28D9] text-white ${ring}`;
      default:
        return `rounded border border-[#CBD5E1] bg-[#F1F5F9] text-[#475569] ${ring}`;
    }
  };

  const renderPaletteContent = () => (
    <div className="flex flex-col h-full justify-between">
      <div className="p-4 space-y-4 overflow-y-auto">
        <div className="flex items-center justify-between pb-3 border-b border-[#EEF1F5]">
          <div>
            <p className="text-xs font-bold text-[#142033]">{candidateName}</p>
            <p className="text-[11px] text-[#526075] font-mono tabular-nums">
              Integrity {integrityScore}% · Strikes {strikes}/{test.maxViolationsBeforeAutoSubmit}
            </p>
          </div>
          {cameraEnabled && (
            <video
              ref={videoRef}
              autoPlay
              muted
              playsInline
              className="w-12 h-9 object-cover rounded border border-[#CBD5E1] bg-[#0F172A]"
              aria-label="Live proctoring webcam preview"
            />
          )}
        </div>

        {/* Live 5-state counters */}
        <div className="grid grid-cols-2 gap-2 text-[11px]">
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 rounded-t-md border border-[#047857] bg-[#D1FAE5] text-[#065F46] font-mono font-bold flex items-center justify-center">
              {paletteCounts.answered}
            </span>
            <span className="text-[#334155]">Answered</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 rounded-b-md border border-[#B91C1C] bg-[#FEE2E2] text-[#991B1B] font-mono font-bold flex items-center justify-center">
              {paletteCounts.not_answered}
            </span>
            <span className="text-[#334155]">Not Answered</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 rounded border border-[#CBD5E1] bg-[#F1F5F9] text-[#475569] font-mono font-bold flex items-center justify-center">
              {paletteCounts.not_visited}
            </span>
            <span className="text-[#334155]">Not Visited</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 rounded-full border border-[#6D28D9] bg-[#EDE9FE] text-[#5B21B6] font-mono font-bold flex items-center justify-center">
              {paletteCounts.marked}
            </span>
            <span className="text-[#334155]">Marked</span>
          </div>
          <div className="flex items-center gap-2 col-span-2">
            <span className="w-6 h-6 rounded-full border-2 border-[#047857] bg-[#6D28D9] text-white font-mono font-bold flex items-center justify-center">
              {paletteCounts.answered_marked}
            </span>
            <span className="text-[#334155]">Answered &amp; Marked for Review</span>
          </div>
        </div>

        {/* Question grid grouped by subject */}
        <div className="pt-2 border-t border-[#EEF1F5] space-y-3">
          <p className="text-xs font-bold text-[#142033]">Question Palette</p>
          {test.subjects.map((subject) => {
            const subjectQs = test.questions
              .map((q, idx) => ({ q, idx }))
              .filter(({ q }) => q.subject === subject);
            return (
              <div key={subject} className="space-y-1.5">
                <p className="text-[11px] font-semibold text-[#526075]">{subject}</p>
                <div className="grid grid-cols-5 gap-2">
                  {subjectQs.map(({ q, idx }) => (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => navigateTo(idx)}
                      aria-label={`Question ${q.number} (${q.subject}) — ${statuses[q.id].replace('_', ' ')}`}
                      className={`h-9 text-xs font-mono font-bold transition-transform cursor-pointer ${getPaletteStyle(
                        statuses[q.id],
                        idx === currentIdx,
                      )}`}
                    >
                      {q.number}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="p-4 border-t border-[#DFE3EA] bg-[#FAFBFC]">
        <button
          type="button"
          onClick={() => setShowSubmitModal(true)}
          className="w-full py-2.5 bg-[#047857] hover:bg-[#065F46] text-white text-sm font-semibold rounded-md transition-colors cursor-pointer"
        >
          Submit Exam
        </button>
      </div>
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 bg-[#F6F7F9] flex flex-col exam-noselect" data-testid="exam-engine">
      {/* Authentic CBT Exam Top Bar */}
      <header className="h-14 px-4 bg-[#142033] text-white flex items-center justify-between gap-4 shrink-0">
        <div className="min-w-0 flex items-center gap-3">
          <span className="font-display font-bold text-sm sm:text-base truncate">{test.title}</span>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {/* Proctoring strike readout */}
          <div
            className={`hidden sm:flex items-center gap-1.5 text-xs font-mono tabular-nums px-2.5 py-1 rounded ${
              strikes > 0 ? 'bg-[#B91C1C]/30 text-[#FECACA]' : 'bg-white/10 text-[#CBD5E1]'
            }`}
            aria-label="Proctoring warning count"
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>
              {strikes}/{test.maxViolationsBeforeAutoSubmit} warnings
            </span>
          </div>

          {/* Language hot-swap selector */}
          <label className="inline-flex items-center gap-1.5 text-xs">
            <Globe2 className="w-3.5 h-3.5 text-[#CBD5E1]" />
            <span className="sr-only">Switch question language</span>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              aria-label="Question language"
              className="bg-[#1E293B] border border-white/20 text-white text-xs rounded px-2 py-1 focus:outline-none focus:ring-1 focus:ring-[#60A5FA]"
            >
              {test.languages.map((lang) => (
                <option key={lang} value={lang}>
                  {getLanguageDisplayLabel(lang)}
                </option>
              ))}
            </select>
          </label>

          {/* Countdown timer */}
          <div
            className={`flex items-center gap-1.5 font-mono text-sm font-semibold tabular-nums px-2.5 py-1 rounded ${
              timerUrgency === 'danger'
                ? 'bg-[#B91C1C] text-white'
                : timerUrgency === 'warn'
                ? 'bg-[#B45309] text-white'
                : 'bg-white/15 text-white'
            }`}
            aria-label="Time remaining"
          >
            <Clock className="w-3.5 h-3.5" />
            <span>{formatDuration(remainingSec)}</span>
          </div>

          <button
            type="button"
            onClick={() => setMobilePaletteOpen((v) => !v)}
            aria-label="Toggle question palette"
            className="lg:hidden p-1.5 rounded bg-white/10 hover:bg-white/20 cursor-pointer"
          >
            {mobilePaletteOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Main Split Workspace */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Left: Question & Options Pane */}
        <main className="flex-1 flex flex-col min-w-0 bg-white">
          {/* Subject tabs */}
          <nav className="flex items-center gap-1 px-4 py-2 bg-[#EEF1F5] border-b border-[#DFE3EA] overflow-x-auto shrink-0" aria-label="Subject sections">
            {test.subjects.map((subject) => {
              const firstIdx = test.questions.findIndex((q) => q.subject === subject);
              const isActive = subject === activeSubject;
              return (
                <button
                  key={subject}
                  type="button"
                  onClick={() => firstIdx >= 0 && navigateTo(firstIdx)}
                  className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'bg-[#1D4ED8] text-white'
                      : 'text-[#334155] hover:bg-white'
                  }`}
                >
                  {subject}
                </button>
              );
            })}
          </nav>

          {/* Question metadata strip */}
          <div className="px-5 py-2.5 border-b border-[#EEF1F5] flex flex-wrap items-center justify-between gap-2 text-xs text-[#526075] shrink-0">
            <div className="flex items-center gap-2 font-medium">
              <span className="font-mono font-bold text-[#142033]">Question {currentQuestion.number}</span>
              <span aria-hidden="true">·</span>
              <span>{currentQuestion.type === 'MCQ' ? 'Single Choice MCQ' : 'Numerical Value'}</span>
              <span aria-hidden="true">·</span>
              <span>{currentQuestion.topic}</span>
            </div>
            <div className="font-mono tabular-nums">
              <span className="text-[#047857] font-semibold">+{currentQuestion.positiveMarks}</span>
              <span className="mx-1 text-[#94A3B8]">/</span>
              <span className="text-[#B91C1C] font-semibold">−{currentQuestion.negativeMarks}</span>
            </div>
          </div>

          {/* Scrollable Question Body */}
          <div className="flex-1 overflow-y-auto px-5 sm:px-8 py-6 space-y-6">
            <div className="max-w-[760px] space-y-5" dir={isRtl ? 'rtl' : 'ltr'}>
              <p className="text-[16px] leading-[1.7] text-[#142033]">
                <MathText text={resolveLocalizedValue(currentQuestion.text, language)} />
              </p>

              {currentQuestion.diagram && <DiagramRenderer spec={currentQuestion.diagram} />}

              {currentQuestion.type === 'MCQ' && currentQuestion.options ? (
                <fieldset className="space-y-3 pt-1">
                  <legend className="sr-only">Choose one option</legend>
                  {currentQuestion.options.map((opt) => {
                    const selected = answers[currentQuestion.id] === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => selectOption(opt.id)}
                        aria-pressed={selected}
                        className={`w-full text-left flex items-start gap-3.5 px-4 py-3.5 rounded-lg border transition-colors cursor-pointer ${
                          selected
                            ? 'border-[#1D4ED8] bg-[#EFF6FF]'
                            : 'border-[#DFE3EA] bg-white hover:border-[#94A3B8]'
                        }`}
                      >
                        <span
                          className={`w-6 h-6 rounded-full border text-xs font-mono font-bold flex items-center justify-center shrink-0 mt-0.5 ${
                            selected
                              ? 'border-[#1D4ED8] bg-[#1D4ED8] text-white'
                              : 'border-[#CBD5E1] text-[#526075]'
                          }`}
                        >
                          {opt.id}
                        </span>
                        <span className="text-[15px] text-[#142033] leading-relaxed">
                          <MathText text={resolveLocalizedValue(opt.text, language)} />
                        </span>
                      </button>
                    );
                  })}
                </fieldset>
              ) : (
                <div className="max-w-xs space-y-3 pt-1">
                  <label htmlFor="numerical-input" className="block text-xs font-semibold text-[#526075]">
                    Enter Numerical Answer
                  </label>
                  <input
                    id="numerical-input"
                    type="text"
                    inputMode="decimal"
                    value={draftNumeric}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (/^-?[0-9]*\.?[0-9]*$/.test(val)) {
                        setDraftNumeric(val);
                        setAnswers((prev) => ({
                          ...prev,
                          [currentQuestion.id]: val.trim() || null,
                        }));
                      }
                    }}
                    placeholder="e.g. 10 or -2.5"
                    className="w-full px-3.5 py-2.5 font-mono text-base border border-[#CBD5E1] rounded-md bg-white text-[#142033] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                  />
                  {/* Virtual numerical keypad */}
                  <div className="grid grid-cols-3 gap-2">
                    {['7', '8', '9', '4', '5', '6', '1', '2', '3', '-', '0', '.'].map((k) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => {
                          const next = draftNumeric + k;
                          if (/^-?[0-9]*\.?[0-9]*$/.test(next)) {
                            setDraftNumeric(next);
                            setAnswers((prev) => ({
                              ...prev,
                              [currentQuestion.id]: next.trim() || null,
                            }));
                          }
                        }}
                        className="py-2 bg-[#EEF1F5] hover:bg-[#DFE3EA] text-[#142033] font-mono text-sm font-semibold rounded cursor-pointer"
                      >
                        {k}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Authentic Bottom Action Bar */}
          <footer className="px-4 sm:px-6 py-3 border-t border-[#DFE3EA] bg-[#FAFBFC] flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleSaveAndNext}
                className="px-4 py-2 bg-[#047857] hover:bg-[#065F46] text-white text-xs font-semibold rounded-md whitespace-nowrap cursor-pointer"
              >
                Save &amp; Next
              </button>
              <button
                type="button"
                onClick={handleSaveAndMark}
                className="px-3.5 py-2 bg-[#6D28D9] hover:bg-[#5B21B6] text-white text-xs font-semibold rounded-md whitespace-nowrap cursor-pointer"
              >
                Save &amp; Mark
              </button>
              <button
                type="button"
                onClick={handleMarkAndNext}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-[#EEF1F5] text-[#142033] border border-[#CBD5E1] text-xs font-semibold rounded-md whitespace-nowrap cursor-pointer"
              >
                <Bookmark className="w-3.5 h-3.5" />
                Mark for Review
              </button>
              <button
                type="button"
                onClick={handleClear}
                className="px-3 py-2 text-xs font-semibold text-[#526075] hover:text-[#B91C1C] whitespace-nowrap cursor-pointer"
              >
                Clear Response
              </button>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={currentIdx === 0}
                onClick={() => navigateTo(currentIdx - 1)}
                className="inline-flex items-center gap-1 px-3 py-2 border border-[#CBD5E1] bg-white hover:bg-[#EEF1F5] disabled:opacity-40 text-xs font-semibold text-[#142033] rounded-md cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Prev
              </button>
              <button
                type="button"
                disabled={currentIdx === test.questions.length - 1}
                onClick={() => navigateTo(currentIdx + 1)}
                className="inline-flex items-center gap-1 px-3 py-2 border border-[#CBD5E1] bg-white hover:bg-[#EEF1F5] disabled:opacity-40 text-xs font-semibold text-[#142033] rounded-md cursor-pointer"
              >
                Next
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </footer>
        </main>

        {/* Right: Desktop Question Palette */}
        <aside className="hidden lg:flex w-[290px] border-l border-[#DFE3EA] bg-white flex-col shrink-0">
          {renderPaletteContent()}
        </aside>

        {/* Mobile Drawer Palette */}
        {mobilePaletteOpen && (
          <div className="fixed inset-0 z-50 bg-black/40 lg:hidden flex justify-end">
            <div className="w-[290px] max-w-[85vw] bg-white h-full flex flex-col">
              <div className="flex items-center justify-between px-4 py-3 border-b border-[#DFE3EA]">
                <span className="text-sm font-bold text-[#142033]">Question Palette</span>
                <button type="button" onClick={() => setMobilePaletteOpen(false)} aria-label="Close palette">
                  <X className="w-4 h-4 text-[#526075]" />
                </button>
              </div>
              <div className="flex-1 min-h-0">{renderPaletteContent()}</div>
            </div>
          </div>
        )}
      </div>

      {/* Proctoring Violation Warning Modal */}
      {activeWarning && (
        <div className="fixed inset-0 z-[60] bg-black/55 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="bg-white border border-[#DFE3EA] rounded-lg max-w-md w-full p-6 space-y-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-6 h-6 text-[#B91C1C] shrink-0 mt-0.5" />
              <div>
                <h2 className="font-display text-lg font-bold text-[#142033]">
                  Proctoring Alert: {activeWarning.title}
                </h2>
                <p className="text-sm text-[#334155] mt-1">{activeWarning.detail}</p>
                <p className="text-xs font-mono text-[#B91C1C] mt-2 tabular-nums">
                  Recorded strikes: {strikes} / {test.maxViolationsBeforeAutoSubmit} · Integrity score: {integrityScore}%
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              {activeWarning.isFullscreenPrompt && (
                <button
                  type="button"
                  onClick={() => {
                    document.documentElement.requestFullscreen?.().catch(() => {});
                    setActiveWarning(null);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold rounded-md cursor-pointer"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  Re-enter Fullscreen
                </button>
              )}
              <button
                type="button"
                onClick={() => setActiveWarning(null)}
                className="px-4 py-2 bg-[#142033] hover:bg-[#1E293B] text-white text-xs font-semibold rounded-md cursor-pointer"
              >
                Acknowledge &amp; Resume
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Submit Confirmation Modal */}
      {showSubmitModal && (
        <div className="fixed inset-0 z-[60] bg-black/55 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="bg-white border border-[#DFE3EA] rounded-lg max-w-md w-full p-6 space-y-5">
            <div>
              <h2 className="font-display text-xl font-bold text-[#142033]">Submit Examination?</h2>
              <p className="text-sm text-[#526075] mt-1">
                Review your response summary before finalizing. You cannot alter answers after submission.
              </p>
            </div>
            <dl className="grid grid-cols-2 gap-3 text-sm border-y border-[#EEF1F5] py-4">
              <div>
                <dt className="text-xs text-[#526075]">Answered</dt>
                <dd className="font-mono font-bold text-[#047857] tabular-nums">
                  {paletteCounts.answered + paletteCounts.answered_marked}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#526075]">Not Answered</dt>
                <dd className="font-mono font-bold text-[#B91C1C] tabular-nums">
                  {paletteCounts.not_answered}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#526075]">Marked for Review</dt>
                <dd className="font-mono font-bold text-[#6D28D9] tabular-nums">
                  {paletteCounts.marked}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#526075]">Not Visited</dt>
                <dd className="font-mono font-bold text-[#475569] tabular-nums">
                  {paletteCounts.not_visited}
                </dd>
              </div>
            </dl>
            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowSubmitModal(false)}
                className="px-4 py-2 text-xs font-semibold text-[#526075] hover:text-[#142033] cursor-pointer"
              >
                Return to Exam
              </button>
              <button
                type="button"
                onClick={() => finalizeExam('completed')}
                className="px-5 py-2 bg-[#047857] hover:bg-[#065F46] text-white text-xs font-semibold rounded-md cursor-pointer"
              >
                Confirm Final Submit
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
