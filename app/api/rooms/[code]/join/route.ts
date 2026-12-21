import { NextResponse } from 'next/server';
import { normalizeRoomCode } from '@/lib/client/api';
import { handleError, joinRoomSchema } from '@/lib/server/http';
import { joinRoomSession } from '@/lib/server/rooms';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request, ctx: { params: Promise<{ code: string }> }) {
  try {
    const { code } = await ctx.params;
    const normalized = normalizeRoomCode(code);
    const body = await req.json().catch(() => null);
    const { name, team } = joinRoomSchema.parse(body ?? {});
    const result = await joinRoomSession(normalized, name, team);
    return NextResponse.json(result);
  } catch (err) {
    return handleError(err);
  }
}
