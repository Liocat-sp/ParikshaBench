import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  CheckCircle2,
  Search,
  ShieldAlert,
  ShieldCheck,
  X,
  Ban,
} from 'lucide-react';
import { EXAM_TYPE_LABELS } from '../data/tests';
import type { AttemptRecord, ExamType, ReviewStatus, RiskLevel } from '../types/exam';
import { formatDuration } from '../utils/examEngine';
import { VIOLATION_META } from '../utils/proctoring';

interface ProctoringDashboardProps {
  attempts: AttemptRecord[];
  onUpdateReview: (attemptId: string, status: ReviewStatus, note: string) => void;
  onLoadEventsForAttempt: (attempt: AttemptRecord) => Promise<void>;
}

export const ProctoringDashboard: React.FC<ProctoringDashboardProps> = ({
  attempts,
  onUpdateReview,
  onLoadEventsForAttempt,
}) => {
  const [riskFilter, setRiskFilter] = useState<'ALL' | RiskLevel>('ALL');
  const [examFilter, setExamFilter] = useState<'ALL' | ExamType>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draftNote, setDraftNote] = useState('');

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return attempts.filter((a) => {
      if (riskFilter !== 'ALL' && a.riskLevel !== riskFilter) return false;
      if (examFilter !== 'ALL' && a.examType !== examFilter) return false;
      if (q && !a.candidateName.toLowerCase().includes(q) && !a.testTitle.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [attempts, riskFilter, examFilter, searchQuery]);

  const kpis = useMemo(() => {
    const total = attempts.length;
    const avgIntegrity =
      total > 0 ? Math.round(attempts.reduce((s, a) => s + a.integrityScore, 0) / total) : 100;
    const highRisk = attempts.filter((a) => a.riskLevel === 'high').length;
    const autoTerm = attempts.filter((a) => a.status === 'auto_terminated').length;
    const tabSwitches = attempts.reduce((s, a) => s + (a.violationSummary.TAB_SWITCH ?? 0), 0);
    const fsExits = attempts.reduce((s, a) => s + (a.violationSummary.FULLSCREEN_EXIT ?? 0), 0);
    return { total, avgIntegrity, highRisk, autoTerm, tabSwitches, fsExits };
  }, [attempts]);

  const violationChartData = useMemo(() => {
    const tally: Record<string, number> = {};
    for (const a of attempts) {
      for (const [key, count] of Object.entries(a.violationSummary)) {
        tally[key] = (tally[key] ?? 0) + count;
      }
    }
    return Object.entries(tally)
      .map(([type, count]) => ({
        name: VIOLATION_META[type as keyof typeof VIOLATION_META]?.label ?? type,
        count,
      }))
      .sort((a, b) => b.count - a.count);
  }, [attempts]);

  const riskChartData = useMemo(() => {
    const low = attempts.filter((a) => a.riskLevel === 'low').length;
    const moderate = attempts.filter((a) => a.riskLevel === 'moderate').length;
    const high = attempts.filter((a) => a.riskLevel === 'high').length;
    return [
      { tier: 'Low Risk (80–100%)', count: low, color: '#047857' },
      { tier: 'Moderate (50–79%)', count: moderate, color: '#B45309' },
      { tier: 'High Risk (<50%)', count: high, color: '#B91C1C' },
    ];
  }, [attempts]);

  const selectedAttempt = attempts.find((a) => a.attemptId === selectedId) ?? null;

  const openDrawer = async (attempt: AttemptRecord) => {
    setSelectedId(attempt.attemptId);
    setDraftNote(attempt.reviewerNote);
    await onLoadEventsForAttempt(attempt);
  };

  const applyDecision = (status: ReviewStatus) => {
    if (!selectedAttempt) return;
    onUpdateReview(selectedAttempt.attemptId, status, draftNote);
  };

  const riskBadge = (level: RiskLevel) => {
    if (level === 'low') {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#047857]">
          <ShieldCheck className="w-3.5 h-3.5" /> Low Risk
        </span>
      );
    }
    if (level === 'moderate') {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#B45309]">
          <AlertTriangle className="w-3.5 h-3.5" /> Moderate
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#B91C1C]">
        <ShieldAlert className="w-3.5 h-3.5" /> High Risk
      </span>
    );
  };

  return (
    <div className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="space-y-1">
        <p className="text-xs font-medium text-[#526075]">
          Examination Integrity Center · Automated Violation Logs &amp; Reviewer Actions
        </p>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#142033]">
          Proctoring Reports Dashboard
        </h1>
        <p className="text-sm text-[#526075] max-w-[68ch]">
          Monitors live candidate submissions alongside sample cohort logs to surface tab switches, fullscreen exits, clipboard blocks, and auto-terminated sessions.
        </p>
      </div>

      {/* KPI Strip */}
      <section className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 bg-white border border-[#DFE3EA] rounded-lg p-5">
        <div>
          <p className="text-xs text-[#526075]">Sessions Monitored</p>
          <p className="font-mono text-2xl font-bold text-[#142033] tabular-nums mt-1">{kpis.total}</p>
        </div>
        <div>
          <p className="text-xs text-[#526075]">Avg. Integrity</p>
          <p className="font-mono text-2xl font-bold text-[#047857] tabular-nums mt-1">
            {kpis.avgIntegrity}%
          </p>
        </div>
        <div>
          <p className="text-xs text-[#526075]">High-Risk Flagged</p>
          <p className="font-mono text-2xl font-bold text-[#B91C1C] tabular-nums mt-1">{kpis.highRisk}</p>
        </div>
        <div>
          <p className="text-xs text-[#526075]">Tab Switches</p>
          <p className="font-mono text-2xl font-bold text-[#B45309] tabular-nums mt-1">
            {kpis.tabSwitches}
          </p>
        </div>
        <div>
          <p className="text-xs text-[#526075]">Fullscreen Exits</p>
          <p className="font-mono text-2xl font-bold text-[#B45309] tabular-nums mt-1">{kpis.fsExits}</p>
        </div>
        <div>
          <p className="text-xs text-[#526075]">Auto-Terminated</p>
          <p className="font-mono text-2xl font-bold text-[#142033] tabular-nums mt-1">{kpis.autoTerm}</p>
        </div>
      </section>

      {/* Analytics Charts */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-[#DFE3EA] rounded-lg p-5">
          <h2 className="font-display text-base font-bold text-[#142033]">Violation Frequency by Type</h2>
          <p className="text-xs text-[#526075] mt-0.5 mb-4">Aggregated events across all monitored sessions.</p>
          <div className="h-[240px] w-full">
            {violationChartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={violationChartData} layout="vertical" margin={{ top: 4, right: 20, left: 4, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EEF1F5" />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                  <YAxis type="category" dataKey="name" width={156} tick={{ fontSize: 11, fill: '#334155' }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#1D4ED8" radius={[0, 3, 3, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-sm text-[#64748B]">
                No violations recorded yet.
              </div>
            )}
          </div>
        </div>

        <div className="bg-white border border-[#DFE3EA] rounded-lg p-5">
          <h2 className="font-display text-base font-bold text-[#142033]">Cohort Risk Distribution</h2>
          <p className="text-xs text-[#526075] mt-0.5 mb-4">Sessions grouped by weighted integrity score.</p>
          <div className="h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={riskChartData} margin={{ top: 8, right: 20, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EEF1F5" />
                <XAxis dataKey="tier" tick={{ fontSize: 11, fill: '#334155' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip />
                <Bar dataKey="count" radius={[3, 3, 0, 0]}>
                  {riskChartData.map((entry, idx) => (
                    <Cell key={idx} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Filter & Candidate Table */}
      <section className="bg-white border border-[#DFE3EA] rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-[#EEF1F5] flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="inline-flex items-center gap-1 p-1 bg-[#EEF1F5] rounded-lg self-start" role="tablist" aria-label="Filter by risk level">
            {(
              [
                ['ALL', 'All'],
                ['low', 'Low Risk'],
                ['moderate', 'Moderate'],
                ['high', 'High Risk'],
              ] as ['ALL' | RiskLevel, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={riskFilter === key}
                onClick={() => setRiskFilter(key)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap cursor-pointer ${
                  riskFilter === key ? 'bg-white text-[#142033] shadow-xs' : 'text-[#526075]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <label className="relative">
              <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search candidate or paper..."
                aria-label="Search proctoring reports"
                className="pl-8 pr-3 py-1.5 text-xs border border-[#CBD5E1] rounded-md bg-white text-[#142033] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8] w-56"
              />
            </label>
            <select
              aria-label="Filter by exam type"
              value={examFilter}
              onChange={(e) => setExamFilter(e.target.value as 'ALL' | ExamType)}
              className="px-3 py-1.5 text-xs border border-[#CBD5E1] rounded-md bg-white text-[#142033]"
            >
              <option value="ALL">All Exams</option>
              <option value="JEE_MAIN">JEE Main</option>
              <option value="JEE_ADV">JEE Advanced</option>
              <option value="NEET_UG">NEET UG</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#FAFBFC] text-xs text-[#526075] border-b border-[#EEF1F5]">
              <tr>
                <th className="text-left px-5 py-2.5 font-semibold">Candidate</th>
                <th className="text-left px-4 py-2.5 font-semibold">Exam Paper</th>
                <th className="text-right px-4 py-2.5 font-semibold">Score</th>
                <th className="text-right px-4 py-2.5 font-semibold">Integrity</th>
                <th className="text-left px-4 py-2.5 font-semibold">Risk Tier</th>
                <th className="text-right px-4 py-2.5 font-semibold">Violations</th>
                <th className="text-left px-4 py-2.5 font-semibold">Review Status</th>
                <th className="text-right px-5 py-2.5 font-semibold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF1F5]">
              {filtered.map((a) => (
                <tr key={a.attemptId} className="hover:bg-[#FAFBFC]">
                  <td className="px-5 py-3">
                    <p className="font-semibold text-[#142033]">{a.candidateName}</p>
                    <p className="text-[11px] text-[#64748B]">
                      {a.source === 'cloud' ? 'Cloud synced' : a.source === 'local' ? 'Local session' : 'Cohort record'}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="text-[#142033]">{a.testTitle}</p>
                    <p className="text-[11px] text-[#64748B]">
                      {EXAM_TYPE_LABELS[a.examType]} · {a.status === 'auto_terminated' ? 'Auto-terminated' : formatDuration(a.timeTakenSec)}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-[#142033]">
                    {a.score}/{a.maxScore}
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-bold tabular-nums text-[#142033]">
                    {a.integrityScore}%
                  </td>
                  <td className="px-4 py-3">{riskBadge(a.riskLevel)}</td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-[#334155]">
                    {a.violationCount}
                  </td>
                  <td className="px-4 py-3 text-xs capitalize font-medium text-[#334155]">
                    {a.reviewStatus}
                  </td>
                  <td className="px-5 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => openDrawer(a)}
                      className="text-xs font-semibold text-[#1D4ED8] hover:text-[#1E40AF] whitespace-nowrap cursor-pointer"
                    >
                      Inspect Log
                    </button>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-5 py-8 text-center text-sm text-[#526075]">
                    No proctoring records match your current filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Incident Timeline Drawer */}
      {selectedAttempt && (
        <div className="fixed inset-0 z-50 bg-black/45 flex justify-end" role="dialog" aria-modal="true">
          <div className="w-full max-w-lg bg-white h-full flex flex-col border-l border-[#DFE3EA]">
            <div className="px-6 py-4 border-b border-[#DFE3EA] flex items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-lg font-bold text-[#142033]">
                  {selectedAttempt.candidateName}
                </h2>
                <p className="text-xs text-[#526075]">
                  {selectedAttempt.testTitle} · Integrity {selectedAttempt.integrityScore}% ·{' '}
                  {selectedAttempt.reviewStatus}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                aria-label="Close proctoring drawer"
                className="p-1.5 rounded hover:bg-[#EEF1F5] text-[#526075] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
              {/* Summary line */}
              <dl className="grid grid-cols-3 gap-4 border-b border-[#EEF1F5] pb-4 text-xs">
                <div>
                  <dt className="text-[#64748B]">Score</dt>
                  <dd className="font-mono text-base font-bold text-[#142033] tabular-nums">
                    {selectedAttempt.score}/{selectedAttempt.maxScore}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#64748B]">Violations</dt>
                  <dd className="font-mono text-base font-bold text-[#B91C1C] tabular-nums">
                    {selectedAttempt.violationCount}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#64748B]">Duration</dt>
                  <dd className="font-mono text-base font-bold text-[#142033] tabular-nums">
                    {formatDuration(selectedAttempt.timeTakenSec)}
                  </dd>
                </div>
              </dl>

              {/* Event Timeline */}
              <div className="space-y-3">
                <h3 className="text-xs font-bold text-[#142033]">Chronological Violation Timeline</h3>
                {selectedAttempt.events.length === 0 ? (
                  <p className="text-sm text-[#047857] bg-[#ECFDF5] border border-[#A7F3D0] rounded-md p-3">
                    No integrity anomalies were detected during this exam session.
                  </p>
                ) : (
                  <ol className="space-y-2.5">
                    {selectedAttempt.events.map((ev) => {
                      const meta = VIOLATION_META[ev.type];
                      return (
                        <li key={ev.eventId} className="border border-[#DFE3EA] rounded-md p-3 space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold text-[#142033]">{meta?.label ?? ev.type}</span>
                            <span className="font-mono tabular-nums text-[#526075]">
                              +{formatDuration(ev.elapsedSec)} · Q{ev.questionNumber}
                            </span>
                          </div>
                          <p className="text-xs text-[#334155]">{ev.detail}</p>
                          <p className="text-[11px] text-[#64748B] font-mono">
                            Severity: {ev.severity} · Away: {ev.durationAwaySec}s · Weight: −{meta?.penalty ?? 0}
                          </p>
                        </li>
                      );
                    })}
                  </ol>
                )}
              </div>

              {/* Reviewer Decision */}
              <div className="space-y-3 border-t border-[#EEF1F5] pt-4">
                <label htmlFor="reviewer-note" className="block text-xs font-bold text-[#142033]">
                  Proctor Reviewer Note
                </label>
                <textarea
                  id="reviewer-note"
                  rows={3}
                  maxLength={500}
                  value={draftNote}
                  onChange={(e) => setDraftNote(e.target.value)}
                  placeholder="Document rationale for approving, flagging, or invalidating this attempt..."
                  className="w-full px-3 py-2 text-xs border border-[#CBD5E1] rounded-md text-[#142033] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                />
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => applyDecision('approved')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#047857] hover:bg-[#065F46] text-white text-xs font-semibold rounded-md cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Approve Result
                  </button>
                  <button
                    type="button"
                    onClick={() => applyDecision('flagged')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#B45309] hover:bg-[#92400E] text-white text-xs font-semibold rounded-md cursor-pointer"
                  >
                    <AlertTriangle className="w-3.5 h-3.5" />
                    Flag for Review
                  </button>
                  <button
                    type="button"
                    onClick={() => applyDecision('invalidated')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#B91C1C] hover:bg-[#991B1B] text-white text-xs font-semibold rounded-md cursor-pointer"
                  >
                    <Ban className="w-3.5 h-3.5" />
                    Invalidate
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
