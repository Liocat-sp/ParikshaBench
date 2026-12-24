import type {
  ProctorEventRecord,
  RiskLevel,
  SeverityLevel,
  ViolationType,
} from '../types/exam';

export const VIOLATION_META: Record<
  ViolationType,
  { label: string; severity: SeverityLevel; penalty: number; strikeCount: number }
> = {
  FULLSCREEN_EXIT: {
    label: 'Fullscreen Exit',
    severity: 'high',
    penalty: 16,
    strikeCount: 1,
  },
  TAB_SWITCH: {
    label: 'Tab Switch',
    severity: 'high',
    penalty: 18,
    strikeCount: 1,
  },
  WINDOW_BLUR: {
    label: 'Window Focus Lost',
    severity: 'medium',
    penalty: 8,
    strikeCount: 0,
  },
  COPY_ATTEMPT: {
    label: 'Copy / Cut Attempt',
    severity: 'medium',
    penalty: 10,
    strikeCount: 1,
  },
  CONTEXT_MENU: {
    label: 'Right-Click Blocked',
    severity: 'low',
    penalty: 4,
    strikeCount: 0,
  },
  SHORTCUT_BLOCKED: {
    label: 'Restricted Shortcut',
    severity: 'medium',
    penalty: 10,
    strikeCount: 1,
  },
  CAMERA_LOST: {
    label: 'Camera Presence Lost',
    severity: 'high',
    penalty: 14,
    strikeCount: 1,
  },
  IDLE_ANOMALY: {
    label: 'Extended Inactivity',
    severity: 'low',
    penalty: 5,
    strikeCount: 0,
  },
  AUTO_TERMINATED: {
    label: 'Auto-Terminated',
    severity: 'critical',
    penalty: 25,
    strikeCount: 0,
  },
};

export function computeIntegrityScore(events: Pick<ProctorEventRecord, 'type' | 'durationAwaySec'>[]): number {
  let score = 100;
  for (const ev of events) {
    const meta = VIOLATION_META[ev.type];
    let penalty = meta.penalty;
    // Scale tab/fullscreen penalty if candidate stayed away > 10s
    if ((ev.type === 'TAB_SWITCH' || ev.type === 'FULLSCREEN_EXIT') && ev.durationAwaySec > 10) {
      penalty += Math.min(12, Math.floor(ev.durationAwaySec / 10) * 3);
    }
    score -= penalty;
  }
  return Math.max(0, Math.min(100, Math.round(score)));
}

export function classifyRiskLevel(integrityScore: number): RiskLevel {
  if (integrityScore >= 80) return 'low';
  if (integrityScore >= 50) return 'moderate';
  return 'high';
}

export function countStrikes(events: Pick<ProctorEventRecord, 'type'>[]): number {
  return events.reduce((acc, ev) => acc + VIOLATION_META[ev.type].strikeCount, 0);
}

export function shouldAutoTerminate(
  events: Pick<ProctorEventRecord, 'type'>[],
  maxStrikes: number,
): boolean {
  return countStrikes(events) >= Math.max(1, maxStrikes);
}

export function summarizeViolations(events: Pick<ProctorEventRecord, 'type'>[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const ev of events) {
    counts[ev.type] = (counts[ev.type] ?? 0) + 1;
  }
  return counts;
}
