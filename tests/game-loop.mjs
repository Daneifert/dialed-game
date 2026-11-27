import { ok, done, wait, newRoom, players, writeAll } from "./helpers.mjs";
// Clues per player aims for about 10 rounds.
const expect = { 2: 5, 3: 3, 4: 3, 5: 2, 6: 2, 7: 1, 10: 1 };
for (const [n, per] of Object.entries(expect)) {
  const code = await newRoom();
  const ps = await players(code, Array.from({ length: +n }, (_, i) => "P" + i));
  ps[0].send({ t: "start" }); await wait(250);
  ok(ps.every((p) => p.last.mine.length === per), `${n} players write ${per} clue(s) each (${n * per} rounds)`);
  ps.forEach((p) => p.ws.close());
}
// Different card swaps card and target, only before writing
{
  const code = await newRoom();
  const ps = await players(code, ["Ann", "Bob"]);
  const [a, b] = ps;
  a.send({ t: "start" }); await wait(250);
  const first = a.last.mine[0];
  a.send({ t: "swapcard", i: first.i }); await wait(120);
  const after = a.last.mine[0];
  ok(after.target !== first.target, "different card gives a new card and target");
  a.send({ t: "writeclue", i: after.i, text: "x" }); await wait(100);
  a.send({ t: "swapcard", i: after.i }); await wait(100);
  ok(a.last.mine[0].clue === "x" && a.last.mine[0].target === after.target, "can't swap a card after writing its clue");
  // Bob leaves before writing; Ann finishes; Ann can play what's written
  for (const c of a.last.mine) if (!c.clue) { a.send({ t: "writeclue", i: c.i, text: "y" }); await wait(60); }
  ok(a.last.phase === "write", "still waiting while Bob's clues are missing");
  a.send({ t: "startnow" }); await wait(100);
  ok(a.last.phase === "write", "can't skip while Bob is online and still writing");
  b.ws.close(); await wait(200);
  a.send({ t: "startnow" }); await wait(150);
  ok(a.last.phase === "guess" && a.last.totalRounds === 5, "after Bob leaves, play Ann's 5 written clues");
  a.ws.close();
}
done();
