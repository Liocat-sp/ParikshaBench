import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateExpression, sampleFunctionSegments, validateExpression } from './mathParser';

test('evaluates arithmetic with operator precedence and implicit multiplication', () => {
  assert.equal(evaluateExpression('2 + 3 * 4', 0), 14);
  assert.equal(evaluateExpression('2x + 1', 5), 11);
  assert.equal(evaluateExpression('(x + 1)(x - 1)', 4), 15);
  assert.equal(evaluateExpression('-x^2 + 4', 3), -5);
});

test('evaluates scientific functions and constants', () => {
  assert.ok(Math.abs(evaluateExpression('sin(pi / 2)', 0) - 1) < 1e-9);
  assert.ok(Math.abs(evaluateExpression('exp(0) + ln(e)', 0) - 2) < 1e-9);
  assert.equal(evaluateExpression('sqrt(16) + abs(-3)', 0), 7);
});

test('handles division by zero and domain violations without throwing', () => {
  assert.ok(Number.isNaN(evaluateExpression('1 / x', 0)));
  assert.ok(Number.isNaN(evaluateExpression('sqrt(x)', -4)));
  assert.ok(Number.isNaN(evaluateExpression('ln(x)', -2)));
});

test('rejects invalid expressions and unsafe characters', () => {
  assert.equal(validateExpression('x^2 + 2*x').valid, true);
  assert.equal(validateExpression('window.alert(1)').valid, false);
  assert.equal(validateExpression('sin(x').valid, false);
  assert.equal(validateExpression('').valid, false);
});

test('samples discontinuities into separate segments', () => {
  const segments = sampleFunctionSegments('1 / x', -5, 5, -10, 10, 200);
  assert.ok(segments.length >= 2, 'Expected 1/x across 0 to split into at least 2 segments');
});
