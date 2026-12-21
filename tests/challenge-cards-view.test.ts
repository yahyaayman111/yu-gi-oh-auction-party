import { describe, expect, it } from 'vitest';
import { getAllCards, getCardById, getPoolForMode } from '@/lib/cards';
import { selectLots } from '@/lib/cards/select';
import { cardMatchesMode, cardMatchesSelector } from '@/lib/cards/types';
import { generateChallenge } from '@/lib/challenge/generator';
import { TEMPLATES } from '@/lib/challenge/templates';
import { mulberry32 } from '@/lib/rng';
import { LIMITS, type RoomState } from '@/lib/engine/types';
import { addPlayer, applyAction, createRoom } from '@/lib/engine/room';
import { toPublicView } from '@/lib/engine/view';

const MODES = ['monsters', 'mixed', 'spells_traps'] as const;

describe('card snapshot', () => {
  it('has enough unique cards for every mode', () => {
    const cards = getAllCards();
    expect(cards.length).toBeGreaterThanOrEqual(120);
    expect(new Set(cards.map((c) => c.id)).size).toBe(cards.length);
    for (const mode of MODES) {
      expect(getPoolForMode(mode).length).toBeGreaterThanOrEqual(30);
    }
  });

  it('resolves well known cards by id', () => {
    expect(getCardById(46986414).name).toBe('Dark Magician');
    expect(getCardById(89631139).name).toBe('Blue-Eyes White Dragon');
    expect(() => getCardById(999999999)).toThrow(/Unknown card id/);
  });

  it('selects unique in-mode lots and plants selector matches', () => {
    const cards = getAllCards();
    const rng = mulberry32(11);
    const sel = selectLots(cards, 'monsters', { anyTags: ['dragon'] }, 12, rng);
    expect(sel.lotOrder).toHaveLength(12);
    expect(new Set(sel.lotOrder).size).toBe(12);
    expect(sel.plantedCardIds.length).toBeGreaterThanOrEqual(1);
    for (const id of sel.lotOrder) {
      expect(cardMatchesMode(getCardById(id), 'monsters')).toBe(true);
    }
    for (const id of sel.plantedCardIds) {
      expect(cardMatchesSelector(getCardById(id), { anyTags: ['dragon'] })).toBe(true);
      expect(sel.lotOrder).toContain(id);
    }
  });
});

describe('challenge generator', () => {
  it('keeps at least two words hidden and hints on even lots for every mode', () => {
    const cards = getAllCards();
    for (const mode of MODES) {
      for (let seed = 1; seed <= 6; seed++) {
        const rng = mulberry32(seed * 100);
        const gen = generateChallenge({ cards, mode, totalLots: 8, recentTemplateIds: [], rng });
        expect(gen.words.length).toBeGreaterThanOrEqual(8);
        expect(gen.words.join(' ')).toBe(gen.text);
        expect(gen.initialRevealed).toEqual([0]);
        expect(gen.words[0]).toBeTruthy();
        const totalRevealed = gen.initialRevealed.length + gen.hintPlan.length;
        expect(totalRevealed).toBeLessThanOrEqual(gen.words.length - LIMITS.reservedHiddenWords);
        for (const [i, hint] of gen.hintPlan.entries()) {
          expect(hint.afterLot).toBe((i + 1) * 2);
          const word = gen.words[hint.wordIndex]!;
          expect(word.length).toBeGreaterThan(0);
        }
        const plantedPool = cards.filter(
          (c) => cardMatchesMode(c, mode) && cardMatchesSelector(c, gen.selector),
        );
        expect(plantedPool.length).toBeGreaterThan(0);
      }
    }
  });

  it('avoids recently used templates when alternatives exist', () => {
    const cards = getAllCards();
    const recent = TEMPLATES.slice(0, 20).map((t) => t.id);
    for (let seed = 1; seed <= 10; seed++) {
      const rng = mulberry32(seed);
      const gen = generateChallenge({ cards, mode: 'mixed', totalLots: 8, recentTemplateIds: recent, rng });
      expect(recent).not.toContain(gen.templateId);
    }
  });
});

function startedState(): RoomState {
  let state = createRoom({ code: 'LEAK1', hostPlayerId: 'h1', hostName: 'Host', hostTokenHash: 'x', now: 1 });
  state = addPlayer(state, { playerId: 'p2', name: 'Guest', team: 'B', tokenHash: 'y', now: 2 });
  const rng = mulberry32(99);
  const cards = getAllCards();
  const gen = generateChallenge({ cards, mode: 'mixed', totalLots: 8, recentTemplateIds: [], rng });
  const sel = selectLots(cards, 'mixed', gen.selector, 8, rng);
  return applyAction(state, {
    type: 'startRound',
    playerId: 'h1',
    secret: {
      templateId: gen.templateId, style: gen.style, text: gen.text, words: gen.words,
      initialRevealed: gen.initialRevealed, hintPlan: gen.hintPlan,
      revealedIndices: [...gen.initialRevealed], plantedCardIds: sel.plantedCardIds,
    },
    lotOrder: sel.lotOrder,
    now: 3,
  });
}

describe('public view bids and round count', () => {
  it('exposes recent bids with names and amounts, and tracks rounds started', () => {
    let state = startedState();
    expect(state.roundCount ?? 0).toBeGreaterThanOrEqual(0);
    state = applyAction(state, { type: 'placeBid', playerId: 'h1', increment: 2, now: 5 });
    state = applyAction(state, { type: 'placeBid', playerId: 'p2', increment: 1, now: 6 });
    const view = toPublicView(state, 'h1', getCardById, 7);
    expect(view.roundCount).toBe(1);
    expect(view.round?.lot?.bids).toEqual([
      { team: 'A', playerName: 'Host', amount: 2, increment: 2 },
      { team: 'B', playerName: 'Guest', amount: 3, increment: 1 },
    ]);
    expect(view.round?.lot?.currentBid).toBe(3);
  });
});

describe('public view hidden information', () => {
  it('never leaks the full challenge, hidden words or future lots before the reveal', () => {
    const state = startedState();
    const secret = state.round!.secret;
    const view = toPublicView(state, 'h1', getCardById, 4);
    const json = JSON.stringify(view);

    expect(json).not.toContain(secret.text);
    expect(view.round?.plantedCardIds).toBeNull();
    expect(view.round?.challenge.fullText).toBeNull();

    const revealed = new Set(secret.revealedIndices);
    const hiddenWords = secret.words.filter((_, i) => !revealed.has(i));
    for (const word of hiddenWords) {
      // A hidden word may coincidentally appear inside a revealed word or a
      // card name; check whole-token absence in the challenge tokens instead.
      const inTokens = view.round!.challenge.tokens.some((t) => t.text === word);
      expect(inTokens).toBe(false);
    }
    expect(view.round!.challenge.tokens.filter((t) => t.text === null).length).toBeGreaterThanOrEqual(2);
    expect(view.round!.challenge.tokens[0]?.text).toBe(secret.words[0]);
    expect(view.round!.challenge.revealedCount).toBe(1);

    const futureIds = state.round!.lotOrder.slice(1);
    for (const id of futureIds) {
      expect(json).not.toContain(`"id":${id}`);
    }
    for (const id of secret.plantedCardIds) {
      if (!state.round!.lotOrder.slice(0, state.round!.lotIndex + 1).includes(id) && id !== state.round!.currentLot?.cardId) {
        expect(json).not.toContain(`"id":${id}`);
      }
    }
  });

  it('shows the full challenge and planted cards only after the reveal', () => {
    let state = startedState();
    const host = 'h1';
    const guest = 'p2';
    const play = (s: RoomState, by: string | null) => {
      let next = s;
      if (by) next = applyAction(next, { type: 'placeBid', playerId: by, increment: 1, now: 10 });
      next = applyAction(next, { type: 'closeBidding', playerId: host, now: 11 });
      return applyAction(next, { type: 'continueAfterLot', playerId: host, now: 12 });
    };
    for (let i = 0; i < 4; i++) state = play(state, i % 2 === 0 ? host : guest);
    expect(state.phase).toBe('trade_1');
    state = applyAction(state, { type: 'closeTradeWindow', playerId: host, now: 13 });
    for (let i = 0; i < 4; i++) state = play(state, i % 2 === 0 ? host : guest);
    expect(state.phase).toBe('trade_2');
    state = applyAction(state, { type: 'closeTradeWindow', playerId: host, now: 14 });
    expect(state.phase).toBe('revealed');

    const view = toPublicView(state, guest, getCardById, 15);
    expect(view.round?.challenge.fullText).toBe(state.round!.secret.text);
    expect(view.round?.plantedCardIds).toEqual(state.round!.secret.plantedCardIds);
    expect(view.round?.challenge.tokens.every((t) => t.text !== null)).toBe(true);
  });
});
