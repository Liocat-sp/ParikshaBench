import type {
  DetailedResultAnalytics,
  Difficulty,
  DifficultyStats,
  MockTest,
  Question,
  SubjectName,
  SubjectStats,
  TimeOutcomePoint,
  TopicStats,
} from '../types/exam';

export function isQuestionCorrect(question: Question, rawAnswer: string | null | undefined): boolean {
  if (rawAnswer === null || rawAnswer === undefined || rawAnswer.trim() === '') return false;
  if (question.type === 'MCQ') {
    return rawAnswer.trim().toUpperCase() === question.correctAnswer.trim().toUpperCase();
  }
  const parsed = Number(rawAnswer.trim());
  const expected = Number(question.correctAnswer.trim());
  if (!Number.isFinite(parsed) || !Number.isFinite(expected)) return false;
  const tol = question.numericTolerance ?? 0.01;
  return Math.abs(parsed - expected) <= tol;
}

export function estimatePercentile(score: number, mean: number, stdDev: number): number {
  const safeStd = Math.max(1, stdDev);
  const z = (score - mean) / safeStd;
  // Smooth logistic approximation of standard normal CDF
  const cdf = 1 / (1 + Math.exp(-1.702 * z));
  const clamped = Math.max(1.2, Math.min(99.9, cdf * 100));
  return Number(clamped.toFixed(1));
}

export function formatRankRange(percentile: number, examType: MockTest['examType']): string {
  const poolSize = examType === 'NEET_UG' ? 2200000 : examType === 'JEE_MAIN' ? 1250000 : 190000;
  const est = Math.max(1, Math.round(((100 - percentile) / 100) * poolSize));
  if (est <= 1000) return `AIR ~${est.toLocaleString('en-IN')}`;
  const low = Math.max(1, Math.round(est * 0.9));
  const high = Math.round(est * 1.12);
  return `AIR ${low.toLocaleString('en-IN')} – ${high.toLocaleString('en-IN')}`;
}

export function classifyTimeBucket(
  timeSec: number,
  outcome: 'correct' | 'incorrect' | 'unattempted',
): TimeOutcomePoint['bucket'] {
  if (outcome === 'unattempted') return 'Skipped';
  if (outcome === 'correct') {
    return timeSec > 150 ? 'Slow Correct' : 'Ideal Solve';
  }
  return timeSec <= 25 ? 'Rushed Mistake' : 'Slow Trap';
}

export function calculateTestResult(
  test: MockTest,
  answers: Record<string, string | null>,
  timings: Record<string, number>,
): DetailedResultAnalytics {
  let score = 0;
  let maxScore = 0;
  let correctCount = 0;
  let incorrectCount = 0;
  let unattemptedCount = 0;

  const subjectMap = new Map<SubjectName, SubjectStats>();
  const topicMap = new Map<string, TopicStats>();
  const diffMap = new Map<Difficulty, DifficultyStats>();
  const timeOutcome: TimeOutcomePoint[] = [];

  for (const subject of test.subjects) {
    subjectMap.set(subject, {
      subject,
      score: 0,
      maxScore: 0,
      correct: 0,
      incorrect: 0,
      unattempted: 0,
      accuracy: 0,
      avgTimeSec: 0,
      totalTimeSec: 0,
    });
  }

  for (const d of ['Easy', 'Medium', 'Hard'] as Difficulty[]) {
    diffMap.set(d, { difficulty: d, correct: 0, incorrect: 0, unattempted: 0, accuracy: 0 });
  }

  for (const q of test.questions) {
    const raw = answers[q.id];
    const attempted = raw !== null && raw !== undefined && raw.trim() !== '';
    const timeSec = Math.max(0, Math.round(timings[q.id] ?? 0));
    maxScore += q.positiveMarks;

    let subj = subjectMap.get(q.subject);
    if (!subj) {
      subj = {
        subject: q.subject,
        score: 0,
        maxScore: 0,
        correct: 0,
        incorrect: 0,
        unattempted: 0,
        accuracy: 0,
        avgTimeSec: 0,
        totalTimeSec: 0,
      };
      subjectMap.set(q.subject, subj);
    }
    subj.maxScore += q.positiveMarks;
    subj.totalTimeSec += timeSec;

    const topicKey = `${q.subject}::${q.topic}`;
    let top = topicMap.get(topicKey);
    if (!top) {
      top = {
        subject: q.subject,
        topic: q.topic,
        correct: 0,
        incorrect: 0,
        unattempted: 0,
        accuracy: 0,
      };
      topicMap.set(topicKey, top);
    }

    const diff = diffMap.get(q.difficulty)!;

    let outcome: 'correct' | 'incorrect' | 'unattempted';
    if (!attempted) {
      outcome = 'unattempted';
      unattemptedCount++;
      subj.unattempted++;
      top.unattempted++;
      diff.unattempted++;
    } else if (isQuestionCorrect(q, raw)) {
      outcome = 'correct';
      correctCount++;
      score += q.positiveMarks;
      subj.correct++;
      subj.score += q.positiveMarks;
      top.correct++;
      diff.correct++;
    } else {
      outcome = 'incorrect';
      incorrectCount++;
      score -= q.negativeMarks;
      subj.incorrect++;
      subj.score -= q.negativeMarks;
      top.incorrect++;
      diff.incorrect++;
    }

    timeOutcome.push({
      questionId: q.id,
      number: q.number,
      subject: q.subject,
      topic: q.topic,
      timeSec,
      outcome,
      bucket: classifyTimeBucket(timeSec, outcome),
    });
  }

  const bySubject: SubjectStats[] = Array.from(subjectMap.values()).map((s) => {
    const att = s.correct + s.incorrect;
    const totalQs = att + s.unattempted;
    return {
      ...s,
      accuracy: att > 0 ? Math.round((s.correct / att) * 100) : 0,
      avgTimeSec: totalQs > 0 ? Math.round(s.totalTimeSec / totalQs) : 0,
    };
  });

  const byTopic: TopicStats[] = Array.from(topicMap.values()).map((t) => {
    const att = t.correct + t.incorrect;
    return {
      ...t,
      accuracy: att > 0 ? Math.round((t.correct / att) * 100) : 0,
    };
  });

  const byDifficulty: DifficultyStats[] = (['Easy', 'Medium', 'Hard'] as Difficulty[]).map((d) => {
    const entry = diffMap.get(d)!;
    const att = entry.correct + entry.incorrect;
    return {
      ...entry,
      accuracy: att > 0 ? Math.round((entry.correct / att) * 100) : 0,
    };
  });

  const attemptedTotal = correctCount + incorrectCount;
  const accuracy = attemptedTotal > 0 ? Math.round((correctCount / attemptedTotal) * 100) : 0;
  const percentage = maxScore > 0 ? Number(((score / maxScore) * 100).toFixed(1)) : 0;

  // Scale benchmark parameters to match actual test maxScore
  const estimatedPercentile = estimatePercentile(score, test.benchmarkMean, test.benchmarkStdDev);

  return {
    score,
    maxScore,
    percentage,
    correctCount,
    incorrectCount,
    unattemptedCount,
    accuracy,
    estimatedPercentile,
    estimatedRankRange: formatRankRange(estimatedPercentile, test.examType),
    bySubject,
    byTopic,
    byDifficulty,
    timeOutcome,
  };
}

export function formatDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (hrs > 0) return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
  return `${pad(mins)}:${pad(secs)}`;
}
