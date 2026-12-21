import type { ButtonHTMLAttributes, ReactNode } from 'react';
import type { TeamId } from '@/lib/engine/types';

export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ');
}

export function teamLabel(team: TeamId, aName: string, bName: string): string {
  return team === 'A' ? aName : bName;
}

export function teamAccent(team: TeamId): string {
  return team === 'A' ? 'text-sky-300' : 'text-red-300';
}

export function teamBorder(team: TeamId): string {
  return team === 'A' ? 'border-sky-400/50' : 'border-red-400/50';
}

export function teamDot(team: TeamId): string {
  return team === 'A' ? 'bg-sky-400' : 'bg-red-400';
}

export function GoldButton(props: ButtonHTMLAttributes<HTMLButtonElement>) {
  const { className, ...rest } = props;
  return (
    <button
      {...rest}
      className={cx(
        'btn-gold rounded-md px-4 py-2.5 text-sm font-bold tracking-wide uppercase transition disabled:cursor-not-allowed disabled:opacity-40',
        className,
      )}
    />
  );
}

export function GhostButton(props: ButtonHTMLAttributes<HTMLButtonElement>) {
  const { className, ...rest } = props;
  return (
    <button
      {...rest}
      className={cx(
        'rounded-md border border-stage-600 bg-stage-800 px-4 py-2.5 text-sm font-semibold text-stone-100 transition hover:border-gold-400/60 hover:bg-stage-700 disabled:cursor-not-allowed disabled:opacity-40',
        className,
      )}
    />
  );
}

export function DangerButton(props: ButtonHTMLAttributes<HTMLButtonElement>) {
  const { className, ...rest } = props;
  return (
    <button
      {...rest}
      className={cx(
        'rounded-md border border-red-400/40 bg-red-950/60 px-4 py-2.5 text-sm font-semibold text-red-100 transition hover:border-red-300/70 disabled:cursor-not-allowed disabled:opacity-40',
        className,
      )}
    />
  );
}

export function FieldLabel({ children, htmlFor }: { children: ReactNode; htmlFor?: string }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 block text-xs font-bold tracking-widest text-gold-300 uppercase">
      {children}
    </label>
  );
}

export const inputClass =
  'w-full rounded-md border border-stage-600 bg-stage-900 px-3 py-2.5 text-base text-stone-100 placeholder:text-stone-500 focus:border-gold-400';

export function Chip({ children, tone = 'plain' }: { children: ReactNode; tone?: 'plain' | 'gold' | 'red' }) {
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold',
        tone === 'gold' && 'border-gold-400/50 bg-gold-400/10 text-gold-200',
        tone === 'red' && 'border-red-400/40 bg-red-950/50 text-red-200',
        tone === 'plain' && 'border-stage-600 bg-stage-800 text-stone-200',
      )}
    >
      {children}
    </span>
  );
}

export function SectionTitle({ children, sub }: { children: ReactNode; sub?: string }) {
  return (
    <div className="mb-3">
      <h2 className="font-display text-lg font-bold tracking-wide text-gold-200">{children}</h2>
      {sub ? <p className="mt-0.5 text-sm text-stone-400">{sub}</p> : null}
    </div>
  );
}
