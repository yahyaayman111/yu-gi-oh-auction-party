import fs from 'node:fs';
import path from 'node:path';
import type { CardData, CardSnapshot, CardTypeMode } from './types';
import { cardMatchesMode } from './types';

let cached: { cards: CardData[]; byId: Map<number, CardData> } | null = null;

function load() {
  if (!cached) {
    const file = path.join(process.cwd(), 'data', 'cards.json');
    const snapshot = JSON.parse(fs.readFileSync(file, 'utf8')) as CardSnapshot;
    cached = {
      cards: snapshot.cards,
      byId: new Map(snapshot.cards.map((c) => [c.id, c])),
    };
  }
  return cached;
}

/** All cards in the locally bundled snapshot (never fetched at runtime). */
export function getAllCards(): CardData[] {
  return load().cards;
}

export function getCardById(id: number): CardData {
  const card = load().byId.get(id);
  if (!card) throw new Error(`Unknown card id: ${id}`);
  return card;
}

/** Snapshot cards eligible for the given card-type mode. */
export function getPoolForMode(mode: CardTypeMode): CardData[] {
  return load().cards.filter((c) => cardMatchesMode(c, mode));
}

/** Test-only helper to drop the in-memory cache after rebuilding the snapshot. */
export function __resetCardCache(): void {
  cached = null;
}
