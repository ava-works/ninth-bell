// The Ninth Bell — game state, room interaction, lock panels, inventory,
// journal, hints, modes, and the chamber map. Rendering lives in render.js,
// puzzle generation in puzzles.js, chamber data in themes.js.

import { CHAMBERS, ITEMS, MODES } from "./themes.js";
import {
  generatePuzzle, checkPuzzle, verifyTower,
  SYMBOLS, COLOURS, BOOK_COLOURS, WEIGHT_SET,
} from "./puzzles.js";
import { drawRoom, propAt, ROOM_W, ROOM_H } from "./render.js";
import { sfx, setSoundEnabled, soundEnabled } from "./audio.js";

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const SHOT = params.get("shot");

const state = {
  mode: MODES[1],
  runSeed: params.get("seed") || String(Math.floor(Math.random() * 90000) + 10000),
  chamberIndex: 0,
  locksOpen: [false, false, false],
  puzzles: [],
  clueFound: [false, false, false],
  hintTier: [0, 0, 0],
  hintsThisChamber: 0,
  examined: new Set(),
  taken: new Set(),
  inventory: [],
  selectedItem: null,
  activeLock: 0,
  score: 0,
  moves: 0,
  wrong: 0,
  startedAt: Date.now(),
  chamberStartedAt: Date.now(),
  lastProgressAt: Date.now(),
  stallWarnedFor: -1,
  doorOpen01: 0,
  doorTarget: 0,
  hoverId: null,
  focusIndex: -1,
  finished: false,
  unlocked: loadUnlocked(),
  bestScore: Number(localStorage.getItem("ninth-bell-best") || 0),
};

function loadUnlocked() {
  try {
    const raw = JSON.parse(localStorage.getItem("ninth-bell-unlocked") || "[0]");
    return new Set(Array.isArray(raw) ? raw : [0]);
  } catch { return new Set([0]); }
}

function saveProgress() {
  if (SHOT) return;
  localStorage.setItem("ninth-bell-unlocked", JSON.stringify([...state.unlocked]));
  if (state.score > state.bestScore) {
    state.bestScore = state.score;
    localStorage.setItem("ninth-bell-best", String(state.bestScore));
  }
}

function chamber() { return CHAMBERS[state.chamberIndex]; }
function openCount() { return state.locksOpen.filter(Boolean).length; }

function toast(text, ms = 2600) {
  const el = $("toast");
  el.textContent = text;
  el.classList.add("show");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => el.classList.remove("show"), ms);
}

function journal(text, kind = "") {
  const box = $("journal");
  const p = document.createElement("p");
  if (kind) p.className = kind;
  p.textContent = text;
  box.appendChild(p);
  box.scrollTop = box.scrollHeight;
  while (box.children.length > 40) box.removeChild(box.firstChild);
}

function addScore(points, why) {
  state.score = Math.max(0, state.score + points);
  $("hud-score").textContent = String(state.score);
  if (why && points !== 0) toast(`${why} ${points > 0 ? "+" : ""}${points}`);
}

function markProgress() {
  state.lastProgressAt = Date.now();
  state.stallWarnedFor = -1;
}

// ---------- chamber setup ----------

function startChamber(index, { keepScore = true } = {}) {
  state.chamberIndex = index;
  state.locksOpen = [false, false, false];
  state.clueFound = [false, false, false];
  state.hintTier = [0, 0, 0];
  state.hintsThisChamber = 0;
  state.examined = new Set();
  state.taken = new Set();
  state.inventory = [];
  state.selectedItem = null;
  state.activeLock = 0;
  state.doorOpen01 = 0;
  state.doorTarget = 0;
  state.finished = false;
  state.chamberStartedAt = Date.now();
  markProgress();
  if (!keepScore) { state.score = 0; state.startedAt = Date.now(); }
  state.puzzles = chamber().locks.map((lock, li) =>
    generatePuzzle(lock.type, `${state.runSeed}:${index}:${li}:${lock.type}`));
  $("room-name").textContent = chamber().name;
  $("room-sub").textContent = chamber().sub;
  $("hud-room").textContent = `${index + 1} / 12`;
  $("hud-mode").textContent = state.mode.name;
  $("hud-score").textContent = String(state.score);
  $("seedline").textContent = `Tower seed ${state.runSeed} · 36 locks, every one solvable`;
  $("journal").innerHTML = "";
  journal(`${chamber().name}. ${chamber().sub}`);
  journal("Three locks on the door. Something in this room speaks to the first one.");
  renderLocks();
  renderInventory();
  openLockPanel(0);
}

function startTower(mode) {
  state.mode = mode;
  state.score = 0;
  state.moves = 0;
  state.wrong = 0;
  state.startedAt = Date.now();
  startChamber(0, { keepScore: false });
  toast(`${mode.name} mode. Twelve chambers, thirty-six locks.`, 3200);
}

// ---------- locks list ----------

function renderLocks() {
  const list = $("locks");
  list.innerHTML = "";
  chamber().locks.forEach((lock, i) => {
    const li = document.createElement("li");
    const open = state.locksOpen[i];
    const reachable = i === openCount();
    li.className = open ? "open" : reachable ? "active" : "locked";
    const btn = document.createElement("button");
    btn.type = "button";
    const icon = open ? "✓" : ["🗝️", "⚙️", "🔔"][i];
    const stateText = open ? "Open" : reachable ? (state.clueFound[i] ? "Clue found" : "Search the room") : "Sealed";
    btn.innerHTML = `<span class="lockicon">${icon}</span>
      <span class="lockname">${["First", "Second", "Third"][i]} lock — ${lock.name}</span>
      <span class="lockstate">${stateText}</span>`;
    btn.addEventListener("click", () => {
      sfx.click();
      if (open) { toast("That lock hangs open. It has done its work."); return; }
      if (!reachable) { toast("Sealed fast. The lock before it must open first."); sfx.wrong(); return; }
      openLockPanel(i);
    });
    li.appendChild(btn);
    list.appendChild(li);
  });
}

// ---------- inventory ----------

function giveItem(itemId) {
  if (state.inventory.includes(itemId)) return;
  state.inventory.push(itemId);
  sfx.pickup();
  addScore(50 * state.mode.scoreMul, `Found the ${ITEMS[itemId].name.toLowerCase()}.`);
  journal(`Taken: ${ITEMS[itemId].name}.`, "good");
  renderInventory();
}

function renderInventory() {
  const box = $("inventory");
  box.innerHTML = "";
  $("inv-count").textContent = state.inventory.length ? `(${state.inventory.length})` : "";
  const slots = Math.max(8, Math.ceil(state.inventory.length / 4) * 4);
  for (let i = 0; i < slots; i++) {
    const itemId = state.inventory[i];
    const slot = document.createElement("button");
    slot.type = "button";
    if (!itemId) {
      slot.className = "inv-slot";
      slot.innerHTML = `<span class="inv-icon">·</span><span>empty</span>`;
      slot.disabled = true;
    } else {
      slot.className = "inv-slot filled" + (state.selectedItem === itemId ? " selected" : "");
      slot.innerHTML = `<span class="inv-icon">${ITEMS[itemId].icon}</span><span>${ITEMS[itemId].name}</span>`;
      slot.title = ITEMS[itemId].name;
      slot.addEventListener("click", () => {
        state.selectedItem = state.selectedItem === itemId ? null : itemId;
        sfx.click();
        renderInventory();
        if (state.selectedItem) toast(`${ITEMS[itemId].name} in hand. Click where it belongs.`);
      });
    }
    box.appendChild(slot);
  }
}

// ---------- examining the room ----------

function examineProp(prop) {
  state.moves += 1;
  const ch = chamber();
  const locked = prop.lockedUntil !== undefined && !state.locksOpen[prop.lockedUntil];
  if (locked) {
    sfx.wrong();
    journal(`The ${prop.label.toLowerCase()} is locked fast. Something in this room opens it — the ${["first", "second", "third"][prop.lockedUntil]} lock, perhaps.`);
    toast(`Locked. Open the ${["first", "second", "third"][prop.lockedUntil]} lock first.`);
    return;
  }
  const firstTime = !state.examined.has(prop.id);
  state.examined.add(prop.id);
  sfx.examine();
  if (firstTime || prop.gives) journal(prop.text);

  // A selected item used on a prop: flavour, and occasionally insight.
  if (state.selectedItem) {
    const item = ITEMS[state.selectedItem];
    journal(`You try the ${item.name.toLowerCase()} on the ${prop.label.toLowerCase()}. It answers nothing — yet.`);
    state.selectedItem = null;
    renderInventory();
  }

  if (prop.gives && !state.taken.has(prop.id)) {
    state.taken.add(prop.id);
    giveItem(prop.gives);
  }

  // Clue for the current lock, hidden in plain sight on its prop.
  ch.locks.forEach((lock, li) => {
    if (lock.clueFrom !== prop.id || state.clueFound[li]) return;
    if (li > openCount()) {
      journal("Something here will matter later. The room is not ready to say what.");
      return;
    }
    state.clueFound[li] = true;
    markProgress();
    sfx.hint();
    journal(`Clue — ${lock.name}: ${state.puzzles[li].clue}`, "clue");
    addScore(80 * state.mode.scoreMul, "Clue found.");
    renderLocks();
    if (state.activeLock === li) openLockPanel(li);
  });
}

// ---------- lock puzzle panels ----------

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function sequenceStrip(length) {
  const strip = el("div", "sequence-strip");
  for (let i = 0; i < length; i++) strip.appendChild(el("span", "", "·"));
  return {
    node: strip,
    set(values) {
      [...strip.children].forEach((cell, i) => {
        cell.textContent = values[i] !== undefined ? values[i] : "·";
      });
    },
  };
}

const PANEL_BUILDERS = {
  keypad(puzzle, submit) {
    const wrap = el("div");
    const display = el("div", "keypad-display", "––––");
    let entry = "";
    const grid = el("div", "keypad-grid");
    const refresh = () => { display.textContent = (entry + "––––").slice(0, 4); };
    for (const key of ["1", "2", "3", "4", "5", "6", "7", "8", "9", "⌫", "0", "⏎"]) {
      const btn = el("button", key === "⏎" ? "enter" : "", key);
      btn.type = "button";
      btn.addEventListener("click", () => {
        if (key === "⌫") { entry = entry.slice(0, -1); sfx.click(); }
        else if (key === "⏎") { if (entry.length === 4) submit(entry); else sfx.wrong(); }
        else if (entry.length < 4) { entry += key; sfx.keyPress(Number(key)); }
        refresh();
        if (entry.length === 4 && key !== "⏎") setTimeout(() => submit(entry), 180);
      });
      grid.appendChild(btn);
    }
    wrap.append(display, grid);
    wrap.dataset.keypad = "1";
    wrap.pressKey = (digit) => {
      if (entry.length < 4) { entry += digit; sfx.keyPress(Number(digit)); refresh(); }
      if (entry.length === 4) setTimeout(() => submit(entry), 180);
    };
    return wrap;
  },

  dials(puzzle, submit) {
    const wrap = el("div");
    const values = [0, 0, 0];
    const row = el("div", "dial-row");
    const faces = [];
    ["First", "Second", "Third"].forEach((label, i) => {
      const dial = el("div", "dial");
      const face = el("button", "dial-face", "0");
      face.type = "button";
      face.setAttribute("aria-label", `${label} dial`);
      face.addEventListener("click", () => {
        values[i] = (values[i] + 1) % 10;
        face.textContent = String(values[i]);
        face.style.transform = `rotate(${values[i] * 36}deg)`;
        sfx.dialTurn();
      });
      faces.push(face);
      dial.append(face, el("small", "", label));
      row.appendChild(dial);
    });
    const actions = el("div", "puzzle-actions");
    const tryBtn = el("button", "try", "Turn the bolt");
    tryBtn.type = "button";
    tryBtn.addEventListener("click", () => submit(values.slice()));
    actions.appendChild(tryBtn);
    wrap.append(row, actions);
    return wrap;
  },

  symbols(puzzle, submit) {
    const wrap = el("div");
    const strip = sequenceStrip(4);
    const picked = [];
    const grid = el("div", "symbol-grid");
    for (const sym of SYMBOLS) {
      const btn = el("button", "", sym);
      btn.type = "button";
      btn.addEventListener("click", () => {
        if (picked.length >= 4) return;
        picked.push(sym);
        btn.classList.add("picked");
        strip.set(picked);
        sfx.keyPress(SYMBOLS.indexOf(sym) + 1);
        if (picked.length === 4) setTimeout(() => submit(picked.slice()), 200);
      });
      grid.appendChild(btn);
    }
    const actions = el("div", "puzzle-actions");
    const clear = el("button", "", "Clear");
    clear.type = "button";
    clear.addEventListener("click", () => {
      picked.length = 0;
      strip.set(picked);
      grid.querySelectorAll(".picked").forEach((b) => b.classList.remove("picked"));
      sfx.click();
    });
    actions.appendChild(clear);
    wrap.append(strip.node, grid, actions);
    return wrap;
  },

  colours(puzzle, submit) {
    const wrap = el("div");
    const strip = sequenceStrip(4);
    const picked = [];
    const row = el("div", "colour-row");
    for (const colour of COLOURS) {
      const btn = el("button", "", colour.label);
      btn.type = "button";
      btn.style.background = colour.hex;
      btn.addEventListener("click", () => {
        if (picked.length >= 4) return;
        picked.push(colour.id);
        strip.set(picked.map((id) => COLOURS.find((c) => c.id === id).label));
        sfx.keyPress(COLOURS.indexOf(colour) + 2);
        if (picked.length === 4) setTimeout(() => submit(picked.slice()), 200);
      });
      row.appendChild(btn);
    }
    const actions = el("div", "puzzle-actions");
    const clear = el("button", "", "Clear");
    clear.type = "button";
    clear.addEventListener("click", () => { picked.length = 0; strip.set(picked); sfx.click(); });
    actions.appendChild(clear);
    wrap.append(strip.node, row, actions);
    return wrap;
  },

  books(puzzle, submit) {
    const wrap = el("div");
    const strip = sequenceStrip(5);
    const picked = [];
    const row = el("div", "book-row");
    puzzle.shelf.forEach((title, i) => {
      const btn = el("button", "", title);
      btn.type = "button";
      btn.style.background = BOOK_COLOURS[i % BOOK_COLOURS.length];
      btn.style.color = "#f3e9d2";
      btn.addEventListener("click", () => {
        if (picked.includes(title) || picked.length >= 5) return;
        picked.push(title);
        btn.disabled = true;
        strip.set(picked);
        sfx.dialTurn();
        if (picked.length === 5) setTimeout(() => submit(picked.slice()), 220);
      });
      row.appendChild(btn);
    });
    const actions = el("div", "puzzle-actions");
    const clear = el("button", "", "Reshelve");
    clear.type = "button";
    clear.addEventListener("click", () => {
      picked.length = 0;
      strip.set(picked);
      row.querySelectorAll("button").forEach((b) => { b.disabled = false; });
      sfx.click();
    });
    actions.appendChild(clear);
    wrap.append(strip.node, row, actions);
    return wrap;
  },

  letters(puzzle, submit) {
    const wrap = el("div");
    const values = ["A", "A", "A", "A"];
    const row = el("div", "dial-row");
    ["First", "Second", "Third", "Fourth"].forEach((label, i) => {
      const dial = el("div", "dial");
      const face = el("button", "dial-face", "A");
      face.type = "button";
      face.setAttribute("aria-label", `${label} letter wheel`);
      face.addEventListener("click", () => {
        const next = (values[i].charCodeAt(0) - 64) % 26;
        values[i] = String.fromCharCode(65 + next);
        face.textContent = values[i];
        sfx.dialTurn();
      });
      dial.append(face, el("small", "", label));
      row.appendChild(dial);
    });
    const actions = el("div", "puzzle-actions");
    const tryBtn = el("button", "try", "Turn the bolt");
    tryBtn.type = "button";
    tryBtn.addEventListener("click", () => submit(values.join("")));
    actions.appendChild(tryBtn);
    wrap.append(row, actions);
    return wrap;
  },

  weights(puzzle, submit) {
    const wrap = el("div");
    const chosen = new Set();
    const read = el("div", "keypad-display", "0");
    const row = el("div", "weight-row");
    for (const w of WEIGHT_SET) {
      const btn = el("button", "", `${w}`);
      btn.type = "button";
      btn.setAttribute("aria-label", `Weight ${w}`);
      btn.addEventListener("click", () => {
        if (chosen.has(w)) chosen.delete(w); else chosen.add(w);
        btn.classList.toggle("on", chosen.has(w));
        read.textContent = String([...chosen].reduce((a, b) => a + b, 0));
        sfx.dialTurn();
      });
      row.appendChild(btn);
    }
    const actions = el("div", "puzzle-actions");
    const tryBtn = el("button", "try", "Let the balance judge");
    tryBtn.type = "button";
    tryBtn.addEventListener("click", () => submit([...chosen].reduce((a, b) => a + b, 0)));
    actions.appendChild(tryBtn);
    wrap.append(read, row, actions);
    return wrap;
  },

  clock(puzzle, submit) {
    const wrap = el("div");
    let hour = 12, minute = 0;
    const face = el("div", "clock-face");
    const read = el("div", "clock-read", "12:00");
    const refresh = () => { read.textContent = `${hour}:${String(minute).padStart(2, "0")}`; };
    const mkBtn = (label, fn) => {
      const btn = el("button", "", label);
      btn.type = "button";
      btn.addEventListener("click", () => { fn(); refresh(); sfx.dialTurn(); });
      return btn;
    };
    face.append(
      mkBtn("− hour", () => { hour = hour === 1 ? 12 : hour - 1; }),
      read,
      mkBtn("+ hour", () => { hour = hour === 12 ? 1 : hour + 1; }),
    );
    const minRow = el("div", "puzzle-actions");
    minRow.append(
      mkBtn("− 5 min", () => { minute = (minute + 55) % 60; }),
      mkBtn("+ 5 min", () => { minute = (minute + 5) % 60; }),
    );
    const actions = el("div", "puzzle-actions");
    const tryBtn = el("button", "try", "Strike the hour");
    tryBtn.type = "button";
    tryBtn.addEventListener("click", () => submit({ hour, minute }));
    actions.appendChild(tryBtn);
    wrap.append(face, minRow, actions);
    return wrap;
  },

  switches(puzzle, submit) {
    const wrap = el("div");
    const values = [false, false, false, false, false, false];
    const row = el("div", "switch-row");
    values.forEach((_, i) => {
      const btn = el("button", "", "○");
      btn.type = "button";
      btn.setAttribute("aria-label", `Switch ${i + 1}`);
      btn.addEventListener("click", () => {
        values[i] = !values[i];
        btn.textContent = values[i] ? "●" : "○";
        btn.classList.toggle("on", values[i]);
        sfx.keyPress(i + 3);
      });
      row.appendChild(btn);
    });
    const actions = el("div", "puzzle-actions");
    const tryBtn = el("button", "try", "Throw the circuit");
    tryBtn.type = "button";
    tryBtn.addEventListener("click", () => submit(values.slice()));
    actions.appendChild(tryBtn);
    wrap.append(row, actions);
    return wrap;
  },
};

let activePanel = null;

function openLockPanel(lockIndex) {
  state.activeLock = lockIndex;
  const lock = chamber().locks[lockIndex];
  const puzzle = state.puzzles[lockIndex];
  const host = $("puzzle");
  host.innerHTML = "";
  const card = el("div", "puzzle-card");
  card.appendChild(el("h4", "", `${lock.name}`));
  card.appendChild(el("p", "puzzle-clue", lock.intro));

  const needsItem = lock.itemNeeded && !state.inventory.includes(lock.itemNeeded);
  if (needsItem) {
    card.appendChild(el("p", "puzzle-msg bad",
      `It wants the ${ITEMS[lock.itemNeeded].name.toLowerCase()}. Search the room — and what the earlier lock opened.`));
    host.appendChild(card);
    activePanel = null;
    return;
  }
  if (lock.itemNeeded) {
    card.appendChild(el("p", "puzzle-clue",
      `${ITEMS[lock.itemNeeded].icon} You use the ${ITEMS[lock.itemNeeded].name.toLowerCase()}.`));
  }
  if (state.clueFound[lockIndex]) {
    card.appendChild(el("p", "puzzle-clue", `Journal: ${puzzle.clue}`));
  } else {
    const clueProp = chamber().props.find((p) => p.id === lock.clueFrom);
    card.appendChild(el("p", "puzzle-clue",
      `No clue yet. Something in this room speaks to this lock — perhaps the ${clueProp ? clueProp.label.toLowerCase() : "room itself"}.`));
  }

  const msg = el("p", "puzzle-msg", "");
  const submit = (attempt) => attemptLock(lockIndex, attempt, msg);
  const widget = PANEL_BUILDERS[lock.type](puzzle, submit);
  card.append(widget, msg);
  host.appendChild(card);
  activePanel = widget;
}

function attemptLock(lockIndex, attempt, msg) {
  if (state.locksOpen[lockIndex]) return;
  state.moves += 1;
  const puzzle = state.puzzles[lockIndex];
  if (checkPuzzle(puzzle, attempt)) {
    state.locksOpen[lockIndex] = true;
    markProgress();
    sfx.lockOpen();
    msg.textContent = "The bolt draws back with a sound like a held breath released.";
    msg.className = "puzzle-msg good";
    journal(`${chamber().locks[lockIndex].name} — open.`, "good");
    addScore(300 * state.mode.scoreMul, `${chamber().locks[lockIndex].name} open.`);
    renderLocks();
    if (openCount() === 3) {
      setTimeout(chamberComplete, 650);
    } else {
      const next = openCount();
      journal(`The ${["first", "second", "third"][next]} lock is awake now. Search again — the room has changed its mind about something.`);
      setTimeout(() => openLockPanel(next), 900);
    }
  } else {
    state.wrong += 1;
    sfx.wrong();
    msg.textContent = "The lock refuses. Somewhere above, a bell almost rings.";
    msg.className = "puzzle-msg bad";
    addScore(-15, "");
    const card = msg.closest(".puzzle-card");
    if (card) {
      card.animate(
        [{ transform: "translateX(0)" }, { transform: "translateX(-7px)" },
         { transform: "translateX(6px)" }, { transform: "translateX(0)" }],
        { duration: 260 });
    }
  }
}

// ---------- chamber complete, win, overlays ----------

function fmtTime(sec) {
  const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function elapsedSec() { return (Date.now() - state.startedAt) / 1000; }

function chamberComplete() {
  state.doorTarget = 1;
  sfx.doorOpen();
  sfx.bell(1);
  addScore(500 * state.mode.scoreMul, `${chamber().name} escaped.`);
  const next = state.chamberIndex + 1;
  if (next < CHAMBERS.length) state.unlocked.add(next);
  saveProgress();
  if (next >= CHAMBERS.length) {
    setTimeout(winTower, 1100);
    return;
  }
  showOverlay(`${chamber().name} — escaped`,
    `<div class="win-bell">🔔</div>
     <p>The door swings wide. Beyond it, stairs climb toward
     <strong>${CHAMBERS[next].name}</strong> — chamber ${next + 1} of 12.
     ${12 - next - 1 === 0 ? "One chamber remains after this." :
       `${12 - next} chambers remain, ${36 - next * 3} locks among them.`}</p>
     <div class="stat-row">
       <div class="hudbox"><span>Score</span><strong>${state.score}</strong></div>
       <div class="hudbox"><span>Time</span><strong>${fmtTime(elapsedSec())}</strong></div>
       <div class="hudbox"><span>Locks open</span><strong>${next * 3} / 36</strong></div>
     </div>`,
    `Climb to ${CHAMBERS[next].name}`,
    () => startChamber(next));
}

function winTower() {
  state.finished = true;
  sfx.win();
  const secs = elapsedSec();
  const timeBonus = Math.max(0, Math.round((3600 - secs) / 6)) * state.mode.scoreMul;
  addScore(timeBonus, "");
  saveProgress();
  showOverlay("The ninth bell rings",
    `<div class="win-bell">🔔</div>
     <p>Twelve chambers. Thirty-six locks. The bell you were never meant to
     reach swings above the tower, and every door below you stands open.
     You are the keeper now — or free of keeping, which may be the same thing.</p>
     <div class="stat-row">
       <div class="hudbox"><span>Final score</span><strong>${state.score}</strong></div>
       <div class="hudbox"><span>Time</span><strong>${fmtTime(secs)}</strong></div>
       <div class="hudbox"><span>Best</span><strong>${Math.max(state.bestScore, state.score)}</strong></div>
     </div>
     <p>Mode: ${state.mode.name} · Seed ${state.runSeed} · Wrong turns: ${state.wrong}</p>`,
    "Ring it again — new tower",
    () => { state.runSeed = String(Math.floor(Math.random() * 90000) + 10000); startTower(state.mode); });
}

let overlayAction = null;
function showOverlay(title, bodyHtml, closeLabel, onClose) {
  $("overlay-title").textContent = title;
  $("overlay-body").innerHTML = bodyHtml;
  const close = $("overlay-close");
  close.textContent = closeLabel || "Back to the room";
  overlayAction = onClose || null;
  $("overlay").hidden = false;
  close.focus({ preventScroll: true });
}
function hideOverlay() {
  $("overlay").hidden = true;
  const action = overlayAction;
  overlayAction = null;
  if (action) action();
}

function showChamberMap() {
  const cards = CHAMBERS.map((ch, i) => {
    const unlocked = state.unlocked.has(i) || i <= state.chamberIndex;
    const done = i < state.chamberIndex || (state.finished && i === 11);
    const lockNames = ch.locks.map((l) => l.name).join(" · ");
    return `<button type="button" class="chamber-card ${i === state.chamberIndex ? "current" : ""}"
      data-chamber="${i}" ${unlocked ? "" : "disabled"}>
      <span class="num">Chamber ${i + 1} of 12</span>
      <span class="name">${unlocked ? ch.name : "— sealed —"}</span>
      <span class="meta">${unlocked ? lockNames : "Escape the chamber before it."}</span>
      ${done ? '<span class="done">✓ escaped</span>' : i === state.chamberIndex ? '<span class="done">you are here</span>' : ""}
    </button>`;
  }).join("");
  const modes = MODES.map((m) =>
    `<button type="button" data-mode="${m.id}" class="${m.id === state.mode.id ? "picked" : ""}">
       <strong>${m.name}</strong><span>${m.blurb}</span></button>`).join("");
  showOverlay("The tower — 12 chambers · 36 locks",
    `<p>Each chamber is one room, three chained locks, and a clue hidden in
     plain sight. Nine kinds of lock turn up across the tower; every seed
     deals fresh answers, and every lock is solvable from the room.</p>
     <div class="chamber-grid">${cards}</div>
     <p><strong>Mode</strong> — changing mode restarts the tower.</p>
     <div class="mode-row">${modes}</div>`,
    "Back to the room", null);
  $("overlay-body").querySelectorAll("[data-chamber]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const i = Number(btn.dataset.chamber);
      $("overlay").hidden = true;
      overlayAction = null;
      sfx.click();
      startChamber(i);
    });
  });
  $("overlay-body").querySelectorAll("[data-mode]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const mode = MODES.find((m) => m.id === btn.dataset.mode);
      $("overlay").hidden = true;
      overlayAction = null;
      startTower(mode);
    });
  });
}

// ---------- hints ----------

function giveHint() {
  const li = openCount();
  if (li >= 3) { toast("The door is open. No hint outranks that."); return; }
  if (state.mode.id === "artist" && state.hintsThisChamber >= 1) {
    toast("Escape Artist: one hint per chamber, and it is spent.");
    sfx.wrong();
    return;
  }
  const lock = chamber().locks[li];
  const tier = Math.min(state.hintTier[li], 2);
  state.hintTier[li] += 1;
  state.hintsThisChamber += 1;
  if (state.mode.hintCost) addScore(-state.mode.hintCost, "");
  sfx.hint();
  journal(`Hint (${lock.name}): ${lock.hints[tier]}`, "clue");
  toast(lock.hints[tier], 4200);
  markProgress();
}

// ---------- input ----------

function canvasPoint(event) {
  const canvas = $("room");
  const box = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - box.left) * (ROOM_W / box.width),
    y: (event.clientY - box.top) * (ROOM_H / box.height),
  };
}

function bindInput() {
  const canvas = $("room");
  canvas.addEventListener("mousemove", (event) => {
    const { x, y } = canvasPoint(event);
    const prop = propAt(chamber(), x, y);
    state.hoverId = prop ? prop.id : null;
    canvas.style.cursor = prop ? "pointer" : "default";
  });
  canvas.addEventListener("mouseleave", () => { state.hoverId = null; });
  canvas.addEventListener("click", (event) => {
    const { x, y } = canvasPoint(event);
    const prop = propAt(chamber(), x, y);
    if (prop) examineProp(prop);
    else { sfx.click(); toast("Nothing there but wallpaper and patience."); }
  });

  $("btn-map").addEventListener("click", () => { sfx.click(); showChamberMap(); });
  $("btn-hint").addEventListener("click", giveHint);
  $("btn-sound").addEventListener("click", (event) => {
    setSoundEnabled(!soundEnabled());
    event.currentTarget.textContent = soundEnabled() ? "Sound on" : "Sound off";
    event.currentTarget.setAttribute("aria-pressed", String(soundEnabled()));
    if (soundEnabled()) sfx.click();
  });
  $("btn-restart").addEventListener("click", () => {
    sfx.click();
    showOverlay("Restart the tower?",
      `<p>A fresh seed deals fresh answers to all 36 locks. Chambers you have
       unlocked stay unlocked; this run's score does not.</p>`,
      "Restart with a new seed",
      () => { state.runSeed = String(Math.floor(Math.random() * 90000) + 10000); startTower(state.mode); });
  });
  $("overlay-close").addEventListener("click", hideOverlay);
  $("overlay").addEventListener("click", (event) => {
    if (event.target === $("overlay")) hideOverlay();
  });

  document.addEventListener("keydown", (event) => {
    if (!$("overlay").hidden) {
      if (event.key === "Escape") hideOverlay();
      return;
    }
    const props = chamber().props;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      state.focusIndex = (state.focusIndex + 1) % props.length;
      event.preventDefault();
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      state.focusIndex = (state.focusIndex - 1 + props.length) % props.length;
      event.preventDefault();
    } else if (event.key === "Enter" && state.focusIndex >= 0) {
      examineProp(props[state.focusIndex]);
    } else if (event.key === "h" || event.key === "H") {
      giveHint();
    } else if (event.key === "Escape") {
      $("puzzle").innerHTML = "";
      activePanel = null;
    } else if (/^[0-9]$/.test(event.key) && activePanel && activePanel.pressKey) {
      activePanel.pressKey(event.key);
    }
  });
}

// ---------- clock, stall watch, render loop ----------

function tickClock() {
  const secs = elapsedSec();
  if (state.mode.timeLimit && !state.finished) {
    const left = state.mode.timeLimit - secs;
    $("hud-time").textContent = fmtTime(Math.max(0, left));
    if (left <= 0) {
      state.finished = true;
      sfx.bell(2);
      showOverlay("The tower keeps you",
        `<p>The last bell tolls over ${chamber().name}, and the locks reset
         themselves with a sound like distant laughter. The tower is patient.
         Be less patient.</p>`,
        "Try the tower again",
        () => { state.runSeed = String(Math.floor(Math.random() * 90000) + 10000); startTower(state.mode); });
      return;
    }
  } else {
    $("hud-time").textContent = fmtTime(secs);
  }
  // A hint is offered only once the room has stalled.
  const li = openCount();
  if (li < 3 && !SHOT && Date.now() - state.lastProgressAt > 90000 && state.stallWarnedFor !== li) {
    state.stallWarnedFor = li;
    toast("The room has gone quiet. Press H if you want the keeper's hint.", 5200);
    sfx.hint();
  }
}

function renderLoop(now) {
  state.doorOpen01 += (state.doorTarget - state.doorOpen01) * 0.045;
  const props = chamber().props;
  const focusId = state.focusIndex >= 0 ? props[state.focusIndex].id : null;
  const li = openCount();
  const cluePropId = li < 3 && !state.clueFound[li] ? chamber().locks[li].clueFrom : null;
  drawRoom($("room").getContext("2d"), {
    chamber: chamber(),
    locksOpen: state.locksOpen,
    hoverId: state.hoverId,
    focusId,
    examined: state.examined,
    cluePropId,
    time: now,
    doorOpen01: state.doorOpen01,
  });
  requestAnimationFrame(renderLoop);
}

// ---------- screenshot staging (real renders, seeded) ----------

function stageShot() {
  if (!SHOT) return;
  const room = Math.min(11, Math.max(0, Number(params.get("room") || 0)));
  if (SHOT === "room") {
    startChamber(room);
    const ch = chamber();
    examineProp(ch.props.find((p) => p.id === ch.locks[0].clueFrom));
    ch.props.filter((p) => p.gives && p.lockedUntil === undefined).slice(0, 2)
      .forEach((p) => examineProp(p));
    openLockPanel(0);
    state.hoverId = ch.locks[0].clueFrom;
  } else if (SHOT === "dials") {
    startChamber(room);
    const ch = chamber();
    state.locksOpen[0] = true;
    state.clueFound[0] = true;
    ch.props.filter((p) => p.gives).forEach((p) => { state.taken.add(p.id); giveItem(p.gives); });
    examineProp(ch.props.find((p) => p.id === ch.locks[1].clueFrom));
    renderLocks();
    openLockPanel(1);
  } else if (SHOT === "map") {
    state.unlocked = new Set([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
    startChamber(4);
    showChamberMap();
  } else if (SHOT === "bell") {
    startChamber(11);
    const ch = chamber();
    state.locksOpen = [true, true, false];
    state.clueFound = [true, true, true];
    ch.props.filter((p) => p.gives).forEach((p) => { state.taken.add(p.id); giveItem(p.gives); });
    examineProp(ch.props.find((p) => p.id === ch.locks[2].clueFrom));
    renderLocks();
    openLockPanel(2);
    state.score = 12480;
    $("hud-score").textContent = "12480";
  }
  state.startedAt = Date.now() - 754000;
  tickClock();
}

// ---------- boot ----------

const verification = verifyTower(CHAMBERS, state.runSeed);
if (verification.failures.length) {
  console.warn("Unsolvable locks:", verification.failures);
} else {
  console.info(`The Ninth Bell: ${verification.checked}/36 locks verified solvable for seed ${state.runSeed}.`);
}

bindInput();
startTower(state.mode);
stageShot();
setInterval(tickClock, 500);
tickClock();
requestAnimationFrame(renderLoop);
