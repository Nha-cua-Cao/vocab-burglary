import { Fragment, type ReactNode } from 'react';
import s from './markup-render.module.css';

export interface InlineNode {
  type: 'text' | 'bold' | 'italic';
  text: string;
}

export type Block = { type: 'paragraph'; lines: InlineNode[][] } | { type: 'list'; items: InlineNode[][] };

const INLINE_RE = /\*\*(.+?)\*\*|\*(.+?)\*/g;

/** Parses `**bold**` and `*italic*` (no nesting). */
export function parseInline(src: string): InlineNode[] {
  const out: InlineNode[] = [];
  let last = 0;
  for (const m of src.matchAll(INLINE_RE)) {
    const index = m.index ?? 0;
    if (index > last) out.push({ type: 'text', text: src.slice(last, index) });
    if (m[1] !== undefined) out.push({ type: 'bold', text: m[1] });
    else out.push({ type: 'italic', text: m[2] ?? '' });
    last = index + m[0].length;
  }
  if (last < src.length) out.push({ type: 'text', text: src.slice(last) });
  return out;
}

/**
 * Parses the richText subset: paragraphs (blank-line separated), single newlines as line breaks,
 * and `- ` bullet lists.
 */
export function parseMiniMarkdown(src: string): Block[] {
  const blocks: Block[] = [];
  let para: InlineNode[][] | null = null;
  let list: InlineNode[][] | null = null;
  const flush = () => {
    if (para) blocks.push({ type: 'paragraph', lines: para });
    if (list) blocks.push({ type: 'list', items: list });
    para = null;
    list = null;
  };
  for (const raw of src.replace(/\r\n?/g, '\n').split('\n')) {
    const line = raw.trimEnd();
    if (!line.trim()) {
      flush();
      continue;
    }
    const bullet = /^\s*-\s+(.*)$/.exec(line);
    if (bullet) {
      if (para) {
        blocks.push({ type: 'paragraph', lines: para });
        para = null;
      }
      (list ??= []).push(parseInline(bullet[1] ?? ''));
    } else {
      if (list) {
        blocks.push({ type: 'list', items: list });
        list = null;
      }
      (para ??= []).push(parseInline(line.trim()));
    }
  }
  flush();
  return blocks;
}

function renderInline(nodes: InlineNode[]): ReactNode {
  return nodes.map((n, i) =>
    n.type === 'bold' ? (
      <strong key={i}>{n.text}</strong>
    ) : n.type === 'italic' ? (
      <em key={i}>{n.text}</em>
    ) : (
      <Fragment key={i}>{n.text}</Fragment>
    ),
  );
}

/** Renders `richText` fields safely: only React elements are produced, never raw HTML. */
export function MiniMarkdown({ text }: { text: string }) {
  return (
    <div className={s.md}>
      {parseMiniMarkdown(text).map((b, i) =>
        b.type === 'list' ? (
          <ul key={i} className={s.list}>
            {b.items.map((item, j) => (
              <li key={j}>{renderInline(item)}</li>
            ))}
          </ul>
        ) : (
          <p key={i} className={s.para}>
            {b.lines.map((line, j) => (
              <Fragment key={j}>
                {j > 0 && <br />}
                {renderInline(line)}
              </Fragment>
            ))}
          </p>
        ),
      )}
    </div>
  );
}
