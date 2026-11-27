# Dialed

A free, real-time party game for phones. Everyone joins with a 4-letter code — no accounts, no app install.

**Play:** https://dialed.dialed-game.workers.dev

## How it plays

1. One person hosts a room and shares the link or code. Everyone joins on their own phone.
2. Pick card packs. Each card is a spectrum between two ideas, like *Costs pocket change ↔ Costs a fortune*.
3. **Everyone writes clues first.** Each player gets a few cards, each with a secret spot on the dial that only they can see, and writes a clue pointing to it (about 10 rounds in total, with a countdown).
4. **Then the team guesses**, one clue at a time. Everyone turns the same half-circle dial together, live. When every guesser has locked in, the target is revealed: closer means more points.

Extras: 10 packs / 385 original spectrum pairs, custom pairs per room, emoji reactions that float across everyone's screen, avatars, reconnect-safe seats.

## How it's built

- **Cloudflare Workers + Durable Objects**: one Durable Object per room holds the game state and talks to every phone over WebSockets. The server picks targets and only sends a target to its clue writer until the reveal, so nobody can peek.
- **Plain HTML/CSS/JS client** in `public/` with no build step.
- Runs comfortably on Cloudflare's free plan. Empty rooms delete themselves after 6 hours.

| Path | What it is |
|---|---|
| `src/index.ts` | Worker routes (`POST /api/new`, `GET /api/packs`, `/ws/<CODE>`) and the `Room` Durable Object (rules, timers, scoring) |
| `src/cards.ts` | All spectrum pairs, one `Left \| Right` per line. Add your own packs here |
| `public/` | The client: screens, dial, packs, settings |
| `tests/` | End-to-end tests that play scripted games over WebSockets |

## Run it locally

```bash
npm install
npm run dev
```

Open http://localhost:8787. To test with phones on the same Wi-Fi, open `http://<your-computer's-IP>:8787`. To play as two people on one computer, use `localhost:8787` in one tab and `127.0.0.1:8787` in another.

Tests (with `npm run dev` running): `npm test`. Create a `.dev.vars` file containing `FAST_TIMERS=1` so the timer tests can use a 3-second writing timer.

## Deploy your own copy

1. Make a free Cloudflare account, then run `npx wrangler login`.
2. Choose a workers.dev subdomain in the Cloudflare dashboard (Workers & Pages).
3. `npm run deploy`

## Theme music

The game plays a looping track from `public/theme.m4a` on the menus, in the lobby and while clues are written. **That file is not included in this repository**: the hosted game uses a licensed track that can't be redistributed. Drop in any audio file you have the rights to (royalty-free libraries work well), named `public/theme.m4a`. Without it, the game simply runs silent.

## License

Code and card content: MIT (see `LICENSE`). Dialed is an original game in the "guess the spot on a spectrum" party-game genre; its name, art, rules text and cards are its own.
