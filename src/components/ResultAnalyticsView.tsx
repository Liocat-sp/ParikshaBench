import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts';
import { ArrowLeft, CheckCircle2, Globe2, MinusCircle, ShieldCheck, XCircle, AlertTriangle } from 'lucide-react';
import { LANGUAGE_LABELS } from '../data/tests';
import type { AttemptRecord, Language, MockTest } from '../types/exam';
import { calculateTestResult, formatDuration, isQuestionCorrect } from '../utils/examEngine';
import { DiagramRenderer } from './DiagramRenderer';
import { MathText } from './MathText';

interface ResultAnalyticsViewProps {
  test: MockTest;
  attempt: AttemptRecord;
  allPersonalAttempts: AttemptRecord[];
  onSelectAttempt: (attempt: AttemptRecord) => void;
  onBackToCatalog: () => void;
  onRetake: (test: MockTest) => void;
}

type ReviewFilter = 'ALL' | 'CORRECT' | 'INCORRECT' | 'UNATTEMPTED';

export const ResultAnalyticsView: React.FC<ResultAnalyticsViewProps> = ({
  test,
  attempt,
  allPersonalAttempts,
  onSelectAttempt,
  onBackToCatalog,
  onRetake,
}) => {
  const [reviewLang, setReviewLang] = useState<Language>(attempt.language);
  const [reviewFilter, setReviewFilter] = useState<ReviewFilter>('ALL');

  const analytics = useMemo(
    () => calculateTestResult(test, attempt.answers, attempt.timings),
    [test, attempt.answers, attempt.timings],
  );

  const subjectChartData = analytics.bySubject.map((s) => ({
    subject: s.subject,
    Correct: s.correct,
    Incorrect: s.incorrect,
    Unattempted: s.unattempted,
    accuracy: s.accuracy,
  }));

  const scatterData = analytics.timeOutcome.map((pt) => ({
    x: pt.timeSec,
    y: pt.number,
    outcome: pt.outcome,
    bucket: pt.bucket,
    topic: pt.topic,
    subject: pt.subject,
  }));

  const filteredQuestions = useMemo(() => {
    return test.questions.filter((q) => {
      const raw = attempt.answers[q.id];
      const attempted = raw !== null && raw !== undefined && raw.trim() !== '';
      const correct = attempted && isQuestionCorrect(q, raw);
      if (reviewFilter === 'CORRECT') return correct;
      if (reviewFilter === 'INCORRECT') return attempted && !correct;
      if (reviewFilter === 'UNATTEMPTED') return !attempted;
      return true;
    });
  }, [test.questions, attempt.answers, reviewFilter]);

  const riskText =
    attempt.riskLevel === 'low'
      ? { label: 'Low Risk', color: 'text-[#047857]' }
      : attempt.riskLevel === 'moderate'
      ? { label: 'Moderate Risk', color: 'text-[#B45309]' }
      : { label: 'High Risk', color: 'text-[#B91C1C]' };

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <button
            type="button"
            onClick={onBackToCatalog}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#526075] hover:text-[#142033] cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Mock Tests
          </button>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#142033]">
            Result Analytics — {test.title}
          </h1>
          <p className="text-xs text-[#526075]">
            Candidate: {attempt.candidateName} · {attempt.status === 'auto_terminated' ? 'Auto-terminated (proctor policy)' : 'Completed'} · Stored: {attempt.source === 'cloud' ? 'Cloud synced' : 'Local browser'}
          </p>
        </div>
        <div className="flex items-center gap-3">
          {allPersonalAttempts.length > 1 && (
            <select
              aria-label="Switch attempt record"
              value={attempt.attemptId}
              onChange={(e) => {
                const found = allPersonalAttempts.find((a) => a.attemptId === e.target.value);
                if (found) onSelectAttempt(found);
              }}
              className="px-3 py-2 text-xs font-medium bg-white border border-[#CBD5E1] rounded-md text-[#142033]"
            >
              {allPersonalAttempts.map((a) => (
                <option key={a.attemptId} value={a.attemptId}>
                  {a.testTitle} · {a.score}/{a.maxScore}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={() => onRetake(test)}
            className="px-4 py-2 bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold rounded-md whitespace-nowrap cursor-pointer"
          >
            Retake Test
          </button>
        </div>
      </div>

      {/* Primary KPI Strip */}
      <section className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 bg-white border border-[#DFE3EA] rounded-lg p-5">
        <div>
          <p className="text-xs text-[#526075]">Total Score</p>
          <p className="font-mono text-2xl font-bold text-[#142033] tabular-nums mt-1">
            {analytics.score}
            <span className="text-sm font-normal text-[#64748B]">/{analytics.maxScore}</span>
          </p>
        </div>
        <div>
          <p className="text-xs text-[#526075]">Accuracy</p>
          <p className="font-mono text-2xl font-bold text-[#047857] tabular-nums mt-1">
            {analytics.accuracy}%
          </p>
        </div>
        <div>
          <p className="text-xs text-[#526075]">Score Share</p>
          <p className="font-mono text-2xl font-bold text-[#1D4ED8] tabular-nums mt-1">
            {analytics.percentage}%
          </p>
        </div>
        <div>
          <p className="text-xs text-[#526075]">Est. Percentile</p>
          <p className="font-mono text-2xl font-bold text-[#142033] tabular-nums mt-1">
            {analytics.estimatedPercentile}
          </p>
          <p className="text-[11px] text-[#64748B] truncate">{analytics.estimatedRankRange}</p>
        </div>
        <div>
          <p className="text-xs text-[#526075]">Time Taken</p>
          <p className="font-mono text-xl font-bold text-[#142033] tabular-nums mt-1">
            {formatDuration(attempt.timeTakenSec)}
          </p>
          <p className="text-[11px] text-[#64748B]">of {formatDuration(attempt.totalDurationSec)}</p>
        </div>
        <div>
          <p className="text-xs text-[#526075]">Proctor Integrity</p>
          <p className={`font-mono text-2xl font-bold tabular-nums mt-1 ${riskText.color}`}>
            {attempt.integrityScore}%
          </p>
          <p className={`text-[11px] font-semibold flex items-center gap-1 ${riskText.color}`}>
            {attempt.riskLevel === 'low' ? <ShieldCheck className="w-3 h-3" /> : <AlertTriangle className="w-3 h-3" />}
            {riskText.label} ({attempt.violationCount} logs)
          </p>
        </div>
      </section>

      {/* Visual Analytics Grid */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Subject-wise Breakdown Chart */}
        <div className="bg-white border border-[#DFE3EA] rounded-lg p-5">
          <h2 className="font-display text-base font-bold text-[#142033]">
            Subject-wise Response Distribution
          </h2>
          <p className="text-xs text-[#526075] mt-0.5 mb-4">
            Correct, incorrect, and unattempted counts across sections.
          </p>
          <div className="h-[250px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={subjectChartData} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EEF1F5" />
                <XAxis dataKey="subject" tick={{ fontSize: 12, fill: '#334155' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip />
                <Legend
                  wrapperStyle={{ fontSize: 12 }}
                  formatter={(value) => <span className="text-[#334155] font-medium">{value}</span>}
                />
                <Bar dataKey="Correct" stackId="a" fill="#047857" radius={[0, 0, 0, 0]} />
                <Bar dataKey="Incorrect" stackId="a" fill="#B91C1C" radius={[0, 0, 0, 0]} />
                <Bar dataKey="Unattempted" stackId="a" fill="#CBD5E1" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Time vs Question Outcome Diagnostic */}
        <div className="bg-white border border-[#DFE3EA] rounded-lg p-5">
          <h2 className="font-display text-base font-bold text-[#142033]">
            Time Spent vs. Question Outcome
          </h2>
          <p className="text-xs text-[#526075] mt-0.5 mb-4">
            Spot rushed mistakes (&le;25s wrong) and slow traps (&gt;150s) across your attempt.
          </p>
          <div className="h-[250px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ top: 10, right: 18, left: -12, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EEF1F5" />
                <XAxis type="number" dataKey="x" name="Time" unit="s" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis type="number" dataKey="y" name="Question" allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                <ZAxis range={[90, 90]} />
                <Tooltip
                  cursor={{ strokeDasharray: '3 3' }}
                  formatter={(value, name) => [name === 'Time' ? `${value}s` : `Q${value}`, name]}
                />
                <Scatter name="Questions" data={scatterData}>
                  {scatterData.map((entry, idx) => (
                    <Cell
                      key={idx}
                      fill={
                        entry.outcome === 'correct'
                          ? '#047857'
                          : entry.outcome === 'incorrect'
                          ? '#B91C1C'
                          : '#94A3B8'
                      }
                    />
                  ))}
                </Scatter>
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Topic & Difficulty Mastery Tables */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white border border-[#DFE3EA] rounded-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-[#EEF1F5]">
            <h2 className="font-display text-base font-bold text-[#142033]">Topic Mastery Matrix</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#FAFBFC] text-xs text-[#526075] border-b border-[#EEF1F5]">
                <tr>
                  <th className="text-left px-5 py-2.5 font-semibold">Subject</th>
                  <th className="text-left px-4 py-2.5 font-semibold">Topic</th>
                  <th className="text-right px-4 py-2.5 font-semibold">Correct</th>
                  <th className="text-right px-4 py-2.5 font-semibold">Wrong</th>
                  <th className="text-right px-5 py-2.5 font-semibold">Accuracy</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF1F5]">
                {analytics.byTopic.map((t) => (
                  <tr key={`${t.subject}-${t.topic}`} className="hover:bg-[#FAFBFC]">
                    <td className="px-5 py-2.5 text-[#526075]">{t.subject}</td>
                    <td className="px-4 py-2.5 font-medium text-[#142033]">{t.topic}</td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#047857]">{t.correct}</td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#B91C1C]">{t.incorrect}</td>
                    <td className="px-5 py-2.5 text-right font-mono tabular-nums font-semibold text-[#142033]">
                      {t.correct + t.incorrect > 0 ? `${t.accuracy}%` : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-white border border-[#DFE3EA] rounded-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-[#EEF1F5]">
            <h2 className="font-display text-base font-bold text-[#142033]">Difficulty Breakdown</h2>
          </div>
          <div className="divide-y divide-[#EEF1F5]">
            {analytics.byDifficulty.map((d) => (
              <div key={d.difficulty} className="px-5 py-4 space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-semibold text-[#142033]">{d.difficulty}</span>
                  <span className="font-mono text-xs tabular-nums text-[#526075]">
                    {d.correct}C · {d.incorrect}W · {d.unattempted}S ({d.correct + d.incorrect > 0 ? `${d.accuracy}%` : '—'})
                  </span>
                </div>
                <div className="h-2 bg-[#EEF1F5] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#1D4ED8] rounded-full"
                    style={{ width: `${d.correct + d.incorrect > 0 ? d.accuracy : 0}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Question-by-Question Review & Solutions */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="font-display text-xl font-bold text-[#142033]">Detailed Solution Review</h2>
          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex items-center gap-1 p-1 bg-[#EEF1F5] rounded-lg" role="tablist" aria-label="Filter solutions">
              {(
                [
                  ['ALL', 'All'],
                  ['CORRECT', 'Correct'],
                  ['INCORRECT', 'Incorrect'],
                  ['UNATTEMPTED', 'Skipped'],
                ] as [ReviewFilter, string][]
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={reviewFilter === key}
                  onClick={() => setReviewFilter(key)}
                  className={`px-3 py-1 text-xs font-semibold rounded-md whitespace-nowrap cursor-pointer ${
                    reviewFilter === key ? 'bg-white text-[#142033] shadow-xs' : 'text-[#526075]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <label className="inline-flex items-center gap-1.5 text-xs text-[#526075]">
              <Globe2 className="w-3.5 h-3.5" />
              <select
                aria-label="Solution language"
                value={reviewLang}
                onChange={(e) => setReviewLang(e.target.value as Language)}
                className="bg-white border border-[#CBD5E1] rounded-md px-2.5 py-1.5 text-xs text-[#142033]"
              >
                {test.languages.map((l) => (
                  <option key={l} value={l}>
                    {LANGUAGE_LABELS[l].split(' ')[0]}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        <div className="space-y-4">
          {filteredQuestions.map((q) => {
            const raw = attempt.answers[q.id];
            const attempted = raw !== null && raw !== undefined && raw.trim() !== '';
            const correct = attempted && isQuestionCorrect(q, raw);
            const timeSec = attempt.timings[q.id] ?? 0;

            return (
              <article key={q.id} className="bg-white border border-[#DFE3EA] rounded-lg p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs pb-3 border-b border-[#EEF1F5]">
                  <div className="flex items-center gap-2 font-medium text-[#526075]">
                    <span className="font-mono font-bold text-[#142033]">Q{q.number}</span>
                    <span aria-hidden="true">·</span>
                    <span>{q.subject}</span>
                    <span aria-hidden="true">·</span>
                    <span>{q.topic}</span>
                    <span aria-hidden="true">·</span>
                    <span>{q.difficulty}</span>
                  </div>
                  <div className="flex items-center gap-3 font-mono tabular-nums">
                    <span className="text-[#526075]">{timeSec}s spent</span>
                    {!attempted ? (
                      <span className="inline-flex items-center gap-1 font-sans font-semibold text-[#64748B]">
                        <MinusCircle className="w-3.5 h-3.5" /> Unattempted (0)
                      </span>
                    ) : correct ? (
                      <span className="inline-flex items-center gap-1 font-sans font-semibold text-[#047857]">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Correct (+{q.positiveMarks})
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 font-sans font-semibold text-[#B91C1C]">
                        <XCircle className="w-3.5 h-3.5" /> Incorrect (−{q.negativeMarks})
                      </span>
                    )}
                  </div>
                </div>

                <p className="text-[15px] text-[#142033] leading-relaxed">
                  <MathText text={q.text[reviewLang]} />
                </p>

                {q.diagram && <DiagramRenderer spec={q.diagram} />}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-[#FAFBFC] border border-[#EEF1F5] rounded-md p-3.5">
                  <div>
                    <span className="text-[#64748B]">Your response:</span>{' '}
                    <span className="font-mono font-semibold text-[#142033]">
                      {attempted ? raw : 'Not answered'}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#64748B]">Correct answer:</span>{' '}
                    <span className="font-mono font-semibold text-[#047857]">{q.correctAnswer}</span>
                  </div>
                </div>

                <div className="bg-[#F8FAFC] border border-[#DFE3EA] rounded-md p-4 text-sm text-[#334155] leading-relaxed">
                  <p className="text-xs font-bold text-[#142033] mb-1">Step-by-Step Explanation</p>
                  <MathText text={q.solution[reviewLang]} />
                </div>
              </article>
            );
          })}
          {filteredQuestions.length === 0 && (
            <div className="bg-white border border-[#DFE3EA] rounded-lg p-8 text-center text-sm text-[#526075]">
              No questions match this filter.
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
