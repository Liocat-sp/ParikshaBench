import assert from 'node:assert/strict';
import test from 'node:test';
import { MOCK_TESTS } from '../data/tests';
import {
  CUSTOM_PRACTICE_TEST_ID,
  buildChemistryRingDiagram,
  buildCircuitDiagram,
  buildGeometryDiagram,
  buildPathwayDiagram,
  buildPlotDiagram,
  buildPunnettDiagram,
  computePunnettGrid,
  copyEnglishToLanguage,
  createEmptyDraft,
  draftToQuestion,
  mergeCustomQuestionsIntoTests,
  resolveLocalizedText,
  validateQuestionDraft,
} from './questionBuilder';

test('resolveLocalizedText gracefully falls back blank Hindi and Tamil to English', () => {
  const res = resolveLocalizedText({ en: 'Find $x$.', hi: '   ', ta: '' });
  assert.deepEqual(res, { en: 'Find $x$.', hi: 'Find $x$.', ta: 'Find $x$.' });

  const mixed = resolveLocalizedText({ en: 'Mass', hi: 'द्रव्यमान', ta: '' });
  assert.equal(mixed.hi, 'द्रव्यमान');
  assert.equal(mixed.ta, 'Mass');
});

test('copyEnglishToLanguage duplicates English without clobbering the other language', () => {
  const next = copyEnglishToLanguage({ en: '$F = ma$', hi: 'बल', ta: '' }, 'ta');
  assert.equal(next.en, '$F = ma$');
  assert.equal(next.hi, 'बल');
  assert.equal(next.ta, '$F = ma$');
});

test('computePunnettGrid orders dominant alleles cleanly', () => {
  const grid = computePunnettGrid(['T', 't'], ['t', 'T']);
  assert.deepEqual(grid, [
    ['Tt', 'tt'],
    ['TT', 'Tt'],
  ]);
});

test('simple diagram builders output valid typed DiagramSpecs', () => {
  const plot = buildPlotDiagram({
    expr: 'x^2 - 2*x',
    expr2: 'x + 1',
    xMin: -2,
    xMax: 5,
    yMin: -2,
    yMax: 10,
    shadeEnabled: true,
    shadeFrom: 0,
    shadeTo: 2,
    pointLabel: 'P(2, 0)',
    pointX: 2,
    pointY: 0,
  });
  assert.equal(plot.kind, 'functionPlot');
  if (plot.kind === 'functionPlot') {
    assert.equal(plot.curves.length, 2);
    assert.equal(plot.curves[0].fillArea?.from, 0);
    assert.equal(plot.points?.[0].label, 'P(2, 0)');
  }

  const rc = buildCircuitDiagram('rc', { voltage: '15 V', r1: '10 Ω', cap: '5 μF' });
  assert.equal(rc.kind, 'circuit');

  const circle = buildGeometryDiagram('circle', { p1: 'P', p2: 'Q', radius: 4 });
  assert.equal(circle.kind, 'geometry');

  const ring = buildChemistryRingDiagram('NO2', 'CH3');
  assert.equal(ring.kind, 'chemistry');

  const punnett = buildPunnettDiagram(['A', 'a'], ['A', 'a']);
  assert.equal(punnett.kind, 'biology');

  const pathway = buildPathwayDiagram('S1', 'S2', 'S3', 'e1', 'e2');
  assert.equal(pathway.kind, 'biology');
});

test('validateQuestionDraft catches missing fields, bad expressions, and validates MCQ/NUMERICAL', () => {
  const draft = createEmptyDraft();
  const initial = validateQuestionDraft(draft);
  assert.equal(initial.valid, false);
  assert.ok(initial.errors.length >= 2);

  draft.text.en = 'Compute $2 + 2$.';
  draft.topic = 'Algebra';
  draft.options[0].text.en = '3';
  draft.options[1].text.en = '4';
  draft.options[2].text.en = '5';
  draft.options[3].text.en = '6';
  draft.correctAnswer = 'B';
  assert.equal(validateQuestionDraft(draft).valid, true);

  draft.diagram = buildPlotDiagram({
    expr: 'sin((x',
    xMin: -2,
    xMax: 2,
    yMin: -2,
    yMax: 2,
  });
  const badPlot = validateQuestionDraft(draft);
  assert.equal(badPlot.valid, false);
  assert.ok(badPlot.errors.some((e) => e.includes('formula')));

  draft.diagram = undefined;
  draft.type = 'NUMERICAL';
  draft.correctAnswer = 'not-a-number';
  assert.equal(validateQuestionDraft(draft).valid, false);
  draft.correctAnswer = '4.25';
  assert.equal(validateQuestionDraft(draft).valid, true);
});

test('mergeCustomQuestionsIntoTests appends into target mock and builds Custom Practice Mock', () => {
  const draft = createEmptyDraft('jee-main-mock-01');
  draft.text.en = 'Custom physics prompt';
  draft.topic = 'Waves';
  draft.options[0].text.en = '1';
  draft.options[1].text.en = '2';
  draft.options[2].text.en = '3';
  draft.options[3].text.en = '4';
  const q1 = draftToQuestion(draft, 1, 'cq_test_1');

  const draft2 = { ...createEmptyDraft(CUSTOM_PRACTICE_TEST_ID), subject: 'Botany' as const };
  draft2.text.en = 'Custom botany prompt';
  draft2.topic = 'Genetics';
  draft2.options[0].text.en = 'A';
  draft2.options[1].text.en = 'B';
  draft2.options[2].text.en = 'C';
  draft2.options[3].text.en = 'D';
  const q2 = draftToQuestion(draft2, 1, 'cq_test_2');

  const merged = mergeCustomQuestionsIntoTests(MOCK_TESTS, [
    {
      questionId: q1.id,
      userId: 'u1',
      testId: 'jee-main-mock-01',
      question: q1,
      createdAtIso: new Date().toISOString(),
      updatedAtIso: new Date().toISOString(),
      source: 'local',
    },
    {
      questionId: q2.id,
      userId: 'u1',
      testId: CUSTOM_PRACTICE_TEST_ID,
      question: q2,
      createdAtIso: new Date().toISOString(),
      updatedAtIso: new Date().toISOString(),
      source: 'local',
    },
  ]);

  const jeeMain = merged.find((t) => t.id === 'jee-main-mock-01')!;
  assert.equal(jeeMain.questions.length, MOCK_TESTS[0].questions.length + 1);
  assert.equal(jeeMain.questions.at(-1)?.number, MOCK_TESTS[0].questions.length + 1);

  const customPaper = merged.find((t) => t.id === CUSTOM_PRACTICE_TEST_ID);
  assert.ok(customPaper);
  assert.equal(customPaper.questions.length, 1);
  assert.equal(customPaper.questions[0].subject, 'Botany');
});
