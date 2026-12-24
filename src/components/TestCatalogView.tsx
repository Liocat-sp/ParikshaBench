import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Clock,
  Globe2,
  ShieldCheck,
  Sigma,
} from 'lucide-react';
import { EXAM_TYPE_LABELS, LANGUAGE_LABELS } from '../data/tests';
import type { AttemptRecord, ExamType, MockTest } from '../types/exam';
import { formatDuration } from '../utils/examEngine';

interface TestCatalogViewProps {
  tests: MockTest[];
  attempts: AttemptRecord[];
  onSelectTest: (test: MockTest) => void;
  onOpenResults: () => void;
  onOpenProctoring: () => void;
  onOpenGraphicsLab: () => void;
  signedInUser: { displayName: string; email: string } | null;
}

type FilterTrack = 'ALL' | ExamType;

function getTestSurface(examType: ExamType): {
  card: string;
  divider: string;
  muted: string;
  subtext: string;
  heading: string;
  meta: string;
  accentText: string;
  button: string;
  isDark: boolean;
} {
  if (examType === 'JEE_ADV') {
    return {
      card: 'bg-gradient-to-br from-[#0F172A] via-[#172546] to-[#2E2A72] border-[#263558] hover:border-[#4F46E5]/70',
      divider: 'border-white/12',
      muted: 'text-[#CBD5E1]',
      subtext: 'text-[#94A3B8]',
      heading: 'text-white',
      meta: 'text-[#E2E8F0]',
      accentText: 'text-[#FCD34D]',
      button: 'bg-white text-[#0F172A] hover:bg-[#EFF6FF]',
      isDark: true,
    };
  }
  if (examType === 'NEET_UG') {
    return {
      card: 'bg-gradient-to-br from-white via-[#F4FCF9] to-[#E5F7EF] border-[#CBECE0] hover:border-[#6EE7B7]',
      divider: 'border-[#D5EFE5]',
      muted: 'text-[#3F5563]',
      subtext: 'text-[#526075]',
      heading: 'text-[#0F241D]',
      meta: 'text-[#142033]',
      accentText: 'text-[#047857]',
      button: 'bg-[#047857] text-white hover:bg-[#065F46]',
      isDark: false,
    };
  }
  return {
    card: 'bg-gradient-to-br from-white via-[#F5F8FF] to-[#E6EEFF] border-[#D2E0FA] hover:border-[#93B4F5]',
    divider: 'border-[#DCE7FA]',
    muted: 'text-[#334155]',
    subtext: 'text-[#526075]',
    heading: 'text-[#142033]',
    meta: 'text-[#142033]',
    accentText: 'text-[#1D4ED8]',
    button: 'bg-[#1D4ED8] text-white hover:bg-[#1E40AF]',
    isDark: false,
  };
}

export const TestCatalogView: React.FC<TestCatalogViewProps> = ({
  tests,
  attempts,
  onSelectTest,
  onOpenResults,
  onOpenProctoring,
  onOpenGraphicsLab,
  signedInUser,
}) => {
  const [filter, setFilter] = useState<FilterTrack>('ALL');

  const filtered = useMemo(
    () => (filter === 'ALL' ? tests : tests.filter((t) => t.examType === filter)),
    [filter, tests],
  );

  const personalAttempts = useMemo(
    () => attempts.filter((a) => a.source !== 'cohort'),
    [attempts],
  );

  const avgAccuracy = useMemo(() => {
    if (personalAttempts.length === 0) return null;
    const sum = personalAttempts.reduce((acc, a) => acc + a.accuracy, 0);
    return Math.round(sum / personalAttempts.length);
  }, [personalAttempts]);

  const bestPercent = useMemo(() => {
    if (personalAttempts.length === 0) return null;
    return Math.max(
      ...personalAttempts.map((a) => Math.round((a.score / Math.max(1, a.maxScore)) * 100)),
    );
  }, [personalAttempts]);

  const getUniqueSubjects = (test: MockTest) =>
    Array.from(new Set(test.questions.map((q) => q.subject)));

  return (
    <div
      className="relative overflow-x-clip"
      style={{
        backgroundImage:
          'radial-gradient(60% 42% at 12% 0%, rgba(29, 78, 216, 0.08) 0%, rgba(29, 78, 216, 0) 70%), radial-gradient(50% 40% at 88% 6%, rgba(14, 165, 233, 0.07) 0%, rgba(14, 165, 233, 0) 72%), radial-gradient(45% 35% at 55% 85%, rgba(99, 102, 241, 0.06) 0%, rgba(99, 102, 241, 0) 70%)',
      }}
    >
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-10 space-y-10">
        {/* Top Bento Showcase Grid */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
          {/* Tile 1: Primary Hero Bento Card */}
          <div className="lg:col-span-8 lg:row-span-2 relative overflow-hidden rounded-2xl border border-[#1E3A8A]/40 bg-gradient-to-br from-[#0B1730] via-[#14306B] to-[#1D4ED8] p-6 sm:p-8 lg:p-9 flex flex-col justify-between min-h-[340px] lg:min-h-[388px]">
            {/* Subtle architectural grid & ambient glow overlay */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 opacity-[0.14]"
              style={{
                backgroundImage:
                  'linear-gradient(to right, rgba(255,255,255,0.45) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.45) 1px, transparent 1px)',
                backgroundSize: '40px 40px',
                maskImage: 'radial-gradient(ellipse 75% 70% at 85% 20%, black 20%, transparent 75%)',
                WebkitMaskImage:
                  'radial-gradient(ellipse 75% 70% at 85% 20%, black 20%, transparent 75%)',
              }}
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-24 -right-20 w-72 h-72 rounded-full bg-gradient-to-br from-[#38BDF8]/30 via-[#60A5FA]/20 to-transparent blur-2xl"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-24 left-12 w-64 h-64 rounded-full bg-gradient-to-tr from-[#6366F1]/25 to-transparent blur-2xl"
            />

            <div className="relative space-y-4">
              <p className="text-xs font-medium text-[#BFDBFE] tracking-wide">
                National Pattern Computer-Based Testing · IIT-JEE &amp; NEET UG
              </p>
              <h1 className="font-display text-[clamp(2rem,3.4vw,3rem)] font-bold leading-[1.08] tracking-tight text-white text-balance max-w-[20ch]">
                Exam-faithful mock tests with live vector diagrams and strict proctoring.
              </h1>
              <p className="text-[15px] leading-relaxed text-[#DBEAFE] max-w-[58ch]">
                Practice in English, Hindi, or Tamil with real-time LaTeX equations, expression-generated physics and math schematics, fullscreen anti-cheat monitoring, and deep post-test diagnostics.
              </p>
            </div>

            <div className="relative mt-8 flex flex-wrap items-center justify-between gap-4 pt-5 border-t border-white/15">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => onSelectTest(tests[0])}
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-white hover:bg-[#EFF6FF] text-[#0F1E3A] text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Start JEE Main Mock
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={onOpenGraphicsLab}
                  className="inline-flex items-center gap-2 px-4 py-2.5 bg-white/10 hover:bg-white/18 text-white border border-white/20 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer backdrop-blur-[2px]"
                >
                  Inspect Graphics Engine
                </button>
              </div>
              <p className="text-xs text-[#BFDBFE] font-mono tabular-nums">
                {tests.length} full-pattern papers · 3 languages
              </p>
            </div>
          </div>

          {/* Tile 2: Session Telemetry Bento Card */}
          <aside className="lg:col-span-4 rounded-2xl border border-[#DCE5F5] bg-gradient-to-br from-white via-[#F9FBFF] to-[#EDF3FF] p-5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between pb-3 border-b border-[#E5ECF7]">
                <span className="text-xs font-semibold text-[#334155]">
                  {signedInUser ? signedInUser.displayName : 'Guest Session'}
                </span>
                <span className="text-xs text-[#64748B]">
                  {signedInUser ? 'Cloud sync active' : 'Local preview'}
                </span>
              </div>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-4 mt-4">
                <div>
                  <dt className="text-xs text-[#526075]">Mocks available</dt>
                  <dd className="mt-0.5 font-mono text-2xl font-semibold text-[#142033] tabular-nums">
                    {tests.length}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#526075]">Your attempts</dt>
                  <dd className="mt-0.5 font-mono text-2xl font-semibold text-[#142033] tabular-nums">
                    {personalAttempts.length}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#526075]">Avg. accuracy</dt>
                  <dd
                    className={`mt-0.5 font-mono text-2xl font-semibold tabular-nums ${
                      avgAccuracy !== null ? 'text-[#047857]' : 'text-[#94A3B8]'
                    }`}
                  >
                    {avgAccuracy !== null ? `${avgAccuracy}%` : '—'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#526075]">Best score</dt>
                  <dd
                    className={`mt-0.5 font-mono text-2xl font-semibold tabular-nums ${
                      bestPercent !== null ? 'text-[#1D4ED8]' : 'text-[#94A3B8]'
                    }`}
                  >
                    {bestPercent !== null ? `${bestPercent}%` : '—'}
                  </dd>
                </div>
              </dl>
            </div>
            {personalAttempts.length > 0 ? (
              <button
                type="button"
                onClick={onOpenResults}
                className="mt-4 w-full pt-3 border-t border-[#E5ECF7] text-xs font-semibold text-[#1D4ED8] hover:text-[#1E40AF] text-left flex items-center justify-between cursor-pointer"
              >
                <span>Open your latest result report</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <p className="mt-4 pt-3 border-t border-[#E5ECF7] text-xs text-[#526075]">
                Complete a mock below to unlock subject accuracy and time-trap analytics.
              </p>
            )}
          </aside>

          {/* Tile 3: Zero-Image Vector Diagram Bento Card */}
          <button
            type="button"
            onClick={onOpenGraphicsLab}
            className="lg:col-span-4 text-left rounded-2xl border border-[#CFE4F5] bg-gradient-to-br from-[#F0FDFA] via-[#F2F9FF] to-[#E8F1FF] p-5 flex flex-col justify-between transition-transform duration-200 hover:-translate-y-0.5 hover:border-[#7DD3FC] cursor-pointer group"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2 text-[#0F172A]">
                <Sigma className="w-4 h-4 text-[#0284C7] shrink-0" />
                <span className="text-sm font-bold font-display">Zero-Image Vector Diagrams</span>
              </div>
              <ArrowUpRight className="w-4 h-4 text-[#0284C7] shrink-0 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </div>

            {/* Compact decorative math plot schematic */}
            <div className="my-3 rounded-xl bg-white/80 border border-[#D8E8F5] px-3 py-2">
              <svg viewBox="0 0 260 72" className="w-full h-[68px]" aria-hidden="true">
                <defs>
                  <linearGradient id="bentoPlotFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#0284C7" stopOpacity="0.28" />
                    <stop offset="100%" stopColor="#1D4ED8" stopOpacity="0.02" />
                  </linearGradient>
                  <linearGradient id="bentoPlotStroke" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="#0284C7" />
                    <stop offset="100%" stopColor="#4F46E5" />
                  </linearGradient>
                </defs>
                <line x1="8" y1="60" x2="252" y2="60" stroke="#CBD5E1" strokeWidth="1" />
                <line x1="36" y1="18" x2="36" y2="64" stroke="#CBD5E1" strokeWidth="1" />
                <path
                  d="M 18 52 Q 62 20 106 41 T 194 34 T 246 28 L 246 60 L 18 60 Z"
                  fill="url(#bentoPlotFill)"
                />
                <path
                  d="M 18 52 Q 62 20 106 41 T 194 34 T 246 28"
                  fill="none"
                  stroke="url(#bentoPlotStroke)"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
                <circle cx="106" cy="41" r="3.2" fill="#1D4ED8" stroke="#FFFFFF" strokeWidth="1.5" />
                <circle cx="194" cy="34" r="3.2" fill="#0284C7" stroke="#FFFFFF" strokeWidth="1.5" />
                <text
                  x="250"
                  y="11"
                  textAnchor="end"
                  fontSize="9"
                  fill="#475569"
                  fontFamily="IBM Plex Mono, monospace"
                >
                  f(x) = e^(-ax) sin(x)
                </text>
              </svg>
            </div>

            <p className="text-xs text-[#475569] leading-relaxed">
              Plots, circuits, optics &amp; organic rings generated from text expressions.
            </p>
          </button>

          {/* Row 2 of Bento Grid: 3 Capability Feature Tiles */}
          <div className="lg:col-span-4 rounded-2xl border border-[#DDD8F5] bg-gradient-to-br from-[#F5F3FF] via-white to-[#ECEFFE] p-5 flex flex-col justify-between gap-4">
            <div className="flex items-center gap-2">
              <Globe2 className="w-4 h-4 text-[#4F46E5] shrink-0" />
              <h2 className="font-display text-base font-bold text-[#1E1B4B]">
                Live Multilingual Switch
              </h2>
            </div>
            <div className="flex items-baseline gap-3 font-display text-lg font-bold tracking-tight text-[#312E81]">
              <span>English</span>
              <span aria-hidden="true" className="text-[#94A3B8] font-normal text-sm">
                ·
              </span>
              <span>हिन्दी</span>
              <span aria-hidden="true" className="text-[#94A3B8] font-normal text-sm">
                ·
              </span>
              <span>தமிழ்</span>
            </div>
            <p className="text-xs text-[#475569] leading-relaxed">
              Switch languages mid-exam without clearing saved responses or resetting your timer.
            </p>
          </div>

          <button
            type="button"
            onClick={onOpenProctoring}
            className="lg:col-span-4 text-left rounded-2xl border border-[#CBECE0] bg-gradient-to-br from-[#ECFDF5] via-white to-[#EAFBF5] p-5 flex flex-col justify-between gap-4 transition-transform duration-200 hover:-translate-y-0.5 hover:border-[#6EE7B7] cursor-pointer group"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#047857] shrink-0" />
                <h2 className="font-display text-base font-bold text-[#064E3B]">
                  Strict Anti-Cheat Monitor
                </h2>
              </div>
              <ArrowUpRight className="w-4 h-4 text-[#047857] shrink-0 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </div>
            <p className="text-xs text-[#3F5563] leading-relaxed">
              Fullscreen lock, tab-switch duration logs, clipboard blocks, and strike-based auto-termination.
            </p>
            <span className="text-xs font-semibold text-[#047857]">
              Inspect proctoring dashboard →
            </span>
          </button>

          <button
            type="button"
            onClick={personalAttempts.length > 0 ? onOpenResults : () => onSelectTest(tests[0])}
            className="lg:col-span-4 text-left rounded-2xl border border-[#F2DFBE] bg-gradient-to-br from-[#FFFBEB] via-white to-[#FFF4E5] p-5 flex flex-col justify-between gap-4 transition-transform duration-200 hover:-translate-y-0.5 hover:border-[#FCD34D] cursor-pointer group"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#B45309] shrink-0" />
                <h2 className="font-display text-base font-bold text-[#78350F]">
                  Diagnostic Time Analysis
                </h2>
              </div>
              <ArrowUpRight className="w-4 h-4 text-[#B45309] shrink-0 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </div>
            <div className="space-y-1.5" aria-hidden="true">
              <div className="h-2.5 w-full rounded-full overflow-hidden flex bg-[#FDE68A]/35">
                <div className="h-full bg-gradient-to-r from-[#047857] to-[#10B981]" style={{ width: '56%' }} />
                <div className="h-full bg-gradient-to-r from-[#F59E0B] to-[#D97706]" style={{ width: '26%' }} />
                <div className="h-full bg-gradient-to-r from-[#DC2626] to-[#B91C1C]" style={{ width: '18%' }} />
              </div>
              <div className="flex justify-between text-[11px] font-mono text-[#78350F]/80">
                <span>Fast &amp; correct</span>
                <span>Slow traps</span>
              </div>
            </div>
            <p className="text-xs text-[#574936] leading-relaxed">
              Separate rushed errors from time-sink questions with topic-level accuracy reports.
            </p>
          </button>
        </section>

        {/* Filter Bar & Bento Mock Test Catalog */}
        <section className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#142033]">
                Available Mock Tests
              </h2>
              <p className="text-sm text-[#526075] mt-0.5">
                Select a paper to review official instructions and start your timed exam session.
              </p>
            </div>
            <div
              className="inline-flex items-center gap-1 p-1 bg-white/85 border border-[#DFE3EA] rounded-xl self-start backdrop-blur-xs"
              role="tablist"
              aria-label="Filter tests by exam"
            >
              {(
                [
                  ['ALL', 'All Exams'],
                  ['JEE_MAIN', 'JEE Main'],
                  ['JEE_ADV', 'JEE Advanced'],
                  ['NEET_UG', 'NEET UG'],
                ] as [FilterTrack, string][]
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={filter === key}
                  onClick={() => setFilter(key)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    filter === key
                      ? 'bg-gradient-to-r from-[#1D4ED8] to-[#2563EB] text-white'
                      : 'text-[#526075] hover:text-[#142033]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {filtered.map((test, index) => {
              const totalMarks = test.questions.reduce((acc, q) => acc + q.positiveMarks, 0);
              const pastForTest = personalAttempts.filter((a) => a.testId === test.id);
              const bestForTest =
                pastForTest.length > 0 ? Math.max(...pastForTest.map((a) => a.score)) : null;
              const subjects = getUniqueSubjects(test);
              const theme = getTestSurface(test.examType);

              const spanClass =
                filter !== 'ALL'
                  ? 'lg:col-span-12'
                  : index === 0
                    ? 'lg:col-span-7'
                    : index === 1
                      ? 'lg:col-span-5'
                      : 'lg:col-span-12';

              const isWideRow = filter !== 'ALL' || index === 2;

              return (
                <article
                  key={test.id}
                  className={`${spanClass} rounded-2xl border p-6 flex flex-col justify-between transition-all duration-200 hover:-translate-y-0.5 ${theme.card}`}
                >
                  <div
                    className={
                      isWideRow
                        ? 'grid grid-cols-1 lg:grid-cols-12 gap-6 items-center'
                        : 'space-y-4'
                    }
                  >
                    <div className={isWideRow ? 'lg:col-span-7 space-y-3' : 'space-y-3'}>
                      {/* Clean unboxed metadata line */}
                      <div className={`flex flex-wrap items-center gap-2 text-xs font-medium ${theme.subtext}`}>
                        <span className={theme.accentText}>{EXAM_TYPE_LABELS[test.examType]}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">{test.code}</span>
                        <span aria-hidden="true">·</span>
                        <span>{test.difficulty}</span>
                      </div>

                      <div>
                        <h3 className={`font-display text-xl sm:text-[22px] font-bold leading-snug ${theme.heading}`}>
                          {test.title}
                        </h3>
                        <p className={`text-xs mt-1 ${theme.subtext}`}>{test.subtitle}</p>
                      </div>

                      <p className={`text-sm leading-relaxed ${theme.muted} max-w-[62ch]`}>
                        {test.description}
                      </p>

                      <p className={`text-xs ${theme.subtext}`}>
                        <span className={`font-semibold ${theme.meta}`}>Sections:</span>{' '}
                        {subjects.join(' · ')}
                      </p>
                    </div>

                    <div className={isWideRow ? 'lg:col-span-5 space-y-4' : 'space-y-4'}>
                      <dl className={`grid grid-cols-3 gap-3 py-3.5 border-y text-xs ${theme.divider}`}>
                        <div>
                          <dt className={theme.subtext}>Duration</dt>
                          <dd className={`font-mono text-sm font-semibold tabular-nums mt-0.5 ${theme.meta}`}>
                            {formatDuration(test.durationSec)}
                          </dd>
                        </div>
                        <div>
                          <dt className={theme.subtext}>Questions</dt>
                          <dd className={`font-mono text-sm font-semibold tabular-nums mt-0.5 ${theme.meta}`}>
                            {test.questions.length} Qs
                          </dd>
                        </div>
                        <div>
                          <dt className={theme.subtext}>Max Marks</dt>
                          <dd className={`font-mono text-sm font-semibold tabular-nums mt-0.5 ${theme.meta}`}>
                            {totalMarks}
                          </dd>
                        </div>
                      </dl>

                      <div className={`text-xs space-y-1 ${theme.subtext}`}>
                        <p>
                          <span className={`font-semibold ${theme.meta}`}>Marking:</span>{' '}
                          {test.markingSummary}
                        </p>
                        <p>
                          <span className={`font-semibold ${theme.meta}`}>Languages:</span>{' '}
                          {test.languages.map((l) => LANGUAGE_LABELS[l].split(' ')[0]).join(' · ')}
                        </p>
                        <p>
                          <span className={`font-semibold ${theme.meta}`}>Proctor limit:</span>{' '}
                          <span className={test.examType === 'JEE_ADV' ? theme.accentText : undefined}>
                            {test.maxViolationsBeforeAutoSubmit} strikes before auto-submit
                          </span>
                        </p>
                      </div>

                      {isWideRow && (
                        <div className="flex items-center justify-between gap-3 pt-1">
                          <span className={`text-xs font-mono tabular-nums ${theme.subtext}`}>
                            {bestForTest !== null
                              ? `Best: ${bestForTest}/${totalMarks}`
                              : 'Not attempted'}
                          </span>
                          <button
                            type="button"
                            onClick={() => onSelectTest(test)}
                            className={`inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${theme.button}`}
                          >
                            Start Test
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {!isWideRow && (
                    <div className="mt-5 flex items-center justify-between gap-3 pt-2">
                      <span className={`text-xs font-mono tabular-nums ${theme.subtext}`}>
                        {bestForTest !== null
                          ? `Best: ${bestForTest}/${totalMarks}`
                          : 'Not attempted'}
                      </span>
                      <button
                        type="button"
                        onClick={() => onSelectTest(test)}
                        className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${theme.button}`}
                      >
                        Start Test
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
};
