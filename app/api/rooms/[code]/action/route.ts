import { NextResponse } from 'next/server';
import { z } from 'zod';
import { normalizeRoomCode } from '@/lib/client/api';
import { GameError } from '@/lib/engine/types';
import { asClientAction, clientActionSchema, handleError, readSeatAuth } from '@/lib/server/http';
import { applyClientAction } from '@/lib/server/rooms';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const bodySchema = z.object({ action: clientActionSchema });

export async function POST(req: Request, ctx: { params: Promise<{ code: string }> }) {
  try {
    const { code } = await ctx.params;
    const auth = readSeatAuth(req);
    if (!auth) throw new GameError('FORBIDDEN', 'Missing seat credentials. Rejoin the room to continue.');
    const body = await req.json().catch(() => null);
    const { action } = bodySchema.parse(body ?? {});
    const view = await applyClientAction(
      normalizeRoomCode(code),
      auth.playerId,
      auth.token,
      asClientAction(action),
    );
    return NextResponse.json({ view });
  } catch (err) {
    return handleError(err);
  }
}
