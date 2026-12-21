# Design & Architecture Plan

## Locked Decisions

| Area | Decision |
|---|---|
| Platform | Browser, English only, desktop + mobile, online play |
| Room | 5-character code, Host + Join, host plays on Team A and controls flow, any number of devices per team, no accounts |
| Hosting | Vercel only: Next.js + Upstash Redis (free), ~1s polling (no WebSockets) |
| MVP mode | Challenge-first only |
| Settings | $50 starting budget, 8 lots default (6–12), increments `+$1/+$2/+$5`, host-editable in lobby |
| Bidding | Live ascending, host closes manually; highest bid wins and pays; no bids → card discarded |
| Card types | Monsters only / Mixed (all) / Spells & Traps only |
| Card pool | 1–2 planted challenge-relevant cards + random cards from a curated local snapshot |
| Challenges | Server-side template engine, 5 tones (absurd, strategic, roast, anime, chaotic), no LLM |
| Hints | Words only, first word revealed at the start, +1 word after every 2 finished lots (sold or discarded), at least 2 words reserved for the full reveal |
| Trading | Window 1 after half the lots: cards + leftover cash. Window 2 before reveal: cards only. Offer/accept UI, one open offer per team, cards required on both sides |
| Ending | Full reveal → discussion → no winner, no scoring |
| Look | Dramatic card-show: dark indigo/gold stage, glowing card presentation, bold buttons |

## Round State Machine

```
lobby ──startRound──▶ lot_open ──closeBidding──▶ lot_result
                                                    │
                  ┌─────────────────────────────────┼───────────────────────────────┐
                  ▼                                 ▼                               ▼
          reveal next lot                 exactly halfway (ceil(N/2))        after last lot
             (lot_open)                         trade_1                         trade_2
                                                  │                                │
                                         closeTradeWindow                closeTradeWindow
                                                  ▼                                ▼
                                          next lot (lot_open)                  revealed
                                                                                   │
                                                                            returnToLobby
                                                                                   ▼
                                                                                 lobby
```

- `midTradeAt = ceil(totalLots / 2)` → 4 of 8, 5 of 10, 5 of 9.
- On `closeBidding`: highest bidder pays `currentBid`, gets the card; otherwise discarded. `lotsCompleted++`. If `lotsCompleted` is even and a hint is scheduled for that lot, one more word is revealed.
- Offers are cleared whenever a trade is accepted, when a window opens and when a window closes.

## Components

### Engine (`lib/engine/`)
- `types.ts`: private state, actions, public view types, limits, errors.
- `room.ts`: pure reducer: `createRoom`, `addPlayer`, `applyAction`. Never mutates input, never changes `version`.
- `view.ts`: `toPublicView()`: the only boundary between hidden and public data.

### Challenge generator (`lib/challenge/`)
- `templates.ts`: 45+ hand-written templates across 5 tones with slot word banks, compatible card-type modes and a tag-based card selector.
- `generator.ts`: picks a non-recent template, fills slots, splits into words, always reveals the first word at the start, builds a hint plan for every second lot while reserving 2 hidden words.

### Cards (`lib/cards/`, `scripts/`, `data/`, `public/cards/`)
- `scripts/build-cards.ts`: dev-time script: pulls the TCG card list from YGOProDeck, curates ~500 cards, maps tags, downloads small card images locally, validates and writes `data/cards.json`.
- Runtime reads only the committed snapshot; zero network calls to card sources.
- Tags: auto (`monster`, `spell`, `trap`, `race:*`, `attr:*`, `frame:*`, `archetype:*`, `level:*`, `atk:low/high/massive/zero`, frame groups) plus curated (`iconic`, `anime`, `kaiba`, `egyptian-god`, `exodia`, `dark-magician`, `hero`, `toon`, `ojama`, `kuriboh`, `cyber`, `cute`, `funny`, `useless`, `villain`, `intimidating`, `meme`, `iconic-spell`, `iconic-trap`, `boardwipe`, `negate`, `revive`, `draw`, `burn`).
- `selectLots()`: filters by mode, plants 1–2 selector matches, fills the rest randomly (no duplicates), shuffles the final order.

### Server (`lib/server/`, `app/api/`)
- Upstash Redis store keyed `ygo-auction:room:{CODE}` with 24h TTL; compare-and-swap Lua commit on `version`; in-memory fallback for local dev (blocked in Vercel production/preview).
- Seat auth: random player id + 32-byte token stored in the browser; SHA-256 hash kept in room state; sent in `x-player-id` / `x-seat-token` headers.
- `rooms.ts` orchestrates create/join/state/action with optimistic-concurrency retries. `startRound` generates challenge + lot order once before the retry loop.

### API
| Endpoint | Purpose |
|---|---|
| `POST /api/rooms` | Create room `{ hostName }` → `{ code, playerId, token, view }` |
| `POST /api/rooms/[code]/join` | Join `{ name, team }` → same shape |
| `GET /api/rooms/[code]/state` | Poll role-aware public view → `{ view }` |
| `POST /api/rooms/[code]/action` | `{ action: ClientAction }` → `{ view }` |

### Client (`lib/client/`, `components/`, `app/`)
- `useRoom(code)`: seat storage in `localStorage`, 1s polling while visible, immediate refresh after actions, version-guarded updates, global action error toast.
- Screens: Home (create/join), Lobby (teams, settings, start), GameScreen (challenge board, card stage, bid controls, host bar, collections, history), TradePanel (both trade windows), RevealScreen.

## Hidden-Information Guarantees

1. Secret challenge, full words, hint plan, future lot order and planted card IDs exist only in Redis room state.
2. `toPublicView` strips them before `revealed`; hidden words are identical masked chips (no word lengths leaked).
3. Future lots are never included in views; the auction pool is only referenced server-side.
4. `startRound` generates the challenge and pool before the auction and stores them; CAS retries reuse the same values and the challenge is never regenerated.
5. Errors are generic and production logs never print room state.
6. Tests assert that stringified pre-reveal views never contain the full challenge, unrevealed words, future card IDs or planted IDs.

## Not in MVP

Auction-first mode, continuous-challenges mode, accounts/persistence, chat, spectators, scoring/winner logic, full Yu-Gi-Oh! duel rules, matchmaking.
