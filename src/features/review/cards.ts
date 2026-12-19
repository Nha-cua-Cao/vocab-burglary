import type { GrammarItem, VocabItem } from '../../data/types';
import { normalizeText } from '../home/filter';

export interface ReviewCard {
  unitId: string;
  item: VocabItem;
  /** Grammar points of the card's unit (the card's example references one of them). */
  grammar: GrammarItem[];
}

/** Keeps cards whose term or meaning contains every word of the query (case and diacritics ignored). */
export function filterCards(cards: readonly ReviewCard[], query: string): ReviewCard[] {
  const q = normalizeText(query);
  if (!q) return [...cards];
  const words = q.split(' ');
  return cards.filter(c => {
    const text = normalizeText(`${c.item.term} ${c.item.meaning}`);
    return words.every(w => text.includes(w));
  });
}

/** The unit chip selected first: the current unit when it is listed, otherwise the first unit, otherwise "all". */
export function initialSelection(unitIds: readonly string[], currentUnitId: string): string {
  return unitIds.includes(currentUnitId) ? currentUnitId : (unitIds[0] ?? 'all');
}
