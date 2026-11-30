// 직선으로 피자 자르기의 사다리(단계)와 판 내기, 더 작은 판. 순수 함수만 둔다.
// (단계, 판 번호) → 판. 같은 번호는 늘 같은 판이다. 단계마다 정해 둔 판을 차례로 돈다(풀이 프로그램이 확인한 판만 둔다). 모두 되는 판이다.
//
//   1단계 가장 많이 자르기(기본): 2번이나 3번 잘라서 조각을 가장 많이(기록 깨기). 첫 판은 2번. 선생님이 한 번 먼저 자른 판도 있다
//   2단계 표 만들기(기본): 1번부터 5번까지 차례로 가장 많이 잘라 표를 채운다. 두 줄은 자르기 전에 짐작한다(3번과 5번, 또는 4번과 5번)
//   3단계 몇 조각일까요?(응용): 그어 둔 선(3~5개)과 만나는 점을 보고 조각의 수를 자물쇠에 넣는다. 셋에 하나쯤은 세 선이 한 점에서 만나는 판이다
//   4단계 꼭 맞게 자르기(응용): k번 잘라서 꼭 n조각(3번에 4~6조각, 4번에 7~10조각, 5번에 13조각). 가장 많은 조각은 묻지 않는다
//   5단계 여섯 번 자르기(도전): 6번 잘라서 조각을 가장 많이(기록 깨기. 22조각). 선생님이 지름을 하나나 둘 먼저 자른 판도 있다
import { MAX_CUTS, checkBoard, copyBoard, exampleOf, extendMost, mostOf, readCuts, solve } from './pizza.js';

/**
 * 사다리.
 *   tag   'basic'(기본) | 'applied'(응용) | 'challenge'(도전). 난이도를 알려 주는 표시일 뿐이다
 *   mode  'most' | 'table' | 'count' | 'exact' | 'six' | 'make'
 *   kinds 그 단계에서 나오는 판의 종류(더 작은 판도 같은 종류다)
 */
export const LADDER = [
  { level: 1, tag: 'basic', mode: 'most', kinds: ['most'] },
  { level: 2, tag: 'basic', mode: 'table', kinds: ['table'] },
  { level: 3, tag: 'applied', mode: 'count', kinds: ['count'] },
  { level: 4, tag: 'applied', mode: 'exact', kinds: ['exact'] },
  { level: 5, tag: 'challenge', mode: 'six', kinds: ['most'] },
  { level: 6, tag: 'challenge', mode: 'make', kinds: ['exact'] },
];

/** 판을 내는 맨 위 단계(그 위는 직접 만들기) */
export const TOP_LEVEL = 5;
export const MAKE_LEVEL = 6;

/** 기록 깨기 판(가장 많이 자르기)의 단계 */
export const recordMode = (mode) => mode === 'most' || mode === 'six';

const most = (cuts, given = '') => ({ kind: 'most', cuts, given: readCuts(given) });
const exact = (cuts, target) => ({ kind: 'exact', cuts, target, example: exampleOf(cuts, target) });

/** 단계마다 정해 둔 판(차례로 돈다) */
export const BOARDS = {
  1: [most(2), most(3), most(3, '0-8'), most(2, '2-13'), most(3, '1-6')],
  2: [
    { kind: 'table', rows: [1, 2, 3, 4, 5], guesses: [3, 5] },
    { kind: 'table', rows: [1, 2, 3, 4, 5], guesses: [4, 5] },
  ],
  // 그어 둔 선: 서로 다 만나는 세 선(7조각), 가운데에서 만나는 지름 셋(6조각), 네 선(9조각), 가운데가 아닌 곳에서 한 점에 모이는 세 선(6조각),
  // 테두리에서 만나는 두 선이 있는 네 선(9조각), 세 선이 한 점에 모이는 네 선(8조각), 다섯 선(11조각), 세 선이 한 점에 모이는 다섯 선(11조각)
  3: ['2-12 1-9 8-14', '0-8 3-11 6-14', '4-9 0-6 7-13 2-11', '4-13 3-12 0-8', '3-9 9-15 7-13 5-14', '4-10 1-7 0-9 8-13', '2-9 3-13 4-12 6-10 0-11', '4-13 2-6 7-11 0-8 3-12'].map((text) => ({
    kind: 'count',
    given: readCuts(text),
  })),
  4: [exact(3, 6), exact(3, 5), exact(4, 8), exact(3, 4), exact(4, 10), exact(4, 7), exact(5, 13), exact(4, 9)],
  5: [most(6), most(6, '0-8'), most(6, '0-8 4-12'), most(6, '2-9 5-13')],
};

export function rungOf(level) {
  const rung = LADDER.find((item) => item.level === level);
  if (!rung) throw new Error(`없는 단계예요: ${level}`);
  return rung;
}

/** 그 단계의 판 번호로 만드는 판 */
function boardAt(level, seed) {
  const list = BOARDS[level];
  return copyBoard(list[(seed - 1) % list.length]);
}

/**
 * 판 하나를 낸다.
 * @param {number} level 1~5
 * @param {number} seed 판 번호(1부터)
 * @param {{small?: boolean}} options small: 맨 아래 단계에서 작은 판(1번 판)을 낸다(수준 맞추기에서 쓴다)
 * @returns {{level: number, seed: number, small: boolean, board: object}}
 */
export function generateBoard(level, seed, { small = false } = {}) {
  const rung = rungOf(level);
  if (rung.mode === 'make') throw new Error('직접 만들기 단계는 판을 내지 않아요');
  if (!Number.isInteger(seed) || seed < 1) throw new Error(`판 번호는 1부터예요: ${seed}`);
  const shrink = small && level === LADDER[0].level;
  return { level, seed, small: shrink, board: boardAt(level, shrink ? 1 : seed) };
}

/** 다음 판 번호(정해 둔 판을 차례로 돈다. 이웃한 판은 늘 다르다) */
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

/** 직접 그은 선으로 해 볼 판: 같은 횟수로 꼭 같은 조각 수를 만드는 판(아이가 그은 것이 한 가지 방법이다) */
export function madeBoard(cuts, pieces) {
  return { kind: 'exact', cuts: cuts.length, target: pieces, example: cuts.map((cut) => cut.slice()) };
}

// ---- 더 작은 판 ----

/**
 * 더 작은 판들(같은 종류로 자르는 횟수가 적은 판). 같은 판에는 늘 같은 판들이 나온다. 모두 되는 판이라 yes만 있다.
 *   가장 많이 자르기: 한 번 적게, 두 번 적게(2번까지). 미리 자른 선은 그대로 마저 자를 수 있으면 두고, 아니면 뺀다
 *   표 만들기: 마지막 줄을 뺀 표(짐작은 남은 줄 가운데 마지막 줄), 두 줄을 뺀 표(3줄까지)
 *   몇 조각일까요?: 그어 둔 선에서 마지막 선을 뺀 판, 두 개를 뺀 판(선 2개까지)
 *   꼭 맞게 자르기: 한 번 적게, 두 번 적게(2번까지). 가장 많은 조각보다 모자란 수를 될 수 있는 대로 같게 한다
 * @param {object} origin { mode, board }
 * @returns {{yes: object[], no: object[]}}
 */
export function smallBoards(origin) {
  const { board } = origin;
  const yes = [];
  if (board.kind === 'most') {
    for (const cuts of [board.cuts - 1, board.cuts - 2]) {
      if (cuts < 2) continue;
      const given = board.given.length < cuts && extendMost(board.given, cuts) ? board.given : [];
      yes.push({ kind: 'most', cuts, given: given.map((cut) => cut.slice()) });
    }
  } else if (board.kind === 'table') {
    for (const drop of [1, 2]) {
      const rows = board.rows.slice(0, board.rows.length - drop);
      if (rows.length < 3) continue;
      const last = rows.at(-1);
      const guesses = board.guesses.filter((k) => rows.includes(k));
      yes.push({ kind: 'table', rows, guesses: guesses.includes(last) ? guesses : [...guesses, last] });
    }
  } else if (board.kind === 'count') {
    for (const drop of [1, 2]) {
      const given = board.given.slice(0, board.given.length - drop);
      if (given.length >= 2) yes.push({ kind: 'count', given: given.map((cut) => cut.slice()) });
    }
  } else {
    const short = mostOf(board.cuts) - board.target;
    for (const cuts of [board.cuts - 1, board.cuts - 2]) {
      if (cuts < 2) continue;
      const target = Math.max(cuts + 1, mostOf(cuts) - short);
      yes.push({ kind: 'exact', cuts, target, example: exampleOf(cuts, target) });
    }
  }
  for (const item of yes) if (checkBoard(item) !== null) throw new Error('작은 판이 규격에 맞지 않아요');
  return { yes: yes.slice(0, 2), no: [] };
}

/** 직접 만들기에서 자를 수 있는 횟수의 위 끝 */
export const MAKE_CUTS = MAX_CUTS;
