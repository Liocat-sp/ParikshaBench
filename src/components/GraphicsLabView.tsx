import React, { useMemo, useState } from 'react';
import type { DiagramSpec } from '../types/exam';
import { validateExpression } from '../utils/mathParser';
import { DiagramRenderer } from './DiagramRenderer';

interface Preset {
  id: string;
  label: string;
  spec: DiagramSpec;
}

const LAB_PRESETS: Preset[] = [
  {
    id: 'plot',
    label: 'Function Plot',
    spec: {
      kind: 'functionPlot',
      title: 'Live Expression Plotter — f(x)',
      xRange: [-6, 6],
      yRange: [-3, 3],
      xLabel: 'x',
      yLabel: 'f(x)',
      gridStep: { x: 2, y: 1 },
      curves: [
        { expr: 'sin(x) + 0.5*cos(2*x)', color: '#1D4ED8', label: 'f(x)' },
      ],
      caption: 'Edit the expression below (supports sin, cos, exp, ln, sqrt, abs, ^, pi, e) to regenerate SVG live.',
    },
  },
  {
    id: 'damped',
    label: 'Damped Wave',
    spec: {
      kind: 'functionPlot',
      title: 'Damped Harmonic Oscillator Envelope',
      xRange: [0, 8],
      yRange: [-4, 4],
      xLabel: 't (s)',
      yLabel: 'x(t)',
      gridStep: { x: 1, y: 1 },
      curves: [
        { expr: '3.5 * exp(-0.35*x) * cos(3*x)', color: '#1D4ED8', label: 'x(t)' },
        { expr: '3.5 * exp(-0.35*x)', color: '#B91C1C', dashed: true, label: 'Envelope' },
        { expr: '-3.5 * exp(-0.35*x)', color: '#B91C1C', dashed: true },
      ],
    },
  },
  {
    id: 'circuit',
    label: 'RC Circuit',
    spec: {
      kind: 'circuit',
      title: 'Series RC Charging Schematic',
      width: 520,
      height: 230,
      elements: [
        { id: 'bat', type: 'battery', from: [80, 190], to: [80, 50], label: 'V₀', value: '10 V', currentArrow: true },
        { id: 'sw', type: 'switch', from: [80, 50], to: [220, 50], label: 'S (t=0)' },
        { id: 'r1', type: 'resistor', from: [220, 50], to: [410, 50], label: 'R', value: '5 kΩ' },
        { id: 'c1', type: 'capacitor', from: [410, 50], to: [410, 190], label: 'C', value: '20 μF' },
        { id: 'w1', type: 'wire', from: [410, 190], to: [80, 190] },
      ],
      grounds: [[80, 190]],
    },
  },
  {
    id: 'incline',
    label: 'Inclined Plane',
    spec: {
      kind: 'mechanics',
      title: 'Parametric Free-Body Diagram',
      scene: 'incline',
      params: {
        angleDeg: 37,
        massA: '5 kg',
        frictionLabel: 'μ = 0.25, g = 10 m/s²',
        forces: [
          { label: 'f', dir: 'up_slope', color: '#1D4ED8' },
          { label: 'mg sinθ', dir: 'down_slope', color: '#B91C1C' },
        ],
      },
    },
  },
  {
    id: 'optics',
    label: 'Convex Lens',
    spec: {
      kind: 'optics',
      title: 'Thin Convex Lens Ray Trace',
      element: 'convex_lens',
      focalLengthPx: 85,
      objectDistPx: 165,
      objectHeightPx: 54,
      objectLabel: 'Object',
      imageLabel: 'Real Image',
    },
  },
  {
    id: 'chem',
    label: 'Aromatic Ring',
    spec: {
      kind: 'chemistry',
      title: 'Phenol Skeletal Representation',
      ringCenter: { x: 250, y: 125, r: 34, aromatic: true },
      atoms: [
        { id: 'c1', x: 250, y: 65, symbol: '' },
        { id: 'c2', x: 302, y: 95, symbol: '' },
        { id: 'c3', x: 302, y: 155, symbol: '' },
        { id: 'c4', x: 250, y: 185, symbol: '' },
        { id: 'c5', x: 198, y: 155, symbol: '' },
        { id: 'c6', x: 198, y: 95, symbol: '' },
        { id: 'oh', x: 250, y: 26, symbol: 'OH', color: '#B91C1C' },
      ],
      bonds: [
        { from: 'c1', to: 'c2' },
        { from: 'c2', to: 'c3' },
        { from: 'c3', to: 'c4' },
        { from: 'c4', to: 'c5' },
        { from: 'c5', to: 'c6' },
        { from: 'c6', to: 'c1' },
        { from: 'c1', to: 'oh' },
      ],
    },
  },
];

export const GraphicsLabView: React.FC = () => {
  const [presetId, setPresetId] = useState('plot');
  const [jsonText, setJsonText] = useState(() => JSON.stringify(LAB_PRESETS[0].spec, null, 2));
  const [quickExpr, setQuickExpr] = useState('sin(x) + 0.5*cos(2*x)');

  const selectPreset = (preset: Preset) => {
    setPresetId(preset.id);
    setJsonText(JSON.stringify(preset.spec, null, 2));
    if (preset.spec.kind === 'functionPlot' && preset.spec.curves[0]) {
      setQuickExpr(preset.spec.curves[0].expr);
    }
  };

  const applyQuickExpr = (val: string) => {
    setQuickExpr(val);
    try {
      const parsed = JSON.parse(jsonText) as DiagramSpec;
      if (parsed.kind === 'functionPlot' && parsed.curves.length > 0) {
        parsed.curves[0].expr = val;
        setJsonText(JSON.stringify(parsed, null, 2));
      } else {
        const nextSpec: DiagramSpec = {
          ...LAB_PRESETS[0].spec,
          kind: 'functionPlot',
          curves: [{ expr: val, color: '#1D4ED8', label: 'f(x)' }],
        } as DiagramSpec;
        setPresetId('plot');
        setJsonText(JSON.stringify(nextSpec, null, 2));
      }
    } catch {
      // Ignore while user edits raw JSON
    }
  };

  const parseResult = useMemo<{ spec: DiagramSpec | null; error: string | null }>(() => {
    try {
      const parsed = JSON.parse(jsonText) as DiagramSpec;
      if (!parsed || typeof parsed !== 'object' || !('kind' in parsed)) {
        return { spec: null, error: 'JSON spec must include a valid "kind" field.' };
      }
      if (parsed.kind === 'functionPlot') {
        for (const c of parsed.curves ?? []) {
          const check = validateExpression(c.expr);
          if (!check.valid) return { spec: null, error: `Expression error: ${check.error}` };
        }
      }
      return { spec: parsed, error: null };
    } catch (err) {
      return { spec: null, error: err instanceof Error ? err.message : 'Invalid JSON syntax' };
    }
  }, [jsonText]);

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="space-y-1">
        <p className="text-xs font-medium text-[#526075]">
          Zero-Image Authoring Engine · Declarative Vector Graphics Compiler
        </p>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#142033]">
          Expression-Based Graphics Lab
        </h1>
        <p className="text-sm text-[#526075] max-w-[68ch]">
          Every diagram inside ParikshaBench is compiled in real time from lightweight text expressions and JSON specs — no raster PNGs or external image links required.
        </p>
      </div>

      {/* Preset Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-[#EEF1F5] rounded-lg w-fit" role="tablist" aria-label="Diagram presets">
        {LAB_PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            role="tab"
            aria-selected={presetId === p.id}
            onClick={() => selectPreset(p)}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap cursor-pointer ${
              presetId === p.id ? 'bg-white text-[#142033] shadow-xs' : 'text-[#526075] hover:text-[#142033]'
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Live Rendered SVG */}
        <div className="lg:col-span-7 space-y-4">
          {parseResult.spec ? (
            <DiagramRenderer spec={parseResult.spec} />
          ) : (
            <div className="bg-white border border-[#B91C1C]/40 rounded-lg p-6 text-sm text-[#B91C1C]">
              Cannot render diagram: {parseResult.error}
            </div>
          )}

          {/* Quick math expression bar */}
          <div className="bg-white border border-[#DFE3EA] rounded-lg p-4 space-y-2">
            <label htmlFor="quick-expr" className="block text-xs font-bold text-[#142033]">
              Quick Plot Expression — f(x) =
            </label>
            <input
              id="quick-expr"
              type="text"
              value={quickExpr}
              onChange={(e) => applyQuickExpr(e.target.value)}
              placeholder="e.g. x^2 - 3*x + 2 or exp(-x/3)*sin(4*x)"
              className="w-full px-3.5 py-2 font-mono text-sm border border-[#CBD5E1] rounded-md bg-[#FAFBFC] text-[#142033] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
            />
            <p className="text-[11px] text-[#64748B]">
              Evaluated with a pure recursive-descent parser (no <code className="font-mono">eval</code>). Try{' '}
              <button
                type="button"
                onClick={() => applyQuickExpr('x^3 - 3*x')}
                className="font-mono text-[#1D4ED8] hover:underline cursor-pointer"
              >
                x^3 - 3*x
              </button>
              ,{' '}
              <button
                type="button"
                onClick={() => applyQuickExpr('2*sin(2*x) + cos(x)')}
                className="font-mono text-[#1D4ED8] hover:underline cursor-pointer"
              >
                2*sin(2*x) + cos(x)
              </button>
              , or{' '}
              <button
                type="button"
                onClick={() => applyQuickExpr('3*exp(-0.2*x)*sin(3*x)')}
                className="font-mono text-[#1D4ED8] hover:underline cursor-pointer"
              >
                3*exp(-0.2*x)*sin(3*x)
              </button>
              .
            </p>
          </div>
        </div>

        {/* Right: Editable Declarative JSON Spec */}
        <div className="lg:col-span-5 bg-white border border-[#DFE3EA] rounded-lg overflow-hidden">
          <div className="px-4 py-2.5 bg-[#FAFBFC] border-b border-[#EEF1F5] flex items-center justify-between">
            <label htmlFor="spec-json" className="text-xs font-bold text-[#142033]">
              Declarative Diagram Spec (JSON)
            </label>
            <span className={`text-[11px] font-mono ${parseResult.error ? 'text-[#B91C1C]' : 'text-[#047857]'}`}>
              {parseResult.error ? 'Syntax error' : 'Valid'}
            </span>
          </div>
          <textarea
            id="spec-json"
            value={jsonText}
            onChange={(e) => setJsonText(e.target.value)}
            rows={18}
            spellCheck={false}
            className="w-full p-4 font-mono text-xs leading-relaxed bg-[#0F172A] text-[#E2E8F0] focus:outline-none resize-y"
          />
        </div>
      </div>
    </div>
  );
};
