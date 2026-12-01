// 네 칸 다섯 가지를 한 번씩의 사다리(단계)와 판 내기, 더 작은 판. 순수 함수만 둔다.
// (단계, 판 번호) → 판. 같은 번호는 늘 같은 판이다. 모양 목록에서 하나를 시드 난수(rng.js)로 고르고, 좌우나 위아래로 뒤집어 낸다.
//
// 모양 목록은 미리 풀이 프로그램으로 골라 적어 두었다(칸 20개, 한 덩어리, 구멍 없음, 가로 7칸·세로 5칸 안, 어느 칸이든 덮는 조각이 하나는 있다).
// 테스트가 모양마다 되는지, 안 되는 까닭이 무엇인지를 다른 방법(조각마다 자리를 모두 늘어놓고 짝지어 보기)으로 다시 구한다.
//   1단계 덮이는 모양(기본): 다섯 조각으로 덮이는 모양. 덮는 방법이 많은 것(5가지 이상)만 골랐다. 첫 판은 덮는 방법이 9가지인 모양이다
//   2단계 직사각형 판(기본): 가로 5칸 세로 4칸, 가로 10칸 세로 2칸, 가로 4칸 세로 5칸. 모두 안 되는 판이다(바둑판 색칠로 보인다)
//   3단계 될까요, 안 될까요?(응용): 덮이는 모양과, 바둑판 색칠로 안 되는 것이 보이는 모양(동그라미 칸이 8, 10, 12칸)이 섞인다
//   4단계 조각 하나 바꾸기(응용): 동그라미 칸과 네모 칸이 10칸씩인 판(다섯 조각으로는 안 된다). 조각 하나를 다른 종류로 바꾸면 덮이는 바꾸기가
//     한 가지 이상 있다(첫 판인 가로 5칸 세로 4칸은 세 가지). 아이가 바꾸기를 골라 덮으면 끝난다. "불가능해요"는 없다
//   5단계 모든 경우 따져 보기(도전): 동그라미 칸이 9칸이나 11칸이라 색칠로는 갈리지 않는 모양. 덮이는 것은 덮는 방법이 한두 가지뿐인 모양이고,
//     안 되는 것은 어느 칸(★) 하나를 덮는 방법이 2~5가지뿐이고 어느 것을 놓아도 덮을 수 없는 칸(3칸 이하로 갇힌 칸)이 생기는 모양이다
//     ("모든 경우 펼쳐 보기"로 한 장에 다 보인다)
// 안 되는 판이 섞이는 단계(3, 5단계)에서는 여섯 판에 둘(판 번호를 6으로 나눈 나머지가 2와 5)이고, 연달아 나오지 않는다.
import { KINDS, boardKey, boardOfRows, checkBoard, rectBoard, sameBoard, solve, transformBoard } from './tetra.js';
import { createRng, randInt, seedFrom } from './rng.js';

/**
 * 사다리.
 *   tag   'basic'(기본) | 'applied'(응용) | 'challenge'(도전). 난이도를 알려 주는 표시일 뿐이다
 *   mode  'cover'(덮이는 모양) | 'rect'(직사각형 판) | 'mixed'(될까요, 안 될까요?) | 'swap'(조각 하나 바꾸기) | 'tough'(모든 경우 따져 보기) | 'make'
 */
export const LADDER = [
  { level: 1, tag: 'basic', mode: 'cover' },
  { level: 2, tag: 'basic', mode: 'rect' },
  { level: 3, tag: 'applied', mode: 'mixed' },
  { level: 4, tag: 'applied', mode: 'swap' },
  { level: 5, tag: 'challenge', mode: 'tough' },
  { level: 6, tag: 'challenge', mode: 'make' },
];

/** 판을 내는 맨 위 단계(그 위는 직접 만들기) */
export const TOP_LEVEL = 5;
export const MAKE_LEVEL = 6;

/** 안 되는 판이 섞이는 단계 */
const MIXES = ['mixed', 'tough'];

// ---- 모양 목록(줄마다 한 글, '#'은 판의 칸) ----

/** 1단계: 덮는 방법이 5가지 이상인 모양 */
const COVER = [
  ['####.', '###..', '#####', '#####', '.###.'],
  ['.##...', '###...', '######', '#####.', '####..'],
  ['.....#', '..####', '.#####', '######', '####..'],
  ['.#####', '######', '.#####', '..####'],
  ['.###.', '..###', '#####', '#####', '.####'],
  ['#######', '.######', '..#####', '....##.'],
  ['.####.', '######', '######', '...###', '....#.'],
  ['.####.', '.#####', '.#####', '.###..', '###...'],
  ['.#....', '####..', '#####.', '#####.', '.#####'],
  ['####..', '#####.', '######', '###.##'],
  ['...###.', '#######', '#######', '###....'],
  ['.##...', '.###..', '.####.', '.#####', '######'],
  ['.######', '#######', '..####.', '..###..'],
  ['....##', '...###', '######', '######', '..###.'],
  ['...###', '######', '..####', '..####', '...###'],
  ['##.....', '#######', '######.', '#####..'],
];
/** 3단계의 덮이는 모양(덮는 방법 2~12가지) */
const MIXED_YES = [
  ['..#....', '..##...', '#######', '#####..', '#####..'],
  ['....##.', '#######', '#######', '...###.', '....#..'],
  ['..##.#', '######', '######', '###.##'],
  ['..###..', '#####..', '#####..', '...###.', '...####'],
  ['..##..', '..##..', '######', '######', '.###.#'],
  ['######.', '#######', '.#####.', '....##.'],
  ['.....#', '...#.#', '######', '######', '#####.'],
  ['....#.', '######', '#####.', '.####.', '.####.'],
  ['#####..', '.#####.', '.#####.', '.#.####'],
  ['.##.#..', '######.', '.######', '.#####.'],
  ['.###...', '.####..', '.####..', '#####..', '...####'],
  ['..##...', '######.', '#######', '####...', '#......'],
];
/** 3단계의 안 되는 모양: 동그라미 칸이 10칸(앞의 여덟)이나 8칸, 12칸(뒤의 넷) */
const MIXED_NO = [
  ['###...', '.##...', '######', '#####.', '####..'],
  ['..####', '...###', '######', '#####.', '...##.'],
  ['.##...', '####..', '######', '#####.', '#..##.'],
  ['.##...', '.###..', '.###..', '######', '######'],
  ['..###.', '#####.', '.####.', '.####.', '.##.##'],
  ['...#...', '.######', '#####..', '#####..', '..###..'],
  ['.####.', '######', '.####.', '.####.', '.#..#.'],
  ['.####', '...##', '#####', '#####', '####.'],
  ['#......', '######.', '#######', '.#####.', '....#..'],
  ['...#..', '..####', '.#####', '######', '.#.###'],
  ['.....#.', '....###', '...####', '#######', '.#####.'],
  ['..####', '.#####', '#####.', '.###..', '..###.'],
];
/** 4단계: 동그라미 칸 10칸, 네모 칸 10칸이고 조각 하나를 바꾸면 덮이는 바꾸기가 1~3가지인 모양 */
const SWAP = [
  ['...###', '######', '.####.', '..####', '..###.'],
  ['.####.', '######', '#####.', '####..', '...#..'],
  ['..##..', '.####.', '.####.', '######', '####..'],
  ['..#...', '######', '######', '######', '.#....'],
  ['.#.....', '###....', '#####..', '.#####.', '.######'],
  ['##.....', '#######', '.######', '.####..', '....#..'],
  ['...##..', '...##..', '..#####', '..#####', '######.'],
  ['..#...', '..####', '.#####', '.####.', '######'],
  ['##....', '.#.##.', '.#####', '.#####', '.#####'],
  ['######.', '#######', '.##.###', '....##.'],
  ['.###...', '######.', '.######', '...####', '......#'],
  ['....#..', '..###..', '..#####', '#######', '####...'],
];
/** 5단계의 덮이는 모양: 동그라미 칸이 9칸이나 11칸이고 덮는 방법이 한두 가지뿐이다 */
const TOUGH_YES = [
  ['.##...', '.####.', '######', '######', '.#.#..'],
  ['...#...', '...##..', '.#####.', '.######', '######.'],
  ['#.#...', '####..', '####..', '######', '.####.'],
  ['#####.', '####..', '.####.', '.#####', '....##'],
  ['.#...#', '######', '######', '.####.', '...##.'],
  ['..####', '######', '#.####', '...###', '...##.'],
  ['...###.', '..#####', '######.', '..####.', '..##...'],
  ['..###..', '..#####', '######.', '#####..', '...#...'],
  ['##....', '#####.', '######', '###.#.', '###...'],
  ['...#..', '#..###', '######', '#####.', '.####.'],
];
/** 5단계의 안 되는 모양: 동그라미 칸이 9칸이나 11칸인데, ★ 칸을 덮는 2~5가지 어느 것이든 덮을 수 없는 칸이 생긴다 */
const TOUGH_NO = [
  ['#####..', '#####..', '#######', '.#..#..', '....#..'],
  ['..#....', '.##..#.', '#######', '..#####', '..####.'],
  ['.#####', '...##.', '.###..', '#####.', '#####.'],
  ['.....#.', '.###.#.', '#######', '####.##', '..##...'],
  ['....#..', '#...#..', '#######', '#####..', '.#####.'],
  ['.#####', '.#####', '####..', '...###', '..###.'],
  ['....##.', '.#.###.', '######.', '##.####', '.....##'],
  ['#######', '#######', '...#...', '..###..', '...##..'],
  ['.##..#.', '#######', '####.##', '##.....', '##.....'],
  ['..#....', '####...', '####.##', '#######', '.#...#.'],
];

/** 1단계 첫 판: 가로 5칸 세로 4칸 직사각형 위에 한 칸이 더 붙은 모양(덮는 방법 9가지) */
export const FIRST = ['#....', '####.', '#####', '#####', '#####'];
/** 2단계 직사각형 판 [가로, 세로]: 가로 5칸 세로 4칸, 가로 10칸 세로 2칸, 가로 4칸 세로 5칸 */
export const RECTS = [[5, 4], [10, 2], [4, 5]];

/** 목록마다의 모양 */
export const POOLS = { cover: COVER, mixedYes: MIXED_YES, mixedNo: MIXED_NO, swap: SWAP, toughYes: TOUGH_YES, toughNo: TOUGH_NO };

export function rungOf(level) {
  const rung = LADDER.find((item) => item.level === level);
  if (!rung) throw new Error(`없는 단계예요: ${level}`);
  return rung;
}

/** 그 판 번호가 안 되는 판의 자리인가(안 되는 판이 섞이는 단계에서 여섯 판에 둘) */
export const impossibleAt = (rung, seed) => MIXES.includes(rung.mode) && [1, 4].includes((seed - 1) % 6);

/** 한 번 푼 판은 적어 둔다 */
const solved = new Map();
export function solveOnce(board) {
  const key = boardKey(board);
  if (!solved.has(key)) solved.set(key, solve(board));
  return solved.get(key);
}

/** 목록의 모양 하나를 골라 좌우나 위아래로 뒤집은 판 */
function fromPool(rng, pool, swap = false) {
  const rows = pool[randInt(rng, 0, pool.length - 1)];
  const flips = { mx: rng() < 0.5, my: rng() < 0.5 };
  return transformBoard(boardOfRows(rows, KINDS, swap), flips);
}

/** 그 단계의 판 번호로 만드는 판 */
function boardAt(rung, seed) {
  if (rung.mode === 'rect') {
    const [w, h] = RECTS[(seed - 1) % RECTS.length];
    return rectBoard(w, h);
  }
  if (rung.mode === 'cover' && seed === 1) return boardOfRows(FIRST);
  if (rung.mode === 'swap' && seed === 1) return rectBoard(5, 4, KINDS, true);
  const rng = createRng(seedFrom('tetra', rung.level, seed));
  if (rung.mode === 'cover') return fromPool(rng, COVER);
  if (rung.mode === 'swap') return fromPool(rng, SWAP, true);
  const no = impossibleAt(rung, seed);
  if (rung.mode === 'mixed') return fromPool(rng, no ? MIXED_NO : MIXED_YES);
  return fromPool(rng, no ? TOUGH_NO : TOUGH_YES);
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
  const before = boardAt(rung, seed);
  let next = seed + 1;
  while (sameBoard(boardAt(rung, next), before)) next += 1;
  return next;
}

// ---- 더 작은 판: 조각 두세 개로 덮는 더 작은 모양에서 같은 물음 ----

/** 조각 두세 개로 덮이는 작은 모양(안 되는 판에서 오면 이것을 먼저 낸다) */
const SMALL_YES = [
  { rows: ['###', '.##', '###'], pieces: ['tee', 'bend'] },
  { rows: ['..###', '.####', '#####'], pieces: ['tee', 'bend', 'zig'] },
  { rows: ['.####', '#####', '.###.'], pieces: ['square', 'tee', 'zig'] },
  { rows: ['#####', '####.', '###..'], pieces: ['long', 'tee', 'bend'] },
];
/** 바둑판 색칠로 안 되는 것이 보이는 작은 판(ㅗ자가 하나 들어 있다). 직사각형 판에서 오면 직사각형부터 낸다 */
const SMALL_COLOUR = [
  { rows: ['####', '####'], pieces: ['long', 'tee'] },
  { rows: ['###', '###', '.##'], pieces: ['tee', 'bend'] },
  { rows: ['####', '####', '####'], pieces: ['long', 'tee', 'bend'] },
  { rows: ['####', '####', '####'], pieces: ['square', 'tee', 'zig'] },
];
/** 색은 맞는데, ★ 칸을 덮는 방법을 모두 놓아 보면 덮을 수 없는 칸이 생기는 작은 판 */
const SMALL_CASES = [
  { rows: ['##..', '###.', '.###'], pieces: ['tee', 'zig'] },
  { rows: ['##.#', '####', '.###', '..##'], pieces: ['long', 'tee', 'bend'] },
  { rows: ['.###.', '#####', '.###.', '.#...'], pieces: ['long', 'square', 'tee'] },
];
/** 조각 하나를 바꾸면 덮이는 작은 직사각형(바꾸지 않으면 색칠로 안 되는 것이 보인다) */
const SMALL_SWAP = [
  { rows: ['####', '####', '####'], pieces: ['long', 'square', 'tee'] },
  { rows: ['####', '####', '####'], pieces: ['tee', 'bend', 'zig'] },
  { rows: ['####', '####', '####'], pieces: ['long', 'tee', 'bend'] },
];
export const SMALL = { yes: SMALL_YES, colour: SMALL_COLOUR, cases: SMALL_CASES, swap: SMALL_SWAP };

const smallOf = (item, swap = false) => boardOfRows(item.rows, item.pieces, swap);
const isRect = (board) => board.cells.length === board.w * board.h;

/** 칸들을 감싸는 가장 작은 판(쓰는 조각은 kinds. 쟁반의 차례는 다섯 조각의 차례를 따른다) */
function cropTo(board, cells, kinds) {
  const xs = cells.map((cell) => cell % board.w);
  const ys = cells.map((cell) => Math.floor(cell / board.w));
  const x0 = Math.min(...xs);
  const y0 = Math.min(...ys);
  const w = Math.max(...xs) - x0 + 1;
  const h = Math.max(...ys) - y0 + 1;
  const out = cells.map((cell) => (Math.floor(cell / board.w) - y0) * w + (cell % board.w) - x0).sort((a, b) => a - b);
  return { w, h, cells: out, pieces: KINDS.filter((kind) => kinds.includes(kind)), swap: false };
}

/** 덮이는 판의 덮는 법에서 조각 셋이나 둘을 골라 이어진 것(같은 조각으로 덮는 작은 모양). ㅗ자가 든 것을 앞에 둔다 */
function partsOf(board) {
  const { cover } = solveOnce(board);
  const out = [];
  const seen = new Set();
  for (const size of [3, 2]) {
    const picks = [];
    const choose = (start, chosen) => {
      if (chosen.length === size) {
        picks.push(chosen);
        return;
      }
      for (let i = start; i < cover.length; i++) choose(i + 1, [...chosen, cover[i]]);
    };
    choose(0, []);
    const hasTee = (pick) => Number(pick.some((part) => part.kind === 'tee'));
    picks.sort((a, b) => hasTee(b) - hasTee(a));
    for (const pick of picks) {
      const small = cropTo(
        board,
        pick.flatMap((part) => part.cells),
        pick.map((part) => part.kind),
      );
      if (checkBoard(small) !== null) continue;
      const key = boardKey(small);
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(small);
    }
  }
  return out;
}

/**
 * 더 작은 판들. 같은 판에는 늘 같은 판들이 나온다. 조각이 셋 이하인 판에는 없다.
 *   덮이는 판: 그 판의 한 가지 덮는 법에서 조각 셋이나 둘로 된 이어진 부분(같은 조각, 같은 물음)
 *   조각 하나 바꾸기 판: 조각 셋으로 된 작은 직사각형에서 조각 하나 바꾸기
 *   안 되는 판: 덮이는 작은 판(yes)과, 같은 까닭으로 안 되는 작은 판(no). 색칠로 안 되는 판이면 색칠로 안 되는 작은 판(직사각형 판에서 오면 직사각형부터),
 *     모든 경우를 따져야 아는 판이면 그런 작은 판이다
 * @param {object} origin { mode, board }
 * @returns {{yes: object[], no: object[]}}
 */
export function smallBoards(origin) {
  const { board } = origin;
  if (board.pieces.length <= 3) return { yes: [], no: [] };
  if (board.swap) return { yes: SMALL_SWAP.map((item) => smallOf(item, true)), no: [] };
  const result = solveOnce(board);
  if (result.possible) return { yes: partsOf(board).slice(0, 4), no: [] };
  const yes = SMALL_YES.map((item) => smallOf(item));
  if (result.reason === 'colour') {
    const list = SMALL_COLOUR.map((item) => smallOf(item));
    const rects = list.filter(isRect);
    const others = list.filter((item) => !isRect(item));
    return { yes, no: isRect(board) ? [...rects, ...others] : [...others, ...rects] };
  }
  return { yes, no: SMALL_CASES.map((item) => smallOf(item)) };
}
