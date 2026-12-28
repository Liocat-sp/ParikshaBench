import assert from 'node:assert/strict';
import test from 'node:test';
import {
  checkLatexHealth,
  countWords,
  hasBlockSyntax,
  insertBlockSnippet,
  parseBlocks,
  parseInline,
  prefixSelectedLines,
  wrapSelection,
} from './richText.ts';

test('parseInline keeps LaTeX math spans verbatim without interpreting formatting inside them', () => {
  const nodes = parseInline('Compute $2*x^2 + a_1$ for **real** *x* and CO~2~');
  assert.deepEqual(nodes, [
    { kind: 'text', content: 'Compute ' },
    { kind: 'inlineMath', content: '2*x^2 + a_1' },
    { kind: 'text', content: ' for ' },
    { kind: 'bold', children: [{ kind: 'text', content: 'real' }] },
    { kind: 'text', content: ' ' },
    { kind: 'italic', children: [{ kind: 'text', content: 'x' }] },
    { kind: 'text', content: ' and CO' },
    { kind: 'sub', content: '2' },
  ]);
});

test('parseInline supports underline, superscript, code, and does not italicize multiplication', () => {
  const nodes = parseInline('__Note__: 2 * 3 * 4 m/s^2^ using `SI`');
  assert.deepEqual(nodes, [
    { kind: 'underline', children: [{ kind: 'text', content: 'Note' }] },
    { kind: 'text', content: ': 2 * 3 * 4 m/s' },
    { kind: 'sup', content: '2' },
    { kind: 'text', content: ' using ' },
    { kind: 'code', content: 'SI' },
  ]);
});

test('parseBlocks parses statement blockquotes, lists, display math, and Match-List tables', () => {
  const sample = [
    '> **Statement I:** Velocity is constant.',
    '> **Statement II:** Acceleration is zero.',
    '',
    '| List-I | List-II |',
    '| --- | --- |',
    '| Speed | $m/s$ |',
    '| Force | $N$ |',
    '',
    '1. First option',
    '2. Second option',
    '',
    '$$E = mc^2$$',
  ].join('\n');

  assert.equal(hasBlockSyntax(sample), true);
  const blocks = parseBlocks(sample);
  assert.equal(blocks.length, 4);
  assert.equal(blocks[0].kind, 'blockquote');
  assert.equal(blocks[1].kind, 'table');
  if (blocks[1].kind === 'table') {
    assert.equal(blocks[1].headers.length, 2);
    assert.equal(blocks[1].rows.length, 2);
  }
  assert.equal(blocks[2].kind, 'ol');
  assert.equal(blocks[3].kind, 'displayMath');
});

test('checkLatexHealth detects unclosed inline and display delimiters', () => {
  assert.equal(checkLatexHealth('Normal text with $x^2$ and $$y=1$$').ok, true);
  assert.equal(checkLatexHealth('Price is \\$50 and math $a+b$').ok, true);
  assert.equal(checkLatexHealth('Broken $x^2 + 1').unclosedInline, true);
  assert.equal(checkLatexHealth('Broken $$E = mc^2').unclosedDisplay, true);
});

test('wrapSelection wraps selected text, inserts placeholders, and toggles existing wrap', () => {
  const wrapped = wrapSelection('hello world', 6, 11, '**', '**');
  assert.equal(wrapped.nextValue, 'hello **world**');

  const toggled = wrapSelection(wrapped.nextValue, 8, 13, '**', '**');
  assert.equal(toggled.nextValue, 'hello world');

  const inserted = wrapSelection('Value = ', 8, 8, '$', '$', 'x');
  assert.equal(inserted.nextValue, 'Value = $x$');
  assert.equal(inserted.nextStart, 9);
  assert.equal(inserted.nextEnd, 10);
});

test('prefixSelectedLines toggles lists and insertBlockSnippet adds clean line breaks', () => {
  const ul = prefixSelectedLines('First\nSecond', 0, 12, 'ul');
  assert.equal(ul.nextValue, '- First\n- Second');

  const unUl = prefixSelectedLines(ul.nextValue, 0, ul.nextValue.length, 'ul');
  assert.equal(unUl.nextValue, 'First\nSecond');

  const ol = prefixSelectedLines('Alpha\nBeta', 0, 10, 'ol');
  assert.equal(ol.nextValue, '1. Alpha\n2. Beta');

  const block = insertBlockSnippet('Intro', 5, 5, '$$a^2 + b^2 = c^2$$');
  assert.equal(block.nextValue, 'Intro\n\n$$a^2 + b^2 = c^2$$');
  assert.equal(countWords('Consider $x^2 + 1$ carefully'), 3);
});
