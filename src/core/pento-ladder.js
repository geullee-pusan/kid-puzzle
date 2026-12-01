// 다섯 칸 조각으로 직사각형의 사다리(단계)와 판 내기, 더 작은 판. 순수 함수만 둔다.
// (단계, 판 번호) → 판. 같은 번호는 늘 같은 판이다. 목록에서 하나를 시드 난수(rng.js)로 고르고, 좌우나 위아래로 뒤집어 낸다.
//
// 목록은 미리 풀이 프로그램으로 골라 적어 두었다. 테스트가 판마다 끝까지 덮는 방법의 수와 안 되는 까닭을 다른 방법(조각을 정한 차례대로
// 하나씩 놓을 수 있는 자리를 모두 늘어놓고 짝지어 보기)으로 다시 구한다.
//   1단계 세 조각 판(기본): 가로 5칸 세로 3칸(또는 가로 3칸 세로 5칸) 판을 세 조각으로 덮는다. 세 조각으로 덮이는 묶음은 일곱 가지뿐이고
//     묶음마다 덮는 방법이 4가지(한 가지를 돌리고 뒤집은 것)다. 판 번호를 3으로 나눈 나머지가 1인 판(첫 판 포함)은 한 조각을 미리 놓아 두었다
//   2단계 네 조각, 다섯 조각(기본): 가로 5칸 세로 4칸(덮는 방법 8가지 이상인 묶음), 가로 10칸 세로 2칸(두 묶음), 가로 5칸 세로 5칸(16가지 이상)
//   3단계 미리 놓아 둔 판(응용): 조각 몇 개를 미리 놓아 두고 남은 세네 조각으로 덮는다. 여섯 판에 둘은 안 되는 판이다.
//     안 되는 판은 미리 놓아 둔 조각이 빈칸을 막아 1~4칸짜리 빈칸 덩어리가 생긴 판이다(세어 보면 보인다).
//     첫 안 되는 판(2번)은 구석의 한 칸이 막힌 판이다
//   4단계 끝까지 될까요?(응용): 남은 네다섯 조각으로 덮는 방법이 한두 가지뿐이고, 맨 앞의 빈칸을 덮는 자리의 60% 넘게가 끝까지 안 되는 판.
//     그 가운데 몇은 놓자마자 칸 수가 5로 나누어떨어지지 않는 빈칸 덩어리가 생긴다. "끝까지 될까?"를 쓸 수 있다. 모두 되는 판이다
//   5단계 큰 직사각형(도전): 가로 10칸 세로 6칸(열두 조각)이나 세로 5칸(열 조각) 판에 조각을 미리 놓아 두고 이웃한 세 조각에서 다섯 조각이 남은 판.
//     덮는 방법이 한두 가지뿐이다. 모두 되는 판이다
// 가로 12칸이 넘는 판(5×12, 4×15, 3×20)은 1180×820 화면에서 칸이 44픽셀보다 작아져서 내지 않는다("왜 그럴까?"에서 수만 말한다).
import { KINDS, boardKey, boardOfRows, checkBoard, rectBoard, sameBoard, solve, transformBoard } from './pento.js';
import { createRng, randInt, seedFrom } from './rng.js';

/**
 * 사다리.
 *   tag   'basic'(기본) | 'applied'(응용) | 'challenge'(도전). 난이도를 알려 주는 표시일 뿐이다
 *   mode  'three'(세 조각 판) | 'four'(네 조각, 다섯 조각) | 'fixed'(미리 놓아 둔 판) | 'check'(끝까지 될까요?) | 'big'(큰 직사각형) | 'make'
 */
export const LADDER = [
  { level: 1, tag: 'basic', mode: 'three' },
  { level: 2, tag: 'basic', mode: 'four' },
  { level: 3, tag: 'applied', mode: 'fixed' },
  { level: 4, tag: 'applied', mode: 'check' },
  { level: 5, tag: 'challenge', mode: 'big' },
  { level: 6, tag: 'challenge', mode: 'make' },
];

/** 판을 내는 맨 위 단계(그 위는 직접 만들기) */
export const TOP_LEVEL = 5;
export const MAKE_LEVEL = 6;

/** 목록의 조각 글자들을 쟁반의 차례(KINDS)로 */
const kindsOf = (letters) => KINDS.filter((kind) => letters.includes(kind));

// ---- 목록(줄마다 한 글. '#'은 빈칸, 대문자는 그 종류의 조각) ----

/** 1단계: 가로 5칸 세로 3칸을 세 조각으로 덮는 일곱 묶음의 덮는 법(묶음마다 이것을 돌리고 뒤집은 4가지뿐이다) */
const THREE = [
  ['UUPPV', 'UPPPV', 'UUVVV'],
  ['LLLLV', 'PPPLV', 'PPVVV'],
  ['LLLLV', 'LNNNV', 'NNVVV'],
  ['LLLLT', 'LYTTT', 'YYYYT'],
  ['PPUUU', 'PPUYU', 'PYYYY'],
  ['PPPUU', 'PPNNU', 'NNNUU'],
  ['PPFUU', 'PPFFU', 'PFFUU'],
];
/** 2단계: 가로 5칸 세로 4칸을 덮는 방법이 8가지 이상인 네 조각 묶음 */
const FOUR = ['lpyw', 'lpvt', 'lpvy', 'luyf', 'ilpv', 'ilvn', 'ilty', 'ipuv', 'ipuy', 'ipun', 'ipuf', 'lpun', 'lpvz', 'luvy', 'luvf', 'lvnz', 'pvtw'];
/** 2단계: 가로 10칸 세로 2칸을 덮는 네 조각 묶음(이 둘뿐이다) */
const TWO_ROWS = ['ilpy', 'ilpn'];
/** 2단계: 가로 5칸 세로 5칸을 덮는 방법이 16가지 이상인 다섯 조각 묶음 */
const FIVE = ['ilpyw', 'ilpvt', 'ilpvy', 'iluyf', 'ilpun', 'ilpvz', 'iluvy', 'iluvf', 'ilvnz', 'ipvtw', 'lpvyn', 'pvynw', 'ilpuy', 'ilpuf', 'ilpty', 'ilpyz', 'iltyf', 'ipuvz', 'ipuyn', 'ipuyf', 'ivtyn', 'lpunz', 'lptnw', 'lpyzw', 'lvtyw', 'puvnf'];
/** 3단계의 되는 판 */
const FIXED_YES = [
  { rows: ['PPPUUUZZ', '#PPU#UZ#', '#####ZZ#', '########', '###IIIII'], pieces: 'ftlv' },
  { rows: ['####PPUU', '####PPPU', '#####ZUU', '#NNN#ZZZ', 'NNIIIIIZ'], pieces: 'ytw' },
  { rows: ['#PPP#', '##PP#', '#####', '##F#V', '#FFFV', '#FVVV'], pieces: 'nwy' },
  { rows: ['WWPPP', '#WWPP', '##W#L', '####L', '####L', '###LL'], pieces: 'nyz' },
  { rows: ['###P##', '###PP#', '###PP#', '#Y####', 'YYYY##'], pieces: 'lnuf' },
  { rows: ['VVVYYYYW', '##V##YWW', '##V##WWP', '######PP', '######PP'], pieces: 'zilu' },
  { rows: ['###ZZY#', 'L##ZYY#', 'L#ZZ#Y#', 'L####Y#', 'LL#####'], pieces: 'fitp' },
  { rows: ['YYYY###I', 'FY####VI', 'FFF###VI', 'UFU#VVVI', 'UUU####I'], pieces: 'ltp' },
  { rows: ['####NLL', '##T#NNL', '##T##NL', '#TTT#NL', '#######'], pieces: 'ypzv' },
  { rows: ['LLLL#VVV', 'LXZZ###V', 'XXXZ###V', 'UXUZZ###', 'UUU#####'], pieces: 'nyp' },
  { rows: ['NNN####VVV', '##NN#####V', '#########V'], pieces: 'lpiy' },
  { rows: ['FLLLL##', 'FFFWL##', 'VFWW###', 'VWW####', 'VVV####'], pieces: 'zpy' },
  { rows: ['######FFUU', '#######FFU', '#######FUU'], pieces: 'yplw' },
  { rows: ['#####LL', '######L', '###T##L', 'PPPT##L', 'PPTTT##'], pieces: 'yuxf' },
  { rows: ['#####', '#####', '#UU##', '##U##', '#UU##', 'IIIII'], pieces: 'ypnv' },
  { rows: ['#####', '###T#', '#TTT#', '###T#', '###Y#', '#YYYY'], pieces: 'lzip' },
];
/** 3단계 첫 안 되는 판: 오른쪽 위 구석의 한 칸이 막혔다 */
export const FIRST_NO = { rows: ['LL#P#', '#L#PP', '#L#PP', '#L###', '#####', '#####'], pieces: 'vizt' };
/** 3단계의 안 되는 판: 미리 놓아 둔 조각에 막힌 1~4칸짜리 빈칸 덩어리가 있다 */
const FIXED_NO = [
  { rows: ['##UU##', '###UZZ', '##UUZV', '###ZZV', '###VVV'], pieces: 'fil' },
  { rows: ['#####', '##N##', '#NN#Y', '#N##Y', 'UNUYY', 'UUU#Y'], pieces: 'viz' },
  { rows: ['##LLLL', '#####L', '####F#', '###FFF', '#####F'], pieces: 'viyp' },
  { rows: ['NNYYYY##', '#NNNY#F#', '#####FF#', '######FF', '###IIIII'], pieces: 'ulpz' },
  { rows: ['VVV#######', 'VL#IIIII##', 'VLLLL#####'], pieces: 'ynp' },
  { rows: ['LLLLVVV#', 'LNNNV###', 'NN##V###', '####UUU#', '####U#U#'], pieces: 'tzip' },
  { rows: ['PPLLLL#V##', 'PPL####V##', 'P######VVV'], pieces: 'iyn' },
  { rows: ['NN#####', '#NNN###', '#P####L', 'PP#LLLL', 'PPIIIII'], pieces: 'ywv' },
  { rows: ['######PP', '###X##PP', 'UUXXX#TP', 'UNNX##T#', 'UUNNNTTT'], pieces: 'ylz' },
  { rows: ['#LLLL', 'V###L', 'V####', 'VVV##', '#####', '#####'], pieces: 'ufpt' },
  { rows: ['##I##W', '##I#WW', '##IWW#', '##I###', '##I###'], pieces: 'pyvt' },
  { rows: ['Y##NN###', 'YY##NNN#', 'YT#FPPP#', 'YTFFFPP#', 'TTT#F###'], pieces: 'xvl' },
  { rows: ['YYYY###', 'UYU##P#', 'UUU##PP', '#NNN#PP', 'NN#####'], pieces: 'tiw' },
  { rows: ['######', '######', '####PP', '###PPP', 'IIIII#'], pieces: 'vutf' },
  { rows: ['UUU###I', 'U#U###I', 'F#####I', 'FFF###I', '#F####I'], pieces: 'pnyl' },
];
/** 4단계: 덮는 방법이 한두 가지뿐이고 맨 앞의 빈칸을 덮는 자리 대부분이 끝까지 안 되는 판 */
const CHECK = [
  { rows: ['######', '######', '###PP#', '###PPP', '#IIIII'], pieces: 'vzyu' },
  { rows: ['ZZ###', 'YZ###', 'YZZ##', 'YY###', 'Y####', '#####'], pieces: 'pwti' },
  { rows: ['########', '#UU#ZZN#', '##U#ZNNP', '#UUZZNPP', '#####NPP'], pieces: 'ilvy' },
  { rows: ['LL####', 'L#####', 'L#####', 'L#####', '######'], pieces: 'twiyp' },
  { rows: ['VVV####', '##V####', '##V##T#', '#####T#', '####TTT'], pieces: 'ylpfu' },
  { rows: ['##PPP', '###PP', '####V', '####V', '##VVV', '#####'], pieces: 'inyw' },
  { rows: ['#####', '#####', 'NN###', 'TNNN#', 'TTT##', 'T####'], pieces: 'pyui' },
  { rows: ['##ZZ###', '###Z###', '##LZZ##', '##LLLL#', '#######'], pieces: 'iuynf' },
  { rows: ['######', '######', '#T####', '#TNN##', 'TTTNNN'], pieces: 'wpfl' },
  { rows: ['####I', '####I', '####I', '####I', '####I', '#####'], pieces: 'fnuyp' },
  { rows: ['######ZY', '####ZZZY', 'T###ZWYY', 'TTT##WWY', 'T#####WW'], pieces: 'plif' },
  { rows: ['#####', '#####', '#####', '##W##', '#WWPP', 'WWPPP'], pieces: 'yzln' },
  { rows: ['LLLL######', 'LPP#######', 'PPP#######', 'IIIII#####'], pieces: 'vufyw' },
  { rows: ['YYYYF##', '#YFFF##', '###F###', '#######', '#######'], pieces: 'tipnu' },
];
/** 5단계: 가로 10칸 판에서 이웃한 세 조각에서 다섯 조각이 남은 판(덮는 방법이 한두 가지) */
const BIG = [
  { rows: ['F####WWTTT', 'FFF##XWWTI', '#F##XXXWTI', '###ZZXVVVI', '#U#UZPPPVI', '#UUUZZPPVI'], pieces: 'lny' },
  { rows: ['IIIIIFF###', 'TTTNNNFF##', 'LTNN##F###', 'LTXUU#####', 'LXXXU##Y##', 'LLXUUYYYY#'], pieces: 'vpwz' },
  { rows: ['PZZIIIII##', 'PPZ######Y', 'PPZZF###YY', 'UUXFF####Y', 'UXXXFF###Y', 'UUX#######'], pieces: 'ntwvl' },
  { rows: ['TTT#######', 'LT########', 'LTY#NN####', 'LYYYYNNNPP', 'LLIIIIIPPP'], pieces: 'fwux' },
  { rows: ['V#########', 'V####Y###I', 'VVV##Y#X#I', 'PZZWYYXXXI', 'PPZWWYUXUI', 'PPZZWWUUUI'], pieces: 'lfnt' },
  { rows: ['L#####UUUI', 'LW####UXUI', 'LWW###XXXI', 'LLWW###X#I', 'PPPY#####I', 'PPYYYY####'], pieces: 'vnzft' },
  { rows: ['########NN', '#Z####NNNF', '#ZZZ#PPFFF', '###Z#PPUFU', '######PUUU'], pieces: 'lvtiy' },
  { rows: ['IIIIIFZZPP', '#YYYYFFZPP', '##TYFFWZZP', '##TTTWWXUU', '##T#WWXXXU', '#######XUU'], pieces: 'lvn' },
  { rows: ['PPTTT###UU', 'PPPT#####U', 'VVVTW###UU', 'VZZWW####L', 'VZWWNNLLLL', 'ZZNNNIIIII'], pieces: 'xfy' },
  { rows: ['PNNNYYYY##', 'PPFNNYWW##', 'PPFFLWW###', 'VFFTLW####', 'VTTTL#####', 'VVVTLL####'], pieces: 'iuzx' },
  { rows: ['########PP', '#######XPP', '###FF#XXXP', '##FFTTTXZV', '##UFUTZZZV', '##UUUTZVVV'], pieces: 'lyinw' },
  { rows: ['Y########I', 'Y########I', 'YYW#TTT#VI', 'YWWPPT##VI', 'WWPPPTVVVI'], pieces: 'lunz' },
  { rows: ['PPZZIIIII#', 'PPPZTTT###', 'LLXZZT####', 'LXXXVT####', 'LUXUV#####', 'LUUUVVV###'], pieces: 'wfny' },
  { rows: ['##########', 'Y######N##', 'Y#T####NZZ', 'YYT#W#NNZV', 'YTTTWWNZZV', 'IIIIIWWVVV'], pieces: 'luxpf' },
  { rows: ['UUXFF#####', 'UXXXFF####', 'UUXTF#####', 'PPPT######', 'PPTTT#####'], pieces: 'zyiln' },
  { rows: ['NYYYYW####', 'NZZYWW####', 'NNZWW###X#', 'TNZZPP#XXX', 'TTTPPP#UXU', 'TIIIII#UUU'], pieces: 'vfl' },
];

/** 목록마다의 판 */
export const POOLS = { three: THREE, four: FOUR, twoRows: TWO_ROWS, five: FIVE, fixedYes: FIXED_YES, fixedNo: FIXED_NO, check: CHECK, big: BIG };

export function rungOf(level) {
  const rung = LADDER.find((item) => item.level === level);
  if (!rung) throw new Error(`없는 단계예요: ${level}`);
  return rung;
}

/** 그 판 번호가 안 되는 판의 자리인가(미리 놓아 둔 판에서 여섯 판에 둘) */
export const impossibleAt = (rung, seed) => rung.mode === 'fixed' && [1, 4].includes((seed - 1) % 6);

/** 한 번 푼 판은 적어 둔다 */
const solved = new Map();
export function solveOnce(board) {
  const key = boardKey(board);
  if (!solved.has(key)) solved.set(key, solve(board));
  return solved.get(key);
}

/** 목록의 판 하나 */
const boardOfItem = (item) => boardOfRows(item.rows, kindsOf(item.pieces));

/** 세 조각 판: 덮는 법의 줄에서 keep에 든 종류만 미리 놓아 둔 판 */
function threeBoard(rows, keep) {
  const kinds = kindsOf([...new Set(rows.join('').toLowerCase())].join(''));
  const marked = rows.map((row) => [...row].map((mark) => (keep.includes(mark.toLowerCase()) ? mark : '#')).join(''));
  return boardOfRows(marked, kinds.filter((kind) => !keep.includes(kind)));
}

/** 그 단계의 판 번호로 만드는 판 */
function boardAt(rung, seed) {
  const rng = createRng(seedFrom('pento', rung.level, seed));
  const flips = () => ({ mx: rng() < 0.5, my: rng() < 0.5 });
  if (rung.mode === 'three') {
    // 첫 판: ㄷ자 모양 컵, 깃발, 모서리 묶음에서 모서리를 미리 놓아 둔 판
    if (seed === 1) return threeBoard(THREE[0], ['v']);
    const rows = THREE[randInt(rng, 0, THREE.length - 1)];
    const kinds = kindsOf([...new Set(rows.join('').toLowerCase())].join(''));
    const keep = (seed - 1) % 3 === 0 ? [kinds[randInt(rng, 0, kinds.length - 1)]] : [];
    return transformBoard(threeBoard(rows, keep), { ...flips(), tr: rng() < 0.5 });
  }
  if (rung.mode === 'four') {
    if (seed === 1) return rectBoard(5, 4, kindsOf(FOUR[0]));
    const kind = (seed - 1) % 3;
    if (kind === 1) return rectBoard(10, 2, kindsOf(TWO_ROWS[randInt(rng, 0, TWO_ROWS.length - 1)]));
    if (kind === 2) return rectBoard(5, 5, kindsOf(FIVE[randInt(rng, 0, FIVE.length - 1)]));
    const letters = FOUR[randInt(rng, 0, FOUR.length - 1)];
    return rng() < 0.5 ? rectBoard(5, 4, kindsOf(letters)) : rectBoard(4, 5, kindsOf(letters));
  }
  if (rung.mode === 'fixed') {
    if (seed === 2) return boardOfItem(FIRST_NO);
    const pool = impossibleAt(rung, seed) ? FIXED_NO : FIXED_YES;
    return transformBoard(boardOfItem(pool[randInt(rng, 0, pool.length - 1)]), flips());
  }
  const pool = rung.mode === 'check' ? CHECK : BIG;
  return transformBoard(boardOfItem(pool[randInt(rng, 0, pool.length - 1)]), flips());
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

// ---- 더 작은 판: 쟁반의 조각이 하나둘 적은 같은 판(한 가지 덮는 법에서 조각을 더 미리 놓아 둔다) ----

/** 막힌 빈칸 덩어리가 있는 작은 안 되는 판(한두 칸이 막혔다) */
const SMALL_NO = [
  { rows: ['#####', '##UUU', '##U#U'], pieces: 'py' },
  { rows: ['#####', 'UUU##', 'U#U##'], pieces: 'np' },
  { rows: ['V####', 'V##T#', 'VVVT#', '##TTT'], pieces: 'wp' },
  { rows: ['##ZZY', '##Z#Y', '#ZZYY', '####Y'], pieces: 'pl' },
  { rows: ['#####', '###NN', '#NNN#'], pieces: 'lv' },
];
export const SMALL = { no: SMALL_NO };

/** 되는 작은 판: 세 조각 판에서 한 조각을 미리 놓아 둔 판 */
const smallYes = () => THREE.map((rows, at) => threeBoard(rows, [kindsOf([...new Set(rows.join('').toLowerCase())].join(''))[at % 3]]));

/** 판의 한 가지 덮는 법에서 쟁반의 조각을 more개 더 미리 놓아 둔 판들(남는 조각이 둘 이상) */
function fewerOf(board, more) {
  const { cover } = solveOnce(board);
  const out = [];
  const choose = (start, chosen) => {
    if (chosen.length === more) {
      const keep = new Set(chosen.map((item) => item.kind));
      const fixed = [...board.fixed, ...chosen.map((item) => ({ kind: item.kind, cells: item.cells.slice() }))].sort((a, b) => a.cells[0] - b.cells[0]);
      const small = { w: board.w, h: board.h, pieces: board.pieces.filter((kind) => !keep.has(kind)), fixed };
      if (checkBoard(small) === null) out.push(small);
      return;
    }
    for (let i = start; i < cover.length; i++) choose(i + 1, [...chosen, cover[i]]);
  };
  choose(0, []);
  return out;
}

/**
 * 더 작은 판들. 같은 판에는 늘 같은 판들이 나온다. 쟁반의 조각이 둘 이하인 판에는 없다.
 *   되는 판: 그 판의 한 가지 덮는 법에서 조각 하나(남는 조각이 넷 이상이면 둘까지)를 더 미리 놓아 둔 같은 판
 *   안 되는 판: 되는 작은 판(세 조각 판에서 한 조각을 미리 놓아 둔 판)과, 막힌 빈칸 덩어리로 안 되는 작은 판(까닭이 막힌 덩어리일 때)
 * @param {object} origin { mode, board }
 * @returns {{yes: object[], no: object[]}}
 */
export function smallBoards(origin) {
  const { board } = origin;
  if (board.pieces.length <= 2) return { yes: [], no: [] };
  const result = solveOnce(board);
  if (result.possible) {
    const yes = [...fewerOf(board, 1), ...(board.pieces.length >= 4 ? fewerOf(board, 2) : [])];
    return { yes: yes.slice(0, 6), no: [] };
  }
  return { yes: smallYes(), no: result.reason === 'hole' ? SMALL_NO.map(boardOfItem) : [] };
}
