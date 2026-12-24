import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyRiskLevel,
  computeIntegrityScore,
  countStrikes,
  shouldAutoTerminate,
  summarizeViolations,
} from './proctoring';

test('computes weighted integrity score and scales penalty for long absences', () => {
  assert.equal(computeIntegrityScore([]), 100);
  const scoreShort = computeIntegrityScore([{ type: 'TAB_SWITCH', durationAwaySec: 3 }]);
  const scoreLong = computeIntegrityScore([{ type: 'TAB_SWITCH', durationAwaySec: 25 }]);
  assert.equal(scoreShort, 82);
  assert.ok(scoreLong < scoreShort, 'Longer absence should incur higher integrity penalty');
});

test('classifies integrity scores into correct risk tiers', () => {
  assert.equal(classifyRiskLevel(95), 'low');
  assert.equal(classifyRiskLevel(80), 'low');
  assert.equal(classifyRiskLevel(65), 'moderate');
  assert.equal(classifyRiskLevel(50), 'moderate');
  assert.equal(classifyRiskLevel(49), 'high');
});

test('tracks strikes and triggers auto-termination at configured threshold', () => {
  const events = [
    { type: 'CONTEXT_MENU' as const }, // 0 strikes
    { type: 'TAB_SWITCH' as const },   // 1 strike
    { type: 'COPY_ATTEMPT' as const }, // 1 strike
    { type: 'FULLSCREEN_EXIT' as const }, // 1 strike
  ];
  assert.equal(countStrikes(events), 3);
  assert.equal(shouldAutoTerminate(events, 5), false);
  assert.equal(shouldAutoTerminate(events, 3), true);

  const summary = summarizeViolations(events);
  assert.equal(summary.TAB_SWITCH, 1);
  assert.equal(summary.COPY_ATTEMPT, 1);
});
