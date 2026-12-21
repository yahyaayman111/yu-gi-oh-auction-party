# Yu-Gi-Oh! Auction Party

A two-team browser party game of **secret challenges, strategic bidding, wild card collections, last-second trades and a dramatic reveal**.

Two teams share a **$50 budget** and bid on real Yu-Gi-Oh! cards while a secret challenge sentence is revealed one word at a time. Nobody knows the full challenge until the last lot is sold and the trade windows have closed. Then the truth drops: and both teams argue why their collection fits best. **No winner, no score. Just glory.**

> Fan-made, non-commercial project. Not affiliated with or endorsed by Konami. Card data and images via [YGOPRODeck](https://ygoprodeck.com/api-guide/).

---

## Features

- **Online rooms**: 5-character room code, Host + Join, any number of devices per team, no accounts. Reloading keeps your seat.
- **Host-driven auction**: the host (on Team A) reveals cards and closes bidding manually. Anyone on a team can bid `+$1`, `+$2` or `+$5` on the current bid.
- **Secret procedural challenges**: a server-side template engine with 5 tones (absurd, strategic, roast, anime/memes, chaotic). No LLM, no made-up card facts, no repeated templates.
- **Progressive word hints**: the first word is shown at the start, then one more word after every 2 finished lots (sold or discarded). At least 2 words always stay hidden until the final reveal.
- **Challenge-aware card pool**: 1–2 "planted" cards that clearly relate to the hidden challenge are mixed into random lots from a locally bundled, curated snapshot of 137 real cards.
- **Three card-type modes**: Monsters only, Mixed (all cards), or Spells & Traps only.
- **Two trade windows**: at the halfway lot, teams can swap cards **and leftover cash**; after the final lot, a **cards-only** window opens before the reveal. One open offer per team, accept/decline/withdraw, full trade history.
- **Hidden-information discipline**: all secrets live server-side; clients only ever receive a projected public view.
- **Dramatic card-show UI**: dark indigo/gold stage, big card presentation, mobile-first.

---

## How a Round Works (defaults: 8 lots, $50 per team)

1. **Lobby**: host creates a room and shares the 5-character code. Players join Team A (host's team) or Team B. Host can edit team names, lot count, starting budget and card-type mode.
2. **Round start**: the challenge is generated and stored on the server. the first word is revealed as a chip. Lot 1 appears.
3. **Each lot**
   - `Bidding Open`: teams raise the current bid by $1, $2 or $5. You can't outbid yourself or exceed your budget.
   - Host presses **Close Bidding**: highest bidder pays and takes the card; if nobody bid, the card is **discarded**.
   - Lots 2, 4, 6… (**every 2 finished lots**, sold or discarded) reveal **one more word** of the challenge.
4. **Mid-auction trade window**: after half the lots (4 of 8), the auction pauses. Either team can propose a swap of cards with **optional leftover cash** on the proposer's side. The other team accepts or declines. Host closes the window to resume.
5. **Final trade window**: after the last lot, trading reopens as **cards only**.
6. **Reveal**: host closes trading and the complete challenge appears, along with which cards were planted for it. Both collections are compared, teams make their case out loud, and the host returns to the lobby for a fresh round.

---

## Tech Stack

| Layer | Choice |
|---|---|
| Framework | Next.js 16 (App Router) + React 19 + TypeScript |
| Styling | Tailwind CSS v4 |
| Game state | Pure deterministic engine (`lib/engine/room.ts`) |
| Storage | Upstash Redis (REST) in production; in-memory fallback for local dev |
| Sync | ~1s polling with compare-and-swap versioning (no WebSockets needed) |
| Validation | Zod v4 |
| Tests | Vitest |
| Hosting | Vercel (free Hobby tier works for friends-scale play) |

```
Phones / laptops (React client)
   │  ① poll public state every 1s       ② POST actions
   ▼
Next.js route handlers on Vercel ──▶ pure game engine (TypeScript)
   │
   ├──▶ Upstash Redis   private room state, 24h TTL, CAS commits
   ├──▶ data/cards.json + tags  (server-only card snapshot)
   └──▶ /public/cards/*.jpg    (card images served from our own deployment)
```

**Card data never leaves the server at runtime**: the snapshot is bundled with the app. Small card images load in the browser from the YGOPRODeck CDN, with a styled fallback card if an image cannot load. Run `npm run cards:build -- --download-images` to host the images locally instead.

### Hidden-information system

- The complete challenge, word list, hint plan, future lot order and planted card IDs live only in Redis.
- Every response is produced by `toPublicView()` (`lib/engine/view.ts`), which strips secrets before `phase === 'revealed'`.
- Future cards are only sent to clients one lot at a time.
- A challenge is generated exactly once at `startRound`; retries reuse the same secret and it is never regenerated or edited.
- Seat tokens are stored hashed; rooms expire after 24 hours.

---

## Getting Started

```bash
npm install
npm run dev
```

Open http://localhost:3000.

Local development uses a single-process in-memory store, so **no database setup is needed** to play on your own machine. Use two browser profiles (or a phone on the same network) to test both teams.

### Environment variables (production)

| Variable | Purpose |
|---|---|
| `UPSTASH_REDIS_REST_URL` | Upstash Redis REST URL |
| `UPSTASH_REDIS_REST_TOKEN` | Upstash Redis REST token |

Set these on Vercel (Marketplace → Upstash for Redis) before playing online. See [DEPLOYMENT.md](./DEPLOYMENT.md).

### Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run build` | Production build |
| `npm start` | Serve the production build |
| `npm test` | Run the Vitest suite |
| `npm run typecheck` | TypeScript check |
| `npm run cards:build` | Rebuild the curated card snapshot (add `--fetch` for live data, `--download-images` to host images locally) |
| `npm run playtest` | Full two-team round against a running server (needs `npm run build && npm start` first) |

---

## Project Structure

```
app/                    Next.js pages + API routes
  page.tsx              Landing: create / join room
  room/[code]/page.tsx  Room shell (join form, polling, lobby and game)
  api/rooms/            create, join, state, action route handlers
components/
  HomeClient.tsx        Landing screen
  RoomClient.tsx        Room shell: join form, polling states, phase routing
  lobby/Lobby.tsx       Lobby screen + settings
  game/                 Auction stage, challenge board, bid controls,
                        trade panel, reveal screen
  CardView.tsx          Card images with fallback frames
lib/
  engine/               Types, pure reducer (room.ts), public view projector
  challenge/            Template engine + generator
  cards/                Snapshot loader, mode/selector matching, lot selection
  server/               Upstash/in-memory store with CAS, auth, room orchestration
  client/               API helpers, polling hook, shared prop types
data/cards.json         Curated card snapshot (137 cards)
scripts/                Card snapshot build script + HTTP playtest
tests/                  Engine, challenge, cards, view leak and server tests
docs/PLAN.md            Agreed design & architecture plan
```

---

## Testing

```bash
npm test          # engine, challenge generator, cards, hidden-info view, server
npm run playtest  # full two-team round over HTTP (start the server first)
npm run typecheck
npm run build
```

The suite covers full simulated rounds, bidding/trade edge cases, budget and card conservation, hidden-information leaks in pre-reveal views, and challenge/hint invariants.

---

## Deploying to Vercel

1. Push this repo to GitHub.
2. In Vercel, **Add New → Project** and import the repo (framework auto-detects Next.js).
3. In the project, open **Storage / Marketplace → Upstash for Redis** (free plan) and connect it to the project. This injects `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`.
4. Redeploy. Share the URL and the room code: done.

No cron jobs, no WebSocket servers, no background workers.

---

## Scope & Non-Goals (MVP)

Built: Challenge-first mode, two teams, online rooms, manual-close ascending auction, challenge-aware card pool, word hints, both trade windows, reveal.

Not built (future): auction-first mode, continuous-challenges mode, accounts/persistence, chat, spectators, traditional scoring, full Yu-Gi-Oh! duel rules, online matchmaking.

---

## Credits & Licensing

- Card data and images: [YGOPRODeck](https://ygoprodeck.com/api-guide/). The snapshot is stored locally; images are served from their CDN unless you download them with `--download-images`.
- Yu-Gi-Oh! and all card text, names and artwork are © Konami Digital Entertainment / 4K Media. This is a free fan project with no monetization and no affiliation with or endorsement by Konami.
