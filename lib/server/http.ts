import { NextResponse } from 'next/server';
import { z } from 'zod';
import { GameError, type ClientAction } from '@/lib/engine/types';

export function jsonError(status: number, code: string, message: string): NextResponse {
  return NextResponse.json({ error: { code, message } }, { status });
}

/** Maps engine and validation errors to HTTP responses. Secrets never leak into messages. */
export function handleError(err: unknown): NextResponse {
  if (err instanceof GameError) {
    const status =
      err.code === 'INVALID' ? 400 :
      err.code === 'FORBIDDEN' ? 401 :
      err.code === 'NOT_FOUND' ? 404 : 409;
    return jsonError(status, err.code, err.message);
  }
  if (err instanceof z.ZodError) {
    const first = err.issues[0];
    const path = first?.path.join('.');
    const message = first
      ? `${path ? `${path}: ` : ''}${first.message}`
      : 'Please check the form and try again.';
    return jsonError(400, 'INVALID', message);
  }
  const message = err instanceof Error ? err.message : 'Something went wrong. Please try again.';
  const isConfig = message.toLowerCase().includes('storage is not configured');
  if (isConfig) return jsonError(500, 'CONFIG', message);
  console.error('Unhandled error:', err);
  return jsonError(500, 'ERROR', 'Something went wrong on the server. Please try again in a moment.');
}

export function readSeatAuth(req: Request): { playerId: string; token: string } | null {
  const playerId = req.headers.get('x-player-id');
  const token = req.headers.get('x-seat-token');
  if (!playerId || !token) return null;
  return { playerId, token };
}

const settingsSchema = z.object({
  teamAName: z.string().min(1, 'Team A name cannot be empty').max(24).optional(),
  teamBName: z.string().min(1, 'Team B name cannot be empty').max(24).optional(),
  totalLots: z.number().int().min(6).max(12).optional(),
  startingBudget: z.number().int().min(10).max(500).optional(),
  cardTypeMode: z.enum(['monsters', 'mixed', 'spells_traps']).optional(),
});

const cardIds = z.array(z.number().int().positive()).max(24);

export const clientActionSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('updateSettings'), settings: settingsSchema }),
  z.object({ type: z.literal('startRound') }),
  z.object({ type: z.literal('placeBid'), increment: z.union([z.literal(1), z.literal(2), z.literal(5)]) }),
  z.object({ type: z.literal('closeBidding') }),
  z.object({ type: z.literal('continueAfterLot') }),
  z.object({
    type: z.literal('proposeOffer'),
    giveCardIds: cardIds,
    giveCash: z.number().int().min(0).max(100000),
    requestCardIds: cardIds,
  }),
  z.object({ type: z.literal('withdrawOffer') }),
  z.object({ type: z.literal('declineOffer') }),
  z.object({ type: z.literal('acceptOffer'), offerId: z.string().min(1).max(80) }),
  z.object({ type: z.literal('closeTradeWindow') }),
  z.object({ type: z.literal('returnToLobby') }),
]);

export const createRoomSchema = z.object({
  hostName: z.string().trim().min(1, 'Enter a display name').max(20, 'Name is too long'),
});

export const joinRoomSchema = z.object({
  name: z.string().trim().min(1, 'Enter a display name').max(20, 'Name is too long'),
  team: z.enum(['A', 'B'], { message: 'Pick Team A or Team B' }),
});


export function asClientAction(value: z.infer<typeof clientActionSchema>): ClientAction {
  return value as unknown as ClientAction;
}
