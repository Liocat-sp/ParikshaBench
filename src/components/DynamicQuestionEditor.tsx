import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bold,
  CheckCircle2,
  Columns2,
  Eye,
  FunctionSquare,
  Italic,
  List,
  ListOrdered,
  PenLine,
  Quote,
  Redo2,
  Sigma,
  Sparkles,
  Subscript,
  Superscript,
  Table2,
  Underline,
  Undo2,
  X,
} from 'lucide-react';
import {
  checkLatexHealth,
  countWords,
  insertBlockSnippet,
  prefixSelectedLines,
  wrapSelection,
} from '../utils/richText';
import { MathText } from './MathText';

export type PaletteCategory = 'math' | 'physics' | 'chemistry' | 'greek' | 'templates';

interface PaletteChip {
  label: string;
  snippet: string;
  block?: boolean;
  hint?: string;
}

const PALETTE: Record<PaletteCategory, { label: string; items: PaletteChip[] }> = {
  math: {
    label: 'Math',
    items: [
      { label: 'a/b', snippet: '$\\frac{a}{b}$', hint: 'Fraction' },
      { label: '√x', snippet: '$\\sqrt{x}$', hint: 'Square root' },
      { label: 'ⁿ√x', snippet: '$\\sqrt[n]{x}$', hint: 'nth root' },
      { label: 'xⁿ', snippet: '$x^{n}$', hint: 'Exponent' },
      { label: 'xᵢ', snippet: '$x_{i}$', hint: 'Subscript' },
      { label: '∫ₐᵇ', snippet: '$\\int_{a}^{b} f(x)\\,dx$', hint: 'Definite integral' },
      { label: '∑', snippet: '$\\sum_{i=1}^{n} x_i$', hint: 'Summation' },
      { label: 'lim', snippet: '$\\lim_{x \\to 0} f(x)$', hint: 'Limit' },
      { label: 'v⃗', snippet: '$\\vec{v}$', hint: 'Vector' },
      { label: '|x|', snippet: '$|x|$', hint: 'Absolute value' },
      { label: '≤', snippet: '$\\le$', hint: 'Less or equal' },
      { label: '≥', snippet: '$\\ge$', hint: 'Greater or equal' },
      { label: '≠', snippet: '$\\neq$', hint: 'Not equal' },
      { label: '≈', snippet: '$\\approx$', hint: 'Approximately' },
      { label: '∞', snippet: '$\\infty$', hint: 'Infinity' },
      { label: '±', snippet: '$\\pm$', hint: 'Plus-minus' },
      { label: '2×2 Matrix', snippet: '$$\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}$$', block: true, hint: 'Matrix' },
    ],
  },
  physics: {
    label: 'Physics',
    items: [
      { label: 'F = ma', snippet: '$F = ma$' },
      { label: 'm/s²', snippet: '$\\text{m/s}^2$' },
      { label: '°C', snippet: '$^\\circ\\text{C}$' },
      { label: '30°', snippet: '$30^\\circ$' },
      { label: 'ΔΦ', snippet: '$\\Delta \\Phi$' },
      { label: 'ε₀', snippet: '$\\varepsilon_0$' },
      { label: 'μ₀', snippet: '$\\mu_0$' },
      { label: 'ℏ', snippet: '$\\hbar$' },
      { label: 'k_B T', snippet: '$k_B T$' },
      { label: 'Ω', snippet: '$\\Omega$' },
      { label: 'μF', snippet: '$\\mu\\text{F}$' },
      { label: 'λ', snippet: '$\\lambda$' },
      { label: 'ω', snippet: '$\\omega$' },
      { label: 'KE = ½mv²', snippet: '$K = \\frac{1}{2}mv^2$' },
      { label: '× (Cross)', snippet: '$\\times$' },
    ],
  },
  chemistry: {
    label: 'Chemistry',
    items: [
      { label: '→', snippet: '$\\rightarrow$', hint: 'Reaction arrow' },
      { label: '⇌', snippet: '$\\rightleftharpoons$', hint: 'Equilibrium arrow' },
      { label: '→(Δ)', snippet: '$\\xrightarrow{\\Delta}$', hint: 'Heat reaction' },
      { label: 'H⁺', snippet: '$\\text{H}^+$' },
      { label: 'OH⁻', snippet: '$\\text{OH}^-$' },
      { label: 'SO₄²⁻', snippet: '$\\text{SO}_4^{2-}$' },
      { label: 'H₂O', snippet: '$\\text{H}_2\\text{O}$' },
      { label: 'CO₂', snippet: '$\\text{CO}_2$' },
      { label: 'ΔH°', snippet: '$\\Delta H^\\circ$' },
      { label: 'ΔG°', snippet: '$\\Delta G^\\circ$' },
      { label: 'K_c', snippet: '$K_c$' },
      { label: 'K_p', snippet: '$K_p$' },
      { label: 'pH', snippet: '$\\text{pH}$' },
      { label: '¹⁴₆C', snippet: '$^{14}_{6}\\text{C}$' },
      { label: '(aq)', snippet: '$\\text{(aq)}$' },
    ],
  },
  greek: {
    label: 'Greek',
    items: [
      { label: 'α', snippet: '$\\alpha$' },
      { label: 'β', snippet: '$\\beta$' },
      { label: 'γ', snippet: '$\\gamma$' },
      { label: 'δ', snippet: '$\\delta$' },
      { label: 'Δ', snippet: '$\\Delta$' },
      { label: 'θ', snippet: '$\\theta$' },
      { label: 'λ', snippet: '$\\lambda$' },
      { label: 'μ', snippet: '$\\mu$' },
      { label: 'ν', snippet: '$\\nu$' },
      { label: 'π', snippet: '$\\pi$' },
      { label: 'ρ', snippet: '$\\rho$' },
      { label: 'σ', snippet: '$\\sigma$' },
      { label: 'τ', snippet: '$\\tau$' },
      { label: 'φ', snippet: '$\\phi$' },
      { label: 'ψ', snippet: '$\\psi$' },
      { label: 'ω', snippet: '$\\omega$' },
      { label: 'Ω', snippet: '$\\Omega$' },
    ],
  },
  templates: {
    label: 'Templates',
    items: [
      {
        label: 'Assertion–Reason',
        block: true,
        snippet:
          '> **Assertion (A):** Write the assertion statement here.\n> **Reason (R):** Write the reasoning statement here.\n\nChoose the correct option.',
      },
      {
        label: 'Statement I & II',
        block: true,
        snippet:
          '> **Statement I:** First statement.\n> **Statement II:** Second statement.\n\nIn the light of the above statements, choose the correct answer.',
      },
      {
        label: 'Match List-I / II',
        block: true,
        snippet:
          'Match **List-I** with **List-II**:\n\n| List-I | List-II |\n| --- | --- |\n| (P) Term 1 | (i) $x = 1$ |\n| (Q) Term 2 | (ii) $x = 2$ |\n| (R) Term 3 | (iii) $x = 3$ |',
      },
      {
        label: 'Numbered Statements',
        block: true,
        snippet:
          'Consider the following statements:\n\n1. Statement one\n2. Statement two\n3. Statement three\n\nWhich of the above statements are **correct**?',
      },
      {
        label: 'Fill in the blank',
        snippet: '_______',
      },
    ],
  },
};

const EQ_CHIPS: { label: string; tex: string }[] = [
  { label: 'Fraction', tex: '\\frac{a}{b}' },
  { label: 'Root', tex: '\\sqrt{x}' },
  { label: 'Power', tex: 'x^{2}' },
  { label: 'Subscript', tex: 'x_{1}' },
  { label: 'Integral', tex: '\\int_{0}^{1} x\\,dx' },
  { label: 'Sum', tex: '\\sum_{i=1}^{n} i' },
  { label: 'Limit', tex: '\\lim_{x \\to 0}' },
  { label: 'Vector', tex: '\\vec{F}' },
  { label: 'Matrix', tex: '\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}' },
];

const TABLE_TEMPLATE =
  '| List-I | List-II |\n| --- | --- |\n| (A) Item 1 | (i) Match 1 |\n| (B) Item 2 | (ii) Match 2 |';

interface DynamicQuestionEditorProps {
  id: string;
  value: string;
  onChange: (next: string) => void;
  placeholder: string;
  maxLength?: number;
  targetFieldHint?: string;
  onFocusField?: () => void;
  textareaRef?: (el: HTMLTextAreaElement | null) => void;
  mode?: 'write' | 'split' | 'preview';
  onModeChange?: (mode: 'write' | 'split' | 'preview') => void;
}

type EditorMode = 'write' | 'split' | 'preview';

const TB_BTN =
  'inline-flex items-center justify-center w-7 h-7 rounded-md text-[#334155] hover:bg-[#E2E8F0] hover:text-[#142033] transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed';

export const DynamicQuestionEditor: React.FC<DynamicQuestionEditorProps> = ({
  id,
  value,
  onChange,
  placeholder,
  maxLength = 1500,
  targetFieldHint,
  onFocusField,
  textareaRef,
  mode: controlledMode,
  onModeChange,
}) => {
  const internalRef = useRef<HTMLTextAreaElement | null>(null);
  const [internalMode, setInternalMode] = useState<EditorMode>('write');
  const mode = controlledMode ?? internalMode;
  const setMode = (next: EditorMode) => {
    if (onModeChange) onModeChange(next);
    else setInternalMode(next);
  };
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteTab, setPaletteTab] = useState<PaletteCategory>('math');
  const [eqOpen, setEqOpen] = useState(false);
  const [eqDraft, setEqDraft] = useState('\\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}');
  const [history, setHistory] = useState<string[]>([value]);
  const [histIdx, setHistIdx] = useState(0);

  const lastExternalValue = useRef(value);

  // Sync external resets/edits (e.g., Clear Form, Edit Question, Copy English)
  useEffect(() => {
    if (value !== lastExternalValue.current) {
      lastExternalValue.current = value;
      setHistory([value]);
      setHistIdx(0);
    }
  }, [value]);

  // Auto-grow textarea height smoothly with content
  useEffect(() => {
    const el = internalRef.current;
    if (!el || mode === 'preview') return;
    el.style.height = 'auto';
    el.style.height = `${Math.max(108, Math.min(el.scrollHeight, 440))}px`;
  }, [value, mode]);

  const latexHealth = useMemo(() => checkLatexHealth(value), [value]);
  const wordCount = useMemo(() => countWords(value), [value]);

  const commitChange = (next: string, selStart?: number, selEnd?: number) => {
    const clamped = next.slice(0, maxLength);
    lastExternalValue.current = clamped;
    setHistory((prev) => {
      const sliced = prev.slice(0, histIdx + 1);
      if (sliced[sliced.length - 1] === clamped) return sliced;
      const updated = [...sliced, clamped];
      return updated.length > 40 ? updated.slice(updated.length - 40) : updated;
    });
    setHistIdx((prev) => Math.min(prev + 1, 39));
    onChange(clamped);

    if (typeof selStart === 'number' && typeof selEnd === 'number') {
      requestAnimationFrame(() => {
        const el = internalRef.current;
        if (!el) return;
        el.focus();
        el.setSelectionRange(selStart, selEnd);
      });
    }
  };

  const canUndo = histIdx > 0;
  const canRedo = histIdx < history.length - 1;

  const handleUndo = () => {
    if (!canUndo) return;
    const nextIdx = histIdx - 1;
    const nextVal = history[nextIdx];
    lastExternalValue.current = nextVal;
    setHistIdx(nextIdx);
    onChange(nextVal);
  };

  const handleRedo = () => {
    if (!canRedo) return;
    const nextIdx = histIdx + 1;
    const nextVal = history[nextIdx];
    lastExternalValue.current = nextVal;
    setHistIdx(nextIdx);
    onChange(nextVal);
  };

  const applyWrap = (prefix: string, suffix: string, sample: string) => {
    const el = internalRef.current;
    const start = el?.selectionStart ?? value.length;
    const end = el?.selectionEnd ?? value.length;
    const res = wrapSelection(value, start, end, prefix, suffix, sample);
    commitChange(res.nextValue, res.nextStart, res.nextEnd);
  };

  const applyLineMode = (lineMode: 'ul' | 'ol' | 'quote') => {
    const el = internalRef.current;
    const start = el?.selectionStart ?? value.length;
    const end = el?.selectionEnd ?? value.length;
    const res = prefixSelectedLines(value, start, end, lineMode);
    commitChange(res.nextValue, res.nextStart, res.nextEnd);
  };

  const applyInsert = (snippet: string, isBlock = false) => {
    const el = internalRef.current;
    const start = el?.selectionStart ?? value.length;
    const end = el?.selectionEnd ?? value.length;
    if (isBlock) {
      const res = insertBlockSnippet(value, start, end, snippet);
      commitChange(res.nextValue, res.nextStart, res.nextEnd);
    } else {
      const nextValue = value.slice(0, start) + snippet + value.slice(end);
      const cursor = start + snippet.length;
      commitChange(nextValue, cursor, cursor);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const mod = e.ctrlKey || e.metaKey;
    if (!mod) return;
    const key = e.key.toLowerCase();
    if (key === 'b') {
      e.preventDefault();
      applyWrap('**', '**', 'bold text');
    } else if (key === 'i') {
      e.preventDefault();
      applyWrap('*', '*', 'italic text');
    } else if (key === 'u') {
      e.preventDefault();
      applyWrap('__', '__', 'underlined');
    } else if (key === 'm') {
      e.preventDefault();
      applyWrap('$', '$', 'x');
    } else if (key === 'z' && !e.shiftKey) {
      if (canUndo) {
        e.preventDefault();
        handleUndo();
      }
    } else if ((key === 'z' && e.shiftKey) || key === 'y') {
      if (canRedo) {
        e.preventDefault();
        handleRedo();
      }
    }
  };

  const assignRef = (el: HTMLTextAreaElement | null) => {
    internalRef.current = el;
    textareaRef?.(el);
  };

  return (
    <div className="border border-[#CBD5E1] rounded-xl bg-white overflow-hidden focus-within:ring-2 focus-within:ring-[#1D4ED8]/30 focus-within:border-[#1D4ED8] transition-all">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-2 bg-[#F8FAFC] border-b border-[#E2E8F0]">
        <div className="flex flex-wrap items-center gap-0.5" role="toolbar" aria-label="Question text formatting">
          <button type="button" className={TB_BTN} onClick={() => applyWrap('**', '**', 'bold')} title="Bold (Ctrl+B)" aria-label="Bold">
            <Bold className="w-3.5 h-3.5" />
          </button>
          <button type="button" className={TB_BTN} onClick={() => applyWrap('*', '*', 'italic')} title="Italic (Ctrl+I)" aria-label="Italic">
            <Italic className="w-3.5 h-3.5" />
          </button>
          <button type="button" className={TB_BTN} onClick={() => applyWrap('__', '__', 'text')} title="Underline (Ctrl+U)" aria-label="Underline">
            <Underline className="w-3.5 h-3.5" />
          </button>
          <span className="w-px h-4 bg-[#CBD5E1] mx-1" aria-hidden="true" />
          <button type="button" className={TB_BTN} onClick={() => applyWrap('^', '^', '2')} title="Superscript (e.g. m/s^2^)" aria-label="Superscript">
            <Superscript className="w-3.5 h-3.5" />
          </button>
          <button type="button" className={TB_BTN} onClick={() => applyWrap('~', '~', '2')} title="Subscript (e.g. H~2~O)" aria-label="Subscript">
            <Subscript className="w-3.5 h-3.5" />
          </button>
          <span className="w-px h-4 bg-[#CBD5E1] mx-1" aria-hidden="true" />
          <button type="button" className={TB_BTN} onClick={() => applyLineMode('ul')} title="Bullet list" aria-label="Bullet list">
            <List className="w-3.5 h-3.5" />
          </button>
          <button type="button" className={TB_BTN} onClick={() => applyLineMode('ol')} title="Numbered list" aria-label="Numbered list">
            <ListOrdered className="w-3.5 h-3.5" />
          </button>
          <button type="button" className={TB_BTN} onClick={() => applyLineMode('quote')} title="Statement callout block" aria-label="Statement block">
            <Quote className="w-3.5 h-3.5" />
          </button>
          <button type="button" className={TB_BTN} onClick={() => applyInsert(TABLE_TEMPLATE, true)} title="Insert Match-List table" aria-label="Insert table">
            <Table2 className="w-3.5 h-3.5" />
          </button>
          <span className="w-px h-4 bg-[#CBD5E1] mx-1" aria-hidden="true" />
          <button type="button" className={TB_BTN} onClick={() => applyWrap('$', '$', 'x')} title="Inline math (Ctrl+M)" aria-label="Inline math">
            <Sigma className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setEqOpen((v) => !v);
              setPaletteOpen(false);
            }}
            className={`inline-flex items-center gap-1 px-2 h-7 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              eqOpen ? 'bg-[#1D4ED8] text-white' : 'text-[#1D4ED8] hover:bg-[#EFF6FF]'
            }`}
            aria-expanded={eqOpen}
          >
            <FunctionSquare className="w-3.5 h-3.5" />
            <span>Equation</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setPaletteOpen((v) => !v);
              setEqOpen(false);
            }}
            className={`inline-flex items-center gap-1 px-2 h-7 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              paletteOpen ? 'bg-[#0F172A] text-white' : 'text-[#334155] hover:bg-[#E2E8F0]'
            }`}
            aria-expanded={paletteOpen}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Symbols</span>
          </button>
          <span className="w-px h-4 bg-[#CBD5E1] mx-1" aria-hidden="true" />
          <button type="button" className={TB_BTN} onClick={handleUndo} disabled={!canUndo} title="Undo (Ctrl+Z)" aria-label="Undo">
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button type="button" className={TB_BTN} onClick={handleRedo} disabled={!canRedo} title="Redo (Ctrl+Y)" aria-label="Redo">
            <Redo2 className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Mode Switcher (only shown inside toolbar when uncontrolled) */}
        {!controlledMode && (
          <div className="inline-flex items-center gap-0.5 p-0.5 bg-[#E2E8F0]/70 rounded-lg shrink-0" role="tablist" aria-label="Editor view mode">
            {(
              [
                ['write', 'Write', PenLine],
                ['split', 'Split', Columns2],
                ['preview', 'Preview', Eye],
              ] as const
            ).map(([m, label, Icon]) => (
              <button
                key={m}
                type="button"
                role="tab"
                aria-selected={mode === m}
                onClick={() => setMode(m)}
                className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  mode === m ? 'bg-white text-[#142033] shadow-xs' : 'text-[#526075] hover:text-[#142033]'
                }`}
              >
                <Icon className="w-3 h-3" />
                {label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Collapsible Live Equation Composer */}
      {eqOpen && (
        <div className="px-3 py-3 bg-[#EFF6FF]/60 border-b border-[#BFDBFE] space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#1E3A8A]">Live Equation Composer</span>
            <button
              type="button"
              onClick={() => setEqOpen(false)}
              className="p-0.5 text-[#526075] hover:text-[#142033] cursor-pointer"
              aria-label="Close equation composer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="flex flex-wrap gap-1">
            {EQ_CHIPS.map((c) => (
              <button
                key={c.label}
                type="button"
                onClick={() => setEqDraft((prev) => (prev ? `${prev} ${c.tex}` : c.tex))}
                className="px-2 py-1 text-[11px] font-medium bg-white border border-[#BFDBFE] text-[#1E3A8A] rounded-md hover:bg-[#DBEAFE] cursor-pointer"
              >
                {c.label}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-stretch">
            <input
              type="text"
              value={eqDraft}
              onChange={(e) => setEqDraft(e.target.value)}
              placeholder="Type LaTeX formula, e.g. \frac{1}{2}mv^2"
              aria-label="LaTeX equation input"
              className="px-3 py-2 text-xs font-mono bg-white border border-[#CBD5E1] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
            />
            <div className="px-3 py-2 bg-white border border-[#CBD5E1] rounded-lg flex items-center justify-center min-h-[42px] overflow-x-auto text-sm">
              {eqDraft.trim() ? (
                <MathText text={`$${eqDraft.trim()}$`} />
              ) : (
                <span className="text-[11px] text-[#94A3B8]">Preview appears here</span>
              )}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (!eqDraft.trim()) return;
                applyInsert(`$${eqDraft.trim()}$`);
                setEqOpen(false);
              }}
              className="px-3 py-1.5 text-xs font-semibold bg-[#1D4ED8] hover:bg-[#1E40AF] text-white rounded-md cursor-pointer"
            >
              Insert Inline ($…$)
            </button>
            <button
              type="button"
              onClick={() => {
                if (!eqDraft.trim()) return;
                applyInsert(`$$${eqDraft.trim()}$$`, true);
                setEqOpen(false);
              }}
              className="px-3 py-1.5 text-xs font-semibold bg-white hover:bg-[#F1F5F9] text-[#142033] border border-[#CBD5E1] rounded-md cursor-pointer"
            >
              Insert Block ($$…$$)
            </button>
            <button
              type="button"
              onClick={() => setEqDraft('')}
              className="px-2.5 py-1.5 text-xs font-medium text-[#526075] hover:text-[#142033] cursor-pointer"
            >
              Clear
            </button>
          </div>
        </div>
      )}

      {/* Collapsible Symbols & Templates Palette */}
      {paletteOpen && (
        <div className="px-3 py-3 bg-[#F8FAFC] border-b border-[#E2E8F0] space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1" role="tablist" aria-label="Symbol categories">
              {(Object.keys(PALETTE) as PaletteCategory[]).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={paletteTab === cat}
                  onClick={() => setPaletteTab(cat)}
                  className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    paletteTab === cat
                      ? 'bg-[#142033] text-white'
                      : 'bg-white text-[#526075] border border-[#DFE3EA] hover:text-[#142033]'
                  }`}
                >
                  {PALETTE[cat].label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setPaletteOpen(false)}
              className="p-0.5 text-[#526075] hover:text-[#142033] cursor-pointer"
              aria-label="Close symbols palette"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {PALETTE[paletteTab].items.map((item) => (
              <button
                key={item.label}
                type="button"
                title={item.hint ?? item.snippet}
                onClick={() => applyInsert(item.snippet, item.block)}
                className="px-2.5 py-1 text-xs font-medium bg-white border border-[#DFE3EA] rounded-md text-[#142033] hover:border-[#1D4ED8] hover:text-[#1D4ED8] transition-colors cursor-pointer"
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Editor Body */}
      <div className={mode === 'split' ? 'grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-[#E2E8F0]' : ''}>
        {mode !== 'preview' && (
          <textarea
            id={id}
            ref={assignRef}
            rows={4}
            maxLength={maxLength}
            value={value}
            onFocus={onFocusField}
            onKeyDown={handleKeyDown}
            onChange={(e) => commitChange(e.target.value)}
            placeholder={placeholder}
            className="w-full px-3.5 py-3 text-sm text-[#142033] bg-white focus:outline-none resize-y leading-relaxed font-sans min-h-[108px]"
          />
        )}
        {mode !== 'write' && (
          <div
            className="px-3.5 py-3 text-sm text-[#142033] bg-[#FAFBFC] min-h-[108px] leading-relaxed overflow-x-auto"
            aria-label="Inline formatted preview"
          >
            {value.trim() ? (
              <MathText text={value} />
            ) : (
              <p className="text-[#94A3B8] italic text-xs">
                Formatted question preview appears here as you type.
              </p>
            )}
          </div>
        )}
      </div>

      {/* Editor Status Footer */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 bg-[#F8FAFC] border-t border-[#E2E8F0] text-[11px] text-[#64748B]">
        <div className="flex items-center gap-1.5">
          {!latexHealth.ok ? (
            <span className="inline-flex items-center gap-1 text-[#B45309] font-medium">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              {latexHealth.message}
            </span>
          ) : value.includes('$') ? (
            <span className="inline-flex items-center gap-1 text-[#047857] font-medium">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              Math balanced
            </span>
          ) : (
            <span>
              {targetFieldHint ? `${targetFieldHint} · ` : ''}Ctrl+B bold · Ctrl+I italic · Ctrl+M math
            </span>
          )}
        </div>
        <div className="font-mono tabular-nums">
          {wordCount} {wordCount === 1 ? 'word' : 'words'} · {value.length}/{maxLength}
        </div>
      </div>
    </div>
  );
};
