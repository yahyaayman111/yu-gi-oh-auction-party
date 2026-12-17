import type { ClientAction, PublicRoomView, TeamId } from '@/lib/engine/types';
import type { ClientSession } from './types';

const NETWORK_MESSAGE = 'Could not reach the game server. Check your connection and try again.';
const GENERIC_MESSAGE = 'Something went wrong. Please try again.';
const BAD_RESPONSE_MESSAGE = 'The server sent an unexpected response. Please try again.';

/** Error thrown by every helper in this module. `status === 0` means the network failed. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

/** Turns any thrown value into a human-readable message for inline form errors. */
export function errorMessage(error: unknown, fallback: string = GENERIC_MESSAGE): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}

/** Room codes are 5 chars, uppercase, letters and digits only. */
export function normalizeRoomCode(code: string): string {
  return (code ?? '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
}

type JsonRecord = Record<string, unknown>;

function asRecord(value: unknown): JsonRecord | null {
  return typeof value === 'object' && value !== null ? (value as JsonRecord) : null;
}

function isRoomView(value: unknown): value is PublicRoomView {
  const rec = asRecord(value);
  return (
    rec !== null &&
    typeof rec.code === 'string' &&
    typeof rec.version === 'number' &&
    typeof rec.phase === 'string' &&
    Array.isArray(rec.players) &&
    asRecord(rec.settings) !== null &&
    asRecord(rec.teams) !== null
  );
}

interface RequestOptions {
  method?: 'GET' | 'POST';
  body?: unknown;
  headers?: Record<string, string>;
}

async function request(path: string, options: RequestOptions = {}): Promise<unknown> {
  const { method = 'GET', body, headers } = options;

  let response: Response;
  try {
    response = await fetch(path, {
      method,
      cache: 'no-store',
      headers: {
        accept: 'application/json',
        ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
        ...headers,
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal:
        typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
          ? AbortSignal.timeout(12_000)
          : undefined,
    });
  } catch {
    throw new ApiError(0, 'NETWORK', NETWORK_MESSAGE);
  }

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const error = asRecord(payload)?.error;
    const errorRecord = asRecord(error);
    const code = typeof errorRecord?.code === 'string' ? errorRecord.code : 'ERROR';
    let message = '';
    if (typeof errorRecord?.message === 'string') {
      message = errorRecord.message;
    } else if (typeof error === 'string') {
      message = error;
    }
    if (!message) {
      message =
        response.status === 409
          ? 'The room changed at the same time — refreshing so you can try again.'
          : GENERIC_MESSAGE;
    }
    throw new ApiError(response.status, code, message);
  }

  return payload;
}

function authHeaders(session: ClientSession): Record<string, string> {
  return {
    'x-player-id': session.playerId,
    'x-seat-token': session.token,
  };
}

function parseSessionPayload(payload: unknown): { session: ClientSession; view: PublicRoomView } {
  const rec = asRecord(payload);
  const view = rec?.view;
  if (
    !rec ||
    typeof rec.code !== 'string' ||
    typeof rec.playerId !== 'string' ||
    typeof rec.token !== 'string' ||
    !isRoomView(view)
  ) {
    throw new ApiError(500, 'BAD_RESPONSE', BAD_RESPONSE_MESSAGE);
  }
  return {
    session: { code: rec.code, playerId: rec.playerId, token: rec.token },
    view,
  };
}

function parseViewPayload(payload: unknown): PublicRoomView {
  const view = asRecord(payload)?.view;
  if (!isRoomView(view)) {
    throw new ApiError(500, 'BAD_RESPONSE', BAD_RESPONSE_MESSAGE);
  }
  return view;
}

/** POST /api/rooms — creates a room and seats the caller as the Team A host. */
export async function createRoom(
  hostName: string,
): Promise<{ session: ClientSession; view: PublicRoomView }> {
  const payload = await request('/api/rooms', {
    method: 'POST',
    body: { hostName: hostName.trim() },
  });
  return parseSessionPayload(payload);
}

/** POST /api/rooms/{code}/join — joins an existing room on the chosen team. */
export async function joinRoom(
  code: string,
  name: string,
  team: TeamId,
): Promise<{ session: ClientSession; view: PublicRoomView }> {
  const normalized = normalizeRoomCode(code);
  const payload = await request(`/api/rooms/${encodeURIComponent(normalized)}/join`, {
    method: 'POST',
    body: { name: name.trim(), team },
  });
  return parseSessionPayload(payload);
}

/** GET /api/rooms/{code}/state — full public snapshot for the seated player. */
export async function fetchState(session: ClientSession): Promise<PublicRoomView> {
  const payload = await request(`/api/rooms/${encodeURIComponent(session.code)}/state`, {
    headers: authHeaders(session),
  });
  return parseViewPayload(payload);
}

/** POST /api/rooms/{code}/action — sends one game action and returns the fresh view. */
export async function sendAction(
  session: ClientSession,
  action: ClientAction,
): Promise<PublicRoomView> {
  const payload = await request(`/api/rooms/${encodeURIComponent(session.code)}/action`, {
    method: 'POST',
    headers: authHeaders(session),
    body: { action },
  });
  return parseViewPayload(payload);
}
