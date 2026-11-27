// Shared helpers: a scripted player is a WebSocket that remembers the last state it received.
export const B = process.env.URL || "http://localhost:8787";
export const W = B.replace(/^http/, "ws");
// Over the internet, replies take longer than on localhost: stretch the waits for a live server.
const SLOW = /localhost|127\.0\.0\.1/.test(B) ? 1 : 3;
export const wait = (ms) => new Promise((r) => setTimeout(r, ms * SLOW));
let fails = 0;
export const ok = (c, m) => { console.log(c ? "PASS" : "FAIL", m); if (!c) fails++; };
export const done = () => { console.log(fails ? `${fails} FAILED` : "ALL PASS"); process.exit(fails ? 1 : 0); };
export async function newRoom() { return (await (await fetch(B + "/api/new", { method: "POST" })).json()).code; }
export function player(code, name, pid) {
  const p = { name, pid, last: null, raw: [], ws: new WebSocket(`${W}/ws/${code}`) };
  p.ws.onmessage = (e) => { p.raw.push(e.data); const m = JSON.parse(e.data); if (m.t === "state") p.last = m; };
  p.ready = new Promise((r) => (p.ws.onopen = () => { p.ws.send(JSON.stringify({ t: "join", pid, name })); r(); }));
  p.send = (m) => p.ws.send(JSON.stringify(m));
  return p;
}
export async function players(code, names) {
  const ps = names.map((n, i) => player(code, n, `${n.toLowerCase().padEnd(8, "x")}-${i}`));
  await Promise.all(ps.map((p) => p.ready));
  await wait(250);
  return ps;
}
// Everyone writes a clue for each of their cards.
export async function writeAll(ps) {
  for (const p of ps) for (const c of p.last.mine) { p.send({ t: "writeclue", i: c.i, text: `clue ${c.i}` }); await wait(40); }
  await wait(200);
}
