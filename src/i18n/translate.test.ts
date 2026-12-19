import { describe, expect, it } from 'vitest';
import { createT, interpolate } from './translate';

describe('interpolate', () => {
  it('replaces {name} placeholders, including repeats and numbers', () => {
    expect(interpolate('Làm lại (còn {count} lần)', { count: 2 })).toBe('Làm lại (còn 2 lần)');
    expect(interpolate('{a} + {a} = {b}', { a: 1, b: 2 })).toBe('1 + 1 = 2');
  });

  it('leaves unknown placeholders and missing params untouched', () => {
    expect(interpolate('Hi {name}', {})).toBe('Hi {name}');
    expect(interpolate('Hi {name}')).toBe('Hi {name}');
  });

  it('does not treat replacement values as patterns', () => {
    expect(interpolate('{x}', { x: '$& {y}' })).toBe('$& {y}');
  });
});

describe('createT fallback chain', () => {
  const t = createT({ 'a.one': 'primary {n}' }, { 'a.one': 'fallback', 'a.two': 'only default' });

  it('prefers the locale, then the default locale, then the key', () => {
    expect(t('a.one', { n: 7 })).toBe('primary 7');
    expect(t('a.two')).toBe('only default');
    expect(t('a.missing')).toBe('a.missing');
  });

  it('works with no strings at all', () => {
    expect(createT(null, null)('x.y', { n: 1 })).toBe('x.y');
  });
});
