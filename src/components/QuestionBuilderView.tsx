import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Code2,
  Columns2,
  Columns3,
  Copy,
  Download,
  Eye,
  Languages,
  Pencil,
  PenLine,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import type {
  Difficulty,
  MockTest,
  QuestionType,
  SubjectName,
} from '../types/exam';
import {
  ALL_LANGUAGES,
  DEFAULT_SELECTED_LANGUAGES,
  SUPPORTED_LANGUAGE_CODES,
  detectLanguagesFromMap,
  getLanguageMeta,
  pickLanguages,
  toggleSelectedLanguage,
  type SupportedLanguageCode,
} from '../utils/languages';
import {
  CUSTOM_PRACTICE_TEST_ID,
  copyEnglishToLanguage,
  createEmptyDraft,
  draftToQuestion,
  getFilledLanguages,
  questionToDraft,
  resolveLocalizedText,
  validateQuestionDraft,
  type CustomQuestionRecord,
  type QuestionDraft,
} from '../utils/questionBuilder';
import { DiagramBuilder } from './DiagramBuilder';
import { DiagramRenderer } from './DiagramRenderer';
import { DynamicQuestionEditor } from './DynamicQuestionEditor';
import { MathText } from './MathText';
import { ScrollableLanguageTabs } from './ScrollableLanguageTabs';

interface QuestionBuilderViewProps {
  baseTests: MockTest[];
  customQuestions: CustomQuestionRecord[];
  signedIn: boolean;
  onSaveQuestion: (draft: QuestionDraft, editingId?: string) => Promise<void> | void;
  onDeleteQuestion: (questionId: string) => Promise<void> | void;
}

const SUBJECTS: SubjectName[] = ['Physics', 'Chemistry', 'Mathematics', 'Botany', 'Zoology'];
const DIFFICULTIES: Difficulty[] = ['Easy', 'Medium', 'Hard'];

const QUICK_MATH: { label: string; snippet: string }[] = [
  { label: 'x²', snippet: '$x^2$' },
  { label: '√x', snippet: '$\\sqrt{x}$' },
  { label: 'a/b', snippet: '$\\frac{a}{b}$' },
  { label: '∫', snippet: '$\\int_{0}^{1} f(x)\\,dx$' },
  { label: 'θ', snippet: '$\\theta$' },
  { label: 'μ', snippet: '$\\mu$' },
  { label: 'π', snippet: '$\\pi$' },
  { label: 'Δ', snippet: '$\\Delta$' },
  { label: '°', snippet: '$30^\\circ$' },
];

const INPUT_BASE =
  'w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-lg bg-white text-[#142033] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]';

const LABEL_BASE = 'block text-xs font-semibold text-[#334155] mb-1';

export const QuestionBuilderView: React.FC<QuestionBuilderViewProps> = ({
  baseTests,
  customQuestions,
  signedIn,
  onSaveQuestion,
  onDeleteQuestion,
}) => {
  const [draft, setDraft] = useState<QuestionDraft>(() => createEmptyDraft(baseTests[0]?.id ?? 'jee-main-mock-01'));
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [selectedLanguages, setSelectedLanguages] = useState<SupportedLanguageCode[]>(DEFAULT_SELECTED_LANGUAGES);
  const [langPickerOpen, setLangPickerOpen] = useState(false);
  const [activeLang, setActiveLang] = useState<SupportedLanguageCode>('en');
  const [sideBySide, setSideBySide] = useState(false);
  const [previewLang, setPreviewLang] = useState<SupportedLanguageCode>('en');
  const [formErrors, setFormErrors] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [diagramBuilderKey, setDiagramBuilderKey] = useState(0);

  const [focusedOptId, setFocusedOptId] = useState<'A' | 'B' | 'C' | 'D' | null>(null);
  const [editorMode, setEditorMode] = useState<'write' | 'split' | 'preview'>('write');
  const [jsonScope, setJsonScope] = useState<'question' | 'record'>('question');
  const [jsonExpanded, setJsonExpanded] = useState(true);
  const [jsonCopied, setJsonCopied] = useState(false);
  const stemRefs = useRef<Partial<Record<string, HTMLTextAreaElement | null>>>({});
  const optRefs = useRef<Partial<Record<'A' | 'B' | 'C' | 'D', HTMLInputElement | null>>>({});

  const targetTestOptions = useMemo(
    () => [
      ...baseTests.map((t) => ({ id: t.id, label: t.title })),
      { id: CUSTOM_PRACTICE_TEST_ID, label: 'Custom Practice Mock (dedicated paper)' },
    ],
    [baseTests],
  );

  const previewQuestion = useMemo(
    () => draftToQuestion(draft, 1, editingId ?? 'preview'),
    [draft, editingId],
  );

  const jsonBody = useMemo(() => {
    const projectedQuestion = {
      ...previewQuestion,
      text: pickLanguages(previewQuestion.text, selectedLanguages),
      ...(previewQuestion.options
        ? {
            options: previewQuestion.options.map((opt) => ({
              id: opt.id,
              text: pickLanguages(opt.text, selectedLanguages),
            })),
          }
        : {}),
      solution: pickLanguages(previewQuestion.solution, selectedLanguages),
    };
    const payload =
      jsonScope === 'question'
        ? projectedQuestion
        : {
            testId: draft.testId,
            languages: selectedLanguages,
            question: projectedQuestion,
          };
    return JSON.stringify(payload, null, 2);
  }, [jsonScope, previewQuestion, draft.testId, selectedLanguages]);

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(jsonBody);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = jsonBody;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setJsonCopied(true);
    window.setTimeout(() => setJsonCopied(false), 2000);
  };

  const handleDownloadJson = () => {
    const blob = new Blob([jsonBody], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const slug = (draft.topic.trim() || 'question').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    a.download = `${slug || 'question'}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const showToast = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => setFeedback(null), 3200);
  };

  const handleToggleLanguage = (code: SupportedLanguageCode) => {
    const next = toggleSelectedLanguage(selectedLanguages, code);
    setSelectedLanguages(next);
    if (!next.includes(activeLang)) setActiveLang('en');
    if (!next.includes(previewLang)) setPreviewLang('en');
  };

  const applyLanguagePreset = (codes: SupportedLanguageCode[]) => {
    setSelectedLanguages(codes);
    if (!codes.includes(activeLang)) setActiveLang('en');
    if (!codes.includes(previewLang)) setPreviewLang('en');
  };

  const insertMath = (snippet: string, lang: SupportedLanguageCode = activeLang) => {
    const el = stemRefs.current[lang];
    const current = draft.text[lang] ?? '';
    if (el && typeof el.selectionStart === 'number') {
      const start = el.selectionStart;
      const end = el.selectionEnd;
      const next = `${current.slice(0, start)}${snippet}${current.slice(end)}`;
      setDraft((prev) => ({ ...prev, text: { ...prev.text, [lang]: next } }));
      requestAnimationFrame(() => {
        el.focus();
        el.setSelectionRange(start + snippet.length, start + snippet.length);
      });
    } else {
      setDraft((prev) => ({
        ...prev,
        text: { ...prev.text, [lang]: `${current}${current ? ' ' : ''}${snippet}` },
      }));
    }
  };

  const insertMathIntoOption = (optId: 'A' | 'B' | 'C' | 'D', snippet: string) => {
    const lang = sideBySide ? 'en' : activeLang;
    const el = optRefs.current[optId];
    const current = draft.options.find((o) => o.id === optId)?.text[lang] ?? '';
    if (el && typeof el.selectionStart === 'number') {
      const start = el.selectionStart;
      const end = el.selectionEnd ?? start;
      const next = `${current.slice(0, start)}${snippet}${current.slice(end)}`;
      updateOptionText(optId, lang, next);
      requestAnimationFrame(() => {
        el.focus();
        el.setSelectionRange(start + snippet.length, start + snippet.length);
      });
    } else {
      updateOptionText(optId, lang, `${current}${current ? ' ' : ''}${snippet}`);
    }
  };

  const handleCopyFromEnglish = (target: SupportedLanguageCode) => {
    const meta = getLanguageMeta(target);
    setDraft((prev) => ({
      ...prev,
      text: copyEnglishToLanguage(prev.text, target),
      solution: copyEnglishToLanguage(prev.solution, target),
      options: prev.options.map((opt) => ({
        ...opt,
        text: copyEnglishToLanguage(opt.text, target),
      })) as QuestionDraft['options'],
    }));
    showToast(`Copied English text to ${meta.name} — keep formulas and translate the words.`);
  };

  const handleReset = () => {
    setEditingId(undefined);
    setDraft(createEmptyDraft(draft.testId));
    setActiveLang('en');
    setPreviewLang('en');
    setFormErrors([]);
    setDiagramBuilderKey((k) => k + 1);
  };

  const handleEdit = (rec: CustomQuestionRecord) => {
    setEditingId(rec.questionId);
    setDraft(questionToDraft(rec.question, rec.testId));
    setSelectedLanguages(detectLanguagesFromMap(rec.question.text));
    setActiveLang('en');
    setPreviewLang('en');
    setFormErrors([]);
    setDiagramBuilderKey((k) => k + 1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDuplicate = (rec: CustomQuestionRecord) => {
    const cloned = questionToDraft(rec.question, rec.testId);
    delete cloned.id;
    setEditingId(undefined);
    setDraft(cloned);
    setSelectedLanguages(detectLanguagesFromMap(rec.question.text));
    setActiveLang('en');
    setPreviewLang('en');
    setFormErrors([]);
    setDiagramBuilderKey((k) => k + 1);
    showToast('Loaded a copy into the editor — adjust and save as a new question.');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateQuestionDraft(draft);
    if (!check.valid) {
      setFormErrors(check.errors);
      return;
    }
    setFormErrors([]);
    setSaving(true);
    try {
      await onSaveQuestion(draft, editingId);
      const savedMsg = editingId
        ? 'Question updated and ready in the selected mock test.'
        : 'Question added to your bank and live inside the selected mock test.';
      setEditingId(undefined);
      setDraft(createEmptyDraft(draft.testId));
      setActiveLang('en');
      setDiagramBuilderKey((k) => k + 1);
      showToast(savedMsg);
    } finally {
      setSaving(false);
    }
  };

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(customQuestions, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'parikshabench-questions.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const updateOptionText = (optId: 'A' | 'B' | 'C' | 'D', lang: SupportedLanguageCode, val: string) => {
    setDraft((prev) => ({
      ...prev,
      options: prev.options.map((opt) =>
        opt.id === optId ? { ...opt, text: { ...opt.text, [lang]: val } } : opt,
      ) as QuestionDraft['options'],
    }));
  };

  const getTestName = (testId: string) =>
    targetTestOptions.find((t) => t.id === testId)?.label ?? testId;

  const filledTextMap = useMemo(() => {
    const map: Record<string, boolean> = {};
    for (const code of selectedLanguages) {
      map[code] = Boolean((draft.text[code] ?? '').trim());
    }
    return map;
  }, [draft.text, selectedLanguages]);

  const activeLangMeta = getLanguageMeta(activeLang);
  const resolvedPreviewTextMap = resolveLocalizedText(previewQuestion.text);
  const resolvedPreviewSolMap = resolveLocalizedText(previewQuestion.solution);
  const previewResolvedText = resolvedPreviewTextMap[previewLang] || resolvedPreviewTextMap.en;
  const previewResolvedSol = resolvedPreviewSolMap[previewLang] || resolvedPreviewSolMap.en;

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-9 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-medium text-[#526075]">
            Authoring Studio · Simple Multilingual Entry &amp; Vector Diagrams
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#142033]">
            {editingId ? 'Edit Question' : 'Create Question'}
          </h1>
          <p className="text-sm text-[#526075] max-w-[66ch]">
            Write your question in English first — pick any of 12 Indian exam languages; blank translations fall back to English automatically. Attach crisp vector diagrams using simple forms with no image files.
          </p>
        </div>
        <div className="text-xs text-[#526075] font-mono tabular-nums shrink-0">
          {customQuestions.length} saved · {signedIn ? 'Cloud + Local sync' : 'Local browser'}
        </div>
      </div>

      {feedback && (
        <div className="bg-[#ECFDF5] border border-[#A7F3D0] rounded-xl px-4 py-2.5 text-sm font-medium text-[#065F46] flex items-center gap-2">
          <Check className="w-4 h-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Question Editor Form */}
        <form onSubmit={handleSubmit} className="lg:col-span-7 space-y-5">
          {/* Paper & Metadata */}
          <section className="bg-white border border-[#DFE3EA] rounded-2xl p-5 space-y-4">
            <h2 className="font-display text-base font-bold text-[#142033]">1. Question Setup</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="sm:col-span-2">
                <label className={LABEL_BASE} htmlFor="qb-test">Add to Mock Test</label>
                <select
                  id="qb-test"
                  value={draft.testId}
                  onChange={(e) => setDraft((prev) => ({ ...prev, testId: e.target.value }))}
                  className={INPUT_BASE}
                >
                  {targetTestOptions.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={LABEL_BASE} htmlFor="qb-subject">Subject</label>
                <select
                  id="qb-subject"
                  value={draft.subject}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, subject: e.target.value as SubjectName }))
                  }
                  className={INPUT_BASE}
                >
                  {SUBJECTS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={LABEL_BASE} htmlFor="qb-topic">Topic</label>
                <input
                  id="qb-topic"
                  type="text"
                  maxLength={80}
                  value={draft.topic}
                  onChange={(e) => setDraft((prev) => ({ ...prev, topic: e.target.value }))}
                  placeholder="e.g. Kinematics, Electrostatics"
                  className={INPUT_BASE}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className={LABEL_BASE} htmlFor="qb-diff">Difficulty</label>
                <select
                  id="qb-diff"
                  value={draft.difficulty}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, difficulty: e.target.value as Difficulty }))
                  }
                  className={INPUT_BASE}
                >
                  {DIFFICULTIES.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={LABEL_BASE} htmlFor="qb-type">Type</label>
                <select
                  id="qb-type"
                  value={draft.type}
                  onChange={(e) => {
                    const nextType = e.target.value as QuestionType;
                    setDraft((prev) => ({
                      ...prev,
                      type: nextType,
                      correctAnswer: nextType === 'MCQ' ? 'A' : '0',
                      negativeMarks: nextType === 'NUMERICAL' ? 0 : 1,
                    }));
                  }}
                  className={INPUT_BASE}
                >
                  <option value="MCQ">MCQ (A–D)</option>
                  <option value="NUMERICAL">Numerical</option>
                </select>
              </div>
              <div>
                <label className={LABEL_BASE} htmlFor="qb-pos">+ Marks</label>
                <input
                  id="qb-pos"
                  type="number"
                  min={1}
                  max={20}
                  value={draft.positiveMarks}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, positiveMarks: Number(e.target.value) }))
                  }
                  className={`${INPUT_BASE} font-mono tabular-nums`}
                />
              </div>
              <div>
                <label className={LABEL_BASE} htmlFor="qb-neg">− Penalty</label>
                <input
                  id="qb-neg"
                  type="number"
                  min={0}
                  max={10}
                  step={0.5}
                  value={draft.negativeMarks}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, negativeMarks: Number(e.target.value) }))
                  }
                  className={`${INPUT_BASE} font-mono tabular-nums`}
                />
              </div>
            </div>
          </section>

          {/* Multilingual Question, Options & Solution */}
          <section className="bg-white border border-[#DFE3EA] rounded-2xl p-5 space-y-4">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-base font-bold text-[#142033]">
                  2. Question &amp; Options
                </h2>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setLangPickerOpen((v) => !v)}
                    aria-expanded={langPickerOpen}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg border whitespace-nowrap cursor-pointer ${
                      langPickerOpen
                        ? 'bg-[#0F172A] border-[#0F172A] text-white'
                        : 'bg-white border-[#DFE3EA] text-[#142033] hover:bg-[#F1F5F9]'
                    }`}
                  >
                    <Languages className="w-3.5 h-3.5" />
                    <span>Languages ({selectedLanguages.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSideBySide((v) => !v)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg border whitespace-nowrap cursor-pointer ${
                      sideBySide
                        ? 'bg-[#EFF6FF] border-[#BFDBFE] text-[#1D4ED8]'
                        : 'bg-white border-[#DFE3EA] text-[#526075] hover:text-[#142033]'
                    }`}
                  >
                    <Columns3 className="w-3.5 h-3.5" />
                    {sideBySide ? 'Single view' : 'Side-by-side'}
                  </button>
                </div>
              </div>

              {/* Language Selector Panel */}
              {langPickerOpen && (
                <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#334155]">
                      Select question languages (English stays required)
                    </span>
                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                      <button
                        type="button"
                        onClick={() => applyLanguagePreset(['en'])}
                        className="font-semibold text-[#526075] hover:text-[#1D4ED8] cursor-pointer"
                      >
                        English only
                      </button>
                      <span aria-hidden="true" className="text-[#CBD5E1]">·</span>
                      <button
                        type="button"
                        onClick={() => applyLanguagePreset(DEFAULT_SELECTED_LANGUAGES)}
                        className="font-semibold text-[#526075] hover:text-[#1D4ED8] cursor-pointer"
                      >
                        EN · HI · TA
                      </button>
                      <span aria-hidden="true" className="text-[#CBD5E1]">·</span>
                      <button
                        type="button"
                        onClick={() => applyLanguagePreset(SUPPORTED_LANGUAGE_CODES)}
                        className="font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
                      >
                        Select all ({ALL_LANGUAGES.length})
                      </button>
                    </div>
                  </div>
                  <div
                    className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2"
                    role="group"
                    aria-label="Choose languages for this question"
                  >
                    {ALL_LANGUAGES.map((lang) => {
                      const checked = selectedLanguages.includes(lang.code);
                      return (
                        <label
                          key={lang.code}
                          className={`flex items-center gap-2 px-2.5 py-2 rounded-lg border text-xs transition-colors select-none ${
                            lang.required ? 'cursor-default' : 'cursor-pointer'
                          } ${
                            checked
                              ? 'bg-[#EFF6FF] border-[#93C5FD] text-[#1E3A8A] font-semibold'
                              : 'bg-white border-[#E2E8F0] text-[#334155] hover:border-[#CBD5E1]'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            disabled={lang.required}
                            onChange={() => handleToggleLanguage(lang.code)}
                            className="w-3.5 h-3.5 accent-[#1D4ED8]"
                          />
                          <span className="truncate">
                            {lang.nativeLabel}
                            <span className="ml-1 text-[10px] font-mono opacity-75">
                              {lang.short}
                            </span>
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Dynamic Language Tabs (scrolls left/right when > 3 selected) */}
              {!sideBySide && (
                <ScrollableLanguageTabs
                  languages={selectedLanguages}
                  activeCode={activeLang}
                  onSelect={setActiveLang}
                  filledMap={filledTextMap}
                  ariaLabel="Edit language"
                />
              )}
            </div>

            {!sideBySide && activeLang !== 'en' && (
              <div className="flex flex-wrap items-center justify-between gap-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg px-3 py-2 text-xs text-[#526075]">
                <span>Leave {activeLangMeta.name} fields blank to display English automatically.</span>
                <button
                  type="button"
                  onClick={() => handleCopyFromEnglish(activeLang)}
                  className="inline-flex items-center gap-1 font-semibold text-[#1D4ED8] hover:underline whitespace-nowrap cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  Copy English here
                </button>
              </div>
            )}

            {/* Question Stem */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#334155]">
                  Question Text{' '}
                  {sideBySide
                    ? `(${selectedLanguages.length} ${selectedLanguages.length === 1 ? 'Language' : 'Languages'})`
                    : `(${activeLangMeta.nativeLabel}${activeLangMeta.required ? '' : ' · optional'})`}
                </span>
                {sideBySide ? (
                  <div className="flex flex-wrap items-center gap-1" aria-label="Quick math symbols">
                    {QUICK_MATH.map((m) => (
                      <button
                        key={m.label}
                        type="button"
                        onClick={() => insertMath(m.snippet, activeLang)}
                        className="px-2 py-0.5 text-xs font-mono bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#142033] rounded cursor-pointer"
                        title={`Insert ${m.snippet} into ${activeLang.toUpperCase()}`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="inline-flex items-center gap-0.5 p-0.5 bg-[#EEF1F5] rounded-lg shrink-0" role="tablist" aria-label="Editor view mode">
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
                        aria-selected={editorMode === m}
                        onClick={() => setEditorMode(m)}
                        className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                          editorMode === m ? 'bg-white text-[#142033] shadow-xs' : 'text-[#526075] hover:text-[#142033]'
                        }`}
                      >
                        <Icon className="w-3 h-3" />
                        {label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {sideBySide ? (
                <div
                  className={
                    selectedLanguages.length > 3
                      ? 'flex overflow-x-auto gap-3 pb-2'
                      : `grid grid-cols-1 gap-3 ${
                          selectedLanguages.length === 1
                            ? ''
                            : selectedLanguages.length === 2
                              ? 'sm:grid-cols-2'
                              : 'sm:grid-cols-3'
                        }`
                  }
                >
                  {selectedLanguages.map((code) => {
                    const meta = getLanguageMeta(code);
                    return (
                      <div
                        key={code}
                        className={selectedLanguages.length > 3 ? 'min-w-[230px] shrink-0' : ''}
                      >
                        <label
                          className="block text-[11px] font-semibold text-[#526075] mb-1"
                          htmlFor={`qb-stem-${code}`}
                        >
                          {meta.nativeLabel} ({meta.short}){meta.required ? '' : ' · optional'}
                        </label>
                        <textarea
                          id={`qb-stem-${code}`}
                          ref={(el) => {
                            stemRefs.current[code] = el;
                          }}
                          onFocus={() => setActiveLang(code)}
                          rows={4}
                          maxLength={1500}
                          dir={meta.rtl ? 'rtl' : 'ltr'}
                          value={draft.text[code] ?? ''}
                          onChange={(e) =>
                            setDraft((prev) => ({
                              ...prev,
                              text: { ...prev.text, [code]: e.target.value },
                            }))
                          }
                          placeholder={meta.placeholder}
                          className={`${INPUT_BASE} resize-y`}
                        />
                      </div>
                    );
                  })}
                </div>
              ) : (
                <DynamicQuestionEditor
                  id={`qb-stem-${activeLang}`}
                  value={draft.text[activeLang] ?? ''}
                  onChange={(next) =>
                    setDraft((prev) => ({
                      ...prev,
                      text: { ...prev.text, [activeLang]: next },
                    }))
                  }
                  placeholder={activeLangMeta.placeholder}
                  maxLength={1500}
                  mode={editorMode}
                  onModeChange={setEditorMode}
                  textareaRef={(el) => {
                    stemRefs.current[activeLang] = el;
                  }}
                />
              )}
            </div>

            {/* Options or Numerical Answer */}
            {draft.type === 'MCQ' ? (
              <div className="space-y-2.5 pt-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-[#334155]">
                    Answer Options — click the letter circle to mark the correct answer
                  </p>
                  {focusedOptId && (
                    <div className="flex flex-wrap items-center gap-1" aria-label={`Quick math for option ${focusedOptId}`}>
                      <span className="text-[11px] text-[#64748B] mr-0.5">Opt {focusedOptId}:</span>
                      {QUICK_MATH.slice(0, 6).map((m) => (
                        <button
                          key={m.label}
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => insertMathIntoOption(focusedOptId, m.snippet)}
                          className="px-1.5 py-0.5 text-[11px] font-mono bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#142033] rounded cursor-pointer"
                          title={`Insert ${m.snippet} into Option ${focusedOptId}`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                {draft.options.map((opt) => {
                  const isCorrect = draft.correctAnswer === opt.id;
                  return (
                    <div
                      key={opt.id}
                      className={`rounded-xl border p-2.5 transition-colors ${
                        isCorrect
                          ? 'bg-[#ECFDF5]/60 border-[#6EE7B7]'
                          : 'bg-[#FAFBFC] border-[#E2E8F0]'
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        <button
                          type="button"
                          onClick={() => setDraft((prev) => ({ ...prev, correctAnswer: opt.id }))}
                          aria-label={`Mark option ${opt.id} as correct`}
                          aria-pressed={isCorrect}
                          className={`mt-1 w-8 h-8 rounded-full font-mono text-xs font-bold border shrink-0 flex items-center justify-center transition-colors cursor-pointer ${
                            isCorrect
                              ? 'bg-[#047857] text-white border-[#047857]'
                              : 'bg-white text-[#334155] border-[#CBD5E1] hover:border-[#047857]'
                          }`}
                        >
                          {opt.id}
                        </button>

                        {sideBySide ? (
                          <div
                            className={
                              selectedLanguages.length > 3
                                ? 'flex overflow-x-auto gap-2 flex-1 pb-1 min-w-0'
                                : `grid grid-cols-1 gap-2 flex-1 ${
                                    selectedLanguages.length === 1
                                      ? ''
                                      : selectedLanguages.length === 2
                                        ? 'sm:grid-cols-2'
                                        : 'sm:grid-cols-3'
                                  }`
                            }
                          >
                            {selectedLanguages.map((code) => {
                              const meta = getLanguageMeta(code);
                              return (
                                <input
                                  key={code}
                                  ref={(el) => {
                                    if (code === 'en') optRefs.current[opt.id] = el;
                                  }}
                                  onFocus={() => setFocusedOptId(opt.id)}
                                  type="text"
                                  maxLength={500}
                                  dir={meta.rtl ? 'rtl' : 'ltr'}
                                  value={opt.text[code] ?? ''}
                                  onChange={(e) => updateOptionText(opt.id, code, e.target.value)}
                                  placeholder={`${opt.id} (${meta.short})`}
                                  aria-label={`Option ${opt.id} in ${meta.name}`}
                                  className={`${INPUT_BASE} ${selectedLanguages.length > 3 ? 'min-w-[160px] shrink-0' : ''}`}
                                />
                              );
                            })}
                          </div>
                        ) : (
                          <input
                            ref={(el) => {
                              optRefs.current[opt.id] = el;
                            }}
                            onFocus={() => setFocusedOptId(opt.id)}
                            type="text"
                            maxLength={500}
                            dir={activeLangMeta.rtl ? 'rtl' : 'ltr'}
                            value={opt.text[activeLang] ?? ''}
                            onChange={(e) => updateOptionText(opt.id, activeLang, e.target.value)}
                            placeholder={`Option ${opt.id} in ${activeLangMeta.name}${activeLangMeta.required ? ' (required)' : ' (optional)'}`}
                            aria-label={`Option ${opt.id}`}
                            className={`${INPUT_BASE} flex-1`}
                          />
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
                <div>
                  <label className={LABEL_BASE} htmlFor="qb-num-ans">Correct Numeric Answer</label>
                  <input
                    id="qb-num-ans"
                    type="text"
                    value={draft.correctAnswer}
                    onChange={(e) => setDraft((prev) => ({ ...prev, correctAnswer: e.target.value }))}
                    placeholder="e.g. 9.8 or 42"
                    className={`${INPUT_BASE} font-mono tabular-nums`}
                  />
                </div>
                <div>
                  <label className={LABEL_BASE} htmlFor="qb-num-tol">Accepted Tolerance (±)</label>
                  <input
                    id="qb-num-tol"
                    type="number"
                    min={0}
                    step={0.01}
                    value={draft.numericTolerance}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, numericTolerance: Number(e.target.value) }))
                    }
                    className={`${INPUT_BASE} font-mono tabular-nums`}
                  />
                </div>
              </div>
            )}

            {/* Optional Solution */}
            <div className="pt-1 space-y-1.5">
              <label className={LABEL_BASE} htmlFor={sideBySide ? 'qb-sol-en' : 'qb-sol'}>
                {sideBySide
                  ? 'Solution Explanation (optional)'
                  : `Solution Explanation (optional — ${activeLangMeta.nativeLabel})`}
              </label>
              {sideBySide ? (
                <div
                  className={
                    selectedLanguages.length > 3
                      ? 'flex overflow-x-auto gap-2 pb-1'
                      : `grid grid-cols-1 gap-2 ${
                          selectedLanguages.length === 1
                            ? ''
                            : selectedLanguages.length === 2
                              ? 'sm:grid-cols-2'
                              : 'sm:grid-cols-3'
                        }`
                  }
                >
                  {selectedLanguages.map((code) => {
                    const meta = getLanguageMeta(code);
                    return (
                      <textarea
                        key={code}
                        id={`qb-sol-${code}`}
                        rows={2}
                        maxLength={1500}
                        dir={meta.rtl ? 'rtl' : 'ltr'}
                        value={draft.solution[code] ?? ''}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            solution: { ...prev.solution, [code]: e.target.value },
                          }))
                        }
                        placeholder={`Explanation (${meta.short})`}
                        aria-label={`Solution Explanation in ${meta.name}`}
                        className={`${INPUT_BASE} resize-y ${selectedLanguages.length > 3 ? 'min-w-[210px] shrink-0' : ''}`}
                      />
                    );
                  })}
                </div>
              ) : (
                <textarea
                  id="qb-sol"
                  rows={2}
                  maxLength={1500}
                  dir={activeLangMeta.rtl ? 'rtl' : 'ltr'}
                  value={draft.solution[activeLang] ?? ''}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      solution: { ...prev.solution, [activeLang]: e.target.value },
                    }))
                  }
                  placeholder="Brief step-by-step explanation shown in post-test analytics."
                  className={`${INPUT_BASE} resize-y`}
                />
              )}
            </div>
          </section>

          {/* Simple Vector Diagram Builder */}
          <section className="bg-white border border-[#DFE3EA] rounded-2xl p-5 space-y-3">
            <div>
              <h2 className="font-display text-base font-bold text-[#142033]">
                3. Vector Diagram (Optional)
              </h2>
              <p className="text-xs text-[#526075] mt-0.5">
                Pick a diagram type and fill a few simple fields — rendered as a crisp, scalable SVG automatically.
              </p>
            </div>
            <DiagramBuilder
              key={diagramBuilderKey}
              value={draft.diagram}
              onChange={(diagram) => setDraft((prev) => ({ ...prev, diagram }))}
            />
          </section>

          {/* Errors + Submit */}
          {formErrors.length > 0 && (
            <div className="bg-[#FEF2F2] border border-[#FECACA] rounded-xl p-4 text-xs text-[#991B1B] space-y-1">
              {formErrors.map((err, i) => (
                <p key={i}>• {err}</p>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {saving ? 'Saving…' : editingId ? 'Update Question' : 'Save Question'}
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-white hover:bg-[#F1F5F9] text-[#334155] border border-[#DFE3EA] text-sm font-semibold rounded-lg cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {editingId ? 'Cancel Edit' : 'Clear Form'}
            </button>
          </div>
        </form>

        {/* Right: Sticky Live Student Preview + Saved Bank */}
        <aside className="lg:col-span-5 space-y-5 lg:sticky lg:top-20">
          <div className="bg-white border border-[#DFE3EA] rounded-2xl p-5 space-y-4">
            <div className="space-y-2.5 pb-3 border-b border-[#EEF1F5]">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-sm font-bold text-[#142033]">
                    Live Student Preview
                  </h2>
                  <p className="text-[11px] text-[#64748B]">
                    {draft.subject} · {draft.topic.trim() || 'Topic'} · +{draft.positiveMarks} / −{draft.negativeMarks}
                  </p>
                </div>
                {selectedLanguages.length <= 3 && (
                  <ScrollableLanguageTabs
                    languages={selectedLanguages}
                    activeCode={previewLang}
                    onSelect={setPreviewLang}
                    compact
                    ariaLabel="Preview language"
                  />
                )}
              </div>
              {selectedLanguages.length > 3 && (
                <ScrollableLanguageTabs
                  languages={selectedLanguages}
                  activeCode={previewLang}
                  onSelect={setPreviewLang}
                  compact
                  ariaLabel="Preview language"
                />
              )}
            </div>

            <div className="space-y-3 text-sm text-[#142033] leading-relaxed">
              {previewResolvedText ? (
                <MathText text={previewResolvedText} />
              ) : (
                <p className="text-[#94A3B8] italic">
                  Start typing your question on the left to preview equations and diagrams live.
                </p>
              )}

              {draft.diagram && <DiagramRenderer spec={draft.diagram} />}

              {draft.type === 'MCQ' ? (
                <div className="space-y-2 pt-1">
                  {previewQuestion.options?.map((opt) => {
                    const isCorrect = draft.correctAnswer === opt.id;
                    const optText = resolveLocalizedText(opt.text)[previewLang];
                    return (
                      <div
                        key={opt.id}
                        className={`flex items-center gap-2.5 px-3 py-2 rounded-lg border text-xs ${
                          isCorrect
                            ? 'bg-[#ECFDF5] border-[#6EE7B7] text-[#065F46]'
                            : 'bg-[#FAFBFC] border-[#E2E8F0] text-[#334155]'
                        }`}
                      >
                        <span className="font-mono font-bold">{opt.id}.</span>
                        <span className="flex-1">
                          {optText ? <MathText text={optText} /> : <span className="text-[#94A3B8]">Option {opt.id}</span>}
                        </span>
                        {isCorrect && <span className="font-semibold">Correct</span>}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="px-3 py-2 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] text-xs text-[#1E3A8A] font-mono tabular-nums">
                  Answer: {draft.correctAnswer || '—'} (±{draft.numericTolerance})
                </div>
              )}

              {draft.solution.en.trim() && (
                <div className="pt-2 border-t border-[#EEF1F5] text-xs text-[#526075]">
                  <p className="font-semibold text-[#142033] mb-0.5">Explanation</p>
                  <MathText text={previewResolvedSol} />
                </div>
              )}
            </div>
          </div>

          {/* Live JSON Body Output */}
          <div className="bg-white border border-[#DFE3EA] rounded-2xl p-5 space-y-3">
            <div className="space-y-2.5 pb-3 border-b border-[#EEF1F5]">
              <button
                type="button"
                onClick={() => setJsonExpanded((v) => !v)}
                className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
                aria-expanded={jsonExpanded}
              >
                <span className="flex items-center gap-2">
                  <Code2 className="w-4 h-4 text-[#1D4ED8] shrink-0" />
                  <span>
                    <span className="block font-display text-sm font-bold text-[#142033] leading-tight">
                      JSON Body
                    </span>
                    <span className="block text-[11px] text-[#64748B]">
                      Live output from this form
                    </span>
                  </span>
                </span>
                {jsonExpanded ? (
                  <ChevronUp className="w-4 h-4 text-[#64748B] shrink-0" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-[#64748B] shrink-0" />
                )}
              </button>
              <div className="flex items-center justify-between gap-2">
                <div className="inline-flex items-center gap-0.5 p-0.5 bg-[#EEF1F5] rounded-lg" role="tablist" aria-label="JSON payload shape">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={jsonScope === 'question'}
                    onClick={() => setJsonScope('question')}
                    className={`px-2 py-1 text-[11px] font-semibold rounded-md cursor-pointer ${
                      jsonScope === 'question' ? 'bg-white text-[#142033] shadow-xs' : 'text-[#526075]'
                    }`}
                  >
                    Question
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={jsonScope === 'record'}
                    onClick={() => setJsonScope('record')}
                    className={`px-2 py-1 text-[11px] font-semibold rounded-md cursor-pointer ${
                      jsonScope === 'record' ? 'bg-white text-[#142033] shadow-xs' : 'text-[#526075]'
                    }`}
                  >
                    + Test ID
                  </button>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={handleCopyJson}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                      jsonCopied
                        ? 'bg-[#ECFDF5] border-[#6EE7B7] text-[#065F46]'
                        : 'bg-white border-[#DFE3EA] text-[#142033] hover:bg-[#F1F5F9]'
                    }`}
                  >
                    {jsonCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {jsonCopied ? 'Copied' : 'Copy'}
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadJson}
                    className="p-1.5 text-[#526075] hover:text-[#1D4ED8] hover:bg-[#F1F5F9] rounded-lg border border-[#DFE3EA] cursor-pointer"
                    title="Download JSON file"
                    aria-label="Download question JSON"
                  >
                    <Download className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {jsonExpanded && (
              <pre
                tabIndex={0}
                aria-label="Generated question JSON"
                className="bg-[#0F172A] text-[#E2E8F0] font-mono text-[11.5px] leading-relaxed rounded-xl p-3.5 max-h-[280px] overflow-auto whitespace-pre select-all focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
              >
                <code>{jsonBody}</code>
              </pre>
            )}
          </div>

          {/* Saved Question Bank */}
          <div className="bg-white border border-[#DFE3EA] rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#EEF1F5]">
              <h2 className="font-display text-sm font-bold text-[#142033]">
                Saved Questions ({customQuestions.length})
              </h2>
              {customQuestions.length > 0 && (
                <button
                  type="button"
                  onClick={handleExport}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export JSON
                </button>
              )}
            </div>

            {customQuestions.length === 0 ? (
              <p className="text-xs text-[#64748B] py-3">
                No custom questions yet. Save your first question and it will automatically appear inside your chosen mock test.
              </p>
            ) : (
              <ul className="divide-y divide-[#EEF1F5] max-h-[380px] overflow-y-auto pr-1">
                {customQuestions.map((rec) => {
                  const enText = rec.question.text.en.trim();
                  const filteredMap: Record<string, string> = { en: enText };
                  for (const [code, val] of Object.entries(rec.question.text)) {
                    if (code === 'en') continue;
                    const trimmed = (val ?? '').trim();
                    if (trimmed && trimmed !== enText) filteredMap[code] = trimmed;
                  }
                  const langs = getFilledLanguages(filteredMap);
                  return (
                    <li key={rec.questionId} className="py-3 space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-[11px] text-[#64748B]">
                        <span className="truncate">
                          {rec.question.subject} · {rec.question.topic} ·{' '}
                          {langs.map((l) => l.toUpperCase()).join('/')}
                          {rec.question.diagram ? ' · Vector' : ''}
                        </span>
                        <span className="font-mono shrink-0">{rec.question.type}</span>
                      </div>
                      <div className="text-xs font-medium text-[#142033] line-clamp-2">
                        <MathText text={rec.question.text.en} />
                      </div>
                      <div className="flex items-center justify-between gap-2 pt-0.5">
                        <span className="text-[11px] text-[#526075] truncate">
                          {getTestName(rec.testId)}
                        </span>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleEdit(rec)}
                            className="p-1 text-[#526075] hover:text-[#1D4ED8] cursor-pointer"
                            title="Edit question"
                            aria-label={`Edit ${rec.question.topic} question`}
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDuplicate(rec)}
                            className="p-1 text-[#526075] hover:text-[#1D4ED8] cursor-pointer"
                            title="Duplicate question"
                            aria-label={`Duplicate ${rec.question.topic} question`}
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteQuestion(rec.questionId)}
                            className="p-1 text-[#526075] hover:text-[#B91C1C] cursor-pointer"
                            title="Delete question"
                            aria-label={`Delete ${rec.question.topic} question`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
};
