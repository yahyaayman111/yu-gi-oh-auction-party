'use client';

import { useEffect, useMemo, useState } from 'react';
import type { RoomScreenProps } from '@/lib/client/types';
import { otherTeam } from '@/lib/engine/types';
import type { CardData } from '@/lib/cards/types';
import { MiniCard } from '../CardView';
import { cx, FieldLabel, GhostButton, GoldButton, inputClass, SectionTitle, teamDot } from '../ui';

type TeamCards = CardData[];

function toggle(set: Set<number>, id: number): Set<number> {
  const next = new Set(set);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  return next;
}

function namesOf(cards: CardData[], ids: Set<number>): string {
  const picked = cards.filter((c) => ids.has(c.id)).map((c) => c.name);
  return picked.length ? picked.join(', ') : 'nothing yet';
}

export default function TradePanel({ view, send, busy }: RoomScreenProps) {
  const round = view.round;
  const viewer = view.viewer;
  const [giveIds, setGiveIds] = useState<Set<number>>(new Set());
  const [requestIds, setRequestIds] = useState<Set<number>>(new Set());
  const [cash, setCash] = useState(0);
  const [localError, setLocalError] = useState<string | null>(null);

  const phase = view.phase;
  useEffect(() => {
    setGiveIds(new Set());
    setRequestIds(new Set());
    setCash(0);
    setLocalError(null);
  }, [phase]);

  // If a trade just moved cards around, drop picks that no longer belong to either side.
  const myCardKey = view.teams[viewer?.team ?? 'A'].cards.map((c) => c.id).join(',');
  const theirCardKey = view.teams[otherTeam(viewer?.team ?? 'A')].cards.map((c) => c.id).join(',');
  useEffect(() => {
    const mine = new Set(myCardKey ? myCardKey.split(',').map(Number) : []);
    const theirs = new Set(theirCardKey ? theirCardKey.split(',').map(Number) : []);
    setGiveIds((prev) => new Set([...prev].filter((id) => mine.has(id))));
    setRequestIds((prev) => new Set([...prev].filter((id) => theirs.has(id))));
  }, [myCardKey, theirCardKey]);

  const myTeam = viewer?.team ?? 'A';
  const other = otherTeam(myTeam);
  const myCards: TeamCards = view.teams[myTeam].cards;
  const theirCards: TeamCards = view.teams[other].cards;
  const myBudget = view.teams[myTeam].budget;
  const isHost = Boolean(viewer?.isHost);
  const isFinal = phase === 'trade_2';

  const myOffer = useMemo(
    () => round?.offers.find((o) => o.fromTeam === myTeam),
    [round, myTeam],
  );
  const theirOffer = useMemo(
    () => round?.offers.find((o) => o.fromTeam === other),
    [round, other],
  );

  const canPropose =
    giveIds.size > 0 && requestIds.size > 0 && (!isFinal ? cash <= myBudget : true) && !busy;

  async function propose() {
    setLocalError(null);
    if (giveIds.size === 0) return setLocalError('Pick at least one of your cards to offer.');
    if (requestIds.size === 0) return setLocalError('Pick at least one card you want in return.');
    if (!isFinal && cash > myBudget) return setLocalError('That cash amount is more than your team has left.');
    const ok = await send({
      type: 'proposeOffer',
      giveCardIds: [...giveIds],
      giveCash: isFinal ? 0 : cash,
      requestCardIds: [...requestIds],
    });
    if (ok) {
      setGiveIds(new Set());
      setRequestIds(new Set());
      setCash(0);
    }
  }

  if (!round || !viewer) return null;

  const teamName = (t: typeof myTeam) => (t === 'A' ? view.settings.teamAName : view.settings.teamBName);

  return (
    <section className="panel panel-gold animate-card-in rounded-xl p-5 sm:p-6" aria-label="Trade window">
      <SectionTitle
        sub={
          isFinal
            ? 'Final trade window: cards only, no cash. The host closes trading when both sides are done arguing.'
            : 'Mid-auction trade window: swap cards and any leftover cash. The host can close the window to resume bidding.'
        }
      >
        {isFinal ? 'Final trade window' : 'Trade window 1 of 2'}
      </SectionTitle>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-md border border-stage-600 bg-stage-900/60 p-3">
          <p className="flex items-center gap-2 text-sm font-bold text-stone-100">
            <span className={cx('h-2.5 w-2.5 rounded-full', teamDot(myTeam))} aria-hidden />
            {teamName(myTeam)} budget: ${myBudget}
          </p>
          <p className="mt-1 text-xs text-stone-400">
            One open offer per team. Proposing again replaces your current offer.
          </p>
        </div>
        <div className="rounded-md border border-stage-600 bg-stage-900/60 p-3">
          <p className="flex items-center gap-2 text-sm font-bold text-stone-100">
            <span className={cx('h-2.5 w-2.5 rounded-full', teamDot(other))} aria-hidden />
            {teamName(other)} budget: ${view.teams[other].budget}
          </p>
          <p className="mt-1 text-xs text-stone-400">
            The other team accepts, declines, or sends a counter offer.
          </p>
        </div>
      </div>

      {(myOffer || theirOffer) && (
        <div className="mt-4 space-y-3">
          {theirOffer ? (
            <div className="rounded-lg border border-gold-400/50 bg-gold-400/5 p-4">
              <p className="text-sm font-bold text-gold-200">
                Offer from {teamName(theirOffer.fromTeam)} by {theirOffer.createdByName} at{' '}
                {new Date(theirOffer.createdAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
              </p>
              <p className="mt-1 text-sm text-stone-200">
                They give: <strong>{theirOffer.giveCards.map((c) => c.name).join(', ')}</strong>
                {theirOffer.giveCash > 0 ? ` plus $${theirOffer.giveCash}` : ''}.
              </p>
              <p className="text-sm text-stone-200">
                They want: <strong>{theirOffer.requestCards.map((c) => c.name).join(', ')}</strong>.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <GoldButton
                  type="button"
                  disabled={busy}
                  onClick={() => void send({ type: 'acceptOffer', offerId: theirOffer.id })}
                >
                  Accept trade
                </GoldButton>
                <GhostButton type="button" disabled={busy} onClick={() => void send({ type: 'declineOffer' })}>
                  Decline
                </GhostButton>
              </div>
            </div>
          ) : null}

          {myOffer ? (
            <div className="rounded-lg border border-stage-600 bg-stage-900/70 p-4">
              <p className="text-sm font-bold text-stone-100">Your team offer is on the table</p>
              <p className="mt-1 text-sm text-stone-300">
                You give: <strong>{myOffer.giveCards.map((c) => c.name).join(', ')}</strong>
                {myOffer.giveCash > 0 ? ` plus $${myOffer.giveCash}` : ''}. You want:{' '}
                <strong>{myOffer.requestCards.map((c) => c.name).join(', ')}</strong>.
              </p>
              <GhostButton
                type="button"
                disabled={busy}
                onClick={() => void send({ type: 'withdrawOffer' })}
                className="mt-3"
              >
                Withdraw offer
              </GhostButton>
            </div>
          ) : null}
        </div>
      )}

      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <div>
          <h3 className="mb-2 text-sm font-bold tracking-wide text-stone-100 uppercase">
            Your cards to give
          </h3>
          {myCards.length === 0 ? (
            <p className="rounded-md border border-stage-700 bg-stage-900 px-3 py-3 text-sm text-stone-400">
              Your team has no cards yet. Nothing to trade.
            </p>
          ) : (
            <div className="scrollbar-thin-gold max-h-72 space-y-2 overflow-y-auto pr-1">
              {myCards.map((card) => (
                <MiniCard
                  key={card.id}
                  card={card}
                  selected={giveIds.has(card.id)}
                  onToggle={() => setGiveIds((s) => toggle(s, card.id))}
                />
              ))}
            </div>
          )}
        </div>

        <div>
          <h3 className="mb-2 text-sm font-bold tracking-wide text-stone-100 uppercase">
            Cards you want from {teamName(other)}
          </h3>
          {theirCards.length === 0 ? (
            <p className="rounded-md border border-stage-700 bg-stage-900 px-3 py-3 text-sm text-stone-400">
              {teamName(other)} has no cards yet. Nothing to ask for.
            </p>
          ) : (
            <div className="scrollbar-thin-gold max-h-72 space-y-2 overflow-y-auto pr-1">
              {theirCards.map((card) => (
                <MiniCard
                  key={card.id}
                  card={card}
                  selected={requestIds.has(card.id)}
                  onToggle={() => setRequestIds((s) => toggle(s, card.id))}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {!isFinal ? (
        <div className="mt-5 max-w-xs">
          <FieldLabel htmlFor="trade-cash">Cash you add to the deal: ${cash}</FieldLabel>
          <input
            id="trade-cash"
            type="range"
            min={0}
            max={Math.max(0, myBudget)}
            step={1}
            value={cash}
            onChange={(e) => setCash(Number(e.target.value))}
            className="w-full accent-[#e9bc4a]"
          />
          <div className="flex justify-between text-xs text-stone-500">
            <span>$0</span>
            <span>Your whole budget: ${myBudget}</span>
          </div>
          <input
            type="number"
            min={0}
            max={myBudget}
            value={cash}
            onChange={(e) => setCash(Math.max(0, Math.min(myBudget, Number(e.target.value) || 0)))}
            className={cx(inputClass, 'mt-2')}
            aria-label="Cash amount as a number"
          />
        </div>
      ) : (
        <p className="mt-5 text-sm text-stone-400">Cards only in this window. Cash stays where it is.</p>
      )}

      <div className="mt-5 rounded-md border border-stage-600 bg-stage-900/70 px-3 py-3 text-sm text-stone-200">
        You give <strong>{namesOf(myCards, giveIds)}</strong>
        {isFinal ? '' : ` plus $${cash}`}. You ask for <strong>{namesOf(theirCards, requestIds)}</strong>.
      </div>

      {localError ? (
        <p role="alert" className="mt-3 rounded-md border border-red-400/40 bg-red-950/50 px-3 py-2.5 text-sm text-red-100">
          {localError}
        </p>
      ) : null}

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <GoldButton type="button" disabled={!canPropose} onClick={() => void propose()}>
          {myOffer ? 'Replace offer' : 'Propose trade'}
        </GoldButton>
        <span className="text-xs text-stone-400">Both sides need at least one card.</span>
      </div>

      {round.tradeHistory.length > 0 ? (
        <div className="mt-6">
          <h3 className="mb-2 text-sm font-bold tracking-wide text-stone-100 uppercase">Trades so far</h3>
          <ul className="space-y-1.5 text-sm text-stone-300">
            {round.tradeHistory.map((t) => (
              <li key={t.id} className="rounded-md border border-stage-700 bg-stage-900 px-3 py-2">
                Window {t.window}: {teamName(t.proposerTeam)} gave{' '}
                <strong className="text-stone-100">{t.giveCards.map((c) => c.name).join(', ')}</strong>
                {t.giveCash > 0 ? ` and $${t.giveCash}` : ''} for{' '}
                <strong className="text-stone-100">{t.requestCards.map((c) => c.name).join(', ')}</strong>.
                Accepted by {t.acceptedByName}.
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {isHost ? (
        <div className="mt-6 border-t border-stage-700 pt-4">
          <GoldButton
            type="button"
            disabled={busy}
            onClick={() => void send({ type: 'closeTradeWindow' })}
          >
            {isFinal ? 'Close trading and reveal the challenge' : 'Close window and resume the auction'}
          </GoldButton>
          <p className="mt-2 text-xs text-stone-400">
            Open offers are cleared when the host closes the window.
          </p>
        </div>
      ) : (
        <p className="mt-6 text-sm text-stone-400">Only the host can close this window.</p>
      )}
    </section>
  );
}
