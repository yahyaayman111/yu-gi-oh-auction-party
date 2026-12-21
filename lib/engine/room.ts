import {
  GameError,
  INCREMENTS,
  LIMITS,
  otherTeam,
  type Action,
  type ChallengeSecret,
  type LotState,
  type Offer,
  type Player,
  type RoundSettings,
  type RoomState,
  type TeamId,
} from './types';

export const DEFAULT_SETTINGS: RoundSettings = {
  teamAName: 'Team A',
  teamBName: 'Team B',
  totalLots: LIMITS.totalLots.default,
  startingBudget: LIMITS.startingBudget.default,
  cardTypeMode: 'mixed',
};

const clone = <T,>(value: T): T => structuredClone(value);

function invalid(message: string): GameError {
  return new GameError('INVALID', message);
}

function forbidden(message: string): GameError {
  return new GameError('FORBIDDEN', message);
}

function cleanName(raw: string, max: number, label: string): string {
  const name = typeof raw === 'string' ? raw.trim().replace(/\s+/g, ' ') : '';
  if (!name) throw invalid(`${label} cannot be empty.`);
  if (name.length > max) throw invalid(`${label} must be ${max} characters or fewer.`);
  return name;
}

function validateSettingsPatch(patch: Partial<RoundSettings>): Partial<RoundSettings> {
  const out: Partial<RoundSettings> = {};
  if (patch.teamAName !== undefined) out.teamAName = cleanName(patch.teamAName, LIMITS.teamNameMax, 'Team A name');
  if (patch.teamBName !== undefined) out.teamBName = cleanName(patch.teamBName, LIMITS.teamNameMax, 'Team B name');
  if (patch.totalLots !== undefined) {
    if (!Number.isInteger(patch.totalLots) || patch.totalLots < LIMITS.totalLots.min || patch.totalLots > LIMITS.totalLots.max) {
      throw invalid(`Lot count must be a whole number between ${LIMITS.totalLots.min} and ${LIMITS.totalLots.max}.`);
    }
    out.totalLots = patch.totalLots;
  }
  if (patch.startingBudget !== undefined) {
    if (!Number.isInteger(patch.startingBudget) || patch.startingBudget < LIMITS.startingBudget.min || patch.startingBudget > LIMITS.startingBudget.max) {
      throw invalid(`Starting budget must be a whole number between ${LIMITS.startingBudget.min} and ${LIMITS.startingBudget.max}.`);
    }
    out.startingBudget = patch.startingBudget;
  }
  if (patch.cardTypeMode !== undefined) {
    if (!['monsters', 'mixed', 'spells_traps'].includes(patch.cardTypeMode)) {
      throw invalid('Pick a card type mode: monsters, mixed, or spells and traps.');
    }
    out.cardTypeMode = patch.cardTypeMode;
  }
  return out;
}

function getPlayer(state: RoomState, playerId: string): Player {
  const player = state.players[playerId];
  if (!player) throw forbidden('You are not seated in this room.');
  return player;
}

function requireHost(state: RoomState, playerId: string): Player {
  const player = getPlayer(state, playerId);
  if (!player.isHost) throw forbidden('Only the host can do that.');
  return player;
}

function requirePhase(state: RoomState, phases: RoomState['phase'][], label: string): void {
  if (!phases.includes(state.phase)) throw invalid(label);
}

function freshLot(cardId: number): LotState {
  return {
    cardId,
    currentBid: 0,
    highestBidderTeam: null,
    highestBidderPlayerId: null,
    bids: [],
    result: null,
  };
}

function resetTeams(state: RoomState): void {
  state.teams.A = { budget: state.settings.startingBudget, cardIds: [] };
  state.teams.B = { budget: state.settings.startingBudget, cardIds: [] };
}

/* ------------------------------------------------------------------ */
/* Room creation and joining                                           */
/* ------------------------------------------------------------------ */

export interface CreateRoomInput {
  code: string;
  hostPlayerId: string;
  hostName: string;
  hostTokenHash: string;
  now: number;
}

export function createRoom(input: CreateRoomInput): RoomState {
  const hostName = cleanName(input.hostName, LIMITS.playerNameMax, 'Player name');
  const host: Player = {
    id: input.hostPlayerId,
    name: hostName,
    team: 'A',
    isHost: true,
    tokenHash: input.hostTokenHash,
    joinedAt: input.now,
  };
  const state: RoomState = {
    code: input.code,
    createdAt: input.now,
    version: 0,
    phase: 'lobby',
    settings: { ...DEFAULT_SETTINGS },
    players: { [host.id]: host },
    teams: {
      A: { budget: DEFAULT_SETTINGS.startingBudget, cardIds: [] },
      B: { budget: DEFAULT_SETTINGS.startingBudget, cardIds: [] },
    },
    round: null,
    recentTemplateIds: [],
    roundCount: 0,
  };
  return state;
}

export interface AddPlayerInput {
  playerId: string;
  name: string;
  team: TeamId;
  tokenHash: string;
  now: number;
}

export function addPlayer(state: RoomState, input: AddPlayerInput): RoomState {
  if (state.phase !== 'lobby') {
    throw invalid('This round has already started. Seats are locked until the host returns to the lobby.');
  }
  if (state.players[input.playerId]) throw invalid('That seat is already taken.');
  if (input.team !== 'A' && input.team !== 'B') throw invalid('Pick Team A or Team B.');
  const name = cleanName(input.name, LIMITS.playerNameMax, 'Player name');
  const next = clone(state);
  next.players[input.playerId] = {
    id: input.playerId,
    name,
    team: input.team,
    isHost: false,
    tokenHash: input.tokenHash,
    joinedAt: input.now,
  };
  return next;
}

/* ------------------------------------------------------------------ */
/* Actions                                                             */
/* ------------------------------------------------------------------ */

function validateSecret(secret: ChallengeSecret, lotOrder: number[], settings: RoundSettings): void {
  if (!secret || !Array.isArray(secret.words) || secret.words.length < 4) {
    throw invalid('The challenge could not be prepared. Ask the host to try starting again.');
  }
  if (!Array.isArray(secret.initialRevealed) || secret.initialRevealed.length < 1 || secret.initialRevealed.length > 2) {
    throw invalid('The challenge hints are not valid.');
  }
  const hintWords = Array.isArray(secret.hintPlan) ? secret.hintPlan.length : -1;
  if (hintWords < 0 || secret.initialRevealed.length + hintWords > secret.words.length - LIMITS.reservedHiddenWords) {
    throw invalid('The challenge would reveal too much too early.');
  }
  for (const idx of [...secret.initialRevealed, ...(secret.hintPlan ?? []).map((h) => h.wordIndex)]) {
    if (!Number.isInteger(idx) || idx < 0 || idx >= secret.words.length) {
      throw invalid('The challenge hints point outside the sentence.');
    }
  }
  if (new Set(secret.initialRevealed).size !== secret.initialRevealed.length) {
    throw invalid('Duplicate initial hint words.');
  }
  if (!Array.isArray(lotOrder) || lotOrder.length !== settings.totalLots) {
    throw invalid('The card lots do not match the settings.');
  }
  if (new Set(lotOrder).size !== lotOrder.length) throw invalid('Duplicate cards in the lots.');
  const lotSet = new Set(lotOrder);
  for (const id of secret.plantedCardIds ?? []) {
    if (!lotSet.has(id)) throw invalid('A planted card is missing from the lots.');
  }
}

function startRound(state: RoomState, action: Extract<Action, { type: 'startRound' }>): RoomState {
  requireHost(state, action.playerId);
  requirePhase(state, ['lobby'], 'A round is already running.');
  const aTeam = Object.values(state.players).some((p) => p.team === 'A');
  const bTeam = Object.values(state.players).some((p) => p.team === 'B');
  if (!aTeam || !bTeam) {
    throw invalid('Both teams need at least one player before the round can start.');
  }
  validateSecret(action.secret, action.lotOrder, state.settings);

  const next = clone(state);
  resetTeams(next);
  const roundNumber = (state.roundCount ?? state.round?.roundNumber ?? 0) + 1;
  next.roundCount = roundNumber;

  const secret: ChallengeSecret = clone(action.secret);
  secret.revealedIndices = [...secret.initialRevealed];
  secret.hintPlan = [...secret.hintPlan].sort((a, b) => a.afterLot - b.afterLot);

  const midTradeAt = Math.ceil(next.settings.totalLots / 2);
  next.round = {
    roundNumber,
    startedAt: action.now,
    totalLots: next.settings.totalLots,
    startingBudget: next.settings.startingBudget,
    cardTypeMode: next.settings.cardTypeMode,
    secret,
    lotOrder: [...action.lotOrder],
    lotIndex: 0,
    lotsCompleted: 0,
    midTradeAt,
    midTradeDone: false,
    currentLot: freshLot(action.lotOrder[0]!),
    offers: [],
    offerSeq: 0,
    tradeSeq: 0,
    auctionHistory: [],
    tradeHistory: [],
  };
  next.phase = 'lot_open';

  const recent = [...next.recentTemplateIds, secret.templateId];
  next.recentTemplateIds = recent.slice(-LIMITS.recentTemplatesMax);
  return next;
}

function placeBid(state: RoomState, action: Extract<Action, { type: 'placeBid' }>): RoomState {
  requirePhase(state, ['lot_open'], 'Bidding is not open right now.');
  const player = getPlayer(state, action.playerId);
  if (!(INCREMENTS as readonly number[]).includes(action.increment)) {
    throw invalid('Bids go up by $1, $2 or $5.');
  }
  const round = state.round;
  const lot = round?.currentLot;
  if (!round || !lot) throw invalid('There is no card on the block right now.');
  if (lot.highestBidderTeam === player.team) {
    throw invalid('Your team already holds the highest bid. Let the other team answer.');
  }
  const amount = lot.currentBid + action.increment;
  const budget = state.teams[player.team].budget;
  if (amount > budget) {
    throw invalid(`That bid is $${amount}, but ${player.team === 'A' ? state.settings.teamAName : state.settings.teamBName} only has $${budget} left.`);
  }
  const next = clone(state);
  const nLot = next.round!.currentLot!;
  nLot.bids.push({ team: player.team, playerId: player.id, amount, increment: action.increment, at: action.now });
  nLot.currentBid = amount;
  nLot.highestBidderTeam = player.team;
  nLot.highestBidderPlayerId = player.id;
  return next;
}

function closeBidding(state: RoomState, action: Extract<Action, { type: 'closeBidding' }>): RoomState {
  requireHost(state, action.playerId);
  requirePhase(state, ['lot_open'], 'There is no open bidding to close.');
  const round = state.round;
  const lot = round?.currentLot;
  if (!round || !lot) throw invalid('There is no card on the block right now.');

  const next = clone(state);
  const nRound = next.round!;
  const nLot = nRound.currentLot!;
  const winnerTeam = nLot.highestBidderTeam;
  const price = winnerTeam ? nLot.currentBid : 0;

  let hintWordIndex: number | null = null;
  nRound.lotsCompleted += 1;

  if (winnerTeam) {
    const team = next.teams[winnerTeam];
    if (team.budget < price) throw invalid('The leading team no longer has enough budget to pay.');
    team.budget -= price;
    team.cardIds.push(nLot.cardId);
  }

  const hint = nRound.secret.hintPlan.find((h) => h.afterLot === nRound.lotsCompleted);
  if (hint && !nRound.secret.revealedIndices.includes(hint.wordIndex)) {
    nRound.secret.revealedIndices.push(hint.wordIndex);
    hintWordIndex = hint.wordIndex;
  }

  const result = {
    winnerTeam,
    winnerPlayerId: winnerTeam ? nLot.highestBidderPlayerId : null,
    price,
    discarded: !winnerTeam,
  };
  nLot.result = result;
  nRound.auctionHistory.push({
    lotNumber: nRound.lotIndex + 1,
    cardId: nLot.cardId,
    result: { ...result },
    hintRevealedWordIndex: hintWordIndex,
    at: action.now,
  });
  next.phase = 'lot_result';
  return next;
}

function openNextLot(next: RoomState): void {
  const round = next.round!;
  round.lotIndex = round.lotsCompleted;
  const cardId = round.lotOrder[round.lotIndex];
  if (cardId === undefined) throw invalid('There are no more lots to open.');
  round.currentLot = freshLot(cardId);
  next.phase = 'lot_open';
}

function continueAfterLot(state: RoomState, action: Extract<Action, { type: 'continueAfterLot' }>): RoomState {
  requireHost(state, action.playerId);
  requirePhase(state, ['lot_result'], 'There is no finished lot to continue from.');
  if (!state.round) throw invalid('There is no round running.');

  const next = clone(state);
  const round = next.round!;
  round.offers = [];

  if (round.lotsCompleted >= round.totalLots) {
    round.currentLot = null;
    next.phase = 'trade_2';
    return next;
  }
  if (round.lotsCompleted === round.midTradeAt && !round.midTradeDone) {
    round.currentLot = null;
    next.phase = 'trade_1';
    return next;
  }
  openNextLot(next);
  return next;
}

function validateCardSelection(ids: number[], owns: number[], label: string): void {
  if (!Array.isArray(ids) || ids.length === 0) throw invalid(`${label} needs at least one card.`);
  if (new Set(ids).size !== ids.length) throw invalid(`${label} has the same card twice.`);
  const owned = new Set(owns);
  for (const id of ids) {
    if (!owned.has(id)) throw invalid(`${label} includes a card that team does not own.`);
  }
}

function proposeOffer(state: RoomState, action: Extract<Action, { type: 'proposeOffer' }>): RoomState {
  requirePhase(state, ['trade_1', 'trade_2'], 'Trading is not open right now.');
  const player = getPlayer(state, action.playerId);
  const round = state.round;
  if (!round) throw invalid('There is no round running.');
  const other = otherTeam(player.team);

  validateCardSelection(action.giveCardIds, state.teams[player.team].cardIds, 'Your side of the offer');
  validateCardSelection(action.requestCardIds, state.teams[other].cardIds, 'The cards you ask for');
  if (action.giveCardIds.some((id) => action.requestCardIds.includes(id))) {
    throw invalid('Your side and the asked side cannot share a card.');
  }
  if (!Number.isInteger(action.giveCash) || action.giveCash < 0) {
    throw invalid('Cash in a trade must be a whole dollar amount.');
  }
  if (state.phase === 'trade_2' && action.giveCash !== 0) {
    throw invalid('The final trade window is cards only. No cash changes hands.');
  }
  if (action.giveCash > state.teams[player.team].budget) {
    throw invalid('That cash amount is more than your team has left.');
  }

  const next = clone(state);
  const nRound = next.round!;
  nRound.offerSeq += 1;
  const offer: Offer = {
    id: `offer-${nRound.offerSeq}`,
    fromTeam: player.team,
    giveCardIds: [...action.giveCardIds],
    giveCash: action.giveCash,
    requestCardIds: [...action.requestCardIds],
    createdByPlayerId: player.id,
    createdAt: action.now,
  };
  nRound.offers = nRound.offers.filter((o) => o.fromTeam !== player.team);
  nRound.offers.push(offer);
  return next;
}

function withdrawOffer(state: RoomState, action: Extract<Action, { type: 'withdrawOffer' }>): RoomState {
  requirePhase(state, ['trade_1', 'trade_2'], 'Trading is not open right now.');
  const player = getPlayer(state, action.playerId);
  const round = state.round;
  if (!round || !round.offers.some((o) => o.fromTeam === player.team)) {
    throw invalid('Your team has no open offer to withdraw.');
  }
  const next = clone(state);
  next.round!.offers = next.round!.offers.filter((o) => o.fromTeam !== player.team);
  return next;
}

function declineOffer(state: RoomState, action: Extract<Action, { type: 'declineOffer' }>): RoomState {
  requirePhase(state, ['trade_1', 'trade_2'], 'Trading is not open right now.');
  const player = getPlayer(state, action.playerId);
  const round = state.round;
  const fromTeam = otherTeam(player.team);
  if (!round || !round.offers.some((o) => o.fromTeam === fromTeam)) {
    throw invalid('There is no offer from the other team to decline.');
  }
  const next = clone(state);
  next.round!.offers = next.round!.offers.filter((o) => o.fromTeam !== fromTeam);
  return next;
}

function acceptOffer(state: RoomState, action: Extract<Action, { type: 'acceptOffer' }>): RoomState {
  requirePhase(state, ['trade_1', 'trade_2'], 'Trading is not open right now.');
  const player = getPlayer(state, action.playerId);
  const round = state.round;
  const offer = round?.offers.find((o) => o.id === action.offerId);
  if (!round || !offer) throw invalid('That offer is no longer open.');
  if (offer.fromTeam === player.team) throw invalid('A team cannot accept its own offer.');

  const proposer = offer.fromTeam;
  const acceptor = otherTeam(proposer);
  validateCardSelection(offer.giveCardIds, state.teams[proposer].cardIds, 'The offered cards');
  validateCardSelection(offer.requestCardIds, state.teams[acceptor].cardIds, 'The requested cards');
  if (state.phase === 'trade_2' && offer.giveCash !== 0) throw invalid('The final trade window is cards only.');
  if (offer.giveCash > state.teams[proposer].budget) throw invalid('The offering team no longer has that cash.');

  const next = clone(state);
  const nRound = next.round!;
  const nOffer = nRound.offers.find((o) => o.id === action.offerId)!;
  const pTeam = next.teams[proposer];
  const aTeam = next.teams[acceptor];

  pTeam.cardIds = pTeam.cardIds.filter((id) => !nOffer.giveCardIds.includes(id));
  aTeam.cardIds = aTeam.cardIds.filter((id) => !nOffer.requestCardIds.includes(id));
  pTeam.cardIds.push(...nOffer.requestCardIds);
  aTeam.cardIds.push(...nOffer.giveCardIds);
  pTeam.budget -= nOffer.giveCash;
  aTeam.budget += nOffer.giveCash;

  nRound.tradeSeq += 1;
  nRound.tradeHistory.push({
    id: `trade-${nRound.tradeSeq}`,
    window: state.phase === 'trade_1' ? 1 : 2,
    proposerTeam: proposer,
    giveCardIds: [...nOffer.giveCardIds],
    requestCardIds: [...nOffer.requestCardIds],
    giveCash: nOffer.giveCash,
    acceptedByPlayerId: player.id,
    at: action.now,
  });
  nRound.offers = [];
  return next;
}

function closeTradeWindow(state: RoomState, action: Extract<Action, { type: 'closeTradeWindow' }>): RoomState {
  requireHost(state, action.playerId);
  requirePhase(state, ['trade_1', 'trade_2'], 'No trade window is open.');
  const next = clone(state);
  const round = next.round!;
  round.offers = [];
  if (state.phase === 'trade_1') {
    round.midTradeDone = true;
    openNextLot(next);
  } else {
    round.currentLot = null;
    next.phase = 'revealed';
  }
  return next;
}

function returnToLobby(state: RoomState, action: Extract<Action, { type: 'returnToLobby' }>): RoomState {
  requireHost(state, action.playerId);
  requirePhase(state, ['revealed'], 'The round has not been revealed yet.');
  const next = clone(state);
  next.phase = 'lobby';
  next.round = null;
  resetTeams(next);
  return next;
}

export function applyAction(state: RoomState, action: Action): RoomState {
  switch (action.type) {
    case 'updateSettings': {
      requireHost(state, action.playerId);
      requirePhase(state, ['lobby'], 'Settings lock once the round starts. The host can change them back in the lobby.');
      const patch = validateSettingsPatch(action.settings ?? {});
      const next = clone(state);
      Object.assign(next.settings, patch);
      if (patch.startingBudget !== undefined) {
        next.teams.A.budget = patch.startingBudget;
        next.teams.B.budget = patch.startingBudget;
      }
      return next;
    }
    case 'startRound':
      return startRound(state, action);
    case 'placeBid':
      return placeBid(state, action);
    case 'closeBidding':
      return closeBidding(state, action);
    case 'continueAfterLot':
      return continueAfterLot(state, action);
    case 'proposeOffer':
      return proposeOffer(state, action);
    case 'withdrawOffer':
      return withdrawOffer(state, action);
    case 'declineOffer':
      return declineOffer(state, action);
    case 'acceptOffer':
      return acceptOffer(state, action);
    case 'closeTradeWindow':
      return closeTradeWindow(state, action);
    case 'returnToLobby':
      return returnToLobby(state, action);
    default:
      throw invalid('Unknown action.');
  }
}
