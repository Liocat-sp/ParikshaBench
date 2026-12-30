/**
 * Safe, lightweight rich-text + LaTeX AST parser and editing helpers
 * for ParikshaBench questions, options, and solutions.
 *
 * All LaTeX spans ($...$ and $$...$$) are tokenized BEFORE inline formatting
 * so math syntax (like x^2, a_i, 2*x, \left|\right|) is never corrupted.
 */

export type InlineNode =
  | { kind: 'text'; content: string }
  | { kind: 'inlineMath'; content: string }
  | { kind: 'displayMath'; content: string }
  | { kind: 'bold'; children: InlineNode[] }
  | { kind: 'italic'; children: InlineNode[] }
  | { kind: 'underline'; children: InlineNode[] }
  | { kind: 'sup'; content: string }
  | { kind: 'sub'; content: string }
  | { kind: 'code'; content: string }
  | { kind: 'break' };

export type BlockNode =
  | { kind: 'paragraph'; children: InlineNode[] }
  | { kind: 'displayMath'; content: string }
  | { kind: 'blockquote'; lines: InlineNode[][] }
  | { kind: 'ul'; items: InlineNode[][] }
  | { kind: 'ol'; items: InlineNode[][] }
  | { kind: 'table'; headers: InlineNode[][]; rows: InlineNode[][][] };

export interface LatexHealth {
  ok: boolean;
  unclosedDisplay: boolean;
  unclosedInline: boolean;
  message?: string;
}

/**
 * Splits a string into raw inline tokens, preserving $...$ and $$...$$ verbatim.
 */
export function parseInline(input: string): InlineNode[] {
  const nodes: InlineNode[] = [];
  let i = 0;

  const pushText = (chunk: string) => {
    if (!chunk) return;
    const prev = nodes[nodes.length - 1];
    if (prev && prev.kind === 'text') {
      prev.content += chunk;
    } else {
      nodes.push({ kind: 'text', content: chunk });
    }
  };

  while (i < input.length) {
    // Escaped dollar \$
    if (input[i] === '\\' && input[i + 1] === '$') {
      pushText('$');
      i += 2;
      continue;
    }

    // Display math $$...$$
    if (input[i] === '$' && input[i + 1] === '$') {
      const close = input.indexOf('$$', i + 2);
      if (close !== -1) {
        nodes.push({ kind: 'displayMath', content: input.slice(i + 2, close) });
        i = close + 2;
        continue;
      }
      pushText(input.slice(i));
      break;
    }

    // Inline math $...$
    if (input[i] === '$') {
      let close = -1;
      for (let j = i + 1; j < input.length; j++) {
        if (input[j] === '\\' && input[j + 1] === '$') {
          j++;
          continue;
        }
        if (input[j] === '$') {
          close = j;
          break;
        }
      }
      if (close !== -1 && close > i + 1) {
        nodes.push({ kind: 'inlineMath', content: input.slice(i + 1, close) });
        i = close + 1;
        continue;
      }
      pushText('$');
      i += 1;
      continue;
    }

    // Hard line break
    if (input[i] === '\n') {
      nodes.push({ kind: 'break' });
      i += 1;
      continue;
    }

    // Inline code `...`
    if (input[i] === '`') {
      const close = input.indexOf('`', i + 1);
      if (close !== -1 && close > i + 1 && !input.slice(i + 1, close).includes('\n')) {
        nodes.push({ kind: 'code', content: input.slice(i + 1, close) });
        i = close + 1;
        continue;
      }
    }

    // Bold **...**
    if (input[i] === '*' && input[i + 1] === '*') {
      const close = input.indexOf('**', i + 2);
      if (
        close !== -1 &&
        close > i + 2 &&
        input[i + 2] !== ' ' &&
        input[close - 1] !== ' ' &&
        !input.slice(i + 2, close).includes('\n')
      ) {
        nodes.push({ kind: 'bold', children: parseInline(input.slice(i + 2, close)) });
        i = close + 2;
        continue;
      }
    }

    // Underline __...__
    if (input[i] === '_' && input[i + 1] === '_') {
      const close = input.indexOf('__', i + 2);
      if (
        close !== -1 &&
        close > i + 2 &&
        input[i + 2] !== ' ' &&
        input[close - 1] !== ' ' &&
        !input.slice(i + 2, close).includes('\n')
      ) {
        nodes.push({ kind: 'underline', children: parseInline(input.slice(i + 2, close)) });
        i = close + 2;
        continue;
      }
    }

    // Italic *...* (disambiguate from multiplication like "2 * 3")
    if (input[i] === '*' && input[i + 1] !== '*') {
      const close = input.indexOf('*', i + 1);
      if (
        close !== -1 &&
        close > i + 1 &&
        input[i + 1] !== ' ' &&
        input[close - 1] !== ' ' &&
        input[close + 1] !== '*' &&
        !input.slice(i + 1, close).includes('\n')
      ) {
        nodes.push({ kind: 'italic', children: parseInline(input.slice(i + 1, close)) });
        i = close + 1;
        continue;
      }
    }

    // Superscript ^text^ (no spaces inside)
    if (input[i] === '^') {
      const close = input.indexOf('^', i + 1);
      if (close !== -1 && close > i + 1) {
        const inner = input.slice(i + 1, close);
        if (!/\s/.test(inner) && inner.length <= 24) {
          nodes.push({ kind: 'sup', content: inner });
          i = close + 1;
          continue;
        }
      }
    }

    // Subscript ~text~ (no spaces inside)
    if (input[i] === '~') {
      const close = input.indexOf('~', i + 1);
      if (close !== -1 && close > i + 1) {
        const inner = input.slice(i + 1, close);
        if (!/\s/.test(inner) && inner.length <= 24) {
          nodes.push({ kind: 'sub', content: inner });
          i = close + 1;
          continue;
        }
      }
    }

    pushText(input[i]);
    i += 1;
  }

  return nodes;
}

function splitTableCells(line: string): string[] {
  const trimmed = line.trim();
  const withoutOuter = trimmed.replace(/^\|/, '').replace(/\|$/, '');
  const cells: string[] = [];
  let buf = '';
  let inMath = false;

  for (let i = 0; i < withoutOuter.length; i++) {
    const ch = withoutOuter[i];
    if (ch === '\\' && withoutOuter[i + 1] === '$') {
      buf += '\\$';
      i++;
      continue;
    }
    if (ch === '$') {
      inMath = !inMath;
      buf += ch;
      continue;
    }
    if (ch === '|' && !inMath) {
      cells.push(buf.trim());
      buf = '';
      continue;
    }
    buf += ch;
  }
  cells.push(buf.trim());
  return cells;
}

function isTableSeparator(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes('|') && !trimmed.includes('-')) return false;
  const cells = splitTableCells(trimmed);
  return cells.length >= 2 && cells.every((c) => /^:?-{2,}:?$/.test(c));
}

function isBlockTableStart(lines: string[], idx: number): boolean {
  if (idx + 1 >= lines.length) return false;
  const header = lines[idx].trim();
  if (!header.includes('|')) return false;
  return isTableSeparator(lines[idx + 1]);
}

function isStandaloneDisplayMath(line: string): string | null {
  const t = line.trim();
  if (t.startsWith('$$') && t.endsWith('$$') && t.length > 4) {
    return t.slice(2, -2);
  }
  return null;
}

export function hasBlockSyntax(input: string): boolean {
  if (!input.includes('\n') && !input.trimStart().startsWith('>') && !/^[-*]\s/.test(input.trimStart()) && !/^\d+\.\s/.test(input.trimStart())) {
    return false;
  }
  const lines = input.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const t = lines[i].trimStart();
    if (
      t.startsWith('> ') ||
      t === '>' ||
      /^[-*]\s+/.test(t) ||
      /^\d+\.\s+/.test(t) ||
      isBlockTableStart(lines, i) ||
      isStandaloneDisplayMath(lines[i]) !== null
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Parses a multi-line question stem / explanation into structured block nodes.
 */
export function parseBlocks(input: string): BlockNode[] {
  const lines = input.replace(/\r\n/g, '\n').split('\n');
  const blocks: BlockNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // Standalone $$...$$ block
    const singleDisplay = isStandaloneDisplayMath(line);
    if (singleDisplay !== null) {
      blocks.push({ kind: 'displayMath', content: singleDisplay });
      i += 1;
      continue;
    }

    // Multi-line $$ ... $$ block
    if (trimmed === '$$') {
      const mathLines: string[] = [];
      let j = i + 1;
      let closed = false;
      while (j < lines.length) {
        if (lines[j].trim() === '$$') {
          closed = true;
          break;
        }
        mathLines.push(lines[j]);
        j++;
      }
      if (closed) {
        blocks.push({ kind: 'displayMath', content: mathLines.join('\n') });
        i = j + 1;
        continue;
      }
    }

    // Table
    if (isBlockTableStart(lines, i)) {
      const headerCells = splitTableCells(lines[i]).map((c) => parseInline(c));
      i += 2; // Skip header + separator
      const rows: InlineNode[][][] = [];
      while (i < lines.length && lines[i].trim() && lines[i].includes('|')) {
        rows.push(splitTableCells(lines[i]).map((c) => parseInline(c)));
        i += 1;
      }
      blocks.push({ kind: 'table', headers: headerCells, rows });
      continue;
    }

    // Blockquote / Statement callout
    if (line.trimStart().startsWith('>')) {
      const quoteLines: InlineNode[][] = [];
      while (i < lines.length && lines[i].trimStart().startsWith('>')) {
        const cleaned = lines[i].trimStart().replace(/^>\s?/, '');
        quoteLines.push(parseInline(cleaned));
        i += 1;
      }
      blocks.push({ kind: 'blockquote', lines: quoteLines });
      continue;
    }

    // Unordered list
    if (/^[-*]\s+/.test(line.trimStart())) {
      const items: InlineNode[][] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trimStart())) {
        items.push(parseInline(lines[i].trimStart().replace(/^[-*]\s+/, '')));
        i += 1;
      }
      blocks.push({ kind: 'ul', items });
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(line.trimStart())) {
      const items: InlineNode[][] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trimStart())) {
        items.push(parseInline(lines[i].trimStart().replace(/^\d+\.\s+/, '')));
        i += 1;
      }
      blocks.push({ kind: 'ol', items });
      continue;
    }

    // Regular paragraph — gather until blank line or next block construct
    const paraLines: string[] = [];
    while (i < lines.length) {
      const cur = lines[i];
      if (!cur.trim()) break;
      if (
        paraLines.length > 0 &&
        (cur.trimStart().startsWith('>') ||
          /^[-*]\s+/.test(cur.trimStart()) ||
          /^\d+\.\s+/.test(cur.trimStart()) ||
          isBlockTableStart(lines, i) ||
          isStandaloneDisplayMath(cur) !== null ||
          cur.trim() === '$$')
      ) {
        break;
      }
      paraLines.push(cur);
      i += 1;
    }
    blocks.push({ kind: 'paragraph', children: parseInline(paraLines.join('\n')) });
  }

  return blocks;
}

/**
 * Checks whether all $ and $$ math delimiters are balanced.
 */
export function checkLatexHealth(input: string): LatexHealth {
  let i = 0;
  let inDisplay = false;
  let inInline = false;

  while (i < input.length) {
    if (input[i] === '\\' && input[i + 1] === '$') {
      i += 2;
      continue;
    }
    if (input[i] === '$' && input[i + 1] === '$') {
      if (!inInline) {
        inDisplay = !inDisplay;
      }
      i += 2;
      continue;
    }
    if (input[i] === '$') {
      if (!inDisplay) {
        inInline = !inInline;
      }
      i += 1;
      continue;
    }
    i += 1;
  }

  if (inDisplay) {
    return {
      ok: false,
      unclosedDisplay: true,
      unclosedInline: false,
      message: 'Unclosed display equation delimiter ($$). Add a closing $$ to render math cleanly.',
    };
  }
  if (inInline) {
    return {
      ok: false,
      unclosedDisplay: false,
      unclosedInline: true,
      message: 'Unclosed inline math delimiter ($). Add a closing $ to render the formula.',
    };
  }
  return { ok: true, unclosedDisplay: false, unclosedInline: false };
}

/**
 * Wraps the current selection (or inserts a placeholder) with prefix/suffix markers
 * and returns the next value plus updated caret selection range.
 */
export function wrapSelection(
  value: string,
  start: number,
  end: number,
  prefix: string,
  suffix: string,
  placeholder = '',
): { nextValue: string; nextStart: number; nextEnd: number } {
  const safeStart = Math.max(0, Math.min(start, value.length));
  const safeEnd = Math.max(safeStart, Math.min(end, value.length));
  const selected = value.slice(safeStart, safeEnd);

  // Toggle unwrap if the selection is already wrapped with identical markers
  if (
    selected &&
    prefix &&
    suffix &&
    value.slice(safeStart - prefix.length, safeStart) === prefix &&
    value.slice(safeEnd, safeEnd + suffix.length) === suffix
  ) {
    const nextValue =
      value.slice(0, safeStart - prefix.length) +
      selected +
      value.slice(safeEnd + suffix.length);
    return {
      nextValue,
      nextStart: safeStart - prefix.length,
      nextEnd: safeEnd - prefix.length,
    };
  }

  const inner = selected || placeholder;
  const nextValue =
    value.slice(0, safeStart) + prefix + inner + suffix + value.slice(safeEnd);
  const nextStart = safeStart + prefix.length;
  const nextEnd = nextStart + inner.length;
  return { nextValue, nextStart, nextEnd };
}

/**
 * Prefixes every line touched by [start, end] with a block prefix (e.g. "- ", "1. ", "> ").
 */
export function prefixSelectedLines(
  value: string,
  start: number,
  end: number,
  mode: 'ul' | 'ol' | 'quote',
): { nextValue: string; nextStart: number; nextEnd: number } {
  const safeStart = Math.max(0, Math.min(start, value.length));
  const safeEnd = Math.max(safeStart, Math.min(end, value.length));
  const lineStart = value.lastIndexOf('\n', Math.max(0, safeStart - 1)) + 1;
  const nextNl = value.indexOf('\n', safeEnd);
  const lineEnd = nextNl === -1 ? value.length : nextNl;

  const block = value.slice(lineStart, lineEnd);
  const lines = block.split('\n');

  const transformed = lines.map((line, idx) => {
    const trimmed = line.trimStart();
    if (mode === 'ul') {
      return /^[-*]\s+/.test(trimmed) ? trimmed.replace(/^[-*]\s+/, '') : `- ${line}`;
    }
    if (mode === 'quote') {
      return trimmed.startsWith('> ') ? trimmed.slice(2) : `> ${line}`;
    }
    return /^\d+\.\s+/.test(trimmed) ? trimmed.replace(/^\d+\.\s+/, '') : `${idx + 1}. ${line}`;
  });

  const joined = transformed.join('\n');
  const nextValue = value.slice(0, lineStart) + joined + value.slice(lineEnd);
  return {
    nextValue,
    nextStart: lineStart,
    nextEnd: lineStart + joined.length,
  };
}

/**
 * Inserts a block snippet cleanly on its own line(s).
 */
export function insertBlockSnippet(
  value: string,
  start: number,
  end: number,
  snippet: string,
): { nextValue: string; nextStart: number; nextEnd: number } {
  const safeStart = Math.max(0, Math.min(start, value.length));
  const safeEnd = Math.max(safeStart, Math.min(end, value.length));
  const before = value.slice(0, safeStart);
  const after = value.slice(safeEnd);

  const leading = before.length === 0 ? '' : before.endsWith('\n\n') ? '' : before.endsWith('\n') ? '\n' : '\n\n';
  const trailing = after.length === 0 ? '' : after.startsWith('\n') ? '\n' : '\n\n';

  const nextValue = before + leading + snippet + trailing + after;
  const cursor = before.length + leading.length + snippet.length;
  return { nextValue, nextStart: cursor, nextEnd: cursor };
}

export function countWords(input: string): number {
  const cleaned = input.replace(/\$[^$]*\$/g, ' eq ').trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).filter(Boolean).length;
}
