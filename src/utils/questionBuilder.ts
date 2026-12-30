import type {
  CircuitElement,
  DiagramSpec,
  Difficulty,
  ExamType,
  Language,
  LocalizedText,
  MockTest,
  Question,
  QuestionOption,
  QuestionType,
  SubjectName,
} from '../types/exam';
import { validateExpression } from './mathParser';

export const CUSTOM_PRACTICE_TEST_ID = 'custom-practice-01';

export interface CustomQuestionRecord {
  questionId: string;
  userId: string;
  testId: string;
  question: Question;
  createdAtIso: string;
  updatedAtIso: string;
  source: 'cloud' | 'local';
}

export interface QuestionDraft {
  id?: string;
  testId: string;
  subject: SubjectName;
  topic: string;
  difficulty: Difficulty;
  type: QuestionType;
  positiveMarks: number;
  negativeMarks: number;
  text: LocalizedText;
  options: [
    { id: 'A'; text: LocalizedText },
    { id: 'B'; text: LocalizedText },
    { id: 'C'; text: LocalizedText },
    { id: 'D'; text: LocalizedText },
  ];
  correctAnswer: string;
  numericTolerance: number;
  solution: LocalizedText;
  diagram?: DiagramSpec;
}

export type DiagramTemplateKey =
  | 'none'
  | 'functionPlot'
  | 'incline'
  | 'atwood'
  | 'spring_block'
  | 'circuit_simple'
  | 'circuit_rc'
  | 'circuit_bridge'
  | 'optics_convex'
  | 'optics_concave'
  | 'optics_prism'
  | 'geo_triangle'
  | 'geo_circle'
  | 'chem_ring'
  | 'bio_punnett'
  | 'bio_pathway';

export function emptyLocalized(): LocalizedText {
  return { en: '', hi: '', ta: '' };
}

export function resolveLocalizedText(input: Partial<Record<string, string>>): LocalizedText {
  const en = (input.en ?? '').trim();
  const out: Record<string, string> = {
    en,
    hi: (input.hi ?? '').trim() || en,
    ta: (input.ta ?? '').trim() || en,
  };
  for (const [k, v] of Object.entries(input)) {
    if (k === 'en' || k === 'hi' || k === 'ta') continue;
    const trimmed = (v ?? '').trim();
    if (trimmed) {
      out[k] = trimmed;
    }
  }
  return out as LocalizedText;
}

export function copyEnglishToLanguage(text: LocalizedText, target: string): LocalizedText {
  return {
    ...text,
    [target]: text.en,
  } as LocalizedText;
}

export function getFilledLanguages(text: Record<string, string | undefined>): string[] {
  const langs: string[] = [];
  if ((text.en ?? '').trim()) langs.push('en');
  if ((text.hi ?? '').trim()) langs.push('hi');
  if ((text.ta ?? '').trim()) langs.push('ta');
  for (const [k, v] of Object.entries(text)) {
    if (k === 'en' || k === 'hi' || k === 'ta') continue;
    if ((v ?? '').trim()) langs.push(k);
  }
  return langs;
}

export function createEmptyDraft(defaultTestId = 'jee-main-mock-01'): QuestionDraft {
  return {
    testId: defaultTestId,
    subject: 'Physics',
    topic: '',
    difficulty: 'Medium',
    type: 'MCQ',
    positiveMarks: 4,
    negativeMarks: 1,
    text: emptyLocalized(),
    options: [
      { id: 'A', text: emptyLocalized() },
      { id: 'B', text: emptyLocalized() },
      { id: 'C', text: emptyLocalized() },
      { id: 'D', text: emptyLocalized() },
    ],
    correctAnswer: 'A',
    numericTolerance: 0.01,
    solution: emptyLocalized(),
    diagram: undefined,
  };
}

export function computePunnettGrid(p1: [string, string], p2: [string, string]): string[][] {
  const combine = (a: string, b: string) => {
    const first = (a || 'A').trim();
    const second = (b || 'a').trim();
    // Put uppercase (dominant) allele first for standard genetics notation
    if (first.toUpperCase() === first && second.toUpperCase() !== second) {
      return `${first}${second}`;
    }
    if (second.toUpperCase() === second && first.toUpperCase() !== first) {
      return `${second}${first}`;
    }
    return [first, second].sort().join('');
  };

  return [
    [combine(p2[0], p1[0]), combine(p2[0], p1[1])],
    [combine(p2[1], p1[0]), combine(p2[1], p1[1])],
  ];
}

export interface SimplePlotInput {
  title?: string;
  expr: string;
  expr2?: string;
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
  xLabel?: string;
  yLabel?: string;
  shadeEnabled?: boolean;
  shadeFrom?: number;
  shadeTo?: number;
  pointLabel?: string;
  pointX?: number;
  pointY?: number;
  caption?: string;
}

export function buildPlotDiagram(input: SimplePlotInput): DiagramSpec {
  const xMin = Number.isFinite(input.xMin) ? input.xMin : -4;
  const xMax = Number.isFinite(input.xMax) && input.xMax > xMin ? input.xMax : xMin + 8;
  const yMin = Number.isFinite(input.yMin) ? input.yMin : -4;
  const yMax = Number.isFinite(input.yMax) && input.yMax > yMin ? input.yMax : yMin + 8;

  const curves: NonNullable<Extract<DiagramSpec, { kind: 'functionPlot' }>['curves']> = [
    {
      expr: input.expr.trim() || 'x^2',
      color: '#1D4ED8',
      label: `f(x) = ${input.expr.trim() || 'x^2'}`,
      fillArea:
        input.shadeEnabled &&
        Number.isFinite(input.shadeFrom) &&
        Number.isFinite(input.shadeTo) &&
        (input.shadeTo ?? 0) > (input.shadeFrom ?? 0)
          ? {
              from: input.shadeFrom!,
              to: input.shadeTo!,
              color: '#1D4ED8',
              opacity: 0.16,
            }
          : undefined,
    },
  ];

  if (input.expr2 && input.expr2.trim()) {
    curves.push({
      expr: input.expr2.trim(),
      color: '#B91C1C',
      dashed: true,
      label: `g(x) = ${input.expr2.trim()}`,
    });
  }

  const points =
    input.pointLabel &&
    input.pointLabel.trim() &&
    Number.isFinite(input.pointX) &&
    Number.isFinite(input.pointY)
      ? [{ x: input.pointX!, y: input.pointY!, label: input.pointLabel.trim(), color: '#B91C1C' }]
      : undefined;

  return {
    kind: 'functionPlot',
    title: input.title?.trim() || 'Graph of f(x)',
    xRange: [xMin, xMax],
    yRange: [yMin, yMax],
    xLabel: input.xLabel?.trim() || 'x',
    yLabel: input.yLabel?.trim() || 'f(x)',
    curves,
    ...(points ? { points } : {}),
    ...(input.caption?.trim() ? { caption: input.caption.trim() } : {}),
  };
}

export function buildCircuitDiagram(
  variant: 'simple' | 'rc' | 'bridge',
  values: { voltage?: string; r1?: string; r2?: string; r3?: string; cap?: string; title?: string },
): DiagramSpec {
  const V = values.voltage?.trim() || '12 V';
  const R1 = values.r1?.trim() || '4 Ω';
  const R2 = values.r2?.trim() || '6 Ω';
  const R3 = values.r3?.trim() || '6 Ω';
  const C = values.cap?.trim() || '20 μF';

  if (variant === 'rc') {
    const elements: CircuitElement[] = [
      { id: 'bat', type: 'battery', from: [80, 195], to: [80, 55], label: 'V', value: V, currentArrow: true },
      { id: 'sw', type: 'switch', from: [80, 55], to: [220, 55], label: 'S' },
      { id: 'r1', type: 'resistor', from: [220, 55], to: [410, 55], label: 'R', value: R1 },
      { id: 'c1', type: 'capacitor', from: [410, 55], to: [410, 195], label: 'C', value: C },
      { id: 'w1', type: 'wire', from: [410, 195], to: [80, 195] },
    ];
    return {
      kind: 'circuit',
      title: values.title?.trim() || 'Series RC Circuit',
      width: 520,
      height: 240,
      elements,
      grounds: [[80, 195]],
    };
  }

  if (variant === 'bridge') {
    const elements: CircuitElement[] = [
      { id: 'bat', type: 'battery', from: [70, 200], to: [70, 60], label: 'V', value: V, currentArrow: true },
      { id: 'r1', type: 'resistor', from: [70, 60], to: [250, 60], label: 'R₁', value: R1 },
      { id: 'r2', type: 'resistor', from: [250, 60], to: [430, 60], label: 'R₂', value: R2 },
      { id: 'r3', type: 'resistor', from: [250, 60], to: [250, 200], label: 'R₃', value: R3 },
      { id: 'w1', type: 'wire', from: [430, 60], to: [430, 200] },
      { id: 'w2', type: 'wire', from: [430, 200], to: [70, 200] },
    ];
    return {
      kind: 'circuit',
      title: values.title?.trim() || 'Series-Parallel Resistor Network',
      width: 520,
      height: 240,
      elements,
      nodes: [
        { pos: [250, 60], label: 'A' },
        { pos: [250, 200], label: 'B' },
      ],
    };
  }

  const elements: CircuitElement[] = [
    { id: 'bat', type: 'battery', from: [90, 190], to: [90, 60], label: 'V', value: V, currentArrow: true },
    { id: 'r1', type: 'resistor', from: [90, 60], to: [390, 60], label: 'R₁', value: R1 },
    { id: 'r2', type: 'resistor', from: [390, 60], to: [390, 190], label: 'R₂', value: R2 },
    { id: 'am', type: 'ammeter', from: [390, 190], to: [90, 190] },
  ];
  return {
    kind: 'circuit',
    title: values.title?.trim() || 'Simple DC Loop',
    width: 520,
    height: 240,
    elements,
  };
}

export function buildGeometryDiagram(
  variant: 'triangle' | 'circle',
  labels: { p1?: string; p2?: string; p3?: string; radius?: number; title?: string },
): DiagramSpec {
  const a = labels.p1?.trim() || 'A';
  const b = labels.p2?.trim() || 'B';
  const c = labels.p3?.trim() || 'C';
  if (variant === 'circle') {
    const r = Number.isFinite(labels.radius) && (labels.radius ?? 0) > 0 ? Math.min(8, labels.radius!) : 5;
    return {
      kind: 'geometry',
      title: labels.title?.trim() || `Circle (r = ${r}) with Chord ${a}${b}`,
      xRange: [-7, 7],
      yRange: [-6, 6],
      showAxes: true,
      shapes: [
        { type: 'circle', center: [0, 0], radius: r, color: '#1D4ED8', fill: 'rgba(29,78,216,0.06)' },
        {
          type: 'line',
          points: [
            [-r * 0.6, r * 0.8],
            [r * 0.8, r * 0.6],
          ],
          color: '#B91C1C',
          label: `${a}${b}`,
        },
        {
          type: 'dashed',
          points: [
            [0, 0],
            [r * 0.1, r * 0.7],
          ],
          color: '#047857',
          label: 'd',
        },
        { type: 'point', center: [0, 0], label: 'O', color: '#142033', labelOffset: [-16, 16] },
        { type: 'point', center: [-r * 0.6, r * 0.8], label: a, color: '#B91C1C', labelOffset: [-16, -8] },
        { type: 'point', center: [r * 0.8, r * 0.6], label: b, color: '#B91C1C', labelOffset: [8, -6] },
      ],
    };
  }

  return {
    kind: 'geometry',
    title: labels.title?.trim() || `Triangle ${a}${b}${c}`,
    xRange: [-1, 11],
    yRange: [-1, 8],
    showAxes: false,
    shapes: [
      {
        type: 'polygon',
        points: [
          [1, 1],
          [9, 1],
          [4, 6.2],
        ],
        color: '#142033',
        fill: '#EFF6FF',
      },
      { type: 'dashed', points: [[4, 6.2], [4, 1]], color: '#047857', label: 'h' },
      { type: 'point', center: [1, 1], label: a, color: '#1D4ED8', labelOffset: [-14, 14] },
      { type: 'point', center: [9, 1], label: b, color: '#1D4ED8', labelOffset: [8, 14] },
      { type: 'point', center: [4, 6.2], label: c, color: '#1D4ED8', labelOffset: [-4, -10] },
    ],
  };
}

export function buildChemistryRingDiagram(
  topGroup: string,
  rightGroup: string,
  title?: string,
): DiagramSpec {
  const atoms: Extract<DiagramSpec, { kind: 'chemistry' }>['atoms'] = [
    { id: 'c1', x: 250, y: 70, symbol: '' },
    { id: 'c2', x: 300, y: 98, symbol: '' },
    { id: 'c3', x: 300, y: 154, symbol: '' },
    { id: 'c4', x: 250, y: 182, symbol: '' },
    { id: 'c5', x: 200, y: 154, symbol: '' },
    { id: 'c6', x: 200, y: 98, symbol: '' },
  ];
  const bonds: Extract<DiagramSpec, { kind: 'chemistry' }>['bonds'] = [
    { from: 'c1', to: 'c2' },
    { from: 'c2', to: 'c3' },
    { from: 'c3', to: 'c4' },
    { from: 'c4', to: 'c5' },
    { from: 'c5', to: 'c6' },
    { from: 'c6', to: 'c1' },
  ];
  if (topGroup.trim()) {
    atoms.push({ id: 'g1', x: 250, y: 30, symbol: topGroup.trim(), color: '#B91C1C' });
    bonds.push({ from: 'c1', to: 'g1' });
  }
  if (rightGroup.trim()) {
    atoms.push({ id: 'g2', x: 342, y: 74, symbol: rightGroup.trim(), color: '#1D4ED8' });
    bonds.push({ from: 'c2', to: 'g2' });
  }

  return {
    kind: 'chemistry',
    title: title?.trim() || 'Substituted Aromatic Ring',
    ringCenter: { x: 250, y: 126, r: 32, aromatic: true },
    atoms,
    bonds,
  };
}

export function buildPunnettDiagram(
  p1: [string, string],
  p2: [string, string],
  title?: string,
): DiagramSpec {
  const safeP1: [string, string] = [p1[0].trim() || 'T', p1[1].trim() || 't'];
  const safeP2: [string, string] = [p2[0].trim() || 'T', p2[1].trim() || 't'];
  return {
    kind: 'biology',
    mode: 'punnett',
    title: title?.trim() || `Punnett Cross (${safeP1.join('')} × ${safeP2.join('')})`,
    punnett: {
      parent1: safeP1,
      parent2: safeP2,
      cells: computePunnettGrid(safeP1, safeP2),
      highlights: [[0, 0]],
    },
  };
}

export function buildPathwayDiagram(
  step1: string,
  step2: string,
  step3: string,
  edge1?: string,
  edge2?: string,
  title?: string,
): DiagramSpec {
  return {
    kind: 'biology',
    mode: 'pathway',
    title: title?.trim() || 'Process / Pathway Flowchart',
    nodes: [
      { id: 'n1', x: 90, y: 120, w: 126, h: 52, label: step1.trim() || 'Step 1', tone: 'neutral' },
      { id: 'n2', x: 270, y: 120, w: 126, h: 52, label: step2.trim() || 'Step 2', tone: 'accent' },
      { id: 'n3', x: 450, y: 120, w: 126, h: 52, label: step3.trim() || 'Step 3', tone: 'ok' },
    ],
    edges: [
      { from: 'n1', to: 'n2', label: edge1?.trim() || undefined },
      { from: 'n2', to: 'n3', label: edge2?.trim() || undefined },
    ],
  };
}

export function createDefaultDiagramSpec(template: DiagramTemplateKey): DiagramSpec | undefined {
  switch (template) {
    case 'none':
      return undefined;
    case 'functionPlot':
      return buildPlotDiagram({
        title: 'Graph of f(x)',
        expr: 'x^2 - 2*x + 1',
        xMin: -2,
        xMax: 4,
        yMin: -1,
        yMax: 5,
        shadeEnabled: true,
        shadeFrom: 0,
        shadeTo: 3,
      });
    case 'incline':
      return {
        kind: 'mechanics',
        title: 'Block on Inclined Plane',
        scene: 'incline',
        params: {
          angleDeg: 30,
          massA: '4 kg',
          frictionLabel: 'μ = 0.25, g = 10 m/s²',
          forces: [
            { label: 'f', dir: 'up_slope', color: '#1D4ED8' },
            { label: 'mg sinθ', dir: 'down_slope', color: '#B91C1C' },
          ],
        },
      };
    case 'atwood':
      return {
        kind: 'mechanics',
        title: 'Pulley (Atwood) System',
        scene: 'atwood',
        params: { massA: '2 kg', massB: '5 kg', gravityLabel: 'g = 10 m/s²' },
      };
    case 'spring_block':
      return {
        kind: 'mechanics',
        title: 'Horizontal Spring-Block System',
        scene: 'spring_block',
        params: { massA: '2 kg', springK: 'k = 200 N/m', velocityLabel: 'x = 0.1 m' },
      };
    case 'circuit_simple':
      return buildCircuitDiagram('simple', { voltage: '12 V', r1: '4 Ω', r2: '2 Ω' });
    case 'circuit_rc':
      return buildCircuitDiagram('rc', { voltage: '10 V', r1: '5 kΩ', cap: '20 μF' });
    case 'circuit_bridge':
      return buildCircuitDiagram('bridge', { voltage: '12 V', r1: '4 Ω', r2: '6 Ω', r3: '6 Ω' });
    case 'optics_convex':
      return {
        kind: 'optics',
        title: 'Convex Lens Ray Diagram',
        element: 'convex_lens',
        focalLengthPx: 85,
        objectDistPx: 165,
        objectHeightPx: 52,
        objectLabel: 'Object',
        imageLabel: 'Image',
      };
    case 'optics_concave':
      return {
        kind: 'optics',
        title: 'Concave Lens Ray Diagram',
        element: 'concave_lens',
        focalLengthPx: 85,
        objectDistPx: 150,
        objectHeightPx: 52,
        objectLabel: 'Object',
        imageLabel: 'Image',
      };
    case 'optics_prism':
      return {
        kind: 'optics',
        title: 'Refraction Through Prism',
        element: 'prism',
        prismAngleDeg: 60,
        incidentAngleLabel: 'i = 45°',
      };
    case 'geo_triangle':
      return buildGeometryDiagram('triangle', { p1: 'A', p2: 'B', p3: 'C' });
    case 'geo_circle':
      return buildGeometryDiagram('circle', { p1: 'A', p2: 'B', radius: 5 });
    case 'chem_ring':
      return buildChemistryRingDiagram('OH', '', 'Phenol Ring');
    case 'bio_punnett':
      return buildPunnettDiagram(['T', 't'], ['T', 't']);
    case 'bio_pathway':
      return buildPathwayDiagram('Glucose', 'Pyruvate', 'Acetyl-CoA', 'Glycolysis', 'Link Rxn');
  }
}

export function validateQuestionDraft(draft: QuestionDraft): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  if (!draft.text.en.trim()) {
    errors.push('Enter the question text in English.');
  }
  if (!draft.topic.trim()) {
    errors.push('Enter a short topic name (e.g. Kinematics).');
  }
  if (draft.positiveMarks <= 0) {
    errors.push('Positive marks must be greater than 0.');
  }
  if (draft.negativeMarks < 0) {
    errors.push('Negative marks cannot be negative.');
  }
  if (draft.type === 'MCQ') {
    const emptyOpts = draft.options.filter((o) => !o.text.en.trim()).map((o) => o.id);
    if (emptyOpts.length > 0) {
      errors.push(`Fill English text for option${emptyOpts.length > 1 ? 's' : ''} ${emptyOpts.join(', ')}.`);
    }
    if (!['A', 'B', 'C', 'D'].includes(draft.correctAnswer)) {
      errors.push('Select the correct option (A, B, C, or D).');
    }
  } else {
    const num = Number(draft.correctAnswer.trim());
    if (!draft.correctAnswer.trim() || !Number.isFinite(num)) {
      errors.push('Enter a valid numeric answer.');
    }
  }

  if (draft.diagram?.kind === 'functionPlot') {
    for (const c of draft.diagram.curves) {
      const check = validateExpression(c.expr);
      if (!check.valid) {
        errors.push(`Vector graph formula error: ${check.error}`);
      }
    }
  }

  return { valid: errors.length === 0, errors };
}

export function draftToQuestion(draft: QuestionDraft, number: number, id?: string): Question {
  const qId = id || draft.id || `cq_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const resolvedText = resolveLocalizedText(draft.text);
  const resolvedSolution = draft.solution.en.trim()
    ? resolveLocalizedText(draft.solution)
    : {
        en: draft.type === 'MCQ' ? `Correct option is ${draft.correctAnswer}.` : `Correct numeric answer is ${draft.correctAnswer}.`,
        hi: draft.type === 'MCQ' ? `सही विकल्प ${draft.correctAnswer} है।` : `सही संख्यात्मक उत्तर ${draft.correctAnswer} है।`,
        ta: draft.type === 'MCQ' ? `சரியான விருப்பம் ${draft.correctAnswer}.` : `சரியான எண் பதில் ${draft.correctAnswer}.`,
      };

  const options: QuestionOption[] | undefined =
    draft.type === 'MCQ'
      ? draft.options.map((opt) => ({
          id: opt.id,
          text: resolveLocalizedText(opt.text),
        }))
      : undefined;

  return {
    id: qId,
    number,
    subject: draft.subject,
    topic: draft.topic.trim(),
    difficulty: draft.difficulty,
    type: draft.type,
    positiveMarks: Number(draft.positiveMarks),
    negativeMarks: Number(draft.negativeMarks),
    text: resolvedText,
    ...(draft.diagram ? { diagram: draft.diagram } : {}),
    ...(options ? { options } : {}),
    correctAnswer: draft.correctAnswer.trim(),
    ...(draft.type === 'NUMERICAL' ? { numericTolerance: Math.max(0, Number(draft.numericTolerance) || 0.01) } : {}),
    solution: resolvedSolution,
  };
}

export function questionToDraft(question: Question, testId: string): QuestionDraft {
  const fallbackOpts: QuestionDraft['options'] = [
    { id: 'A', text: emptyLocalized() },
    { id: 'B', text: emptyLocalized() },
    { id: 'C', text: emptyLocalized() },
    { id: 'D', text: emptyLocalized() },
  ];
  const opts = question.options;
  const options: QuestionDraft['options'] = [
    { id: 'A', text: { ...(opts?.[0]?.text ?? fallbackOpts[0].text) } },
    { id: 'B', text: { ...(opts?.[1]?.text ?? fallbackOpts[1].text) } },
    { id: 'C', text: { ...(opts?.[2]?.text ?? fallbackOpts[2].text) } },
    { id: 'D', text: { ...(opts?.[3]?.text ?? fallbackOpts[3].text) } },
  ];

  return {
    id: question.id,
    testId,
    subject: question.subject,
    topic: question.topic,
    difficulty: question.difficulty,
    type: question.type,
    positiveMarks: question.positiveMarks,
    negativeMarks: question.negativeMarks,
    text: { ...question.text },
    options,
    correctAnswer: question.correctAnswer,
    numericTolerance: question.numericTolerance ?? 0.01,
    solution: { ...question.solution },
    diagram: question.diagram ? structuredClone(question.diagram) : undefined,
  };
}

export function mergeCustomQuestionsIntoTests(
  baseTests: MockTest[],
  customRecords: CustomQuestionRecord[],
): MockTest[] {
  if (customRecords.length === 0) return baseTests;

  const grouped = new Map<string, CustomQuestionRecord[]>();
  for (const rec of customRecords) {
    const list = grouped.get(rec.testId) ?? [];
    list.push(rec);
    grouped.set(rec.testId, list);
  }

  const merged = baseTests.map((test) => {
    const extras = grouped.get(test.id);
    if (!extras || extras.length === 0) return test;
    const baseLen = test.questions.length;
    const appended = extras.map((r, idx) => ({
      ...r.question,
      number: baseLen + idx + 1,
    }));
    const subjects = Array.from(new Set([...test.subjects, ...appended.map((q) => q.subject)]));
    return {
      ...test,
      subjects,
      questions: [...test.questions, ...appended],
    };
  });

  const practiceExtras = grouped.get(CUSTOM_PRACTICE_TEST_ID);
  if (practiceExtras && practiceExtras.length > 0) {
    const questions = practiceExtras.map((r, idx) => ({
      ...r.question,
      number: idx + 1,
    }));
    const subjects = Array.from(new Set(questions.map((q) => q.subject)));
    const examType: ExamType = 'JEE_MAIN';
    merged.push({
      id: CUSTOM_PRACTICE_TEST_ID,
      title: 'Custom Practice Mock',
      subtitle: 'Author-Created Questions · Multilingual CBT',
      examType,
      code: 'CUSTOM-01',
      durationSec: Math.max(5 * 60, questions.length * 180),
      subjects,
      languages: ['en', 'hi', 'ta'],
      markingSummary: 'Custom per-question marking',
      difficulty: 'Medium',
      maxViolationsBeforeAutoSubmit: 5,
      description:
        'A live practice paper built directly from questions you created in the Question Builder tab, complete with LaTeX math and vector diagrams.',
      syllabusTags: Array.from(new Set(questions.map((q) => q.topic))).slice(0, 6),
      benchmarkMean: Math.round(questions.reduce((acc, q) => acc + q.positiveMarks, 0) * 0.5),
      benchmarkStdDev: Math.max(2, Math.round(questions.reduce((acc, q) => acc + q.positiveMarks, 0) * 0.25)),
      questions,
    });
  }

  return merged;
}
