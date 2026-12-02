// 끊긴 내기 나누기: 판과 풀이. 순수 함수만 둔다.
// 놀이: 가온과 나래가 판마다 동전(또는 주사위)으로 그 판을 이긴 사람을 정한다. 먼저 정한 판 수(goal)를 이긴 사람이 사탕(prize)을 다 가져간다.
// 그런데 가온 a판, 나래 b판에서 그만두게 됐다. 사탕을 어떻게 나눌까?
// 아이는 두 접시 사이로 사탕을 옮겨 나누고(까닭은 말하지 않는다), 컴퓨터가 그 자리에서 끝까지 1,000번 해 본다.
// 선생님이 말하는 나누기는 늘 정확히 센 것이다: 남은 판을 누가 이기든 끝까지 다 던진다고 치면(그만두기까지 많아야 남은 판 = 가온이 더 이겨야 하는 판 + 나래가 더 이겨야 하는 판 − 1)
// 던지는 것의 줄이 모두 똑같이 잘 나온다. 그 줄 가운데 가온이 먼저 정한 판 수에 닿는 줄의 수만큼 사탕을 가온에게 준다.
//
// 판: { kind, goal(먼저 이기면 끝나는 판 수), a(가온이 이긴 판), b(나래가 이긴 판), prize(사탕 수), sides(2면 동전, 6이면 주사위), mine(가온이 이기는 면의 수), seed }
//   동전은 sides 2, mine 1(앞면이면 가온). 주사위는 sides 6, mine 4나 2(눈이 1부터 mine까지면 가온, 아니면 나래).
// 판의 종류(kind): one(한 판 더 이기면), few(두세 판 남은 판), wins(이긴 판 수대로 나누자는 말과 견주는 판), long(긴 내기), die(주사위로 정하는 판), made(직접 만든 판)
// 쪽(side): 0은 가온, 1은 나래.
// 실험은 시드 난수(rng.js)만 쓴다. 같은 판, 같은 시드는 늘 같은 결과다. 결과는 보여 주기만 하고 답을 정하지 않는다.
import { createRng, randInt, seedFrom } from './rng.js';

export const KINDS = ['one', 'few', 'wins', 'long', 'die', 'made'];
/** 컴퓨터가 한 번에 끝까지 해 보는 수 */
export const MANY = 1000;
/** "더 많이 해 보기"까지 합쳐 컴퓨터에게 시키는 수의 위 끝(누를 때마다 1,000번) */
export const MAX_MANY = 20;
/** 판의 값의 범위 */
export const LIMITS = { minGoal: 2, maxGoal: 7, minPrize: 2, maxPrize: 36 };
/** 주사위에서 가온이 이기는 면의 수(1~4면 가온, 1~2면 가온) */
export const DIE_MINES = [4, 2];
/** 줄로 늘어놓는 가장 긴 남은 판: 동전은 4판(16줄), 주사위는 2판(36칸) */
export const ROWS_MAX = 4;
export const GRID_MAX = 2;

const int = (value) => Number.isInteger(value);
const between = (value, low, high) => int(value) && value >= low && value <= high;
const gcd = (x, y) => (y === 0 ? x : gcd(y, x % y));

/** 두 사람이 앞으로 더 이겨야 하는 판 수 */
export const needsOf = (board) => ({ first: board.goal - board.a, second: board.goal - board.b });

/** 누가 이기든 끝까지 다 던질 때 남은 판(가장 길게 가는 판 수) */
export function restOf(board) {
  const { first, second } = needsOf(board);
  return first + second - 1;
}

/** 남은 판을 끝까지 다 던지는 경우의 수(면의 수를 남은 판만큼 곱한 것) */
export const casesOf = (board) => board.sides ** restOf(board);

/** n개에서 k개를 고르는 가짓수 */
export function choose(n, k) {
  if (k < 0 || k > n) return 0;
  let value = 1;
  for (let i = 1; i <= k; i++) value = (value * (n - k + i)) / i;
  return Math.round(value);
}

/**
 * 끝까지 다 던지는 경우 가운데 가온이 이기는 경우와 나래가 이기는 경우의 수.
 * 남은 판에서 가온이 이긴 판이 더 이겨야 하는 판 수 이상이면 가온이 먼저 닿는다.
 * @returns {{first: number, second: number, cases: number}}
 */
export function waysOf(board) {
  const { first: need } = needsOf(board);
  const rest = restOf(board);
  const other = board.sides - board.mine;
  let first = 0;
  for (let k = need; k <= rest; k++) first += choose(rest, k) * board.mine ** k * other ** (rest - k);
  const cases = casesOf(board);
  return { first, second: cases - first, cases };
}

/**
 * 같은 수를 다른 길로: 한 판씩 따라가며 센다. f(p, q) = mine × f(p − 1, q) + (나머지 면) × f(p, q − 1).
 * 가온이 먼저 닿으면(p = 0) 남은 판(q − 1)을 마저 던지는 가짓수를 모두 센다.
 */
export function waysByStep(board) {
  const { first: p0, second: q0 } = needsOf(board);
  const { sides, mine } = board;
  const memo = new Map();
  const f = (p, q) => {
    if (p === 0) return sides ** (q - 1);
    if (q === 0) return 0;
    const key = `${p}|${q}`;
    if (!memo.has(key)) memo.set(key, mine * f(p - 1, q) + (sides - mine) * f(p, q - 1));
    return memo.get(key);
  };
  const first = f(p0, q0);
  const cases = casesOf(board);
  return { first, second: cases - first, cases };
}

/**
 * 경우의 수대로 나누기.
 * @returns {{first: number|null, second: number|null, whole: boolean, unit: number, unitFirst: number}}
 *   first, second: 사탕을 경우의 수대로 나눈 수(꼭 맞게 나누어지지 않으면 null), unit: 꼭 맞게 나눌 수 있는 가장 적은 사탕 수, unitFirst: 그때 가온의 몫
 */
export function fairOf(board) {
  const { first, cases } = waysOf(board);
  const g = gcd(first, cases);
  const unit = cases / g;
  const unitFirst = first / g;
  const whole = board.prize % unit === 0;
  return {
    first: whole ? (board.prize / unit) * unitFirst : null,
    second: whole ? board.prize - (board.prize / unit) * unitFirst : null,
    whole,
    unit,
    unitFirst,
  };
}

/**
 * 꼭 맞게 나누어지지 않을 때 경우의 수대로에 가장 가까운 나누기. 가온의 몫(사탕 수 × 가온이 이기는 경우 ÷ 모든 경우)이 꼭 반 개가 남으면 tie다.
 * @returns {{first: number, second: number, tie: boolean}} tie이면 first, second는 반 개를 뺀 수
 */
export function nearestOf(board) {
  const { first, cases } = waysOf(board);
  const twice = 2 * board.prize * first;
  const tie = twice % cases === 0 && (twice / cases) % 2 === 1;
  const share = tie ? (twice / cases - 1) / 2 : Math.round((board.prize * first) / cases);
  return { first: share, second: tie ? board.prize - share - 1 : board.prize - share, tie };
}

/** 이긴 판 수대로 나누기(둘 다 0판이면 null). 꼭 맞게 나누어지지 않으면 first, second가 null */
export function byWinsOf(board) {
  const total = board.a + board.b;
  if (total === 0) return null;
  const whole = (board.prize * board.a) % total === 0;
  return { first: whole ? (board.prize * board.a) / total : null, second: whole ? (board.prize * board.b) / total : null, whole };
}

/** 늘어놓는 모습: rows(동전, 남은 판 4판까지), grid(주사위, 2판까지), table(그보다 길면 가온이 이긴 판 수마다 센 표) */
export function layOf(board) {
  const rest = restOf(board);
  if (board.sides === 2 && rest <= ROWS_MAX) return 'rows';
  if (board.sides === 6 && rest <= GRID_MAX) return 'grid';
  return 'table';
}

/** 던진 것의 줄을 끝까지 따라가 누가 먼저 닿는지와 닿은 자리(0부터). 판마다 0은 가온, 1은 나래가 이긴 것 */
export function followRow(board, wins) {
  const { first: p, second: q } = needsOf(board);
  let x = 0;
  let y = 0;
  for (let at = 0; at < wins.length; at++) {
    if (wins[at] === 0) x += 1;
    else y += 1;
    if (x === p) return { winner: 0, endAt: at };
    if (y === q) return { winner: 1, endAt: at };
  }
  return { winner: null, endAt: null };
}

/**
 * 동전 판의 줄: 남은 판마다 가온(0)과 나래(1)를 모두 늘어놓는다. 가온이 앞에 오는 차례(사전 차례)다.
 * @returns {Array<{wins: number[], winner: number, endAt: number}>}
 */
export function rowsOf(board) {
  const rest = restOf(board);
  const rows = [];
  for (let code = 0; code < 2 ** rest; code++) {
    const wins = Array.from({ length: rest }, (_, at) => (code >> (rest - 1 - at)) & 1);
    rows.push({ wins, ...followRow(board, wins) });
  }
  return rows;
}

/** 주사위 눈의 줄(남은 판이 1판이면 6칸, 2판이면 36칸): 눈마다 그 판을 이긴 사람과 먼저 닿은 사람 */
export function gridOf(board) {
  const rest = restOf(board);
  const cells = [];
  const total = 6 ** rest;
  for (let code = 0; code < total; code++) {
    const faces = Array.from({ length: rest }, (_, at) => Math.floor(code / 6 ** (rest - 1 - at)) % 6 + 1);
    const wins = faces.map((face) => (face <= board.mine ? 0 : 1));
    cells.push({ faces, wins, ...followRow(board, wins) });
  }
  return cells;
}

/** 가온이 남은 판에서 이긴 판 수마다 경우의 수(끝까지 다 던질 때). k가 더 이겨야 하는 판 수 이상이면 가온이 먼저 닿는다 */
export function tableOf(board) {
  const rest = restOf(board);
  const { first: need } = needsOf(board);
  const other = board.sides - board.mine;
  return Array.from({ length: rest + 1 }, (_, k) => ({ k, count: choose(rest, k) * board.mine ** k * other ** (rest - k), winner: k >= need ? 0 : 1 }));
}

/** 그 자리에서 끝까지 했을 때 끝날 수 있는 길(누가 먼저 닿으면 멈춘다). 가온이 앞에 오는 차례다 */
export function endPaths(board) {
  const { first: p, second: q } = needsOf(board);
  const out = [];
  const walk = (path, x, y) => {
    if (x === p || y === q) {
      out.push({ path, winner: x === p ? 0 : 1 });
      return;
    }
    walk([...path, 0], x + 1, y);
    walk([...path, 1], x, y + 1);
  };
  walk([], 0, 0);
  return out;
}

// ---- 실험 ----

/** 그 자리에서 끝까지 한 번 한다(누가 닿으면 멈춘다). path: 판마다 이긴 사람 */
export function playOut(board, rng) {
  let x = board.a;
  let y = board.b;
  const path = [];
  while (x < board.goal && y < board.goal) {
    const face = randInt(rng, 1, board.sides);
    if (face <= board.mine) {
      x += 1;
      path.push(0);
    } else {
      y += 1;
      path.push(1);
    }
  }
  return { winner: x >= board.goal ? 0 : 1, path };
}

/** n번 끝까지 해 본다. first, second: 이긴 수 */
export function tally(board, n, seed) {
  const rng = createRng(seedFrom('stake-many', seed));
  let first = 0;
  for (let round = 0; round < n; round++) if (playOut(board, rng).winner === 0) first += 1;
  return { first, second: n - first, rounds: n };
}

/** n번 끝까지 해 보고 끝난 길(판마다 이긴 사람의 줄)마다 센다("왜 그럴까?"의 그림) */
export function pathTally(board, n, seed) {
  const rng = createRng(seedFrom('stake-many', seed));
  const counts = new Map();
  for (let round = 0; round < n; round++) {
    const key = playOut(board, rng).path.join('');
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return counts;
}

/** 컴퓨터에게 시킨 시드: 첫 1,000번은 판에 적힌 시드, 그다음부터는 그 시드에서 만든다 */
export const manySeed = (board, press) => (press === 0 ? board.seed : seedFrom('stake-press', board.seed, press));

/** 컴퓨터에게 presses번(1,000번씩) 시킨 결과를 모두 더한 것 */
export function manyOf(board, presses) {
  const sum = { first: 0, second: 0, rounds: 0 };
  for (let press = 0; press < presses; press++) {
    const item = tally(board, MANY, manySeed(board, press));
    sum.first += item.first;
    sum.second += item.second;
    sum.rounds += item.rounds;
  }
  return sum;
}

/** 실험의 첫 1,000번이 셈에 가까운가(가온이 이긴 수가 셈으로 1,000번에 이기는 수와 15보다 적게 차이) */
export function near(board, ways = waysOf(board)) {
  const { first } = tally(board, MANY, board.seed);
  return Math.abs(first * ways.cases - MANY * ways.first) < 15 * ways.cases;
}

/** 판의 시드를 고른다: 실험의 첫 1,000번이 셈에 가까운 시드. 못 찾으면 처음 것(사다리에서는 테스트가 찾았는지 본다) */
export function pickSeed(board, key, tries = 60) {
  const ways = waysOf(board);
  for (let at = 0; at < tries; at++) {
    const seed = seedFrom('stake-seed', key, at);
    if (near({ ...board, seed }, ways)) return seed;
  }
  return seedFrom('stake-seed', key, 0);
}

// ---- 판 ----

/** 판이 쓸 수 있는 값인가. 쓸 수 없으면 까닭, 쓸 수 있으면 null */
export function checkBoard(board) {
  if (!board || typeof board !== 'object') return 'no-board';
  if (!KINDS.includes(board.kind)) return 'kind';
  if (!int(board.seed)) return 'seed';
  if (!between(board.goal, LIMITS.minGoal, LIMITS.maxGoal)) return 'goal';
  if (!between(board.a, 0, board.goal - 1) || !between(board.b, 0, board.goal - 1)) return 'wins';
  if (!between(board.prize, LIMITS.minPrize, LIMITS.maxPrize)) return 'prize';
  const coin = board.sides === 2 && board.mine === 1;
  const die = board.sides === 6 && DIE_MINES.includes(board.mine);
  if (!coin && !die) return 'chance';
  if (board.kind === 'die' && !die) return 'chance';
  if (board.kind !== 'die' && board.kind !== 'made' && !coin) return 'chance';
  if (board.kind === 'wins' && board.a + board.b === 0) return 'wins';
  return null;
}

export function copyBoard(board) {
  return { kind: board.kind, goal: board.goal, a: board.a, b: board.b, prize: board.prize, sides: board.sides, mine: board.mine, seed: board.seed };
}

/** 같은 판인가(시드까지) */
export const sameBoard = (x, y) => JSON.stringify(copyBoard(x)) === JSON.stringify(copyBoard(y));

/**
 * 판의 풀이: 아이가 나눈 것에는 정해진 답이 없다(나눈 것을 맞다 틀리다 하지 않는다). 경우의 수대로 나눈 것을 적어 둔다.
 * @returns {{possible: true, kind: string, cases: number, first: number, second: number, fairFirst: number|null, fairSecond: number|null, whole: boolean, unit: number}}
 */
export function solve(board) {
  const ways = waysOf(board);
  const fair = fairOf(board);
  return { possible: true, kind: board.kind, cases: ways.cases, first: ways.first, second: ways.second, fairFirst: fair.first, fairSecond: fair.second, whole: fair.whole, unit: fair.unit };
}
