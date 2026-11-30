// 기차 비켜 가기의 사다리(단계)와 판 내기, 더 작은 판. 순수 함수만 둔다.
// (단계, 판 번호) → 판. 같은 번호는 늘 같은 판이다. 단계마다 정해 둔 판의 목록을 차례로 돌며 낸다(판 번호 1이 목록의 첫 판).
// 목록의 판은 모두 풀이 프로그램(src/core/train.js)이 되는 판이라고 확인한 판이다. 가장 적은 횟수와 모습의 수는 테스트가 다른 방법으로 다시 구한다.
// 사다리에는 안 되는 판이 없다(안 되는 판은 직접 만들기에서만 나온다. 선생님이 모든 경우를 해 보고 말한다).
import { boardFrom, carsOf, checkBoard, copyBoard, passBoard, sameBoard, solve, twoTrains } from './train.js';

/**
 * 사다리.
 *   tag   'basic'(기본) | 'applied'(응용) | 'challenge'(도전). 난이도를 알려 주는 표시일 뿐이다
 *   mode  'shunt'(곁길 써 보기: 기관차 하나로 칸을 옮긴다) | 'give'(곁길로 비켜 주기: 한쪽이 곁길에 다 들어간다)
 *         | 'parts'(긴 기차 나눠 보내기: 칸이 달린 기차가 곁길보다 길다) | 'both'(칸이 달린 두 기차)
 *         | 'fewest'(가장 적게 비켜 가기, 기록 깨기) | 'make'(직접 만든다)
 *   record  true면 끝 자리에 닿아도 가장 적은 횟수가 아니면 끝나지 않고 "더 적게 움직일 수 있을까요?"를 묻는다(기록 깨기)
 */
export const LADDER = [
  { level: 1, tag: 'basic', mode: 'shunt' },
  { level: 2, tag: 'basic', mode: 'give' },
  { level: 3, tag: 'applied', mode: 'parts' },
  { level: 4, tag: 'applied', mode: 'both' },
  { level: 5, tag: 'challenge', mode: 'fewest', record: true },
  { level: 6, tag: 'challenge', mode: 'make' },
];

/** 판을 내는 맨 위 단계(그 위는 직접 만들기) */
export const TOP_LEVEL = 5;
export const MAKE_LEVEL = 6;

/** 가장 적게 움직이는 판인가(끝 자리에 닿아도 가장 적은 횟수가 아니면 더 적게 해 볼지 묻는다). 직접 만든 판도 그렇다 */
export const recordMode = (mode) => mode === 'fewest' || mode === 'made';

const shunt = (start, goal, at) => boardFrom({ start, goal, at });

/**
 * 단계마다 정해 둔 판(차례대로 낸다). 괄호 안은 풀이 프로그램이 구한 가장 적은 횟수.
 *   1단계: 기관차 하나로 칸을 곁길에 넣거나 꺼낸다(2~4번)
 *   2단계: 두 기관차, 또는 칸 하나가 달린 기차와 기관차. 짧은 쪽이 곁길에 다 들어간다(모두 4번)
 *   3단계: 칸 둘이 달린 기차와 기관차. 곁길에는 두 칸만 들어가서 기차를 나눠 보내야 한다(10~12번)
 *   4단계: 칸이 하나씩 달린 두 기차(10~14번)
 *   5단계: 가장 적게 비켜 가기(13~18번)와 기관차 하나로 두 칸의 차례 바꾸기(8번)
 */
const BOARDS = {
  1: [
    shunt('O1..|.', 'O...|1', 2), // 칸을 곁길에 넣고 돌아오기(2)
    shunt('O12...|..', 'O.....|12', 3), // 두 칸을 곁길에 넣기(2)
    shunt('O12...|.', 'O.1...|2', 3), // 한 칸만 곁길에 두기(3)
    shunt('O...|1', 'O..1|.', 2), // 곁길의 칸 꺼내 오기(4)
    shunt('.O1..|.', '.O...|1', 2), // 칸을 곁길에 넣고 제자리로(3)
    shunt('O1.2..|.', 'O....2|1', 3), // 떨어진 칸 둘(4)
  ],
  2: [
    passBoard({ left: 0, right: 0, main: 5, at: 2, spur: 1 }), // 기관차 둘(4)
    passBoard({ left: 1, right: 0, main: 6, at: 3, spur: 1 }), // 칸 하나가 달린 기차와 기관차(4)
    passBoard({ left: 0, right: 0, main: 6, at: 3, spur: 2 }),
    passBoard({ left: 0, right: 1, main: 6, at: 3, spur: 1 }),
    passBoard({ left: 0, right: 0, main: 6, at: 2, spur: 1 }),
    passBoard({ left: 2, right: 0, main: 7, at: 4, spur: 3 }), // 칸 둘이 달린 기차가 곁길에 다 들어간다(4)
  ],
  3: [
    passBoard({ left: 2, right: 0, main: 7, at: 4, spur: 2, leftBack: true }), // (10)
    passBoard({ left: 0, right: 2, main: 7, at: 4, spur: 2 }), // (10)
    passBoard({ left: 2, right: 0, main: 6, at: 3, spur: 2, leftBack: true }), // (12)
    passBoard({ left: 2, right: 0, main: 8, at: 5, spur: 2, leftBack: true }), // (10)
    passBoard({ left: 0, right: 2, main: 6, at: 3, spur: 2 }), // (12)
    passBoard({ left: 0, right: 2, main: 8, at: 5, spur: 2 }), // (10)
  ],
  4: [
    passBoard({ left: 1, right: 1, main: 8, at: 4, spur: 1 }), // 곁길에 한 칸만 들어간다(10)
    passBoard({ left: 1, right: 1, main: 8, at: 4, spur: 1, leftBack: true }), // (10)
    passBoard({ left: 1, right: 1, main: 6, at: 3, spur: 2 }), // (14)
    passBoard({ left: 1, right: 1, main: 8, at: 4, spur: 1, leftBack: true, rightBack: true }), // (10)
    passBoard({ left: 1, right: 1, main: 6, at: 3, spur: 2, leftBack: true }), // (14)
    passBoard({ left: 1, right: 1, main: 7, at: 3, spur: 2 }), // (14)
  ],
  5: [
    passBoard({ left: 2, right: 0, main: 6, at: 3, spur: 2 }), // (13)
    shunt('O12...|.', 'O21...|.', 3), // 두 칸의 차례 바꾸기(8)
    passBoard({ left: 1, right: 1, main: 8, at: 4, spur: 1, rightBack: true }), // (16)
    passBoard({ left: 2, right: 0, main: 7, at: 4, spur: 2 }), // (13)
    passBoard({ left: 1, right: 1, main: 6, at: 3, spur: 2, rightBack: true }), // (18)
    passBoard({ left: 1, right: 1, main: 6, at: 3, spur: 3, rightBack: true }), // (16)
  ],
};

/** 1단계에서 "작은 판부터"일 때의 판(수준 맞추기에서 쓴다): 칸 하나를 곁길에 넣고 돌아오기 */
const SMALL_BOARD = shunt('O1..|.', 'O...|1', 2);

export function rungOf(level) {
  const rung = LADDER.find((item) => item.level === level);
  if (!rung) throw new Error(`없는 단계예요: ${level}`);
  return rung;
}

/** 그 단계의 정해 둔 판 목록 */
export const boardsOf = (level) => (BOARDS[level] ?? []).map(copyBoard);

function boardAt(level, seed) {
  const list = BOARDS[level];
  return copyBoard(list[(seed - 1) % list.length]);
}

/** 한 번 푼 판은 적어 둔다(같은 판을 여러 번 열어도 다시 풀지 않게) */
const memo = new Map();
export function solveOnce(board) {
  const key = JSON.stringify(copyBoard(board));
  if (!memo.has(key)) memo.set(key, solve(board));
  return memo.get(key);
}

/**
 * 판 하나를 낸다.
 * @param {number} level 1~5
 * @param {number} seed 판 번호(1부터)
 * @param {{small?: boolean}} options small: 맨 아래 단계에서 작은 판을 낸다(수준 맞추기에서 쓴다)
 * @returns {{level: number, seed: number, small: boolean, board: object, solution: object}}
 */
export function generateBoard(level, seed, { small = false } = {}) {
  const rung = rungOf(level);
  if (rung.mode === 'make') throw new Error('직접 만들기 단계는 판을 내지 않아요');
  if (!Number.isInteger(seed) || seed < 1) throw new Error(`판 번호는 1부터예요: ${seed}`);
  const shrink = small && level === LADDER[0].level;
  const board = shrink ? copyBoard(SMALL_BOARD) : boardAt(level, seed);
  const { possible, fewest } = solveOnce(board);
  return { level, seed, small: shrink, board, solution: { possible, fewest } };
}

/** 다음 판 번호. 방금 한 판과 같은 판이 나오는 번호는 건너뛴다 */
export function nextSeed(level, seed) {
  const rung = rungOf(level);
  if (rung.mode === 'make') return seed + 1;
  const before = boardAt(level, seed);
  let next = seed + 1;
  while (sameBoard(boardAt(level, next), before)) next += 1;
  return next;
}

/**
 * 두 기차가 비켜 가는 판이면 그 판을 만든 값(src/core/train.js의 passBoard에 넣는 값). 아니면 null.
 */
export function passSpecOf(board) {
  if (!board || checkBoard(board) !== null || !twoTrains(board)) return null;
  const leftCars = carsOf(board, 0);
  const rightCars = carsOf(board, 1);
  for (const leftBack of leftCars > 0 ? [false, true] : [false]) {
    for (const rightBack of rightCars > 0 ? [false, true] : [false]) {
      const spec = { left: leftCars, right: rightCars, main: board.main, at: board.at, spur: board.spur, leftBack, rightBack };
      const made = passBoard(spec);
      if (made && sameBoard(made, board)) return spec;
    }
  }
  return null;
}

/** 칸 하나(그 기차에서 번호가 가장 큰 칸)를 뺀 판. 기관차 하나로 옮기는 판에 쓴다 */
function withoutCar(board, train) {
  const cars = board.units.map((unit, index) => ({ unit, index })).filter(({ unit }) => unit.train === train && unit.kind === 'car');
  if (cars.length === 0) return null;
  const drop = cars.reduce((best, item) => (item.unit.no > best.unit.no ? item : best)).index;
  const keep = (list) => list.filter((_, index) => index !== drop);
  const small = { ...copyBoard(board), units: keep(board.units), start: keep(board.start), goal: keep(board.goal) };
  return checkBoard(small) === null ? small : null;
}

/**
 * 더 작은 판들: 같은 종류(두 기차가 비켜 가는 판은 비켜 가는 판, 기관차 하나로 옮기는 판은 그런 판)로 칸이 하나 적은 판.
 * 되는 판이고 가장 적은 횟수가 원래 판보다 많지 않은 판만, 가장 적은 횟수가 적은 판부터 둘까지 낸다. 같은 판에는 늘 같은 판들이 나온다.
 *   비켜 가는 판: 칸이 있는 기차에서 칸 하나를 빼고 큰길을 한 칸 줄인다(갈림목은 남은 칸과 같은 자리쯤). 그렇게 해서 안 되면 큰길을 그대로 둔다.
 *   기관차 하나로 옮기는 판: 번호가 가장 큰 칸을 뺀다.
 * 기관차만 있는 판(칸이 없는 판)에는 더 작은 판이 없다.
 * @param {{mode: string, board: object}} origin
 * @returns {object[]}
 */
export function smallBoards(origin) {
  const { board } = origin;
  if (!board || checkBoard(board) !== null) return [];
  const top = solveOnce(board);
  const limit = top.possible ? top.fewest : Infinity;
  const fits = (small) => {
    if (!small) return false;
    const result = solveOnce(small);
    return result.possible && result.fewest >= 1 && result.fewest <= limit;
  };
  const list = [];
  const add = (small) => {
    if (fits(small) && !list.some((item) => sameBoard(item, small)) && !sameBoard(small, board)) list.push(small);
  };
  const spec = passSpecOf(board);
  if (spec) {
    for (const train of [0, 1]) {
      const key = train === 0 ? 'left' : 'right';
      if (spec[key] === 0) continue;
      const fewer = { ...spec, [key]: spec[key] - 1 };
      // 왼쪽 기차가 짧아지면 갈림목도 한 칸 왼쪽으로 온다
      const shifted = train === 0 ? spec.at - 1 : spec.at;
      const tries = [
        { ...fewer, main: spec.main - 1, at: shifted },
        { ...fewer, main: spec.main - 1, at: spec.at },
        { ...fewer, main: spec.main, at: spec.at },
      ];
      for (const item of tries) {
        if (item.at < 1 || item.at > item.main - 2) continue;
        const small = passBoard(item);
        if (fits(small)) {
          add(small);
          break;
        }
      }
    }
  } else if (!twoTrains(board)) {
    for (const train of [0, 1]) add(withoutCar(board, train));
  }
  // 가장 적은 횟수가 적은 판부터(같으면 찾은 차례대로)
  return list
    .map((small, index) => ({ small, index, fewest: solveOnce(small).fewest }))
    .sort((a, b) => a.fewest - b.fewest || a.index - b.index)
    .slice(0, 2)
    .map((item) => item.small);
}
