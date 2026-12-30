import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { getLanguageMeta, type SupportedLanguageCode } from '../utils/languages';

interface ScrollableLanguageTabsProps {
  languages: SupportedLanguageCode[];
  activeCode: SupportedLanguageCode;
  onSelect: (code: SupportedLanguageCode) => void;
  filledMap?: Record<string, boolean>;
  compact?: boolean;
  ariaLabel: string;
}

export const ScrollableLanguageTabs: React.FC<ScrollableLanguageTabsProps> = ({
  languages,
  activeCode,
  onSelect,
  filledMap,
  compact = false,
  ariaLabel,
}) => {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const tabRefs = useRef<Partial<Record<string, HTMLButtonElement | null>>>({});
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const showScrollArrows = languages.length > 3;

  const updateScrollState = useCallback(() => {
    const el = scrollRef.current;
    if (!el || !showScrollArrows) {
      setCanScrollLeft(false);
      setCanScrollRight(false);
      return;
    }
    setCanScrollLeft(el.scrollLeft > 2);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 2);
  }, [showScrollArrows]);

  useEffect(() => {
    updateScrollState();
    const el = scrollRef.current;
    if (!el || !showScrollArrows) return;
    window.addEventListener('resize', updateScrollState);
    let ro: ResizeObserver | undefined;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(updateScrollState);
      ro.observe(el);
    }
    return () => {
      window.removeEventListener('resize', updateScrollState);
      ro?.disconnect();
    };
  }, [languages, showScrollArrows, updateScrollState]);

  useEffect(() => {
    if (!showScrollArrows) return;
    const activeBtn = tabRefs.current[activeCode];
    if (activeBtn && typeof activeBtn.scrollIntoView === 'function') {
      activeBtn.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' });
    }
    const timer = window.setTimeout(updateScrollState, 180);
    return () => window.clearTimeout(timer);
  }, [activeCode, showScrollArrows, updateScrollState]);

  const scrollByStep = (dir: -1 | 1) => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * Math.max(140, Math.round(el.clientWidth * 0.65)), behavior: 'smooth' });
  };

  return (
    <div
      className={`flex items-center gap-1 min-w-0 ${
        showScrollArrows ? 'w-full' : 'inline-flex'
      }`}
    >
      {showScrollArrows && (
        <button
          type="button"
          onClick={() => scrollByStep(-1)}
          disabled={!canScrollLeft}
          aria-label="Scroll languages left"
          className="inline-flex items-center justify-center w-7 h-7 rounded-md border border-[#DFE3EA] bg-white text-[#334155] hover:bg-[#F1F5F9] disabled:opacity-35 disabled:cursor-not-allowed shrink-0 cursor-pointer"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
        </button>
      )}

      <div
        ref={scrollRef}
        onScroll={updateScrollState}
        role="tablist"
        aria-label={ariaLabel}
        className={`flex items-center p-1 bg-[#EEF1F5] rounded-lg min-w-0 ${
          compact ? 'gap-0.5' : 'gap-1'
        } ${
          showScrollArrows
            ? 'flex-1 overflow-x-auto scroll-smooth no-scrollbar'
            : ''
        }`}
      >
        {languages.map((code) => {
          const meta = getLanguageMeta(code);
          const isActive = activeCode === code;
          const isFilled = code !== 'en' && Boolean(filledMap?.[code]);
          return (
            <button
              key={code}
              ref={(el) => {
                tabRefs.current[code] = el;
              }}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onSelect(code)}
              className={`rounded-md font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                compact ? 'px-2 py-1 text-[11px]' : 'px-2.5 py-1 text-xs'
              } ${
                isActive
                  ? 'bg-white text-[#142033] shadow-xs'
                  : 'text-[#526075] hover:text-[#142033]'
              }`}
              title={`${meta.name}${meta.required ? ' (required)' : ' (optional)'}`}
            >
              {compact ? meta.short : meta.nativeLabel}
              {!compact && isFilled ? ' ✓' : ''}
            </button>
          );
        })}
      </div>

      {showScrollArrows && (
        <button
          type="button"
          onClick={() => scrollByStep(1)}
          disabled={!canScrollRight}
          aria-label="Scroll languages right"
          className="inline-flex items-center justify-center w-7 h-7 rounded-md border border-[#DFE3EA] bg-white text-[#334155] hover:bg-[#F1F5F9] disabled:opacity-35 disabled:cursor-not-allowed shrink-0 cursor-pointer"
        >
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
};
