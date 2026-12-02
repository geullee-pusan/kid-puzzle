// 몇 줄에 몇 개씩의 사다리(단계)와 판 내기, 더 작은 판. 순수 함수만 둔다.
// (단계, 판 번호) → 밭. 같은 번호는 늘 같은 밭이다. 밭의 크기와 나무 수는 시드 난수(rng.js)로 고른다.
//
// 모든 판이 기록 깨기다. 아이가 나무를 다 심었을 때 만든 가장 많은 줄을 판에 남기고, 풀이 프로그램이 모든 경우를 따져 구한
// 가장 많은 줄에 닿으면 끝난다. 안 되는 판은 없다(곧은 줄 하나는 늘 만들 수 있다).
//   1단계 첫 판(1번)은 3×3 밭에 나무 4그루, 한 줄에 3그루다. 가장 많은 줄이 하나라서 세 그루를 한 줄로 세우면 끝난다.
//   3단계(비스듬한 줄)의 밭은 모두 가로, 세로, 45도 줄만으로는 가장 많은 줄이 되지 않는 밭이다(점 사이를 건너뛰는 줄이 꼭 있어야 한다).
import { boardKey, checkBoard, copyBoard, needsSlant, sameBoard, solve } from './orchard.js';
import { createRng, randInt, seedFrom } from './rng.js';

/**
 * 사다리.
 *   tag      'basic'(기본) | 'applied'(응용) | 'challenge'(도전). 난이도를 알려 주는 표시일 뿐이다
 *   mode     'small'(작은 밭) | 'square'(4×4 밭) | 'slant'(비스듬한 줄) | 'four'(한 줄에 네 그루) | 'big'(큰 밭) | 'make'(직접 만든다)
 *   boards   낼 수 있는 밭 [가로, 세로, 나무 수 범위 [적게, 많이]] 목록, per 한 줄에 설 나무 수
 */
export const LADDER = [
  { level: 1, tag: 'basic', mode: 'small', per: 3, boards: [[3, 3, [4, 8]], [4, 3, [5, 9]], [3, 4, [5, 9]]] },
  { level: 2, tag: 'basic', mode: 'square', per: 3, boards: [[4, 4, [6, 11]]] },
  { level: 3, tag: 'applied', mode: 'slant', per: 3, boards: [[5, 3, [8, 11]], [3, 5, [8, 11]], [5, 4, [8, 11]], [4, 5, [8, 11]], [5, 5, [7, 9]]] },
  { level: 4, tag: 'applied', mode: 'four', per: 4, boards: [[4, 4, [7, 13]], [5, 4, [7, 12]], [4, 5, [7, 12]], [5, 5, [8, 12]]] },
  { level: 5, tag: 'challenge', mode: 'big', per: 3, boards: [[5, 5, [10, 13]]] },
  { level: 6, tag: 'challenge', mode: 'make' },
];

/** 판을 내는 맨 위 단계(그 위는 직접 만들기) */
export const TOP_LEVEL = 5;
export const MAKE_LEVEL = 6;

/** 1단계의 첫 판: 3×3 밭에 4그루, 한 줄에 3그루(가장 많은 줄이 하나) */
const FIRST = { w: 3, h: 3, trees: 4, per: 3 };

export function rungOf(level) {
  const rung = LADDER.find((item) => item.level === level);
  if (!rung) throw new Error(`없는 단계예요: ${level}`);
  return rung;
}

export const solveOnce = (board) => solve(board);

/** 그 단계에서 낼 수 있는 밭 모두(차례가 늘 같다) */
export function boardsOfRung(rung) {
  const list = [];
  for (const [w, h, [few, many]] of rung.boards) for (let trees = few; trees <= many; trees++) list.push({ w, h, trees, per: rung.per });
  return list;
}

/** 그 단계의 판 번호로 만드는 밭 */
function boardAt(rung, seed) {
  if (rung.level === 1 && seed === 1) return copyBoard(FIRST);
  const list = boardsOfRung(rung);
  const rng = createRng(seedFrom('orchard', rung.level, seed));
  return copyBoard(list[randInt(rng, 0, list.length - 1)]);
}

/**
 * 판 하나를 낸다.
 * @param {number} level 1~5
 * @param {number} seed 판 번호(1부터)
 * @param {{small?: boolean}} options small: 맨 아래 단계에서 작은 판(첫 판)을 낸다(수준 맞추기에서 쓴다)
 * @returns {{level: number, seed: number, small: boolean, board: object}}
 */
export function generateBoard(level, seed, { small = false } = {}) {
  const rung = rungOf(level);
  if (rung.mode === 'make') throw new Error('직접 만들기 단계는 판을 내지 않아요');
  if (!Number.isInteger(seed) || seed < 1) throw new Error(`판 번호는 1부터예요: ${seed}`);
  const shrink = small && level === LADDER[0].level;
  return { level, seed, small: shrink, board: boardAt(rung, shrink ? 1 : seed) };
}

/** 다음 판 번호. 방금 한 판과 같은 밭이 나오는 번호는 건너뛴다 */
export function nextSeed(level, seed) {
  const rung = rungOf(level);
  if (rung.mode === 'make') return seed + 1;
  const before = boardAt(rung, seed);
  let next = seed + 1;
  while (sameBoard(boardAt(rung, next), before)) next += 1;
  return next;
}

// ---- 더 작은 판 ----

/** 더 작은 밭의 나무 수는 한 줄에 설 수보다 하나는 많다(그보다 적으면 줄 하나로 끝나는 밭뿐이다) */
export const SMALL_EXTRA = 1;

/**
 * 더 작은 밭들. 같은 밭에는 늘 같은 밭들이 나온다. 한 줄에 설 나무 수는 같고, 밭이 작거나 나무가 적다(원래 밭에서 조금 줄인 것부터 둘).
 * 점 사이를 건너뛰는 줄이 꼭 필요한 밭이면 작은 밭도 그런 밭이다. 안 되는 판이 없는 형식이라 no는 늘 비어 있다.
 * @param {object} origin { board }
 * @returns {{yes: object[], no: object[]}}
 */
export function smallBoards(origin) {
  const { board } = origin;
  const { w, h, trees, per } = board;
  const slant = needsSlant(board);
  const found = [];
  for (let sw = w; sw >= 3; sw--) {
    for (let sh = h; sh >= 3; sh--) {
      for (let st = Math.min(trees, sw * sh - 1); st >= per + SMALL_EXTRA; st--) {
        const small = { w: sw, h: sh, trees: st, per };
        if (checkBoard(small) !== null || (sw === w && sh === h && st === trees)) continue;
        found.push({ small, far: w - sw + (h - sh) + (trees - st) });
      }
    }
  }
  // 줄인 만큼이 같으면 밭은 그대로 두고 나무를 줄인 것부터 낸다
  found.sort((a, b) => a.far - b.far || b.small.w * b.small.h - a.small.w * a.small.h || (boardKey(a.small) < boardKey(b.small) ? -1 : 1));
  const yes = [];
  for (const { small } of found) {
    if (yes.length >= 2) break;
    if (slant && !needsSlant(small)) continue;
    yes.push(small);
  }
  return { yes, no: [] };
}

// ---- 직접 만든 판 ----

/** 직접 만든 밭 */
export const madeBoard = (draft) => copyBoard(draft);
