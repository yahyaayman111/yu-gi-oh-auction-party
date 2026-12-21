# Deploying Yu-Gi-Oh! Auction Party on Vercel (free)

This app is designed to run on Vercel's free tier with **one** free add-on: Upstash Redis (via the Vercel Marketplace). There are no WebSockets, cron jobs or background workers: devices sync by polling once per second and every action is a normal API request.

## 1. Import the project

1. Go to <https://vercel.com/new>.
2. Import the GitHub repo (`yahyaayman111/yu-gi-oh-auction-party`).
3. Framework preset: **Next.js** (auto-detected). Build command `next build`, output defaults are fine. Click **Deploy** (the first deploy will not work for online rooms until step 2).

## 2. Add Upstash Redis (free)

The game stores room state (including the secret challenge) in Redis so every serverless function sees the same state.

1. Open the project in Vercel → **Storage** (or **Marketplace**) → **Create Database** / **Upstash for Redis**.
2. Choose the **Free** plan and create the database, then **Connect** it to this project for Production, Preview and Development.
3. Vercel injects these env vars automatically:
   - `UPSTASH_REDIS_REST_URL`
   - `UPSTASH_REDIS_REST_TOKEN`
4. Go to **Deployments → … → Redeploy** so the variables are picked up.

> Without Upstash variables, local `npm run dev` uses a single-process in-memory store, which is great for development but **does not work on Vercel** because requests hit different serverless instances.

## 3. Play

1. Open the deployment URL on the host's device → **Create a room**.
2. Share the 5-character code (or the invite link) with the other team.
3. Team B joins from their own phones with the code and picks **Team B**.
4. Host presses **Start Round**.

## Free-tier notes

- Rooms expire automatically after 24 hours of inactivity.
- A 10-minute round with 2–4 devices polling once per second costs roughly 1,500–3,000 Redis reads: far inside Upstash's free monthly quota for friends-scale play.
- Vercel Hobby is intended for non-commercial projects, which matches this free fan game.
- If traffic grows, raise the poll interval in `lib/client/useRoom.ts` (e.g. 1500–2000 ms) to cut reads.

## Troubleshooting

| Symptom | Fix |
|---|---|
| "Server storage is not configured" | Upstash env vars are missing on the deployment. Connect Upstash and redeploy. Visit `/api/health` on your deployment to confirm: it should report `"storage": "upstash"`. |
| A bid says the room updated too fast | Normal under simultaneous taps: the client refreshes and you can tap again. |
| Can't join after the round started | Joining is only allowed in the lobby; rejoin with the same device/browser to reclaim a seat. |
| Card images missing | Images load from the YGOPRODeck CDN in the player browser, with a styled fallback when one fails. To host them yourself, run `npm run cards:build -- --download-images` and commit `public/cards/` + `data/cards.json`. |
