// 같은 모양 다시 만들기의 사다리(단계)와 판 내기, 더 작은 판. 순수 함수만 둔다.
// (단계, 판 번호) → 판. 같은 번호는 늘 같은 판이다. 목록에서 판 하나를 시드 난수(rng.js)로 고르고, 좌우나 위아래로 뒤집어 낸다.
//
// 모양 목록은 미리 풀이 프로그램으로 골라 적어 두었다(다섯 칸 조각 둘을 변으로 붙인 10칸, 가로 6칸·세로 4칸 안).
// 처음 두 조각은 글자로 적었다(글자가 종류). 테스트가 판마다 덮는 짝과 안 되는 까닭을 다른 방법(맨 앞 빈칸부터 덮는 되짚기)으로 다시 구한다.
//   1단계 새 조각 둘(기본): 쓸 조각 둘을 정해 준다. 두 조각을 놓을 수 있는 자리가 모두 합쳐 3~8개인 모양이다
//   2단계 짝 찾기(기본): 쟁반에 조각 다섯. 하나는 꼭 쓸 조각으로 정해 두었고, 쟁반에서 덮는 짝은 그 조각이 든 하나뿐이다
//   3단계 둘 고르기(응용): 쟁반에 조각 다섯이나 여섯. 덮는 짝은 하나뿐이다. 나머지 조각도 모양 어딘가에는 들어간다
//   4단계 이 둘로 될까요?(응용): 정해 준 두 조각으로 덮이는 판과 안 되는 판이 섞인다. 안 되는 판은 한 조각이 어디에도 들어가지 않거나(nofit),
//     두 조각 어느 것도 닿지 못하는 칸이 한두 칸 있는(dead) 판뿐이다. "덮을 수 있는 칸 보기"로 조각마다 보면 보인다
//   5단계 모두 찾기(도전): 쟁반에 처음 두 조각이 아닌 열 가지. 덮는 짝이 2~4가지다. 모두 찾으면 끝나고, 하나를 찾은 뒤에는 "여기까지 할래요"
// 안 되는 판이 섞이는 단계(4단계)에서는 여섯 판에 둘(판 번호를 6으로 나눈 나머지가 2와 5)이고, 연달아 나오지 않는다.
import { KINDS, boardKey, boardOfRows, copyBoard, otherKinds, pairsIn, placementsOf, sameBoard, solve, transformBoard } from './remake.js';
import { createRng, randInt, seedFrom } from './rng.js';

/**
 * 사다리.
 *   tag   'basic'(기본) | 'applied'(응용) | 'challenge'(도전). 난이도를 알려 주는 표시일 뿐이다
 *   mode  'given'(새 조각 둘) | 'partner'(짝 찾기) | 'choose'(둘 고르기) | 'maybe'(이 둘로 될까요?) | 'all'(모두 찾기) | 'make'
 */
export const LADDER = [
  { level: 1, tag: 'basic', mode: 'given' },
  { level: 2, tag: 'basic', mode: 'partner' },
  { level: 3, tag: 'applied', mode: 'choose' },
  { level: 4, tag: 'applied', mode: 'maybe' },
  { level: 5, tag: 'challenge', mode: 'all' },
  { level: 6, tag: 'challenge', mode: 'make' },
];

/** 판을 내는 맨 위 단계(그 위는 직접 만들기) */
export const TOP_LEVEL = 5;
export const MAKE_LEVEL = 6;

// ---- 판 목록(rows: 줄마다 한 글, 글자는 처음 두 조각의 종류, '.'은 판 밖. tray: 쟁반의 조각, must: 꼭 쓸 조각) ----

/** 1단계 첫 판: 막대와 깃발로 만든 모양을 ㄱ자와 모서리로 */
export const FIRST = { rows: ['iiiii', '...pp', '..ppp'], tray: ['l', 'v'] };

/** 1단계: 쓸 조각 둘(덮인다) */
const GIVEN = [
  FIRST,
  { rows: ['llll', 'luuu', '.u.u'], tray: ['v', 'f'] },
  { rows: ['ww....', '.wwt..', '..wttt', '...t..'], tray: ['y', 'n'] },
  { rows: ['l...', 'llll', '.ppp', '..pp'], tray: ['u', 'w'] },
  { rows: ['uuuv', 'u.uv', '.vvv'], tray: ['l', 'p'] },
  { rows: ['pp..', 'ppff', 'pff.', '..f.'], tray: ['n', 'z'] },
  { rows: ['l...', 'llll', 'yyyy', '.y..'], tray: ['t', 'z'] },
  { rows: ['v....', 'vyyyy', 'vvvy.'], tray: ['t', 'n'] },
  { rows: ['vvv.', 'v.ww', 'vww.', '.w..'], tray: ['n', 'f'] },
  { rows: ['llll', 'nn.l', '.nnn'], tray: ['p', 'u'] },
  { rows: ['ff....', '.ffnnn', '.fnn..'], tray: ['y', 'z'] },
  { rows: ['iiiii.', '..nnn.', '....nn'], tray: ['y', 'f'] },
  { rows: ['z.....', 'zzzf..', '..zfff', '....f.'], tray: ['l', 'y'] },
  { rows: ['l...v', 'llllv', '..vvv'], tray: ['p', 'z'] },
];

/** 2단계: 쟁반에 다섯, 꼭 쓸 조각 하나. 덮는 짝은 그 조각이 든 하나뿐이다 */
const PARTNER = [
  { rows: ['t...', 'ttt.', 'tppp', '.pp.'], tray: ['v', 'n', 'z', 'w', 'f'], must: 'f' },
  { rows: ['z....', 'zzzpp', '..zpp', '...p.'], tray: ['l', 'u', 'y', 'n', 'f'], must: 'f' },
  { rows: ['yyyyw', '..yww', '..ww.'], tray: ['i', 'l', 'p', 'u', 't'], must: 'p' },
  { rows: ['t....', 'tttnn', 'tnnn.'], tray: ['l', 'u', 'v', 'y', 'w'], must: 'y' },
  { rows: ['l...', 'lu.u', 'luuu', 'll..'], tray: ['v', 't', 'y', 'z', 'x'], must: 'y' },
  { rows: ['pppw..', '.ppww.', '....ww'], tray: ['l', 'u', 'y', 'n', 'z'], must: 'n' },
  { rows: ['...f.', 'wwff.', '.wwff', '..w..'], tray: ['l', 'v', 't', 'y', 'x'], must: 'y' },
  { rows: ['y...', 'y.f.', 'yyff', 'yff.'], tray: ['l', 'u', 't', 'z', 'x'], must: 'l' },
  { rows: ['.xnn..', 'xxxnnn', '.x....'], tray: ['l', 't', 'y', 'w', 'f'], must: 'y' },
  { rows: ['pppl.', '.ppl.', '...l.', '...ll'], tray: ['t', 'y', 'n', 'z', 'f'], must: 'y' },
  { rows: ['pp..', 'pp..', 'pnnn', 'nn..'], tray: ['l', 'u', 'v', 'y', 'w'], must: 'l' },
  { rows: ['wwnn..', '.wwnnn', '..w...'], tray: ['i', 'l', 'v', 't', 'y'], must: 'y' },
];

/** 3단계: 쟁반에 다섯이나 여섯. 덮는 짝은 하나뿐이다 */
const CHOOSE = [
  { rows: ['.y...', 'yyt..', '.yttt', '.yt..'], tray: ['l', 'u', 'v', 'n', 'x'] },
  { rows: ['yyyy.', '.yzz.', '...z.', '...zz'], tray: ['l', 'p', 't', 'w', 'f'] },
  { rows: ['uu..', '.upp', 'uupp', '..p.'], tray: ['v', 't', 'y', 'n', 'x'] },
  { rows: ['vvv...', '..vf..', '..vfff', '....f.'], tray: ['l', 'p', 'y', 'n', 'z'] },
  { rows: ['l...', 'lw..', 'lww.', 'llww'], tray: ['p', 't', 'y', 'n', 'x'] },
  { rows: ['yyyy.', '..yf.', '..ff.', '...ff'], tray: ['l', 'u', 'v', 't', 'z'] },
  { rows: ['nn...', '.nnnl', '.llll'], tray: ['p', 'v', 't', 'y', 'z'] },
  { rows: ['wwff.', '.wwff', '..wf.'], tray: ['l', 'p', 'u', 'y', 'z'] },
  { rows: ['llll', '.ppl', '.ppp'], tray: ['u', 'v', 't', 'y', 'n'] },
  { rows: ['n...', 'nnp.', '.npp', '.npp'], tray: ['u', 'v', 'z', 'w', 'x'] },
  { rows: ['vvvpp.', '..vppp', '..v...'], tray: ['i', 'l', 'n', 'z', 'w'] },
  { rows: ['ww...', '.wwpp', '..wpp', '...p.'], tray: ['u', 'v', 'n', 'z', 'f'] },
  { rows: ['ll...', '.lt..', '.lttt', '.lt..'], tray: ['y', 'n', 'z', 'w', 'f', 'x'] },
  { rows: ['ffnn..', '.ffnnn', '.f....'], tray: ['i', 'l', 'u', 'v', 't', 'y'] },
  { rows: ['ppf..', 'ppfff', 'p..f.'], tray: ['l', 'v', 't', 'y', 'n', 'w'] },
  { rows: ['uuuy.', 'u.uyy', '...y.', '...y.'], tray: ['l', 'p', 't', 'n', 'w', 'x'] },
];

/** 4단계의 덮이는 판 */
const MAYBE_YES = [
  { rows: ['iiiii', '.ppp.', '..pp.'], tray: ['t', 'w'] },
  { rows: ['ttt..', '.tz..', '.tzzz', '....z'], tray: ['l', 'p'] },
  { rows: ['vvv..', '..vpp', '..vpp', '....p'], tray: ['t', 'n'] },
  { rows: ['yyyy.', '..yf.', '..fff', '..f..'], tray: ['l', 't'] },
  { rows: ['llll.', 'lyyyy', '...y.'], tray: ['p', 'x'] },
  { rows: ['p...', 'pp..', 'ppnn', 'nnn.'], tray: ['l', 'f'] },
  { rows: ['y...', 'yy.z', 'yzzz', 'yz..'], tray: ['l', 'u'] },
  { rows: ['tttpp', '.tppp', '.t...'], tray: ['i', 'l'] },
  { rows: ['nnn...', '..nn..', '..yyyy', '....y.'], tray: ['v', 'f'] },
  { rows: ['nn....', '.nnn..', '..llll', '.....l'], tray: ['z', 'w'] },
];

/** 4단계의 안 되는 판: 두 조각 어느 것도 닿지 못하는 칸이 있다(앞의 여덟), 한 조각이 어디에도 들어가지 않는다(뒤의 다섯) */
const MAYBE_NO = [
  { rows: ['..ww.', 'vvvww', '..v.w', '..v..'], tray: ['t', 'z'] },
  { rows: ['...l..', 'llllf.', '...fff', '...f..'], tray: ['p', 't'] },
  { rows: ['yyyy.', '.y.p.', '...pp', '...pp'], tray: ['l', 'n'] },
  { rows: ['z.....', 'zzz...', '..zppp', '....pp'], tray: ['l', 'n'] },
  { rows: ['yyyy.', '.y...', '.nnn.', '...nn'], tray: ['v', 'z'] },
  { rows: ['wnnn.', 'ww.nn', '.ww..'], tray: ['l', 'f'] },
  { rows: ['vvv...', '..vppp', '..vpp.'], tray: ['y', 'w'] },
  { rows: ['.ff..', 'ff...', '.fnnn', '.nn..'], tray: ['v', 'y'] },
  { rows: ['f...', 'fff.', 'lf..', 'llll'], tray: ['i', 'u'] },
  { rows: ['nnn..', '..nnz', '..zzz', '..z..'], tray: ['i', 'w'] },
  { rows: ['.nn..', 'ffnnn', '.ff..', '.f...'], tray: ['y', 'z'] },
  { rows: ['v.....', 'viiiii', 'vvv...'], tray: ['y', 'x'] },
  { rows: ['iiiii', '.ff..', '..ff.', '..f..'], tray: ['y', 'x'] },
];

/** 5단계: 덮는 짝이 2~4가지인 모양(쟁반은 처음 두 조각이 아닌 열 가지) */
const ALL = [
  { rows: ['zvvv', 'zzzv', '..zv'] },
  { rows: ['yyyy', '.uyu', '.uuu'] },
  { rows: ['wvvv', 'ww.v', '.wwv'] },
  { rows: ['llll.', '.nnl.', '..nnn'] },
  { rows: ['uux.', 'uxxx', 'uux.'] },
  { rows: ['l...', 'llll', 'uuu.', 'u.u.'] },
  { rows: ['llll.', 'lyyyy', '..y..'] },
  { rows: ['y...', 'yyzz', 'y.z.', 'yzz.'] },
  { rows: ['.f..', 'wfff', 'wwf.', '.ww.'] },
  { rows: ['yyyyt', '.yttt', '....t'] },
  { rows: ['l...', 'lpp.', 'lppp', 'll..'] },
  { rows: ['nnnff.', '..nnff', '....f.'] },
  { rows: ['llll.', '..fl.', '..fff', '...f.'] },
];

/** 목록마다의 판(테스트가 쓴다) */
export const POOLS = { given: GIVEN, partner: PARTNER, choose: CHOOSE, maybeYes: MAYBE_YES, maybeNo: MAYBE_NO, all: ALL };

/** 목록의 판 하나 → 판 */
export function boardOfItem(item, goal) {
  if (goal === 'all') {
    const board = boardOfRows(item.rows, [], { goal });
    board.pieces = otherKinds(board);
    return board;
  }
  return boardOfRows(item.rows, item.tray, { must: item.must ?? null, goal });
}

export function rungOf(level) {
  const rung = LADDER.find((item) => item.level === level);
  if (!rung) throw new Error(`없는 단계예요: ${level}`);
  return rung;
}

/** 그 판 번호가 안 되는 판의 자리인가(4단계에서 여섯 판에 둘) */
export const impossibleAt = (rung, seed) => rung.mode === 'maybe' && [1, 4].includes((seed - 1) % 6);

/** 한 번 푼 판은 적어 둔다 */
const solved = new Map();
export function solveOnce(board) {
  const key = `${boardKey(board)}:${board.cells.join('.')}`;
  if (!solved.has(key)) solved.set(key, solve(board));
  return solved.get(key);
}

/** 목록의 판 하나를 골라 좌우나 위아래로 뒤집은 판 */
function fromPool(rng, pool, goal) {
  const item = pool[randInt(rng, 0, pool.length - 1)];
  const flips = { mx: rng() < 0.5, my: rng() < 0.5 };
  return transformBoard(boardOfItem(item, goal), flips);
}

const GOAL_OF = { given: 'cover', partner: 'cover', choose: 'cover', maybe: 'maybe', all: 'all' };

/** 그 단계의 판 번호로 만드는 판 */
function boardAt(rung, seed) {
  if (rung.mode === 'given' && seed === 1) return boardOfItem(FIRST, 'cover');
  const rng = createRng(seedFrom('remake', rung.level, seed));
  if (rung.mode === 'maybe') return fromPool(rng, impossibleAt(rung, seed) ? MAYBE_NO : MAYBE_YES, 'maybe');
  return fromPool(rng, POOLS[rung.mode], GOAL_OF[rung.mode]);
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

// ---- 더 작은 판: 같은 모양에서 고를 조각이 더 적은 판 ----

/** 덮는 짝의 두 조각 가운데 꼭 쓸 조각으로 삼을 것: 모양 안에 놓을 자리가 더 많은 조각(같으면 쟁반의 앞 조각) */
function mustOf(board, kinds) {
  const [a, b] = kinds;
  return placementsOf(board, b).length > placementsOf(board, a).length ? b : a;
}

/** 같은 모양, 정해 준 두 조각 */
const givenOf = (board, kinds) => ({ ...copyBoard(board), pieces: KINDS.filter((kind) => kinds.includes(kind)), must: null, goal: 'cover' });

/**
 * 더 작은 판들. 같은 판에는 늘 같은 판들이 나온다.
 *   둘 고르기: 같은 모양에서 꼭 쓸 조각을 정한 쟁반(덫 하나를 뺀다), 그다음 정해 준 두 조각
 *   짝 찾기: 같은 모양에서 정해 준 두 조각
 *   새 조각 둘: 더 작은 판이 없다
 *   될까요: 되는 판이면 같은 모양과 두 조각(덮기만 하면 되는 판). 안 되는 판이면 되는 판(4단계 목록)과, 한 조각이 어디에도 들어가지 않는 판
 *   모두 찾기(직접 만든 판도): 같은 모양에서 쟁반을 줄여 찾을 짝이 더 적은 판(짝이 하나 남을 때까지)
 * @param {object} origin { board }
 * @returns {{yes: object[], no: object[]}}
 */
export function smallBoards(origin) {
  const { board } = origin;
  const result = solveOnce(board);
  if (board.goal === 'cover') {
    if (board.pieces.length <= 2 || !result.possible) return { yes: [], no: [] };
    const { kinds } = result.pairs[0];
    if (board.must !== null) return { yes: [givenOf(board, kinds)], no: [] };
    const must = mustOf(board, kinds);
    const decoys = board.pieces.filter((kind) => !kinds.includes(kind));
    const tray = [...kinds, ...decoys.slice(0, Math.max(1, decoys.length - 1))];
    const partner = { ...copyBoard(board), pieces: board.pieces.filter((kind) => tray.includes(kind)), must, goal: 'cover' };
    return { yes: [partner, givenOf(board, kinds)].filter((item) => solveOnce(item).pairs.length === 1), no: [] };
  }
  if (board.goal === 'maybe') {
    if (result.possible) return { yes: [givenOf(board, board.pieces)], no: [] };
    const yes = MAYBE_YES.slice(0, 3).map((item) => boardOfItem(item, 'maybe'));
    const no = MAYBE_NO.map((item) => boardOfItem(item, 'maybe')).filter((item) => solveOnce(item).why.reason === 'nofit' && item.cells.join() !== board.cells.join());
    return { yes, no: no.slice(0, 3) };
  }
  // 모두 찾기: 앞의 짝 k개의 조각만 남긴 쟁반에서 짝이 꼭 k개인 판
  const yes = [];
  for (let k = result.pairs.length - 1; k >= 1; k--) {
    const kinds = new Set(result.pairs.slice(0, k).flatMap((pair) => pair.kinds));
    const small = { ...copyBoard(board), pieces: board.pieces.filter((kind) => kinds.has(kind)) };
    if (solveOnce(small).pairs.length === k && !yes.some((item) => sameBoard(item, small))) yes.push(small);
  }
  return { yes, no: [] };
}
