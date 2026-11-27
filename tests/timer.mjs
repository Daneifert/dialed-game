import { ok, done, wait, newRoom, players } from "./helpers.mjs";
// Writing time: 1 minute a clue, at least 90 seconds.
{
  const code = await newRoom();
  const [a, b] = await players(code, ["Ann", "Bob"]);
  ok(a.last.writeSecondsEach === 300, "lobby previews 5:00 for 2 players (5 clues each)");
  a.send({ t: "start", writeSeconds: 3 });
  for (let k = 0; k < 40 && a.last.phase !== "write"; k++) await wait(50); // allow a cold start
  const left = (a.last.writeEndsAt - a.last.serverNow) / 1000;
  const fast = left < 10; // FAST_TIMERS is only on in local dev
  ok(a.last.phase === "write" && a.last.writeEndsAt > 0, "writing phase has a deadline");
  if (!fast) ok(Math.abs(left - 300) < 5, `deadline is about 5:00 away (${left.toFixed(1)}s)`);
  if (fast) {
    a.send({ t: "writeclue", i: a.last.mine[0].i, text: "only clue" }); await wait(3500);
    ok(a.last.phase === "guess" && a.last.totalRounds === 1 && b.last.writeEndsAt === 0, "time's up: plays the one clue written");
    // Nobody writes anything: back to the lobby.
    a.send({ t: "lockin" }); b.send({ t: "lockin" }); await wait(150);
    a.send({ t: "next" }); await wait(150); a.send({ t: "again" }); await wait(150);
    a.send({ t: "start", writeSeconds: 2 }); await wait(2600);
    ok(a.last.phase === "lobby", "time's up with no clues written: back to the lobby");
  } else console.log("SKIP expiry checks (FAST_TIMERS off on this server)");
  [a, b].forEach((p) => p.ws.close());
}
{
  const code = await newRoom();
  const ps = await players(code, ["A", "B", "C", "D", "E", "F", "G"]);
  ok(ps[0].last.writeSecondsEach === 90, "7 players (1 clue each) get the 1:30 minimum");
  ps.forEach((p) => p.ws.close());
}
done();
