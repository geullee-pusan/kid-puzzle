// 두 조각으로 가르기의 사다리(단계)와 판 내기, 더 작은 판. 순수 함수만 둔다.
// (단계, 판 번호) → 판. 같은 번호는 늘 같은 판이다. 판의 크기, 그림의 종류와 자리는 시드 난수(rng.js)로 고른다.
//
//   1단계 두 가지 그림: 3×3, 4×3, 3×4에 그림 두 종류. 두 종류뿐인 판은 모두 가를 수 있다(풀이 프로그램이 5×4까지 모든 판을 따졌다).
//   2단계 세 가지 그림: 4×3, 3×4, 4×4에 세 종류. 되는 판만 낸다.
//   3단계 될까요 안 될까요?: 3×3~4×4에 세 종류. 셋에 하나는 안 되는 판이다. 세 종류인 판은 가장자리를 따라 읽을 때
//     짝 셋이 저마다 나란히 있을 때만 안 된다(풀이 프로그램이 3×3, 4×3, 4×4의 모든 판을 따졌다). 되는 판의 반은 그림이 모두 가장자리에 있다.
//   4단계 그림이 많은 판: 5×4, 4×5, 5×5에 네다섯 종류. 셋에 하나는 안 되는 판이다.
//   5단계 빠듯한 판: 4×4, 5×4, 4×5에 여섯 종류. 되는 판은 맞게 가르는 방법이 네 가지 이하다. 셋에 하나는 안 되는 판이다.
// 안 되는 판은 모두 가장자리를 따라 읽으면 짝 셋이 저마다 나란히 있는 판이다(아이가 "가장자리 따라 읽기"로 볼 수 있다).
// 모든 경우를 따져야만 아는 안 되는 판, 가장자리를 두 곳에서 끊는 모든 방법을 따져야 아는 판은 사다리에 내지 않는다.
import { KINDS, boardKey, checkBoard, copyBoard, kindsOf, pairsOf, rimCells, sameBoard, sideBySide, solve } from './twopiece.js';
import { createRng, randInt, seedFrom } from './rng.js';

/**
 * 사다리.
 *   tag      'basic'(기본) | 'applied'(응용) | 'challenge'(도전). 난이도를 알려 주는 표시일 뿐이다
 *   mode     'two'(두 가지 그림) | 'three'(세 가지 그림) | 'maybe'(될까요 안 될까요?) | 'many'(그림이 많은 판) | 'tight'(빠듯한 판) | 'make'(직접 만든다)
 *   boards   낼 수 있는 판 [가로, 세로, 종류 수 [적게, 많이]] 목록
 *   mixesNo  안 되는 판이 섞이는가
 *   few      되는 판의 맞게 가르는 방법의 수의 위 끝(없으면 묻지 않는다)
 */
export const LADDER = [
  { level: 1, tag: 'basic', mode: 'two', mixesNo: false, boards: [[3, 3, [2, 2]], [4, 3, [2, 2]], [3, 4, [2, 2]]] },
  { level: 2, tag: 'basic', mode: 'three', mixesNo: false, boards: [[4, 3, [3, 3]], [3, 4, [3, 3]], [4, 4, [3, 3]]] },
  { level: 3, tag: 'applied', mode: 'maybe', mixesNo: true, boards: [[3, 3, [3, 3]], [4, 3, [3, 3]], [3, 4, [3, 3]], [4, 4, [3, 3]]] },
  { level: 4, tag: 'applied', mode: 'many', mixesNo: true, boards: [[5, 4, [4, 5]], [4, 5, [4, 5]], [5, 5, [4, 5]]] },
  { level: 5, tag: 'challenge', mode: 'tight', mixesNo: true, few: 4, boards: [[4, 4, [6, 6]], [5, 4, [6, 6]], [4, 5, [6, 6]]] },
  { level: 6, tag: 'challenge', mode: 'make' },
];

/** 판을 내는 맨 위 단계(그 위는 직접 만들기) */
export const TOP_LEVEL = 5;
export const MAKE_LEVEL = 6;

/** 1단계의 첫 판: 3×3에 사과 둘, 물고기 둘(위와 아래 줄의 양 끝) */
export const FIRST = { w: 3, h: 3, pics: [0, -1, 1, -1, -1, -1, 0, -1, 1] };
/** 3단계의 첫 안 되는 판(2번): 3×3의 가장자리에 사과, 물고기, 조개가 둘씩 붙어 있다 */
export const FIRST_NO = { w: 3, h: 3, pics: [0, 0, 1, -1, -1, 1, 2, 2, -1] };

/** 판을 만들어 볼 수 있는 가장 많은 횟수(넘으면 늘 되는 작은 판으로 대신한다) */
const TRIES = 400;

export function rungOf(level) {
  const rung = LADDER.find((item) => item.level === level);
  if (!rung) throw new Error(`없는 단계예요: ${level}`);
  return rung;
}

export const solveOnce = (board) => solve(board);

/** 그 판 번호가 안 되는 판의 자리인가(안 되는 판이 섞이는 단계에서 셋에 하나. 연달아 나오지 않는다) */
export const impossibleAt = (rung, seed) => rung.mixesNo === true && (seed - 1) % 3 === 1;

/** 순서를 섞는다(시드 난수) */
function shuffle(rng, list) {
  const out = list.slice();
  for (let at = out.length - 1; at > 0; at--) {
    const other = randInt(rng, 0, at);
    [out[at], out[other]] = [out[other], out[at]];
  }
  return out;
}

/** 쓸 그림 종류 k개(여섯 가지 가운데서 고른다. 작은 것부터) */
const pickKinds = (rng, k) => shuffle(rng, Array.from({ length: KINDS }, (_, kind) => kind)).slice(0, k).sort((a, b) => a - b);

/** 칸들 가운데 아무 데나 종류마다 둘씩 놓는다 */
function scatter(rng, board, kinds, cells) {
  const spots = shuffle(rng, cells);
  kinds.forEach((kind, index) => {
    board.pics[spots[2 * index]] = kind;
    board.pics[spots[2 * index + 1]] = kind;
  });
  return board;
}

/** 아무렇게나 놓은 판 */
function looseBoard(rng, w, h, kinds) {
  const board = { w, h, pics: new Array(w * h).fill(-1) };
  return scatter(rng, board, kinds, Array.from({ length: w * h }, (_, cell) => cell));
}

/** 그림을 모두 가장자리에 놓은 판 */
function rimBoard(rng, w, h, kinds) {
  const board = { w, h, pics: new Array(w * h).fill(-1) };
  return scatter(rng, board, kinds, rimCells(w, h));
}

/**
 * 가장자리에 짝 셋을 저마다 나란히 놓은 판(가장자리를 따라 읽으면 짝마다 둘이 붙어 나온다). 나머지 종류는 그 짝들 사이가 아닌 곳에 놓는다.
 * 가장자리 칸 여섯 곳을 고르고, 차례대로 둘씩 한 짝으로 한다.
 */
function sideBoard(rng, w, h, kinds) {
  const rim = rimCells(w, h);
  const board = { w, h, pics: new Array(w * h).fill(-1) };
  const spots = shuffle(rng, rim.map((_, index) => index)).slice(0, 6).sort((a, b) => a - b);
  // 세 짝을 고른 종류에 섞어서 준다
  const order = shuffle(rng, kinds);
  const triple = order.slice(0, 3);
  // 첫 자리에서 시작하는 짝과 둘째 자리에서 시작하는 짝 가운데 하나(끝과 처음을 잇는 짝도 나오게)
  const shift = randInt(rng, 0, 1);
  const closed = new Set();
  for (let pair = 0; pair < 3; pair++) {
    const one = spots[(2 * pair + shift) % 6];
    const two = spots[(2 * pair + shift + 1) % 6];
    board.pics[rim[one]] = triple[pair];
    board.pics[rim[two]] = triple[pair];
    // 두 그림 사이의 가장자리 칸에는 다른 그림을 놓지 않는다
    for (let at = (one + 1) % rim.length; at !== two; at = (at + 1) % rim.length) closed.add(rim[at]);
  }
  const free = [];
  for (let cell = 0; cell < w * h; cell++) if (board.pics[cell] < 0 && !closed.has(cell)) free.push(cell);
  return scatter(rng, board, order.slice(3), free);
}

/** 그 단계의 판 번호로 만드는 판 */
function boardAt(rung, seed) {
  if (rung.level === 1 && seed === 1) return copyBoard(FIRST);
  if (rung.level === 3 && seed === 2) return copyBoard(FIRST_NO);
  const rng = createRng(seedFrom('twopiece', rung.level, seed));
  const no = impossibleAt(rung, seed);
  for (let attempt = 0; attempt < TRIES; attempt++) {
    const [w, h, [few, many]] = rung.boards[randInt(rng, 0, rung.boards.length - 1)];
    const kinds = pickKinds(rng, randInt(rng, few, many));
    if (no) {
      const board = sideBoard(rng, w, h, kinds);
      if (sideBySide(board) && !solve(board).possible) return board;
      continue;
    }
    // 될까요 안 될까요?의 되는 판은 반쯤 그림을 모두 가장자리에 둔다(그림이 모두 가장자리에 있다고 안 되는 판은 아니다)
    const board = rung.mode === 'maybe' && seed % 2 === 0 ? rimBoard(rng, w, h, kinds) : looseBoard(rng, w, h, kinds);
    const result = solve(board);
    if (!result.possible || (rung.few && result.count > rung.few)) continue;
    return board;
  }
  return copyBoard(FIRST);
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

/** 다음 판 번호. 방금 한 판과 같은 판이 나오는 번호는 건너뛴다 */
export function nextSeed(level, seed) {
  const rung = rungOf(level);
  if (rung.mode === 'make') return seed + 1;
  const before = boardAt(rung, seed);
  let next = seed + 1;
  while (sameBoard(boardAt(rung, next), before)) next += 1;
  return next;
}

// ---- 더 작은 판 ----

/** 더 작은 판의 가로·세로의 아래 끝 */
export const SMALL_SIDE = 2;

/** 종류 하나를 뺀 판 */
function withoutKind(board, kind) {
  return { w: board.w, h: board.h, pics: board.pics.map((value) => (value === kind ? -1 : value)) };
}

/** 바깥 줄(맨 위, 맨 아래 줄이나 맨 왼쪽, 맨 오른쪽 줄) 하나를 떼어 낸 판. 짝 하나가 떨어져 나가면 남은 하나도 뺀다 */
function withoutLine(board, side) {
  const { w, h } = board;
  const keep = (x, y) => !((side === 'top' && y === 0) || (side === 'bottom' && y === h - 1) || (side === 'left' && x === 0) || (side === 'right' && x === w - 1));
  const nw = side === 'left' || side === 'right' ? w - 1 : w;
  const nh = side === 'top' || side === 'bottom' ? h - 1 : h;
  const pics = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (keep(x, y)) pics.push(board.pics[y * w + x]);
  const counts = new Map();
  for (const kind of pics) if (kind >= 0) counts.set(kind, (counts.get(kind) ?? 0) + 1);
  return { w: nw, h: nh, pics: pics.map((kind) => (kind >= 0 && counts.get(kind) === 2 ? kind : -1)) };
}

const smallMemo = new Map();

/** 한 줄 작은 크기들(가로나 세로를 하나 줄인 것. 아래 끝을 넘지 않는다) */
function smallerSizes(w, h) {
  const list = [];
  if (h - 1 >= SMALL_SIDE) list.push([w, h - 1]);
  if (w - 1 >= SMALL_SIDE) list.push([w - 1, h]);
  return list;
}

/**
 * 더 작은 판들. 같은 판에는 늘 같은 판들이 나온다(판의 이름으로 시드를 만든다).
 * 종류를 하나 뺀 판, 바깥 줄 하나를 떼어 낸 판, 가로나 세로가 하나 작은 판에 같은 종류를 새로 놓은 판 가운데서 고른다(그림이 두 종류 이상).
 *   yes  되는 판(칸이 많은 것부터, 같으면 종류가 많은 것부터 셋)
 *   no   안 되는 판(원래 판이 안 되는 판일 때만). 가장자리를 따라 읽으면 짝 셋이 저마다 나란히 있는 판이다. 그런 판이 없으면 3×3의 첫 안 되는 판
 * @param {object} origin { board }
 * @returns {{yes: object[], no: object[]}}
 */
export function smallBoards(origin) {
  const { board } = origin;
  const key = boardKey(board);
  if (smallMemo.has(key)) return smallMemo.get(key);
  if (smallMemo.size >= 400) smallMemo.clear();
  const from = solve(board);
  const found = new Map();
  const add = (item) => {
    if (checkBoard(item) !== null || item.w < SMALL_SIDE || item.h < SMALL_SIDE || sameBoard(item, board)) return;
    found.set(boardKey(item), item);
  };
  const kinds = kindsOf(board);
  if (kinds.length > 2) for (const kind of kinds) add(withoutKind(board, kind));
  for (const side of ['bottom', 'right', 'top', 'left']) add(withoutLine(board, side));
  // 가로나 세로가 하나 작은 판에 같은 종류(칸이 모자라면 하나 적게)를 새로 놓는다
  const rng = createRng(seedFrom('twopiece-small', key));
  for (const [w, h] of smallerSizes(board.w, board.h)) {
    const use = kinds.slice(0, Math.min(kinds.length, Math.floor((w * h) / 2)));
    if (use.length < 2) continue;
    for (let at = 0; at < 4; at++) add(looseBoard(rng, w, h, use));
    if (!from.possible && use.length >= 3 && rimCells(w, h).length >= 6) for (let at = 0; at < 2; at++) add(sideBoard(rng, w, h, use));
  }
  const sizeOf = (item) => item.w * item.h;
  const order = [...found.values()].sort((a, b) => sizeOf(b) - sizeOf(a) || kindsOf(b).length - kindsOf(a).length || (boardKey(a) < boardKey(b) ? -1 : 1));
  const yes = order.filter((item) => solve(item).possible).slice(0, 3);
  let no = [];
  if (!from.possible) {
    no = order.filter((item) => sideBySide(item)).slice(0, 3);
    if (no.length === 0 && !sameBoard(board, FIRST_NO)) no = [copyBoard(FIRST_NO)];
  }
  const result = { yes, no };
  smallMemo.set(key, result);
  return result;
}

/** 직접 만든 판 */
export const madeBoard = (draft) => copyBoard(draft);

/** 판의 그림 종류 수(기록과 테스트에서 쓴다) */
export const kindCount = (board) => pairsOf(board).length;
