import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { LogOut, Menu, X } from 'lucide-react';
import { ADMIN_EMAIL, auth, googleProvider } from './firebase';
import { SEED_COHORT_ATTEMPTS } from './data/seedCohort';
import { MOCK_TESTS } from './data/tests';
import type { AttemptRecord, Language, MockTest, ProctorEventRecord, ReviewStatus } from './types/exam';
import {
  ensureUserProfile,
  fetchAttemptEvents,
  fetchCloudAttempts,
  loadLocalAttempts,
  persistAttemptToCloud,
  saveLocalAttempt,
  updateCloudAttemptReview,
  updateLocalAttemptReview,
} from './utils/attemptStorage';
import { calculateTestResult } from './utils/examEngine';
import { classifyRiskLevel, computeIntegrityScore, summarizeViolations } from './utils/proctoring';
import {
  draftToQuestion,
  mergeCustomQuestionsIntoTests,
  type CustomQuestionRecord,
  type QuestionDraft,
} from './utils/questionBuilder';
import {
  deleteCustomQuestionFromCloud,
  fetchCloudCustomQuestions,
  loadLocalCustomQuestions,
  persistCustomQuestionToCloud,
  saveLocalCustomQuestion,
} from './utils/questionStorage';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ExamEngineView } from './components/ExamEngineView';
import { GraphicsLabView } from './components/GraphicsLabView';
import { InstructionsView } from './components/InstructionsView';
import { ProctoringDashboard } from './components/ProctoringDashboard';
import { QuestionBuilderView } from './components/QuestionBuilderView';
import { ResultAnalyticsView } from './components/ResultAnalyticsView';
import { TestCatalogView } from './components/TestCatalogView';
import { EmbedTestHost } from './test-engine';

type AppRoute = 'catalog' | 'builder' | 'instructions' | 'exam' | 'results' | 'proctoring' | 'lab';

function AppShell() {
  const [route, setRoute] = useState<AppRoute>('catalog');
  const [selectedTest, setSelectedTest] = useState<MockTest | null>(null);
  const [examConfig, setExamConfig] = useState<{
    candidateName: string;
    language: Language;
    cameraEnabled: boolean;
  } | null>(null);
  const [activeAttemptId, setActiveAttemptId] = useState<string | null>(null);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [personalAttempts, setPersonalAttempts] = useState<AttemptRecord[]>(() =>
    loadLocalAttempts(),
  );
  const [customQuestions, setCustomQuestions] = useState<CustomQuestionRecord[]>(() =>
    loadLocalCustomQuestions(),
  );
  const [cohortAttempts, setCohortAttempts] = useState<AttemptRecord[]>(SEED_COHORT_ATTEMPTS);

  const isAdmin = useMemo(
    () =>
      Boolean(
        authUser &&
          authUser.emailVerified &&
          authUser.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase(),
      ),
    [authUser],
  );

  // Sync Firebase Auth state & load persisted attempts
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setAuthUser(user);
      if (user) {
        const userIsAdmin =
          Boolean(user.emailVerified) &&
          user.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase();
        try {
          await ensureUserProfile(
            user.uid,
            user.displayName || user.email?.split('@')[0] || 'Aspirant',
            user.email || '',
            'en',
          );
          const cloud = await fetchCloudAttempts(userIsAdmin);
          if (cloud.length > 0) {
            setPersonalAttempts((prev) => {
              const map = new Map<string, AttemptRecord>();
              prev.forEach((a) => map.set(a.attemptId, a));
              cloud.forEach((a) => map.set(a.attemptId, a));
              return Array.from(map.values()).sort((a, b) =>
                b.createdAtIso.localeCompare(a.createdAtIso),
              );
            });
          }
          const cloudQuestions = await fetchCloudCustomQuestions(userIsAdmin);
          if (cloudQuestions.length > 0) {
            setCustomQuestions((prev) => {
              const map = new Map<string, CustomQuestionRecord>();
              prev.forEach((q) => map.set(q.questionId, q));
              cloudQuestions.forEach((q) => map.set(q.questionId, q));
              return Array.from(map.values()).sort((a, b) =>
                b.updatedAtIso.localeCompare(a.updatedAtIso),
              );
            });
          }
        } catch {
          // Structured error logged in helper; keep UI usable with local cache
        }
      }
    });
    return unsub;
  }, []);

  const mergedTests = useMemo(
    () => mergeCustomQuestionsIntoTests(MOCK_TESTS, customQuestions),
    [customQuestions],
  );

  // Combined attempts shown in the Proctoring Dashboard
  const allProctoringAttempts = useMemo(() => {
    const map = new Map<string, AttemptRecord>();
    cohortAttempts.forEach((a) => map.set(a.attemptId, a));
    personalAttempts.forEach((a) => map.set(a.attemptId, a));
    return Array.from(map.values()).sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso));
  }, [cohortAttempts, personalAttempts]);

  const handleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch {
      setAuthError('Google sign-in popup was closed or blocked. You can still take tests locally.');
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  const handleSelectTest = (test: MockTest) => {
    setSelectedTest(test);
    setRoute('instructions');
    window.scrollTo({ top: 0 });
  };

  const handleStartExam = (config: {
    candidateName: string;
    language: Language;
    cameraEnabled: boolean;
  }) => {
    setExamConfig(config);
    setRoute('exam');
  };

  const handleFinishExam = useCallback(
    async (payload: {
      status: 'completed' | 'auto_terminated';
      language: Language;
      answers: Record<string, string | null>;
      timings: Record<string, number>;
      events: ProctorEventRecord[];
      timeTakenSec: number;
    }) => {
      if (!selectedTest || !examConfig) return;

      const analytics = calculateTestResult(selectedTest, payload.answers, payload.timings);
      const integrityScore = computeIntegrityScore(payload.events);
      const attemptId =
        payload.events[0]?.attemptId ??
        `att_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

      const record: AttemptRecord = {
        attemptId,
        userId: authUser?.uid ?? 'guest_local',
        candidateName: examConfig.candidateName,
        testId: selectedTest.id,
        testTitle: selectedTest.title,
        examType: selectedTest.examType,
        language: payload.language,
        status: payload.status,
        score: analytics.score,
        maxScore: analytics.maxScore,
        correctCount: analytics.correctCount,
        incorrectCount: analytics.incorrectCount,
        unattemptedCount: analytics.unattemptedCount,
        accuracy: analytics.accuracy,
        timeTakenSec: payload.timeTakenSec,
        totalDurationSec: selectedTest.durationSec,
        integrityScore,
        riskLevel: classifyRiskLevel(integrityScore),
        violationCount: payload.events.length,
        reviewStatus: 'pending',
        reviewerNote: '',
        answers: payload.answers,
        timings: payload.timings,
        violationSummary: summarizeViolations(payload.events),
        events: payload.events,
        createdAtIso: new Date().toISOString(),
        source: authUser?.emailVerified ? 'cloud' : 'local',
      };

      saveLocalAttempt(record);
      setPersonalAttempts((prev) => [record, ...prev.filter((a) => a.attemptId !== attemptId)]);
      setActiveAttemptId(attemptId);
      setRoute('results');
      window.scrollTo({ top: 0 });

      if (authUser?.emailVerified) {
        try {
          const synced = await persistAttemptToCloud(record);
          setSyncMessage(
            synced ? 'Attempt and proctoring timeline saved to cloud.' : 'Saved locally in browser.',
          );
          window.setTimeout(() => setSyncMessage(null), 4000);
        } catch {
          setSyncMessage('Saved locally. Sign in with verified Google account to sync.');
          window.setTimeout(() => setSyncMessage(null), 4000);
        }
      }
    },
    [authUser, examConfig, selectedTest],
  );

  const handleUpdateReview = async (
    attemptId: string,
    reviewStatus: ReviewStatus,
    reviewerNote: string,
  ) => {
    const isCohort = cohortAttempts.some((a) => a.attemptId === attemptId);
    if (isCohort) {
      setCohortAttempts((prev) =>
        prev.map((a) => (a.attemptId === attemptId ? { ...a, reviewStatus, reviewerNote } : a)),
      );
      return;
    }

    updateLocalAttemptReview(attemptId, reviewStatus, reviewerNote);
    setPersonalAttempts((prev) =>
      prev.map((a) => (a.attemptId === attemptId ? { ...a, reviewStatus, reviewerNote } : a)),
    );

    const target = personalAttempts.find((a) => a.attemptId === attemptId);
    if (target?.source === 'cloud' && isAdmin) {
      try {
        await updateCloudAttemptReview(attemptId, reviewStatus, reviewerNote);
      } catch {
        // Error logged by helper; local UI state stays updated
      }
    }
  };

  const handleLoadEventsForAttempt = async (attempt: AttemptRecord) => {
    if (attempt.source !== 'cloud' || attempt.events.length > 0 || !authUser) return;
    try {
      const evs = await fetchAttemptEvents(attempt.attemptId, isAdmin);
      setPersonalAttempts((prev) =>
        prev.map((a) => (a.attemptId === attempt.attemptId ? { ...a, events: evs } : a)),
      );
    } catch {
      // Error logged by helper
    }
  };

  const activeAttempt = useMemo(() => {
    if (activeAttemptId) {
      return personalAttempts.find((a) => a.attemptId === activeAttemptId) ?? personalAttempts[0] ?? null;
    }
    return personalAttempts[0] ?? null;
  }, [activeAttemptId, personalAttempts]);

  const handleSaveCustomQuestion = async (draft: QuestionDraft, editingId?: string) => {
    const isUpdate = Boolean(editingId);
    const questionId =
      editingId ?? `cq_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const nowIso = new Date().toISOString();
    const existing = customQuestions.find((q) => q.questionId === questionId);
    const question = draftToQuestion(draft, 1, questionId);

    const record: CustomQuestionRecord = {
      questionId,
      userId: authUser?.uid ?? 'guest_local',
      testId: draft.testId,
      question,
      createdAtIso: existing?.createdAtIso ?? nowIso,
      updatedAtIso: nowIso,
      source: authUser?.emailVerified ? 'cloud' : 'local',
    };

    saveLocalCustomQuestion(record);
    setCustomQuestions((prev) => [record, ...prev.filter((r) => r.questionId !== questionId)]);

    if (authUser?.emailVerified) {
      try {
        await persistCustomQuestionToCloud(record, isUpdate);
      } catch {
        // Error logged in helper; local copy remains saved
      }
    }
  };

  const handleDeleteCustomQuestion = async (questionId: string) => {
    setCustomQuestions((prev) => prev.filter((r) => r.questionId !== questionId));
    try {
      await deleteCustomQuestionFromCloud(questionId);
    } catch {
      // Error logged in helper
    }
  };

  const activeResultTest = useMemo(() => {
    if (!activeAttempt) return null;
    return mergedTests.find((t) => t.id === activeAttempt.testId) ?? mergedTests[0];
  }, [activeAttempt, mergedTests]);

  // Full-screen Exam Engine hides standard portal top bar
  if (route === 'exam' && selectedTest && examConfig) {
    return (
      <ExamEngineView
        test={selectedTest}
        candidateName={examConfig.candidateName}
        initialLanguage={examConfig.language}
        cameraEnabled={examConfig.cameraEnabled}
        userId={authUser?.uid ?? 'guest_local'}
        onFinish={handleFinishExam}
      />
    );
  }

  const navItems: { id: AppRoute; label: string }[] = [
    { id: 'catalog', label: 'Mock Tests' },
    { id: 'builder', label: 'Create' },
    { id: 'results', label: 'Results' },
    { id: 'proctoring', label: 'Proctoring' },
    { id: 'lab', label: 'Graphics Lab' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F7F9] text-[#142033]">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 h-16 bg-white border-b border-[#DFE3EA] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line display wordmark */}
        <button
          type="button"
          onClick={() => setRoute('catalog')}
          className="font-display text-xl font-bold tracking-tight text-[#142033] whitespace-nowrap shrink-0 cursor-pointer"
        >
          ParikshaBench
        </button>

        {/* Zone 2: 4 concise single-line nav links */}
        <nav className="hidden md:flex items-center gap-7" aria-label="Primary navigation">
          {navItems.map((item) => {
            const active =
              route === item.id || (route === 'instructions' && item.id === 'catalog');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setRoute(item.id)}
                className={`text-sm font-medium pb-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'border-[#1D4ED8] text-[#142033]'
                    : 'border-transparent text-[#526075] hover:text-[#142033]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center gap-2 shrink-0">
          {authUser ? (
            <button
              type="button"
              onClick={handleSignOut}
              className="hidden sm:inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-[#142033] bg-[#EEF1F5] hover:bg-[#DFE3EA] rounded-md whitespace-nowrap shrink-0 cursor-pointer"
              title={`Signed in as ${authUser.email}`}
            >
              <span className="truncate max-w-[120px]">
                {authUser.displayName?.split(' ')[0] || 'Account'}
              </span>
              <LogOut className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSignIn}
              className="hidden sm:inline-flex items-center px-4 py-2 text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign in
            </button>
          )}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            className="md:hidden p-2 text-[#142033] rounded-md hover:bg-[#EEF1F5] cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </header>

      {/* Mobile Nav Menu */}
      {mobileMenuOpen && (
        <nav className="md:hidden bg-white border-b border-[#DFE3EA] px-4 py-3 space-y-2">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setRoute(item.id);
                setMobileMenuOpen(false);
              }}
              className={`block w-full text-left px-3 py-2 rounded-md text-sm font-medium ${
                route === item.id ? 'bg-[#EFF6FF] text-[#1D4ED8]' : 'text-[#334155]'
              }`}
            >
              {item.label}
            </button>
          ))}
          <div className="pt-2 border-t border-[#EEF1F5]">
            {authUser ? (
              <button
                type="button"
                onClick={handleSignOut}
                className="w-full py-2 text-xs font-semibold text-[#526075] text-left px-3"
              >
                Sign out ({authUser.email})
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSignIn}
                className="w-full py-2 bg-[#1D4ED8] text-white text-xs font-semibold rounded-md"
              >
                Sign in with Google
              </button>
            )}
          </div>
        </nav>
      )}

      {/* Transient Auth/Sync feedback */}
      {(authError || syncMessage) && (
        <div className="bg-[#EFF6FF] border-b border-[#BFDBFE] px-4 py-2 text-center text-xs font-medium text-[#1E3A8A]">
          {authError || syncMessage}
        </div>
      )}

      {/* Route Views */}
      <main className="flex-1">
        {route === 'catalog' && (
          <TestCatalogView
            tests={mergedTests}
            attempts={personalAttempts}
            onSelectTest={handleSelectTest}
            onOpenResults={() => setRoute('results')}
            onOpenProctoring={() => setRoute('proctoring')}
            onOpenGraphicsLab={() => setRoute('lab')}
            signedInUser={
              authUser
                ? {
                    displayName: authUser.displayName || 'Aspirant',
                    email: authUser.email || '',
                  }
                : null
            }
          />
        )}

        {route === 'builder' && (
          <QuestionBuilderView
            baseTests={MOCK_TESTS}
            customQuestions={customQuestions}
            signedIn={Boolean(authUser?.emailVerified)}
            onSaveQuestion={handleSaveCustomQuestion}
            onDeleteQuestion={handleDeleteCustomQuestion}
          />
        )}

        {route === 'instructions' && selectedTest && (
          <InstructionsView
            test={selectedTest}
            defaultName={authUser?.displayName || ''}
            defaultLanguage="en"
            onBack={() => setRoute('catalog')}
            onStart={handleStartExam}
          />
        )}

        {route === 'results' &&
          (activeAttempt && activeResultTest ? (
            <ResultAnalyticsView
              test={activeResultTest}
              attempt={activeAttempt}
              allPersonalAttempts={personalAttempts}
              onSelectAttempt={(att) => setActiveAttemptId(att.attemptId)}
              onBackToCatalog={() => setRoute('catalog')}
              onRetake={handleSelectTest}
            />
          ) : (
            <div className="max-w-[680px] mx-auto px-4 py-16 text-center space-y-4">
              <h1 className="font-display text-2xl font-bold text-[#142033]">
                No Test Results Yet
              </h1>
              <p className="text-sm text-[#526075]">
                Complete any IIT-JEE or NEET mock test to view your subject-wise score breakdown, estimated percentile, time-vs-outcome scatter plot, and full multilingual solutions.
              </p>
              <button
                type="button"
                onClick={() => setRoute('catalog')}
                className="px-5 py-2.5 bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-sm font-semibold rounded-md cursor-pointer"
              >
                Browse Mock Tests
              </button>
            </div>
          ))}

        {route === 'proctoring' && (
          <ProctoringDashboard
            attempts={allProctoringAttempts}
            onUpdateReview={handleUpdateReview}
            onLoadEventsForAttempt={handleLoadEventsForAttempt}
          />
        )}

        {route === 'lab' && <GraphicsLabView />}
      </main>

      <footer className="border-t border-[#DFE3EA] bg-white py-5 px-4 sm:px-6 lg:px-8">
        <div className="max-w-[1200px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#64748B]">
          <span>ParikshaBench · Computer-Based Mock Testing Portal for IIT-JEE &amp; NEET</span>
          <span>Vector diagrams rendered procedurally from math &amp; structural expressions</span>
        </div>
      </footer>
    </div>
  );
}

export default function App() {
  const isEmbedMode =
    typeof window !== 'undefined' &&
    ['1', 'true'].includes(new URLSearchParams(window.location.search).get('embed') ?? '');

  if (isEmbedMode) {
    return (
      <ErrorBoundary>
        <EmbedTestHost />
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary>
      <AppShell />
    </ErrorBoundary>
  );
}
