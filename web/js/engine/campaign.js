// Dominoes Caliente: the 40-level campaign and the player's progression.
//
// Each level has a venue (scene), a variant, an opponent (from the roster,
// one per level), sometimes a second opponent, a target score and an AI skill
// derived from the chosen difficulty plus the level. Bosses wait at levels
// 10, 20 and 30, the megaboss at 40, each with a special power.
//
// Winning a level raises XP, stamina and strength:
//   stamina  = energy for "Caliente powers" in a match (hint, peek, swap, fuego)
//   strength = bonus percentage on every point you score
// Losing costs one of three lives; at zero the run is over and the score is
// submitted to the top-10 list.

import { SKILLS } from './ai.js';

export const DIFFICULTIES = SKILLS; // super_easy .. insane
export const DIFF_MULT = { super_easy: 0.5, easy: 0.75, normal: 1, hard: 1.5, super_hard: 2, insane: 3 };
export const LEVELS = 40;
export const LIVES = 3;

const SCENE_BANDS = [
  [1, 6, 'havana_garden'], [7, 12, 'florida_garden'], [13, 18, 'latino_cafe'],
  [19, 24, 'club'], [25, 30, 'pub'], [31, 35, 'small_city'], [36, 40, 'big_city_night'],
];

// A teaching order first, then a mix; bosses get the variant that suits them.
const VARIANT_PLAN = [
  'draw', 'draw', 'block', 'block', 'all_fives', 'draw', 'fives_threes', 'block', 'all_fives', 'draw',
  'cuban', 'cuban', 'fives_threes', 'mexican_train', 'all_fives', 'cuban', 'draw', 'mexican_train', 'fives_threes', 'cuban',
  'block', 'all_fives', 'mexican_train', 'fives_threes', 'cuban', 'draw', 'all_fives', 'mexican_train', 'block', 'all_fives',
  'fives_threes', 'cuban', 'mexican_train', 'draw', 'all_fives', 'fives_threes', 'cuban', 'block', 'mexican_train', 'all_fives',
];

export const BOSS_POWERS = {
  10: { id: 'shark_eyes', perfect: true },
  20: { id: 'encore', encore: 1 },
  30: { id: 'smoke', perfect: true, swap: 2 },
  40: { id: 'inferno', perfect: true, encore: 1, mult: 1.25, swap: 1 },
};

export function sceneForLevel(level) {
  for (const [a, b, s] of SCENE_BANDS) if (level >= a && level <= b) return s;
  return 'havana_garden';
}

export function isBoss(level) { return level % 10 === 0; }
export function isMegaboss(level) { return level === 40; }

/** Static description of a level for the given difficulty. */
export function levelSpec(level, difficulty = 'normal') {
  const variant = VARIANT_PLAN[level - 1];
  const boss = isBoss(level);
  const base = SKILLS.indexOf(difficulty);
  // the AI gets one notch sharper every 13 levels, bosses one more
  const bump = Math.floor((level - 1) / 13) + (boss ? 1 : 0);
  const skill = SKILLS[Math.min(SKILLS.length - 1, Math.max(0, base + bump - (level <= 3 ? 1 : 0)))];
  // a second (weaker) opponent at some ordinary levels
  const opponents = !boss && level % 4 === 3 && variant !== 'cuban' ? 2 : 1;
  const targets = { draw: 60, block: 60, all_fives: 100, fives_threes: 41, cuban: 75, mexican_train: 0 };
  const grow = 1 + Math.floor((level - 1) / 10) * 0.15;
  return {
    level, variant, boss, megaboss: isMegaboss(level), skill, opponents,
    scene: sceneForLevel(level),
    night: boss || level >= 36,
    target: Math.round(targets[variant] * grow),
    hands: variant === 'mexican_train' ? (boss ? 4 : 3) : 0,
    power: boss ? BOSS_POWERS[level] : null,
  };
}

/** Score earned for a won level (before it is added to the run). */
export function levelScore({ level, matchPoints, difficulty, boss, flawless }) {
  const raw = Math.max(0, matchPoints) + 50 * level + (boss ? 500 : 0) + (flawless ? 150 : 0);
  return Math.round(raw * DIFF_MULT[difficulty]);
}

/** XP needed to reach the next rank. */
export const xpForRank = (rank) => 250 * rank * (rank + 1);

export const RANKS = [
  { en: 'Rookie', sv: 'Nybörjare' }, { en: 'Table Regular', sv: 'Stammis' },
  { en: 'Bone Shuffler', sv: 'Brickblandare' }, { en: 'Plaza Hustler', sv: 'Torgets hajen' },
  { en: 'Café Champion', sv: 'Kafémästare' }, { en: 'Club Legend', sv: 'Klubblegend' },
  { en: 'Maestro', sv: 'Maestro' }, { en: 'El Caliente', sv: 'El Caliente' },
];

export function rankOf(xp) {
  let r = 0;
  while (r < RANKS.length - 1 && xp >= xpForRank(r + 1)) r++;
  return r;
}

/** A fresh campaign run. */
export function newRun(difficulty, avatar, name) {
  return {
    difficulty, avatar, name,
    level: 1, maxLevel: 1, lives: LIVES, score: 0,
    xp: 0, stamina: 3, strength: 1,
    started: Date.now(), playSeconds: 0,
    won: [], over: false, finished: false, submitted: false,
  };
}

/** Apply a level win and return the gains for the results screen. */
export function winLevel(run, { matchPoints, flawless }) {
  const spec = levelSpec(run.level, run.difficulty);
  const pts = levelScore({ level: run.level, matchPoints, difficulty: run.difficulty, boss: spec.boss, flawless });
  const xp = Math.round((100 + run.level * 25 + (spec.boss ? 400 : 0)) * DIFF_MULT[run.difficulty]);
  const stamina = spec.boss ? 2 : 1;
  const strength = spec.boss ? 3 : 1;
  const rankBefore = rankOf(run.xp);
  run.score += pts;
  run.xp += xp;
  run.stamina += stamina;
  run.strength += strength;
  run.won.push(run.level);
  if (run.level >= LEVELS) { run.finished = true; run.over = true; }
  else { run.level++; run.maxLevel = Math.max(run.maxLevel, run.level); }
  return { points: pts, xp, stamina, strength, rankUp: rankOf(run.xp) > rankBefore, finished: run.finished };
}

export function loseLevel(run) {
  run.lives--;
  if (run.lives <= 0) run.over = true;
  return { lives: run.lives, over: run.over };
}

/** Multiplier applied to every point the player scores (strength). */
export const strengthMult = (strength) => 1 + Math.min(strength, 100) * 0.01;

/** Energy per match (stamina), capped so the powers stay a spice. */
export const energyFor = (stamina) => Math.min(12, 2 + Math.floor(stamina / 2));

export const POWERS = {
  hint: { cost: 1 },
  peek: { cost: 3 },
  swap: { cost: 2, needsBoneyard: true },
  fuego: { cost: 4 }, // next scoring of yours is doubled
};
