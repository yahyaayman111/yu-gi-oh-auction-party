import type { CardData, CardSelector, CardTypeMode } from '@/lib/cards/types';
import { cardMatchesMode, cardMatchesSelector } from '@/lib/cards/types';
import { LIMITS } from '@/lib/engine/types';
import type { ChallengeStyle } from '@/lib/engine/types';
import { pickOne, shuffle } from '@/lib/rng';
import { TEMPLATES, type ChallengeTemplate } from './templates';

export interface GeneratedChallenge {
  templateId: string;
  style: ChallengeStyle;
  text: string;
  words: string[];
  initialRevealed: number[];
  hintPlan: { afterLot: number; wordIndex: number }[];
  selector: CardSelector;
}

const STOPWORDS = new Set([
  'a', 'an', 'the', 'and', 'or', 'to', 'of', 'in', 'on', 'for', 'with', 'at', 'by',
  'your', 'you', 'every', 'one', 'all', 'who', 'while', 'before', 'using', 'into',
]);

function isContentWord(word: string): boolean {
  const clean = word.toLowerCase().replace(/[^a-z0-9']/g, '');
  return clean.length >= 3 && !STOPWORDS.has(clean);
}

function countMatches(cards: CardData[], mode: CardTypeMode, selector: CardSelector): number {
  return cards.filter((c) => cardMatchesMode(c, mode) && cardMatchesSelector(c, selector)).length;
}

function eligibleTemplates(
  cards: CardData[],
  mode: CardTypeMode,
  recentTemplateIds: string[],
): ChallengeTemplate[] {
  const base = TEMPLATES.filter((t) => {
    if (t.modes && !t.modes.includes(mode)) return false;
    return countMatches(cards, mode, t.selector) > 0;
  });
  const fresh = base.filter((t) => !recentTemplateIds.includes(t.id));
  return fresh.length > 0 ? fresh : base;
}

function fillTemplate(template: ChallengeTemplate, rng: () => number): string {
  let text = template.text;
  for (const [slot, options] of Object.entries(template.slots)) {
    const value = pickOne(options, rng);
    text = text.replaceAll(`{${slot}}`, value);
  }
  return text.replace(/\s+/g, ' ').trim();
}

/**
 * Picks a template that was not used recently, fills its slots and builds the
 * hint plan: 1 to 2 content words up front, then one more word after every
 * two finished lots. At least LIMITS.reservedHiddenWords words always stay
 * hidden until the final reveal.
 */
export function generateChallenge(input: {
  cards: CardData[];
  mode: CardTypeMode;
  totalLots: number;
  recentTemplateIds: string[];
  rng: () => number;
}): GeneratedChallenge {
  const { cards, mode, totalLots, recentTemplateIds, rng } = input;
  const pool = eligibleTemplates(cards, mode, recentTemplateIds);
  if (pool.length === 0) {
    throw new Error(`No challenge templates fit mode ${mode} with the current card pool`);
  }
  const template = pickOne(pool, rng);
  const text = fillTemplate(template, rng);
  const words = text.split(' ').filter(Boolean);
  if (words.length < 5) throw new Error('Generated challenge is too short');

  const contentIndices = words
    .map((w, i) => (isContentWord(w) ? i : -1))
    .filter((i) => i >= 0);

  let initialCount = rng() < 0.5 ? 1 : 2;
  initialCount = Math.min(initialCount, Math.max(1, contentIndices.length));
  const maxRevealed = Math.max(0, words.length - LIMITS.reservedHiddenWords);
  initialCount = Math.min(initialCount, maxRevealed >= 1 ? maxRevealed : 0);
  if (initialCount < 1) throw new Error('Generated challenge has no room for hints');

  const shuffledContent = shuffle(contentIndices, rng);
  const initialRevealed = shuffledContent.slice(0, initialCount).sort((a, b) => a - b);
  const initialSet = new Set(initialRevealed);

  const remainingByPosition = contentIndices.filter((i) => !initialSet.has(i));
  const hintSlots = Math.floor(totalLots / 2);
  const hintCount = Math.min(hintSlots, Math.max(0, maxRevealed - initialCount), remainingByPosition.length);
  const hintPlan = remainingByPosition
    .slice(0, hintCount)
    .map((wordIndex, i) => ({ afterLot: (i + 1) * 2, wordIndex }));

  return {
    templateId: template.id,
    style: template.style,
    text,
    words,
    initialRevealed,
    hintPlan,
    selector: template.selector,
  };
}
