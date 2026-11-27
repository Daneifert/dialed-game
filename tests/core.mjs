import { ok, done, wait, newRoom, players, writeAll, player } from "./helpers.mjs";
const code = await newRoom();
const ps = await players(code, ["Ann", "Bob", "Cy"]);
const [a, b, c] = ps;
ok(a.last.players.length === 3, "3 players joined");
ok(a.last.cluesEach === 3, "lobby says 3 clues each for 3 players");
a.send({ t: "start" }); await wait(250);
ok(ps.every((p) => p.last.phase === "write" && p.last.mine.length === 3), "everyone gets 3 cards to write");
ok(ps.every((p) => p.last.mine.every((m) => m.target != null)), "each writer sees their own targets");
const ids = (p) => p.last.mine.map((m) => m.i).join();
ok(new Set(ps.map(ids)).size === 3, "nobody receives anyone else's cards");
// A player cannot write on someone else's card
b.send({ t: "writeclue", i: a.last.mine[0].i, text: "hijack" }); await wait(120);
ok(a.last.mine[0].clue === "", "can't write a clue on another player's card");
await writeAll(ps);
ok(a.last.phase === "guess" && a.last.totalRounds === 9, "guessing starts automatically once all 9 clues are in");
const owners = [];
const targetLeaks = () => ps.some((p) => p.raw.some((r) => { const m = JSON.parse(r); return m.t === "state" && m.phase === "guess" && m.target != null && m.giver !== p.pid; }));
for (let r = 0; r < 9; r++) {
  const giver = ps.find((p) => p.pid === a.last.giver);
  owners.push(giver.pid);
  const guesser = ps.find((p) => p !== giver);
  ok(giver.last.target != null, `round ${r + 1}: clue giver sees the target`);
  giver.send({ t: "lockin" }); await wait(80);
  if (r === 0) ok(a.last.phase === "guess", "clue giver can't lock in their own clue");
  guesser.send({ t: "dial", value: 0.3 }); await wait(80);
  if (r === 0) ok(ps.filter((p) => p !== guesser).every((p) => p.raw.some((x) => JSON.parse(x).t === "dial")), "dial moves reach everyone live");
  const [g1, g2] = ps.filter((p) => p !== giver);
  g1.send({ t: "lockin" }); await wait(100);
  if (r === 0) {
    ok(a.last.phase === "guess" && a.last.locks.length === 1 && a.last.lockers.length === 2, "one lock-in isn't enough: waits for every guesser");
    g2.send({ t: "dial", value: 0.4 }); await wait(100);
    ok(a.last.locks.length === 0, "moving the needle clears everyone's lock");
    g1.send({ t: "lockin" }); await wait(80); g1.send({ t: "unlock" }); await wait(80);
    ok(a.last.locks.length === 0, "a guesser can undo their lock");
    g1.send({ t: "lockin" }); await wait(80);
  }
  g2.send({ t: "lockin" }); await wait(120);
  ok(a.last.phase === "reveal" && a.last.target != null, `round ${r + 1}: reveal after all guessers lock in`);
  a.send({ t: "next" }); await wait(150);
}
ok(!targetLeaks(), "no guesser ever received a target during guessing");
ok(owners.every((o, i) => i === 0 || o !== owners[i - 1]), "clue giver changes every round");
ok(a.last.phase === "over" && a.last.round === 9, "game ends after 9 rounds");
// Reconnect keeps seat and score
const score = a.last.score;
b.ws.close(); await wait(200);
ok(a.last.players.find((p) => p.id === b.pid).online === false, "dropped player shown offline");
const b2 = player(code, "Bob", b.pid); await b2.ready; await wait(200);
ok(a.last.players.length === 3 && b2.last.score === score, "rejoin reclaims seat, score kept");
a.send({ t: "again" }); await wait(150);
ok(a.last.phase === "lobby" && a.last.score === 0, "play again returns to lobby");
const bad = new WebSocket(`${process.env.URL ? process.env.URL.replace(/^http/, "ws") : "ws://localhost:8787"}/ws/ZZZZ`);
const msg = await new Promise((r) => (bad.onmessage = (e) => r(JSON.parse(e.data))));
ok(msg.t === "error", "unknown room code rejected");
// Reactions: allowed emoji go to everyone, others are ignored, spam is throttled
{
  const code2 = await newRoom();
  const [x, y] = await players(code2, ["Xan", "Yuri"]);
  x.send({ t: "react", e: "💯" }); x.send({ t: "react", e: "👉" }); x.send({ t: "react", e: "<script>" }); await wait(200);
  const got = y.raw.map((r) => JSON.parse(r)).filter((m) => m.t === "react");
  ok(got.length === 1 && got[0].e === "💯" && got[0].from === x.pid, "reaction reaches others; spam throttled; unknown emoji dropped");
  // Leaving mid-round: if everyone still here has locked in, the round reveals.
  const z = player(code2, "Zed", "zedxxxxx-9"); await z.ready; await wait(200);
  x.send({ t: "start" }); await wait(200); await writeAll([x, y, z]);
  const giver = [x, y, z].find((p) => p.pid === x.last.giver);
  const [h1, h2] = [x, y, z].filter((p) => p !== giver);
  h1.send({ t: "lockin" }); await wait(100);
  h2.ws.close(); await wait(250);
  ok(h1.last.phase === "reveal", "last holdout leaves: round reveals for those who locked in");
  [x, y, z, h1].forEach((p) => { try { p.ws.close(); } catch {} });
}
done();
