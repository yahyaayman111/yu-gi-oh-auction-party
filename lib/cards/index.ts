import snapshot from '@/data/cards.json';
import type { CardData, CardSnapshot, CardTypeMode } from './types';
import { cardMatchesMode } from './types';

const data = snapshot as unknown as CardSnapshot;
const cards: CardData[] = data.cards;
const byId = new Map<number, CardData>(cards.map((c) => [c.id, c]));

/** All cards in the locally bundled snapshot (never fetched at runtime). */
export function getAllCards(): CardData[] {
  return [...cards];
}

export function getCardById(id: number): CardData {
  const card = byId.get(id);
  if (!card) throw new Error(`Unknown card id: ${id}`);
  return card;
}

/** Snapshot cards eligible for the given card-type mode. */
export function getPoolForMode(mode: CardTypeMode): CardData[] {
  return cards.filter((c) => cardMatchesMode(c, mode));
}

/** Kept for compatibility with older tests. The snapshot is now a static import. */
export function __resetCardCache(): void {}
