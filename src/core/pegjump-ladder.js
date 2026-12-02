// 뛰어넘어 없애기의 사다리(단계)와 판 내기, 더 작은 판. 순수 함수만 둔다.
// (단계, 판 번호) → 판. 같은 번호는 늘 같은 판이다. 판은 단계마다 정해 둔 판 모음에서 시드 난수(rng.js)로 고른다.
//
// 판 모음은 이 파일에 적은 모양(모두 새로 만든 작은 모양이다. 식당의 세모 판이나 33구멍 십자판은 쓰지 않는다)을
// 돌리고 뒤집어 만든다. 같은 모양이라도 돌리면 세 가지 무늬가 달라지므로, 안 되는 판인지는 돌린 판마다 다시 따진다.
//   1단계 한 줄과 두 줄: 1×4~1×7, 2×3~2×5 판에 말 3~5개를 띄엄띄엄 꽂은 판. 모두 되는 판이다.
//   2단계 작은 모양: 구멍 6~10개 모양에 말을 가득 꽂고 한 구멍만 비운 판. 모두 되는 판이다.
//   3단계 빈칸 고르기: 구멍 6~15개 모양에 말이 가득하다. 아이가 처음 빈칸을 고른다. 하나만 남길 수 있는 빈칸도, 없는 빈칸도 있다.
//   4단계 깃발 구멍: 구멍 8~14개 모양에 한 구멍이 비었고, 마지막 말이 남아야 할 구멍(깃발)이 있다. 셋에 하나는 안 되는 판이다.
//   5단계 큰 판: 구멍 16~24개 모양에 한 구멍이 비었다. 어디든 하나만 남기면 된다. 셋에 하나는 안 되는 판이다.
// 안 되는 판은 모두 세 가지 무늬로 까닭이 보이는 판이다(src/core/pegjump.js의 blockOf). 모든 경우를 해 봐야만 아는 판은 사다리에 내지 않는다.
// 4단계의 안 되는 판도 처음 빈칸은 하나만 남길 수 있는 빈칸이다(깃발 구멍만 안 된다).
import { blockOf, boardKey, copyBoard, explore, holeCount, layout, pegCount, solve, startState } from './pegjump.js';
import { createRng, randInt, seedFrom } from './rng.js';

/**
 * 사다리.
 *   tag    'basic'(기본) | 'applied'(응용) | 'challenge'(도전). 난이도를 알려 주는 표시일 뿐이다
 *   mode   'line'(한 줄과 두 줄) | 'shape'(작은 모양) | 'start'(빈칸 고르기) | 'target'(깃발 구멍) | 'big'(큰 판) | 'make'(직접 만든다)
 *   mixesNo 안 되는 판이 섞이는가
 */
export const LADDER = [
  { level: 1, tag: 'basic', mode: 'line', mixesNo: false },
  { level: 2, tag: 'basic', mode: 'shape', mixesNo: false },
  { level: 3, tag: 'applied', mode: 'start', mixesNo: false },
  { level: 4, tag: 'applied', mode: 'target', mixesNo: true },
  { level: 5, tag: 'challenge', mode: 'big', mixesNo: true },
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

/** 그 판 번호가 안 되는 판의 자리인가(안 되는 판이 섞이는 단계에서 셋에 하나. 연달아 나오지 않는다) */
export const impossibleAt = (rung, seed) => rung.mixesNo === true && (seed - 1) % 3 === 1;

// ---- 모양 ----

/** 2단계의 모양(구멍 6~10개) */
export const SMALL_SHAPES = [
  ['oooo', '.o..', '.o..'],
  ['oooo', 'o...', 'o...'],
  ['oooo', 'o..o', 'o..o'],
  ['oooo', '.oo.', '.oo.'],
  ['oooo', 'oo..', 'oo..'],
  ['.o..', 'oooo', '.o..', '.o..'],
  ['o.o.', 'o.o.', 'oooo', 'o...'],
  ['oo..', 'oo..', 'oooo', 'o...'],
  ['oooo', 'o.o.', 'oooo'],
  ['.o..', 'oooo', 'oooo', '.o..'],
];

/** 3단계의 모양(구멍 6~15개). 아이가 처음 빈칸을 고른다 */
export const PICK_SHAPES = [
  ['.o..', 'oooo', '.o..', '.o..'],
  ['oooo', '.o..', '.o..'],
  ['oooo', 'o..o', 'o..o'],
  ['o.o.', 'o.o.', 'oooo', 'o...'],
  ['oooo', 'o.o.', 'oooo'],
  ['oooo', '.oo.', 'oooo'],
  ['oooo', 'oooo', '.oo.'],
  ['oooo', 'ooo.', 'oooo'],
  ['oooo', 'oooo', 'oooo'],
  ['.oo.', 'oooo', 'oooo', '.oo.'],
  ['oooo', 'oooo', 'oooo', 'o..o'],
  ['ooooo', 'ooooo', 'ooooo'],
];

/** 4단계의 모양(구멍 8~14개) */
export const TARGET_SHAPES = [
  ['oooo', 'o..o', 'o..o'],
  ['oooo', '.oo.', '.oo.'],
  ['oooo', 'oo..', 'oo..'],
  ['o.o.', 'o.o.', 'oooo', 'o...'],
  ['oo..', 'oo..', 'oooo', 'o...'],
  ['.o..', 'oooo', 'oooo', '.o..'],
  ['oooo', '.oo.', 'oooo'],
  ['oooo', 'oooo', 'oooo'],
  ['o..o', 'oooo', 'oooo', '.oo.'],
  ['oooo', 'oooo', 'oooo', 'o..o'],
];

/**
 * 5단계의 모양(구멍 16~24개)과, 한 구멍을 비워 시작하면 말 하나만 남길 수 있는 구멍(이 모양 그대로의 줄과 칸).
 * 되는 빈칸은 모든 경우를 따져 미리 찾아 적어 두었다(테스트가 다시 확인한다). 큰 판은 모든 경우를 따지는 데 시간이 걸려서다.
 */
export const BIG_SHAPES = [
  { rows: ['oooo', 'oooo', 'oooo', 'oooo'], good: ['01', '02', '10', '13', '20', '23', '31', '32'] },
  { rows: ['..oo..', 'oooooo', 'oooooo', '..oo..'], good: ['02', '03', '10', '11', '12', '13', '14', '15', '20', '21', '22', '23', '24', '25', '32', '33'] },
  { rows: ['oo.oo', 'ooooo', 'ooooo', 'oo.oo'], good: ['00', '04', '12', '22', '30', '34'] },
  { rows: ['ooooo', 'ooooo', 'ooooo', '.ooo.'], good: ['00', '04', '20', '24', '31', '33'] },
  { rows: ['ooooo', 'ooooo', 'ooooo', 'ooooo'], good: ['00', '01', '03', '04', '12', '22', '30', '31', '33', '34'] },
  { rows: ['oooooo', 'oooooo', 'oo..oo', 'oo..oo'], good: ['01', '04', '21', '24', '31', '34'] },
  { rows: ['.oooo.', 'oooooo', 'oooooo', '.oooo.'], good: ['01', '02', '03', '04', '10', '11', '12', '13', '14', '15', '20', '21', '22', '23', '24', '25', '31', '32', '33', '34'] },
  { rows: ['ooooooo', 'ooooooo', 'ooooooo'], good: ['00', '01', '02', '03', '04', '05', '06', '20', '21', '22', '23', '24', '25', '26'] },
  { rows: ['oooooo', 'oooooo', 'oooooo', 'oooooo'], good: null },
];

// ---- 돌리고 뒤집기 ----

/** 모양을 돌리고 뒤집은 여덟 가지(같은 것은 한 번만). 줄과 칸을 옮기는 함수도 함께 낸다 */
export function turnsOf(rows) {
  const R = rows.length;
  const C = rows[0].length;
  const list = [];
  const seen = new Set();
  for (let flip = 0; flip < 2; flip++) {
    for (let turn = 0; turn < 4; turn++) {
      const move = ([r, c]) => {
        let [y, x, h, w] = [r, flip ? C - 1 - c : c, R, C];
        for (let k = 0; k < turn; k++) [y, x, h, w] = [x, h - 1 - y, w, h];
        return [y, x];
      };
      const [h, w] = turn % 2 === 0 ? [R, C] : [C, R];
      const grid = Array.from({ length: h }, () => new Array(w).fill('.'));
      rows.forEach((row, r) => {
        for (let c = 0; c < C; c++) {
          const [y, x] = move([r, c]);
          grid[y][x] = row[c];
        }
      });
      const turned = grid.map((line) => line.join(''));
      const key = turned.join('/');
      if (seen.has(key)) continue;
      seen.add(key);
      list.push({ rows: turned, move });
    }
  }
  return list;
}

const cellOf = (text) => [Number(text[0]), Number(text[1])];
const emptyAt = (rows, [r, c]) => rows.map((row, at) => (at === r ? `${row.slice(0, c)}_${row.slice(c + 1)}` : row));
const full = (rows) => rows.map((row) => row.replace(/_/g, 'o'));

// ---- 판 모음 ----

const pools = new Map();
/** 한 번 만든 판 모음은 적어 둔다 */
function pool(name, build) {
  if (!pools.has(name)) pools.set(name, build());
  return pools.get(name);
}

/**
 * 1단계: 한 줄(1×4, 1×6, 1×8)과 세 줄(3×3, 3×4)에 말을 띄엄띄엄 꽂은 판(말 3~6개, 세 줄은 3~5개). 끝까지 갈 수 있는 판만 모은다.
 * 맨 가장자리 줄과 칸에는 말이 하나 이상 있다(쓰이지 않는 가장자리가 없다).
 * 두 줄 판은 위아래로 뛸 수 없어서(세 구멍이 세로로 놓이지 않는다) 한 줄 판 둘과 같으므로 넣지 않았다.
 * 길이가 홀수인 한 줄(1×5, 1×7)에 양 끝 말이 있으면 하나만 남는 판이 하나도 없었다.
 */
export function lineBoards() {
  return pool('line', () => {
    const list = [];
    const sizes = [
      [1, 4, 3, 3],
      [1, 6, 3, 5],
      [1, 8, 3, 6],
      [3, 3, 3, 5],
      [3, 4, 3, 5],
    ];
    for (const [R, C, low, high] of sizes) {
      const n = R * C;
      for (let mask = 1; mask < 1 << n; mask++) {
        const rows = Array.from({ length: R }, (_, r) => Array.from({ length: C }, (_, c) => ((mask >> (r * C + c)) & 1 ? 'o' : '_')).join(''));
        const pegs = rows.join('').replace(/_/g, '').length;
        if (pegs < low || pegs > high) continue;
        const column = (c) => rows.some((row) => row[c] === 'o');
        if (!column(0) || !column(C - 1) || !rows[0].includes('o') || !rows[R - 1].includes('o')) continue;
        const board = { rows, target: null, pick: false };
        if (solve(board).possible) list.push(board);
      }
    }
    return list;
  });
}

/** 한 구멍을 비운 판들(모양마다 돌리고 뒤집은 것과 되는 빈칸) */
function startBoards(shapes) {
  const list = [];
  const seen = new Set();
  for (const rows of shapes) {
    for (const { rows: turned } of turnsOf(rows)) {
      const { cells } = layout({ rows: turned });
      for (const at of solve({ rows: turned, target: null, pick: true }).starts) {
        const board = { rows: emptyAt(turned, cells[at]), target: null, pick: false };
        const key = boardKey(board);
        if (!seen.has(key)) {
          seen.add(key);
          list.push(board);
        }
      }
    }
  }
  return list;
}

/** 2단계: 작은 모양에 한 구멍을 비운 되는 판 */
export const shapeBoards = () => pool('shape', () => startBoards(SMALL_SHAPES));

/** 3단계: 처음 빈칸을 고르는 판(되는 빈칸과 안 되는 빈칸이 모두 있다) */
export const pickBoards = () =>
  pool('pick', () => {
    const list = [];
    for (const rows of PICK_SHAPES) {
      for (const { rows: turned } of turnsOf(rows)) {
        const board = { rows: turned, target: null, pick: true };
        const { starts } = solve(board);
        if (starts.length > 0 && starts.length < holeCount(board)) list.push(board);
      }
    }
    return list;
  });

/**
 * 4단계: 깃발 구멍이 있는 판. 처음 빈칸은 하나만 남길 수 있는 빈칸이다.
 *   yes: 깃발 구멍에 하나를 남길 수 있는 판, no: 세 가지 무늬로 보아 깃발 구멍에는 남을 수 없는 판
 * 모든 경우를 따져야만 안 되는 깃발 구멍은 내지 않는다.
 */
export const targetBoards = () =>
  pool('target', () => {
    const yes = [];
    const no = [];
    for (const board of startBoards(TARGET_SHAPES)) {
      const state = startState(board);
      const { finals } = explore(board, state);
      const { cells } = layout(board);
      cells.forEach((cell) => {
        const withTarget = { ...copyBoard(board), target: [...cell] };
        const block = blockOf(withTarget, state);
        if (block === 'target') no.push(withTarget);
        else if (finals.includes(cells.indexOf(cell))) yes.push(withTarget);
      });
    }
    return { yes, no };
  });

/**
 * 5단계: 큰 판.
 *   yes: 적어 둔 되는 빈칸 하나를 비운 판(4×6은 모든 빈칸이 된다), no: 세 가지 무늬로 보아 어디에도 하나만 남을 수 없는 빈칸을 비운 판
 */
export const bigBoards = () =>
  pool('big', () => {
    const yes = [];
    const no = [];
    const seen = new Set();
    for (const shape of BIG_SHAPES) {
      const goodCells = shape.good === null ? null : shape.good.map(cellOf);
      for (const { rows: turned, move } of turnsOf(shape.rows)) {
        const good = goodCells === null ? null : new Set(goodCells.map((cell) => move(cell).join(',')));
        for (const cell of layout({ rows: turned }).cells) {
          const board = { rows: emptyAt(turned, cell), target: null, pick: false };
          const key = boardKey(board);
          if (seen.has(key)) continue;
          seen.add(key);
          if (blockOf(board, startState(board)) === 'all') no.push(board);
          else if (good === null || good.has(cell.join(','))) yes.push(board);
        }
      }
    }
    return { yes, no };
  });

// ---- 판 내기 ----

/** 1단계의 첫 판(한 줄 네 구멍. 뛸 수 있는 것이 하나씩뿐이다), 2단계와 3단계의 첫 판. 4단계에서 처음 만나는 안 되는 판(FIRST_NO)은 구멍 여덟 개의 문 모양이다 */
const FIRST = {
  1: { rows: ['o_oo'], target: null, pick: false },
  2: { rows: ['o_oo', '.o..', '.o..'], target: null, pick: false },
  3: { rows: ['.o..', 'oooo', '.o..', '.o..'], target: null, pick: true },
};
export const FIRST_NO = { rows: ['o_oo', 'o..o', 'o..o'], target: [0, 0], pick: false };

/** 한 번 만든 판은 적어 둔다(같은 번호는 늘 같은 판이다) */
const made = new Map();
function boardAt(rung, seed) {
  const key = `${rung.level}|${seed}`;
  if (!made.has(key)) {
    if (made.size >= 800) made.clear();
    made.set(key, makeBoard(rung, seed));
  }
  return copyBoard(made.get(key));
}

const pickFrom = (rng, list) => list[randInt(rng, 0, list.length - 1)];

function makeBoard(rung, seed) {
  if (seed === 1 && FIRST[rung.level]) return copyBoard(FIRST[rung.level]);
  if (rung.level === 4 && seed === 2) return copyBoard(FIRST_NO);
  const rng = createRng(seedFrom('pegjump', rung.level, seed));
  const no = impossibleAt(rung, seed);
  switch (rung.mode) {
    case 'line':
      // 홀수 번은 한 줄, 짝수 번은 세 줄
      return pickFrom(rng, lineBoards().filter((board) => (board.rows.length === 1) === (seed % 2 === 1)));
    case 'shape':
      return pickFrom(rng, shapeBoards());
    case 'start':
      return pickFrom(rng, pickBoards());
    case 'target':
      return pickFrom(rng, targetBoards()[no ? 'no' : 'yes']);
    case 'big':
      return pickFrom(rng, bigBoards()[no ? 'no' : 'yes']);
    default:
      throw new Error(`판을 내지 않는 단계예요: ${rung.level}`);
  }
}

/** 한 번 푼 판은 적어 둔다 */
const solved = new Map();
export function solveOnce(board) {
  const key = boardKey(board);
  if (!solved.has(key)) {
    if (solved.size >= 800) solved.clear();
    solved.set(key, solve(board));
  }
  return solved.get(key);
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
  return { level, seed, small: shrink, board: boardAt(rung, shrink ? 1 : seed) };
}

/** 다음 판 번호. 방금 한 판과 같은 판이 나오는 번호는 건너뛴다 */
export function nextSeed(level, seed) {
  const rung = rungOf(level);
  if (rung.mode === 'make') return seed + 1;
  const before = boardKey(boardAt(rung, seed));
  let next = seed + 1;
  while (boardKey(boardAt(rung, next)) === before) next += 1;
  return next;
}

// ---- 더 작은 판 ----

/** 판의 종류: 고르는 판, 깃발 구멍이 있는 판, 어디든 하나만 남기는 판 */
export const kindOf = (board) => (board.pick ? 'start' : board.target ? 'target' : 'free');

/** 어디든 하나만 남기는 판 가운데 세 가지 무늬로 보아 안 되는 판(2단계와 5단계 모양에 한 구멍을 비운 것) */
const blockedFree = () =>
  pool('blocked-free', () => {
    const list = [];
    for (const rows of SMALL_SHAPES) {
      for (const { rows: turned } of turnsOf(rows)) {
        for (const cell of layout({ rows: turned }).cells) {
          const board = { rows: emptyAt(turned, cell), target: null, pick: false };
          if (blockOf(board, startState(board)) === 'all') list.push(board);
        }
      }
    }
    return [...list, ...bigBoards().no];
  });

/** 더 작은 판을 고를 판 모음 */
function poolsFor(mode, board) {
  if (mode === 'line') return { yes: lineBoards(), no: [] };
  if (mode === 'shape') return { yes: shapeBoards(), no: [] };
  const kind = kindOf(board);
  if (kind === 'start') return { yes: pickBoards(), no: [] };
  if (kind === 'target') return targetBoards();
  return { yes: [...shapeBoards(), ...bigBoards().yes], no: blockedFree() };
}

/** 판 하나의 차례 값(같은 판에는 늘 같은 작은 판들이 나오게 섞는다) */
const orderOf = (key, board) => seedFrom('pegjump-small', key, boardKey(board));

const smallMemo = new Map();
/**
 * 더 작은 판들: 같은 종류의 판 모음에서 구멍이 더 적은 판(1단계는 말이 더 적은 판). 원래 판보다 조금 작은 것부터 셋까지.
 *   yes: 되는 판, no: 안 되는 판(원래 판이 안 되는 판일 때만. 세 가지 무늬로 까닭이 보이는 같은 종류의 판)
 * 더 줄일 수 없으면 둘 다 비어 있다.
 * @param {object} origin { mode, board }
 */
export function smallBoards(origin) {
  const { board } = origin;
  const key = `${origin.mode}|${boardKey(board)}`;
  if (smallMemo.has(key)) return smallMemo.get(key);
  if (smallMemo.size >= 400) smallMemo.clear();
  const from = solveOnce(board);
  const holes = holeCount(board);
  const pegs = board.pick ? holes - 1 : pegCount(startState(board));
  const lists = poolsFor(origin.mode, board);
  const size = (item) => (origin.mode === 'line' ? pegCount(startState(item)) : holeCount(item));
  const limit = origin.mode === 'line' ? pegs : holes;
  const choose = (list) =>
    list
      .filter((item) => size(item) < limit && size(item) >= Math.min(limit - 1, 3))
      .map((item) => ({ item, size: size(item), order: orderOf(key, item) }))
      .sort((a, b) => b.size - a.size || a.order - b.order)
      .slice(0, 3)
      .map(({ item }) => copyBoard(item));
  const result = { yes: choose(lists.yes), no: from.possible ? [] : choose(lists.no) };
  smallMemo.set(key, result);
  return result;
}

