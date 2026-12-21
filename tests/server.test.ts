import { describe, expect, it } from 'vitest';
import { GameError } from '@/lib/engine/types';
import { createRoom } from '@/lib/engine/room';
import { InMemoryStore } from '@/lib/server/store';
import { applyClientAction, createRoomSession, getRoomState, joinRoomSession } from '@/lib/server/rooms';

describe('in-memory store', () => {
  it('creates once, enforces CAS versions and clones on the way out', async () => {
    const store = new InMemoryStore();
    const state = createRoom({ code: 'TEST1', hostPlayerId: 'h', hostName: 'Host', hostTokenHash: 'x', now: 1 });
    expect(await store.create(state)).toBe(true);
    expect(await store.create(state)).toBe(false);

    const loaded = await store.get('TEST1');
    expect(loaded?.version).toBe(0);
    loaded!.players.h!.name = 'Tampered';

    const again = await store.get('TEST1');
    expect(again?.players.h?.name).toBe('Host');

    const next = { ...again!, version: 1 };
    expect(await store.commit('TEST1', 99, next)).toBe(false);
    expect(await store.commit('TEST1', 0, next)).toBe(true);
    expect((await store.get('TEST1'))?.version).toBe(1);
  });
});

describe('room orchestration over the store', () => {
  it('creates, joins, authenticates and plays a full round for two seats', async () => {
    const store = new InMemoryStore();
    const host = await createRoomSession('Host', store);
    expect(host.code).toHaveLength(5);
    expect(host.view.viewer).toMatchObject({ team: 'A', isHost: true });

    const guest = await joinRoomSession(host.code, 'Guest', 'B', store);
    expect(guest.view.viewer).toMatchObject({ team: 'B', isHost: false });
    expect(guest.view.players).toHaveLength(2);

    await expect(getRoomState(host.code, guest.playerId, 'wrong-token', store)).rejects.toMatchObject({
      code: 'FORBIDDEN',
    });
    await expect(getRoomState('ZZZZ9', guest.playerId, guest.token, store)).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });

    const act = (who: typeof host, action: Parameters<typeof applyClientAction>[3]) =>
      applyClientAction(host.code, who.playerId, who.token, action, store);

    let view = await act(host, { type: 'updateSettings', settings: { totalLots: 8, startingBudget: 50, cardTypeMode: 'mixed' } });
    view = await act(host, { type: 'startRound' });
    expect(view.phase).toBe('lot_open');
    expect(view.round?.lot).not.toBeNull();

    // Non-host flow control is rejected by the engine, not by luck.
    await expect(act(guest, { type: 'closeBidding' })).rejects.toMatchObject({ code: 'FORBIDDEN' });

    for (let lot = 0; lot < 4; lot++) {
      const bidder = lot % 2 === 0 ? host : guest;
      view = await act(bidder, { type: 'placeBid', increment: 1 });
      // The same seat cannot outbid itself.
      await expect(act(bidder, { type: 'placeBid', increment: 1 })).rejects.toBeInstanceOf(GameError);
      view = await act(host, { type: 'closeBidding' });
      view = await act(host, { type: 'continueAfterLot' });
    }
    expect(view.phase).toBe('trade_1');

    const aCard = view.teams.A.cards[0]!;
    const bCard = view.teams.B.cards[0]!;
    expect(aCard).toBeTruthy();
    expect(bCard).toBeTruthy();

    view = await act(host, {
      type: 'proposeOffer',
      giveCardIds: [aCard.id],
      giveCash: 2,
      requestCardIds: [bCard.id],
    });
    const offer = view.round!.offers[0]!;
    expect(offer.giveCash).toBe(2);
    view = await act(guest, { type: 'acceptOffer', offerId: offer.id });
    expect(view.teams.B.cards.map((c) => c.id)).toContain(aCard.id);
    expect(view.teams.A.cards.map((c) => c.id)).toContain(bCard.id);

    view = await act(host, { type: 'closeTradeWindow' });
    expect(view.phase).toBe('lot_open');

    for (let lot = 0; lot < 4; lot++) {
      const bidder = lot % 2 === 0 ? guest : host;
      view = await act(bidder, { type: 'placeBid', increment: 1 });
      view = await act(host, { type: 'closeBidding' });
      view = await act(host, { type: 'continueAfterLot' });
    }
    expect(view.phase).toBe('trade_2');
    expect(view.round!.challenge.fullText).toBeNull();

    view = await act(host, { type: 'closeTradeWindow' });
    expect(view.phase).toBe('revealed');
    expect(view.round!.challenge.fullText).toBeTruthy();
    expect(view.round!.plantedCardIds?.length).toBeGreaterThanOrEqual(1);

    const spent = view.round!.auctionHistory.reduce((sum, r) => sum + r.result.price, 0);
    expect(view.teams.A.budget + view.teams.B.budget + spent).toBe(100);

    view = await act(host, { type: 'returnToLobby' });
    expect(view.phase).toBe('lobby');
    expect(view.round).toBeNull();
  });

  it('keeps both clients in sync after simultaneous style actions', async () => {
    const store = new InMemoryStore();
    const host = await createRoomSession('Host', store);
    const guest = await joinRoomSession(host.code, 'Guest', 'B', store);
    await applyClientAction(host.code, host.playerId, host.token, { type: 'startRound' }, store);

    // Fire host close and a guest bid in the same tick. One of them wins cleanly;
    // the other must resolve or fail with a GameError, never corrupt the room.
    const results = await Promise.allSettled([
      applyClientAction(host.code, guest.playerId, guest.token, { type: 'placeBid', increment: 1 }, store),
      applyClientAction(host.code, host.playerId, host.token, { type: 'closeBidding' }, store),
    ]);
    const view = await getRoomState(host.code, host.playerId, host.token, store);
    expect(['lot_open', 'lot_result']).toContain(view.phase);
    expect(results.some((r) => r.status === 'fulfilled')).toBe(true);
  });
});
