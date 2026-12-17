import { shuffle } from '@/lib/rng';
import type { CardData, CardSelector, CardTypeMode } from './types';
import { cardMatchesMode, cardMatchesSelector } from './types';

export interface LotSelection {
  /** Full ordered list of card ids to auction, one per lot (server-only). */
  lotOrder: number[];
  /** The planted card ids that clearly relate to the hidden challenge. */
  plantedCardIds: number[];
}

/**
 * Challenge-aware lot selection.
 *  - Filters the snapshot by the round's card-type mode.
 *  - Picks 1-2 "planted" cards that match the challenge's selector.
 *  - Fills the remaining lots randomly from the whole eligible pool (no duplicates).
 *  - Shuffles the final order so planted cards are not identifiable by position.
 */
export function selectLots(
  allCards: CardData[],
  mode: CardTypeMode,
  selector: CardSelector,
  totalLots: number,
  rng: () => number,
): LotSelection {
  const pool = allCards.filter((c) => cardMatchesMode(c, mode));
  if (pool.length < totalLots) {
    throw new Error(`Card pool (${pool.length}) is smaller than totalLots (${totalLots})`);
  }

  const matches = shuffle(
    pool.filter((c) => cardMatchesSelector(c, selector)),
    rng,
  );
  if (matches.length === 0) {
    throw new Error('No eligible cards match the challenge selector');
  }

  // 1 or 2 planted cards (randomized when at least 2 matches exist).
  const plantedTarget = matches.length >= 2 ? (rng() < 0.5 ? 1 : 2) : 1;
  const planted = matches.slice(0, Math.min(plantedTarget, totalLots));
  const plantedIds = new Set(planted.map((c) => c.id));

  const rest = shuffle(
    pool.filter((c) => !plantedIds.has(c.id)),
    rng,
  );
  const chosen = [...planted, ...rest.slice(0, totalLots - planted.length)];
  const lotOrder = shuffle(chosen, rng).map((c) => c.id);

  return { lotOrder, plantedCardIds: planted.map((c) => c.id) };
}
