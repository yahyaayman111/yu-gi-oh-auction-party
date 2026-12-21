'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRoom, loadDisplayName } from '@/lib/client/useRoom';
import type { TeamId } from '@/lib/engine/types';
import GameScreen from './game/GameScreen';
import Lobby from './lobby/Lobby';
import { cx, FieldLabel, GhostButton, GoldButton, inputClass } from './ui';

function LoadingScreen() {
  return (
    <main className="stage-bg flex min-h-screen items-center justify-center px-4">
      <div className="text-center" role="status" aria-label="Loading room">
        <div className="mx-auto h-10 w-10 animate-spin rounded-full border-2 border-stage-600 border-t-gold-400" />
        <p className="mt-4 text-sm text-stone-300">Connecting to the room…</p>
      </div>
    </main>
  );
}

export default function RoomClient({ code }: { code: string }) {
  const room = useRoom(code);
  const { status, view, error, actionError, clearActionError, busy, retry } = room;
  const [joinName, setJoinName] = useState(() => loadDisplayName());
  const [joinTeam, setJoinTeam] = useState<TeamId>('B');
  const [joinError, setJoinError] = useState<string | null>(null);

  if (status === 'connecting') return <LoadingScreen />;

  if (status === 'fatal') {
    return (
      <main className="stage-bg flex min-h-screen items-center justify-center px-4">
        <div className="panel panel-gold w-full max-w-md rounded-xl p-6 text-center">
          <h1 className="font-display text-xl font-black text-gold-200">Room unavailable</h1>
          <p role="alert" className="mt-3 text-sm leading-relaxed text-stone-200">
            {error ?? 'This room could not be opened.'}
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <GoldButton type="button" onClick={retry}>
              Try again
            </GoldButton>
            <Link
              href="/"
              className="rounded-md border border-stage-600 bg-stage-800 px-4 py-2.5 text-sm font-semibold text-stone-100 hover:border-gold-400/60"
            >
              Back to home
            </Link>
          </div>
        </div>
      </main>
    );
  }

  if (status === 'joining' || !room.session || !view) {
    return (
      <main className="stage-bg flex min-h-screen items-center justify-center px-4 py-10">
        <div className="panel panel-gold w-full max-w-md rounded-xl p-6">
          <p className="text-xs font-bold tracking-[0.3em] text-gold-400 uppercase">Room {code.toUpperCase()}</p>
          <h1 className="font-display mt-2 text-2xl font-black text-stone-50">Join this auction</h1>
          <p className="mt-2 text-sm leading-relaxed text-stone-400">
            Pick a display name and a team. Any number of phones can join the same team, and
            reloading this page keeps your seat.
          </p>
          {error ? (
            <p role="alert" className="mt-4 rounded-md border border-red-400/40 bg-red-950/50 px-3 py-2.5 text-sm text-red-100">
              {error}
            </p>
          ) : null}
          <form
            className="mt-5 space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              setJoinError(null);
              if (!joinName.trim()) {
                setJoinError('Enter a display name to join.');
                return;
              }
              void room.join(joinName.trim(), joinTeam).then((ok) => {
                if (!ok) setJoinError('Could not join. Check the room code with your host, then try again.');
              });
            }}
          >
            <div>
              <FieldLabel htmlFor="room-join-name">Display name</FieldLabel>
              <input
                id="room-join-name"
                value={joinName}
                onChange={(e) => setJoinName(e.target.value)}
                maxLength={20}
                placeholder="e.g. Joey"
                autoComplete="name"
                className={inputClass}
              />
            </div>
            <div>
              <p className="mb-1.5 text-xs font-bold tracking-widest text-gold-300 uppercase">Your team</p>
              <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Choose a team">
                {(['A', 'B'] as TeamId[]).map((t) => (
                  <button
                    key={t}
                    type="button"
                    role="radio"
                    aria-checked={joinTeam === t}
                    onClick={() => setJoinTeam(t)}
                    className={cx(
                      'rounded-md border px-3 py-2.5 text-sm font-bold transition',
                      joinTeam === t
                        ? t === 'A'
                          ? 'border-sky-300 bg-sky-500/20 text-sky-100'
                          : 'border-red-300 bg-red-500/20 text-red-100'
                        : 'border-stage-600 bg-stage-900 text-stone-300 hover:border-stone-400',
                    )}
                  >
                    Team {t}
                  </button>
                ))}
              </div>
            </div>
            {joinError ? (
              <p role="alert" className="rounded-md border border-red-400/40 bg-red-950/50 px-3 py-2.5 text-sm text-red-100">
                {joinError}
              </p>
            ) : null}
            <GoldButton type="submit" disabled={busy} className="w-full py-3 text-base">
              {busy ? 'Joining…' : urlTeamLabel(joinTeam)}
            </GoldButton>
          </form>
          <Link href="/" className="mt-4 block text-center text-sm text-stone-400 underline-offset-4 hover:text-gold-200 hover:underline">
            Back to home
          </Link>
        </div>
      </main>
    );
  }

  const isLobby = view.phase === 'lobby';
  const phaseLabel: Record<string, string> = {
    lobby: 'Lobby',
    lot_open: 'Bidding open',
    lot_result: 'Lot result',
    trade_1: 'Trade window 1',
    trade_2: 'Final trade window',
    revealed: 'Challenge revealed',
  };

  return (
    <main className="stage-bg min-h-screen">
      <header className="border-b border-stage-700 bg-stage-900/80">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-3 px-4 py-3">
          <Link href="/" className="font-display text-sm font-black tracking-wide text-gold-200">
            AUCTION PARTY
          </Link>
          <span className="hidden text-stage-600 sm:inline" aria-hidden>
            |
          </span>
          <p className="text-sm text-stone-300">
            Room <span className="font-mono font-bold tracking-widest text-gold-200">{view.code}</span>
          </p>
          <p className="text-sm text-stone-400">{phaseLabel[view.phase] ?? view.phase}</p>
          {view.viewer ? (
            <p className="ml-auto text-sm text-stone-300">
              You are <strong className="text-stone-50">{view.viewer.name}</strong> on{' '}
              <strong className={view.viewer.team === 'A' ? 'text-sky-300' : 'text-red-300'}>
                {view.viewer.team === 'A' ? view.settings.teamAName : view.settings.teamBName}
              </strong>
              {view.viewer.isHost ? <span className="text-gold-300"> · Host</span> : null}
            </p>
          ) : null}
          <Link href="/" className="text-sm text-stone-400 underline-offset-4 hover:text-gold-200 hover:underline">
            Leave
          </Link>
        </div>
        <div className="gold-rule" aria-hidden />
      </header>

      {actionError ? (
        <div className="mx-auto w-full max-w-6xl px-4 pt-4">
          <div
            role="alert"
            className="flex items-start gap-3 rounded-md border border-red-400/50 bg-red-950/60 px-4 py-3 text-sm text-red-100"
          >
            <p className="flex-1">{actionError}</p>
            <button
              type="button"
              onClick={clearActionError}
              aria-label="Dismiss message"
              className="shrink-0 rounded border border-red-300/40 px-2 py-0.5 text-xs font-bold"
            >
              Dismiss
            </button>
          </div>
        </div>
      ) : null}

      <div className="mx-auto w-full max-w-6xl px-4 py-5">
        {isLobby ? (
          <Lobby view={view} send={room.send} busy={busy} actionError={actionError} clearActionError={clearActionError} />
        ) : (
          <GameScreen view={view} send={room.send} busy={busy} actionError={actionError} clearActionError={clearActionError} />
        )}
      </div>
    </main>
  );
}

function urlTeamLabel(team: TeamId): string {
  return team === 'A' ? 'Join Team A' : 'Join Team B';
}
