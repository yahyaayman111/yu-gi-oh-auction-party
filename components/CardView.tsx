'use client';

import { useState } from 'react';
import type { CardData } from '@/lib/cards/types';
import { cx } from './ui';

const FRAME_TINT: Record<string, string> = {
  normal: 'from-amber-200 to-amber-600',
  effect: 'from-orange-300 to-orange-700',
  fusion: 'from-purple-300 to-purple-700',
  ritual: 'from-sky-300 to-blue-700',
  synchro: 'from-stone-100 to-stone-400',
  xyz: 'from-stone-600 to-black',
  link: 'from-indigo-300 to-indigo-800',
  spell: 'from-emerald-300 to-emerald-700',
  trap: 'from-pink-300 to-pink-700',
};

export function frameTint(card: CardData): string {
  return FRAME_TINT[card.frameType] ?? 'from-stone-300 to-stone-600';
}

export function isMonster(card: CardData): boolean {
  return card.frameType !== 'spell' && card.frameType !== 'trap';
}

export function CardImage({
  card,
  className,
  planted = false,
}: {
  card: CardData;
  className?: string;
  planted?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  return (
    <div
      className={cx(
        'relative aspect-[421/614] w-full overflow-hidden rounded-lg border bg-stage-800',
        planted ? 'border-gold-400 shadow-[0_0_0_2px_rgba(233,188,74,0.55)]' : 'border-black/60',
        className,
      )}
    >
      {!failed ? (
        // Plain img: card art comes from the YGOPRODeck CDN or a local snapshot.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={card.image}
          alt={card.name}
          loading="lazy"
          draggable={false}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="absolute inset-0 h-full w-full object-cover"
        />
      ) : (
        <div className={cx('absolute inset-0 flex flex-col items-center justify-center gap-2 bg-gradient-to-br p-3 text-center', frameTint(card))}>
          <span className="font-display text-sm leading-tight font-bold text-black/80">{card.name}</span>
          <span className="text-[10px] font-bold tracking-widest text-black/60 uppercase">
            {card.frameType} {card.attribute ?? ''}
          </span>
          {card.atk !== null ? (
            <span className="text-[10px] font-bold text-black/70">
              ATK {card.atk} / DEF {card.def ?? 0}
            </span>
          ) : null}
        </div>
      )}
      {planted ? (
        <span className="absolute top-1.5 left-1.5 rounded-sm bg-gold-400 px-1.5 py-0.5 text-[10px] font-black tracking-wider text-black uppercase">
          Planted
        </span>
      ) : null}
    </div>
  );
}

export function StatLine({ card, className }: { card: CardData; className?: string }) {
  if (!isMonster(card)) {
    return (
      <span className={cx('text-xs font-semibold tracking-wider uppercase', className)}>
        {card.type}
      </span>
    );
  }
  const bits: string[] = [];
  if (card.level !== null) bits.push(card.frameType === 'link' ? `Link ${card.level}` : `Lv ${card.level}`);
  if (card.attribute) bits.push(card.attribute);
  if (card.race) bits.push(card.race);
  const atkDef =
    card.atk !== null ? `ATK ${card.atk} / DEF ${card.def ?? 0}` : 'ATK ? / DEF ?';
  return (
    <span className={cx('text-xs', className)}>
      {bits.join(' · ')}
      {bits.length ? ' · ' : ''}
      <span className="font-bold text-stone-100">{atkDef}</span>
    </span>
  );
}

export function MiniCard({
  card,
  selected = false,
  onToggle,
  planted = false,
}: {
  card: CardData;
  selected?: boolean;
  onToggle?: () => void;
  planted?: boolean;
}) {
  const inner = (
    <>
      <div className="w-12 shrink-0 sm:w-14">
        <CardImage card={card} planted={planted} />
      </div>
      <div className="min-w-0 text-left">
        <p className="truncate text-sm font-semibold text-stone-100">{card.name}</p>
        <StatLine card={card} className="text-stone-400" />
      </div>
      {onToggle ? (
        <span
          aria-hidden
          className={cx(
            'ml-auto flex h-6 w-6 shrink-0 items-center justify-center rounded border text-sm font-black',
            selected ? 'border-gold-400 bg-gold-400 text-black' : 'border-stage-600 bg-stage-800 text-transparent',
          )}
        >
          ✓
        </span>
      ) : null}
    </>
  );
  const cls = cx(
    'flex w-full items-center gap-3 rounded-md border p-2 transition',
    selected ? 'border-gold-400 bg-gold-400/10' : 'border-stage-700 bg-stage-900',
    onToggle ? 'cursor-pointer hover:border-gold-400/60' : '',
  );
  if (onToggle) {
    return (
      <button type="button" onClick={onToggle} aria-pressed={selected} className={cls}>
        {inner}
      </button>
    );
  }
  return <div className={cls}>{inner}</div>;
}


export function CardFacts({ card }: { card: CardData }) {
  const facts: Array<[string, string]> = [];
  if (isMonster(card)) {
    if (card.level !== null) facts.push([card.frameType === 'link' ? 'Link rating' : 'Level', String(card.level)]);
    if (card.attribute) facts.push(['Attribute', card.attribute]);
    if (card.race) facts.push(['Type', card.race]);
    if (card.archetype) facts.push(['Archetype', card.archetype]);
    facts.push(['Frame', card.frameType]);
  } else {
    facts.push(['Card kind', card.type]);
    facts.push(['Frame', card.frameType === 'trap' ? 'Trap' : 'Spell']);
  }
  return (
    <dl className="mx-auto mt-3 grid max-w-md grid-cols-3 gap-2 text-center sm:grid-cols-5" aria-label={`${card.name} facts`}>
      {facts.map(([label, value]) => (
        <div key={label} className="rounded-md border border-stage-600 bg-stage-900 px-2 py-1.5">
          <dt className="text-[10px] font-bold tracking-widest text-stone-500 uppercase">{label}</dt>
          <dd className="truncate text-sm font-bold text-stone-100" title={value}>{value}</dd>
        </div>
      ))}
      {isMonster(card) ? (
        <>
          <div className="rounded-md border border-stage-600 bg-stage-900 px-2 py-1.5">
            <dt className="text-[10px] font-bold tracking-widest text-stone-500 uppercase">Attack</dt>
            <dd className="text-sm font-bold text-gold-200">{card.atk ?? '?'}</dd>
          </div>
          <div className="rounded-md border border-stage-600 bg-stage-900 px-2 py-1.5">
            <dt className="text-[10px] font-bold tracking-widest text-stone-500 uppercase">Defense</dt>
            <dd className="text-sm font-bold text-gold-200">{card.def ?? '?'}</dd>
          </div>
        </>
      ) : null}
    </dl>
  );
}
