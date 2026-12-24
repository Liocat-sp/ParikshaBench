import React from 'react';
import katex from 'katex';

interface MathTextProps {
  text: string;
  className?: string;
}

interface TextSegment {
  kind: 'text' | 'inline' | 'display';
  content: string;
}

function splitLatexSegments(input: string): TextSegment[] {
  const segments: TextSegment[] = [];
  let remaining = input;

  while (remaining.length > 0) {
    const displayStart = remaining.indexOf('$$');
    const inlineStart = remaining.indexOf('$');

    // Find whichever delimiter comes first
    let mode: 'display' | 'inline' | null = null;
    let startIdx = -1;
    if (displayStart !== -1 && (inlineStart === -1 || displayStart <= inlineStart)) {
      mode = 'display';
      startIdx = displayStart;
    } else if (inlineStart !== -1) {
      mode = 'inline';
      startIdx = inlineStart;
    }

    if (mode === null || startIdx === -1) {
      segments.push({ kind: 'text', content: remaining });
      break;
    }

    if (startIdx > 0) {
      segments.push({ kind: 'text', content: remaining.slice(0, startIdx) });
    }

    const delim = mode === 'display' ? '$$' : '$';
    const afterOpen = remaining.slice(startIdx + delim.length);
    const closeIdx = afterOpen.indexOf(delim);

    if (closeIdx === -1) {
      segments.push({ kind: 'text', content: remaining.slice(startIdx) });
      break;
    }

    segments.push({ kind: mode, content: afterOpen.slice(0, closeIdx) });
    remaining = afterOpen.slice(closeIdx + delim.length);
  }

  return segments;
}

export const MathText: React.FC<MathTextProps> = ({ text, className = '' }) => {
  const segments = React.useMemo(() => splitLatexSegments(text), [text]);

  return (
    <span className={className}>
      {segments.map((seg, idx) => {
        if (seg.kind === 'text') {
          return <React.Fragment key={idx}>{seg.content}</React.Fragment>;
        }
        try {
          const html = katex.renderToString(seg.content, {
            displayMode: seg.kind === 'display',
            throwOnError: false,
            strict: false,
            trust: false,
          });
          return seg.kind === 'display' ? (
            <span
              key={idx}
              className="block my-2 overflow-x-auto"
              dangerouslySetInnerHTML={{ __html: html }}
            />
          ) : (
            <span key={idx} dangerouslySetInnerHTML={{ __html: html }} />
          );
        } catch {
          return (
            <code key={idx} className="font-mono text-xs bg-[#EEF1F5] px-1 py-0.5 rounded">
              {seg.content}
            </code>
          );
        }
      })}
    </span>
  );
};
