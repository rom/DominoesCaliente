// Dominoes Caliente: computer opponents.
//
// Six skill levels share one move evaluator and differ in what they know and
// how far they look:
//   super_easy  random legal tile
//   easy        dumps heavy tiles, with plenty of noise
//   normal      greedy: scoring, dumping weight, keeping a varied hand
//   hard        + counts tiles: blocks suits opponents are known to lack
//   super_hard  + one-ply look-ahead over the opponents' likely replies
//   insane      determinised Monte Carlo: deals the unseen tiles many times
//               (respecting known voids) and plays every candidate out
// Bosses may additionally get perfect information (they "see" your hand).

import {
  legalMoves, play, draw, pass, canDraw, cloneState, unseenTiles, openEnds,
  endsSum, isDouble, pips, handPips, parseTile, makeRng, shuffle,
} from './rules.js';

export const SKILLS = ['super_easy', 'easy', 'normal', 'hard', 'super_hard', 'insane'];

const NOISE = { super_easy: 1e9, easy: 14, normal: 4, hard: 1.2, super_hard: 0.4, insane: 0 };

/**
 * Choose an action for the player whose turn it is.
 * @returns {{type:'play', move}|{type:'draw'}|{type:'pass'}}
 */
export function chooseAction(st, opts = {}) {
  const p = st.turn;
  const moves = legalMoves(st, p);
  if (!moves.length) return canDraw(st, p) ? { type: 'draw' } : { type: 'pass' };
  if (moves.length === 1) return { type: 'play', move: moves[0] };
  const skill = opts.skill || 'normal';
  const rng = opts.rng || Math.random;
  if (skill === 'super_easy') return { type: 'play', move: moves[Math.floor(rng() * moves.length)] };
  if (skill === 'insane') return { type: 'play', move: monteCarlo(st, p, moves, opts) };
  let best = null;
  let bestV = -Infinity;
  for (const m of moves) {
    let v = evaluate(st, p, m, skill, opts);
    if (skill === 'super_hard') v -= replyThreat(st, p, m, opts) * 0.6;
    v += (rng() - 0.5) * NOISE[skill];
    if (v > bestV) { bestV = v; best = m; }
  }
  return { type: 'play', move: best };
}

/** A hint for the human: the best move by the super-hard evaluator. */
export function hint(st) {
  const r = chooseAction(st, { skill: 'super_hard', rng: () => 0.5 });
  return r.type === 'play' ? r.move : r;
}

// ------------------------------------------------------------ heuristics

function pointsAfter(st, p, m) {
  const c = cloneState(st);
  const before = c.players[p].score;
  try { play(c, m); } catch { return { c, pts: 0 }; }
  return { c, pts: c.players[p].score - before };
}

function evaluate(st, p, m, skill, opts) {
  const pl = st.players[p];
  const t = parseTile(m.tile);
  const { c, pts } = pointsAfter(st, p, m);
  let v = 0;
  const trains = st.board.kind === 'trains';
  v += pts * (st.rules.scoring === 'fives_threes' ? 6 : 1.6);
  // dump weight: heavy tiles cost points if the hand is lost
  v += pips(t) * (trains ? 0.9 : 0.45);
  // doubles are hard to place later
  if (isDouble(t)) v += trains ? 2 : 3;
  if (c.status !== 'playing' && c.players[p].hand.length === 0) v += 200;
  if (skill === 'easy') return v;

  // keep a varied hand: count the suits left after this play
  const rest = pl.hand.filter((x) => x.id !== m.tile);
  const suits = new Set();
  for (const x of rest) { suits.add(x.a); suits.add(x.b); }
  v += suits.size * 0.8;

  // after the play, how many of our tiles still fit the board?
  if (!trains) {
    const ends = openEnds(c.board).map((e) => e.value);
    const fit = rest.filter((x) => ends.some((e) => x.a === e || x.b === e)).length;
    v += fit * 0.9;
    // fives games: don't leave the next player an easy scoring end
    if (st.rules.scoring !== 'hand') v -= giveaway(c) * (skill === 'normal' ? 0.4 : 0.8);
  } else {
    // Mexican Train: prefer to extend our own train while it is closed, and
    // use the public / open trains to keep ours safe
    const tr = st.board.trains[m.end];
    if (tr.owner === p) v += 1.5;
    if (tr.owner !== p && tr.owner !== -1) v += 2.5; // burden an opponent's open train
    if (isDouble(t)) {
      // a double we can satisfy ourselves is good; otherwise it helps others
      const end = t.a;
      v += rest.some((x) => x.a === end || x.b === end) ? 4 : -6;
    }
  }
  if (skill === 'normal') return v;

  // hard and up: block suits the next player is known to lack
  const next = c.players[(p + 1) % c.players.length];
  const view = opts.perfect ? null : unseenTiles(st, p);
  if (!trains) {
    for (const e of openEnds(c.board)) {
      if (next.voids.has(e.value)) v += 2.2;
      if (opts.perfect) {
        if (!next.hand.some((x) => x.a === e.value || x.b === e.value)) v += 2.5;
      } else {
        // the fewer unseen tiles of this suit remain, the likelier a block
        const left = view.filter((x) => x.a === e.value || x.b === e.value).length;
        v += Math.max(0, 3 - left) * 0.7;
      }
    }
  }
  return v;
}

/** Best points the opponent could score from the resulting board (fives games). */
function giveaway(c) {
  if (c.status !== 'playing' || c.board.kind !== 'line') return 0;
  let best = 0;
  for (const e of openEnds(c.board)) {
    for (let x = 0; x <= c.maxPip; x++) {
      const s = endsSum(c.board) - (e.double ? e.value * 2 : e.value) + x;
      const pts = c.rules.scoring === 'fives' ? (s % 5 === 0 ? s : 0)
        : (s % 5 === 0 ? s / 5 : 0) + (s % 3 === 0 ? s / 3 : 0) * 1;
      if (pts > best) best = pts;
    }
  }
  return best;
}

/** One-ply: how well can the next player answer this move (expected). */
function replyThreat(st, p, m, opts) {
  const { c } = pointsAfter(st, p, m);
  if (c.status !== 'playing') return 0;
  const q = c.turn;
  if (q === p) return 0;
  const rng = makeRng(17 + p);
  const samples = opts.perfect ? 1 : 6;
  let total = 0;
  for (let s = 0; s < samples; s++) {
    const d = opts.perfect ? c : determinise(c, p, rng);
    const replies = legalMoves(d, q);
    if (!replies.length) { total -= 6; continue; } // they must draw or pass: great for us
    let best = -Infinity;
    for (const r of replies) {
      const v = evaluate(d, q, r, 'normal', {});
      if (v > best) best = v;
    }
    total += best;
  }
  return total / samples;
}

// ------------------------------------------------------------ Monte Carlo

/** Deal the tiles p cannot see to the other hands and boneyard, honouring voids. */
export function determinise(st, p, rng) {
  const c = cloneState(st, rng);
  const pool = shuffle(unseenTiles(st, p), rng);
  const others = c.players.filter((_, i) => i !== p);
  const need = others.map((o) => o.hand.length);
  for (const o of others) o.hand = [];
  const boneN = c.boneyard.length;
  c.boneyard = [];
  // deal tiles that some hands cannot hold first, to the hands that can
  const fits = (o, t) => !o.voids.has(t.a) && !o.voids.has(t.b);
  pool.sort((x, y) => others.filter((o) => fits(o, x)).length - others.filter((o) => fits(o, y)).length);
  for (const t of pool) {
    const cands = others.filter((o, k) => o.hand.length < need[k] && fits(o, t));
    if (cands.length && (c.boneyard.length >= boneN || rng() < 0.85)) {
      cands[Math.floor(rng() * cands.length)].hand.push(t);
    } else if (c.boneyard.length < boneN) {
      c.boneyard.push(t);
    } else {
      // voids can't be honoured exactly: fall back to any hand with room
      const any = others.filter((o, k) => o.hand.length < need[k]);
      any[Math.floor(rng() * any.length)].hand.push(t);
    }
  }
  return c;
}

function playout(c, rng, limit = 400) {
  let n = 0;
  while (c.status === 'playing' && n++ < limit) {
    const a = chooseAction(c, { skill: 'easy', rng });
    if (a.type === 'play') play(c, a.move);
    else if (a.type === 'draw') draw(c);
    else pass(c);
  }
}

function outcome(c, p, start) {
  const me = c.players[p];
  if (c.rules.scoring === 'train') {
    const opp = c.players.filter((_, i) => i !== p).map((o) => handPips(o.hand));
    return Math.min(...opp) - handPips(me.hand) + (me.hand.length === 0 ? 30 : 0);
  }
  let best = -Infinity;
  c.players.forEach((o, i) => { if (i !== p) best = Math.max(best, o.score - start[i]); });
  return (me.score - start[p]) - best;
}

function monteCarlo(st, p, moves, opts) {
  const budget = opts.budgetMs ?? 140;
  const rng = makeRng((opts.seed ?? 99) + st.played.length * 31 + p);
  const t0 = (typeof performance !== 'undefined' ? performance : Date).now();
  const now = () => (typeof performance !== 'undefined' ? performance : Date).now();
  const start = st.players.map((o) => o.score);
  const sum = new Array(moves.length).fill(0);
  let rounds = 0;
  // pre-rank with the heuristic so a short budget still plays well
  const prior = moves.map((m) => evaluate(st, p, m, 'hard', opts));
  while (rounds < 400 && (rounds < 8 || now() - t0 < budget)) {
    const d = opts.perfect ? cloneState(st, rng) : determinise(st, p, rng);
    for (let i = 0; i < moves.length; i++) {
      const c = cloneState(d, rng);
      play(c, moves[i]);
      playout(c, rng);
      sum[i] += outcome(c, p, start);
    }
    rounds++;
  }
  let best = 0;
  let bestV = -Infinity;
  for (let i = 0; i < moves.length; i++) {
    const v = sum[i] / rounds + prior[i] * 0.15;
    if (v > bestV) { bestV = v; best = i; }
  }
  return moves[best];
}
