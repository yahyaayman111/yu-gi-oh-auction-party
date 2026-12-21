import { describe, expect, it } from 'vitest';
import { getAllCards } from '@/lib/cards';
import { selectLots } from '@/lib/cards/select';
import { generateChallenge } from '@/lib/challenge/generator';
import { mulberry32 } from '@/lib/rng';
import { GameError, type RoomState } from '@/lib/engine/types';
import { addPlayer, applyAction, createRoom } from '@/lib/engine/room';

const HOST = 'host-1';
const GUEST = 'guest-1';
let tick = 1000;
const now = () => (tick += 10);

function freshRoom(): RoomState {
  return createRoom({
    code: 'ABC12',
    hostPlayerId: HOST,
    hostName: 'Host',
    hostTokenHash: 'hash-host',
    now: now(),
  });
}

function startedRoom(mode: 'monsters' | 'mixed' | 'spells_traps' = 'mixed'): RoomState {
  let state = freshRoom();
  state = addPlayer(state, { playerId: GUEST, name: 'Guest', team: 'B', tokenHash: 'hash-guest', now: now() });
  state = applyAction(state, {
    type: 'updateSettings',
    playerId: HOST,
    settings: { totalLots: 8, startingBudget: 50, cardTypeMode: mode },
  });
  const rng = mulberry32(42);
  const cards = getAllCards();
  const gen = generateChallenge({ cards, mode, totalLots: 8, recentTemplateIds: [], rng });
  const sel = selectLots(cards, mode, gen.selector, 8, rng);
  return applyAction(state, {
    type: 'startRound',
    playerId: HOST,
    secret: {
      templateId: gen.templateId,
      style: gen.style,
      text: gen.text,
      words: gen.words,
      initialRevealed: gen.initialRevealed,
      hintPlan: gen.hintPlan,
      revealedIndices: [...gen.initialRevealed],
      plantedCardIds: sel.plantedCardIds,
    },
    lotOrder: sel.lotOrder,
    now: now(),
  });
}

function bidAndClose(state: RoomState, byTeam: 'A' | 'B' | null, inc: 1 | 2 | 5 = 1): RoomState {
  let next = state;
  if (byTeam) {
    next = applyAction(next, {
      type: 'placeBid',
      playerId: byTeam === 'A' ? HOST : GUEST,
      increment: inc,
      now: now(),
    });
  }
  next = applyAction(next, { type: 'closeBidding', playerId: HOST, now: now() });
  return next;
}

function playLots(state: RoomState, count: number): RoomState {
  let next = state;
  for (let i = 0; i < count; i++) {
    next = bidAndClose(next, i % 2 === 0 ? 'A' : 'B');
    if (next.phase === 'lot_result') {
      next = applyAction(next, { type: 'continueAfterLot', playerId: HOST, now: now() });
    }
  }
  return next;
}

describe('room creation and joining', () => {
  it('seats the host on Team A in the lobby', () => {
    const state = freshRoom();
    expect(state.phase).toBe('lobby');
    expect(state.players[HOST]).toMatchObject({ team: 'A', isHost: true });
    expect(state.teams.A.budget).toBe(50);
  });

  it('rejects empty and overlong names', () => {
    const state = freshRoom();
    expect(() =>
      addPlayer(state, { playerId: 'x', name: '   ', team: 'B', tokenHash: 'h', now: 1 }),
    ).toThrow(GameError);
    expect(() =>
      addPlayer(state, { playerId: 'x', name: 'a'.repeat(21), team: 'B', tokenHash: 'h', now: 1 }),
    ).toThrow(/20 characters/);
  });

  it('locks seats once the round starts', () => {
    const state = startedRoom();
    expect(() =>
      addPlayer(state, { playerId: 'late', name: 'Late', team: 'B', tokenHash: 'h', now: now() }),
    ).toThrow(/already started/);
  });
});

describe('settings', () => {
  it('lets only the host change settings, inside valid ranges', () => {
    let state = freshRoom();
    state = addPlayer(state, { playerId: GUEST, name: 'Guest', team: 'B', tokenHash: 'h', now: now() });
    expect(() =>
      applyAction(state, { type: 'updateSettings', playerId: GUEST, settings: { totalLots: 6 } }),
    ).toThrow(/Only the host/);
    expect(() =>
      applyAction(state, { type: 'updateSettings', playerId: HOST, settings: { totalLots: 99 } }),
    ).toThrow(/between 6 and 12/);
    const next = applyAction(state, {
      type: 'updateSettings',
      playerId: HOST,
      settings: { teamAName: 'Blue Corner', totalLots: 6, startingBudget: 30 },
    });
    expect(next.settings.teamAName).toBe('Blue Corner');
    expect(next.settings.totalLots).toBe(6);
    expect(next.teams.A.budget).toBe(30);
  });

  it('refuses to start without a player on each team', () => {
    const state = freshRoom();
    const rng = mulberry32(7);
    const cards = getAllCards();
    const gen = generateChallenge({ cards, mode: 'mixed', totalLots: 8, recentTemplateIds: [], rng });
    const sel = selectLots(cards, 'mixed', gen.selector, 8, rng);
    expect(() =>
      applyAction(state, {
        type: 'startRound',
        playerId: HOST,
        secret: {
          templateId: gen.templateId, style: gen.style, text: gen.text, words: gen.words,
          initialRevealed: gen.initialRevealed, hintPlan: gen.hintPlan,
          revealedIndices: [], plantedCardIds: sel.plantedCardIds,
        },
        lotOrder: sel.lotOrder,
        now: now(),
      }),
    ).toThrow(/Both teams/);
  });
});

describe('bidding', () => {
  it('opens lot 1 with budgets reset and a clean round state', () => {
    const state = startedRoom();
    expect(state.phase).toBe('lot_open');
    expect(state.round?.currentLot?.currentBid).toBe(0);
    expect(state.round?.midTradeAt).toBe(4);
    expect(state.round?.secret.revealedIndices).toEqual(state.round?.secret.initialRevealed);
    expect(state.version).toBe(0);
  });

  it('rejects outbidding yourself and bids over budget', () => {
    let state = startedRoom();
    state = applyAction(state, { type: 'placeBid', playerId: HOST, increment: 5, now: now() });
    expect(() =>
      applyAction(state, { type: 'placeBid', playerId: HOST, increment: 1, now: now() }),
    ).toThrow(/already holds/);
    expect(() =>
      applyAction(state, { type: 'placeBid', playerId: GUEST, increment: 5, now: now() }),
    ).not.toThrow();
    // Burn Team B budget close to the edge, then a raise past the remainder must fail.
    let broke = startedRoom();
    broke = applyAction(broke, { type: 'placeBid', playerId: GUEST, increment: 5, now: now() });
    broke = applyAction(broke, { type: 'closeBidding', playerId: HOST, now: now() });
    broke = applyAction(broke, { type: 'continueAfterLot', playerId: HOST, now: now() });
    for (let i = 0; i < 3; i++) {
      broke = applyAction(broke, { type: 'placeBid', playerId: GUEST, increment: 5, now: now() });
      broke = applyAction(broke, { type: 'placeBid', playerId: HOST, increment: 1, now: now() });
      broke = applyAction(broke, { type: 'placeBid', playerId: GUEST, increment: 5, now: now() });
      broke = applyAction(broke, { type: 'placeBid', playerId: HOST, increment: 1, now: now() });
    }
    expect(broke.teams.B.budget).toBe(45);
    expect(broke.round!.currentLot!.currentBid).toBe(36);
    broke = applyAction(broke, { type: 'placeBid', playerId: GUEST, increment: 5, now: now() });
    broke = applyAction(broke, { type: 'placeBid', playerId: HOST, increment: 5, now: now() });
    expect(() =>
      applyAction(broke, { type: 'placeBid', playerId: GUEST, increment: 1, now: now() }),
    ).toThrow(/only has \$45 left/);
  });

  it('pays the winner once and conserves money and cards', () => {
    let state = startedRoom();
    const firstCard = state.round!.currentLot!.cardId;
    state = bidAndClose(state, 'B', 2);
    expect(state.phase).toBe('lot_result');
    expect(state.teams.B.budget).toBe(48);
    expect(state.teams.B.cardIds).toContain(firstCard);
    expect(state.round!.auctionHistory[0]).toMatchObject({
      lotNumber: 1,
      result: { winnerTeam: 'B', price: 2, discarded: false },
    });
  });

  it('discards a lot with no bids and reveals a hint word after lot 2', () => {
    let state = startedRoom();
    const before = state.round!.secret.revealedIndices.length;
    state = bidAndClose(state, null);
    expect(state.round!.auctionHistory[0]!.result.discarded).toBe(true);
    state = applyAction(state, { type: 'continueAfterLot', playerId: HOST, now: now() });
    state = bidAndClose(state, null);
    expect(state.round!.secret.revealedIndices.length).toBeGreaterThan(before);
    expect(state.round!.auctionHistory[1]!.hintRevealedWordIndex).not.toBeNull();
  });

  it('does not mutate the input state', () => {
    const state = startedRoom();
    const snapshot = JSON.stringify(state);
    applyAction(state, { type: 'placeBid', playerId: HOST, increment: 1, now: now() });
    expect(JSON.stringify(state)).toBe(snapshot);
  });

  it('lets only the host close bidding', () => {
    const state = startedRoom();
    expect(() =>
      applyAction(state, { type: 'closeBidding', playerId: GUEST, now: now() }),
    ).toThrow(/Only the host/);
  });
});

describe('trades and the full round', () => {
  it('opens trade window 1 at the halfway lot and moves cards plus cash on accept', () => {
    let state = playLots(startedRoom(), 4);
    expect(state.phase).toBe('trade_1');
    const totalCashBefore = state.teams.A.budget + state.teams.B.budget;
    const aCard = state.teams.A.cardIds[0]!;
    const bCard = state.teams.B.cardIds[0]!;

    state = applyAction(state, {
      type: 'proposeOffer', playerId: HOST,
      giveCardIds: [aCard], giveCash: 3, requestCardIds: [bCard], now: now(),
    });
    expect(state.round!.offers).toHaveLength(1);

    expect(() =>
      applyAction(state, { type: 'acceptOffer', playerId: HOST, offerId: state.round!.offers[0]!.id, now: now() }),
    ).toThrow(/cannot accept its own/);

    state = applyAction(state, { type: 'acceptOffer', playerId: GUEST, offerId: state.round!.offers[0]!.id, now: now() });
    expect(state.teams.B.cardIds).toContain(aCard);
    expect(state.teams.A.cardIds).toContain(bCard);
    expect(state.teams.A.budget + state.teams.B.budget).toBe(totalCashBefore);
    expect(state.round!.offers).toHaveLength(0);
    expect(state.round!.tradeHistory).toHaveLength(1);
    expect(state.round!.tradeHistory[0]).toMatchObject({ window: 1, giveCash: 3 });
  });

  it('supports withdraw and decline, and rejects cash in the final window', () => {
    let state = playLots(startedRoom(), 4);
    const aCard = state.teams.A.cardIds[0]!;
    const bCard = state.teams.B.cardIds[0]!;
    state = applyAction(state, {
      type: 'proposeOffer', playerId: HOST,
      giveCardIds: [aCard], giveCash: 1, requestCardIds: [bCard], now: now(),
    });
    state = applyAction(state, { type: 'declineOffer', playerId: GUEST, now: now() });
    expect(state.round!.offers).toHaveLength(0);

    state = applyAction(state, {
      type: 'proposeOffer', playerId: HOST,
      giveCardIds: [aCard], giveCash: 1, requestCardIds: [bCard], now: now(),
    });
    state = applyAction(state, { type: 'withdrawOffer', playerId: HOST, now: now() });
    expect(state.round!.offers).toHaveLength(0);
    expect(() =>
      applyAction(state, { type: 'withdrawOffer', playerId: HOST, now: now() }),
    ).toThrow(/no open offer/);
  });

  it('runs a whole round to the reveal and back to the lobby', () => {
    let state = playLots(startedRoom(), 4);
    expect(state.phase).toBe('trade_1');
    state = applyAction(state, { type: 'closeTradeWindow', playerId: HOST, now: now() });
    expect(state.phase).toBe('lot_open');

    state = playLots(state, 4);
    expect(state.phase).toBe('trade_2');

    const aCard = state.teams.A.cardIds[0]!;
    const bCard = state.teams.B.cardIds[0]!;
    expect(() =>
      applyAction(state, {
        type: 'proposeOffer', playerId: HOST,
        giveCardIds: [aCard], giveCash: 2, requestCardIds: [bCard], now: now(),
      }),
    ).toThrow(/cards only/);

    state = applyAction(state, {
      type: 'proposeOffer', playerId: HOST,
      giveCardIds: [aCard], giveCash: 0, requestCardIds: [bCard], now: now(),
    });
    state = applyAction(state, { type: 'acceptOffer', playerId: GUEST, offerId: state.round!.offers[0]!.id, now: now() });
    expect(state.round!.tradeHistory.at(-1)).toMatchObject({ window: 2, giveCash: 0 });

    state = applyAction(state, { type: 'closeTradeWindow', playerId: HOST, now: now() });
    expect(state.phase).toBe('revealed');
    expect(state.round!.lotsCompleted).toBe(8);
    expect(state.round!.secret.revealedIndices.length).toBeLessThanOrEqual(
      state.round!.secret.words.length - 2,
    );

    const totalSpent = state.round!.auctionHistory.reduce((sum, r) => sum + r.result.price, 0);
    expect(state.teams.A.budget + state.teams.B.budget + totalSpent).toBe(100);
    const sold = state.round!.auctionHistory.filter((r) => !r.result.discarded).length;
    expect(state.teams.A.cardIds.length + state.teams.B.cardIds.length).toBe(sold);

    state = applyAction(state, { type: 'returnToLobby', playerId: HOST, now: now() });
    expect(state.phase).toBe('lobby');
    expect(state.round).toBeNull();
    expect(state.teams.A.cardIds).toHaveLength(0);
    expect(state.roundCount).toBe(1);
  });
});
