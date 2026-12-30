import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ENGINE_PROTOCOL_CHANNEL,
  buildSubmitPayload,
  clearAnswerState,
  countPaletteStatuses,
  createEngineMessage,
  createHostMessage,
  createInitialEngineState,
  isOriginAllowed,
  navigateState,
  normalizeEngineTest,
  parseEngineMessage,
  parseHostMessage,
  resolveLocalizedValue,
  saveAnswerState,
  tickTimerState,
  validateEngineTest,
} from '../index';
import type { MockTest } from '../types';

const minimalRawTest = {
  id: 'ext-demo-01',
  title: 'External Demo Paper',
  durationSec: 600,
  questions: [
    {
      id: 'q1',
      number: 1,
      subject: 'Physics',
      type: 'MCQ',
      positiveMarks: 4,
      negativeMarks: 1,
      text: { en: 'Force is $F = ma$.', hi: '', ta: '' },
      options: [
        { id: 'A', text: { en: 'True', hi: '', ta: '' } },
        { id: 'B', text: { en: 'False', hi: '', ta: '' } },
      ],
      correctAnswer: 'A',
    },
    {
      id: 'q2',
      number: 2,
      subject: 'Mathematics',
      type: 'NUMERICAL',
      positiveMarks: 4,
      negativeMarks: 0,
      text: { en: 'Compute $2 + 3$.', hi: '', ta: '' },
      correctAnswer: '5',
    },
  ],
} as unknown as MockTest;

test('isOriginAllowed enforces exact origins, wildcard subdomains, and rejects mismatches', () => {
  assert.equal(isOriginAllowed('https://lms.example.com', ['https://lms.example.com']), true);
  assert.equal(isOriginAllowed('https://evil.com', ['https://lms.example.com']), false);
  assert.equal(isOriginAllowed('https://app.partner.edu', ['https://*.partner.edu']), true);
  assert.equal(isOriginAllowed('https://partner.edu.evil.com', ['https://*.partner.edu']), false);
  assert.equal(isOriginAllowed('http://localhost:5173', ['*']), true);
  assert.equal(isOriginAllowed('', ['*']), false);
});

test('parseHostMessage and parseEngineMessage validate protocol channel and type strictly', () => {
  const initMsg = createHostMessage('ENGINE_INIT', { test: minimalRawTest, candidateName: 'Test' });
  assert.equal(initMsg.channel, ENGINE_PROTOCOL_CHANNEL);
  assert.deepEqual(parseHostMessage(initMsg), initMsg);
  assert.equal(parseHostMessage({ channel: 'wrong', type: 'ENGINE_INIT', payload: {} }), null);
  assert.equal(parseHostMessage({ channel: ENGINE_PROTOCOL_CHANNEL, type: 'UNKNOWN', payload: {} }), null);

  const readyMsg = createEngineMessage('ENGINE_READY', { version: '1.0.0', supportedLanguages: ['en'] });
  assert.deepEqual(parseEngineMessage(readyMsg), readyMsg);
  assert.equal(parseEngineMessage({ channel: ENGINE_PROTOCOL_CHANNEL, type: 'ENGINE_READY' }), null);
});

test('validateEngineTest catches malformed payloads and normalizeEngineTest fills defaults', () => {
  const bad = validateEngineTest({ id: '', title: 'Bad', durationSec: -10, questions: [] });
  assert.equal(bad.valid, false);
  assert.ok(bad.errors.length >= 3);

  const good = validateEngineTest(minimalRawTest);
  assert.equal(good.valid, true);
  const normalized = normalizeEngineTest(minimalRawTest);
  assert.deepEqual(normalized.subjects, ['Physics', 'Mathematics']);
  assert.deepEqual(normalized.languages, ['en']);
  assert.equal(normalized.maxViolationsBeforeAutoSubmit, 5);
  assert.equal(normalized.questions[0].topic, 'General');
});

test('headless controller drives navigation, answer saving, clearing, timer, and graded submission', () => {
  const normalized = normalizeEngineTest(minimalRawTest);
  let state = createInitialEngineState({
    test: normalized,
    candidateName: 'Aarav',
    userId: 'u_1',
    initialLanguage: 'en',
  });

  assert.equal(state.statuses.q1, 'not_answered');
  assert.equal(state.statuses.q2, 'not_visited');

  state = saveAnswerState(state, 'q1', 'A');
  assert.equal(state.answers.q1, 'A');
  assert.equal(state.statuses.q1, 'answered');

  state = tickTimerState(state, normalized);
  assert.equal(state.remainingSec, 599);
  assert.equal(state.timings.q1, 1);

  state = navigateState(state, normalized, 1);
  assert.equal(state.currentIdx, 1);
  assert.equal(state.statuses.q2, 'not_answered');

  state = saveAnswerState(state, 'q2', '5', true);
  assert.equal(state.statuses.q2, 'answered_marked');

  const counts = countPaletteStatuses(state.statuses);
  assert.equal(counts.answered, 1);
  assert.equal(counts.answered_marked, 1);

  state = clearAnswerState(state, 'q2');
  assert.equal(state.answers.q2, null);
  assert.equal(state.statuses.q2, 'not_answered');

  const submitted = buildSubmitPayload(state, normalized, 'completed');
  assert.equal(submitted.analytics.score, 4);
  assert.equal(submitted.analytics.maxScore, 8);
  assert.equal(submitted.integrityScore, 100);
  assert.equal(submitted.riskLevel, 'low');
});

test('resolveLocalizedValue falls back cleanly to English when translation is missing or blank', () => {
  assert.equal(resolveLocalizedValue({ en: 'Hello', hi: 'नमस्ते' }, 'hi'), 'नमस्ते');
  assert.equal(resolveLocalizedValue({ en: 'Hello', hi: '   ' }, 'hi'), 'Hello');
  assert.equal(resolveLocalizedValue({ en: 'Hello' }, 'ur'), 'Hello');
  assert.equal(resolveLocalizedValue(undefined, 'en'), '');
});
