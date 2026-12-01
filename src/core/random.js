// 아무렇게나 누르기: 판과 셈. 순수 함수만 둔다.
// 놀이: 아이가 해와 달 두 단추를 "아무렇게나" 누른다. 컴퓨터는 누르기 전에 다음에 무엇을 누를지 짐작해 가려 둔다.
// 컴퓨터의 짐작(공책): 마지막 세 번(MEMORY)과 같은 세 번이 전에 나온 뒤에 무엇이 더 많이 나왔는지 세어 두고, 더 많은 쪽을 짐작한다.
//   둘이 같거나(한 번도 없었던 것도) 아직 세 번이 안 되었으면 바로 앞과 다른 쪽을 짐작한다. 맨 처음에는 0(해)을 짐작한다.
//   이 규칙은 앞에 나온 것만 보므로, 진짜 동전(앞의 것과 상관없이 반반)에서는 어떤 줄이 나와도 맞히는 수의 평균이 꼭 절반이다(테스트가 모든 줄로 센다).
// 면은 0과 1이다. 누르기 판에서는 0이 해, 1이 달이고, 동전 판에서는 0이 앞, 1이 뒤다(이름은 대본에 있다).
// 판의 종류(kind)
//   press  누르기. { goal: 'free' | 'fool' | 'least', n(누를 수), seed(끝난 뒤 견주는 동전의 시드) }
//          free  아무렇게나 눌러 보기(공책은 왼쪽 칸의 도구), fool  컴퓨터 속여 보기(공책이 늘 보인다), least  가장 적게 맞히게(공책이 없다)
//   pick   진짜 동전 찾기. { rows: [줄, 줄], coin(진짜 동전인 줄의 번호), made(직접 만든 줄인가) }. 다른 한 줄은 사람이 적은 줄(또는 직접 만든 줄)이다
//   runs   같은 면이 몇 번 이어질까. { n(던질 수), seed }. 짐작을 고르고 n번 던진 뒤 컴퓨터가 n번 던지기를 1,000번 해 본다
// 동전은 시드 난수(rng.js)만 쓴다. 같은 시드는 늘 같은 줄이다.
// 선생님이 말하는 확률은 늘 정확히 셈한 것이다: n번 던져 같은 면이 k번 이상 이어지는 줄의 수(BigInt). 테스트가 모든 줄을 늘어놓아 다시 센다.
import { createRng, seedFrom } from './rng.js';

export const KINDS = ['press', 'pick', 'runs'];
export const GOALS = ['free', 'fool', 'least'];
/** 컴퓨터가 보는 지난 누름의 수 */
export const MEMORY = 3;
/** 컴퓨터가 한 번에 해 보는 수 */
export const MANY = 1000;
/** 판의 값 */
export const LIMITS = {
  press: [12, 20, 30, 40],
  runs: [30, 50, 100],
  minRow: 12,
  maxRow: 60,
  // 직접 만들기의 줄 길이
  minMade: 20,
  maxMade: 60,
  // 같은 면이 이어지는 짐작으로 고를 수 있는 수
  guesses: [2, 3, 4, 5, 6, 7, 8, 9, 10],
};

const int = (value) => Number.isInteger(value);
const isFace = (value) => value === 0 || value === 1;
const isRow = (row) => Array.isArray(row) && row.every(isFace);

// ---- 컴퓨터의 짐작 ----

/** 세 번의 이름(0~7). 앞의 것이 높은 자리다 */
const patternAt = (seq, end) => seq[end - 3] * 4 + seq[end - 2] * 2 + seq[end - 1];

/**
 * 컴퓨터의 공책: 세 번의 묶음(8가지)마다 그 뒤에 0과 1이 몇 번 나왔는지.
 * @param {number[]} seq 지금까지 누른 것
 * @returns {number[][]} 묶음 번호마다 [0이 나온 수, 1이 나온 수]
 */
export function bookOf(seq) {
  const table = Array.from({ length: 8 }, () => [0, 0]);
  for (let end = MEMORY; end < seq.length; end++) table[patternAt(seq, end)][seq[end]] += 1;
  return table;
}

/** 공책으로 다음을 짐작한다(앞의 설명대로). seq의 앞 length개까지만 본다 */
function guessWith(table, seq, length = seq.length) {
  if (length === 0) return 0;
  const last = seq[length - 1];
  if (length < MEMORY) return 1 - last;
  const [zero, one] = table[patternAt(seq, length)];
  if (zero > one) return 0;
  if (one > zero) return 1;
  return 1 - last;
}

/** 지금까지 누른 것을 보고 다음에 무엇을 누를지 짐작한다 */
export const guessNext = (seq) => guessWith(bookOf(seq), seq);

/**
 * 줄 하나를 처음부터 하나씩 맞혀 본다. 컴퓨터는 매번 그 앞까지만 본다.
 * @param {number[]} seq
 * @returns {{guesses: number[], hits: boolean[], count: number}}
 */
export function playAgainst(seq) {
  const table = Array.from({ length: 8 }, () => [0, 0]);
  const guesses = [];
  const hits = [];
  let count = 0;
  for (let index = 0; index < seq.length; index++) {
    const guess = guessWith(table, seq, index);
    guesses.push(guess);
    const hit = guess === seq[index];
    hits.push(hit);
    if (hit) count += 1;
    if (index >= MEMORY) table[patternAt(seq, index)][seq[index]] += 1;
  }
  return { guesses, hits, count };
}

// ---- 줄 살펴보기 ----

/** 같은 면이 이어진 묶음들 [{ face, start, length }] */
export function runsOf(seq) {
  const runs = [];
  for (let index = 0; index < seq.length; index++) {
    if (index > 0 && seq[index] === seq[index - 1]) runs[runs.length - 1].length += 1;
    else runs.push({ face: seq[index], start: index, length: 1 });
  }
  return runs;
}

/** 같은 면이 가장 길게 이어진 수 */
export const longestRun = (seq) => runsOf(seq).reduce((most, run) => Math.max(most, run.length), 0);

/** 바로 앞과 다른 면이 나온 수(바뀐 수) */
export function switchesOf(seq) {
  let count = 0;
  for (let index = 1; index < seq.length; index++) if (seq[index] !== seq[index - 1]) count += 1;
  return count;
}

/** 0과 1의 수 */
export const facesOf = (seq) => [seq.filter((face) => face === 0).length, seq.filter((face) => face === 1).length];

// ---- 동전과 사람이 적은 줄 ----

/** 진짜 동전 n번. 같은 시드는 늘 같은 줄이다 */
export function coinRow(seed, n) {
  const rng = createRng(seedFrom('random-coin', seed));
  return Array.from({ length: n }, () => (rng() < 0.5 ? 0 : 1));
}

/** 사람이 "아무렇게나" 적은 것처럼 보이는 줄의 모형: 열에 여섯은 바꾸고, 같은 면이 세 번 이어지면 꼭 바꾼다 */
export const PERSON = { change: 0.6, longest: 3 };

export function personRow(seed, n) {
  const rng = createRng(seedFrom('random-person', seed));
  const row = [rng() < 0.5 ? 0 : 1];
  let run = 1;
  while (row.length < n) {
    const last = row[row.length - 1];
    const change = run >= PERSON.longest || rng() < PERSON.change;
    row.push(change ? 1 - last : last);
    run = change ? 1 : run + 1;
  }
  return row;
}

/** 컴퓨터가 같은 방법으로 진짜 동전 MANY번을 맞혀 본 수 */
export function coinGuessCount(seed, n = MANY) {
  return playAgainst(coinRow(seedFrom('random-many', seed), n)).count;
}

/**
 * 컴퓨터가 동전 n번 던지기를 MANY번 해 본다. 가장 길게 이어진 수마다 몇 번이었는지.
 * @returns {number[]} 가장 길게 이어진 수(0~n)마다의 횟수
 */
export function longestTally(n, seed, trials = MANY) {
  const tally = Array.from({ length: n + 1 }, () => 0);
  for (let trial = 0; trial < trials; trial++) tally[longestRun(coinRow(seedFrom('random-runs', seed, trial), n))] += 1;
  return tally;
}

// ---- 정확한 셈 ----

const shortMemo = new Map();

/**
 * 면이 둘인 줄 n개짜리 가운데 같은 면이 k번 이상 이어지는 곳이 없는 줄의 수(BigInt).
 * 줄은 첫 면(2가지)과, 같은 면이 이어진 묶음의 길이(1~k−1)를 차례로 늘어놓은 것으로 하나씩 정해진다.
 */
export function shortRowCount(n, k) {
  if (!int(n) || !int(k) || n < 0 || k < 1) throw new Error('n과 k를 확인해요');
  if (n === 0) return 1n;
  if (k === 1) return 0n;
  const key = `${n}|${k}`;
  if (shortMemo.has(key)) return shortMemo.get(key);
  // ways[m]: 길이 m을 1~k−1짜리 묶음으로 나누는 가짓수
  const ways = [1n];
  for (let m = 1; m <= n; m++) {
    let sum = 0n;
    for (let part = 1; part <= Math.min(k - 1, m); part++) sum += ways[m - part];
    ways.push(sum);
  }
  const result = 2n * ways[n];
  shortMemo.set(key, result);
  return result;
}

/**
 * n번 던져 같은 면이 k번 이상 이어지는 곳이 있는 줄의 수와 모든 줄의 수.
 * @returns {{count: bigint, total: bigint}}
 */
export function longRowCount(n, k) {
  const total = 2n ** BigInt(n);
  return { count: total - shortRowCount(n, k), total };
}

/** 분수를 천분의 몇으로 반올림한다(0.5는 올린다) */
export function perThousand({ count, total }) {
  return Number((2000n * count + total) / (2n * total));
}

/** n번 던져 가장 길게 이어진 것이 꼭 k번인 줄의 수 */
export function exactlyCount(n, k) {
  return shortRowCount(n, k + 1) - shortRowCount(n, k);
}

// ---- 판 ----

/** 판이 쓸 수 있는 것인지 본다. 문제가 없으면 null, 있으면 까닭 */
export function checkBoard(board) {
  if (!board || typeof board !== 'object' || !KINDS.includes(board.kind)) return 'kind';
  if (board.kind === 'press') {
    if (!GOALS.includes(board.goal)) return 'goal';
    if (!LIMITS.press.includes(board.n)) return 'n';
    if (!int(board.seed) || board.seed < 0) return 'seed';
    return null;
  }
  if (board.kind === 'runs') {
    if (!LIMITS.runs.includes(board.n)) return 'n';
    if (!int(board.seed) || board.seed < 0) return 'seed';
    return null;
  }
  if (!Array.isArray(board.rows) || board.rows.length !== 2 || !board.rows.every(isRow)) return 'rows';
  const n = board.rows[0].length;
  if (board.rows[1].length !== n || n < LIMITS.minRow || n > LIMITS.maxRow) return 'length';
  if (!isFace(board.coin)) return 'coin';
  if (typeof board.made !== 'boolean') return 'made';
  return null;
}

export function copyBoard(board) {
  if (board.kind === 'press') return { kind: 'press', goal: board.goal, n: board.n, seed: board.seed };
  if (board.kind === 'runs') return { kind: 'runs', n: board.n, seed: board.seed };
  return { kind: 'pick', rows: board.rows.map((row) => row.slice()), coin: board.coin, made: board.made };
}

export const sameBoard = (x, y) => JSON.stringify(copyBoard(x)) === JSON.stringify(copyBoard(y));

/** 판의 길이(누를 수, 던질 수, 줄의 길이) */
export const lengthOf = (board) => (board.kind === 'pick' ? board.rows[0].length : board.n);

/**
 * 풀이(선생님이 미리 아는 것).
 *   press: 끝나면 견주는 동전 n번과 그 줄을 맞힌 수, 동전 MANY번을 맞힌 수
 *   pick:  두 줄마다 가장 길게 이어진 수, 바뀐 수, 컴퓨터가 맞혔을 수
 *   runs:  아이가 던질 n번의 줄과 가장 길게 이어진 수(1,000번은 누를 때 센다)
 */
export function solve(board) {
  if (board.kind === 'press') {
    const coin = coinRow(board.seed, board.n);
    return { possible: true, n: board.n, coin, coinHits: playAgainst(coin).count, manyHits: coinGuessCount(board.seed) };
  }
  if (board.kind === 'runs') {
    const row = coinRow(board.seed, board.n);
    return { possible: true, n: board.n, row, longest: longestRun(row) };
  }
  return {
    possible: true,
    n: board.rows[0].length,
    coin: board.coin,
    longest: board.rows.map(longestRun),
    switches: board.rows.map(switchesOf),
    hits: board.rows.map((row) => playAgainst(row).count),
  };
}
