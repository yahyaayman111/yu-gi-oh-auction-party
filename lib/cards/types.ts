export type CardTypeMode = 'monsters' | 'mixed' | 'spells_traps';

/**
 * Tag-based selector used by challenge templates to pick "planted" cards that
 * clearly relate to the hidden challenge.
 * A card matches when:
 *  - it has at least one tag from `anyTags` (if provided), AND
 *  - it has every tag from `allTags` (if provided).
 */
export interface CardSelector {
  anyTags?: string[];
  allTags?: string[];
}

export interface CardData {
  id: number;
  name: string;
  type: string;
  frameType: string;
  desc: string;
  race: string | null;
  attribute: string | null;
  atk: number | null;
  def: number | null;
  level: number | null;
  archetype: string | null;
  /** Public path of the locally hosted card image, e.g. "/cards/89631139.jpg". */
  image: string;
  /** Internal tags (auto + curated) used for challenge-aware card planting. */
  tags: string[];
}

export interface CardSnapshot {
  meta: {
    generatedAt: string;
    source: string;
    totalCards: number;
    note?: string;
  };
  cards: CardData[];
}

export function isMonsterCard(card: CardData): boolean {
  return card.frameType !== 'spell' && card.frameType !== 'trap';
}

export function cardMatchesMode(card: CardData, mode: CardTypeMode): boolean {
  if (mode === 'monsters') return isMonsterCard(card);
  if (mode === 'spells_traps') return !isMonsterCard(card);
  return true;
}

export function cardMatchesSelector(card: CardData, selector: CardSelector): boolean {
  const tags = new Set(card.tags);
  const any = selector.anyTags ?? [];
  const all = selector.allTags ?? [];
  if (any.length > 0 && !any.some((t) => tags.has(t))) return false;
  if (all.length > 0 && !all.every((t) => tags.has(t))) return false;
  return true;
}
