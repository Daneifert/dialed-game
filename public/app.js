// Dialed client. Plain JS, no build step.
const $ = (id) => document.getElementById(id);
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch {} },
};

// A stable per-device player id lets a player reconnect and keep their seat.
let pid = store.get("dialed.pid");
if (!pid) { pid = crypto.randomUUID(); store.set("dialed.pid", pid); }

let ws = null;
let state = null;
let code = null;
let name = store.get("dialed.name") || "";
let retry = 0;
let dragging = false;
const drafts = {};
// Buttons that replace each other in the same spot (Next round -> Lock it in) wait a moment
// before they work, so a double tap can't carry over and fire the new button by accident.
const armedAt = {};
function armLater(btn, key, ms = 1000) {
  if (!(key in armedAt)) { for (const k in armedAt) delete armedAt[k]; armedAt[key] = Date.now(); }
  const wait = ms - (Date.now() - armedAt[key]);
  if (wait > 0) { btn.disabled = true; setTimeout(() => (btn.disabled = false), wait); }
  return btn;
} // unsent clue text per card, so a re-render never wipes what you're typing

// ---------- settings (kept on this device) ----------
const EMOJIS = ["🙂", "😎", "🤓", "🥳", "😺", "🐶", "🦊", "🐼", "🐸", "🦄", "🐙", "🌵", "🍕", "🌮", "🚀", "⭐"];
const COLORS = ["#3b5bdb", "#7048e8", "#d6336c", "#f76707", "#f59f00", "#2b8a3e", "#0c8599", "#495057"];
const settings = Object.assign(
  { music: true, haptics: true, calm: false, avatar: { e: EMOJIS[Math.floor(Math.random() * EMOJIS.length)], c: COLORS[Math.floor(Math.random() * COLORS.length)] } },
  (() => { try { return JSON.parse(store.get("dialed.settings") || "{}"); } catch { return {}; } })(),
);
function saveSettings() {
  store.set("dialed.settings", JSON.stringify(settings));
  document.documentElement.classList.toggle("calm", settings.calm);
}
saveSettings();

const SCREENS = ["home", "play", "howto", "packs", "settings", "namePrompt", "room"];
let current = "home";
let backTo = "home";
function show(section) {
  for (const id of SCREENS) $(id).hidden = id !== section;
  current = section;
  window.scrollTo(0, 0);
  updateMusic();
}

// ---------- routing ----------
function route() {
  const m = location.pathname.match(/^\/r\/([A-Za-z]{4})$/);
  if (!m) {
    code = null;
    $("nameJoin").value = $("nameHost").value = name;
    show("home");
    return;
  }
  code = m[1].toUpperCase();
  $("roomCode").textContent = code;
  if (!name) {
    $("promptCode").textContent = code;
    $("nameInput2").value = "";
    show("namePrompt");
    $("nameInput2").focus();
    return;
  }
  show("room");
  connect();
}

function setName(v) {
  name = v.trim().slice(0, 20);
  store.set("dialed.name", name);
  return name;
}

// Menu buttons and Back links: data-go="play" switches screen, data-open="packs|settings" opens an
// overlay screen that remembers where you came from, data-back returns there.
document.addEventListener("click", (e) => {
  const t = e.target.closest("[data-go],[data-open],[data-back]");
  if (!t) return;
  unlockAudio();
  $("homeErr").textContent = "";
  if (t.dataset.go) return show(t.dataset.go);
  if (t.hasAttribute("data-back")) {
    if (backTo === "room" && state) render();
    return show(backTo);
  }
  backTo = current;
  if (t.dataset.open === "packs") openPacks();
  if (t.dataset.open === "settings") openSettings();
});

// Join / Host tabs
function setTab(which) {
  for (const t of document.querySelectorAll(".tab")) t.classList.toggle("on", t.dataset.tab === which);
  $("tab-join").hidden = which !== "join";
  $("tab-host").hidden = which !== "host";
  $("homeErr").textContent = "";
}
for (const t of document.querySelectorAll(".tab")) t.onclick = () => setTab(t.dataset.tab);

$("createBtn").onclick = async () => {
  if (!setName($("nameHost").value)) return ($("homeErr").textContent = "Enter your name first.");
  $("createBtn").disabled = true;
  try {
    const r = await fetch("/api/new", { method: "POST" });
    const j = await r.json();
    if (!j.code) throw new Error(j.error || "failed");
    history.pushState(null, "", `/r/${j.code}`);
    route();
  } catch (e) {
    $("homeErr").textContent = "Couldn't create a room. Try again.";
  } finally {
    $("createBtn").disabled = false;
  }
};
$("nameHost").onkeydown = (e) => { if (e.key === "Enter") $("createBtn").click(); };

$("joinBtn").onclick = () => {
  const c = $("codeInput").value.trim().toUpperCase();
  if (!/^[A-Z]{4}$/.test(c)) return ($("homeErr").textContent = "Room codes are 4 letters.");
  if (!setName($("nameJoin").value)) return ($("homeErr").textContent = "Enter your name first.");
  history.pushState(null, "", `/r/${c}`);
  route();
};
$("codeInput").onkeydown = $("nameJoin").onkeydown = (e) => { if (e.key === "Enter") $("joinBtn").click(); };

$("enterBtn").onclick = () => {
  if (!setName($("nameInput2").value)) return;
  route();
};
$("nameInput2").onkeydown = (e) => { if (e.key === "Enter") $("enterBtn").click(); };

$("copyLink").onclick = async () => {
  const link = `${location.origin}/r/${code}`;
  try {
    if (navigator.share && matchMedia("(pointer: coarse)").matches) await navigator.share({ title: "Join my Dialed game", url: link });
    else { await navigator.clipboard.writeText(link); flash("Link copied"); }
  } catch {}
};

window.onpopstate = () => { if (ws) { ws.onclose = null; ws.close(); ws = null; } route(); };

// ---------- connection ----------
function connect() {
  if (ws) return;
  const proto = location.protocol === "https:" ? "wss" : "ws";
  ws = new WebSocket(`${proto}://${location.host}/ws/${code}`);
  ws.onopen = () => { retry = 0; $("roomErr").textContent = ""; sendJoin(); };
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.t === "state") { state = m; render(); }
    else if (m.t === "react") floatReaction(m);
    else if (m.t === "dial") { if (!dragging && state) { state.dial = m.dial; placeMarker(m.dial); } }
    else if (m.t === "error") { $("roomErr").textContent = m.msg; if (/not found/i.test(m.msg)) { ws.onclose = null; ws = null; } }
  };
  ws.onclose = () => {
    ws = null;
    $("roomErr").textContent = "Reconnecting…";
    setTimeout(connect, Math.min(8000, 500 * 2 ** retry++));
  };
}
// Reconnect quickly when a phone wakes up.
document.addEventListener("visibilitychange", () => { if (!document.hidden && code && !ws && name) connect(); });

function sendJoin() { send({ t: "join", pid, name, avatar: settings.avatar }); }
function send(msg) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(msg)); }

// ---------- rendering ----------
function el(tag, props = {}, text) {
  const n = document.createElement(tag);
  Object.assign(n, props);
  if (text != null) n.textContent = text;
  return n;
}

function render() {
  const s = state;
  if (s.serverNow) clockSkew = s.serverNow - Date.now();
  effectsFor(s);
  tickTimer();
  updateMusic();
  if (current === "packs") renderPacks();
  const me = s.you;
  const isGiver = me === s.giver;
  const giverName = s.players.find((p) => p.id === s.giver)?.name ?? "?";

  $("score").textContent = s.score;
  $("round").textContent = s.phase === "lobby" ? `0 of ~${s.totalRounds}` : s.phase === "write" ? `0 of ${s.totalRounds}` : `${s.round} of ${s.totalRounds}`;
  const giverOnline = s.players.find((p) => p.id === s.giver)?.online;
  const list = $("playerList");
  list.replaceChildren(...s.players.map((p) => {
    const li = el("li");
    li.append(avatarEl(p.avatar), el("span", {}, p.name + (p.id === s.giver ? " · clue giver" : "")));
    if (!p.online) li.classList.add("off");
    if (p.id === s.giver) li.classList.add("giver");
    if (p.id === me) li.classList.add("me");
    return li;
  }));

  const status = $("status");
  const actions = $("actions");
  // While writing, the gauge shows your next unwritten card and its secret target.
  const writing = s.phase === "write" ? s.mine.find((p) => !p.clue) : null;
  const shown = writing ? { card: writing.card, target: writing.target } : { card: s.card, target: s.target };
  $("board").hidden = !(writing || s.phase === "guess" || s.phase === "reveal");
  // Keep the clue box (and your cursor) in place while you're still on the same card.
  const formKey = writing ? `w${writing.i}` : "";
  const keepForm = formKey !== "" && actions.dataset.form === formKey;
  if (!keepForm) { actions.replaceChildren(); actions.dataset.form = formKey; }
  $("lobbyExtras").hidden = s.phase !== "lobby";
  renderLobbyPacks(s);
  $("marker").toggleAttribute("hidden", !!writing);

  if (shown.card) {
    $("leftWord").textContent = "← " + shown.card.left;
    $("rightWord").textContent = shown.card.right + " →";
  }
  $("clueShow").textContent = !writing && s.clue ? `“${s.clue}”` : "";

  // Target zones: only drawn when the server sent us a target.
  if (shown.target != null) drawZones(shown.target, s.bands);
  $("zones").toggleAttribute("hidden", shown.target == null);
  if (!dragging) placeMarker(s.dial);
  $("track").classList.toggle("draggable", s.phase === "guess" && !isGiver);

  switch (s.phase) {
    case "lobby": {
      const online = s.players.filter((p) => p.online).length;
      status.textContent = online < 2
        ? "Waiting for at least one more player. Share the invite above."
        : `${online} players: everyone writes ${s.cluesEach} clue${s.cluesEach > 1 ? "s" : ""} in ${mmss(s.writeSecondsEach)}, then about ${s.totalRounds} rounds of guessing.`;
      const poolSize = s.deckList.filter((d) => s.decks.includes(d.id)).reduce((n, d) => n + d.count, 0) + s.custom.length;
      const b = el("button", { className: "pill light", disabled: online < 2 || poolSize === 0 }, "Start game");
      b.onclick = () => send({ t: "start" });
      actions.append(b);
      const ed = customEditor(s);
      if (ed.parentNode !== $("lobbyExtras")) $("lobbyExtras").replaceChildren(ed); // never re-insert: that would drop typing focus
      break;
    }
    case "write": {
      if (writing) {
        const n = s.mine.indexOf(writing) + 1;
        status.textContent = `Clue ${n} of ${s.mine.length}. Only you can see this target. Write a clue that points to it.`;
        if (keepForm) break;
        const inp = el("input", { maxLength: 80, placeholder: "Your clue" });
        inp.value = drafts[writing.i] ?? "";
        inp.oninput = () => (drafts[writing.i] = inp.value);
        const b = el("button", { className: "pill light" }, n < s.mine.length ? "Save & next card" : "Save last clue");
        b.onclick = () => { if (inp.value.trim()) { send({ t: "writeclue", i: writing.i, text: inp.value }); delete drafts[writing.i]; } };
        inp.onkeydown = (e) => { if (e.key === "Enter") b.click(); };
        const nc = el("button", { className: "ghost" }, "Different card");
        nc.onclick = () => { delete drafts[writing.i]; send({ t: "swapcard", i: writing.i }); };
        actions.append(inp, b, nc);
        if (!matchMedia("(pointer: coarse)").matches) setTimeout(() => inp.focus({ preventScroll: true }), 0);
      } else {
        const waiting = s.progress.filter((p) => p.done < p.total);
        status.textContent = s.mine.length
          ? "Your clues are in. Waiting for everyone else…"
          : "Everyone is writing their clues. You'll guess with the team.";
        const list = el("div", { className: "progress" });
        for (const p of s.progress) {
          const pl = s.players.find((x) => x.id === p.id);
          const row = el("div", { className: "prog-row" + (p.done === p.total ? " done" : "") });
          row.append(avatarEl(pl?.avatar), el("span", {}, pl?.name ?? "?"), el("b", {}, p.done === p.total ? "✓ done" : `${p.done} / ${p.total}`));
          list.append(row);
        }
        actions.append(list);
        // If the only people still writing have left, the rest can play what's written.
        const stuck = waiting.length > 0 && waiting.every((p) => !s.players.find((x) => x.id === p.id)?.online);
        if (stuck) {
          const go = el("button", { className: "pill light" }, "Play the clues we have");
          go.onclick = () => send({ t: "startnow" });
          actions.append(go);
        }
      }
      break;
    }
    case "guess": {
      const need = s.lockers, locked = s.locks.filter((id) => need.includes(id));
      const iLocked = s.locks.includes(me);
      if (isGiver) {
        status.textContent = "This one's your clue. Your team is turning the dial. No hints!";
      } else {
        status.textContent = iLocked
          ? "You're locked in. Waiting for the others… (moving the needle unlocks everyone)"
          : `${giverName}'s clue. Agree on a spot, then everyone locks in.`;
        const b = iLocked
          ? el("button", { className: "ghost" }, "Locked in ✓ · tap to undo")
          : el("button", { className: "pill light" }, "Lock it in");
        b.onclick = () => { send({ t: iLocked ? "unlock" : "lockin" }); buzz(20); };
        actions.append(iLocked ? b : armLater(b, `guess:${s.round}`));
      }
      if (need.length > 1 || isGiver) {
        const row = el("div", { className: "lockrow" });
        row.append(el("span", {}, `${locked.length} of ${need.length} locked in`));
        for (const id of need) {
          const pl = s.players.find((x) => x.id === id);
          const a = avatarEl(pl?.avatar);
          a.title = pl?.name ?? "";
          if (s.locks.includes(id)) a.classList.add("locked");
          row.append(a);
        }
        actions.append(row);
      }
      actions.append(reactionBar(s));
      break;
    }
    case "reveal": {
      // A beat of suspense: hold back the target and the points for a moment.
      const wait = SUSPENSE_MS - (Date.now() - revealAt);
      if (wait > 0) {
        status.textContent = "And the answer is…";
        $("zones").toggleAttribute("hidden", true);
        clearTimeout(suspenseTimer);
        suspenseTimer = setTimeout(() => state && render(), wait + 20);
        break;
      }
      status.textContent = s.lastPoints === 4 ? "Bullseye!" : s.lastPoints ? "Nice!" : "Reveal!";
      actions.append(el("div", { className: "points" }, s.lastPoints ? `+${s.lastPoints} points` : "Missed it. 0 points"));
      const last = s.round >= s.totalRounds;
      const b = el("button", { className: "pill light" }, last ? "See final score" : "Next round");
      b.onclick = () => send({ t: "next" });
      actions.append(armLater(b, `reveal:${s.round}`), reactionBar(s));
      break;
    }
    case "over": {
      const avg = s.score / Math.max(1, s.totalRounds);
      const verdict = avg >= 3 ? "Mind readers." : avg >= 2 ? "Totally in sync." : avg >= 1 ? "Getting warmer." : "Static on the line.";
      status.textContent = "Game over!";
      actions.append(
        el("div", { className: "points" }, `${s.score} points in ${s.totalRounds} rounds`),
        el("div", { className: "verdict" }, verdict),
      );
      const b = el("button", { className: "pill light" }, "Play again");
      b.onclick = () => send({ t: "again" });
      actions.append(b);
      break;
    }
  }
}

// ---------- packs screen ----------
let packs = null;
let previewId = null;
async function loadPacks() {
  if (packs) return packs;
  try { packs = (await (await fetch("/api/packs")).json()).packs; } catch { packs = []; }
  return packs;
}
async function openPacks() {
  show("packs");
  await loadPacks();
  renderPacks();
}
function renderPacks() {
  if (!packs) return;
  const inRoom = backTo === "room" && state;
  const canEdit = inRoom && state.phase === "lobby";
  $("packsTitle").textContent = inRoom ? "Choose packs" : "Packs";
  $("packsHint").textContent = canEdit
    ? "Tap a pack to turn it on or off for this game. Everyone sees the same choice."
    : inRoom ? "Packs can be changed in the lobby between games." : "Every pack is free. Pick which ones to play once you're in a room.";
  const grid = $("packGrid");
  grid.replaceChildren(...packs.map((p) => {
    const tile = packTile(p, inRoom && state.decks.includes(p.id));
    tile.onclick = () => {
      previewId = p.id;
      if (canEdit) toggleDeck(p.id);
      renderPacks();
    };
    return tile;
  }));
  const pv = $("packPreview");
  const p = packs.find((x) => x.id === previewId);
  pv.hidden = !p;
  if (p) {
    pv.replaceChildren(el("div", { className: "set-label" }, `${p.name} · ${p.blurb}`),
      ...p.samples.map((c) => el("div", { className: "sample" }, `${c.left}  ↔  ${c.right}`)));
  }
}

// One pack card: illustration on a patterned background, name and size underneath.
function packTile(p, on) {
  const tile = el("button", { className: "pack-tile" + (on ? " on" : "") });
  tile.dataset.id = p.id;
  const art = el("div", { className: `pack-art pat-${p.art.pattern}` });
  art.style.setProperty("--a", p.art.a);
  art.style.setProperty("--b", p.art.b);
  const svg = window.packArtSvg?.(p.id);
  if (svg) art.innerHTML = svg;
  else art.append(el("span", { className: "pack-emoji" }, p.art.emoji));
  art.append(el("span", { className: "pack-check" }, "✓"));
  const label = el("div", { className: "pack-label" });
  label.append(el("b", {}, p.name), el("small", {}, `${p.count} cards`));
  tile.append(art, label);
  return tile;
}
function toggleDeck(id) {
  const ids = state.decks.includes(id) ? state.decks.filter((x) => x !== id) : [...state.decks, id];
  state.decks = ids; // show it right away; the server's broadcast confirms
  send({ t: "decks", ids });
}

// Lobby: a scrolling row of pack cards. Built once and updated in place so the row keeps its
// scroll position when someone joins or toggles a pack.
function renderLobbyPacks(s) {
  const box = $("lobbyPacks");
  box.hidden = s.phase !== "lobby";
  if (box.hidden) return;
  if (!packs) { loadPacks().then(() => state && renderLobbyPacks(state)); return; }
  if (!box.firstChild) {
    const head = el("div", { className: "row-head" });
    head.append(el("b", {}, "Pick your packs"), el("small", { id: "packSum" }));
    const row = el("div", { className: "pack-row" });
    for (const p of packs) {
      const t = packTile(p, false);
      t.onclick = () => { if (state?.phase === "lobby") { toggleDeck(p.id); renderLobbyPacks(state); } };
      row.append(t);
    }
    const more = el("button", { className: "linkish" }, "See sample cards ›");
    more.onclick = () => { backTo = "room"; openPacks(); };
    box.append(head, row, more);
  }
  for (const t of box.querySelectorAll(".pack-tile")) t.classList.toggle("on", s.decks.includes(t.dataset.id));
  const n = packs.filter((p) => s.decks.includes(p.id)).reduce((a, p) => a + p.count, 0) + s.custom.length;
  $("packSum").textContent = s.decks.length ? `${s.decks.length} on · ${n} cards` : "Pick at least one";
}

function avatarEl(a) {
  const d = el("span", { className: "avatar" }, a?.e ?? "🙂");
  d.style.background = a?.c ?? "#3b5bdb";
  return d;
}

// ---------- settings screen ----------
function openSettings() {
  show("settings");
  $("setName").value = name;
    $("setMusic").checked = settings.music;
  $("setHaptics").checked = settings.haptics;
  $("setCalm").checked = settings.calm;
  renderAvatarPicker();
}
function renderAvatarPicker() {
  $("avatarBig").replaceChildren(avatarEl(settings.avatar));
  $("emojiPick").replaceChildren(...EMOJIS.map((e) => {
    const b = el("button", { className: e === settings.avatar.e ? "on" : "" }, e);
    b.onclick = () => { settings.avatar.e = e; settingsChanged(); };
    return b;
  }));
  $("colorPick").replaceChildren(...COLORS.map((c) => {
    const b = el("button", { className: c === settings.avatar.c ? "on" : "", ariaLabel: c });
    b.style.background = c;
    b.onclick = () => { settings.avatar.c = c; settingsChanged(); };
    return b;
  }));
}
function settingsChanged() {
  saveSettings();
  renderAvatarPicker();
  if (code && ws) sendJoin(); // update name/avatar in the room right away
}
$("setName").oninput = () => { if (setName($("setName").value)) { if (code && ws) sendJoin(); } };
$("setMusic").onchange = () => { settings.music = $("setMusic").checked; saveSettings(); unlockAudio(); updateMusic(); };
$("setHaptics").onchange = () => { settings.haptics = $("setHaptics").checked; saveSettings(); buzz(30); };
$("setCalm").onchange = () => { settings.calm = $("setCalm").checked; saveSettings(); };

// ---------- music + vibration ----------
// The only audio is the theme track (public/music.js). There are no synthesized sound effects.
let audio = null;
function unlockAudio() {
  if (!audio) { try { audio = new (window.AudioContext || window.webkitAudioContext)(); } catch {} }
  if (audio?.state === "suspended") audio.resume().then(updateMusic);
  else updateMusic();
}
document.addEventListener("pointerdown", unlockAudio, { once: true });
// ---------- reactions ----------
let lastReactSent = 0;
function reactionBar(s) {
  const bar = el("div", { className: "reactions" });
  for (const e of s.reactions ?? []) {
    const b = el("button", { className: "react-btn", ariaLabel: `React ${e}` }, e);
    b.onclick = () => {
      if (Date.now() - lastReactSent < 350) return;
      lastReactSent = Date.now();
      send({ t: "react", e });
    };
    bar.append(b);
  }
  return bar;
}
function floatReaction(m) {
  const pl = state?.players.find((p) => p.id === m.from);
  const f = el("div", { className: "floater" });
  f.append(el("span", { className: "floater-emoji" }, m.e), el("small", {}, pl?.name ?? ""));
  f.style.left = `${10 + Math.random() * 70}%`;
  f.style.setProperty("--drift", `${Math.round(Math.random() * 60 - 30)}px`);
  $("floaters").append(f);
  setTimeout(() => f.remove(), 2600);
}

// ---------- theme music ----------
// Plays (looping) on the home screens, in the lobby and while clues are written; fades out once
// guessing starts. Pauses when the tab is hidden.
function updateMusic() {
  if (!window.Groove) return;
  const quietPhase = current === "room" && state && !["lobby", "write"].includes(state.phase);
  const want = settings.music && audio && audio.state === "running" && !document.hidden && !quietPhase;
  if (want && !Groove.playing) Groove.start(audio);
  else if (!want && Groove.playing) Groove.stop();
}
document.addEventListener("visibilitychange", updateMusic);

// ---------- auto-update ----------
// A tab left open across a deploy keeps running the old code. When the tab comes back into view
// (and every few minutes), compare our app.js version with the live page's; if it changed, reload.
// Seats survive a reload, so the only thing we avoid is reloading mid-clue.
const MY_VERSION = (document.querySelector('script[src*="app.js"]')?.src.match(/v=(\d+)/) || [])[1];
async function checkForUpdate() {
  if (!MY_VERSION || document.hidden) return;
  if (state?.phase === "write" && state.mine.some((p) => !p.clue)) return; // don't lose a half-typed clue
  try {
    const html = await (await fetch("/", { cache: "no-store" })).text();
    const live = (html.match(/app\.js\?v=(\d+)/) || [])[1];
    if (live && live !== MY_VERSION) location.reload();
  } catch {}
}
document.addEventListener("visibilitychange", checkForUpdate);
setInterval(checkForUpdate, 5 * 60 * 1000);

// ---------- writing countdown ----------
// The server owns the deadline; we only display it. clockSkew corrects for a phone clock that's off.
let clockSkew = 0;
let lastLeft = null;
let autoSaved = 0; // the deadline whose drafts we already sent
const mmss = (sec) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;
function tickTimer() {
  const t = $("timer");
  const on = !!(state && state.phase === "write" && state.writeEndsAt && current === "room");
  t.hidden = !on;
  document.body.classList.toggle("timing", on);
  if (!on) { lastLeft = null; return; }
  const left = Math.max(0, Math.ceil((state.writeEndsAt - (Date.now() + clockSkew)) / 1000));
  t.textContent = mmss(left);
  t.classList.toggle("low", left <= 30);
  t.classList.toggle("urgent", left <= 10);
  if (left !== lastLeft) {
    if (left === 30) buzz(60);
    // Just before time runs out, save any clue you've typed but not saved, so it isn't lost.
    if (left <= 1 && autoSaved !== state.writeEndsAt) {
      autoSaved = state.writeEndsAt;
      for (const p of state.mine) {
        const d = (drafts[p.i] ?? "").trim();
        if (!p.clue && d) { send({ t: "writeclue", i: p.i, text: d }); delete drafts[p.i]; }
      }
    }
  }
  lastLeft = left;
}
setInterval(tickTimer, 250);

function buzz(pattern) { if (settings.haptics && navigator.vibrate) navigator.vibrate(pattern); }

// Fire sounds/vibration on phase changes, not on every state message.
let lastKey = "";
const SUSPENSE_MS = 1100;
let revealAt = 0, suspenseTimer = null;
function effectsFor(s) {
  const key = `${s.phase}:${s.round}:${s.giver}`;
  if (key === lastKey) return;
  const first = lastKey === ""; // joining mid-reveal shouldn't replay the drumroll
  lastKey = key;
  if (s.phase === "write" && s.mine.length) buzz([30, 60, 30]);
  if (s.phase === "reveal") {
    revealAt = first ? 0 : Date.now();
    setTimeout(() => buzz(s.lastPoints ? [40, 40, 80] : 120), first ? 0 : SUSPENSE_MS);
  }
}

// The editor is built once and reused, so a re-render (someone joins) never wipes what you're typing.
let editor = null;
function customEditor(s) {
  const asText = (cards) => cards.map((c) => `${c.left} | ${c.right}`).join("\n");
  if (!editor) {
    editor = el("details", { className: "custom" });
    const sum = el("summary");
    const ta = el("textarea", { rows: 6, placeholder: "One pair per line, like:\nSoggy cereal | Perfect crunch\nTerrible pun | Brilliant pun" });
    const save = el("button", {}, "Save custom pairs");
    const note = el("small", { className: "note" });
    save.onclick = () => {
      const cards = ta.value.split("\n").map((l) => l.split("|")).filter((p) => p.length === 2 && p[0].trim() && p[1].trim())
        .map(([left, right]) => ({ left: left.trim(), right: right.trim() }));
      const bad = ta.value.split("\n").filter((l) => l.trim() && l.split("|").length !== 2).length;
      send({ t: "custom", cards });
      editor.dirty = false;
      note.textContent = bad ? `Skipped ${bad} line(s) without exactly one "|".` : "Saved.";
    };
    ta.oninput = () => { editor.dirty = true; note.textContent = ""; };
    editor.append(sum, ta, save, note);
    editor.sum = sum; editor.ta = ta;
  }
  editor.sum.textContent = `Custom pairs (${s.custom.length})`;
  if (!editor.dirty && document.activeElement !== editor.ta) editor.ta.value = asText(s.custom);
  return editor;
}

// ---------- gauge ----------
// Value 0..1 runs left to right across a half circle centred at (CX, CY).
const CX = 110, CY = 112, R_OUT = 100, R_IN = 56;
const pt = (v, r) => {
  const a = Math.PI * (1 - v);
  return [CX + r * Math.cos(a), CY - r * Math.sin(a)];
};
function sector(v1, v2) {
  v1 = Math.max(0, v1); v2 = Math.min(1, v2);
  const [x1, y1] = pt(v1, R_OUT), [x2, y2] = pt(v2, R_OUT), [x3, y3] = pt(v2, R_IN), [x4, y4] = pt(v1, R_IN);
  return `M${x1} ${y1} A${R_OUT} ${R_OUT} 0 0 1 ${x2} ${y2} L${x3} ${y3} A${R_IN} ${R_IN} 0 0 0 ${x4} ${y4} Z`;
}
function placeMarker(v) { $("marker").setAttribute("transform", `rotate(${(v - 0.5) * 180} ${CX} ${CY})`); }

function drawZones(t, bands) {
  const byPts = Object.fromEntries(bands.map((b) => [b.points, b.within]));
  for (const pts of [2, 3, 4]) document.querySelector(`.z${pts}`).setAttribute("d", sector(t - byPts[pts], t + byPts[pts]));
}

// ---------- dragging ----------
let lastSent = 0, pending = null, timer = null;
function sendDial(v) {
  if (state) state.dial = v;
  const now = Date.now();
  pending = v;
  if (now - lastSent >= 60) { lastSent = now; send({ t: "dial", value: v }); pending = null; }
  else if (!timer) timer = setTimeout(() => { timer = null; if (pending != null) sendDial(pending); }, 60);
}

const track = $("track");
function valueAt(e) {
  // Convert the pointer to gauge coordinates, then to an angle around the hub.
  const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(track.getScreenCTM().inverse());
  const ang = Math.atan2(CY - p.y, p.x - CX);
  if (ang < 0) return p.x < CX ? 0 : 1; // below the hub: snap to the nearer end
  return Math.min(1, Math.max(0, 1 - ang / Math.PI));
}
track.addEventListener("pointerdown", (e) => {
  if (!state || state.phase !== "guess" || state.you === state.giver) return;
  dragging = true;
  track.setPointerCapture(e.pointerId);
  const v = valueAt(e); placeMarker(v); sendDial(v);
});
track.addEventListener("pointermove", (e) => {
  if (!dragging) return;
  const v = valueAt(e); placeMarker(v); sendDial(v);
});
track.tabIndex = 0;
track.setAttribute("role", "slider");
track.setAttribute("aria-label", "Spectrum marker");
track.addEventListener("keydown", (e) => {
  if (!state || state.phase !== "guess" || state.you === state.giver) return;
  const step = e.shiftKey ? 0.05 : 0.01;
  let v = state.dial;
  if (e.key === "ArrowLeft") v -= step;
  else if (e.key === "ArrowRight") v += step;
  else return;
  e.preventDefault();
  v = Math.min(1, Math.max(0, v));
  placeMarker(v); sendDial(v);
});
const endDrag = () => { if (dragging) { dragging = false; if (pending != null) sendDial(pending); } };
track.addEventListener("pointerup", endDrag);
track.addEventListener("pointercancel", endDrag);

function flash(msg) {
  const c = $("copyLink"), old = c.innerHTML;
  c.textContent = msg;
  setTimeout(() => (c.innerHTML = old), 1200);
}

route();
