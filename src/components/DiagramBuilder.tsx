import React, { useMemo, useState } from 'react';
import type { DiagramSpec } from '../types/exam';
import { validateExpression } from '../utils/mathParser';
import {
  buildChemistryRingDiagram,
  buildCircuitDiagram,
  buildGeometryDiagram,
  buildPathwayDiagram,
  buildPlotDiagram,
  buildPunnettDiagram,
  createDefaultDiagramSpec,
  type DiagramTemplateKey,
} from '../utils/questionBuilder';
import { DiagramRenderer } from './DiagramRenderer';

interface DiagramBuilderProps {
  value: DiagramSpec | undefined;
  onChange: (spec: DiagramSpec | undefined) => void;
}

type CategoryKey = 'none' | 'plot' | 'mechanics' | 'circuit' | 'optics' | 'geometry' | 'bio_chem';

const CATEGORIES: { key: CategoryKey; label: string }[] = [
  { key: 'none', label: 'No Diagram' },
  { key: 'plot', label: 'Math Graph' },
  { key: 'mechanics', label: 'Mechanics' },
  { key: 'circuit', label: 'Circuit' },
  { key: 'optics', label: 'Ray Optics' },
  { key: 'geometry', label: 'Geometry' },
  { key: 'bio_chem', label: 'Chem / Bio' },
];

function inferCategory(spec: DiagramSpec | undefined): CategoryKey {
  if (!spec) return 'none';
  if (spec.kind === 'functionPlot') return 'plot';
  if (spec.kind === 'mechanics') return 'mechanics';
  if (spec.kind === 'circuit') return 'circuit';
  if (spec.kind === 'optics') return 'optics';
  if (spec.kind === 'geometry') return 'geometry';
  return 'bio_chem';
}

const INPUT_CLASS =
  'w-full px-3 py-1.5 text-sm border border-[#CBD5E1] rounded-md bg-white text-[#142033] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]';

const LABEL_CLASS = 'block text-xs font-medium text-[#526075] mb-1';

export const DiagramBuilder: React.FC<DiagramBuilderProps> = ({ value, onChange }) => {
  const [category, setCategory] = useState<CategoryKey>(() => inferCategory(value));

  // Simple Math Plot state
  const [plotExpr, setPlotExpr] = useState(
    value?.kind === 'functionPlot' ? value.curves[0]?.expr ?? 'x^2 - 2*x + 1' : 'x^2 - 2*x + 1',
  );
  const [plotExpr2, setPlotExpr2] = useState(
    value?.kind === 'functionPlot' ? value.curves[1]?.expr ?? '' : '',
  );
  const [plotXMin, setPlotXMin] = useState(
    value?.kind === 'functionPlot' ? value.xRange[0] : -2,
  );
  const [plotXMax, setPlotXMax] = useState(
    value?.kind === 'functionPlot' ? value.xRange[1] : 4,
  );
  const [plotYMin, setPlotYMin] = useState(
    value?.kind === 'functionPlot' ? value.yRange[0] : -1,
  );
  const [plotYMax, setPlotYMax] = useState(
    value?.kind === 'functionPlot' ? value.yRange[1] : 5,
  );
  const [plotShade, setPlotShade] = useState(
    value?.kind === 'functionPlot' ? Boolean(value.curves[0]?.fillArea) : true,
  );
  const [shadeFrom, setShadeFrom] = useState(
    value?.kind === 'functionPlot' ? value.curves[0]?.fillArea?.from ?? 0 : 0,
  );
  const [shadeTo, setShadeTo] = useState(
    value?.kind === 'functionPlot' ? value.curves[0]?.fillArea?.to ?? 3 : 3,
  );
  const [ptLabel, setPtLabel] = useState(
    value?.kind === 'functionPlot' ? value.points?.[0]?.label ?? '' : '',
  );
  const [ptX, setPtX] = useState(
    value?.kind === 'functionPlot' ? value.points?.[0]?.x ?? 1 : 1,
  );
  const [ptY, setPtY] = useState(
    value?.kind === 'functionPlot' ? value.points?.[0]?.y ?? 0 : 0,
  );

  // Mechanics state
  const [mechScene, setMechScene] = useState<'incline' | 'atwood' | 'spring_block'>(
    value?.kind === 'mechanics' && (value.scene === 'atwood' || value.scene === 'spring_block')
      ? value.scene
      : 'incline',
  );
  const [mechAngle, setMechAngle] = useState(
    value?.kind === 'mechanics' ? value.params.angleDeg ?? 30 : 30,
  );
  const [mechMassA, setMechMassA] = useState(
    value?.kind === 'mechanics' ? value.params.massA ?? '4 kg' : '4 kg',
  );
  const [mechMassB, setMechMassB] = useState(
    value?.kind === 'mechanics' ? value.params.massB ?? '5 kg' : '5 kg',
  );
  const [mechExtra, setMechExtra] = useState(
    value?.kind === 'mechanics'
      ? value.params.frictionLabel ?? value.params.springK ?? value.params.gravityLabel ?? 'μ = 0.25, g = 10 m/s²'
      : 'μ = 0.25, g = 10 m/s²',
  );

  // Circuit state
  const [circuitVar, setCircuitVar] = useState<'simple' | 'rc' | 'bridge'>('simple');
  const [cirV, setCirV] = useState('12 V');
  const [cirR1, setCirR1] = useState('4 Ω');
  const [cirR2, setCirR2] = useState('2 Ω');
  const [cirR3, setCirR3] = useState('6 Ω');
  const [cirC, setCirC] = useState('20 μF');

  // Optics state
  const [optEl, setOptEl] = useState<'convex_lens' | 'concave_lens' | 'prism'>(
    value?.kind === 'optics' && (value.element === 'concave_lens' || value.element === 'prism')
      ? value.element
      : 'convex_lens',
  );
  const [optF, setOptF] = useState(
    value?.kind === 'optics' ? value.focalLengthPx ?? 85 : 85,
  );
  const [optU, setOptU] = useState(
    value?.kind === 'optics' ? value.objectDistPx ?? 165 : 165,
  );
  const [optPrismA, setOptPrismA] = useState(
    value?.kind === 'optics' ? value.prismAngleDeg ?? 60 : 60,
  );
  const [optAngleLbl, setOptAngleLbl] = useState(
    value?.kind === 'optics' ? value.incidentAngleLabel ?? 'i = 45°' : 'i = 45°',
  );

  // Geometry state
  const [geoVar, setGeoVar] = useState<'triangle' | 'circle'>('triangle');
  const [geoP1, setGeoP1] = useState('A');
  const [geoP2, setGeoP2] = useState('B');
  const [geoP3, setGeoP3] = useState('C');
  const [geoRadius, setGeoRadius] = useState(5);

  // Chem / Bio state
  const [bioChemMode, setBioChemMode] = useState<'ring' | 'punnett' | 'pathway'>(
    value?.kind === 'biology'
      ? value.mode === 'punnett'
        ? 'punnett'
        : 'pathway'
      : 'ring',
  );
  const [chemTop, setChemTop] = useState('OH');
  const [chemRight, setChemRight] = useState('');
  const [pun1A, setPun1A] = useState('T');
  const [pun1B, setPun1B] = useState('t');
  const [pun2A, setPun2A] = useState('T');
  const [pun2B, setPun2B] = useState('t');
  const [step1, setStep1] = useState('Glucose');
  const [step2, setStep2] = useState('Pyruvate');
  const [step3, setStep3] = useState('Acetyl-CoA');
  const [edge1, setEdge1] = useState('Glycolysis');
  const [edge2, setEdge2] = useState('Link Rxn');

  const plotExprCheck = useMemo(() => validateExpression(plotExpr), [plotExpr]);
  const plotExpr2Check = useMemo(
    () => (plotExpr2.trim() ? validateExpression(plotExpr2) : { valid: true }),
    [plotExpr2],
  );

  const selectCategory = (cat: CategoryKey) => {
    setCategory(cat);
    const defaultMap: Record<CategoryKey, DiagramTemplateKey> = {
      none: 'none',
      plot: 'functionPlot',
      mechanics: mechScene,
      circuit:
        circuitVar === 'rc'
          ? 'circuit_rc'
          : circuitVar === 'bridge'
            ? 'circuit_bridge'
            : 'circuit_simple',
      optics:
        optEl === 'concave_lens'
          ? 'optics_concave'
          : optEl === 'prism'
            ? 'optics_prism'
            : 'optics_convex',
      geometry: geoVar === 'circle' ? 'geo_circle' : 'geo_triangle',
      bio_chem:
        bioChemMode === 'punnett'
          ? 'bio_punnett'
          : bioChemMode === 'pathway'
            ? 'bio_pathway'
            : 'chem_ring',
    };
    onChange(createDefaultDiagramSpec(defaultMap[cat]));
  };

  const emitPlot = (overrides?: Partial<{
    expr: string;
    expr2: string;
    xMin: number;
    xMax: number;
    yMin: number;
    yMax: number;
    shade: boolean;
    sFrom: number;
    sTo: number;
    pLbl: string;
    pX: number;
    pY: number;
  }>) => {
    const next = {
      expr: overrides?.expr ?? plotExpr,
      expr2: overrides?.expr2 ?? plotExpr2,
      xMin: overrides?.xMin ?? plotXMin,
      xMax: overrides?.xMax ?? plotXMax,
      yMin: overrides?.yMin ?? plotYMin,
      yMax: overrides?.yMax ?? plotYMax,
      shade: overrides?.shade ?? plotShade,
      sFrom: overrides?.sFrom ?? shadeFrom,
      sTo: overrides?.sTo ?? shadeTo,
      pLbl: overrides?.pLbl ?? ptLabel,
      pX: overrides?.pX ?? ptX,
      pY: overrides?.pY ?? ptY,
    };
    if (!validateExpression(next.expr).valid) return;
    if (next.expr2.trim() && !validateExpression(next.expr2).valid) return;
    onChange(
      buildPlotDiagram({
        expr: next.expr,
        expr2: next.expr2,
        xMin: next.xMin,
        xMax: next.xMax,
        yMin: next.yMin,
        yMax: next.yMax,
        shadeEnabled: next.shade,
        shadeFrom: next.sFrom,
        shadeTo: next.sTo,
        pointLabel: next.pLbl,
        pointX: next.pX,
        pointY: next.pY,
      }),
    );
  };

  const emitMechanics = (overrides?: Partial<{
    scene: 'incline' | 'atwood' | 'spring_block';
    angle: number;
    massA: string;
    massB: string;
    extra: string;
  }>) => {
    const sc = overrides?.scene ?? mechScene;
    const ang = overrides?.angle ?? mechAngle;
    const mA = overrides?.massA ?? mechMassA;
    const mB = overrides?.massB ?? mechMassB;
    const ex = overrides?.extra ?? mechExtra;
    if (sc === 'incline') {
      onChange({
        kind: 'mechanics',
        title: `Inclined Plane (${ang}°)`,
        scene: 'incline',
        params: {
          angleDeg: ang,
          massA: mA,
          frictionLabel: ex,
          forces: [
            { label: 'f', dir: 'up_slope', color: '#1D4ED8' },
            { label: 'mg sinθ', dir: 'down_slope', color: '#B91C1C' },
          ],
        },
      });
    } else if (sc === 'atwood') {
      onChange({
        kind: 'mechanics',
        title: 'Pulley (Atwood) System',
        scene: 'atwood',
        params: { massA: mA, massB: mB, gravityLabel: ex || 'g = 10 m/s²' },
      });
    } else {
      onChange({
        kind: 'mechanics',
        title: 'Spring-Block System',
        scene: 'spring_block',
        params: { massA: mA, springK: ex || 'k = 200 N/m', velocityLabel: 'x' },
      });
    }
  };

  const emitCircuit = (overrides?: Partial<{
    variant: 'simple' | 'rc' | 'bridge';
    v: string;
    r1: string;
    r2: string;
    r3: string;
    c: string;
  }>) => {
    const v = overrides?.variant ?? circuitVar;
    onChange(
      buildCircuitDiagram(v, {
        voltage: overrides?.v ?? cirV,
        r1: overrides?.r1 ?? cirR1,
        r2: overrides?.r2 ?? cirR2,
        r3: overrides?.r3 ?? cirR3,
        cap: overrides?.c ?? cirC,
      }),
    );
  };

  const emitOptics = (overrides?: Partial<{
    el: 'convex_lens' | 'concave_lens' | 'prism';
    f: number;
    u: number;
    prismA: number;
    angleLbl: string;
  }>) => {
    const el = overrides?.el ?? optEl;
    if (el === 'prism') {
      onChange({
        kind: 'optics',
        title: 'Refraction Through Prism',
        element: 'prism',
        prismAngleDeg: overrides?.prismA ?? optPrismA,
        incidentAngleLabel: overrides?.angleLbl ?? optAngleLbl,
      });
    } else {
      onChange({
        kind: 'optics',
        title: el === 'convex_lens' ? 'Convex Lens Ray Diagram' : 'Concave Lens Ray Diagram',
        element: el,
        focalLengthPx: overrides?.f ?? optF,
        objectDistPx: overrides?.u ?? optU,
        objectHeightPx: 52,
        objectLabel: 'Object',
        imageLabel: 'Image',
      });
    }
  };

  const emitGeometry = (overrides?: Partial<{
    variant: 'triangle' | 'circle';
    p1: string;
    p2: string;
    p3: string;
    r: number;
  }>) => {
    onChange(
      buildGeometryDiagram(overrides?.variant ?? geoVar, {
        p1: overrides?.p1 ?? geoP1,
        p2: overrides?.p2 ?? geoP2,
        p3: overrides?.p3 ?? geoP3,
        radius: overrides?.r ?? geoRadius,
      }),
    );
  };

  const emitBioChem = (overrides?: Partial<{
    mode: 'ring' | 'punnett' | 'pathway';
    top: string;
    right: string;
    p1a: string;
    p1b: string;
    p2a: string;
    p2b: string;
    s1: string;
    s2: string;
    s3: string;
    e1: string;
    e2: string;
  }>) => {
    const m = overrides?.mode ?? bioChemMode;
    if (m === 'ring') {
      onChange(
        buildChemistryRingDiagram(overrides?.top ?? chemTop, overrides?.right ?? chemRight),
      );
    } else if (m === 'punnett') {
      onChange(
        buildPunnettDiagram(
          [overrides?.p1a ?? pun1A, overrides?.p1b ?? pun1B],
          [overrides?.p2a ?? pun2A, overrides?.p2b ?? pun2B],
        ),
      );
    } else {
      onChange(
        buildPathwayDiagram(
          overrides?.s1 ?? step1,
          overrides?.s2 ?? step2,
          overrides?.s3 ?? step3,
          overrides?.e1 ?? edge1,
          overrides?.e2 ?? edge2,
        ),
      );
    }
  };

  return (
    <div className="space-y-4">
      {/* Simple category selector */}
      <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Vector diagram type">
        {CATEGORIES.map((cat) => (
          <button
            key={cat.key}
            type="button"
            role="tab"
            aria-selected={category === cat.key}
            onClick={() => selectCategory(cat.key)}
            className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
              category === cat.key
                ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                : 'bg-white text-[#334155] border-[#DFE3EA] hover:bg-[#F1F5F9]'
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {category === 'none' && (
        <p className="text-xs text-[#64748B]">
          No diagram attached. Pick any category above to generate a crisp, scalable SVG diagram with simple form fields — no image files or JSON needed.
        </p>
      )}

      {/* 1. Math Graph */}
      {category === 'plot' && (
        <div className="space-y-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={LABEL_CLASS} htmlFor="db-plot-expr">
                Curve f(x) =
              </label>
              <input
                id="db-plot-expr"
                type="text"
                value={plotExpr}
                onChange={(e) => {
                  setPlotExpr(e.target.value);
                  emitPlot({ expr: e.target.value });
                }}
                placeholder="e.g. x^2 - 2*x + 1"
                className={`${INPUT_CLASS} font-mono`}
              />
              {!plotExprCheck.valid && (
                <p className="text-[11px] text-[#B91C1C] mt-1">{plotExprCheck.error}</p>
              )}
            </div>
            <div>
              <label className={LABEL_CLASS} htmlFor="db-plot-expr2">
                Optional 2nd curve g(x) =
              </label>
              <input
                id="db-plot-expr2"
                type="text"
                value={plotExpr2}
                onChange={(e) => {
                  setPlotExpr2(e.target.value);
                  emitPlot({ expr2: e.target.value });
                }}
                placeholder="e.g. x + 1 (optional)"
                className={`${INPUT_CLASS} font-mono`}
              />
              {!plotExpr2Check.valid && (
                <p className="text-[11px] text-[#B91C1C] mt-1">{plotExpr2Check.error}</p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#526075]">
            <span>Quick formulas:</span>
            {['x^2 - 2*x + 1', 'sin(x)', '2*exp(-0.3*x)*cos(3*x)', '1/x'].map((formula) => (
              <button
                key={formula}
                type="button"
                onClick={() => {
                  setPlotExpr(formula);
                  emitPlot({ expr: formula });
                }}
                className="font-mono text-[#1D4ED8] hover:underline cursor-pointer"
              >
                {formula}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className={LABEL_CLASS} htmlFor="db-xmin">X min</label>
              <input
                id="db-xmin"
                type="number"
                value={plotXMin}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setPlotXMin(v);
                  emitPlot({ xMin: v });
                }}
                className={`${INPUT_CLASS} font-mono tabular-nums`}
              />
            </div>
            <div>
              <label className={LABEL_CLASS} htmlFor="db-xmax">X max</label>
              <input
                id="db-xmax"
                type="number"
                value={plotXMax}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setPlotXMax(v);
                  emitPlot({ xMax: v });
                }}
                className={`${INPUT_CLASS} font-mono tabular-nums`}
              />
            </div>
            <div>
              <label className={LABEL_CLASS} htmlFor="db-ymin">Y min</label>
              <input
                id="db-ymin"
                type="number"
                value={plotYMin}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setPlotYMin(v);
                  emitPlot({ yMin: v });
                }}
                className={`${INPUT_CLASS} font-mono tabular-nums`}
              />
            </div>
            <div>
              <label className={LABEL_CLASS} htmlFor="db-ymax">Y max</label>
              <input
                id="db-ymax"
                type="number"
                value={plotYMax}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setPlotYMax(v);
                  emitPlot({ yMax: v });
                }}
                className={`${INPUT_CLASS} font-mono tabular-nums`}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
            <label className="flex items-center gap-2 text-xs font-medium text-[#334155] cursor-pointer sm:mt-5">
              <input
                type="checkbox"
                checked={plotShade}
                onChange={(e) => {
                  setPlotShade(e.target.checked);
                  emitPlot({ shade: e.target.checked });
                }}
                className="w-4 h-4 accent-[#1D4ED8]"
              />
              Shade area under curve
            </label>
            {plotShade && (
              <>
                <div>
                  <label className={LABEL_CLASS} htmlFor="db-sfrom">Shade from x =</label>
                  <input
                    id="db-sfrom"
                    type="number"
                    value={shadeFrom}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      setShadeFrom(v);
                      emitPlot({ sFrom: v });
                    }}
                    className={`${INPUT_CLASS} font-mono tabular-nums`}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS} htmlFor="db-sto">to x =</label>
                  <input
                    id="db-sto"
                    type="number"
                    value={shadeTo}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      setShadeTo(v);
                      emitPlot({ sTo: v });
                    }}
                    className={`${INPUT_CLASS} font-mono tabular-nums`}
                  />
                </div>
              </>
            )}
          </div>

          <div className="grid grid-cols-3 gap-3 pt-1">
            <div>
              <label className={LABEL_CLASS} htmlFor="db-ptlbl">Highlight point label</label>
              <input
                id="db-ptlbl"
                type="text"
                value={ptLabel}
                onChange={(e) => {
                  setPtLabel(e.target.value);
                  emitPlot({ pLbl: e.target.value });
                }}
                placeholder="e.g. Vertex"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS} htmlFor="db-ptx">Point x</label>
              <input
                id="db-ptx"
                type="number"
                value={ptX}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setPtX(v);
                  emitPlot({ pX: v });
                }}
                className={`${INPUT_CLASS} font-mono tabular-nums`}
              />
            </div>
            <div>
              <label className={LABEL_CLASS} htmlFor="db-pty">Point y</label>
              <input
                id="db-pty"
                type="number"
                value={ptY}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setPtY(v);
                  emitPlot({ pY: v });
                }}
                className={`${INPUT_CLASS} font-mono tabular-nums`}
              />
            </div>
          </div>
        </div>
      )}

      {/* 2. Mechanics */}
      {category === 'mechanics' && (
        <div className="space-y-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-4">
          <div className="flex flex-wrap gap-2">
            {(
              [
                ['incline', 'Inclined Plane'],
                ['atwood', 'Pulley (Atwood)'],
                ['spring_block', 'Spring & Block'],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => {
                  setMechScene(k);
                  const nextExtra =
                    k === 'spring_block' ? 'k = 200 N/m' : k === 'atwood' ? 'g = 10 m/s²' : 'μ = 0.25, g = 10 m/s²';
                  setMechExtra(nextExtra);
                  emitMechanics({ scene: k, extra: nextExtra });
                }}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md border cursor-pointer ${
                  mechScene === k
                    ? 'bg-[#0F172A] text-white border-[#0F172A]'
                    : 'bg-white text-[#334155] border-[#CBD5E1]'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className={LABEL_CLASS} htmlFor="db-massa">
                {mechScene === 'atwood' ? 'Mass m₁' : 'Block mass'}
              </label>
              <input
                id="db-massa"
                type="text"
                value={mechMassA}
                onChange={(e) => {
                  setMechMassA(e.target.value);
                  emitMechanics({ massA: e.target.value });
                }}
                className={INPUT_CLASS}
              />
            </div>
            {mechScene === 'incline' && (
              <div>
                <label className={LABEL_CLASS} htmlFor="db-angle">
                  Slope angle ({mechAngle}°)
                </label>
                <input
                  id="db-angle"
                  type="range"
                  min={15}
                  max={60}
                  value={mechAngle}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    setMechAngle(v);
                    emitMechanics({ angle: v });
                  }}
                  className="w-full mt-2 accent-[#1D4ED8]"
                />
              </div>
            )}
            {mechScene === 'atwood' && (
              <div>
                <label className={LABEL_CLASS} htmlFor="db-massb">Mass m₂</label>
                <input
                  id="db-massb"
                  type="text"
                  value={mechMassB}
                  onChange={(e) => {
                    setMechMassB(e.target.value);
                    emitMechanics({ massB: e.target.value });
                  }}
                  className={INPUT_CLASS}
                />
              </div>
            )}
            <div>
              <label className={LABEL_CLASS} htmlFor="db-mextra">
                {mechScene === 'spring_block' ? 'Spring constant' : 'Friction / Gravity note'}
              </label>
              <input
                id="db-mextra"
                type="text"
                value={mechExtra}
                onChange={(e) => {
                  setMechExtra(e.target.value);
                  emitMechanics({ extra: e.target.value });
                }}
                className={INPUT_CLASS}
              />
            </div>
          </div>
        </div>
      )}

      {/* 3. DC Circuit */}
      {category === 'circuit' && (
        <div className="space-y-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-4">
          <div className="flex flex-wrap gap-2">
            {(
              [
                ['simple', 'Simple DC Loop'],
                ['rc', 'Series RC'],
                ['bridge', 'Series-Parallel'],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => {
                  setCircuitVar(k);
                  emitCircuit({ variant: k });
                }}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md border cursor-pointer ${
                  circuitVar === k
                    ? 'bg-[#0F172A] text-white border-[#0F172A]'
                    : 'bg-white text-[#334155] border-[#CBD5E1]'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className={LABEL_CLASS} htmlFor="db-cv">Battery V</label>
              <input
                id="db-cv"
                type="text"
                value={cirV}
                onChange={(e) => {
                  setCirV(e.target.value);
                  emitCircuit({ v: e.target.value });
                }}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS} htmlFor="db-cr1">Resistor R₁</label>
              <input
                id="db-cr1"
                type="text"
                value={cirR1}
                onChange={(e) => {
                  setCirR1(e.target.value);
                  emitCircuit({ r1: e.target.value });
                }}
                className={INPUT_CLASS}
              />
            </div>
            {circuitVar !== 'rc' ? (
              <div>
                <label className={LABEL_CLASS} htmlFor="db-cr2">Resistor R₂</label>
                <input
                  id="db-cr2"
                  type="text"
                  value={cirR2}
                  onChange={(e) => {
                    setCirR2(e.target.value);
                    emitCircuit({ r2: e.target.value });
                  }}
                  className={INPUT_CLASS}
                />
              </div>
            ) : (
              <div>
                <label className={LABEL_CLASS} htmlFor="db-cc">Capacitor C</label>
                <input
                  id="db-cc"
                  type="text"
                  value={cirC}
                  onChange={(e) => {
                    setCirC(e.target.value);
                    emitCircuit({ c: e.target.value });
                  }}
                  className={INPUT_CLASS}
                />
              </div>
            )}
            {circuitVar === 'bridge' && (
              <div>
                <label className={LABEL_CLASS} htmlFor="db-cr3">Resistor R₃</label>
                <input
                  id="db-cr3"
                  type="text"
                  value={cirR3}
                  onChange={(e) => {
                    setCirR3(e.target.value);
                    emitCircuit({ r3: e.target.value });
                  }}
                  className={INPUT_CLASS}
                />
              </div>
            )}
          </div>
        </div>
      )}

      {/* 4. Ray Optics */}
      {category === 'optics' && (
        <div className="space-y-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-4">
          <div className="flex flex-wrap gap-2">
            {(
              [
                ['convex_lens', 'Convex Lens'],
                ['concave_lens', 'Concave Lens'],
                ['prism', 'Prism'],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => {
                  setOptEl(k);
                  emitOptics({ el: k });
                }}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md border cursor-pointer ${
                  optEl === k
                    ? 'bg-[#0F172A] text-white border-[#0F172A]'
                    : 'bg-white text-[#334155] border-[#CBD5E1]'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
          {optEl === 'prism' ? (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={LABEL_CLASS} htmlFor="db-pa">Prism Angle (°)</label>
                <input
                  id="db-pa"
                  type="number"
                  min={30}
                  max={90}
                  value={optPrismA}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    setOptPrismA(v);
                    emitOptics({ prismA: v });
                  }}
                  className={`${INPUT_CLASS} font-mono tabular-nums`}
                />
              </div>
              <div>
                <label className={LABEL_CLASS} htmlFor="db-pi">Incident Ray Label</label>
                <input
                  id="db-pi"
                  type="text"
                  value={optAngleLbl}
                  onChange={(e) => {
                    setOptAngleLbl(e.target.value);
                    emitOptics({ angleLbl: e.target.value });
                  }}
                  className={INPUT_CLASS}
                />
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={LABEL_CLASS} htmlFor="db-of">Focal Length ({optF}px)</label>
                <input
                  id="db-of"
                  type="range"
                  min={50}
                  max={130}
                  value={optF}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    setOptF(v);
                    emitOptics({ f: v });
                  }}
                  className="w-full mt-2 accent-[#1D4ED8]"
                />
              </div>
              <div>
                <label className={LABEL_CLASS} htmlFor="db-ou">Object Distance ({optU}px)</label>
                <input
                  id="db-ou"
                  type="range"
                  min={90}
                  max={220}
                  value={optU}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    setOptU(v);
                    emitOptics({ u: v });
                  }}
                  className="w-full mt-2 accent-[#1D4ED8]"
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* 5. Geometry */}
      {category === 'geometry' && (
        <div className="space-y-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-4">
          <div className="flex flex-wrap gap-2">
            {(
              [
                ['triangle', 'Triangle'],
                ['circle', 'Circle + Chord'],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => {
                  setGeoVar(k);
                  emitGeometry({ variant: k });
                }}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md border cursor-pointer ${
                  geoVar === k
                    ? 'bg-[#0F172A] text-white border-[#0F172A]'
                    : 'bg-white text-[#334155] border-[#CBD5E1]'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className={LABEL_CLASS} htmlFor="db-gp1">Point 1</label>
              <input
                id="db-gp1"
                type="text"
                maxLength={4}
                value={geoP1}
                onChange={(e) => {
                  setGeoP1(e.target.value);
                  emitGeometry({ p1: e.target.value });
                }}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS} htmlFor="db-gp2">Point 2</label>
              <input
                id="db-gp2"
                type="text"
                maxLength={4}
                value={geoP2}
                onChange={(e) => {
                  setGeoP2(e.target.value);
                  emitGeometry({ p2: e.target.value });
                }}
                className={INPUT_CLASS}
              />
            </div>
            {geoVar === 'triangle' ? (
              <div>
                <label className={LABEL_CLASS} htmlFor="db-gp3">Point 3</label>
                <input
                  id="db-gp3"
                  type="text"
                  maxLength={4}
                  value={geoP3}
                  onChange={(e) => {
                    setGeoP3(e.target.value);
                    emitGeometry({ p3: e.target.value });
                  }}
                  className={INPUT_CLASS}
                />
              </div>
            ) : (
              <div>
                <label className={LABEL_CLASS} htmlFor="db-gr">Radius</label>
                <input
                  id="db-gr"
                  type="number"
                  min={2}
                  max={6}
                  step={0.5}
                  value={geoRadius}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    setGeoRadius(v);
                    emitGeometry({ r: v });
                  }}
                  className={`${INPUT_CLASS} font-mono tabular-nums`}
                />
              </div>
            )}
          </div>
        </div>
      )}

      {/* 6. Chemistry / Biology */}
      {category === 'bio_chem' && (
        <div className="space-y-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-4">
          <div className="flex flex-wrap gap-2">
            {(
              [
                ['ring', 'Aromatic Ring'],
                ['punnett', 'Punnett Square'],
                ['pathway', '3-Step Flowchart'],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => {
                  setBioChemMode(k);
                  emitBioChem({ mode: k });
                }}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md border cursor-pointer ${
                  bioChemMode === k
                    ? 'bg-[#0F172A] text-white border-[#0F172A]'
                    : 'bg-white text-[#334155] border-[#CBD5E1]'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          {bioChemMode === 'ring' && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={LABEL_CLASS} htmlFor="db-ct">Top group (e.g. OH, NH₂, NO₂)</label>
                <input
                  id="db-ct"
                  type="text"
                  maxLength={6}
                  value={chemTop}
                  onChange={(e) => {
                    setChemTop(e.target.value);
                    emitBioChem({ top: e.target.value });
                  }}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className={LABEL_CLASS} htmlFor="db-cr">Optional ortho group (e.g. CH₃)</label>
                <input
                  id="db-cr"
                  type="text"
                  maxLength={6}
                  value={chemRight}
                  onChange={(e) => {
                    setChemRight(e.target.value);
                    emitBioChem({ right: e.target.value });
                  }}
                  className={INPUT_CLASS}
                />
              </div>
            </div>
          )}

          {bioChemMode === 'punnett' && (
            <div className="grid grid-cols-4 gap-3">
              <div>
                <label className={LABEL_CLASS} htmlFor="db-p1a">P1 allele 1</label>
                <input
                  id="db-p1a"
                  type="text"
                  maxLength={2}
                  value={pun1A}
                  onChange={(e) => {
                    setPun1A(e.target.value);
                    emitBioChem({ p1a: e.target.value });
                  }}
                  className={`${INPUT_CLASS} font-mono text-center`}
                />
              </div>
              <div>
                <label className={LABEL_CLASS} htmlFor="db-p1b">P1 allele 2</label>
                <input
                  id="db-p1b"
                  type="text"
                  maxLength={2}
                  value={pun1B}
                  onChange={(e) => {
                    setPun1B(e.target.value);
                    emitBioChem({ p1b: e.target.value });
                  }}
                  className={`${INPUT_CLASS} font-mono text-center`}
                />
              </div>
              <div>
                <label className={LABEL_CLASS} htmlFor="db-p2a">P2 allele 1</label>
                <input
                  id="db-p2a"
                  type="text"
                  maxLength={2}
                  value={pun2A}
                  onChange={(e) => {
                    setPun2A(e.target.value);
                    emitBioChem({ p2a: e.target.value });
                  }}
                  className={`${INPUT_CLASS} font-mono text-center`}
                />
              </div>
              <div>
                <label className={LABEL_CLASS} htmlFor="db-p2b">P2 allele 2</label>
                <input
                  id="db-p2b"
                  type="text"
                  maxLength={2}
                  value={pun2B}
                  onChange={(e) => {
                    setPun2B(e.target.value);
                    emitBioChem({ p2b: e.target.value });
                  }}
                  className={`${INPUT_CLASS} font-mono text-center`}
                />
              </div>
            </div>
          )}

          {bioChemMode === 'pathway' && (
            <div className="space-y-3">
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className={LABEL_CLASS} htmlFor="db-s1">Step 1</label>
                  <input
                    id="db-s1"
                    type="text"
                    value={step1}
                    onChange={(e) => {
                      setStep1(e.target.value);
                      emitBioChem({ s1: e.target.value });
                    }}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS} htmlFor="db-s2">Step 2</label>
                  <input
                    id="db-s2"
                    type="text"
                    value={step2}
                    onChange={(e) => {
                      setStep2(e.target.value);
                      emitBioChem({ s2: e.target.value });
                    }}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS} htmlFor="db-s3">Step 3</label>
                  <input
                    id="db-s3"
                    type="text"
                    value={step3}
                    onChange={(e) => {
                      setStep3(e.target.value);
                      emitBioChem({ s3: e.target.value });
                    }}
                    className={INPUT_CLASS}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={LABEL_CLASS} htmlFor="db-e1">Arrow 1 label</label>
                  <input
                    id="db-e1"
                    type="text"
                    value={edge1}
                    onChange={(e) => {
                      setEdge1(e.target.value);
                      emitBioChem({ e1: e.target.value });
                    }}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS} htmlFor="db-e2">Arrow 2 label</label>
                  <input
                    id="db-e2"
                    type="text"
                    value={edge2}
                    onChange={(e) => {
                      setEdge2(e.target.value);
                      emitBioChem({ e2: e.target.value });
                    }}
                    className={INPUT_CLASS}
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Inline live vector preview when diagram is active */}
      {value && (
        <div className="pt-1">
          <DiagramRenderer spec={value} />
        </div>
      )}
    </div>
  );
};
