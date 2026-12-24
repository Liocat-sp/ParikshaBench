import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Camera, CameraOff, CheckSquare, ShieldAlert, Square, ArrowRight } from 'lucide-react';
import { EXAM_TYPE_LABELS, LANGUAGE_LABELS } from '../data/tests';
import type { Language, MockTest } from '../types/exam';
import { formatDuration } from '../utils/examEngine';

interface InstructionsViewProps {
  test: MockTest;
  defaultName: string;
  defaultLanguage: Language;
  onBack: () => void;
  onStart: (config: { candidateName: string; language: Language; cameraEnabled: boolean }) => void;
}

export const InstructionsView: React.FC<InstructionsViewProps> = ({
  test,
  defaultName,
  defaultLanguage,
  onBack,
  onStart,
}) => {
  const [candidateName, setCandidateName] = useState(defaultName);
  const [language, setLanguage] = useState<Language>(defaultLanguage);
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState('');
  const [cameraState, setCameraState] = useState<'idle' | 'active' | 'denied'>('idle');
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const handleToggleCamera = async () => {
    if (cameraState === 'active') {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      setCameraState('idle');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setCameraState('active');
    } catch {
      setCameraState('denied');
    }
  };

  const handleBegin = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = candidateName.trim();
    if (!trimmed) {
      setError('Please enter your candidate name before starting the exam.');
      return;
    }
    if (!agreed) {
      setError('Please confirm the examination integrity declaration.');
      return;
    }
    setError('');
    // Stop preview stream here; ExamEngine will re-open if cameraEnabled is true
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;

    // Request fullscreen opportunistically (browser may decline in non-gesture/sandbox frames)
    if (document.documentElement.requestFullscreen) {
      document.documentElement.requestFullscreen().catch(() => {
        // Gracefully continue if fullscreen denied by host frame
      });
    }
    onStart({ candidateName: trimmed, language, cameraEnabled: cameraState === 'active' });
  };

  const totalMarks = test.questions.reduce((acc, q) => acc + q.positiveMarks, 0);

  return (
    <div className="max-w-[980px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#526075] hover:text-[#142033] cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to mock tests
      </button>

      <div className="bg-white border border-[#DFE3EA] rounded-lg overflow-hidden">
        {/* Header */}
        <div className="px-6 py-5 border-b border-[#DFE3EA] bg-[#FAFBFC]">
          <p className="text-xs font-medium text-[#526075]">
            {EXAM_TYPE_LABELS[test.examType]} · {test.code} · {formatDuration(test.durationSec)} · {test.questions.length} Questions · {totalMarks} Marks
          </p>
          <h1 className="font-display text-2xl font-bold text-[#142033] mt-1">
            {test.title} — General Instructions
          </h1>
        </div>

        <form onSubmit={handleBegin} className="p-6 space-y-6">
          {/* Official 5-state legend */}
          <section className="space-y-3">
            <h2 className="text-sm font-bold text-[#142033]">1. Question Palette Symbols &amp; States</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-[#334155]">
              <div className="flex items-center gap-3">
                <span className="w-8 h-8 rounded border border-[#CBD5E1] bg-[#F1F5F9] text-[#475569] font-mono font-bold flex items-center justify-center shrink-0">
                  1
                </span>
                <span>You have <strong>not visited</strong> the question yet.</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="w-8 h-8 rounded-b-lg border border-[#B91C1C] bg-[#FEE2E2] text-[#991B1B] font-mono font-bold flex items-center justify-center shrink-0">
                  2
                </span>
                <span>You have <strong>not answered</strong> the question.</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="w-8 h-8 rounded-t-lg border border-[#047857] bg-[#D1FAE5] text-[#065F46] font-mono font-bold flex items-center justify-center shrink-0">
                  3
                </span>
                <span>You have <strong>answered</strong> the question.</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="w-8 h-8 rounded-full border border-[#6D28D9] bg-[#EDE9FE] text-[#5B21B6] font-mono font-bold flex items-center justify-center shrink-0">
                  4
                </span>
                <span><strong>Marked for review</strong> (no response saved).</span>
              </div>
              <div className="flex items-center gap-3 sm:col-span-2">
                <span className="relative w-8 h-8 rounded-full border-2 border-[#047857] bg-[#6D28D9] text-white font-mono font-bold flex items-center justify-center shrink-0">
                  5
                </span>
                <span><strong>Answered &amp; marked for review</strong> — evaluated during final scoring.</span>
              </div>
            </div>
          </section>

          {/* Anti-Cheat Monitoring Notice */}
          <section className="space-y-2 border-t border-[#EEF1F5] pt-5">
            <h2 className="text-sm font-bold text-[#142033] flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-[#B45309]" />
              2. Strict Anti-Cheating &amp; Proctoring Policy
            </h2>
            <ul className="list-disc pl-5 space-y-1.5 text-sm text-[#334155]">
              <li>Switching browser tabs, minimizing, or losing window focus is logged with duration away.</li>
              <li>Exiting fullscreen mode issues a high-severity strike warning.</li>
              <li>Copy, cut, paste, right-click context menu, and DevTools shortcuts are disabled and recorded.</li>
              <li>
                Reaching <strong>{test.maxViolationsBeforeAutoSubmit} critical strikes</strong> automatically terminates and submits your exam with your complete proctoring timeline.
              </li>
              <li>All mathematics, circuits, optics, and chemistry diagrams are vector-rendered directly from expressions (zero external image downloads).</li>
            </ul>
          </section>

          {/* Candidate Setup & Language & Optional Camera */}
          <section className="grid grid-cols-1 md:grid-cols-2 gap-5 border-t border-[#EEF1F5] pt-5">
            <div className="space-y-4">
              <div>
                <label htmlFor="candidate-name" className="block text-xs font-semibold text-[#142033] mb-1.5">
                  Candidate Full Name
                </label>
                <input
                  id="candidate-name"
                  type="text"
                  value={candidateName}
                  onChange={(e) => {
                    setCandidateName(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="Enter your name (e.g. Priya Sharma)"
                  className="w-full px-3.5 py-2 text-sm border border-[#CBD5E1] rounded-md bg-white text-[#142033] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                  maxLength={100}
                />
              </div>

              <div>
                <label htmlFor="exam-language" className="block text-xs font-semibold text-[#142033] mb-1.5">
                  Default Exam Language (switchable during test)
                </label>
                <select
                  id="exam-language"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as Language)}
                  className="w-full px-3.5 py-2 text-sm border border-[#CBD5E1] rounded-md bg-white text-[#142033] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                >
                  {test.languages.map((lang) => (
                    <option key={lang} value={lang}>
                      {LANGUAGE_LABELS[lang]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="bg-[#F8FAFC] border border-[#DFE3EA] rounded-lg p-4 flex flex-col justify-between gap-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-[#142033]">Optional Webcam Check</p>
                  <p className="text-xs text-[#526075] mt-0.5">
                    {cameraState === 'active'
                      ? 'Camera feed verified for presence monitoring.'
                      : cameraState === 'denied'
                      ? 'Camera unavailable or blocked — exam remains accessible without video.'
                      : 'Enable webcam preview to verify face/presence readiness.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleToggleCamera}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-[#CBD5E1] bg-white hover:bg-[#EEF1F5] text-[#142033] rounded-md whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {cameraState === 'active' ? <CameraOff className="w-3.5 h-3.5" /> : <Camera className="w-3.5 h-3.5" />}
                  {cameraState === 'active' ? 'Stop' : 'Check Camera'}
                </button>
              </div>
              {cameraState === 'active' && (
                <video
                  ref={videoRef}
                  autoPlay
                  muted
                  playsInline
                  className="w-full h-28 object-cover rounded border border-[#CBD5E1] bg-[#0F172A]"
                />
              )}
            </div>
          </section>

          {/* Declaration Checkbox */}
          <div className="border-t border-[#EEF1F5] pt-5 space-y-3">
            <button
              type="button"
              role="checkbox"
              aria-checked={agreed}
              onClick={() => {
                setAgreed((v) => !v);
                if (error) setError('');
              }}
              className="flex items-start gap-2.5 text-left text-sm text-[#142033] cursor-pointer"
            >
              {agreed ? (
                <CheckSquare className="w-4 h-4 text-[#1D4ED8] mt-0.5 shrink-0" />
              ) : (
                <Square className="w-4 h-4 text-[#64748B] mt-0.5 shrink-0" />
              )}
              <span>
                I have read all instructions and agree not to switch tabs, copy content, or use unauthorized resources during this proctored session.
              </span>
            </button>

            {error && (
              <p role="alert" className="text-xs font-semibold text-[#B91C1C]">
                {error}
              </p>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onBack}
              className="px-4 py-2 text-sm font-semibold text-[#526075] hover:text-[#142033] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-6 py-2.5 bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-sm font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              I am ready to begin
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
