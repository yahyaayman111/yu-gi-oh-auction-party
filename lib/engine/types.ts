import type { CardData, CardSelector, CardTypeMode } from '@/lib/cards/types';

export type { CardTypeMode } from '@/lib/cards/types';

export type TeamId = 'A' | 'B';
export type Increment = 1 | 2 | 5;
export const INCREMENTS: readonly Increment[] = [1, 2, 5];

export type Phase = 'lobby' | 'lot_open' | 'lot_result' | 'trade_1' | 'trade_2' | 'revealed';

export type ChallengeStyle = 'absurd' | 'strategic' | 'roast' | 'anime' | 'chaotic';
export const CHALLENGE_STYLES: readonly ChallengeStyle[] = [
  'absurd',
  'strategic',
  'roast',
  'anime',
  'chaotic',
];

export const LIMITS = {
  totalLots: { min: 6, max: 12, default: 8 },
  startingBudget: { min: 10, max: 500, default: 50 },
  teamNameMax: 24,
  playerNameMax: 20,
  recentTemplatesMax: 6,
  /** At least this many words always stay hidden until the full reveal. */
  reservedHiddenWords: 2,
} as const;

export function otherTeam(team: TeamId): TeamId {
  return team === 'A' ? 'B' : 'A';
}

/* ------------------------------------------------------------------ */
/* Errors                                                              */
/* ------------------------------------------------------------------ */

export type GameErrorCode = 'INVALID' | 'FORBIDDEN' | 'NOT_FOUND' | 'CONFLICT';

export class GameError extends Error {
  readonly code: GameErrorCode;
  constructor(code: GameErrorCode, message: string) {
    super(message);
    this.name = 'GameError';
    this.code = code;
  }
}

/* ------------------------------------------------------------------ */
/* State (server-only secrets live here; never sent to clients)        */
/* ------------------------------------------------------------------ */

export interface RoundSettings {
  teamAName: string;
  teamBName: string;
  totalLots: number;
  startingBudget: number;
  cardTypeMode: CardTypeMode;
}

export interface Player {
  id: string;
  name: string;
  team: TeamId;
  isHost: boolean;
  /** SHA-256 hex of the seat token. Never exposed to clients. */
  tokenHash: string;
  joinedAt: number;
}

export interface TeamState {
  budget: number;
  cardIds: number[];
}

export interface BidRecord {
  team: TeamId;
  playerId: string;
  amount: number;
  increment: Increment;
  at: number;
}

export interface LotResult {
  winnerTeam: TeamId | null;
  winnerPlayerId: string | null;
  price: number;
  discarded: boolean;
}

export interface LotState {
  cardId: number;
  currentBid: number;
  highestBidderTeam: TeamId | null;
  highestBidderPlayerId: string | null;
  bids: BidRecord[];
  result: LotResult | null;
}

export interface ChallengeSecret {
  templateId: string;
  style: ChallengeStyle;
  /** Complete challenge sentence (never sent before the full reveal). */
  text: string;
  /** The challenge split into word tokens (punctuation kept attached). */
  words: string[];
  /** Word indices revealed when the round starts. Always the first word: [0]. */
  initialRevealed: number[];
  /** Hints revealed as finished lots accumulate. Sorted by afterLot. */
  hintPlan: { afterLot: number; wordIndex: number }[];
  /** Initial words + words revealed by hints so far. */
  revealedIndices: number[];
  /** Cards that were planted to relate to the challenge (fun fact at reveal). */
  plantedCardIds: number[];
}

export interface Offer {
  id: string;
  fromTeam: TeamId;
  /** Card ids the proposing team gives to the other team. At least 1. */
  giveCardIds: number[];
  /** Cash the proposing team adds to the deal (0 in trade_2). */
  giveCash: number;
  /** Card ids the proposing team wants from the other team. At least 1. */
  requestCardIds: number[];
  createdByPlayerId: string;
  createdAt: number;
}

export interface TradeRecord {
  id: string;
  window: 1 | 2;
  proposerTeam: TeamId;
  /** Card ids the proposer gave to the other team. */
  giveCardIds: number[];
  /** Card ids the proposer received from the other team. */
  requestCardIds: number[];
  /** Cash the proposer paid to the other team. */
  giveCash: number;
  acceptedByPlayerId: string;
  at: number;
}

export interface LotRecord {
  lotNumber: number;
  cardId: number;
  result: LotResult;
  /** Word index revealed right after this lot finished, if any. */
  hintRevealedWordIndex: number | null;
  at: number;
}

export interface RoundState {
  roundNumber: number;
  startedAt: number;
  totalLots: number;
  startingBudget: number;
  cardTypeMode: CardTypeMode;
  secret: ChallengeSecret;
  /** Full card id order for every lot. Server-only. */
  lotOrder: number[];
  /** 0-based index of the current (or most recently resolved) lot. */
  lotIndex: number;
  /** Number of finished lots (sold or discarded). */
  lotsCompleted: number;
  /** Trade window 1 opens once lotsCompleted reaches this value. */
  midTradeAt: number;
  midTradeDone: boolean;
  currentLot: LotState | null;
  offers: Offer[];
  offerSeq: number;
  tradeSeq: number;
  auctionHistory: LotRecord[];
  tradeHistory: TradeRecord[];
}

export interface RoomState {
  code: string;
  createdAt: number;
  version: number;
  phase: Phase;
  settings: RoundSettings;
  players: Record<string, Player>;
  teams: Record<TeamId, TeamState>;
  round: RoundState | null;
  recentTemplateIds: string[];
  /** Rounds started so far. Kept across returnToLobby so numbers keep climbing. */
  roundCount?: number;
}

/* ------------------------------------------------------------------ */
/* Actions received by the engine                                      */
/* ------------------------------------------------------------------ */

export type Action =
  | { type: 'updateSettings'; playerId: string; settings: Partial<RoundSettings> }
  | {
      type: 'startRound';
      playerId: string;
      secret: ChallengeSecret;
      lotOrder: number[];
      now: number;
    }
  | { type: 'placeBid'; playerId: string; increment: Increment; now: number }
  | { type: 'closeBidding'; playerId: string; now: number }
  | { type: 'continueAfterLot'; playerId: string; now: number }
  | {
      type: 'proposeOffer';
      playerId: string;
      giveCardIds: number[];
      giveCash: number;
      requestCardIds: number[];
      now: number;
    }
  | { type: 'withdrawOffer'; playerId: string; now: number }
  | { type: 'declineOffer'; playerId: string; now: number }
  | { type: 'acceptOffer'; playerId: string; offerId: string; now: number }
  | { type: 'closeTradeWindow'; playerId: string; now: number }
  | { type: 'returnToLobby'; playerId: string; now: number };

/** Action payload accepted from the browser (the server adds playerId/now/secrets). */
export type ClientAction =
  | { type: 'updateSettings'; settings: Partial<RoundSettings> }
  | { type: 'startRound' }
  | { type: 'placeBid'; increment: Increment }
  | { type: 'closeBidding' }
  | { type: 'continueAfterLot' }
  | {
      type: 'proposeOffer';
      giveCardIds: number[];
      giveCash: number;
      requestCardIds: number[];
    }
  | { type: 'withdrawOffer' }
  | { type: 'declineOffer' }
  | { type: 'acceptOffer'; offerId: string }
  | { type: 'closeTradeWindow' }
  | { type: 'returnToLobby' };

/* ------------------------------------------------------------------ */
/* Public view (everything a client is allowed to see)                 */
/* ------------------------------------------------------------------ */

export interface PublicPlayer {
  id: string;
  name: string;
  team: TeamId;
  isHost: boolean;
}

export interface PublicTeam {
  id: TeamId;
  name: string;
  budget: number;
  cards: CardData[];
}

export interface PublicBid {
  team: TeamId;
  playerName: string;
  amount: number;
  increment: Increment;
}

export interface PublicLot {
  lotNumber: number;
  card: CardData;
  currentBid: number;
  highestBidderTeam: TeamId | null;
  highestBidderName: string | null;
  result: LotResult | null;
  /** Most recent bids on this lot, oldest first. Capped so views stay small. */
  bids: PublicBid[];
}

export interface PublicAuctionRecord {
  lotNumber: number;
  card: CardData;
  result: LotResult;
  hintRevealedWord: string | null;
  at: number;
}

export interface PublicTradeRecord {
  id: string;
  window: 1 | 2;
  proposerTeam: TeamId;
  giveCards: CardData[];
  requestCards: CardData[];
  giveCash: number;
  acceptedByName: string;
  at: number;
}

export interface PublicOffer {
  id: string;
  fromTeam: TeamId;
  giveCards: CardData[];
  giveCash: number;
  requestCards: CardData[];
  createdByName: string;
  createdAt: number;
}

export interface PublicChallengeToken {
  index: number;
  /** Revealed word text, or null when the word is still hidden. */
  text: string | null;
}

export interface PublicChallenge {
  tokens: PublicChallengeToken[];
  wordCount: number;
  revealedCount: number;
  /** Only present once phase === 'revealed'. */
  fullText: string | null;
  /** Only present once phase === 'revealed'. */
  style: ChallengeStyle | null;
}

export interface PublicRound {
  roundNumber: number;
  totalLots: number;
  startingBudget: number;
  cardTypeMode: CardTypeMode;
  lotsCompleted: number;
  midTradeAt: number;
  midTradeDone: boolean;
  lot: PublicLot | null;
  challenge: PublicChallenge;
  offers: PublicOffer[];
  auctionHistory: PublicAuctionRecord[];
  tradeHistory: PublicTradeRecord[];
  /** Only present once phase === 'revealed'. */
  plantedCardIds: number[] | null;
}

export interface PublicViewer {
  playerId: string;
  name: string;
  team: TeamId;
  isHost: boolean;
}

export interface PublicRoomView {
  code: string;
  version: number;
  /** Rounds started so far in this room (0 during the first lobby). */
  roundCount: number;
  phase: Phase;
  settings: RoundSettings;
  players: PublicPlayer[];
  teams: Record<TeamId, PublicTeam>;
  round: PublicRound | null;
  /** The authenticated viewer this view was built for (null if unknown). */
  viewer: PublicViewer | null;
  /** Server clock at the time the view was produced. */
  serverTime: number;
}
