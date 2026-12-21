import { NextResponse } from 'next/server';
import { normalizeRoomCode } from '@/lib/client/api';
import { GameError } from '@/lib/engine/types';
import { handleError, readSeatAuth } from '@/lib/server/http';
import { getRoomState } from '@/lib/server/rooms';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: Request, ctx: { params: Promise<{ code: string }> }) {
  try {
    const { code } = await ctx.params;
    const auth = readSeatAuth(req);
    if (!auth) throw new GameError('FORBIDDEN', 'Missing seat credentials. Rejoin the room to continue.');
    const view = await getRoomState(normalizeRoomCode(code), auth.playerId, auth.token);
    return NextResponse.json({ view });
  } catch (err) {
    return handleError(err);
  }
}
