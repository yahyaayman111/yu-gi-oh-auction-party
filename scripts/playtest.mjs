#!/usr/bin/env node
/**
 * End to end playtest against a running server.
 * Usage: npm run build && npm start   (then, in another shell)
 *        npm run playtest
 *        PLAYTEST_BASE=http://localhost:3000 npm run playtest
 */
const BASE = (process.env.PLAYTEST_BASE ?? 'http://127.0.0.1:3000').replace(/\/$/, '');
let checks = 0;
let failures = 0;
const preRevealViews = [];

function check(label, condition, extra = '') {
  checks += 1;
  if (condition) {
    console.log(`  ok  ${label}`);
  } else {
    failures += 1;
    console.log(`  FAIL ${label}${extra ? ` (${extra})` : ''}`);
  }
}

async function call(path, { method = 'GET', body, session } = {}) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
      ...(session
        ? { 'x-player-id': session.playerId, 'x-seat-token': session.token }
        : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const payload = await res.json().catch(() => null);
  return { status: res.status, payload };
}

function viewOf(payload) {
  return payload?.view ?? null;
}

function remember(view) {
  if (view && view.phase !== 'revealed') preRevealViews.push(JSON.stringify(view));
  return view;
}

async function act(session, action) {
  const { status, payload } = await call(`/api/rooms/${session.code}/action`, {
    method: 'POST',
    body: { action },
    session,
  });
  return { status, view: remember(viewOf(payload)), payload };
}

async function mustAct(session, action, label) {
  const { status, view } = await act(session, action);
  check(`${label} accepted`, status === 200 && Boolean(view), `status ${status}`);
  return view;
}

async function main() {
  console.log(`Playtest against ${BASE}`);

  console.log('\nRooms and seats');
  const created = await call('/api/rooms', { method: 'POST', body: { hostName: 'Host' } });
  check('create room', created.status === 200 && Boolean(created.payload?.session ?? created.payload?.view), `status ${created.status}`);
  const host = { code: created.payload.code, playerId: created.payload.playerId, token: created.payload.token };
  check('host view seats host on Team A', created.payload.view?.viewer?.team === 'A' && created.payload.view?.viewer?.isHost === true);

  const joined = await call(`/api/rooms/${host.code}/join`, { method: 'POST', body: { name: 'Guest', team: 'B' } });
  check('guest joins Team B', joined.status === 200, `status ${joined.status}`);
  const guest = { code: joined.payload.code, playerId: joined.payload.playerId, token: joined.payload.token };

  const joinedA2 = await call(`/api/rooms/${host.code}/join`, { method: 'POST', body: { name: 'Second Phone', team: 'A' } });
  check('second device joins Team A', joinedA2.status === 200, `status ${joinedA2.status}`);

  const badRoom = await call('/api/rooms/ZZZZ9/join', { method: 'POST', body: { name: 'Nobody', team: 'B' } });
  check('joining a missing room returns 404', badRoom.status === 404, `status ${badRoom.status}`);

  const badToken = await call(`/api/rooms/${host.code}/state`, {
    session: { playerId: guest.playerId, token: 'not-the-token' },
  });
  check('wrong seat token returns 401', badToken.status === 401, `status ${badToken.status}`);

  const noAuth = await call(`/api/rooms/${host.code}/state`);
  check('missing seat headers return 401', noAuth.status === 401, `status ${noAuth.status}`);

  console.log('\nSettings and start');
  let view = remember(created.payload.view);
  const guestSettingsAttempt = await act(guest, { type: 'updateSettings', settings: { totalLots: 6 } });
  check('guest cannot change settings (401)', guestSettingsAttempt.status === 401, `status ${guestSettingsAttempt.status}`);

  view = await mustAct(host, { type: 'updateSettings', settings: { totalLots: 8, startingBudget: 50, cardTypeMode: 'mixed' } }, 'host settings');
  const guestStart = await act(guest, { type: 'startRound' });
  check('guest cannot start the round (401)', guestStart.status === 401, `status ${guestStart.status}`);

  view = await mustAct(host, { type: 'startRound' }, 'host starts round');
  check('round opens on lot 1', view?.phase === 'lot_open' && view?.round?.lot?.lotNumber === 1);
  check('challenge starts mostly hidden', (view?.round?.challenge?.revealedCount ?? 99) < (view?.round?.challenge?.wordCount ?? 0));
  const firstWordAtStart = view?.round?.challenge?.tokens?.[0]?.text;
  check('first word is the starting hint', Boolean(firstWordAtStart) && view?.round?.challenge?.revealedCount === 1, `first word: ${firstWordAtStart}`);
  check('planted cards hidden before reveal', view?.round?.plantedCardIds === null && view?.round?.challenge?.fullText === null);

  const badBid = await act(guest, { type: 'placeBid', increment: 3 });
  check('invalid increment rejected by validation (400)', badBid.status === 400, `status ${badBid.status}`);

  console.log('\nLots 1 to 4');
  let lastGuestVersion = -1;
  async function pollGuest(label) {
    const { status, payload } = await call(`/api/rooms/${host.code}/state`, { session: guest });
    const v = remember(viewOf(payload));
    check(`guest poll ${label}`, status === 200 && Boolean(v) && v.version >= lastGuestVersion, `status ${status} version ${v?.version}`);
    if (v) lastGuestVersion = v.version;
    return v;
  }

  for (let lot = 1; lot <= 4; lot++) {
    const bidder = lot % 2 === 1 ? host : guest;
    view = await mustAct(bidder, { type: 'placeBid', increment: 1 }, `lot ${lot} bid`);
    const selfBid = await act(bidder, { type: 'placeBid', increment: 1 });
    check(`lot ${lot} self outbid rejected`, selfBid.status === 400, `status ${selfBid.status}`);
    if (lot === 2) {
      // Race: guest bids while host closes in the same instant.
      const race = await Promise.allSettled([
        act(guest, { type: 'placeBid', increment: 2 }),
        act(host, { type: 'closeBidding' }),
      ]);
      const fulfilled = race.filter((r) => r.status === 'fulfilled' && r.value.status === 200).length;
      check('simultaneous bid and close resolve cleanly', fulfilled >= 1, `fulfilled ${fulfilled}`);
      view = await pollGuest('after the race');
      if (view.phase === 'lot_open') {
        view = await mustAct(host, { type: 'closeBidding' }, 'lot 2 close after race');
      }
    } else {
      const guestClose = await act(guest, { type: 'closeBidding' });
      check(`lot ${lot} guest cannot close (401)`, guestClose.status === 401, `status ${guestClose.status}`);
      view = await mustAct(host, { type: 'closeBidding' }, `lot ${lot} close`);
    }
    check(`lot ${lot} shows a result`, view?.phase === 'lot_result');
    view = await mustAct(host, { type: 'continueAfterLot' }, `lot ${lot} continue`);
    await pollGuest(`after lot ${lot}`);
  }
  check('mid trade window opens after lot 4', view?.phase === 'trade_1', view?.phase);
  check('hint words appeared by now', (view?.round?.lotsCompleted ?? 0) === 4 && view?.round?.challenge?.revealedCount >= 2);

  console.log('\nMid-auction trade');
  const aCard = view.teams.A.cards[0];
  const bCard = view.teams.B.cards[0];
  check('both teams hold a card to trade', Boolean(aCard && bCard));
  view = await mustAct(host, { type: 'proposeOffer', giveCardIds: [aCard.id], giveCash: 2, requestCardIds: [bCard.id] }, 'host proposes trade with cash');
  const offerId = view.round.offers[0]?.id;
  view = await mustAct(host, { type: 'proposeOffer', giveCardIds: [aCard.id], giveCash: 1, requestCardIds: [bCard.id] }, 'host replaces own offer');
  check('one open offer per team after replace', view.round.offers.length === 1);
  view = await mustAct(guest, { type: 'declineOffer' }, 'guest declines');
  check('decline clears the offer', view.round.offers.length === 0);
  view = await mustAct(host, { type: 'proposeOffer', giveCardIds: [aCard.id], giveCash: 2, requestCardIds: [bCard.id] }, 'host proposes again');
  const offer2 = view.round.offers[0].id;
  const ownAccept = await act(host, { type: 'acceptOffer', offerId: offer2 });
  check('host cannot accept own offer (400)', ownAccept.status === 400, `status ${ownAccept.status}`);
  const cashBefore = view.teams.A.budget + view.teams.B.budget;
  view = await mustAct(guest, { type: 'acceptOffer', offerId: offer2 }, 'guest accepts trade');
  check('trade swapped the cards', view.teams.B.cards.some((c) => c.id === aCard.id) && view.teams.A.cards.some((c) => c.id === bCard.id));
  check('trade conserved total cash', view.teams.A.budget + view.teams.B.budget === cashBefore);
  view = await mustAct(host, { type: 'closeTradeWindow' }, 'host closes trade window 1');
  check('auction resumes at lot 5', view.phase === 'lot_open' && view.round.lot.lotNumber === 5, `${view.phase} lot ${view.round?.lot?.lotNumber}`);
  void offerId;

  console.log('\nLots 5 to 8 and final trade');
  for (let lot = 5; lot <= 8; lot++) {
    const bidder = lot % 2 === 1 ? guest : host;
    view = await mustAct(bidder, { type: 'placeBid', increment: 1 }, `lot ${lot} bid`);
    if (lot === 6) {
      // Guest answers the host bid on this lot so both teams stay active.
      view = await mustAct(guest, { type: 'placeBid', increment: 2 }, 'lot 6 guest answers');
    }
    view = await mustAct(host, { type: 'closeBidding' }, `lot ${lot} close`);
    view = await mustAct(host, { type: 'continueAfterLot' }, `lot ${lot} continue`);
    await pollGuest(`after lot ${lot}`);
  }
  check('final trade window opens', view.phase === 'trade_2', view.phase);

  const aCard2 = view.teams.A.cards[0];
  const bCard2 = view.teams.B.cards.find((c) => c.id !== aCard2.id) ?? view.teams.B.cards[0];
  const cashTrade = await act(host, { type: 'proposeOffer', giveCardIds: [aCard2.id], giveCash: 1, requestCardIds: [bCard2.id] });
  check('cash rejected in final window (400)', cashTrade.status === 400, `status ${cashTrade.status}`);
  view = await mustAct(host, { type: 'proposeOffer', giveCardIds: [aCard2.id], giveCash: 0, requestCardIds: [bCard2.id] }, 'host proposes cards-only trade');
  const finalOffer = view.round.offers[0].id;
  view = await mustAct(guest, { type: 'acceptOffer', offerId: finalOffer }, 'guest accepts final trade');

  console.log('\nReveal');
  view = await mustAct(host, { type: 'closeTradeWindow' }, 'host closes final window');
  check('challenge revealed', view.phase === 'revealed' && Boolean(view.round.challenge.fullText));
  check('planted cards disclosed at reveal', Array.isArray(view.round.plantedCardIds) && view.round.plantedCardIds.length >= 1);
  const fullText = view.round.challenge.fullText;
  check('starting hint was the first word of the challenge', fullText?.split(' ')[0] === firstWordAtStart, `expected ${firstWordAtStart}`);
  const leaked = preRevealViews.some((json) => fullText && json.includes(fullText));
  check('full challenge never appeared in a pre-reveal view', !leaked);
  const spent = view.round.auctionHistory.reduce((sum, r) => sum + r.result.price, 0);
  check('money conserved across the round', view.teams.A.budget + view.teams.B.budget + spent === 100, `spent ${spent}`);
  const sold = view.round.auctionHistory.filter((r) => !r.result.discarded).length;
  check('every sold card is held exactly once', view.teams.A.cards.length + view.teams.B.cards.length === sold);
  const heldIds = [...view.teams.A.cards, ...view.teams.B.cards].map((c) => c.id);
  check('no duplicate cards held', new Set(heldIds).size === heldIds.length);

  console.log('\nBack to lobby and round 2');
  view = await mustAct(host, { type: 'returnToLobby' }, 'host returns to lobby');
  check('lobby again with clean teams', view.phase === 'lobby' && view.round === null && view.teams.A.cards.length === 0);
  view = await mustAct(host, { type: 'startRound' }, 'host starts round 2');
  check('round 2 numbered correctly', view.round.roundNumber === 2, `round ${view.round.roundNumber}`);
  view = await mustAct(host, { type: 'closeBidding' }, 'round 2 lot 1 discarded with no bids');
  check('discard path works over HTTP', view.round.auctionHistory[0].result.discarded === true);

  console.log(`\n${checks - failures}/${checks} checks passed`);
  if (failures > 0) {
    console.log('PLAYTEST FAILED');
    process.exit(1);
  }
  console.log('PLAYTEST PASSED');
}

main().catch((err) => {
  console.error('Playtest crashed:', err);
  process.exit(1);
});
