import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { I18nContext } from '../i18n/context';
import { createT } from '../i18n/translate';
import { MarkupText, type MarkupTextProps } from './markup-render';
import { parseMiniMarkdown, parseInline, MiniMarkdown } from './mini-markdown';

const FLASH = 'I [[g|used to|use]] [[w|commute|commute]] by motorbike.';
const SCRIPT = 'He said he would [[b|wind down|unwind]] after the [[a:note-1|big launch]].';

const render = (props: MarkupTextProps) =>
  renderToStaticMarkup(
    <I18nContext.Provider
      value={{ locale: 'vi', t: createT({ 'listening.blank': 'Chỗ trống {n}' }, null), setLocale: () => undefined, supportedLocales: [] }}
    >
      <MarkupText {...props} />
    </I18nContext.Provider>,
  );

describe('MarkupText', () => {
  it('flashcard: highlights w and g, everything else plain', () => {
    const html = render({ text: FLASH, mode: 'flashcard' });
    expect(html).toContain('data-mk="w">commute</span>');
    expect(html).toContain('data-mk="g">used to</span>');
    expect(html).not.toContain('[[');
    const dict = render({ text: SCRIPT, mode: 'flashcard' });
    expect(dict).toContain('wind down');
    expect(dict).not.toContain('<input');
    expect(dict).not.toContain('<button');
  });

  it('plain: no wrappers at all', () => {
    expect(render({ text: FLASH, mode: 'plain' })).toBe('I used to commute by motorbike.');
  });

  it('dictation: blanks become labelled inputs, annotations stay plain', () => {
    const html = render({ text: SCRIPT, mode: 'dictation', blanks: { values: ['wind'], onChange: vi.fn() } });
    expect(html).toContain('<input');
    expect(html).toContain('aria-label="Chỗ trống 1"');
    expect(html).toContain('value="wind"');
    expect(html).toContain('autoComplete="off"'.toLowerCase());
    expect(html).toContain('spellcheck="false"');
    expect(html).toContain('big launch');
    expect(html).not.toContain('<button');
    expect(html).not.toContain('wind down</span>');
  });

  it('dictation: blank numbering honours the offset and width is at least 6ch', () => {
    const html = render({ text: '[[b|go]] home', mode: 'dictation', blanks: { offset: 2, values: [], onChange: vi.fn() } });
    expect(html).toContain('Chỗ trống 3');
    expect(html).toContain('width:6ch');
  });

  it('dictation: result state shows correct/incorrect and the answer', () => {
    const html = render({
      text: SCRIPT,
      mode: 'dictation',
      blanks: { values: ['wind'], onChange: vi.fn(), results: [{ correct: false }] },
    });
    expect(html).toContain('data-correct="false"');
    expect(html).toContain('aria-invalid="true"');
    expect(html).toContain('data-mk="answer">wind down</span>');
    expect(html).toContain('disabled');
  });

  it('annotated: a becomes a button carrying the annotation id, b stays plain', () => {
    const html = render({ text: SCRIPT, mode: 'annotated', onAnnotationClick: vi.fn() });
    expect(html).toContain('<button type="button"');
    expect(html).toContain('data-annotation-id="note-1"');
    expect(html).toContain('>big launch</button>');
    expect(html).toContain('wind down');
    expect(html).not.toContain('<input');
  });

  it('never injects HTML from content', () => {
    const html = render({ text: '[[w|<img src=x onerror=alert(1)>|x]]', mode: 'flashcard' });
    expect(html).not.toContain('<img');
    expect(html).toContain('&lt;img');
  });
});

describe('MiniMarkdown', () => {
  it('parses inline bold and italic', () => {
    expect(parseInline('a **b** *c* d')).toEqual([
      { type: 'text', text: 'a ' },
      { type: 'bold', text: 'b' },
      { type: 'text', text: ' ' },
      { type: 'italic', text: 'c' },
      { type: 'text', text: ' d' },
    ]);
  });

  it('parses paragraphs, line breaks and lists', () => {
    const blocks = parseMiniMarkdown('Line one\nLine two\n\n- a\n- **b**\nafter');
    expect(blocks.map(b => b.type)).toEqual(['paragraph', 'list', 'paragraph']);
    expect(blocks[1]).toMatchObject({ items: [[{ text: 'a' }], [{ type: 'bold', text: 'b' }]] });
  });

  it('renders safe HTML only', () => {
    const html = renderToStaticMarkup(<MiniMarkdown text={'**x** <script>alert(1)</script>\n- item'} />);
    expect(html).toContain('<strong>x</strong>');
    expect(html).toContain('&lt;script&gt;');
    expect(html).not.toContain('<script>');
    expect(html).toContain('<li>item</li>');
    expect(html).toContain('<br');
  });
});
