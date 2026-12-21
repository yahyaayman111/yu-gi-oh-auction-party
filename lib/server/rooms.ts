import { getAllCards, getCardById } from '@/lib/cards';
import { selectLots } from '@/lib/cards/select';
import { generateChallenge, type GeneratedChallenge } from '@/lib/challenge/generator';
import { randomSeed, mulberry32 } from '@/lib/rng';
import {
  GameError,
  type Action,
  type ChallengeSecret,
  type ClientAction,
  type PublicRoomView,
  type RoomState,
  type TeamId,
} from '@/lib/engine/types';
import { addPlayer, applyAction, createRoom } from '@/lib/engine/room';
import { toPublicView } from '@/lib/engine/view';
import { generatePlayerId, generateRoomCode, generateToken, hashToken, tokenMatches } from './auth';
import { getStore, type RoomStore } from './store';

export interface SessionResult {
  code: string;
  playerId: string;
  token: string;
  view: PublicRoomView;
}

const MAX_CODE_ATTEMPTS = 12;
const MAX_CAS_ATTEMPTS = 6;

function now(): number {
  return Date.now();
}

function notFound(code: string): GameError {
  return new GameError('NOT_FOUND', `Room ${code} does not exist or has expired. Check the code with your host.`);
}

function forbidden(): GameError {
  return new GameError('FORBIDDEN', 'That seat could not be verified. Rejoin the room to continue.');
}

function conflict(): GameError {
  return new GameError('CONFLICT', 'The room changed at the same time. Refreshing, try that again.');
}

async function loadRoom(store: RoomStore, code: string): Promise<RoomState> {
  const state = await store.get(code);
  if (!state) throw notFound(code);
  return state;
}

function authenticate(state: RoomState, playerId: string, token: string): void {
  const player = state.players[playerId];
  if (!player || !tokenMatches(token, player.tokenHash)) throw forbidden();
}

function present(state: RoomState, viewerPlayerId: string | null): PublicRoomView {
  return toPublicView(state, viewerPlayerId, getCardById, now());
}

async function resolveStore(injected?: RoomStore): Promise<RoomStore> {
  return injected ?? (await getStore());
}

/* ------------------------------------------------------------------ */
/* Create and join                                                     */
/* ------------------------------------------------------------------ */

export async function createRoomSession(hostName: string, injected?: RoomStore): Promise<SessionResult> {
  const store = await resolveStore(injected);
  const token = generateToken();
  const playerId = generatePlayerId();
  const tokenHash = hashToken(token);
  const at = now();

  for (let attempt = 0; attempt < MAX_CODE_ATTEMPTS; attempt++) {
    const code = generateRoomCode();
    const state = createRoom({ code, hostPlayerId: playerId, hostName, hostTokenHash: tokenHash, now: at });
    const created = await store.create(state);
    if (created) {
      return { code, playerId, token, view: present(state, playerId) };
    }
  }
  throw conflict();
}

export async function joinRoomSession(
  code: string,
  name: string,
  team: TeamId,
  injected?: RoomStore,
): Promise<SessionResult> {
  const store = await resolveStore(injected);
  const token = generateToken();
  const playerId = generatePlayerId();
  const tokenHash = hashToken(token);
  const at = now();

  for (let attempt = 0; attempt < MAX_CAS_ATTEMPTS; attempt++) {
    const current = await loadRoom(store, code);
    const next = addPlayer(current, { playerId, name, team, tokenHash, now: at });
    next.version = current.version + 1;
    if (await store.commit(code, current.version, next)) {
      return { code, playerId, token, view: present(next, playerId) };
    }
  }
  throw conflict();
}

/* ------------------------------------------------------------------ */
/* Read state                                                          */
/* ------------------------------------------------------------------ */

export async function getRoomState(
  code: string,
  playerId: string,
  token: string,
  injected?: RoomStore,
): Promise<PublicRoomView> {
  const store = await resolveStore(injected);
  const state = await loadRoom(store, code);
  authenticate(state, playerId, token);
  return present(state, playerId);
}

/* ------------------------------------------------------------------ */
/* Actions                                                             */
/* ------------------------------------------------------------------ */

function buildStartRoundSecrets(
  state: RoomState,
): { secret: ChallengeSecret; lotOrder: number[] } {
  const rng = mulberry32(randomSeed());
  const cards = getAllCards();
  const generated: GeneratedChallenge = generateChallenge({
    cards,
    mode: state.settings.cardTypeMode,
    totalLots: state.settings.totalLots,
    recentTemplateIds: state.recentTemplateIds,
    rng,
  });
  const selection = selectLots(cards, state.settings.cardTypeMode, generated.selector, state.settings.totalLots, rng);
  const secret: ChallengeSecret = {
    templateId: generated.templateId,
    style: generated.style,
    text: generated.text,
    words: generated.words,
    initialRevealed: generated.initialRevealed,
    hintPlan: generated.hintPlan,
    revealedIndices: [...generated.initialRevealed],
    plantedCardIds: selection.plantedCardIds,
  };
  return { secret, lotOrder: selection.lotOrder };
}

function toEngineAction(state: RoomState, playerId: string, client: ClientAction, at: number): Action {
  switch (client.type) {
    case 'updateSettings':
      return { type: 'updateSettings', playerId, settings: client.settings };
    case 'startRound': {
      const { secret, lotOrder } = buildStartRoundSecrets(state);
      return { type: 'startRound', playerId, secret, lotOrder, now: at };
    }
    case 'placeBid':
      return { type: 'placeBid', playerId, increment: client.increment, now: at };
    case 'closeBidding':
      return { type: 'closeBidding', playerId, now: at };
    case 'continueAfterLot':
      return { type: 'continueAfterLot', playerId, now: at };
    case 'proposeOffer':
      return {
        type: 'proposeOffer', playerId,
        giveCardIds: client.giveCardIds, giveCash: client.giveCash,
        requestCardIds: client.requestCardIds, now: at,
      };
    case 'withdrawOffer':
      return { type: 'withdrawOffer', playerId, now: at };
    case 'declineOffer':
      return { type: 'declineOffer', playerId, now: at };
    case 'acceptOffer':
      return { type: 'acceptOffer', playerId, offerId: client.offerId, now: at };
    case 'closeTradeWindow':
      return { type: 'closeTradeWindow', playerId, now: at };
    case 'returnToLobby':
      return { type: 'returnToLobby', playerId, now: at };
    default:
      throw new GameError('INVALID', 'Unknown action.');
  }
}

/**
 * Applies one client action with optimistic concurrency.
 *
 * The startRound secret and lot order are generated once from the first loaded
 * state and reused across CAS retries, so a challenge can never change (or
 * leak reshuffles) because two taps raced. Other actions are rebuilt from the
 * freshest state on every attempt, which is what stops the classic crash:
 * the host closes bidding while Team B bids in the same second. Instead of
 * corrupting state, the loser gets a clean retry or a friendly error.
 */
export async function applyClientAction(
  code: string,
  playerId: string,
  token: string,
  client: ClientAction,
  injected?: RoomStore,
): Promise<PublicRoomView> {
  const store = await resolveStore(injected);
  const at = now();

  let preparedStart: { secret: ChallengeSecret; lotOrder: number[] } | null = null;
  if (client.type === 'startRound') {
    const first = await loadRoom(store, code);
    authenticate(first, playerId, token);
    preparedStart = buildStartRoundSecrets(first);
  }

  let lastConflict = false;
  for (let attempt = 0; attempt < MAX_CAS_ATTEMPTS; attempt++) {
    const current = await loadRoom(store, code);
    authenticate(current, playerId, token);

    let action: Action;
    if (client.type === 'startRound' && preparedStart) {
      action = {
        type: 'startRound', playerId,
        secret: cloneSecret(preparedStart.secret),
        lotOrder: [...preparedStart.lotOrder],
        now: at,
      };
    } else {
      action = toEngineAction(current, playerId, client, at);
    }

    const next = applyAction(current, action);
    next.version = current.version + 1;
    if (await store.commit(code, current.version, next)) {
      return present(next, playerId);
    }
    lastConflict = true;
  }
  if (lastConflict) throw conflict();
  throw conflict();
}

function cloneSecret(secret: ChallengeSecret): ChallengeSecret {
  return {
    ...secret,
    words: [...secret.words],
    initialRevealed: [...secret.initialRevealed],
    hintPlan: secret.hintPlan.map((h) => ({ ...h })),
    revealedIndices: [...secret.revealedIndices],
    plantedCardIds: [...secret.plantedCardIds],
  };
}
