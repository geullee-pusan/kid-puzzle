// 세는 노래의 사다리(단계)와 판 내기, 더 작은 판. 순수 함수만 둔다.
// (단계, 판 번호) → 판. 같은 번호는 늘 같은 판이다. 1번 판은 단계마다 정해 두었고, 그 밖의 판은 시드 난수로 만든다(테스트가 판 번호 1~100을 모두 본다).
// 모든 원에 시작할 친구가 꼭 하나 있다(안 되는 판이 없다).
//
//   1단계 짧은 노래(기본): 노래가 원보다 짧다(낱말 2~5개, 친구 5~8명). 원 둘
//   2단계 원보다 긴 노래(기본): 노래가 원을 한 바퀴 넘게 돈다. 원 셋 가운데 하나는 낱말 수가 친구 수와 같거나 두 배(시작 바로 앞 친구가 술래),
//         하나는 친구 수보다 하나 많거나 두 배보다 하나 많다(시작한 친구가 술래)
//   3단계 같은 노래, 다른 원(응용): 같은 노래(낱말 9~14개)와 같은 깃발 친구로 친구 수가 다른 원 셋. 원마다 시작이 다를 수 있다
//   4단계 아주 긴 노래(응용): 낱말 21~50개, 친구 4~7명. 원 둘. "바퀴 덜어 보기"가 바퀴 수와 남는 낱말 수를 보여 준다
//   5단계 세어 가며 빼기(도전): 마지막 낱말에 짚인 친구가 빠지고, 마지막까지 남은 친구가 술래다. 친구 4~7명, 낱말 2~4개. 원 둘
import { createRng, randInt, seedFrom } from './rng.js';
import { MAX_FRIENDS, MAX_WORDS, MIN_FRIENDS, MIN_WORDS, SONG_WORDS, checkBoard, copyBoard, itemOk, solve } from './rhyme.js';

/**
 * 사다리.
 *   tag   'basic'(기본) | 'applied'(응용) | 'challenge'(도전). 난이도를 알려 주는 표시일 뿐이다
 *   mode  'short' | 'long' | 'same' | 'longsong' | 'leave' | 'make'
 */
export const LADDER = [
  { level: 1, tag: 'basic', mode: 'short' },
  { level: 2, tag: 'basic', mode: 'long' },
  { level: 3, tag: 'applied', mode: 'same' },
  { level: 4, tag: 'applied', mode: 'longsong' },
  { level: 5, tag: 'challenge', mode: 'leave' },
  { level: 6, tag: 'challenge', mode: 'make' },
];

/** 판을 내는 맨 위 단계(그 위는 직접 만들기) */
export const TOP_LEVEL = 5;
export const MAKE_LEVEL = 6;

/** 직접 만들기에서 고를 수 있는 친구 수와 낱말 수, 처음 판 */
export const MAKE_FRIENDS = [MIN_FRIENDS, MAX_FRIENDS];
export const MAKE_WORDS = [MIN_WORDS, MAX_WORDS];
export const FIRST_MAKE = { n: 6, k: 10, target: 0, leave: false };

const item = (n, k, target, song, leave = false) => ({ n, k, target, leave, song });

/** 단계마다 정해 둔 1번 판(처음 화면의 그림과 판 고르기의 그림) */
export const FIRST = {
  1: { items: [item(5, 3, 3, 0), item(6, 4, 4, 8)] },
  2: { items: [item(4, 6, 2, 16), item(5, 5, 0, 24), item(6, 7, 3, 32)] },
  3: { items: [item(4, 10, 0, 40), item(5, 10, 0, 40), item(6, 10, 0, 40)] },
  4: { items: [item(5, 24, 1, 48), item(6, 37, 4, 4)] },
  5: { items: [item(5, 2, 0, 12, true), item(6, 2, 2, 20, true)] },
};

export function rungOf(level) {
  const rung = LADDER.find((entry) => entry.level === level);
  if (!rung) throw new Error(`없는 단계예요: ${level}`);
  return rung;
}

const same = (a, b) => a.n === b.n && a.k === b.k && a.target === b.target && a.leave === b.leave;

/** 서로 다른 친구 수 count개(low~high) */
function distinctSizes(rng, count, low, high) {
  const sizes = [];
  while (sizes.length < count) {
    const n = randInt(rng, low, high);
    if (!sizes.includes(n)) sizes.push(n);
  }
  return sizes;
}

/** 단계의 조건에 맞는 원들을 시드 난수로 만든다 */
function makeItems(mode, rng, small) {
  const song = () => randInt(rng, 0, SONG_WORDS - 1);
  if (mode === 'short') {
    return distinctSizes(rng, 2, small ? 4 : 5, small ? 5 : 8).map((n) => {
      const k = randInt(rng, 2, Math.min(small ? 3 : 5, n - 1));
      return item(n, k, randInt(rng, 0, n - 1), song());
    });
  }
  if (mode === 'long') {
    // 한 바퀴를 넘는 노래 하나, 꼭 바퀴로 끝나는 노래 하나(시작 바로 앞 친구), 바퀴보다 하나 많은 노래 하나(시작한 친구). 차례는 섞는다
    const [a, b, c] = distinctSizes(rng, 3, 4, 7);
    const twice = () => (rng() < 0.5 ? 1 : 2);
    const list = [item(a, randInt(rng, a + 2, 2 * a - 1), randInt(rng, 0, a - 1), song()), item(b, b * twice(), randInt(rng, 0, b - 1), song()), item(c, c * twice() + 1, randInt(rng, 0, c - 1), song())];
    for (let i = list.length - 1; i > 0; i--) {
      const j = randInt(rng, 0, i);
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  }
  if (mode === 'same') {
    const k = randInt(rng, 9, 14);
    const sizes = distinctSizes(rng, 3, 3, 8).sort((x, y) => x - y);
    const target = randInt(rng, 0, sizes[0] - 1);
    const shared = song();
    return sizes.map((n) => item(n, k, target, shared));
  }
  if (mode === 'longsong') {
    return distinctSizes(rng, 2, 4, 7).map((n) => item(n, randInt(rng, 21, 50), randInt(rng, 0, n - 1), song()));
  }
  // leave: 첫 원은 작게(친구 4~5명, 낱말 2~3개), 둘째 원은 조금 크게(친구 5~7명, 낱말 2~4개)
  const first = randInt(rng, 4, 5);
  const second = randInt(rng, 5, 7);
  return [item(first, randInt(rng, 2, 3), randInt(rng, 0, first - 1), song(), true), item(second, randInt(rng, 2, 4), randInt(rng, 0, second - 1), song(), true)];
}

/** 같은 노래의 원 셋에서 시작이 모두 같으면 쓰지 않는다(원의 크기를 바꾸어 보는 판이다) */
function fits(mode, items) {
  if (items.some((entry, index) => items.findIndex((other) => same(other, entry)) !== index)) return false;
  if (mode === 'same') return new Set(solve({ items }).items.map((answer) => answer.start)).size >= 2;
  return true;
}

/**
 * 판 하나를 낸다.
 * @param {number} level 1~5
 * @param {number} seed 판 번호(1부터)
 * @param {{small?: boolean}} options small: 맨 아래 단계에서 작은 판(친구 4~5명, 낱말 2~3개)을 낸다(수준 맞추기에서 쓴다)
 */
export function generateBoard(level, seed, { small = false } = {}) {
  const rung = rungOf(level);
  if (rung.mode === 'make') throw new Error('직접 만들기 단계는 판을 내지 않아요');
  if (!Number.isInteger(seed) || seed < 1) throw new Error(`판 번호는 1부터예요: ${seed}`);
  const shrink = small && level === LADDER[0].level;
  if (seed === 1 && !shrink) return { level, seed, small: false, board: copyBoard(FIRST[level]) };
  const rng = createRng(seedFrom('rhyme', level, seed, shrink ? 'small' : ''));
  for (;;) {
    const items = makeItems(rung.mode, rng, shrink);
    if (fits(rung.mode, items) && checkBoard({ items }) === null) return { level, seed, small: shrink, board: { items } };
  }
}

/** 다음 판 번호 */
export function nextSeed(level, seed) {
  return seed + 1;
}

/** 한 번 푼 판은 적어 둔다 */
const solved = new Map();
export function solveOnce(board) {
  const key = JSON.stringify(board);
  if (!solved.has(key)) solved.set(key, solve(board));
  return solved.get(key);
}

// ---- 직접 만든 판 ----

/** 직접 고른 원으로 해 볼 판: 원 하나(노래는 낱말 목록의 처음부터) */
export function madeBoard({ n, k, target, leave }) {
  return { items: [item(n, k, target, 0, leave)] };
}

// ---- 더 작은 판 ----

/**
 * 원 하나의 더 작은 꼴들(먼저 쓸 것부터). 모두 규격에 맞고, 친구 수나 낱말 수가 줄었다.
 *   세는 판, 노래가 원보다 길 때: 같은 원에서 바퀴를 덜어 낸 노래(한 바퀴와 남는 낱말, 그다음 남는 낱말만). 시작할 친구가 원래 원과 같다
 *   세는 판: 친구가 하나나 둘 적은 원. 바퀴 수와 남는 낱말 수는 그대로 둔다(남는 낱말이 원보다 많아지면 줄이고, 두 바퀴가 넘는 노래는 한 바퀴만 남긴다)
 *   빼기 판: 친구가 하나 적은 원, 낱말이 하나 적은 노래(2개 이상), 친구가 둘 적은 원
 * 깃발 친구는 그대로 두고, 원이 작아져 없는 친구면 원의 마지막 친구로 한다.
 */
export function smallerItems(origin) {
  const { n, k, target, leave, song } = origin;
  const out = [];
  const add = (size, words) => {
    if (size < MIN_FRIENDS || words < (leave ? 2 : MIN_WORDS) || (size === n && words === k)) return;
    const small = item(size, words, Math.min(target, size - 1), song, leave);
    if (itemOk(small) && size <= n && words <= k && !out.some((other) => same(other, small))) out.push(small);
  };
  if (leave) {
    add(n - 1, k);
    add(n, k - 1);
    add(n - 2, k);
    return out;
  }
  const rest = k % n;
  if (k > 2 * n || (k > n && rest >= 2)) {
    if (k > 2 * n) add(n, n + (rest === 0 ? n : rest));
    if (rest >= 2) add(n, rest);
  }
  // 아주 긴 노래는 친구가 적은 원에서 한 바퀴만 남긴다
  const rounds = k > 2 * n ? 1 : Math.floor(k / n);
  for (const size of [n - 1, n - 2]) add(size, rounds * size + Math.min(rest, size - 1));
  return out;
}

/**
 * 더 작은 판들(같은 종류로 친구가 적거나 노래가 짧은 판). 같은 판에는 늘 같은 판들이 나온다. 모두 되는 판이라 yes만 있다.
 * 원마다 더 작은 꼴을 차례(turn 0, 1)대로 고른다. 앞의 원과 같은 꼴이 되면 그 원의 다음 꼴을 쓴다.
 * 더 작은 꼴이 없는 원은 뺀다. 남는 원이 없으면 더 작은 판이 없다.
 * @param {object} origin { mode, board }
 * @returns {{yes: object[], no: object[]}}
 */
export function smallBoards(origin) {
  const lists = origin.board.items.map(smallerItems);
  const yes = [];
  for (const turn of [0, 1]) {
    const items = [];
    for (const list of lists) {
      const at = Math.min(turn, list.length);
      const fresh = list.slice(at).concat(list.slice(0, at)).find((entry) => !items.some((other) => same(other, entry)));
      if (fresh) items.push(fresh);
    }
    if (items.length === 0) continue;
    const small = { items };
    if (checkBoard(small) !== null) throw new Error('작은 판이 규격에 맞지 않아요');
    if (!yes.some((other) => JSON.stringify(other) === JSON.stringify(small))) yes.push(small);
  }
  return { yes, no: [] };
}

/** 직접 만들기의 판이 규격에 맞는가(친구 수, 낱말 수, 깃발 친구) */
export function makeOk({ n, k, target, leave }) {
  return itemOk(item(n, k, target, 0, leave)) && n <= MAX_FRIENDS && k <= MAX_WORDS;
}
