import { NextResponse } from 'next/server';
import { createRoomSchema, handleError } from '@/lib/server/http';
import { createRoomSession } from '@/lib/server/rooms';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    const { hostName } = createRoomSchema.parse(body ?? {});
    const result = await createRoomSession(hostName);
    return NextResponse.json(result);
  } catch (err) {
    return handleError(err);
  }
}
