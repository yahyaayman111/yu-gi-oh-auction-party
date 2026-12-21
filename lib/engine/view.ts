import type { CardData } from '@/lib/cards/types';
import type {
  PublicAuctionRecord,
  PublicChallenge,
  PublicLot,
  PublicOffer,
  PublicRoomView,
  PublicTeam,
  PublicTradeRecord,
  RoomState,
  TeamId,
  TradeRecord,
} from './types';

/**
 * Projects the private server state into the only shape a client ever sees.
 * SECURITY: this function is the single boundary between hidden and public data.
 * Before phase === 'revealed' it must never include:
 *  - the complete challenge text or any unrevealed word
 *  - future lot ids / the lot order / planted card ids / template metadata / hint plan
 */
export function toPublicView(
  state: RoomState,
  viewerPlayerId: string | null,
  getCard: (id: number) => CardData,
  now: number,
): PublicRoomView {
  const players = Object.values(state.players)
    .sort((a, b) => a.joinedAt - b.joinedAt)
    .map((p) => ({ id: p.id, name: p.name, team: p.team, isHost: p.isHost }));

  const teamView = (id: TeamId): PublicTeam => ({
    id,
    name: id === 'A' ? state.settings.teamAName : state.settings.teamBName,
    budget: state.teams[id].budget,
    cards: state.teams[id].cardIds.map(getCard),
  });

  const viewerPlayer = viewerPlayerId ? state.players[viewerPlayerId] : undefined;
  const revealed = state.phase === 'revealed';
  const round = state.round;

  let publicRound: PublicRoomView['round'] = null;

  if (round) {
    const { secret } = round;
    const revealedThisPhase = new Set<number>(
      revealed ? secret.words.map((_, i) => i) : secret.revealedIndices,
    );

    const challenge: PublicChallenge = {
      tokens: secret.words.map((word, index) => ({
        index,
        text: revealedThisPhase.has(index) ? word : null,
      })),
      wordCount: secret.words.length,
      revealedCount: revealedThisPhase.size,
      fullText: revealed ? secret.text : null,
      style: revealed ? secret.style : null,
    };

    let lot: PublicLot | null = null;
    if (round.currentLot) {
      const lotState = round.currentLot;
      lot = {
        lotNumber: round.lotIndex + 1,
        card: getCard(lotState.cardId),
        currentBid: lotState.currentBid,
        highestBidderTeam: lotState.highestBidderTeam,
        highestBidderName: lotState.highestBidderPlayerId
          ? (state.players[lotState.highestBidderPlayerId]?.name ?? null)
          : null,
        result: lotState.result,
        bids: lotState.bids.slice(-5).map((b) => ({
          team: b.team,
          playerName: state.players[b.playerId]?.name ?? 'Unknown',
          amount: b.amount,
          increment: b.increment,
        })),
      };
    }

    const offers: PublicOffer[] = [...round.offers]
      .sort((a, b) => a.createdAt - b.createdAt)
      .map((offer) => ({
        id: offer.id,
        fromTeam: offer.fromTeam,
        giveCards: offer.giveCardIds.map(getCard),
        giveCash: offer.giveCash,
        requestCards: offer.requestCardIds.map(getCard),
        createdByName: state.players[offer.createdByPlayerId]?.name ?? 'Unknown',
        createdAt: offer.createdAt,
      }));

    const auctionHistory: PublicAuctionRecord[] = round.auctionHistory.map((rec) => {
      const wordIdx = rec.hintRevealedWordIndex;
      return {
        lotNumber: rec.lotNumber,
        card: getCard(rec.cardId),
        result: rec.result,
        hintRevealedWord:
          wordIdx !== null && revealedThisPhase.has(wordIdx) ? (secret.words[wordIdx] ?? null) : null,
        at: rec.at,
      };
    });

    const tradeHistory: PublicTradeRecord[] = round.tradeHistory.map((rec: TradeRecord) => ({
      id: rec.id,
      window: rec.window,
      proposerTeam: rec.proposerTeam,
      giveCards: rec.giveCardIds.map(getCard),
      requestCards: rec.requestCardIds.map(getCard),
      giveCash: rec.giveCash,
      acceptedByName: state.players[rec.acceptedByPlayerId]?.name ?? 'Unknown',
      at: rec.at,
    }));

    publicRound = {
      roundNumber: round.roundNumber,
      totalLots: round.totalLots,
      startingBudget: round.startingBudget,
      cardTypeMode: round.cardTypeMode,
      lotsCompleted: round.lotsCompleted,
      midTradeAt: round.midTradeAt,
      midTradeDone: round.midTradeDone,
      lot,
      challenge,
      offers,
      auctionHistory,
      tradeHistory,
      plantedCardIds: revealed ? [...secret.plantedCardIds] : null,
    };
  }

  return {
    code: state.code,
    version: state.version,
    roundCount: state.roundCount ?? state.round?.roundNumber ?? 0,
    phase: state.phase,
    settings: { ...state.settings },
    players,
    teams: { A: teamView('A'), B: teamView('B') },
    round: publicRound,
    viewer: viewerPlayer
      ? {
          playerId: viewerPlayer.id,
          name: viewerPlayer.name,
          team: viewerPlayer.team,
          isHost: viewerPlayer.isHost,
        }
      : null,
    serverTime: now,
  };
}
