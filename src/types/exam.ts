export type Language = 'en' | 'hi' | 'ta';

export type ExamType = 'JEE_MAIN' | 'JEE_ADV' | 'NEET_UG';

export type SubjectName = 'Physics' | 'Chemistry' | 'Mathematics' | 'Botany' | 'Zoology';

export type Difficulty = 'Easy' | 'Medium' | 'Hard';

export type QuestionType = 'MCQ' | 'NUMERICAL';

export type QuestionStatus =
  | 'not_visited'
  | 'not_answered'
  | 'answered'
  | 'marked'
  | 'answered_marked';

export type ViolationType =
  | 'FULLSCREEN_EXIT'
  | 'TAB_SWITCH'
  | 'WINDOW_BLUR'
  | 'COPY_ATTEMPT'
  | 'CONTEXT_MENU'
  | 'SHORTCUT_BLOCKED'
  | 'CAMERA_LOST'
  | 'IDLE_ANOMALY'
  | 'AUTO_TERMINATED';

export type SeverityLevel = 'low' | 'medium' | 'high' | 'critical';

export type RiskLevel = 'low' | 'moderate' | 'high';

export type ReviewStatus = 'pending' | 'approved' | 'flagged' | 'invalidated';

export type LocalizedText = Record<Language, string> & Record<string, string>;

// -------- Generic Expression-Based SVG Diagram DSL --------

export interface FunctionCurveSpec {
  expr: string;
  color?: string;
  label?: string;
  strokeWidth?: number;
  dashed?: boolean;
  fillArea?: {
    from: number;
    to: number;
    color?: string;
    opacity?: number;
  };
}

export interface PlotPointMarker {
  x: number;
  y: number;
  label?: string;
  color?: string;
}

export interface FunctionPlotDiagram {
  kind: 'functionPlot';
  title?: string;
  xRange: [number, number];
  yRange: [number, number];
  xLabel?: string;
  yLabel?: string;
  gridStep?: { x: number; y: number };
  curves: FunctionCurveSpec[];
  points?: PlotPointMarker[];
  asymptotes?: { x?: number; y?: number; label?: string }[];
  caption?: string;
}

export interface CircuitElement {
  id: string;
  type: 'resistor' | 'capacitor' | 'inductor' | 'battery' | 'ammeter' | 'voltmeter' | 'switch' | 'diode' | 'wire';
  from: [number, number];
  to: [number, number];
  label?: string;
  value?: string;
  currentArrow?: boolean;
  reversePolarity?: boolean;
}

export interface CircuitDiagram {
  kind: 'circuit';
  title?: string;
  width?: number;
  height?: number;
  elements: CircuitElement[];
  nodes?: { pos: [number, number]; label?: string; dot?: boolean }[];
  grounds?: [number, number][];
  caption?: string;
}

export interface MechanicsDiagram {
  kind: 'mechanics';
  title?: string;
  scene: 'incline' | 'atwood' | 'spring_block' | 'projectile' | 'pendulum';
  params: {
    angleDeg?: number;
    massA?: string;
    massB?: string;
    frictionLabel?: string;
    velocityLabel?: string;
    springK?: string;
    gravityLabel?: string;
    lengthLabel?: string;
    forces?: { label: string; dir: 'up' | 'down' | 'left' | 'right' | 'up_slope' | 'down_slope' | 'normal'; color?: string }[];
  };
  caption?: string;
}

export interface OpticsDiagram {
  kind: 'optics';
  title?: string;
  element: 'convex_lens' | 'concave_lens' | 'concave_mirror' | 'convex_mirror' | 'prism';
  focalLengthPx?: number;
  objectDistPx?: number;
  objectHeightPx?: number;
  objectLabel?: string;
  imageLabel?: string;
  prismAngleDeg?: number;
  incidentAngleLabel?: string;
  caption?: string;
}

export interface GeometryShape {
  type: 'polygon' | 'circle' | 'line' | 'dashed' | 'point' | 'arc' | 'rightAngle';
  points?: [number, number][];
  center?: [number, number];
  radius?: number;
  color?: string;
  fill?: string;
  label?: string;
  labelOffset?: [number, number];
}

export interface GeometryDiagram {
  kind: 'geometry';
  title?: string;
  xRange: [number, number];
  yRange: [number, number];
  showAxes?: boolean;
  shapes: GeometryShape[];
  caption?: string;
}

export interface ChemistryAtom {
  id: string;
  x: number;
  y: number;
  symbol: string;
  charge?: string;
  color?: string;
  lonePairs?: number;
}

export interface ChemistryBond {
  from: string;
  to: string;
  order?: 1 | 2 | 3;
  stereo?: 'wedge' | 'dash';
}

export interface ChemistryDiagram {
  kind: 'chemistry';
  title?: string;
  atoms: ChemistryAtom[];
  bonds: ChemistryBond[];
  ringCenter?: { x: number; y: number; r: number; aromatic?: boolean };
  annotations?: { x: number; y: number; text: string; color?: string }[];
  caption?: string;
}

export interface BiologyNode {
  id: string;
  x: number;
  y: number;
  w?: number;
  h?: number;
  label: string;
  sublabel?: string;
  tone?: 'neutral' | 'accent' | 'warn' | 'ok';
}

export interface BiologyEdge {
  from: string;
  to: string;
  label?: string;
  dashed?: boolean;
}

export interface BiologyDiagram {
  kind: 'biology';
  title?: string;
  mode: 'pathway' | 'punnett' | 'pedigree';
  nodes?: BiologyNode[];
  edges?: BiologyEdge[];
  punnett?: {
    parent1: string[];
    parent2: string[];
    cells: string[][];
    highlights?: [number, number][];
  };
  caption?: string;
}

export type DiagramSpec =
  | FunctionPlotDiagram
  | CircuitDiagram
  | MechanicsDiagram
  | OpticsDiagram
  | GeometryDiagram
  | ChemistryDiagram
  | BiologyDiagram;

// -------- Question & Test Definitions --------

export interface QuestionOption {
  id: string; // 'A' | 'B' | 'C' | 'D'
  text: LocalizedText;
}

export interface Question {
  id: string;
  number: number;
  subject: SubjectName;
  topic: string;
  difficulty: Difficulty;
  type: QuestionType;
  positiveMarks: number;
  negativeMarks: number; // positive number representing penalty magnitude
  text: LocalizedText;
  diagram?: DiagramSpec;
  options?: QuestionOption[];
  correctAnswer: string; // 'A'|'B'|'C'|'D' for MCQ, numeric string for NUMERICAL
  numericTolerance?: number;
  solution: LocalizedText;
}

export interface MockTest {
  id: string;
  title: string;
  subtitle: string;
  examType: ExamType;
  code: string;
  durationSec: number;
  subjects: SubjectName[];
  languages: Language[];
  markingSummary: string;
  difficulty: Difficulty;
  maxViolationsBeforeAutoSubmit: number;
  description: string;
  syllabusTags: string[];
  benchmarkMean: number;
  benchmarkStdDev: number;
  questions: Question[];
}

export interface ProctorEventRecord {
  eventId: string;
  attemptId: string;
  userId: string;
  type: ViolationType;
  severity: SeverityLevel;
  questionNumber: number;
  elapsedSec: number;
  durationAwaySec: number;
  detail: string;
  timestampIso: string;
}

export interface AttemptRecord {
  attemptId: string;
  userId: string;
  candidateName: string;
  testId: string;
  testTitle: string;
  examType: ExamType;
  language: Language;
  status: 'completed' | 'auto_terminated';
  score: number;
  maxScore: number;
  correctCount: number;
  incorrectCount: number;
  unattemptedCount: number;
  accuracy: number;
  timeTakenSec: number;
  totalDurationSec: number;
  integrityScore: number;
  riskLevel: RiskLevel;
  violationCount: number;
  reviewStatus: ReviewStatus;
  reviewerNote: string;
  answers: Record<string, string | null>;
  timings: Record<string, number>;
  violationSummary: Record<string, number>;
  events: ProctorEventRecord[];
  createdAtIso: string;
  source: 'cloud' | 'local' | 'cohort';
}

export interface SubjectStats {
  subject: SubjectName;
  score: number;
  maxScore: number;
  correct: number;
  incorrect: number;
  unattempted: number;
  accuracy: number;
  avgTimeSec: number;
  totalTimeSec: number;
}

export interface TopicStats {
  subject: SubjectName;
  topic: string;
  correct: number;
  incorrect: number;
  unattempted: number;
  accuracy: number;
}

export interface DifficultyStats {
  difficulty: Difficulty;
  correct: number;
  incorrect: number;
  unattempted: number;
  accuracy: number;
}

export interface TimeOutcomePoint {
  questionId: string;
  number: number;
  subject: SubjectName;
  topic: string;
  timeSec: number;
  outcome: 'correct' | 'incorrect' | 'unattempted';
  bucket: 'Ideal Solve' | 'Rushed Mistake' | 'Slow Trap' | 'Slow Correct' | 'Skipped';
}

export interface DetailedResultAnalytics {
  score: number;
  maxScore: number;
  percentage: number;
  correctCount: number;
  incorrectCount: number;
  unattemptedCount: number;
  accuracy: number;
  estimatedPercentile: number;
  estimatedRankRange: string;
  bySubject: SubjectStats[];
  byTopic: TopicStats[];
  byDifficulty: DifficultyStats[];
  timeOutcome: TimeOutcomePoint[];
}
