// 판 속 정사각형 세기의 사다리(단계)와 판 내기, 더 작은 판. 순수 함수만 둔다.
// (단계, 판 번호) → 판. 같은 번호는 늘 같은 판이다. 단계마다 판이 몇 가지뿐이라 정해 둔 차례대로 돌아가며 낸다(난수를 쓰지 않는다).
//
// 1단계 모두 찾기(기본): 2×2, 3×3 금 판의 정사각형을 모두 찾는다(5개, 14개).
// 2단계 짐작하고 찾기(기본): 4×4 금 판. 먼저 모두 몇 개일지 짐작을 적고(맞다 다르다 하지 않는다) 모두 찾는다(30개).
// 3단계 큰 판 맞히기(응용): 5×5, 6×6 금 판. 다 찾지 않고 모두 몇 개인지를 자물쇠에 넣는다(55개, 91개). 판에서 찾아 보아도 되고 "한 크기씩 밀어 보기"를 켤 수 있다.
// 4단계 직사각형 판(응용): 3×2, 4×3, 5×2, 5×3 금 판의 정사각형을 모두 찾는다(8, 20, 14, 26개).
// 5단계 비스듬한 정사각형(도전): 점이 3×3, 4×4인 점 판. 먼저 짐작을 적고, 비스듬한 것까지 모두 찾는다(6개, 20개).
//   반듯한 것만 세면 5개, 14개라서 금 판의 수와 같다. 비스듬한 것이 1개, 6개 더 있다(풀이 프로그램과 테스트가 확인한다).
// 6단계 직접 만들기: 금 판이나 점 판의 크기를 정하고 칸(점)을 빼면 선생님이 모양마다 센다.
// 안 되는 판이 없다(어느 판이든 정사각형이 하나 이상 있다).
import { checkBoard, copyBoard, makeBoard, sameBoard, solve } from './squares.js';

/**
 * 사다리.
 *   tag     'basic'(기본) | 'applied'(응용) | 'challenge'(도전). 난이도를 알려 주는 표시일 뿐이다
 *   mode    'find'(모두 찾기) | 'guess'(짐작하고 찾기) | 'lock'(큰 판 맞히기) | 'rect'(직사각형 판) | 'tilt'(비스듬한 정사각형) | 'make'(직접 만든다)
 *   boards  판의 차례([종류, 가로 칸 수, 세로 칸 수]). 판 번호가 달라지면 차례로 돈다
 */
export const LADDER = [
  { level: 1, tag: 'basic', mode: 'find', boards: [['grid', 2, 2], ['grid', 3, 3]] },
  { level: 2, tag: 'basic', mode: 'guess', boards: [['grid', 4, 4]] },
  { level: 3, tag: 'applied', mode: 'lock', boards: [['grid', 5, 5], ['grid', 6, 6]] },
  { level: 4, tag: 'applied', mode: 'rect', boards: [['grid', 3, 2], ['grid', 4, 3], ['grid', 5, 2], ['grid', 5, 3]] },
  { level: 5, tag: 'challenge', mode: 'tilt', boards: [['dots', 2, 2], ['dots', 3, 3]] },
  { level: 6, tag: 'challenge', mode: 'make' },
];

/** 판을 내는 맨 위 단계(그 위는 직접 만들기) */
export const TOP_LEVEL = 5;
export const MAKE_LEVEL = 6;

export function rungOf(level) {
  const rung = LADDER.find((item) => item.level === level);
  if (!rung) throw new Error(`없는 단계예요: ${level}`);
  return rung;
}

/** 한 번 푼 판은 적어 둔다 */
const solved = new Map();
export function solveOnce(board) {
  const key = JSON.stringify(copyBoard(board));
  if (!solved.has(key)) solved.set(key, solve(board));
  return solved.get(key);
}

/** 그 단계의 판 번호로 만드는 판 */
function boardAt(rung, seed) {
  const [kind, w, h] = rung.boards[(seed - 1) % rung.boards.length];
  return makeBoard(kind, w, h, { guess: rung.mode === 'guess' || rung.mode === 'tilt', lock: rung.mode === 'lock' });
}

/**
 * 판 하나를 낸다.
 * @param {number} level 1~5
 * @param {number} seed 판 번호(1부터)
 * @param {{small?: boolean}} options small: 맨 아래 단계에서 작은 판(2×2 판, 1번 판)을 낸다(수준 맞추기에서 쓴다)
 * @returns {{level: number, seed: number, small: boolean, board: object}}
 */
export function generateBoard(level, seed, { small = false } = {}) {
  const rung = rungOf(level);
  if (rung.mode === 'make') throw new Error('직접 만들기 단계는 판을 내지 않아요');
  if (!Number.isInteger(seed) || seed < 1) throw new Error(`판 번호는 1부터예요: ${seed}`);
  const shrink = small && level === LADDER[0].level;
  return { level, seed, small: shrink, board: boardAt(rung, shrink ? 1 : seed) };
}

/** 다음 판 번호. 방금 한 판과 같은 판이 나오는 번호는 건너뛴다(판이 한 가지뿐인 단계는 그냥 다음 번호) */
export function nextSeed(level, seed) {
  const rung = rungOf(level);
  if (rung.mode === 'make' || rung.boards.length === 1) return seed + 1;
  const before = boardAt(rung, seed);
  let next = seed + 1;
  while (sameBoard(boardAt(rung, next), before)) next += 1;
  return next;
}

// ---- 더 작은 판 ----

/** 오른쪽 열이나 아래 줄을 뗀 판. 뗀 곳에 있던 빠진 칸(점)은 없어지고 남은 것은 그 자리에 그대로 있다 */
function trimmed(board, w, h) {
  const across = board.kind === 'grid' ? board.w : board.w + 1;
  const keepW = board.kind === 'grid' ? w : w + 1;
  const keepH = board.kind === 'grid' ? h : h + 1;
  const holes = board.holes
    .map((spot) => [spot % across, Math.floor(spot / across)])
    .filter(([x, y]) => x < keepW && y < keepH)
    .map(([x, y]) => y * keepW + x);
  return makeBoard(board.kind, w, h, { holes });
}

/**
 * 더 작은 판들. 같은 판에는 늘 같은 판들이 나온다. 모두 짐작도 자물쇠도 없는 "모두 찾기" 판이고, 정사각형이 원래 판보다 적다.
 * 정사각형 판은 한 칸, 두 칸 작은 정사각형 판, 직사각형 판은 긴 쪽이나 짧은 쪽을 한 칸 줄인 판이다. 더 줄일 수 없으면 비어 있다.
 * @param {object} board
 * @returns {object[]}
 */
export function smallBoards(board) {
  if (checkBoard(board) !== null) return [];
  const from = solveOnce(board).total;
  const sizes = board.w === board.h ? [[board.w - 1, board.h - 1], [board.w - 2, board.h - 2]] : [[board.w - 1, board.h], [board.w, board.h - 1]];
  const list = [];
  for (const [w, h] of sizes) {
    if (w < 1 || h < 1) continue;
    const small = trimmed(board, w, h);
    if (checkBoard(small) !== null) continue;
    const count = solveOnce(small).total;
    if (count > 0 && count < from && !list.some((item) => sameBoard(item, small))) list.push(small);
  }
  return list;
}
