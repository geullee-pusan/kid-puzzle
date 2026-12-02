// 백을 넘으면 끝: 판과 풀이. 순수 함수만 둔다.
// 놀이: 주사위를 정한 번(보통 여섯 번) 굴린다. 굴릴 때마다 다음을 굴리기 전에 눈을 그대로 더할지 열 배(정한 배)로 더할지 고른다.
// 고른 것은 바꿀 수 없다. 합이 목표(보통 100)를 넘지 않으면서 가깝게 하는 놀이다. 목표보다 커지면 "넘었어요"이고 그 판은 그 자리에서 끝난다.
// 규칙을 견줄 때의 잣대는 하나다: 넘은 판은 0으로 치고, 넘지 않은 판은 합 그대로 친다. 여러 판의 수를 모두 더한 것이 클수록 많이 모은 규칙이다.
//
// 판의 종류(kind). 모든 판에 { rolls(굴리는 수), target(목표), mult(배), seed }가 있다.
//   play   손으로 하기. 아이가 굴리기를 누르고 그대로와 열 배 가운데 고른다
//   trial  규칙 견주기. { rules(견줄 규칙들) }. 컴퓨터가 같은 눈으로 규칙마다 1,000판씩 해 본다
//   best   가장 좋은 규칙과 견주기. 아이가 만든 규칙과 컴퓨터의 가장 좋은 규칙을 같은 눈으로 1,000판씩 해 본다
// 규칙은 글자 하나로 적는다.
//   plain    늘 그대로
//   ten      늘 열 배
//   first:k  처음 k번만 열 배
//   cap:x    열 배 한 합이 x 이하면 열 배
//   keep:c   남은 번마다 c씩 남겨 두기: 열 배 한 합에 (남은 횟수 × c)를 더해도 목표 이하면 열 배. c가 6이면 한 번도 넘지 않는다
//   best     컴퓨터의 가장 좋은 규칙: 남은 횟수와 지금 합마다 모든 경우를 따져 고른다(같으면 그대로)
// 주사위는 시드 난수(rng.js)만 쓴다. 손으로 하기는 (시드, 몇 번째 굴림)마다 눈을 정해서 같은 판은 늘 같은 눈이 나온다.
// 실험은 판마다 한 줄의 눈(판마다 굴리는 수만큼)을 뽑고 모든 규칙이 그 눈으로 한다. 결과는 보여 주기만 하고 답을 정하지 않는다.
// 선생님이 말하는 사실은 늘 정확히 셈한 것이다. 주사위 눈의 줄은 6을 굴리는 수만큼 곱한 가짓수가 똑같이 잘 나오므로,
// 규칙마다 "모든 눈의 줄에서 얻는 수를 다 더한 것"(정수)을 그 가짓수로 나누면 한 판에 얼마쯤 모으는지가 정확히 나온다.
import { createRng, randInt, seedFrom } from './rng.js';

export const KINDS = ['play', 'trial', 'best'];
/** 컴퓨터가 한 번에 해 보는 판의 수 */
export const MANY = 1000;
/** "더 많이 해 보기"까지 합쳐 컴퓨터에게 시키는 수의 위 끝(누를 때마다 1,000판) */
export const MAX_MANY = 20;
/** 판의 값의 범위(직접 만들기와 판 점검) */
export const LIMITS = { minRolls: 3, maxRolls: 8, targets: [30, 50, 100, 200], mults: [2, 3, 5, 10], minRules: 2, maxRules: 5 };
/** 규칙의 종류 */
export const RULE_KINDS = ['plain', 'ten', 'first', 'cap', 'keep', 'best'];
/** 퍼짐을 보이는 칸의 수(목표를 열로 나눈 칸)와 넘은 판의 칸 */
export const BINS = 10;
export const OVER_BIN = BINS;
/** 기본 놀이: 여섯 번, 100, 열 배 */
export const GAME = { rolls: 6, target: 100, mult: 10 };

const int = (value) => Number.isInteger(value);
const between = (value, low, high) => int(value) && value >= low && value <= high;

// ---- 주사위 ----

/** 손으로 하기의 n번째 굴림(0부터)의 눈. 같은 시드, 같은 번째는 늘 같은 눈이다 */
export const dieAt = (seed, index) => randInt(createRng(seedFrom('hundred-die', seed, index)), 1, 6);

// ---- 규칙 ----

/** 규칙 글자를 읽는다. 읽을 수 없으면 null */
export function parseRule(text) {
  if (typeof text !== 'string') return null;
  if (['plain', 'ten', 'best'].includes(text)) return { kind: text, n: null };
  const match = text.match(/^(first|cap|keep):(\d+)$/);
  if (!match) return null;
  return { kind: match[1], n: Number(match[2]) };
}

/** 이 놀이에서 쓸 수 있는 규칙인가(처음 k번은 1번부터 굴리는 수보다 하나 적게, 합은 배부터 목표까지, 남겨 두는 수는 1~6) */
export function ruleOk(text, game) {
  const rule = parseRule(text);
  if (!rule) return false;
  if (rule.kind === 'first') return between(rule.n, 1, game.rolls - 1);
  if (rule.kind === 'cap') return between(rule.n, game.mult, game.target);
  if (rule.kind === 'keep') return between(rule.n, 1, 6);
  return true;
}

/**
 * 규칙대로 열 배를 할지 정한다.
 * @param {object} rule parseRule의 값
 * @param {object} game { rolls, target, mult }
 * @param {number} at 이번이 몇 번째 굴림인가(0부터)
 * @param {number} total 지금 합
 * @param {number} face 방금 나온 눈
 * @param {number[][]|null} table 가장 좋은 규칙의 표(bestTable). best 규칙에만 쓴다
 */
export function decide(rule, game, at, total, face, table = null) {
  const left = game.rolls - at - 1;
  const ten = total + game.mult * face;
  if (rule.kind === 'plain') return false;
  if (rule.kind === 'ten') return true;
  if (rule.kind === 'first') return at < rule.n;
  if (rule.kind === 'cap') return ten <= rule.n;
  if (rule.kind === 'keep') return ten + rule.n * left <= game.target;
  const worth = (sum) => (sum > game.target ? 0 : table[left][sum]);
  return worth(ten) > worth(total + face);
}

/** 판에서 쓰는 놀이의 값 */
export const gameOf = (board) => ({ rolls: board.rolls, target: board.target, mult: board.mult });
const gameKey = (game) => `${game.rolls}|${game.target}|${game.mult}`;

// ---- 가장 좋은 규칙: 끝에서부터 거꾸로 따진다 ----

const tables = new Map();

/**
 * 가장 좋은 규칙의 표. table[r][s]: 아직 r번을 굴려야 하고 합이 s일 때, 앞으로 나올 수 있는 눈의 줄(6을 r번 곱한 가짓수) 모두에서
 * 가장 좋게 고른 끝 합(넘으면 0)을 다 더한 것. 정수다. table[0][s] = s, table[r][s] = 눈마다 (그대로 한 자리와 열 배 한 자리 가운데 큰 쪽)을 더한 것.
 */
export function bestTable(game) {
  const key = gameKey(game);
  if (tables.has(key)) return tables.get(key);
  const { rolls, target, mult } = game;
  const table = [Array.from({ length: target + 1 }, (_, sum) => sum)];
  for (let r = 1; r <= rolls; r++) {
    const before = table[r - 1];
    const worth = (sum) => (sum > target ? 0 : before[sum]);
    const row = [];
    for (let sum = 0; sum <= target; sum++) {
      let all = 0;
      for (let face = 1; face <= 6; face++) all += Math.max(worth(sum + face), worth(sum + mult * face));
      row.push(all);
    }
    table.push(row);
  }
  tables.set(key, table);
  return table;
}

/** 눈의 줄의 가짓수(6을 굴리는 수만큼 곱한 것) */
export const casesOf = (game) => 6 ** game.rolls;

/**
 * 규칙을 모든 눈의 줄에 대해 정확히 따진다.
 * @returns {{sum: number, cases: number, overs: number, counts: number[]}} sum: 넘지 않은 끝 합을 모든 줄에서 다 더한 것(정수),
 *   overs: 넘은 줄의 수, counts: 끝 합마다 그 합이 되는 줄의 수(0~목표)
 */
export function ruleValue(text, game) {
  const rule = parseRule(text);
  const table = rule.kind === 'best' ? bestTable(game) : null;
  let ways = new Map([[0, 1]]);
  let overs = 0;
  for (let at = 0; at < game.rolls; at++) {
    const next = new Map();
    // 아직 굴리지 않은 눈의 가짓수: 넘은 줄은 남은 굴림의 가짓수만큼 늘어난다
    const rest = 6 ** (game.rolls - at - 1);
    for (const [total, count] of ways) {
      for (let face = 1; face <= 6; face++) {
        const sum = total + (decide(rule, game, at, total, face, table) ? game.mult * face : face);
        if (sum > game.target) overs += count * rest;
        else next.set(sum, (next.get(sum) ?? 0) + count);
      }
    }
    ways = next;
  }
  const counts = new Array(game.target + 1).fill(0);
  let sum = 0;
  for (const [total, count] of ways) {
    counts[total] = count;
    sum += total * count;
  }
  return { sum, cases: casesOf(game), overs, counts };
}

/** 가장 좋은 규칙의 정확한 값(모든 줄의 끝 합을 다 더한 것) */
export const bestSum = (game) => bestTable(game)[game.rolls][0];

/** 정확한 값을 판의 수(1,000판)에 맞춰 반올림한 것: 1,000판을 하면 얼마쯤 모으는지 */
export const perMany = (sum, game, rounds = MANY) => Math.round((sum * rounds) / casesOf(game));

/**
 * 남은 번마다 c씩 남겨 두는 규칙(c는 1~6) 가운데 가장 많이 모으는 것. 같으면 c가 큰 쪽(덜 넘는 쪽).
 * @returns {{rule: string, c: number, sum: number}}
 */
export function bestKeep(game) {
  let found = null;
  for (let c = 6; c >= 1; c--) {
    const { sum } = ruleValue(`keep:${c}`, game);
    if (!found || sum > found.sum) found = { rule: `keep:${c}`, c, sum };
  }
  return found;
}

/** 늘 열 배를 해도 넘지 않는 놀이인가(그러면 늘 열 배가 가장 좋다) */
export const tenSafe = (game) => game.mult * 6 * game.rolls <= game.target;

// ---- 손으로 하기 ----

/**
 * 손으로 하기를 누른 것대로 다시 둔다.
 * @param {object} board { kind: 'play', rolls, target, mult, seed }
 * @param {string[]} moves 누른 것('roll' | 'one' | 'ten')의 줄
 * @returns {{total: number, steps: Array<{face: number, ten: boolean, add: number, after: number}>, pending: number|null, rolled: number,
 *   over: boolean, done: boolean, ok: boolean}} steps: 고른 굴림들, pending: 굴렸는데 아직 고르지 않은 눈, ok: 모든 누름이 할 수 있는 것이었는가
 */
export function replay(board, moves) {
  const state = { total: 0, steps: [], pending: null, rolled: 0, over: false, done: false, ok: true };
  for (const move of moves) {
    if (state.done) {
      state.ok = false;
      break;
    }
    if (move === 'roll') {
      if (state.pending !== null) {
        state.ok = false;
        break;
      }
      state.pending = dieAt(board.seed, state.rolled);
      state.rolled += 1;
      continue;
    }
    if ((move !== 'one' && move !== 'ten') || state.pending === null) {
      state.ok = false;
      break;
    }
    const face = state.pending;
    const ten = move === 'ten';
    const add = ten ? board.mult * face : face;
    state.total += add;
    state.steps = [...state.steps, { face, ten, add, after: state.total }];
    state.pending = null;
    if (state.total > board.target) {
      state.over = true;
      state.done = true;
    } else if (state.rolled === board.rolls) state.done = true;
  }
  return state;
}

/** 아직 굴리지 않은 수(지금 고르는 눈은 빼고) */
export const rollsLeft = (board, state) => board.rolls - state.rolled;

/**
 * 남은 번을 모두 그대로 할 때 합이 갈 수 있는 곳: 지금 합(고르는 눈이 있으면 그대로와 열 배 저마다)에서 남은 수 × 1부터 × 6까지.
 * @returns {Array<{from: number, low: number, high: number, ten: boolean|null}>}
 */
export function reachOf(board, state) {
  const left = rollsLeft(board, state);
  const starts = state.pending === null ? [{ from: state.total, ten: null }] : [{ from: state.total + state.pending, ten: false }, { from: state.total + board.mult * state.pending, ten: true }];
  return starts.map(({ from, ten }) => ({ from, low: from + left, high: from + 6 * left, ten }));
}

// ---- 실험 ----

/** 한 판의 눈으로 규칙대로 한 끝 합(넘으면 null). 넘으면 그 자리에서 끝난다 */
export function playFaces(rule, game, faces, table = null) {
  let total = 0;
  for (let at = 0; at < game.rolls; at++) {
    const face = faces[at];
    total += decide(rule, game, at, total, face, table) ? game.mult * face : face;
    if (total > game.target) return null;
  }
  return total;
}

/** 끝 합이 드는 퍼짐 칸(0~9, 넘으면 10). 목표를 열로 나눈 칸이고 끝 칸에 목표가 든다 */
export const binOf = (total, target) => (total === null ? OVER_BIN : Math.min(BINS - 1, Math.floor((total * BINS) / target)));

/**
 * 규칙들이 같은 눈으로 n판씩 한다. 판마다 굴리는 수만큼 눈을 뽑는다(넘은 규칙이 있어도 눈은 다 뽑는다).
 * @returns {Array<{rule: string, total: number, overs: number, rounds: number, bins: number[]}>} total: 넘지 않은 판의 끝 합을 다 더한 것
 */
export function tally(rules, game, n, seed) {
  const rng = createRng(seedFrom('hundred-many', seed));
  const parsed = rules.map(parseRule);
  const table = parsed.some((rule) => rule.kind === 'best') ? bestTable(game) : null;
  const out = rules.map((rule) => ({ rule, total: 0, overs: 0, rounds: n, bins: new Array(BINS + 1).fill(0) }));
  const faces = new Array(game.rolls);
  for (let round = 0; round < n; round++) {
    for (let at = 0; at < game.rolls; at++) faces[at] = randInt(rng, 1, 6);
    parsed.forEach((rule, index) => {
      const end = playFaces(rule, game, faces, table);
      const item = out[index];
      if (end === null) item.overs += 1;
      else item.total += end;
      item.bins[binOf(end, game.target)] += 1;
    });
  }
  return out;
}

/** 컴퓨터에게 시킨 시드: 첫 1,000판은 판에 적힌 시드, 그다음부터는 그 시드에서 만든다 */
export const manySeed = (board, press) => (press === 0 ? board.seed : seedFrom('hundred-press', board.seed, press));

/** 컴퓨터에게 presses번(1,000판씩) 시킨 결과를 모두 더한 것 */
export function manyOf(board, rules, presses) {
  const game = gameOf(board);
  const sums = rules.map((rule) => ({ rule, total: 0, overs: 0, rounds: 0, bins: new Array(BINS + 1).fill(0) }));
  for (let press = 0; press < presses; press++) {
    tally(rules, game, MANY, manySeed(board, press)).forEach((item, index) => {
      sums[index].total += item.total;
      sums[index].overs += item.overs;
      sums[index].rounds += item.rounds;
      item.bins.forEach((count, bin) => {
        sums[index].bins[bin] += count;
      });
    });
  }
  return sums;
}

/** 실험 결과에서 가장 많이 모은 규칙들(같으면 여럿) */
export function topRules(result) {
  const max = Math.max(...result.map((item) => item.total));
  return result.filter((item) => item.total === max).map((item) => item.rule);
}

/** 견줄 규칙 가운데 정확히 따져 가장 많이 모으는 것들(같으면 여럿) */
export function bestRules(rules, game) {
  const sums = rules.map((rule) => ruleValue(rule, game).sum);
  const max = Math.max(...sums);
  return rules.filter((_, index) => sums[index] === max);
}

// ---- 판 ----

/** 판이 쓸 수 있는 값인가. 쓸 수 없으면 까닭, 쓸 수 있으면 null */
export function checkBoard(board) {
  if (!board || typeof board !== 'object') return 'no-board';
  if (!KINDS.includes(board.kind)) return 'kind';
  if (!int(board.seed)) return 'seed';
  if (!between(board.rolls, LIMITS.minRolls, LIMITS.maxRolls)) return 'rolls';
  if (!LIMITS.targets.includes(board.target)) return 'target';
  if (!LIMITS.mults.includes(board.mult)) return 'mult';
  if (board.kind !== 'trial') return null;
  const { rules } = board;
  if (!Array.isArray(rules) || rules.length < LIMITS.minRules || rules.length > LIMITS.maxRules) return 'rules';
  if (new Set(rules).size !== rules.length || !rules.every((rule) => ruleOk(rule, board) && rule !== 'best')) return 'rules';
  return null;
}

export function copyBoard(board) {
  const base = { kind: board.kind, rolls: board.rolls, target: board.target, mult: board.mult, seed: board.seed };
  return board.kind === 'trial' ? { ...base, rules: board.rules.slice() } : base;
}

/** 같은 판인가(시드까지) */
export const sameBoard = (x, y) => JSON.stringify(copyBoard(x)) === JSON.stringify(copyBoard(y));

/**
 * 판의 풀이.
 *   play   손으로 하는 놀이라 정해진 답이 없다. 가장 좋은 규칙의 값을 적어 둔다
 *   trial  규칙마다 모든 눈의 줄에서 얻는 수를 다 더한 것과 가장 많이 모으는 규칙
 *   best   가장 좋은 규칙의 값과, 남겨 두는 규칙 가운데 가장 좋은 것
 */
export function solve(board) {
  const game = gameOf(board);
  const cases = casesOf(game);
  const best = bestSum(game);
  if (board.kind === 'play') return { possible: true, kind: 'play', cases, best };
  if (board.kind === 'trial') return { possible: true, kind: 'trial', cases, best, sums: board.rules.map((rule) => ruleValue(rule, game).sum), top: bestRules(board.rules, game) };
  const keep = bestKeep(game);
  return { possible: true, kind: 'best', cases, best, keep: keep.rule, keepSum: keep.sum };
}

/** 실험의 첫 1,000판이 정확한 셈과 같은 쪽인가(가장 많이 모은 규칙이 하나이고 셈으로도 가장 많이 모으는 규칙) */
export function agrees(board, solution = solve(board)) {
  if (board.kind !== 'trial') return true;
  if (solution.top.length !== 1) return false;
  const top = topRules(manyOf(board, board.rules, 1));
  return top.length === 1 && top[0] === solution.top[0];
}

/** 판의 시드를 고른다: 실험의 첫 1,000판이 정확한 셈과 같은 쪽인 시드. 못 찾으면 처음 것(사다리에서는 테스트가 찾았는지 본다) */
export function pickSeed(board, key, tries = 60) {
  const first = seedFrom('hundred-seed', key, 0);
  if (board.kind !== 'trial') return first;
  const solution = solve({ ...board, seed: first });
  for (let at = 0; at < tries; at++) {
    const seed = seedFrom('hundred-seed', key, at);
    if (agrees({ ...board, seed }, solution)) return seed;
  }
  return first;
}
