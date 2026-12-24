import test from 'node:test';
import assert from 'node:assert/strict';
import { MOCK_TESTS } from '../data/tests';
import {
  calculateTestResult,
  classifyTimeBucket,
  formatDuration,
  isQuestionCorrect,
} from './examEngine';

test('grades MCQ and numerical questions accurately with tolerance', () => {
  const jee = MOCK_TESTS[0];
  const mcq = jee.questions.find((q) => q.type === 'MCQ')!;
  const num = jee.questions.find((q) => q.id === 'jm-c3')!; // answer 1.1 tol 0.02

  assert.equal(isQuestionCorrect(mcq, 'A'), true);
  assert.equal(isQuestionCorrect(mcq, 'a'), true);
  assert.equal(isQuestionCorrect(mcq, 'B'), false);
  assert.equal(isQuestionCorrect(mcq, null), false);

  assert.equal(isQuestionCorrect(num, '1.1'), true);
  assert.equal(isQuestionCorrect(num, '1.11'), true);
  assert.equal(isQuestionCorrect(num, '1.5'), false);
});

test('calculates total score with +4 / -1 / 0 marking scheme and subject stats', () => {
  const jee = MOCK_TESTS[0];
  // Answer Q1 correctly (+4), Q2 wrong (-1), Q3 numerical correctly (+4)
  const answers: Record<string, string | null> = {
    'jm-p1': 'A',
    'jm-p2': 'C',
    'jm-p3': '10',
  };
  const timings: Record<string, number> = {
    'jm-p1': 45,
    'jm-p2': 18,
    'jm-p3': 80,
  };

  const result = calculateTestResult(jee, answers, timings);
  assert.equal(result.score, 7);
  assert.equal(result.correctCount, 2);
  assert.equal(result.incorrectCount, 1);
  assert.equal(result.unattemptedCount, jee.questions.length - 3);
  assert.equal(result.accuracy, 67);

  const physics = result.bySubject.find((s) => s.subject === 'Physics')!;
  assert.equal(physics.score, 7);
  assert.equal(physics.correct, 2);
  assert.equal(physics.incorrect, 1);
});

test('classifies time-vs-outcome buckets and formats durations cleanly', () => {
  assert.equal(classifyTimeBucket(20, 'incorrect'), 'Rushed Mistake');
  assert.equal(classifyTimeBucket(180, 'incorrect'), 'Slow Trap');
  assert.equal(classifyTimeBucket(60, 'correct'), 'Ideal Solve');
  assert.equal(classifyTimeBucket(190, 'correct'), 'Slow Correct');
  assert.equal(classifyTimeBucket(0, 'unattempted'), 'Skipped');

  assert.equal(formatDuration(125), '02:05');
  assert.equal(formatDuration(3661), '01:01:01');
});
