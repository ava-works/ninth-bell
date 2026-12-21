// Seeded puzzle generation for the nine lock types. Every lock's answer is
// generated from the run seed, encoded into a clue the player finds in the
// room, and proven solvable by construction: solvePuzzle returns an attempt
// that checkPuzzle accepts, and verifyTower checks all 36 locks at once.

export function hashSeed(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  return function next() {
    state ^= state << 13; state >>>= 0;
    state ^= state >> 17;
    state ^= state << 5; state >>>= 0;
    return state / 4294967296;
  };
}

function pick(rng, list) { return list[Math.floor(rng() * list.length)]; }
function int(rng, lo, hi) { return lo + Math.floor(rng() * (hi - lo + 1)); }

function shuffled(rng, list) {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export const SYMBOLS = ["☾", "★", "♞", "⚓", "✦", "♜", "☀", "♟"];
export const SYMBOL_NAMES = {
  "☾": "moon", "★": "star", "♞": "knight", "⚓": "anchor",
  "✦": "spark", "♜": "tower", "☀": "sun", "♟": "pawn",
};
export const COLOURS = [
  { id: "red", label: "Red", hex: "#c0453e" },
  { id: "amber", label: "Amber", hex: "#e0a458" },
  { id: "green", label: "Green", hex: "#5d9448" },
  { id: "teal", label: "Teal", hex: "#3fa7a0" },
  { id: "blue", label: "Blue", hex: "#4d6fb5" },
  { id: "violet", label: "Violet", hex: "#8a5fb5" },
];
export const BOOK_TITLES = [
  "Tides", "Bells", "Stars", "Roots", "Embers",
  "Salt", "Hours", "Thorns", "Maps", "Ashes",
];
export const BOOK_COLOURS = ["#7a3b34", "#2e5d50", "#31456e", "#6e5626", "#4d3358", "#5d3a26"];
export const WORDS = [
  "BELL", "TIDE", "STAR", "ROOT", "EMBER", "SALT", "HOUR", "THORN",
  "MAPS", "ASH", "MOON", "KEYS", "DOOR", "NINE", "RING", "KEEP",
  "DARK", "LAMP", "WIND", "IRON", "BONE", "VELVET", "CLOCK", "NIGHT",
];
export const WEIGHT_SET = [1, 2, 3, 5, 8, 13];

const FOUR_LETTER_WORDS = WORDS.filter((w) => w.length === 4);

function genKeypad(rng) {
  const digits = [int(rng, 1, 9), int(rng, 0, 9), int(rng, 0, 9), int(rng, 0, 9)];
  const reversed = rng() < 0.5;
  const shown = reversed ? digits.slice().reverse() : digits;
  return {
    answer: digits.join(""),
    clue: reversed
      ? `The marks read ${shown.join(" · ")} — but they were cut to be read right to left.`
      : `The marks read ${shown.join(" · ")}, left to right, plain as print.`,
  };
}

function genDials(rng) {
  const values = [int(rng, 0, 9), int(rng, 0, 9), int(rng, 0, 9)];
  return {
    answer: values,
    clue: `Three counts, in order: ${values[0]}, then ${values[1]}, then ${values[2]}.`,
  };
}

function genSymbols(rng) {
  const seq = shuffled(rng, SYMBOLS).slice(0, 4);
  return {
    answer: seq,
    clue: `The order is ${seq.map((s) => `${s} ${SYMBOL_NAMES[s]}`).join(", then ")}.`,
  };
}

function genBooks(rng) {
  const titles = shuffled(rng, BOOK_TITLES).slice(0, 5);
  const order = shuffled(rng, titles);
  return {
    answer: order,
    shelf: titles,
    clue: `On the true shelf they stand: ${order.join(", ")} — left to right.`,
  };
}

function genLetters(rng) {
  const word = pick(rng, FOUR_LETTER_WORDS);
  return {
    answer: word,
    clue: `Four initials, in order: ${word.split("").join(" — ")}.`,
  };
}

function genColours(rng) {
  const seq = shuffled(rng, COLOURS).slice(0, 4).map((c) => c.id);
  const label = (id) => COLOURS.find((c) => c.id === id).label;
  return {
    answer: seq,
    clue: `The colours run ${seq.map(label).join(", then ")}.`,
  };
}

function genWeights(rng) {
  let subset = [];
  let target = 0;
  while (target < 6 || target > 24 || subset.length < 2) {
    subset = WEIGHT_SET.filter(() => rng() < 0.55);
    target = subset.reduce((a, b) => a + b, 0);
  }
  return {
    answer: target,
    weights: WEIGHT_SET.slice(),
    clue: `The engraving gives the true weight: ${target}. No more, no less.`,
  };
}

function genClock(rng) {
  const hour = int(rng, 1, 12);
  const minute = pick(rng, [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55]);
  const mm = String(minute).padStart(2, "0");
  return {
    answer: { hour, minute },
    clue: `The hands rest at ${hour}:${mm}. They have rested there for years.`,
  };
}

function genSwitches(rng) {
  let pattern = [];
  let on = 0;
  while (on < 2 || on > 4) {
    pattern = Array.from({ length: 6 }, () => rng() < 0.5);
    on = pattern.filter(Boolean).length;
  }
  return {
    answer: pattern,
    clue: `The row reads ${pattern.map((v) => (v ? "lit" : "dark")).join(", ")} — left to right.`,
  };
}

const GENERATORS = {
  keypad: genKeypad,
  dials: genDials,
  symbols: genSymbols,
  books: genBooks,
  letters: genLetters,
  colours: genColours,
  weights: genWeights,
  clock: genClock,
  switches: genSwitches,
};

export function generatePuzzle(type, seedText) {
  const gen = GENERATORS[type];
  if (!gen) throw new Error(`unknown puzzle type ${type}`);
  const rng = makeRng(hashSeed(seedText));
  return { type, seedText, ...gen(rng) };
}

export function checkPuzzle(puzzle, attempt) {
  switch (puzzle.type) {
    case "keypad":
    case "letters":
      return String(attempt).toUpperCase() === String(puzzle.answer).toUpperCase();
    case "weights":
      return Number(attempt) === puzzle.answer;
    case "clock":
      return attempt.hour === puzzle.answer.hour && attempt.minute === puzzle.answer.minute;
    case "dials":
    case "symbols":
    case "books":
    case "colours":
    case "switches":
      return Array.isArray(attempt)
        && attempt.length === puzzle.answer.length
        && attempt.every((v, i) => v === puzzle.answer[i]);
    default:
      return false;
  }
}

// The solver: an attempt built only from the generated answer, used to prove
// every generated lock can be opened.
export function solvePuzzle(puzzle) {
  switch (puzzle.type) {
    case "keypad":
    case "letters":
      return puzzle.answer;
    case "weights": {
      let rest = puzzle.answer;
      const chosen = [];
      for (const w of WEIGHT_SET.slice().reverse()) {
        if (w <= rest) { chosen.push(w); rest -= w; }
      }
      return chosen.reduce((a, b) => a + b, 0);
    }
    case "clock":
      return { hour: puzzle.answer.hour, minute: puzzle.answer.minute };
    default:
      return puzzle.answer.slice();
  }
}

export function verifyTower(chambers, runSeed) {
  let checked = 0;
  const failures = [];
  chambers.forEach((chamberDef, ci) => {
    chamberDef.locks.forEach((lock, li) => {
      const puzzle = generatePuzzle(lock.type, `${runSeed}:${ci}:${li}:${lock.type}`);
      checked += 1;
      if (!checkPuzzle(puzzle, solvePuzzle(puzzle))) {
        failures.push(`${chamberDef.name} / ${lock.name}`);
      }
      if (!puzzle.clue || puzzle.clue.length < 12) {
        failures.push(`${chamberDef.name} / ${lock.name} (clue)`);
      }
    });
  });
  return { checked, failures };
}
