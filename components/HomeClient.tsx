'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createRoom, errorMessage, joinRoom, normalizeRoomCode } from '@/lib/client/api';
import { loadDisplayName, saveDisplayName, saveSeat } from '@/lib/client/useRoom';
import type { TeamId } from '@/lib/engine/types';
import { cx, FieldLabel, GoldButton, inputClass } from './ui';

const HERO_CARDS = [
  { id: 46986414, name: 'Dark Magician', rotate: '-8deg', z: 2 },
  { id: 89631139, name: 'Blue-Eyes White Dragon', rotate: '0deg', z: 3 },
  { id: 33396948, name: 'Exodia the Forbidden One', rotate: '8deg', z: 1 },
];

function HeroCard({ id, name, rotate, z }: { id: number; name: string; rotate: string; z: number }) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`https://images.ygoprodeck.com/images/cards_small/${id}.jpg`}
      alt={name}
      draggable={false}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="w-28 rounded-lg border border-black/70 shadow-[0_18px_40px_rgba(0,0,0,0.6)] sm:w-36"
      style={{ transform: `rotate(${rotate})`, zIndex: z }}
    />
  );
}

function TeamPicker({
  value,
  onChange,
  idPrefix,
}: {
  value: TeamId;
  onChange: (t: TeamId) => void;
  idPrefix: string;
}) {
  return (
    <div>
      <FieldLabel htmlFor={`${idPrefix}-a`}>Your team</FieldLabel>
      <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Choose a team">
        {(['A', 'B'] as TeamId[]).map((t) => (
          <button
            key={t}
            id={`${idPrefix}-${t.toLowerCase()}`}
            type="button"
            role="radio"
            aria-checked={value === t}
            onClick={() => onChange(t)}
            className={cx(
              'rounded-md border px-3 py-2.5 text-sm font-bold transition',
              value === t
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
  );
}

export default function HomeClient() {
  const router = useRouter();
  const [tab, setTab] = useState<'create' | 'join'>('create');

  const [hostName, setHostName] = useState(() => loadDisplayName());
  const [joinName, setJoinName] = useState(() => loadDisplayName());
  const [code, setCode] = useState('');
  const [team, setTeam] = useState<TeamId>('B');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onCreate() {
    setError(null);
    if (!hostName.trim()) {
      setError('Enter a display name to create a room.');
      return;
    }
    setBusy(true);
    try {
      const { session } = await createRoom(hostName.trim());
      saveSeat(session.code, session.playerId, session.token);
      saveDisplayName(hostName.trim());
      router.push(`/room/${session.code}`);
    } catch (err) {
      setError(errorMessage(err, 'Could not create the room. Try again.'));
    } finally {
      setBusy(false);
    }
  }

  async function onJoin() {
    setError(null);
    const normalized = normalizeRoomCode(code);
    if (normalized.length !== 5) {
      setError('Room codes are 5 characters. Check the code and try again.');
      return;
    }
    if (!joinName.trim()) {
      setError('Enter a display name to join.');
      return;
    }
    setBusy(true);
    try {
      const { session } = await joinRoom(normalized, joinName.trim(), team);
      saveSeat(session.code, session.playerId, session.token);
      saveDisplayName(joinName.trim());
      router.push(`/room/${session.code}`);
    } catch (err) {
      setError(errorMessage(err, 'Could not join that room.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="stage-bg mx-auto flex min-h-screen w-full max-w-5xl flex-col items-center px-4 pt-12 pb-10 sm:pt-16">
      <p className="mb-3 text-xs font-bold tracking-[0.3em] text-gold-400 uppercase">
        Two teams · One secret challenge · No score, just pride
      </p>
      <h1 className="font-display text-center text-4xl leading-none font-black text-gold-200 text-glow-gold sm:text-6xl">
        Yu-Gi-Oh!
      </h1>
      <p className="font-display mt-1 text-center text-xl font-bold tracking-[0.22em] text-stone-100 uppercase sm:text-2xl">
        Auction Party
      </p>

      <div className="mt-7 flex items-end justify-center" aria-hidden>
        {HERO_CARDS.map((c) => (
          <HeroCard key={c.id} {...c} />
        ))}
      </div>

      <p className="mt-7 max-w-xl text-center text-base leading-relaxed text-stone-300">
        Both teams share a $50 war chest and bid on real cards while a secret challenge is
        revealed word by word. Buy the cards that fit the hidden challenge, trade at the
        halfway mark, then argue your collection at the reveal.
      </p>

      <div className="panel panel-gold mt-9 w-full max-w-lg rounded-xl p-5 sm:p-6">
        <div className="mb-5 grid grid-cols-2 gap-2" role="tablist" aria-label="Create or join a room">
          {(['create', 'join'] as const).map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={tab === t}
              onClick={() => {
                setTab(t);
                setError(null);
              }}
              className={cx(
                'rounded-md border px-3 py-2.5 text-sm font-bold tracking-wide uppercase transition',
                tab === t
                  ? 'border-gold-400 bg-gold-400/15 text-gold-200'
                  : 'border-stage-600 bg-stage-900 text-stone-300 hover:border-stone-400',
              )}
            >
              {t === 'create' ? 'Create a room' : 'Join a room'}
            </button>
          ))}
        </div>

        {tab === 'create' ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void onCreate();
            }}
            className="space-y-4"
          >
            <div>
              <FieldLabel htmlFor="host-name">Your display name</FieldLabel>
              <input
                id="host-name"
                value={hostName}
                onChange={(e) => setHostName(e.target.value)}
                maxLength={20}
                placeholder="e.g. Seto"
                autoComplete="name"
                className={inputClass}
              />
              <p className="mt-1.5 text-xs text-stone-400">
                You host the room and play on Team A. Share the room code with Team B.
              </p>
            </div>
            <GoldButton type="submit" disabled={busy} className="w-full py-3 text-base">
              {busy ? 'Creating room…' : 'Create room'}
            </GoldButton>
          </form>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void onJoin();
            }}
            className="space-y-4"
          >
            <div>
              <FieldLabel htmlFor="join-code">Room code</FieldLabel>
              <input
                id="join-code"
                value={code}
                onChange={(e) => setCode(normalizeRoomCode(e.target.value))}
                maxLength={5}
                placeholder="ABC12"
                autoCapitalize="characters"
                autoCorrect="off"
                spellCheck={false}
                className={cx(inputClass, 'font-mono text-lg tracking-[0.35em] uppercase')}
              />
            </div>
            <div>
              <FieldLabel htmlFor="join-name">Your display name</FieldLabel>
              <input
                id="join-name"
                value={joinName}
                onChange={(e) => setJoinName(e.target.value)}
                maxLength={20}
                placeholder="e.g. Joey"
                autoComplete="name"
                className={inputClass}
              />
            </div>
            <TeamPicker value={team} onChange={setTeam} idPrefix="join-team" />
            <GoldButton type="submit" disabled={busy} className="w-full py-3 text-base">
              {busy ? 'Joining…' : 'Join room'}
            </GoldButton>
          </form>
        )}

        {error ? (
          <p role="alert" className="mt-4 rounded-md border border-red-400/40 bg-red-950/50 px-3 py-2.5 text-sm text-red-100">
            {error}
          </p>
        ) : null}
      </div>

      <section className="mt-10 grid w-full max-w-3xl gap-3 sm:grid-cols-3" aria-label="How it works">
        {[
          {
            step: '1',
            title: 'Bid blind',
            body: 'Cards hit the block one at a time. Raise by $1, $2 or $5. The host closes each lot.',
          },
          {
            step: '2',
            title: 'Read the hints',
            body: 'One more word of the secret challenge drops after every two lots. At least two words stay hidden.',
          },
          {
            step: '3',
            title: 'Trade, then reveal',
            body: 'Swap cards and cash at the halfway mark, swap cards again at the end, then hear the full challenge.',
          },
        ].map((s) => (
          <div key={s.step} className="panel rounded-lg p-4">
            <p className="font-display text-2xl font-black text-gold-400">{s.step}</p>
            <h3 className="mt-1 font-display font-bold text-stone-100">{s.title}</h3>
            <p className="mt-1 text-sm leading-relaxed text-stone-400">{s.body}</p>
          </div>
        ))}
      </section>

      <footer className="mt-10 max-w-xl text-center text-xs leading-relaxed text-stone-500">
        <p>No accounts. Open the same link on as many phones as you like per team. Reloading keeps your seat.</p>
        <p className="mt-2">
          Fan-made and non-commercial. Not affiliated with Konami. Card data and images via YGOPRODeck.
        </p>
      </footer>
    </main>
  );
}
