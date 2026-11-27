import { DurableObject } from "cloudflare:workers";
import { DECKS, DEFAULT_DECKS, type Card } from "./cards";

interface Env {
  ROOMS: DurableObjectNamespace<Room>;
  ASSETS: Fetcher;
  FAST_TIMERS?: string; // "1" in .dev.vars lets tests ask for a short writing timer
}

// Letters that are hard to confuse when read aloud or on a small screen.
const CODE_ALPHABET = "BCDFGHJKLMNPQRSTVWXZ";
const CODE_RE = /^[A-Z]{4}$/;

function newCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(4));
  return Array.from(bytes, (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join("");
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);

    if (url.pathname === "/api/new" && req.method === "POST") {
      for (let i = 0; i < 10; i++) {
        const code = newCode();
        const stub = env.ROOMS.get(env.ROOMS.idFromName(code));
        if (await stub.init()) return Response.json({ code });
      }
      return Response.json({ error: "Could not create a room, try again" }, { status: 503 });
    }

    if (url.pathname === "/api/packs") {
      const packs = DECKS.map((d) => ({ id: d.id, name: d.name, blurb: d.blurb, art: d.art, count: d.cards.length, samples: d.cards.slice(0, 4) }));
      return Response.json({ packs, defaults: DEFAULT_DECKS }, { headers: { "Cache-Control": "public, max-age=300" } });
    }

    const ws = url.pathname.match(/^\/ws\/([A-Za-z]{4})$/);
    if (ws) {
      if (req.headers.get("Upgrade") !== "websocket") return new Response("Expected WebSocket", { status: 426 });
      const code = ws[1].toUpperCase();
      return env.ROOMS.get(env.ROOMS.idFromName(code)).fetch(req);
    }

    return env.ASSETS.fetch(req);
  },
};

// ---------- Room ----------

type Phase = "lobby" | "write" | "guess" | "reveal" | "over";
const PHASES: Phase[] = ["lobby", "write", "guess", "reveal", "over"];

interface Player {
  name: string;
  avatar: { e: string; c: string };
}

const DEFAULT_AVATAR = { e: "🙂", c: "#3b5bdb" };
function cleanAvatar(a: any) {
  const e = typeof a?.e === "string" && a.e.length > 0 && a.e.length <= 8 ? a.e : DEFAULT_AVATAR.e;
  const c = typeof a?.c === "string" && /^#[0-9a-f]{6}$/i.test(a.c) ? a.c : DEFAULT_AVATAR.c;
  return { e, c };
}

// One card a player writes a clue for. Everyone writes all their clues first, then the team guesses through them.
interface Prompt {
  owner: string;
  card: Card;
  target: number; // 0..1, secret: only the owner sees it until its reveal
  clue: string;
}

interface State {
  created: boolean;
  createdAt: number;
  players: Record<string, Player>; // pid -> player
  order: string[]; // join order
  phase: Phase;
  prompts: Prompt[]; // while writing: dealt cards; once guessing starts: play order
  qi: number; // which prompt is being guessed
  dial: number; // 0..1
  lastPoints: number | null;
  score: number;
  decks: string[]; // selected deck ids
  custom: Card[]; // pairs typed in by players, private to this room
  used: string[]; // "left|right" keys already dealt this cycle
  writeEndsAt: number; // when the writing phase closes (ms since epoch); 0 outside it
  locks: string[]; // guessers who've locked in the current dial position
}

// Reactions players can float across everyone's screen.
export const REACTIONS = ["👈", "👉", "💯", "🔥", "🤔", "😂", "😬"];
const REACT_GAP_MS = 350; // per player, so nobody can flood the screen

const MAX_PLAYERS = 20;
const MAX_NAME = 20;
const MAX_CLUE = 80;
const MAX_CUSTOM = 200;
// A room with nobody connected for this long is deleted, code and all.
const IDLE_EXPIRY_MS = 6 * 60 * 60 * 1000;
const MAX_SIDE = 40;
const TARGET_ROUNDS = 10;
// Writing time scales with how many clues each person writes: 1 minute a clue, at least 90 seconds.
// 1 clue -> 1:30, 2 -> 2:00, 3 -> 3:00, 5 -> 5:00.
export function writeSeconds(clues: number): number {
  return Math.max(90, 60 * clues);
}
const cardKey = (c: Card) => `${c.left}|${c.right}`;

// About 10 rounds a game: 3 players write 3 clues each, 5 players write 2 each, 7+ write 1 each.
export function cluesPerPlayer(players: number): number {
  return Math.max(1, Math.round(TARGET_ROUNDS / Math.max(1, players)));
}

// Points by distance from target (fraction of the full dial). Bands are drawn the same on the client.
export const BANDS = [
  { within: 0.025, points: 4 },
  { within: 0.075, points: 3 },
  { within: 0.125, points: 2 },
];

function scoreFor(dial: number, target: number): number {
  const d = Math.abs(dial - target);
  for (const b of BANDS) if (d <= b.within) return b.points;
  return 0;
}

function freshState(): State {
  return {
    created: false,
    createdAt: 0,
    players: {},
    order: [],
    phase: "lobby",
    prompts: [],
    qi: 0,
    dial: 0.5,
    lastPoints: null,
    score: 0,
    decks: [...DEFAULT_DECKS],
    custom: [],
    used: [],
    writeEndsAt: 0,
    locks: [],
  };
}

const randomTarget = () => 0.1 + Math.random() * 0.8; // keep the scoring bands on the dial

export class Room extends DurableObject<Env> {
  s: State = freshState();
  lastReact = new Map<string, number>();

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      const saved = await ctx.storage.get<State>("state");
      if (saved) {
        this.s = { ...freshState(), ...saved }; // fills fields added after a room was saved
        if (!this.s.used.every((u) => typeof u === "string")) this.s.used = [];
        if (!PHASES.includes(this.s.phase) || !Array.isArray(this.s.prompts)) {
          this.s.phase = "lobby"; // room saved by an older version mid-game
          this.s.prompts = [];
        }
      }
    });
  }

  async init(): Promise<boolean> {
    if (this.s.created) return false;
    this.s.created = true;
    this.s.createdAt = Date.now();
    await this.save();
    return true;
  }

  async save() {
    await this.ctx.storage.put("state", this.s);
    // While people are writing, the next alarm is the writing deadline; otherwise the idle check.
    const writing = this.s.phase === "write" && this.s.writeEndsAt > 0;
    await this.ctx.storage.setAlarm(writing ? this.s.writeEndsAt : Date.now() + IDLE_EXPIRY_MS);
  }

  // Fires IDLE_EXPIRY_MS after the last change. Wipe the room if it's empty, otherwise check again later.
  async alarm() {
    const s = this.s;
    if (s.phase === "write" && s.writeEndsAt > 0) {
      if (Date.now() < s.writeEndsAt - 50) return this.save(); // woke early: re-arm
      // Time's up: play whatever clues were written. If nobody wrote any, back to the lobby.
      if (s.prompts.some((p) => p.clue)) this.beginGuessing();
      else {
        s.prompts = [];
        s.phase = "lobby";
        s.writeEndsAt = 0;
      }
      await this.save();
      this.broadcast();
      return;
    }
    if (this.ctx.getWebSockets().length > 0) {
      await this.ctx.storage.setAlarm(Date.now() + IDLE_EXPIRY_MS);
      return;
    }
    await this.ctx.storage.deleteAll();
    this.s = freshState();
  }

  async fetch(req: Request): Promise<Response> {
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    this.ctx.acceptWebSocket(server);
    if (!this.s.created) {
      server.send(JSON.stringify({ t: "error", msg: "Room not found. Check the code." }));
      server.close(4004, "not found");
    }
    return new Response(null, { status: 101, webSocket: client });
  }

  pidOf(ws: WebSocket): string | null {
    return (ws.deserializeAttachment() as { pid?: string } | null)?.pid ?? null;
  }

  current(): Prompt | null {
    const s = this.s;
    return s.phase === "guess" || s.phase === "reveal" ? s.prompts[s.qi] ?? null : null;
  }

  connectedPids(exclude?: WebSocket): Set<string> {
    const set = new Set<string>();
    for (const ws of this.ctx.getWebSockets()) {
      if (ws === exclude) continue;
      const pid = this.pidOf(ws);
      if (pid) set.add(pid);
    }
    return set;
  }

  onlinePlayers(online = this.connectedPids()): string[] {
    return this.s.order.filter((id) => online.has(id));
  }

  // Each player gets their own view. A target is only sent to the player who owns that card,
  // or to everyone once that card is revealed. Other browsers never receive it.
  viewFor(pid: string | null, online: Set<string>) {
    const s = this.s;
    const cur = this.current();
    const giver = cur?.owner ?? null;
    const showTarget = cur !== null && (s.phase === "reveal" || pid === giver);
    const writing = s.phase === "write";
    const projected = cluesPerPlayer(this.onlinePlayers(online).length);
    return {
      t: "state",
      you: pid,
      phase: s.phase,
      players: s.order.map((id) => ({ id, name: s.players[id].name, avatar: s.players[id].avatar ?? DEFAULT_AVATAR, online: online.has(id) })),
      giver,
      card: cur?.card ?? null,
      clue: cur?.clue ?? "",
      dial: s.dial,
      target: showTarget ? cur!.target : null,
      lastPoints: s.lastPoints,
      score: s.score,
      round: s.phase === "guess" || s.phase === "reveal" ? s.qi + 1 : s.phase === "over" ? s.prompts.length : 0,
      totalRounds: s.phase === "lobby" ? projected * this.onlinePlayers(online).length : s.prompts.length,
      cluesEach: s.phase === "lobby" ? projected : null,
      writeEndsAt: writing ? s.writeEndsAt : 0,
      writeSecondsEach: writeSeconds(projected), // lobby preview of the writing time
      serverNow: Date.now(), // lets clients correct for a phone clock that's off
      // While writing: your own cards (with their targets), and only counts for everyone else.
      mine: writing ? s.prompts.map((p, i) => ({ i, card: p.card, target: p.target, clue: p.clue, owner: p.owner })).filter((p) => p.owner === pid) : [],
      progress: writing
        ? s.order
            .filter((id) => s.prompts.some((p) => p.owner === id))
            .map((id) => {
              const own = s.prompts.filter((p) => p.owner === id);
              return { id, done: own.filter((p) => p.clue).length, total: own.length };
            })
        : [],
      deckList: DECKS.map((d) => ({ id: d.id, name: d.name, blurb: d.blurb, count: d.cards.length })),
      decks: s.decks,
      custom: s.custom,
      bands: BANDS,
      locks: s.phase === "guess" ? s.locks : [],
      lockers: s.phase === "guess" ? this.lockers().filter((id) => online.has(id)) : [],
      reactions: REACTIONS,
    };
  }

  // Guessers whose lock is needed: everyone connected except the clue giver.
  lockers(exclude?: WebSocket): string[] {
    const giver = this.current()?.owner;
    return this.onlinePlayers(this.connectedPids(exclude)).filter((id) => id !== giver);
  }

  // Reveal once every connected guesser has locked in. Returns true if it revealed.
  checkLocks(exclude?: WebSocket): boolean {
    const s = this.s;
    const cur = this.current();
    if (s.phase !== "guess" || !cur) return false;
    const need = this.lockers(exclude);
    if (need.length === 0 || !need.every((id) => s.locks.includes(id))) return false;
    s.lastPoints = scoreFor(s.dial, cur.target);
    s.score += s.lastPoints;
    s.phase = "reveal";
    return true;
  }

  broadcast(exclude?: WebSocket) {
    const online = this.connectedPids(exclude);
    for (const ws of this.ctx.getWebSockets()) {
      if (ws === exclude) continue;
      try {
        ws.send(JSON.stringify(this.viewFor(this.pidOf(ws), online)));
      } catch {}
    }
  }

  // Dial moves are frequent, so they go out as a tiny message and aren't written to storage.
  broadcastDial(except: WebSocket) {
    const msg = JSON.stringify({ t: "dial", dial: this.s.dial });
    for (const ws of this.ctx.getWebSockets()) {
      if (ws === except) continue;
      try {
        ws.send(msg);
      } catch {}
    }
  }

  pool(): Card[] {
    const fromDecks = DECKS.filter((d) => this.s.decks.includes(d.id)).flatMap((d) => d.cards);
    return [...fromDecks, ...this.s.custom];
  }

  // Next card from the selected packs, no repeats until the pool runs out.
  deal(): Card {
    const s = this.s;
    const pool = this.pool();
    let remaining = pool.filter((c) => !s.used.includes(cardKey(c)));
    if (remaining.length === 0) {
      s.used = [];
      remaining = pool;
    }
    const card = remaining[Math.floor(Math.random() * remaining.length)];
    s.used.push(cardKey(card));
    return card;
  }

  // Everyone's clues are in: put them in play order so the clue giver changes every round.
  beginGuessing() {
    const s = this.s;
    const byOwner = new Map<string, Prompt[]>();
    for (const p of s.prompts.filter((p) => p.clue)) {
      if (!byOwner.has(p.owner)) byOwner.set(p.owner, []);
      byOwner.get(p.owner)!.push(p);
    }
    const owners = [...byOwner.keys()].sort(() => Math.random() - 0.5);
    const ordered: Prompt[] = [];
    for (let k = 0; ordered.length < s.prompts.filter((p) => p.clue).length; k++) {
      for (const o of owners) {
        const p = byOwner.get(o)![k];
        if (p) ordered.push(p);
      }
    }
    s.prompts = ordered;
    s.writeEndsAt = 0;
    s.locks = [];
    s.qi = 0;
    s.dial = 0.5;
    s.lastPoints = null;
    s.phase = "guess";
  }

  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    if (typeof raw !== "string" || raw.length > 32000) return; // custom decks can be long
    let m: any;
    try {
      m = JSON.parse(raw);
    } catch {
      return;
    }
    const s = this.s;
    const pid = this.pidOf(ws);

    if (m.t === "join") {
      const id = typeof m.pid === "string" && /^[a-z0-9-]{8,40}$/i.test(m.pid) ? m.pid : null;
      const name = typeof m.name === "string" ? m.name.trim().slice(0, MAX_NAME) : "";
      if (!id || !name) return ws.send(JSON.stringify({ t: "error", msg: "Enter a name." }));
      if (!s.players[id]) {
        if (s.order.length >= MAX_PLAYERS) return ws.send(JSON.stringify({ t: "error", msg: "Room is full." }));
        s.order.push(id);
      }
      s.players[id] = { name, avatar: cleanAvatar(m.avatar) }; // rejoining with the same pid reclaims the seat
      ws.serializeAttachment({ pid: id });
      await this.save();
      return this.broadcast();
    }

    if (!pid || !s.players[pid]) return; // must join first
    const cur = this.current();
    const isGiver = cur !== null && cur.owner === pid;
    const mineAt = (i: any): Prompt | null => {
      const p = Number.isInteger(i) ? s.prompts[i] : undefined;
      return s.phase === "write" && p && p.owner === pid ? p : null;
    };

    switch (m.t) {
      case "decks": {
        if (s.phase !== "lobby" || !Array.isArray(m.ids)) return;
        s.decks = DECKS.map((d) => d.id).filter((id) => m.ids.includes(id));
        break;
      }
      case "custom": {
        if (s.phase !== "lobby" || !Array.isArray(m.cards)) return;
        const seen = new Set<string>();
        const cards: Card[] = [];
        for (const c of m.cards.slice(0, MAX_CUSTOM)) {
          const left = String(c?.left ?? "").trim().slice(0, MAX_SIDE);
          const right = String(c?.right ?? "").trim().slice(0, MAX_SIDE);
          if (!left || !right) continue;
          const k = cardKey({ left, right }).toLowerCase();
          if (seen.has(k)) continue;
          seen.add(k);
          cards.push({ left, right });
        }
        s.custom = cards;
        break;
      }
      case "start": {
        const writers = this.onlinePlayers();
        if (s.phase !== "lobby" || writers.length < 2 || this.pool().length === 0) return;
        const per = cluesPerPlayer(writers.length);
        s.prompts = [];
        for (const owner of writers) for (let k = 0; k < per; k++) s.prompts.push({ owner, card: this.deal(), target: randomTarget(), clue: "" });
        s.score = 0;
        s.qi = 0;
        s.lastPoints = null;
        s.phase = "write";
        // Tests can ask for a short timer when FAST_TIMERS is on (local dev only).
        const secs = this.env.FAST_TIMERS === "1" && Number(m.writeSeconds) > 0 ? Number(m.writeSeconds) : writeSeconds(per);
        s.writeEndsAt = Date.now() + secs * 1000;
        break;
      }
      case "swapcard": {
        const p = mineAt(m.i);
        if (!p || p.clue) return;
        p.card = this.deal();
        p.target = randomTarget();
        break;
      }
      case "writeclue": {
        const p = mineAt(m.i);
        const text = String(m.text ?? "").trim().slice(0, MAX_CLUE);
        if (!p || !text) return;
        p.clue = text;
        if (s.prompts.every((q) => q.clue)) this.beginGuessing();
        break;
      }
      case "startnow": {
        // Someone left before finishing their clues: play the clues that were written.
        if (s.phase !== "write") return;
        const online = this.connectedPids();
        const waitingOnOnline = s.prompts.some((p) => !p.clue && online.has(p.owner));
        if (waitingOnOnline || !s.prompts.some((p) => p.clue)) return;
        this.beginGuessing();
        break;
      }
      case "dial": {
        if (s.phase !== "guess" || isGiver) return;
        const v = Number(m.value);
        if (!Number.isFinite(v)) return;
        s.dial = Math.min(1, Math.max(0, v));
        if (s.locks.length === 0) return this.broadcastDial(ws);
        s.locks = []; // the needle moved: everyone has to agree again
        this.broadcastDial(ws);
        break;
      }
      case "lockin":
        if (s.phase !== "guess" || isGiver || !cur || s.locks.includes(pid)) return;
        s.locks.push(pid);
        this.checkLocks();
        break;
      case "unlock":
        if (s.phase !== "guess" || !s.locks.includes(pid)) return;
        s.locks = s.locks.filter((x) => x !== pid);
        break;
      case "react": {
        if (!REACTIONS.includes(m.e)) return;
        const now = Date.now();
        if (now - (this.lastReact.get(pid) ?? 0) < REACT_GAP_MS) return;
        this.lastReact.set(pid, now);
        const msg = JSON.stringify({ t: "react", e: m.e, from: pid });
        for (const w of this.ctx.getWebSockets()) try { w.send(msg); } catch {}
        return;
      }
      case "next":
        if (s.phase !== "reveal") return;
        if (s.qi + 1 >= s.prompts.length) {
          s.phase = "over";
          break;
        }
        s.qi += 1;
        s.locks = [];
        s.dial = 0.5;
        s.lastPoints = null;
        s.phase = "guess";
        break;
      case "again": // play again with the same people; back to the lobby to change packs
        if (s.phase !== "over") return;
        s.score = 0;
        s.qi = 0;
        s.prompts = [];
        s.lastPoints = null;
        s.phase = "lobby";
        break;
      default:
        return;
    }
    await this.save();
    this.broadcast();
  }

  async webSocketClose(ws: WebSocket) {
    try {
      ws.close();
    } catch {}
    if (this.checkLocks(ws)) await this.save(); // the last holdout left: everyone else had locked in
    this.broadcast(ws); // update online dots
  }

  async webSocketError(ws: WebSocket) {
    if (this.checkLocks(ws)) await this.save();
    this.broadcast(ws);
  }
}
