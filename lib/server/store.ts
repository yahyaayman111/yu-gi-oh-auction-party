import type { RoomState } from '@/lib/engine/types';

export interface RoomStore {
  get(code: string): Promise<RoomState | null>;
  /** Creates a room. Returns false when the code is already taken. */
  create(state: RoomState): Promise<boolean>;
  /** Compare-and-swap commit. Returns false when the stored version moved on. */
  commit(code: string, expectedVersion: number, next: RoomState): Promise<boolean>;
}

const ROOM_TTL_SECONDS = 24 * 60 * 60;
const keyFor = (code: string) => `ygo-auction:room:${code}`;
const clone = <T,>(v: T): T => structuredClone(v);

export class InMemoryStore implements RoomStore {
  private rooms = new Map<string, RoomState>();

  async get(code: string): Promise<RoomState | null> {
    const found = this.rooms.get(code);
    return found ? clone(found) : null;
  }

  async create(state: RoomState): Promise<boolean> {
    if (this.rooms.has(state.code)) return false;
    this.rooms.set(state.code, clone(state));
    return true;
  }

  async commit(code: string, expectedVersion: number, next: RoomState): Promise<boolean> {
    const current = this.rooms.get(code);
    if (!current || current.version !== expectedVersion) return false;
    this.rooms.set(code, clone(next));
    return true;
  }
}

const CAS_SCRIPT = `
local current = redis.call('GET', KEYS[1])
if not current then return 0 end
local decoded = cjson.decode(current)
if decoded['version'] ~= tonumber(ARGV[1]) then return 0 end
redis.call('SET', KEYS[1], ARGV[2], 'EX', tonumber(ARGV[3]))
return 1
`;

export class UpstashStore implements RoomStore {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private client: any;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  constructor(client: any) {
    this.client = client;
  }

  async get(code: string): Promise<RoomState | null> {
    const raw = (await this.client.get(keyFor(code))) as unknown;
    if (!raw) return null;
    return (typeof raw === 'string' ? JSON.parse(raw) : raw) as RoomState;
  }

  async create(state: RoomState): Promise<boolean> {
    const result = await this.client.set(keyFor(state.code), JSON.stringify(state), {
      nx: true,
      ex: ROOM_TTL_SECONDS,
    });
    return result === 'OK';
  }

  async commit(code: string, expectedVersion: number, next: RoomState): Promise<boolean> {
    const result = await this.client.eval(
      CAS_SCRIPT,
      [keyFor(code)],
      [expectedVersion, JSON.stringify(next), ROOM_TTL_SECONDS],
    );
    return Number(result) === 1;
  }
}

let cached: RoomStore | null = null;

export async function getStore(): Promise<RoomStore> {
  if (cached) return cached;
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (url && token) {
    const { Redis } = await import('@upstash/redis');
    cached = new UpstashStore(new Redis({ url, token }));
    return cached;
  }
  const vercelEnv = process.env.VERCEL_ENV;
  if (vercelEnv === 'production' || vercelEnv === 'preview') {
    throw new Error(
      'Server storage is not configured. Connect Upstash Redis to this project (UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN) and redeploy.',
    );
  }
  cached = new InMemoryStore();
  return cached;
}

/** Test hook: swaps the singleton store. */
export function __setStoreForTests(store: RoomStore | null): void {
  cached = store;
}
