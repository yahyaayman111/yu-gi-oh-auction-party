'use client';

import { useEffect, useState } from 'react';
import type { RoomScreenProps } from '@/lib/client/types';
import { LIMITS, type CardTypeMode, type RoundSettings, type TeamId } from '@/lib/engine/types';
import { Chip, cx, FieldLabel, GhostButton, GoldButton, inputClass, SectionTitle, teamDot } from '../ui';

const MODE_OPTIONS: Array<{ value: CardTypeMode; label: string; hint: string }> = [
  { value: 'monsters', label: 'Monsters only', hint: 'Creatures of every flavour' },
  { value: 'mixed', label: 'Mixed', hint: 'Monsters, spells and traps' },
  { value: 'spells_traps', label: 'Spells and traps', hint: 'No monsters at all' },
];

function Roster({ view, team }: { view: RoomScreenProps['view']; team: TeamId }) {
  const players = view.players.filter((p) => p.team === team);
  return (
    <div className="panel rounded-lg p-4">
      <div className="flex items-center gap-2">
        <span className={cx('h-3 w-3 rounded-full', teamDot(team))} aria-hidden />
        <h3 className="font-display font-bold text-stone-100">
          {team === 'A' ? view.settings.teamAName : view.settings.teamBName}
        </h3>
        <span className="ml-auto text-xs text-stone-400">
          {players.length} {players.length === 1 ? 'player' : 'players'}
        </span>
      </div>
      <ul className="mt-3 space-y-1.5">
        {players.length === 0 ? (
          <li className="text-sm text-stone-500 italic">Waiting for a player to join…</li>
        ) : (
          players.map((p) => (
            <li key={p.id} className="flex items-center gap-2 text-sm text-stone-200">
              <span className="truncate">{p.name}</span>
              {p.isHost ? <Chip tone="gold">Host</Chip> : null}
              {view.viewer?.playerId === p.id ? <Chip>You</Chip> : null}
            </li>
          ))
        )}
      </ul>
    </div>
  );
}

export default function Lobby({ view, send, busy }: RoomScreenProps) {
  const isHost = Boolean(view.viewer?.isHost);
  const [draft, setDraft] = useState<RoundSettings>(view.settings);
  const [copied, setCopied] = useState(false);
  const [justSaved, setJustSaved] = useState(false);

  // Keep the form in step with the server, but never stomp on a host mid-typing:
  // primitive values change here only when the saved settings actually change.
  const s = view.settings;
  useEffect(() => {
    setDraft((prev) =>
      prev.teamAName === s.teamAName &&
      prev.teamBName === s.teamBName &&
      prev.totalLots === s.totalLots &&
      prev.startingBudget === s.startingBudget &&
      prev.cardTypeMode === s.cardTypeMode
        ? prev
        : { ...s },
    );
  }, [s.teamAName, s.teamBName, s.totalLots, s.startingBudget, s.cardTypeMode]);

  const dirty =
    draft.teamAName !== s.teamAName ||
    draft.teamBName !== s.teamBName ||
    draft.totalLots !== s.totalLots ||
    draft.startingBudget !== s.startingBudget ||
    draft.cardTypeMode !== s.cardTypeMode;

  const teamAPlayers = view.players.filter((p) => p.team === 'A').length;
  const teamBPlayers = view.players.filter((p) => p.team === 'B').length;
  const bothTeamsIn = teamAPlayers > 0 && teamBPlayers > 0;

  async function saveSettings() {
    const ok = await send({ type: 'updateSettings', settings: draft });
    if (ok) {
      setJustSaved(true);
      window.setTimeout(() => setJustSaved(false), 2000);
    }
  }

  async function copyInvite() {
    const url = `${window.location.origin}/room/${view.code}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="animate-rise mx-auto w-full max-w-3xl">
      <div className="panel panel-gold rounded-xl p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <SectionTitle sub="Share this code or the invite link. Seats lock once the round starts.">
              Lobby
            </SectionTitle>
          </div>
          <div className="text-right">
            <p className="text-[11px] font-bold tracking-widest text-stone-400 uppercase">Room code</p>
            <p className="font-display text-3xl font-black tracking-[0.2em] text-gold-200">{view.code}</p>
          </div>
        </div>

        <div className="mt-2 flex flex-wrap gap-2">
          <GhostButton type="button" onClick={() => void copyInvite()} disabled={copied}>
            {copied ? 'Link copied' : 'Copy invite link'}
          </GhostButton>
          <Chip>
            ${s.startingBudget} per team · {s.totalLots} lots ·{' '}
            {MODE_OPTIONS.find((m) => m.value === s.cardTypeMode)?.label}
          </Chip>
          <Chip tone="gold">Next up: round {view.roundCount + 1}</Chip>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <Roster view={view} team="A" />
          <Roster view={view} team="B" />
        </div>

        {isHost ? (
          <form
            className="mt-6 space-y-5"
            onSubmit={(e) => {
              e.preventDefault();
              void saveSettings();
            }}
          >
            <div className="gold-rule" aria-hidden />
            <h3 className="font-display font-bold text-gold-200">Round settings</h3>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <FieldLabel htmlFor="team-a-name">Team A name</FieldLabel>
                <input
                  id="team-a-name"
                  value={draft.teamAName}
                  maxLength={LIMITS.teamNameMax}
                  onChange={(e) => setDraft({ ...draft, teamAName: e.target.value })}
                  className={inputClass}
                />
              </div>
              <div>
                <FieldLabel htmlFor="team-b-name">Team B name</FieldLabel>
                <input
                  id="team-b-name"
                  value={draft.teamBName}
                  maxLength={LIMITS.teamNameMax}
                  onChange={(e) => setDraft({ ...draft, teamBName: e.target.value })}
                  className={inputClass}
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <FieldLabel htmlFor="total-lots">
                  Lots per round: <span className="text-stone-100 normal-case">{draft.totalLots}</span>
                </FieldLabel>
                <input
                  id="total-lots"
                  type="range"
                  min={LIMITS.totalLots.min}
                  max={LIMITS.totalLots.max}
                  step={1}
                  value={draft.totalLots}
                  onChange={(e) => setDraft({ ...draft, totalLots: Number(e.target.value) })}
                  className="w-full accent-[#e9bc4a]"
                />
                <div className="flex justify-between text-xs text-stone-500">
                  <span>{LIMITS.totalLots.min}</span>
                  <span>{LIMITS.totalLots.max}</span>
                </div>
              </div>
              <div>
                <FieldLabel htmlFor="budget">
                  Starting budget: <span className="text-stone-100 normal-case">${draft.startingBudget}</span>
                </FieldLabel>
                <input
                  id="budget"
                  type="range"
                  min={LIMITS.startingBudget.min}
                  max={LIMITS.startingBudget.max}
                  step={10}
                  value={draft.startingBudget}
                  onChange={(e) => setDraft({ ...draft, startingBudget: Number(e.target.value) })}
                  className="w-full accent-[#e9bc4a]"
                />
                <div className="flex justify-between text-xs text-stone-500">
                  <span>${LIMITS.startingBudget.min}</span>
                  <span>${LIMITS.startingBudget.max}</span>
                </div>
              </div>
            </div>

            <div>
              <p className="mb-1.5 text-xs font-bold tracking-widest text-gold-300 uppercase">Card types</p>
              <div className="grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Card type mode">
                {MODE_OPTIONS.map((m) => (
                  <button
                    key={m.value}
                    type="button"
                    role="radio"
                    aria-checked={draft.cardTypeMode === m.value}
                    onClick={() => setDraft({ ...draft, cardTypeMode: m.value })}
                    className={cx(
                      'rounded-md border px-3 py-2.5 text-left transition',
                      draft.cardTypeMode === m.value
                        ? 'border-gold-400 bg-gold-400/10'
                        : 'border-stage-600 bg-stage-900 hover:border-stone-400',
                    )}
                  >
                    <span className="block text-sm font-bold text-stone-100">{m.label}</span>
                    <span className="block text-xs text-stone-400">{m.hint}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <GhostButton type="submit" disabled={busy || !dirty}>
                {justSaved ? 'Saved' : 'Save settings'}
              </GhostButton>
              {dirty ? <span className="text-xs text-stone-400">Unsaved changes</span> : null}
            </div>
          </form>
        ) : (
          <p className="mt-6 rounded-md border border-stage-600 bg-stage-900 px-3 py-2.5 text-sm text-stone-300">
            The host controls the settings and the flow. You can bid, propose trades and argue
            your collection like everyone else.
          </p>
        )}

        <details className="mt-6 rounded-md border border-stage-700 bg-stage-900 px-4 py-3 text-sm text-stone-300">
          <summary className="cursor-pointer font-bold text-stone-100">How a round works</summary>
          <ul className="mt-2 list-disc space-y-1 pl-5 leading-relaxed">
            <li>The host opens each lot. Anyone can raise by $1, $2 or $5. You cannot outbid your own team.</li>
            <li>No bids when the host closes means the card is discarded for good.</li>
            <li>One more challenge word appears after every two finished lots. Two words always stay hidden.</li>
            <li>After half the lots there is a trade window with cards and leftover cash. The last window is cards only.</li>
            <li>There is no scoring. At the reveal both teams argue out loud about whose collection fits the secret challenge best.</li>
          </ul>
        </details>

        <div className="mt-7">
          {isHost ? (
            <>
              <GoldButton
                type="button"
                disabled={busy || !bothTeamsIn || dirty}
                onClick={() => void send({ type: 'startRound' })}
                className="w-full py-3.5 text-base"
              >
                Start round
              </GoldButton>
              <p className="mt-2 text-center text-xs text-stone-400">
                {!bothTeamsIn
                  ? 'Waiting for at least one player on each team before the round can start.'
                  : dirty
                    ? 'Save your settings first, then start the round.'
                    : 'The secret challenge and the lots are locked in the moment the round starts.'}
              </p>
            </>
          ) : (
            <p className="text-center text-sm text-stone-400">Waiting for the host to start the round…</p>
          )}
        </div>
      </div>
    </div>
  );
}
