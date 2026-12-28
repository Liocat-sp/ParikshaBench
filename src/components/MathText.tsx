import React from 'react';
import katex from 'katex';
import {
  hasBlockSyntax,
  parseBlocks,
  parseInline,
  type InlineNode,
} from '../utils/richText';

interface MathTextProps {
  text: string;
  className?: string;
}

function renderKatex(tex: string, displayMode: boolean, key: React.Key): React.ReactNode {
  try {
    const html = katex.renderToString(tex, {
      displayMode,
      throwOnError: false,
      strict: false,
      trust: false,
    });
    return displayMode ? (
      <span
        key={key}
        className="block my-2 overflow-x-auto"
        dangerouslySetInnerHTML={{ __html: html }}
      />
    ) : (
      <span key={key} dangerouslySetInnerHTML={{ __html: html }} />
    );
  } catch {
    return (
      <code key={key} className="font-mono text-xs bg-[#EEF1F5] px-1 py-0.5 rounded">
        {tex}
      </code>
    );
  }
}

function renderInlineNodes(nodes: InlineNode[]): React.ReactNode[] {
  return nodes.map((node, idx) => {
    switch (node.kind) {
      case 'text':
        return <React.Fragment key={idx}>{node.content}</React.Fragment>;
      case 'inlineMath':
        return renderKatex(node.content, false, idx);
      case 'displayMath':
        return renderKatex(node.content, true, idx);
      case 'bold':
        return (
          <strong key={idx} className="font-semibold text-[#0F172A]">
            {renderInlineNodes(node.children)}
          </strong>
        );
      case 'italic':
        return (
          <em key={idx} className="italic">
            {renderInlineNodes(node.children)}
          </em>
        );
      case 'underline':
        return (
          <span key={idx} className="underline decoration-[#64748B] underline-offset-2">
            {renderInlineNodes(node.children)}
          </span>
        );
      case 'sup':
        return (
          <sup key={idx} className="text-[0.75em] leading-none">
            {node.content}
          </sup>
        );
      case 'sub':
        return (
          <sub key={idx} className="text-[0.75em] leading-none">
            {node.content}
          </sub>
        );
      case 'code':
        return (
          <code
            key={idx}
            className="font-mono text-[0.9em] bg-[#EEF1F5] text-[#1E293B] px-1 py-0.5 rounded"
          >
            {node.content}
          </code>
        );
      case 'break':
        return <br key={idx} />;
    }
  });
}

export const MathText: React.FC<MathTextProps> = ({ text, className = '' }) => {
  const isBlock = React.useMemo(() => hasBlockSyntax(text), [text]);
  const blocks = React.useMemo(() => (isBlock ? parseBlocks(text) : []), [isBlock, text]);
  const inline = React.useMemo(() => (!isBlock ? parseInline(text) : []), [isBlock, text]);

  if (!isBlock) {
    return <span className={className}>{renderInlineNodes(inline)}</span>;
  }

  return (
    <span className={`block space-y-2 ${className}`}>
      {blocks.map((block, idx) => {
        switch (block.kind) {
          case 'paragraph':
            return (
              <span key={idx} className="block leading-relaxed">
                {renderInlineNodes(block.children)}
              </span>
            );
          case 'displayMath':
            return renderKatex(block.content, true, idx);
          case 'blockquote':
            return (
              <span
                key={idx}
                className="block rounded-lg bg-[#F8FAFC] border border-[#CBD5E1] px-3 py-2 text-[0.95em] space-y-1"
              >
                {block.lines.map((line, lIdx) => (
                  <span key={lIdx} className="block">
                    {renderInlineNodes(line)}
                  </span>
                ))}
              </span>
            );
          case 'ul':
            return (
              <ul key={idx} className="list-disc pl-5 space-y-1">
                {block.items.map((item, iIdx) => (
                  <li key={iIdx}>{renderInlineNodes(item)}</li>
                ))}
              </ul>
            );
          case 'ol':
            return (
              <ol key={idx} className="list-decimal pl-5 space-y-1">
                {block.items.map((item, iIdx) => (
                  <li key={iIdx}>{renderInlineNodes(item)}</li>
                ))}
              </ol>
            );
          case 'table':
            return (
              <span key={idx} className="block overflow-x-auto my-1.5">
                <table className="w-full text-xs border-collapse border border-[#CBD5E1] bg-white rounded-md">
                  <thead>
                    <tr className="bg-[#F1F5F9]">
                      {block.headers.map((cell, cIdx) => (
                        <th
                          key={cIdx}
                          className="border border-[#CBD5E1] px-2.5 py-1.5 text-left font-semibold text-[#142033]"
                        >
                          {renderInlineNodes(cell)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {block.rows.map((row, rIdx) => (
                      <tr key={rIdx} className="even:bg-[#FAFBFC]">
                        {row.map((cell, cIdx) => (
                          <td
                            key={cIdx}
                            className="border border-[#CBD5E1] px-2.5 py-1.5 text-[#334155]"
                          >
                            {renderInlineNodes(cell)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </span>
            );
        }
      })}
    </span>
  );
};
