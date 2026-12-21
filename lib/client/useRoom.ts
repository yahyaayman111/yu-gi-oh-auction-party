'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { ClientAction, PublicRoomView, TeamId } from '@/lib/engine/types';
import type { ClientSession, SendAction } from './types';
import { ApiError, fetchState, joinRoom, normalizeRoomCode, sendAction } from './api';

export type RoomStatus = 'joining' | 'connecting' | 'ready' | 'fatal';

export interface StoredSeat {
  playerId: string;
  token: string;
}

export interface UseRoomResult {
  session: ClientSession | null;
  view: PublicRoomView | null;
  status: RoomStatus;
  error: string | null;
  actionError: string | null;
  clearActionError: () => void;
  busy: boolean;
  join: (name: string, team: TeamId) => Promise<boolean>;
  send: SendAction;
  /** Re-runs the initial connection (used by the fatal error screen). */
  retry: () => void;
}

const SEAT_PREFIX = 'ygo-auction:seat:';
export const DISPLAY_NAME_KEY = 'ygo-auction:name';
const POLL_INTERVAL_MS = 1000;

export function seatStorageKey(code: string): string {
  return `${SEAT_PREFIX}${normalizeRoomCode(code)}`;
}

/** Persists the seat so /room/{code} can resume after a refresh or redirect. */
export function saveSeat(code: string, playerId: string, token: string): void {
  if (typeof window === 'undefined') return;
  try {
    const seat: StoredSeat = { playerId, token };
    window.localStorage.setItem(seatStorageKey(code), JSON.stringify(seat));
  } catch {
    // Storage can be unavailable (private mode / quota). The game still works for this visit.
  }
}

export function loadSeat(code: string): StoredSeat | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(seatStorageKey(code));
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return null;
    const { playerId, token } = parsed as Partial<StoredSeat>;
    if (typeof playerId === 'string' && playerId && typeof token === 'string' && token) {
      return { playerId, token };
    }
    return null;
  } catch {
    return null;
  }
}

export function clearSeat(code: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(seatStorageKey(code));
  } catch {
    // Ignore.
  }
}

/** Remembers the last display name so join forms can prefill it. */
export function saveDisplayName(name: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(DISPLAY_NAME_KEY, name.trim());
  } catch {
    // Ignore.
  }
}

export function loadDisplayName(): string {
  if (typeof window === 'undefined') return '';
  try {
    return window.localStorage.getItem(DISPLAY_NAME_KEY) ?? '';
  } catch {
    return '';
  }
}

/**
 * Owns the seat, the latest public view and all polling/action traffic for one room.
 *
 * Polling is deliberately simple: one request in flight at a time, every second while the
 * tab is visible. Views are applied by version so a slow poll can never roll back the
 * result of a fresh action.
 */
export function useRoom(code: string): UseRoomResult {
  const normalizedCode = normalizeRoomCode(code);

  const [session, setSession] = useState<ClientSession | null>(null);
  const [view, setView] = useState<PublicRoomView | null>(null);
  const [status, setStatus] = useState<RoomStatus>('connecting');
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [retryTick, setRetryTick] = useState(0);

  const sessionRef = useRef<ClientSession | null>(null);
  const statusRef = useRef<RoomStatus>('connecting');
  const versionRef = useRef(-1);
  const inFlightRef = useRef(false);
  const busyCountRef = useRef(0);

  const beginBusy = useCallback(() => {
    busyCountRef.current += 1;
    beginBusy();
  }, []);

  const endBusy = useCallback(() => {
    busyCountRef.current = Math.max(0, busyCountRef.current - 1);
    if (busyCountRef.current === 0) setBusy(false);
  }, []);

  const updateStatus = useCallback((next: RoomStatus) => {
    statusRef.current = next;
    setStatus(next);
  }, []);

  const applyView = useCallback((nextView: PublicRoomView) => {
    if (nextView.version < versionRef.current) return false;
    versionRef.current = nextView.version;
    setView(nextView);
    return true;
  }, []);

  const dropSeat = useCallback(
    (message: string) => {
      clearSeat(normalizedCode);
      sessionRef.current = null;
      setSession(null);
      setView(null);
      versionRef.current = -1;
      updateStatus('joining');
      setError(message);
    },
    [normalizedCode, updateStatus],
  );

  const failRoom = useCallback(
    (message: string) => {
      sessionRef.current = null;
      setSession(null);
      setView(null);
      versionRef.current = -1;
      updateStatus('fatal');
      setError(message);
    },
    [updateStatus],
  );

  /* ---------------------------------------------------------------- */
  /* Initial connect / reconnect                                       */
  /* ---------------------------------------------------------------- */

  useEffect(() => {
    let cancelled = false;
    inFlightRef.current = false;
    versionRef.current = -1;
    busyCountRef.current = 0;
    setBusy(false);
    setActionError(null);
    setError(null);
    setView(null);

    if (!normalizedCode) {
      sessionRef.current = null;
      setSession(null);
      updateStatus('fatal');
      setError('This room code is not valid. Double-check the invite link.');
      return () => {
        cancelled = true;
      };
    }

    const seat = loadSeat(normalizedCode);
    if (!seat) {
      sessionRef.current = null;
      setSession(null);
      updateStatus('joining');
      return () => {
        cancelled = true;
      };
    }

    const nextSession: ClientSession = {
      code: normalizedCode,
      playerId: seat.playerId,
      token: seat.token,
    };
    sessionRef.current = nextSession;
    setSession(nextSession);
    updateStatus('connecting');

    void (async () => {
      try {
        const nextView = await fetchState(nextSession);
        if (cancelled) return;
        versionRef.current = nextView.version;
        setView(nextView);
        updateStatus('ready');
      } catch (err) {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 401) {
          dropSeat('Your seat in this room expired. Rejoin with your display name to keep playing.');
        } else if (err instanceof ApiError && err.status === 404) {
          failRoom(`Room ${normalizedCode} does not exist (or it was closed). Check the code with your host.`);
        } else {
          failRoom(err instanceof Error ? err.message : 'Could not connect to the room.');
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [normalizedCode, retryTick, updateStatus, dropSeat, failRoom]);

  /* ---------------------------------------------------------------- */
  /* Polling while visible                                             */
  /* ---------------------------------------------------------------- */

  useEffect(() => {
    if (!session) return;
    let cancelled = false;

    const poll = async () => {
      if (cancelled || inFlightRef.current) return;
      if (statusRef.current !== 'ready' && statusRef.current !== 'connecting') return;
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;

      inFlightRef.current = true;
      try {
        const nextView = await fetchState(session);
        if (cancelled) return;
        if (applyView(nextView) && statusRef.current === 'connecting') {
          updateStatus('ready');
        }
      } catch (err) {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 401) {
          dropSeat('Your seat in this room expired. Rejoin to continue.');
        } else if (err instanceof ApiError && err.status === 404) {
          failRoom(`Room ${normalizedCode} no longer exists.`);
        }
        // Network blips are ignored: the next tick simply tries again.
      } finally {
        inFlightRef.current = false;
      }
    };

    const interval = window.setInterval(() => {
      void poll();
    }, POLL_INTERVAL_MS);

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') void poll();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [session, normalizedCode, applyView, updateStatus, dropSeat, failRoom]);

  /* ---------------------------------------------------------------- */
  /* Join                                                              */
  /* ---------------------------------------------------------------- */

  const join = useCallback(
    async (name: string, team: TeamId): Promise<boolean> => {
      const trimmed = name.trim();
      if (!trimmed) {
        setError('Enter a display name to join the room.');
        return false;
      }
      beginBusy();
      setError(null);
      setActionError(null);
      try {
        const { session: nextSession, view: nextView } = await joinRoom(normalizedCode, trimmed, team);
        saveSeat(nextSession.code, nextSession.playerId, nextSession.token);
        saveDisplayName(trimmed);
        sessionRef.current = nextSession;
        versionRef.current = nextView.version;
        setSession(nextSession);
        setView(nextView);
        updateStatus('ready');
        return true;
      } catch (err) {
        if (err instanceof ApiError && err.status === 404) {
          setError(`Room ${normalizedCode} does not exist. Check the code with your host.`);
        } else {
          setError(err instanceof Error ? err.message : 'Could not join the room.');
        }
        return false;
      } finally {
        endBusy();
      }
    },
    [normalizedCode, updateStatus, beginBusy, endBusy],
  );

  /* ---------------------------------------------------------------- */
  /* Actions                                                           */
  /* ---------------------------------------------------------------- */

  const send = useCallback<SendAction>(
    async (action: ClientAction): Promise<boolean> => {
      const current = sessionRef.current;
      if (!current) {
        setActionError('You are not seated in this room anymore.');
        return false;
      }

      beginBusy();
      setActionError(null);
      try {
        const nextView = await sendAction(current, action);
        applyView(nextView);
        if (statusRef.current !== 'ready') updateStatus('ready');
        return true;
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          dropSeat('Your seat expired. Rejoin to continue.');
          return false;
        }
        if (err instanceof ApiError && err.status === 404) {
          failRoom(`Room ${normalizedCode} no longer exists.`);
          return false;
        }

        setActionError(err instanceof Error ? err.message : 'That action could not be completed.');

        // Conflicts (409) or validation races: pull a fresh snapshot so the table catches up.
        void (async () => {
          try {
            const fresh = await fetchState(current);
            applyView(fresh);
          } catch {
            // Ignore: the regular poll will retry.
          }
        })();

        return false;
      } finally {
        endBusy();
      }
    },
    [normalizedCode, applyView, updateStatus, dropSeat, failRoom, beginBusy, endBusy],
  );

  const clearActionError = useCallback(() => setActionError(null), []);
  const retry = useCallback(() => setRetryTick((tick) => tick + 1), []);

  return {
    session,
    view,
    status,
    error,
    actionError,
    clearActionError,
    busy,
    join,
    send,
    retry,
  };
}
