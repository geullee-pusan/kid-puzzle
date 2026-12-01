// 도미노 창문의 사다리(단계)와 판 내기, 더 작은 판. 순수 함수만 둔다.
// (단계, 판 번호) → 판. 같은 번호는 늘 같은 판이다. 도미노와 정한 수는 시드 난수(rng.js)로 고르고, 풀이 프로그램으로 단계의 조건에 맞는 판만 낸다.
//
// 안 되는 판의 까닭은 아이가 볼 수 있다("네 변 모두 더하기"를 켜면 보인다):
//   'over'  변마다 정한 수가 너무 크다. 큰 쪽 점을 모두 모서리에 놓아도 네 변을 더한 수가 모자란다
//   'under' 변마다 정한 수가 너무 작다. 작은 쪽 점을 모두 모서리에 놓아도 네 변을 더한 수가 넘친다
// 그 밖의 까닭(모든 경우를 해 봐야 아는 판)은 사다리에 내지 않는다. 직접 만들기에서만 선생님이 모든 경우를 해 봤다고 말한다.
// 안 되는 판은 2단계와 5단계에서 여섯 판에 둘(판 번호를 6으로 나눈 나머지가 2와 5)이고, 2번 자리는 'over', 5번 자리는 'under'다.
//   2단계에서 처음 만나는 안 되는 판(2번)은 1단계 첫 판과 같은 도미노로 변마다 9를 만드는 판이다(큰 쪽을 모두 모서리에 놓아도 한참 모자란다).
//   안 되는 판의 도미노도 다른 수로는 네 변이 같은 창문을 만들 수 있는 묶음이다(정한 수만 안 된다).
import { SIZES, boardKey, copyBoard, copyPlaced, cornerRange, countOf, emptyPlaced, isDone, sameBoard, solve, trayPips } from './dframe.js';
import { createRng, randInt, seedFrom } from './rng.js';

/**
 * 사다리.
 *   tag    'basic'(기본) | 'applied'(응용) | 'challenge'(도전). 난이도를 알려 주는 표시일 뿐이다
 *   mode   'equal'(창문 만들기: 도미노 몇 장은 미리 놓여 있다) | 'target'(변마다 정한 수) | 'choose'(네 장 고르기: 여섯 장에서 네 장, 정한 수)
 *          | 'record'(가장 큰 창문, 가장 작은 창문: 여섯 장에서 네 장, 기록 깨기) | 'big'(큰 창문: 4×4 창틀에 여섯 장, 5×5 창틀에 여덟 장, 정한 수) | 'make'(직접 만든다)
 *   sizes  창틀의 크기, extra 쟁반에 더 놓는 도미노의 수, mixesNo 안 되는 판이 섞이는가
 */
export const LADDER = [
  { level: 1, tag: 'basic', mode: 'equal', sizes: [3], extra: 0, mixesNo: false },
  { level: 2, tag: 'basic', mode: 'target', sizes: [3], extra: 0, mixesNo: true },
  { level: 3, tag: 'applied', mode: 'choose', sizes: [3], extra: 2, mixesNo: false },
  { level: 4, tag: 'applied', mode: 'record', sizes: [3], extra: 2, mixesNo: false },
  { level: 5, tag: 'challenge', mode: 'big', sizes: [4, 5], extra: 0, mixesNo: true },
  { level: 6, tag: 'challenge', mode: 'make' },
];

/** 판을 내는 맨 위 단계(그 위는 직접 만들기) */
export const TOP_LEVEL = 5;
export const MAKE_LEVEL = 6;

/** 판 하나를 만들려고 다시 골라 보는 횟수의 위 끝. 실제로는 넘지 않는다(테스트로 확인한다) */
const MAX_TRIES = 4000;
/** 안 되는 판에서 정한 수가 모서리로 맞출 수 있는 끝에서 떨어진 만큼(네 변을 더한 수로 1~8). 아주 동떨어진 수는 내지 않는다 */
const GAP = [1, 8];

/** 1단계의 첫 판: 네 장이 다 놓여 있고, 한 장만 뒤집으면 네 변이 모두 6이다(실패할 수 없다) */
const FIRST_TRAY = [
  [1, 2],
  [1, 3],
  [1, 4],
  [2, 3],
];
/** 2단계에서 처음 만나는 안 되는 판: 같은 도미노로 변마다 9 */
const FIRST_NO = { n: 3, tray: FIRST_TRAY, target: 9, goal: 'equal', start: null };

export function rungOf(level) {
  const rung = LADDER.find((item) => item.level === level);
  if (!rung) throw new Error(`없는 단계예요: ${level}`);
  return rung;
}

/** 그 판 번호가 안 되는 판의 자리인가(안 되는 판이 섞이는 단계에서 여섯 판에 둘) */
export const impossibleAt = (rung, seed) => rung.mixesNo === true && [1, 4].includes((seed - 1) % 6);
/** 안 되는 판의 자리에서 바라는 까닭: 2번 자리는 'over', 5번 자리는 'under' */
export const reasonAt = (seed) => ((seed - 1) % 6 === 1 ? 'over' : 'under');

/** 한 번 푼 판은 적어 둔다 */
const solved = new Map();
export function solveOnce(board) {
  const key = boardKey(board);
  if (!solved.has(key)) solved.set(key, solve(board));
  return solved.get(key);
}

// ---- 판 만들기 ----

/** 0~top 점 도미노 모두 */
export function dominoesUpTo(top) {
  const list = [];
  for (let a = 0; a <= top; a++) for (let b = a; b <= top; b++) list.push([a, b]);
  return list;
}

/** 서로 다른 도미노 count장(고른 차례대로) */
function pickDominoes(rng, count, top) {
  const pool = dominoesUpTo(top);
  const out = [];
  while (out.length < count) out.push(pool.splice(randInt(rng, 0, pool.length - 1), 1)[0]);
  return out;
}

/** 판 하나를 고를 때까지 다시 뽑는다 */
function draw(make, fits, what) {
  for (let attempt = 0; attempt < MAX_TRIES; attempt++) {
    const board = make();
    if (board && fits(board)) return board;
  }
  throw new Error(`판을 만들지 못했어요: ${what}`);
}

/** 쟁반의 도미노를 모두 쓰는 판에서, 정한 수가 모서리로 맞출 수 있는 끝에서 떨어진 만큼(네 변을 더한 수로). 맞출 수 있으면 0 */
export function gapOf(board) {
  const need = 4 * board.target - trayPips(board);
  const { low, high } = cornerRange(board);
  if (need > high) return need - high;
  if (need < low) return low - need;
  return 0;
}

/** 정한 수가 안 되는 까닭이 바라는 것이고 너무 동떨어지지 않은 판 */
const visibleNo = (board, why) => {
  const found = solveOnce(board);
  return !found.possible && found.reason === why && gapOf(board) >= GAP[0] && gapOf(board) <= GAP[1];
};

/** 정한 수 없이 네 변이 같은 창문을 만들 수 있는 도미노 묶음 */
const equalOk = (n, tray) => solveOnce({ n, tray, target: null, goal: 'equal', start: null }).sums;

/** 네 장 고르기: 정한 수로 되는 네 장 묶음의 수 */
export function chooseCount(board) {
  const { tray } = board;
  let count = 0;
  for (let a = 0; a < tray.length; a++)
    for (let b = a + 1; b < tray.length; b++)
      for (let c = b + 1; c < tray.length; c++)
        for (let d = c + 1; d < tray.length; d++) {
          const four = [tray[a], tray[b], tray[c], tray[d]];
          if (solveOnce({ n: board.n, tray: four, target: board.target, goal: 'equal', start: null }).possible) count += 1;
        }
  return count;
}

/** 미리 놓아 둔 모습: 한 가지 방법에서 고른 자리만 남긴다 */
function partOf(rng, example, keep) {
  const placed = example.map(() => null);
  const slots = example.map((_, slot) => slot);
  for (let i = 0; i < keep; i++) {
    const slot = slots.splice(randInt(rng, 0, slots.length - 1), 1)[0];
    placed[slot] = [example[slot][0], example[slot][1]];
  }
  return placed;
}

/** 1단계의 첫 판: 한 가지 방법에서 0번 자리만 뒤집어 둔다 */
function firstBoard() {
  const board = { n: 3, tray: FIRST_TRAY.map((domino) => [...domino]), target: null, goal: 'equal', start: null };
  const found = solveOnce(board);
  const start = copyPlaced(found.examples[found.sums[0]]);
  start[0][1] = 1 - start[0][1];
  return { ...board, start };
}

/** 그 단계의 판 번호로 만드는 판 */
function boardAt(rung, seed) {
  if (rung.level === 1 && seed === 1) return firstBoard();
  if (rung.level === 2 && seed === 2) return copyBoard(FIRST_NO);
  const rng = createRng(seedFrom('dframe', rung.level, seed));
  const no = impossibleAt(rung, seed);
  switch (rung.mode) {
    case 'equal': {
      // 미리 놓아 두는 장수: 셋째 판마다 한 장, 나머지는 두 장
      const keep = seed % 3 === 0 ? 1 : 2;
      return draw(
        () => {
          const tray = pickDominoes(rng, 4, 6);
          const sums = equalOk(3, tray);
          if (sums.length === 0) return null;
          const example = solveOnce({ n: 3, tray, target: null, goal: 'equal', start: null }).examples[sums[0]];
          return { n: 3, tray, target: null, goal: 'equal', start: partOf(rng, example, keep) };
        },
        () => true,
        'equal',
      );
    }
    case 'target':
    case 'big': {
      const n = rung.sizes[rung.mode === 'big' ? (seed + 1) % 2 : 0];
      const why = no ? reasonAt(seed) : null;
      return draw(
        () => {
          const tray = pickDominoes(rng, countOf(n), 6);
          const sums = equalOk(n, tray);
          if (sums.length === 0) return null;
          if (!no) return { n, tray, target: sums[randInt(rng, 0, sums.length - 1)], goal: 'equal', start: null };
          // 안 되는 판: 되는 수 가운데 가장 큰 것보다 크거나(over) 가장 작은 것보다 작은(under) 수
          const target = why === 'over' ? sums.at(-1) + randInt(rng, 1, 2) : sums[0] - randInt(rng, 1, 2);
          return target >= 0 ? { n, tray, target, goal: 'equal', start: null } : null;
        },
        (board) => (no ? visibleNo(board, why) : solveOnce(board).possible),
        `${rung.mode}:${why}`,
      );
    }
    case 'choose':
      // 여섯 장에서 네 장. 정한 수로 되는 네 장 묶음이 하나뿐이다(고르는 것이 일이다)
      return draw(
        () => {
          const tray = pickDominoes(rng, 6, 6);
          const sums = solveOnce({ n: 3, tray, target: null, goal: 'equal', start: null }).sums;
          if (sums.length === 0) return null;
          return { n: 3, tray, target: sums[randInt(rng, 0, sums.length - 1)], goal: 'equal', start: null };
        },
        (board) => chooseCount(board) === 1,
        'choose',
      );
    case 'record': {
      // 홀수 번 판은 가장 큰 창문, 짝 번 판은 가장 작은 창문. 네 변이 같은 합이 세 가지 넘게 있는 여섯 장
      const goal = seed % 2 === 1 ? 'max' : 'min';
      return draw(
        () => ({ n: 3, tray: pickDominoes(rng, 6, 6), target: null, goal, start: null }),
        (board) => solveOnce(board).sums.length >= 3,
        'record',
      );
    }
    default:
      throw new Error(`판을 내지 않는 단계예요: ${rung.level}`);
  }
}

/**
 * 판 하나를 낸다.
 * @param {number} level 1~5
 * @param {number} seed 판 번호(1부터)
 * @param {{small?: boolean}} options small: 맨 아래 단계에서 작은 판(실패할 수 없는 1번 판)을 낸다(수준 맞추기에서 쓴다)
 * @returns {{level: number, seed: number, small: boolean, board: object}}
 */
export function generateBoard(level, seed, { small = false } = {}) {
  const rung = rungOf(level);
  if (rung.mode === 'make') throw new Error('직접 만들기 단계는 판을 내지 않아요');
  if (!Number.isInteger(seed) || seed < 1) throw new Error(`판 번호는 1부터예요: ${seed}`);
  const shrink = small && level === LADDER[0].level;
  return { level, seed, small: shrink, board: boardAt(rung, shrink ? 1 : seed) };
}

/** 다음 판 번호. 방금 한 판과 같은 판이 나오는 번호는 건너뛴다 */
export function nextSeed(level, seed) {
  const rung = rungOf(level);
  if (rung.mode === 'make') return seed + 1;
  const before = boardAt(rung, seed);
  let next = seed + 1;
  while (sameBoard(boardAt(rung, next), before)) next += 1;
  return next;
}

/** 미리 놓아 둔 모습(없으면 빈 창틀) */
export const startOf = (board) => (board.start ? copyPlaced(board.start) : emptyPlaced(board));

// ---- 더 작은 판 ----

/**
 * 더 작은 판들. 같은 판에는 늘 같은 판들이 나온다.
 *   3×3 창틀에 네 장(창문 만들기, 정한 수, 직접 만든 판): 점이 0~4인 도미노로 만든 같은 종류의 판(미리 놓은 판은 한 장 더 놓아 둔다)
 *   네 장 고르기, 가장 큰·작은 창문: 다섯 장에서 네 장
 *   큰 창문: 창틀이 한 칸 작은 판(5×5 → 4×4, 4×4 → 3×3), 정한 수가 있는 같은 종류의 판
 *   직접 만든 큰 창틀: 한 칸 작은 창틀
 *   yes: 되는 판, no: 원래 판이 안 되는 판이면 같은 까닭(over, under)의 안 되는 판. 원래 판이 되는 판이면 no는 비어 있다.
 * @param {object} origin { mode, board }
 * @returns {{yes: object[], no: object[]}}
 */
export function smallBoards(origin) {
  const { board } = origin;
  const from = solveOnce(board);
  const rng = createRng(seedFrom('dframe-small', boardKey(board)));
  const yes = [];
  const no = [];
  const seen = new Set([boardKey(board)]);
  const k = countOf(board.n);
  const extra = board.tray.length - k;
  const smallN = board.n > 3 ? board.n - 1 : 3;
  const top = board.n > 3 ? 6 : 4;
  const hasTarget = board.target !== null;
  for (let attempt = 0; attempt < 600 && (yes.length < 2 || (!from.possible && no.length < 2)); attempt++) {
    let small;
    if (board.n === 3 && extra > 0) {
      // 다섯 장에서 네 장
      const tray = pickDominoes(rng, 5, 6);
      const sums = solveOnce({ n: 3, tray, target: null, goal: 'equal', start: null }).sums;
      if (sums.length === 0) continue;
      if (board.goal === 'equal') small = { n: 3, tray, target: hasTarget ? sums[randInt(rng, 0, sums.length - 1)] : null, goal: 'equal', start: null };
      else if (sums.length >= 2) small = { n: 3, tray, target: null, goal: board.goal, start: null };
      else continue;
    } else {
      const n = smallN;
      const tray = pickDominoes(rng, countOf(n), top);
      const sums = equalOk(n, tray);
      if (sums.length === 0) continue;
      let target = null;
      if (hasTarget) {
        const want = yes.length < 2 ? 'yes' : 'no';
        if (want === 'yes' || from.possible) target = sums[randInt(rng, 0, sums.length - 1)];
        else target = from.reason === 'over' ? sums.at(-1) + randInt(rng, 1, 2) : sums[0] - randInt(rng, 1, 2);
        if (target < 0) continue;
      }
      small = { n, tray, target, goal: 'equal', start: null };
      // 미리 놓아 둔 판에서 왔으면 한 장 더(원래 판보다 하나 더) 놓아 둔다
      if (board.start && board.start.some((item) => item !== null) && n === 3) {
        const keep = Math.min(3, board.start.filter((item) => item !== null).length + 1);
        const found = solveOnce({ ...small, start: null });
        small.start = partOf(rng, found.examples[found.sums[0]], keep);
      }
    }
    const key = boardKey(small);
    if (seen.has(key)) continue;
    if (small.start && isDone(small, small.start)) continue;
    const found = solveOnce(small);
    if (found.possible) {
      if (yes.length >= 2) continue;
      yes.push(small);
    } else {
      if (from.possible || no.length >= 2 || found.reason !== from.reason || !['over', 'under'].includes(found.reason)) continue;
      if (gapOf(small) > GAP[1]) continue;
      no.push(small);
    }
    seen.add(key);
  }
  return { yes, no };
}

// ---- 직접 만든 판 ----

/** 직접 만든 판: 창틀의 크기와 고른 도미노 { n, picks }(정한 수 없이 네 변을 같게) */
export const madeBoard = (draft) => ({ n: draft.n, tray: draft.picks.map((domino) => [...domino]), target: null, goal: 'equal', start: null });

export { SIZES };
