import { NextResponse } from 'next/server';
import { getStore } from '@/lib/server/store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Deployment health check for /api/health.
 * Reports whether room storage is wired up, without exposing any secrets.
 */
export async function GET() {
  const redisConfigured = Boolean(
    process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN,
  );
  try {
    const store = await getStore();
    const probe = await store.get('HEALTH_CHECK_CODE');
    return NextResponse.json({
      ok: true,
      storage: redisConfigured ? 'upstash' : probe === null ? 'memory (local dev only)' : 'memory',
      redisConfigured,
    });
  } catch {
    return NextResponse.json(
      { ok: false, storage: 'not configured', redisConfigured },
      { status: 503 },
    );
  }
}
