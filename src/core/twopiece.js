// 두 조각으로 가르기의 판과 풀이. 순수 함수만 둔다.
// 판: 가로 w, 세로 h인 모눈. 칸마다 그림의 종류(0부터) 또는 -1(빈칸)을 적는다(pics). 그림은 종류마다 꼭 두 개씩 있다.
// 모눈을 칸 사이의 선을 따라 갈라 두 조각을 만든다. 조각마다 칸이 옆으로(변으로) 이어져 있어야 하고, 두 조각이 모든 칸을 나눠 가진다.
// 조각마다 그림이 종류마다 하나씩 들면 된다. 두 조각의 크기와 모양은 달라도 된다.
//
// 화면에서는 칸을 칠해 가른다: 칸마다 색 0(노랑) 또는 1(파랑). 같은 색끼리 이어진 덩이 하나가 한 조각이다.
//
// 풀이 프로그램: 같은 종류의 그림 둘은 늘 서로 다른 조각에 든다(종류마다 두 개뿐이라서). 그래서 첫 종류의 첫 그림이 든 조각을 A라 하고,
//   A를 그 칸에서부터 한 칸씩 키워 모든 경우를 따진다(A에 넣을 칸과 넣지 않을 칸을 A의 둘레에서 하나씩 정한다).
//   A에 그림 하나를 넣으면 그 짝은 넣지 않는다. 넣지 않기로 한 칸들이 A 밖에서 서로 이어질 수 없으면 그 갈래를 버린다.
//   칸이 25개(5×5)까지라 칸들을 수 하나의 비트로 적는다.
//
// 안 되는 판의 까닭(아이가 볼 수 있는 것): 가르는 선은 판 가장자리의 두 곳에 닿거나(가장자리에서 가장자리로), 한 곳에도 닿지 않는다(안에서 닫힌 고리).
//   그래서 가장자리 칸을 한 바퀴 따라 읽으면 조각은 두 번 바뀌거나 한 번도 바뀌지 않는다.
//   가장자리를 두 곳에서 끊어 짝을 모두 가를 수 없으면 판을 가를 수 없다('rim').
//   가장자리를 따라 읽을 때 짝 셋이 저마다 나란히(사이에 다른 그림 없이) 있으면 그렇다: 짝마다 그 사이에서 끊어야 하니 세 곳이 필요하다.

export const MIN_SIDE = 2;
export const MAX_SIDE = 5;
/** 그림의 종류 수(직접 만들기에서 고를 수 있는 것) */
export const KINDS = 6;

const isInt = (value) => Number.isInteger(value);

/** 판이 쓸 수 있는 값인가. 쓸 수 있으면 null, 아니면 까닭(개발용 글). open이 참이면 짝이 덜 놓인 종류가 있어도 된다(직접 만들기에서 놓는 중인 판) */
export function checkBoard(board, { open = false } = {}) {
  if (!board || typeof board !== 'object') return '판이 없어요';
  const { w, h, pics } = board;
  if (!isInt(w) || !isInt(h) || w < MIN_SIDE || h < MIN_SIDE || w > MAX_SIDE || h > MAX_SIDE) return '크기가 맞지 않아요';
  if (!Array.isArray(pics) || pics.length !== w * h || !pics.every((kind) => isInt(kind) && kind >= -1 && kind < KINDS)) return '그림이 맞지 않아요';
  const counts = new Array(KINDS).fill(0);
  for (const kind of pics) if (kind >= 0) counts[kind] += 1;
  if (counts.some((value) => value > 2)) return '한 종류는 두 개까지예요';
  if (open) return null;
  if (counts.some((value) => value === 1)) return '종류마다 두 개씩 있어야 해요';
  if (counts.filter((value) => value === 2).length < 2) return '그림이 두 종류 이상 있어야 해요';
  return null;
}

export function copyBoard(board) {
  return { w: board.w, h: board.h, pics: board.pics.slice() };
}

/** 판을 부르는 이름(같은 판은 같은 이름) */
export const boardKey = (board) => `${board.w}x${board.h}:${board.pics.join(',')}`;
export const sameBoard = (a, b) => boardKey(a) === boardKey(b);

/** 판에 있는 종류들(작은 것부터) */
export function kindsOf(board) {
  return [...new Set(board.pics.filter((kind) => kind >= 0))].sort((a, b) => a - b);
}

/** 종류마다 그림이 놓인 두 칸 */
export function pairsOf(board) {
  return kindsOf(board).map((kind) => board.pics.flatMap((value, cell) => (value === kind ? [cell] : [])));
}

/** 칸마다 옆 칸들(위, 왼쪽, 오른쪽, 아래) */
export function neighborsOf(w, h) {
  const list = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const near = [];
      if (y > 0) near.push((y - 1) * w + x);
      if (x > 0) near.push(y * w + x - 1);
      if (x < w - 1) near.push(y * w + x + 1);
      if (y < h - 1) near.push((y + 1) * w + x);
      list.push(near);
    }
  }
  return list;
}

/**
 * 칠한 칸들을 조각(같은 색끼리 이어진 덩이)으로 나눈다.
 * @param {object} board 판
 * @param {number[]} colors 칸마다 0 또는 1
 * @returns {{color: number, cells: number[]}[]} 조각들(가장 작은 칸 번호의 차례)
 */
export function piecesOf(board, colors) {
  const near = neighborsOf(board.w, board.h);
  const seen = new Array(board.w * board.h).fill(false);
  const pieces = [];
  for (let start = 0; start < seen.length; start++) {
    if (seen[start]) continue;
    const color = colors[start];
    const cells = [];
    const stack = [start];
    seen[start] = true;
    while (stack.length > 0) {
      const cell = stack.pop();
      cells.push(cell);
      for (const next of near[cell]) {
        if (!seen[next] && colors[next] === color) {
          seen[next] = true;
          stack.push(next);
        }
      }
    }
    pieces.push({ color, cells: cells.sort((a, b) => a - b) });
  }
  return pieces;
}

/** 칸들에 든 그림을 종류마다 센다(종류 번호 자리에 수) */
export function tally(board, cells) {
  const counts = new Array(KINDS).fill(0);
  for (const cell of cells) if (board.pics[cell] >= 0) counts[board.pics[cell]] += 1;
  return counts;
}

/** 칠한 모습이 맞게 가른 것인가: 두 조각이고, 조각마다 판의 종류가 하나씩 든다 */
export function divisionOk(board, colors) {
  const pieces = piecesOf(board, colors);
  if (pieces.length !== 2) return false;
  const kinds = kindsOf(board);
  return pieces.every((piece) => {
    const counts = tally(board, piece.cells);
    return kinds.every((kind) => counts[kind] === 1);
  });
}

// ---- 가장자리 ----

/** 가장자리 칸들: 왼쪽 위 칸에서 시작해 시계 방향으로 한 바퀴(이웃한 두 칸은 변으로 붙어 있다) */
export function rimCells(w, h) {
  if (h === 1) return Array.from({ length: w }, (_, x) => x);
  if (w === 1) return Array.from({ length: h }, (_, y) => y);
  const list = [];
  for (let x = 0; x < w; x++) list.push(x);
  for (let y = 1; y < h; y++) list.push(y * w + w - 1);
  for (let x = w - 2; x >= 0; x--) list.push((h - 1) * w + x);
  for (let y = h - 2; y >= 1; y--) list.push(y * w);
  return list;
}

/** 가장자리를 두 곳에서 끊는 방법의 수(이웃한 가장자리 칸 사이의 곳 L개 가운데 둘) */
export function rimCuts(w, h) {
  const length = rimCells(w, h).length;
  return (length * (length - 1)) / 2;
}

/**
 * 가장자리를 두 곳에서 끊어(또는 끊지 않고) 가장자리 위의 짝을 모두 가를 수 있는가.
 * 가장자리 칸 i와 i+1 사이를 "곳 i"라 한다. 두 곳 a < b에서 끊으면 i가 a+1~b인 칸이 한쪽이 된다.
 */
export function rimSplits(board) {
  const rim = rimCells(board.w, board.h);
  const at = new Map(rim.map((cell, index) => [cell, index]));
  const pairs = pairsOf(board)
    .filter(([one, two]) => at.has(one) && at.has(two))
    .map(([one, two]) => [at.get(one), at.get(two)]);
  if (pairs.length === 0) return true;
  for (let a = 0; a < rim.length; a++) {
    for (let b = a + 1; b < rim.length; b++) {
      const inside = (index) => index > a && index <= b;
      if (pairs.every(([one, two]) => inside(one) !== inside(two))) return true;
    }
  }
  return false;
}

/**
 * 가장자리를 따라 읽은 그림의 차례. 나란히 있는 짝(사이에 다른 그림이 없는 가장자리 위의 짝)을 끝과 처음으로 가르지 않는 칸에서 읽기 시작한다.
 * @returns {{cells: number[], start: number, side: number[]}}
 *   cells  읽는 차례의 가장자리 칸들, start 읽기 시작하는 칸, side 나란히 있는 짝의 종류들(작은 것부터)
 */
export function rimReading(board) {
  const rim = rimCells(board.w, board.h);
  const seen = rim.filter((cell) => board.pics[cell] >= 0);
  const kinds = seen.map((cell) => board.pics[cell]);
  const side = [];
  if (kinds.length >= 2) {
    kinds.forEach((kind, index) => {
      const next = kinds[(index + 1) % kinds.length];
      // 그림이 둘뿐이면 한 짝이 두 번 나란해 보인다. 한 번만 센다.
      if (kind === next && !side.includes(kind)) side.push(kind);
    });
  }
  side.sort((a, b) => a - b);
  // 나란히 있는 짝을 끝과 처음으로 가르지 않는 첫 칸에서 시작한다(그런 칸이 없으면 왼쪽 위 칸)
  let begin = 0;
  if (seen.length >= 2) {
    for (let index = 0; index < rim.length; index++) {
      const order = [...rim.slice(index), ...rim.slice(0, index)].filter((cell) => board.pics[cell] >= 0);
      if (board.pics[order[0]] !== board.pics[order.at(-1)]) {
        begin = index;
        break;
      }
    }
  }
  const cells = [...rim.slice(begin), ...rim.slice(0, begin)];
  return { cells, start: cells[0], side };
}

// ---- 풀이 ----

/** 비트로 적은 모눈의 도구: 옆으로 번지기, 이어진 덩이 */
function bitsOf(w, h) {
  const n = w * h;
  let full = 0;
  let canRight = 0; // 오른쪽에 칸이 있는 칸
  let canLeft = 0; // 왼쪽에 칸이 있는 칸
  for (let cell = 0; cell < n; cell++) {
    full |= 1 << cell;
    if (cell % w < w - 1) canRight |= 1 << cell;
    if (cell % w > 0) canLeft |= 1 << cell;
  }
  const spread = (mask) => (mask | ((mask & canRight) << 1) | ((mask & canLeft) >>> 1) | (mask << w) | (mask >>> w)) & full;
  /** allowed 안에서 seed와 이어진 칸들 */
  const flood = (seed, allowed) => {
    let mask = seed & allowed;
    for (;;) {
      const next = spread(mask) & allowed;
      if (next === mask) return mask;
      mask = next;
    }
  };
  return { n, full, spread, flood };
}

const lowBit = (mask) => mask & -mask;
const bitIndex = (bit) => 31 - Math.clz32(bit);

const solveMemo = new Map();

/**
 * 판을 푼다: 맞게 가르는 모든 방법을 센다.
 * @returns {{possible: boolean, count: number, colors: number[]|null, reason: string|null, side: number[], rimCuts: number}}
 *   count   맞게 가르는 방법의 수(두 조각을 바꾼 것은 같은 방법이다)
 *   colors  맞게 가른 한 가지(칸마다 0 또는 1. 첫 종류의 첫 그림이 든 조각이 0). 안 되는 판은 null
 *   reason  안 되는 까닭. 'rim'(가장자리를 두 곳에서 끊어 짝을 모두 가를 수 없다) | 'search'(모든 경우를 따져야 안다). 되는 판은 null
 *   side    가장자리를 따라 읽을 때 나란히 있는 짝의 종류들. 셋 이상이면 그것만으로 안 되는 판이다
 *   rimCuts 가장자리를 두 곳에서 끊는 방법의 수
 */
export function solve(board) {
  const key = boardKey(board);
  if (solveMemo.has(key)) return solveMemo.get(key);
  if (solveMemo.size >= 2000) solveMemo.clear();
  const { w, h, pics } = board;
  const { full, flood } = bitsOf(w, h);
  const near = neighborsOf(w, h).map((list) => list.reduce((mask, cell) => mask | (1 << cell), 0));
  const pairs = pairsOf(board);
  const partner = new Array(w * h).fill(-1);
  for (const [one, two] of pairs) {
    partner[one] = two;
    partner[two] = one;
  }
  let count = 0;
  let first = 0;
  /** 넣지 않기로 한 칸들이 A 밖에서 하나로 이어질 수 있는가 */
  const outJoined = (inside, out) => out === 0 || (flood(lowBit(out), full & ~inside) & out) === out;
  /** 짝마다 한쪽만 A에 들었는가 */
  const split = (inside) => pairs.every(([one, two]) => ((inside >>> one) & 1) !== ((inside >>> two) & 1));
  function grow(inside, out) {
    let edge = 0;
    for (let mask = inside; mask !== 0; mask &= mask - 1) edge |= near[bitIndex(lowBit(mask))];
    edge &= full & ~inside & ~out;
    if (edge === 0) {
      // A가 다 컸다. 나머지가 하나로 이어지고 짝이 모두 갈렸으면 한 가지다.
      const rest = full & ~inside;
      if (rest !== 0 && flood(lowBit(rest), rest) === rest && split(inside)) {
        if (count === 0) first = inside;
        count += 1;
      }
      return;
    }
    const bit = lowBit(edge);
    const cell = bitIndex(bit);
    const mate = partner[cell];
    // 이 칸을 A에 넣는다(짝이 이미 A에 있으면 넣지 않는다. 짝은 넣지 않는 칸이 된다)
    if (mate < 0 || ((inside >>> mate) & 1) === 0) {
      const nextIn = inside | bit;
      const nextOut = mate < 0 ? out : out | (1 << mate);
      if (outJoined(nextIn, nextOut)) grow(nextIn, nextOut);
    }
    // 이 칸을 넣지 않는다(짝도 넣지 않기로 했으면 둘이 함께 남으니 안 된다)
    if (mate >= 0 && ((out >>> mate) & 1) === 1) return;
    const nextOut = out | bit;
    if (outJoined(inside, nextOut)) grow(inside, nextOut);
  }
  if (pairs.length > 0) {
    const [one, two] = pairs[0];
    grow(1 << one, 1 << two);
  }
  const reading = rimReading(board);
  const possible = count > 0;
  const result = {
    possible,
    count,
    colors: possible ? Array.from({ length: w * h }, (_, cell) => ((first >>> cell) & 1 ? 0 : 1)) : null,
    reason: possible ? null : rimSplits(board) ? 'search' : 'rim',
    side: reading.side,
    rimCuts: rimCuts(w, h),
  };
  solveMemo.set(key, result);
  return result;
}

/** 가장자리에 나란히 있는 짝이 셋 이상인가(그러면 그것만으로 안 되는 판이다) */
export const sideBySide = (board) => rimReading(board).side.length >= 3;
