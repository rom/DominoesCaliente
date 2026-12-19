// Dominoes Caliente: the rules engine.
//
// Pure, DOM-free and deterministic for a given RNG, so the same code runs the
// game in the browser, the AI's simulations and the Node unit tests
// (web/js/engine/rules.test.mjs).
//
// Supported variants (see VARIANTS):
//   draw          classic draw game, double-six
//   block         block game, no boneyard draws, double-six
//   all_fives     "Muggins": open ends that sum to a multiple of 5 score, spinner
//   fives_threes  English pub game: multiples of 5 and 3 score
//   cuban         double-nine block game with the capicúa bonus
//   mexican_train double-twelve, personal trains plus the public Mexican train
//
// A tile is {id:'a-b', a, b} with a <= b. A move is {tile:id, end} where end is
// 'left' | 'right' | 'up' | 'down' for line games, or a train index for
// Mexican Train. The draw and pass actions are separate functions.

export const VARIANTS = {
  draw:          { maxPip: 6,  draw: true,  spinner: false, scoring: 'hand',  target: 100, hand: [7, 7, 5, 5] },
  block:         { maxPip: 6,  draw: false, spinner: false, scoring: 'hand',  target: 100, hand: [7, 7, 7, 7] },
  all_fives:     { maxPip: 6,  draw: true,  spinner: true,  scoring: 'fives', target: 150, hand: [7, 7, 5, 5] },
  fives_threes:  { maxPip: 6,  draw: true,  spinner: false, scoring: 'fives_threes', target: 61, hand: [7, 7, 6, 6] },
  cuban:         { maxPip: 9,  draw: false, spinner: false, scoring: 'hand',  target: 100, hand: [10, 10, 10, 10], capicua: 25 },
  mexican_train: { maxPip: 12, draw: true,  spinner: false, scoring: 'train', target: 0,   hand: [15, 15, 13, 12], hands: 3 },
};

export const VARIANT_IDS = Object.keys(VARIANTS);

// ---------------------------------------------------------------- RNG

// mulberry32: tiny, fast, good enough for shuffling tiles.
export function makeRng(seed) {
  let s = (seed >>> 0) || 0x9e3779b9;
  const rng = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  rng.int = (n) => Math.floor(rng() * n);
  rng.state = () => s;
  return rng;
}

export function shuffle(arr, rng) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = rng.int(i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// ---------------------------------------------------------------- tiles

export function tile(a, b) {
  if (a > b) [a, b] = [b, a];
  return { id: a + '-' + b, a, b };
}

export function makeSet(maxPip) {
  const out = [];
  for (let a = 0; a <= maxPip; a++) for (let b = a; b <= maxPip; b++) out.push(tile(a, b));
  return out;
}

export const isDouble = (t) => t.a === t.b;
export const pips = (t) => t.a + t.b;
export const handPips = (hand) => hand.reduce((s, t) => s + pips(t), 0);
export const parseTile = (id) => { const [a, b] = id.split('-').map(Number); return tile(a, b); };
export const matches = (t, v) => t.a === v || t.b === v;

// ---------------------------------------------------------------- setup

/**
 * Create a new match.
 * @param {object} o
 * @param {string} o.variant           one of VARIANT_IDS
 * @param {Array}  o.players           [{name, human?:bool, mult?:number, skill?, ...}] 2-4 entries; extra keys are kept
 * @param {number} [o.seed]
 * @param {number} [o.target]          points to win (line games); default per variant
 * @param {number} [o.hands]           number of hands (Mexican Train)
 */
export function newMatch(o) {
  const v = VARIANTS[o.variant];
  if (!v) throw new Error('unknown variant ' + o.variant);
  if (o.players.length < 2 || o.players.length > 4) throw new Error('2-4 players');
  const rng = makeRng(o.seed ?? (Date.now() ^ 0x5bd1e995));
  const st = {
    variant: o.variant,
    rules: v,
    maxPip: v.maxPip,
    target: o.target ?? v.target,
    hands: o.hands ?? v.hands ?? 0,
    rng,
    players: o.players.map((p, i) => ({
      ...p, index: i, hand: [], score: 0, mult: p.mult ?? 1, nextBonus: 1,
      voids: new Set(), handsWon: 0, extraTurns: 0,
    })),
    handNo: 0,
    turn: 0,
    board: null,
    boneyard: [],
    played: [],
    passes: 0,
    status: 'new',
    lastWinner: -1,
    log: [],
    pendingOpen: null,
  };
  dealHand(st);
  return st;
}

/** Deal a new hand. Returns the events. */
export function dealHand(st) {
  const v = st.rules;
  st.handNo++;
  const set = shuffle(makeSet(st.maxPip), st.rng);
  const n = st.players.length;
  const size = v.hand[n - 1];
  for (const p of st.players) {
    p.hand = set.splice(0, size);
    p.voids = new Set();
    p.passed = false;
  }
  st.boneyard = set;
  st.played = [];
  st.passes = 0;
  st.status = 'playing';
  st.forced = null;
  st.mustRepeat = false;
  if (st.variant === 'mexican_train') {
    const engine = Math.max(0, st.maxPip - (st.handNo - 1));
    st.board = {
      kind: 'trains',
      engine,
      // one personal train per player plus the public Mexican train (owner -1)
      trains: [...st.players.map((p, i) => ({ owner: i, tiles: [], open: false })), { owner: -1, tiles: [], open: true }],
      pending: -1, // index of a train ending in an unsatisfied double
    };
    // the engine double is removed from play (it sits in the hub)
    const eid = engine + '-' + engine;
    for (const p of st.players) p.hand = p.hand.filter((t) => t.id !== eid);
    st.boneyard = st.boneyard.filter((t) => t.id !== eid);
    st.turn = st.lastWinner >= 0 ? st.lastWinner : st.rng.int(n);
  } else {
    st.board = { kind: 'line', root: null, spinner: false, arms: { left: [], right: [], up: [], down: [] } };
    if (st.lastWinner >= 0) {
      st.turn = st.lastWinner;
    } else {
      // first hand: highest double opens; failing that the heaviest tile
      let best = null;
      st.players.forEach((p, i) => p.hand.forEach((t) => {
        const key = (isDouble(t) ? 100 : 0) + pips(t) * 2 + (isDouble(t) ? 0 : t.b / 100);
        if (!best || key > best.key) best = { key, i, id: t.id };
      }));
      st.turn = best.i;
      st.forced = best.id;
    }
  }
  const ev = [{ type: 'deal', hand: st.handNo, turn: st.turn }];
  st.log.push(...ev);
  return ev;
}

// ---------------------------------------------------------------- board helpers

/** Open ends of a line board: [{end, value, double}] */
export function openEnds(board) {
  if (board.kind !== 'line' || !board.root) return [];
  const r = board.root;
  const side = (arm, base) => {
    const a = board.arms[arm];
    if (a.length) { const last = a[a.length - 1]; return { end: arm, value: last.outer, double: last.double }; }
    return { end: arm, value: base, double: r.double };
  };
  const ends = [side('left', r.left), side('right', r.right)];
  if (board.spinner && board.arms.left.length && board.arms.right.length) {
    ends.push(side('up', r.left), side('down', r.left));
  }
  return ends;
}

/** Sum of the open ends for the fives / fives-and-threes scoring. */
export function endsSum(board) {
  const r = board.root;
  if (!r) return 0;
  // a single tile on the table: both halves count
  if (!board.arms.left.length && !board.arms.right.length) return r.left + r.right;
  let s = 0;
  for (const e of openEnds(board)) {
    if ((e.end === 'up' || e.end === 'down') && !board.arms[e.end].length) continue;
    // a spinner with one side still empty counts both halves on that side
    s += e.double ? e.value * 2 : e.value;
  }
  return s;
}

function trainEnd(board, ti) {
  const t = board.trains[ti];
  return t.tiles.length ? t.tiles[t.tiles.length - 1].outer : board.engine;
}

/** Trains that player p may play on (Mexican Train). */
export function playableTrains(st, p) {
  const b = st.board;
  if (b.pending >= 0) return [b.pending];
  const out = [];
  b.trains.forEach((t, i) => { if (t.owner === p || t.owner === -1 || t.open) out.push(i); });
  return out;
}

// ---------------------------------------------------------------- moves

/** All legal tile placements for player p. */
export function legalMoves(st, p = st.turn) {
  const pl = st.players[p];
  const out = [];
  if (st.status !== 'playing') return out;
  if (st.board.kind === 'trains') {
    for (const ti of playableTrains(st, p)) {
      const v = trainEnd(st.board, ti);
      for (const t of pl.hand) if (matches(t, v)) out.push({ tile: t.id, end: ti });
    }
    return out;
  }
  if (!st.board.root) {
    for (const t of pl.hand) if (!st.forced || t.id === st.forced) out.push({ tile: t.id, end: 'root' });
    return out;
  }
  const ends = openEnds(st.board);
  for (const t of pl.hand) {
    for (const e of ends) if (matches(t, e.value)) out.push({ tile: t.id, end: e.end });
  }
  return out;
}

export function canDraw(st, p = st.turn) {
  return st.status === 'playing' && st.rules.draw && st.boneyard.length > 0 && legalMoves(st, p).length === 0 && !st.drewThisTurn;
}

export function mustPass(st, p = st.turn) {
  return st.status === 'playing' && legalMoves(st, p).length === 0 && !canDraw(st, p);
}

function scorePoints(st, p, raw, reason, ev) {
  if (raw <= 0) return 0;
  const pl = st.players[p];
  const pts = Math.round(raw * pl.mult * pl.nextBonus);
  pl.nextBonus = 1;
  pl.score += pts;
  ev.push({ type: 'score', player: p, points: pts, raw, reason });
  return pts;
}

/** Apply a tile placement by the current player. Returns events. Throws on illegal moves. */
export function play(st, move) {
  const p = st.turn;
  const pl = st.players[p];
  const legal = legalMoves(st, p).some((m) => m.tile === move.tile && m.end === move.end);
  if (!legal) throw new Error('illegal move ' + JSON.stringify(move));
  const idx = pl.hand.findIndex((t) => t.id === move.tile);
  const t = pl.hand.splice(idx, 1)[0];
  st.played.push(t);
  st.forced = null;
  st.passes = 0;
  st.drewThisTurn = false;
  const ev = [];
  let capicua = false;

  if (st.board.kind === 'trains') {
    const b = st.board;
    const v = trainEnd(b, move.end);
    const outer = t.a === v ? t.b : t.a;
    const train = b.trains[move.end];
    train.tiles.push({ tile: t, inner: v, outer, double: isDouble(t) });
    if (train.owner === p) train.open = false;
    b.pending = isDouble(t) ? move.end : -1;
    ev.push({ type: 'play', player: p, tile: t.id, end: move.end, double: isDouble(t) });
  } else {
    const b = st.board;
    if (!b.root) {
      b.root = { tile: t, left: t.a, right: t.b, double: isDouble(t) };
      b.spinner = st.rules.spinner && isDouble(t);
    } else {
      const ends = openEnds(b);
      const e = ends.find((x) => x.end === move.end);
      // capicúa: the domino-winning tile fits both open (horizontal) ends
      if (pl.hand.length === 0 && st.rules.capicua) {
        const l = ends[0].value, r = ends[1].value;
        capicua = l !== r && matches(t, l) && matches(t, r);
      }
      const outer = t.a === e.value ? t.b : t.a;
      b.arms[move.end].push({ tile: t, inner: e.value, outer, double: isDouble(t) });
    }
    ev.push({ type: 'play', player: p, tile: t.id, end: move.end, double: isDouble(t) });
    if (st.rules.scoring === 'fives' || st.rules.scoring === 'fives_threes') {
      const s = endsSum(b);
      let raw = 0;
      if (st.rules.scoring === 'fives') raw = s % 5 === 0 ? s : 0;
      else raw = (s % 5 === 0 ? s / 5 : 0) + (s % 3 === 0 ? s / 3 : 0);
      if (raw) scorePoints(st, p, raw, 'ends', ev);
    }
  }
  st.log.push(...ev);

  // the play may end the match through end scoring alone
  if (st.target && pl.score >= st.target && (st.rules.scoring === 'fives' || st.rules.scoring === 'fives_threes')) {
    st.lastWinner = p;
    return ev.concat(endMatch(st));
  }
  if (pl.hand.length === 0) return ev.concat(endHand(st, p, false, capicua));

  // Mexican Train: a double must be satisfied, by the same player if possible
  if (st.board.kind === 'trains' && st.board.pending >= 0) {
    ev.push({ type: 'again', player: p, reason: 'double' });
    return ev;
  }
  if (pl.extraTurns > 0 && legalMoves(st, p).length) {
    pl.extraTurns--;
    ev.push({ type: 'again', player: p, reason: 'power' });
    return ev;
  }
  return ev.concat(advance(st));
}

/** Draw one tile from the boneyard (only when the player cannot play). */
export function draw(st) {
  const p = st.turn;
  if (!st.rules.draw || !st.boneyard.length || legalMoves(st, p).length) throw new Error('cannot draw');
  const pl = st.players[p];
  const t = st.boneyard.pop();
  pl.hand.push(t);
  pl.voids.clear();
  const ev = [{ type: 'draw', player: p, tile: t.id, left: st.boneyard.length }];
  // Mexican Train: one draw per turn, then play or pass
  if (st.board.kind === 'trains') st.drewThisTurn = true;
  st.log.push(...ev);
  return ev;
}

/** Pass (only legal when the player can neither play nor draw). */
export function pass(st) {
  const p = st.turn;
  if (!mustPass(st, p)) throw new Error('cannot pass');
  const pl = st.players[p];
  const ev = [{ type: 'pass', player: p }];
  if (st.board.kind === 'line') for (const e of openEnds(st.board)) pl.voids.add(e.value);
  else {
    for (const ti of playableTrains(st, p)) pl.voids.add(trainEnd(st.board, ti));
    const own = st.board.trains[p];
    if (!own.open) { own.open = true; ev.push({ type: 'trainOpen', player: p }); }
  }
  st.drewThisTurn = false;
  st.passes++;
  st.log.push(...ev);
  if (st.passes >= st.players.length && (!st.rules.draw || st.boneyard.length === 0)) {
    return ev.concat(endHand(st, -1, true, false));
  }
  return ev.concat(advance(st));
}

function advance(st) {
  st.turn = (st.turn + 1) % st.players.length;
  st.drewThisTurn = false;
  return [{ type: 'turn', player: st.turn }];
}

/** Round up/down to the nearest 5, as used by All Fives. */
const nearest5 = (n) => Math.round(n / 5) * 5;

function endHand(st, winner, blocked, capicua) {
  const ev = [];
  const n = st.players.length;
  if (st.rules.scoring === 'train') {
    for (const pl of st.players) pl.score += handPips(pl.hand);
    if (blocked) {
      let best = 0;
      st.players.forEach((pl, i) => { if (handPips(pl.hand) < handPips(st.players[best].hand)) best = i; });
      winner = best;
    }
    st.players[winner].handsWon++;
    st.lastWinner = winner;
    ev.push({ type: 'handOver', winner, blocked, points: 0, pips: st.players.map((p) => handPips(p.hand)) });
    st.status = 'handOver';
    if (st.handNo >= st.hands) return ev.concat(endMatch(st));
    return ev;
  }
  if (blocked) {
    // lightest hand wins; ties go to the player who did not block last
    let best = -1;
    let min = Infinity;
    for (let k = 0; k < n; k++) {
      const i = (st.turn + 1 + k) % n;
      const s = handPips(st.players[i].hand);
      if (s < min) { min = s; best = i; }
    }
    winner = best;
  }
  const others = st.players.reduce((s, pl, i) => (i === winner ? s : s + handPips(pl.hand)), 0);
  let raw = others;
  if (st.rules.scoring === 'fives') raw = nearest5(others);
  else if (st.rules.scoring === 'fives_threes') raw = Math.round(others / 5);
  if (blocked && st.rules.scoring === 'hand') raw = Math.max(0, others - handPips(st.players[winner].hand));
  const before = st.players[winner].score;
  const sevs = [];
  scorePoints(st, winner, raw, blocked ? 'blocked' : 'domino', sevs);
  if (capicua) scorePoints(st, winner, st.rules.capicua, 'capicua', sevs);
  st.players[winner].handsWon++;
  st.lastWinner = winner;
  st.status = 'handOver';
  ev.push({ type: 'handOver', winner, blocked, capicua, points: st.players[winner].score - before, pips: st.players.map((p) => handPips(p.hand)) }, ...sevs);
  st.log.push(...ev);
  if (st.players.some((p) => p.score >= st.target)) return ev.concat(endMatch(st));
  return ev;
}

function endMatch(st) {
  st.status = 'matchOver';
  const ranking = matchRanking(st);
  const ev = [{ type: 'matchOver', winner: ranking[0], ranking }];
  st.log.push(...ev);
  return ev;
}

/** Player indexes from best to worst. Mexican Train: lowest score wins. */
export function matchRanking(st) {
  const idx = st.players.map((_, i) => i);
  const low = st.rules.scoring === 'train';
  return idx.sort((x, y) => {
    const a = st.players[x].score, b = st.players[y].score;
    return low ? a - b : b - a;
  });
}

/** Start the next hand after a handOver. */
export function nextHand(st) {
  if (st.status !== 'handOver') throw new Error('hand not over');
  return dealHand(st);
}

// ---------------------------------------------------------------- powers

/** Swap a tile in the current player's hand for a random boneyard tile. */
export function swapTile(st, p, tileId) {
  const pl = st.players[p];
  const i = pl.hand.findIndex((t) => t.id === tileId);
  if (i < 0 || !st.boneyard.length) return null;
  const j = st.rng.int(st.boneyard.length);
  const got = st.boneyard[j];
  st.boneyard[j] = pl.hand[i];
  pl.hand[i] = got;
  return got;
}

/** Give a player extra consecutive turns ("encore"). */
export function grantExtraTurn(st, p, n = 1) { st.players[p].extraTurns += n; }

// ---------------------------------------------------------------- cloning (for AI simulations)

export function cloneState(st, rng) {
  const c = { ...st };
  c.rng = rng || makeRng(st.rng.state());
  c.players = st.players.map((p) => ({ ...p, hand: p.hand.slice(), voids: new Set(p.voids) }));
  c.boneyard = st.boneyard.slice();
  c.played = st.played.slice();
  c.log = [];
  if (st.board.kind === 'line') {
    c.board = { ...st.board, arms: { left: st.board.arms.left.slice(), right: st.board.arms.right.slice(), up: st.board.arms.up.slice(), down: st.board.arms.down.slice() } };
  } else {
    c.board = { ...st.board, trains: st.board.trains.map((t) => ({ ...t, tiles: t.tiles.slice() })) };
  }
  return c;
}

/** Tiles the given player cannot see: opponents' hands plus the boneyard. */
export function unseenTiles(st, p) {
  const seen = new Set(st.players[p].hand.map((t) => t.id));
  for (const t of st.played) seen.add(t.id);
  if (st.board.kind === 'trains') seen.add(st.board.engine + '-' + st.board.engine);
  return makeSet(st.maxPip).filter((t) => !seen.has(t.id));
}
