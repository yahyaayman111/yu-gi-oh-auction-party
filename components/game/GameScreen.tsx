'use client';

import { useEffect } from 'react';
import type { RoomScreenProps } from '@/lib/client/types';
import { INCREMENTS, otherTeam, type TeamId } from '@/lib/engine/types';
import { CardFacts, CardImage, MiniCard, StatLine } from '../CardView';
import { cx, GhostButton, GoldButton, SectionTitle, teamDot } from '../ui';
import RevealScreen from './RevealScreen';
import TradePanel from './TradePanel';

function LotDots({ total, completed, current }: { total: number; completed: number; current: boolean }) {
  return (
    <div className="flex flex-wrap gap-1.5" aria-label={`Lot ${Math.min(completed + 1, total)} of ${total}`}>
      {Array.from({ length: total }, (_, i) => (
        <span
          key={i}
          aria-hidden
          className={cx(
            'h-2.5 w-6 rounded-full border',
            i < completed
              ? 'border-gold-400 bg-gold-400'
              : current && i === completed
                ? 'animate-pulse border-gold-300 bg-gold-400/40'
                : 'border-stage-600 bg-stage-800',
          )}
        />
      ))}
    </div>
  );
}

function ChallengeBoard({ view }: { view: RoomScreenProps['view'] }) {
  const round = view.round;
  if (!round) return null;
  const { challenge } = round;
  return (
    <section className="panel rounded-xl p-4 sm:p-5" aria-label="Secret challenge hints">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display font-bold tracking-wide text-gold-200">Secret challenge</h2>
        <span className="text-xs text-stone-400" aria-live="polite">
          {challenge.revealedCount} of {challenge.wordCount} words revealed
        </span>
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {challenge.tokens.map((tok) =>
          tok.text ? (
            <span
              key={tok.index}
              className="animate-hint-pop rounded-md border border-gold-400/70 bg-gold-400/15 px-2.5 py-1.5 text-sm font-bold text-gold-100"
            >
              {tok.text}
            </span>
          ) : (
            <span
              key={tok.index}
              aria-label="Hidden word"
              className="flex h-[34px] w-10 items-center justify-center rounded-md border border-stage-600 bg-stage-900 text-stone-600"
            >
              <span className="tracking-[0.2em]">•••</span>
            </span>
          ),
        )}
      </div>
      <p className="mt-3 text-xs leading-relaxed text-stone-400">
        A new word drops after every two finished lots. At least two words stay hidden until
        the host closes the final trade window.
      </p>
      <div className="mt-3">
        <LotDots total={round.totalLots} completed={round.lotsCompleted} current={view.phase === 'lot_open'} />
        <p className="mt-1.5 text-xs text-stone-400">
          Lot {Math.min(round.lotsCompleted + 1, round.totalLots)} of {round.totalLots} · mid-auction
          trade window after lot {round.midTradeAt}
          {round.midTradeDone ? ' (done)' : ''}
        </p>
      </div>
    </section>
  );
}

function Scoreboard({ view }: { view: RoomScreenProps['view'] }) {
  const viewerTeam = view.viewer?.team;
  const block = (teamId: TeamId) => {
    const team = view.teams[teamId];
    const mine = viewerTeam === teamId;
    return (
      <div
        className={cx(
          'panel rounded-lg p-3.5',
          mine ? (teamId === 'A' ? 'border-sky-400/60' : 'border-red-400/60') : '',
        )}
      >
        <div className="flex items-center gap-2">
          <span className={cx('h-3 w-3 rounded-full', teamDot(teamId))} aria-hidden />
          <p className="truncate font-display font-bold text-stone-100">{team.name}</p>
          {mine ? <span className="text-[11px] font-bold tracking-widest text-gold-300 uppercase">Your team</span> : null}
        </div>
        <p className="mt-1 text-sm text-stone-300">
          <span className="font-display text-xl font-black text-gold-200">${team.budget}</span>{' '}
          <span className="text-stone-400">left · {team.cards.length} cards</span>
        </p>
      </div>
    );
  };
  return (
    <div className="grid grid-cols-2 gap-3">
      {block('A')}
      {block('B')}
    </div>
  );
}

function Collections({ view }: { view: RoomScreenProps['view'] }) {
  const teamBlock = (teamId: TeamId) => {
    const team = view.teams[teamId];
    return (
      <div>
        <h3 className="mb-2 flex items-center gap-2 text-sm font-bold text-stone-100">
          <span className={cx('h-2.5 w-2.5 rounded-full', teamDot(teamId))} aria-hidden />
          {team.name} · {team.cards.length}
        </h3>
        {team.cards.length === 0 ? (
          <p className="text-sm text-stone-500 italic">No cards yet.</p>
        ) : (
          <div className="space-y-1.5">
            {team.cards.map((card) => (
              <MiniCard key={card.id} card={card} />
            ))}
          </div>
        )}
      </div>
    );
  };
  return (
    <section className="panel rounded-xl p-4" aria-label="Team collections">
      <SectionTitle>Collections</SectionTitle>
      <div className="space-y-5">
        {teamBlock('A')}
        {teamBlock('B')}
      </div>
    </section>
  );
}

function History({ view }: { view: RoomScreenProps['view'] }) {
  const round = view.round;
  if (!round || round.auctionHistory.length === 0) return null;
  const last = round.auctionHistory[round.auctionHistory.length - 1]!;
  return (
    <section className="panel rounded-xl p-4" aria-label="Auction history">
      <details>
        <summary className="cursor-pointer text-sm font-bold text-stone-100">
          Auction history ({round.auctionHistory.length} lots)
        </summary>
        {last.hintRevealedWord ? (
          <p className="mt-2 rounded-md border border-gold-400/40 bg-gold-400/10 px-3 py-2 text-sm text-gold-100">
            Latest hint word: <strong>{last.hintRevealedWord}</strong>
          </p>
        ) : null}
        <ul className="mt-3 space-y-1.5 text-sm text-stone-300">
          {[...round.auctionHistory].reverse().map((h) => (
            <li key={h.lotNumber} className="rounded-md border border-stage-700 bg-stage-900 px-3 py-2">
              Lot {h.lotNumber}: <strong className="text-stone-100">{h.card.name}</strong>{' '}
              {h.result.discarded
                ? 'discarded.'
                : `to ${h.result.winnerTeam === 'A' ? view.settings.teamAName : view.settings.teamBName} for $${h.result.price}.`}
              {h.hintRevealedWord ? <span className="text-gold-200"> Hint: {h.hintRevealedWord}</span> : null}
            </li>
          ))}
        </ul>
      </details>
    </section>
  );
}

export default function GameScreen(props: RoomScreenProps) {
  const { view, send, busy } = props;
  const round = view.round;
  const viewer = view.viewer;
  if (!round || !viewer) return null;

  if (view.phase === 'revealed') {
    return <RevealScreen {...props} />;
  }

  const lot = round.lot;
  const myTeam = viewer.team as TeamId;
  const other = otherTeam(myTeam);
  const myBudget = view.teams[myTeam].budget;
  const teamName = (t: TeamId) => view.teams[t].name;

  const isTrade = view.phase === 'trade_1' || view.phase === 'trade_2';

  const keyboardBid = (inc: 1 | 2 | 5) => {
    if (view.phase !== 'lot_open' || !lot) return;
    if (lot.highestBidderTeam === myTeam) return;
    if (lot.currentBid + inc > myBudget) return;
    void send({ type: 'placeBid', increment: inc });
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (busy || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) return;
      if (e.key === '1') keyboardBid(1);
      else if (e.key === '2') keyboardBid(2);
      else if (e.key === '5') keyboardBid(5);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // keyboardBid reads the latest view via closure on each render; rebind per render.
  });

  let continueLabel = 'Next lot';
  if (round.lotsCompleted >= round.totalLots) continueLabel = 'Open the final trade window';
  else if (round.lotsCompleted === round.midTradeAt && !round.midTradeDone) continueLabel = 'Open the mid-auction trade window';

  return (
    <div className="animate-rise space-y-4">
      <Scoreboard view={view} />
      <ChallengeBoard view={view} />

      {isTrade ? (
        <TradePanel {...props} />
      ) : lot ? (
        <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
          <section className="panel panel-gold rounded-xl p-5 sm:p-6" aria-label="Current lot">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold tracking-wide text-gold-200">
                Lot {lot.lotNumber} of {round.totalLots}
              </h2>
              {view.phase === 'lot_open' ? (
                lot.highestBidderTeam ? (
                  <span className="rounded-full border border-gold-400/60 bg-gold-400/10 px-3 py-1 text-xs font-bold text-gold-100">
                    Leading: {teamName(lot.highestBidderTeam)} at ${lot.currentBid}
                  </span>
                ) : (
                  <span className="rounded-full border border-stage-600 bg-stage-900 px-3 py-1 text-xs font-semibold text-stone-300">
                    No bids yet
                  </span>
                )
              ) : null}
            </div>

            <div key={`${lot.lotNumber}-${lot.card.id}`} className="animate-card-in mx-auto mt-5 max-w-[280px]">
              <CardImage card={lot.card} className="shadow-[0_24px_50px_rgba(0,0,0,0.6)]" />
            </div>

            <div className="mt-4 text-center">
              <h3 className="font-display text-2xl font-black tracking-wide text-stone-50">{lot.card.name}</h3>
              <p className="mt-1 text-sm text-stone-300">
                <StatLine card={lot.card} />
              </p>
              <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-stone-400 italic">
                {lot.card.desc}
              </p>
              <CardFacts card={lot.card} />
            </div>

            {view.phase === 'lot_open' ? (
              <div className="mt-6">
                <p className="text-center">
                  <span className="text-xs font-bold tracking-widest text-stone-400 uppercase">Current bid</span>
                  <span className="font-display block text-4xl font-black text-gold-200">
                    ${lot.currentBid}
                  </span>
                  <span className="mt-1 block text-sm text-stone-400">
                    {lot.highestBidderTeam
                      ? `Held by ${teamName(lot.highestBidderTeam)}${lot.highestBidderName ? ` (${lot.highestBidderName})` : ''}`
                      : 'Opening bid starts at $1'}
                  </span>
                  {lot.bids.length > 0 ? (
                    <ul className="mx-auto mt-3 max-w-sm space-y-1 text-left text-sm text-stone-300" aria-label="Recent bids">
                      {[...lot.bids].reverse().slice(0, 3).map((b, i) => (
                        <li key={`${b.amount}-${i}`} className="flex items-center gap-2 rounded-md border border-stage-700 bg-stage-900 px-3 py-1.5">
                          <span className={cx('h-2 w-2 shrink-0 rounded-full', teamDot(b.team))} aria-hidden />
                          <span className="truncate">
                            {b.playerName} bid <strong className="text-stone-50">${b.amount}</strong>
                            <span className="text-stone-500"> (+${b.increment})</span>
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </p>

                <div className="mt-5">
                  {lot.highestBidderTeam === myTeam ? (
                    <p className="rounded-md border border-stage-600 bg-stage-900 px-3 py-3 text-center text-sm text-stone-200">
                      Your team holds the high bid at ${lot.currentBid}. {teamName(other)} has to
                      answer before the host closes bidding.
                    </p>
                  ) : (
                    <>
                      <div className="grid grid-cols-3 gap-2">
                        {INCREMENTS.map((inc) => {
                          const amount = lot.currentBid + inc;
                          const affordable = amount <= myBudget;
                          return (
                            <GoldButton
                              key={inc}
                              type="button"
                              disabled={busy || !affordable}
                              aria-label={`Bid $${amount}, up $${inc}`}
                              onClick={() => void send({ type: 'placeBid', increment: inc })}
                              className="py-3"
                            >
                              <span className="block text-base">+${inc}</span>
                              <span className="block text-[11px] font-semibold normal-case opacity-80">
                                bids ${amount}
                              </span>
                            </GoldButton>
                          );
                        })}
                      </div>
                      <p className="mt-2 text-center text-xs text-stone-400">
                        {teamName(myTeam)} has ${myBudget} left, {teamName(other)} has ${view.teams[other].budget} left.
                        Bids above your budget are blocked. Keys 1, 2 and 5 also bid.
                        {INCREMENTS.every((inc) => lot.currentBid + inc > myBudget)
                          ? ` No legal raise left: the next raise costs $${lot.currentBid + 1}.`
                          : ''}
                      </p>
                    </>
                  )}
                </div>

                {viewer.isHost ? (
                  <div className="mt-6 border-t border-stage-700 pt-4">
                    <GoldButton
                      type="button"
                      disabled={busy}
                      onClick={() => void send({ type: 'closeBidding' })}
                      className="w-full py-3"
                    >
                      {lot.highestBidderTeam
                        ? `Close bidding: ${teamName(lot.highestBidderTeam)} pays $${lot.currentBid}`
                        : 'Close bidding: no bids, card is discarded'}
                    </GoldButton>
                  </div>
                ) : (
                  <p className="mt-5 text-center text-sm text-stone-400">
                    The host closes this lot when the table stops bidding.
                  </p>
                )}
              </div>
            ) : view.phase === 'lot_result' && lot.result ? (
              <div className="mt-6 text-center">
                <p
                  className={cx(
                    'inline-block rounded-md border px-4 py-2 font-display text-lg font-black tracking-widest uppercase',
                    lot.result.discarded
                      ? 'border-stone-500 bg-stone-800 text-stone-200'
                      : 'border-gold-400 bg-gold-400/15 text-gold-100',
                  )}
                >
                  {lot.result.discarded
                    ? 'Discarded'
                    : `Sold to ${teamName(lot.result.winnerTeam!)} for $${lot.result.price}`}
                </p>
                {round.auctionHistory[round.auctionHistory.length - 1]?.hintRevealedWord ? (
                  <p className="mx-auto mt-3 max-w-sm rounded-md border border-gold-400/40 bg-gold-400/10 px-3 py-2 text-sm text-gold-100">
                    New challenge word:{' '}
                    <strong>
                      {round.auctionHistory[round.auctionHistory.length - 1]!.hintRevealedWord}
                    </strong>
                  </p>
                ) : null}
                {viewer.isHost ? (
                  <GoldButton
                    type="button"
                    disabled={busy}
                    onClick={() => void send({ type: 'continueAfterLot' })}
                    className="mt-4 w-full py-3 sm:w-auto sm:px-8"
                  >
                    {continueLabel}
                  </GoldButton>
                ) : (
                  <p className="mt-4 text-sm text-stone-400">Waiting for the host to continue…</p>
                )}
              </div>
            ) : null}
          </section>

          <div className="space-y-4">
            <Collections view={view} />
            <History view={view} />
          </div>
        </div>
      ) : (
        <section className="panel rounded-xl p-6 text-center text-stone-300">
          {viewer.isHost ? (
            <GhostButton type="button" disabled={busy} onClick={() => void send({ type: 'continueAfterLot' })}>
              Continue
            </GhostButton>
          ) : (
            'Waiting for the host…'
          )}
        </section>
      )}

      {isTrade ? (
        <div className="grid items-start gap-4 xl:grid-cols-2">
          <Collections view={view} />
          <History view={view} />
        </div>
      ) : null}
    </div>
  );
}
