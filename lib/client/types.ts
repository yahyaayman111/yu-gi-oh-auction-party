import type { ClientAction, PublicRoomView } from '@/lib/engine/types';

export interface ClientSession {
  code: string;
  playerId: string;
  token: string;
}

/** Sends an action to the server. Resolves true when accepted, false when rejected. */
export type SendAction = (action: ClientAction) => Promise<boolean>;

/** Shared props contract for every in-room screen (Lobby and GameScreen). */
export interface RoomScreenProps {
  view: PublicRoomView;
  send: SendAction;
  busy: boolean;
  actionError: string | null;
  clearActionError: () => void;
}
