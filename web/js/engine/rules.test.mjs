// Node tests for the rules engine and AI: node --test web/js/engine/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from './rules.js';
import { chooseAction, SKILLS } from './ai.js';

function runMatch(variant, n, skills, seed) {
  const st = R.newMatch({ variant, seed, players: Array.from({ length: n }, (_, i) => ({ name: 'P' + i })) });
  const rng = R.makeRng(seed * 7 + 1);
  let steps = 0;
  while (st.status !== 'matchOver') {
    assert.ok(steps++ < 20000, 'match must end');
    if (st.status === 'handOver') { R.nextHand(st); continue; }
    const a = chooseAction(st, { skill: skills[st.turn], rng, budgetMs: 5 });
    if (a.type === 'play') R.play(st, a.move);
    else if (a.type === 'draw') R.draw(st);
    else R.pass(st);
    // invariant: every tile is somewhere exactly once
    const all = [...st.boneyard, ...st.played, ...st.players.flatMap((p) => p.hand)].map((t) => t.id);
    if (variant === 'mexican_train') all.push(st.board.engine + '-' + st.board.engine);
    assert.equal(new Set(all).size, all.length);
    assert.equal(all.length, R.makeSet(st.maxPip).length);
  }
  return st;
}

test('sets have the right size', () => {
  assert.equal(R.makeSet(6).length, 28);
  assert.equal(R.makeSet(9).length, 55);
  assert.equal(R.makeSet(12).length, 91);
});

for (const v of R.VARIANT_IDS) {
  for (const n of [2, 3, 4]) {
    test(`${v} with ${n} players completes`, () => {
      for (let s = 1; s <= 6; s++) runMatch(v, n, Array(n).fill(s % 2 ? 'normal' : 'super_easy'), s);
    });
  }
}

test('all fives scores multiples of five', () => {
  const st = R.newMatch({ variant: 'all_fives', seed: 3, players: [{ name: 'a' }, { name: 'b' }] });
  st.board.root = { tile: R.tile(5, 5), left: 5, right: 5, double: true };
  st.board.spinner = true;
  assert.equal(R.endsSum(st.board), 10);
  st.board.arms.left.push({ tile: R.tile(5, 0), inner: 5, outer: 0, double: false });
  assert.equal(R.endsSum(st.board), 10); // 0 + spinner 5|5 on the open right side
  st.board.arms.right.push({ tile: R.tile(5, 3), inner: 5, outer: 3, double: false });
  assert.equal(R.endsSum(st.board), 3);
  assert.equal(R.openEnds(st.board).length, 4);
});

test('first hand opens with the highest double', () => {
  const st = R.newMatch({ variant: 'block', seed: 11, players: [{ name: 'a' }, { name: 'b' }, { name: 'c' }, { name: 'd' }] });
  assert.equal(st.forced, '6-6');
  assert.deepEqual(R.legalMoves(st), [{ tile: '6-6', end: 'root' }]);
});

test('stronger AI beats random play', () => {
  let wins = 0;
  for (let s = 1; s <= 30; s++) {
    const st = runMatch('all_fives', 2, s % 2 ? ['hard', 'super_easy'] : ['super_easy', 'hard'], 100 + s);
    if (R.matchRanking(st)[0] === (s % 2 ? 0 : 1)) wins++;
  }
  assert.ok(wins >= 21, 'hard won ' + wins + '/30');
});

test('every skill picks a legal action', () => {
  for (const skill of SKILLS) {
    const st = R.newMatch({ variant: 'draw', seed: 5, players: [{ name: 'a' }, { name: 'b' }] });
    const a = chooseAction(st, { skill, budgetMs: 10 });
    assert.equal(a.type, 'play');
  }
});
