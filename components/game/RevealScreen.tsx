'use client';

import type { RoomScreenProps } from '@/lib/client/types';
import { CardImage, StatLine } from '../CardView';
import { cx, GoldButton, SectionTitle, teamDot } from '../ui';

const STYLE_LABELS: Record<string, string> = {
  absurd: 'Absurd challenge',
  strategic: 'Strategic challenge',
  roast: 'Roast challenge',
  anime: 'Anime challenge',
  chaotic: 'Chaotic challenge',
};

export default function RevealScreen({ view, send, busy }: RoomScreenProps) {
  const round = view.round;
  const viewer = view.viewer;
  if (!round || !viewer) return null;

  const planted = new Set(round.plantedCardIds ?? []);
  const plantedNames = [...planted]
    .map((id) => {
      for (const t of [view.teams.A, view.teams.B]) {
        const found = t.cards.find((c) => c.id === id);
        if (found) return found.name;
      }
      const hist = round.auctionHistory.find((h) => h.card.id === id);
      return hist?.card.name ?? `Card ${id}`;
    });

  const teamBlock = (teamId: 'A' | 'B') => {
    const team = view.teams[teamId];
    return (
      <div className="panel rounded-lg p-4">
        <div className="flex items-center gap-2">
          <span className={cx('h-3 w-3 rounded-full', teamDot(teamId))} aria-hidden />
          <h3 className="font-display font-bold text-stone-100">{team.name}</h3>
          <span className="ml-auto text-sm text-stone-400">
            ${team.budget} left · {team.cards.length} {team.cards.length === 1 ? 'card' : 'cards'}
          </span>
        </div>
        {team.cards.length === 0 ? (
          <p className="mt-3 text-sm text-stone-500 italic">No cards made it into this collection.</p>
        ) : (
          <div className="mt-3 grid grid-cols-3 gap-3 sm:grid-cols-4">
            {team.cards.map((card) => (
              <figure key={card.id} className="min-w-0">
                <CardImage card={card} planted={planted.has(card.id)} />
                <figcaption className="mt-1">
                  <span className="block truncate text-xs font-semibold text-stone-100" title={card.name}>
                    {card.name}
                  </span>
                  <StatLine card={card} className="block truncate text-[11px] text-stone-400" />
                </figcaption>
              </figure>
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="animate-rise space-y-5">
      <section className="panel panel-gold rounded-xl p-6 text-center sm:p-8" aria-label="Challenge reveal">
        <p className="text-xs font-bold tracking-[0.3em] text-gold-400 uppercase">
          {round.challenge.style ? STYLE_LABELS[round.challenge.style] ?? 'Secret challenge' : 'Secret challenge'}
        </p>
        <p className="animate-card-in font-display mx-auto mt-4 max-w-2xl text-2xl leading-snug font-bold text-stone-50 sm:text-[2rem]">
          {round.challenge.fullText}
        </p>
        <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-stone-300">
          Both teams, make your case out loud. Which collection fits this challenge best, and
          which single card settles the argument?
        </p>
        {plantedNames.length > 0 ? (
          <p className="mt-4 text-sm text-gold-200">
            Cards planted for this challenge: <strong>{plantedNames.join(', ')}</strong>
          </p>
        ) : null}
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        {teamBlock('A')}
        {teamBlock('B')}
      </div>

      <section className="panel rounded-xl p-5" aria-label="Round recap">
        <SectionTitle>How the round went</SectionTitle>
        <div className="grid gap-5 md:grid-cols-2">
          <div>
            <h3 className="mb-2 text-sm font-bold tracking-wide text-stone-100 uppercase">Auction</h3>
            <ul className="space-y-1.5 text-sm text-stone-300">
              {round.auctionHistory.map((h) => (
                <li key={h.lotNumber} className="rounded-md border border-stage-700 bg-stage-900 px-3 py-2">
                  Lot {h.lotNumber}: <strong className="text-stone-100">{h.card.name}</strong>{' '}
                  {h.result.discarded
                    ? 'was discarded with no bids.'
                    : `sold to ${h.result.winnerTeam === 'A' ? view.settings.teamAName : view.settings.teamBName} for $${h.result.price}.`}
                  {h.hintRevealedWord ? (
                    <span className="text-gold-200"> Hint word: “{h.hintRevealedWord}”</span>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="mb-2 text-sm font-bold tracking-wide text-stone-100 uppercase">Trades</h3>
            {round.tradeHistory.length === 0 ? (
              <p className="text-sm text-stone-400">No trades were agreed this round.</p>
            ) : (
              <ul className="space-y-1.5 text-sm text-stone-300">
                {round.tradeHistory.map((t) => (
                  <li key={t.id} className="rounded-md border border-stage-700 bg-stage-900 px-3 py-2">
                    Window {t.window}: {t.proposerTeam === 'A' ? view.settings.teamAName : view.settings.teamBName} gave{' '}
                    <strong className="text-stone-100">{t.giveCards.map((c) => c.name).join(', ')}</strong>
                    {t.giveCash > 0 ? ` and $${t.giveCash}` : ''} for{' '}
                    <strong className="text-stone-100">{t.requestCards.map((c) => c.name).join(', ')}</strong>.
                    Accepted by {t.acceptedByName}.
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>

      {viewer.isHost ? (
        <GoldButton
          type="button"
          disabled={busy}
          onClick={() => void send({ type: 'returnToLobby' })}
          className="w-full py-3.5 text-base sm:w-auto"
        >
          Back to lobby for a new round
        </GoldButton>
      ) : (
        <p className="text-sm text-stone-400">The host will bring everyone back to the lobby for a new round.</p>
      )}
    </div>
  );
}
