// 선 그어 칸 차지: 판의 규칙과 풀이 프로그램. 순수 함수만 둔다.
//
// 판(board)은 { rows, cols, drawn, first }다.
//   rows, cols  칸의 세로 줄 수와 가로 칸 수. 점은 가로 cols + 1개, 세로 rows + 1개가 바둑판처럼 놓인다
//   drawn       처음부터 그어 둔 선(번호, 작은 것부터). 처음부터 네 변이 다 그어진 칸은 누구의 칸도 아니다(회색)
//   first       먼저 긋는 쪽('kid' | 'teacher'). 아이가 긋기 전에 고르는 판은 null이다
// 선 번호: 가로선을 먼저 센다. 위에서 r번째 줄(0부터 rows까지)의 왼쪽에서 c번째 가로선(0부터 cols - 1까지)은 r × cols + c.
//   세로선은 그다음이다. 위에서 r번째 칸 줄(0부터 rows - 1까지)의 왼쪽에서 c번째 세로선(0부터 cols까지)은 가로선의 수 + r × (cols + 1) + c.
// 칸 번호는 위 줄부터 왼쪽에서 오른쪽으로 0, 1, 2, … 이다.
//
// 게임의 규칙
//   - 두 사람이 번갈아 이웃한 두 점 사이에 선 하나를 긋는다.
//   - 칸의 네 번째 변을 그은 사람이 그 칸을 차지하고(한 선으로 두 칸을 닫으면 두 칸 모두), 한 번 더 긋는다.
//   - 선을 모두 그으면 끝난다. 칸을 더 많이 차지한 쪽이 이기고, 같으면 비긴다.
// 둔 수들(trail)은 그은 선의 차례다. 칸을 닫지 못한 선 다음에는 차례가 넘어간다.
//
// 풀이 프로그램: 그어진 선들(처음 선과 둔 선을 모두 합친 비트)마다 "둘 차례인 쪽이 앞으로 차지할 칸 수 − 상대가 앞으로 차지할 칸 수"를
// 둘 다 잘 둘 때의 값으로 끝에서부터 따진다. 판의 모양(rows × cols)마다 한 번 따진 값을 적어 둔다(선이 17개까지라 2^17칸의 표).
// 테스트는 다른 방법(점의 자리로 적은 선을 하나하나 그어 보는 적어 두지 않는 탐색, 글자로 적은 자리마다 적어 두는 탐색)으로 다시 구해 견준다.
import { latestById } from './level.js';
import { createRng, randInt, seedFrom } from './rng.js';

export const SIDES = ['kid', 'teacher'];

/** 판의 크기(풀이 프로그램이 모든 자리를 바로 따질 수 있는 크기). 선이 17개까지(2×3, 3×2, 1×5 판) */
export const LIMITS = { rows: { min: 1, max: 3 }, cols: { min: 1, max: 5 }, lines: 17 };

/** 끝까지 둔 게임이 이만큼 쌓이면 "왜 그럴까?"가 열린다(임시) */
export const WHY_AFTER = 2;

/** 선생님이 두는 법(사다리에서 정한다) */
export const TEACHERS = ['simple', 'best'];

const whole = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;

export const otherSide = (side) => (side === 'kid' ? 'teacher' : 'kid');

/** 판의 선 수 */
export const lineCount = (rows, cols) => (rows + 1) * cols + rows * (cols + 1);

/** 이 크기의 판을 쓸 수 있는가 */
export const sizeOk = (rows, cols) => whole(rows, LIMITS.rows.min, LIMITS.rows.max) && whole(cols, LIMITS.cols.min, LIMITS.cols.max) && lineCount(rows, cols) <= LIMITS.lines;

const shapes = new Map();

/**
 * 판의 모양: 선마다 두 끝 점, 칸마다 네 변, 선마다 맞닿은 칸.
 * @returns {{rows, cols, H, L, ends: number[][][], boxes: number[][], masks: number[], near: number[][]}}
 *   ends[선] = [[x, y], [x, y]](점의 자리), boxes[칸] = [위, 아래, 왼쪽, 오른쪽] 변의 선 번호, masks[칸] 네 변의 비트, near[선] 맞닿은 칸들
 */
export function shapeOf(rows, cols) {
  const key = `${rows}x${cols}`;
  if (shapes.has(key)) return shapes.get(key);
  const H = (rows + 1) * cols;
  const L = H + rows * (cols + 1);
  const ends = [];
  for (let r = 0; r <= rows; r++) for (let c = 0; c < cols; c++) ends.push([[c, r], [c + 1, r]]);
  for (let r = 0; r < rows; r++) for (let c = 0; c <= cols; c++) ends.push([[c, r], [c, r + 1]]);
  const boxes = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) boxes.push([r * cols + c, (r + 1) * cols + c, H + r * (cols + 1) + c, H + r * (cols + 1) + c + 1]);
  const masks = boxes.map((sides) => sides.reduce((bits, line) => bits | (1 << line), 0));
  const near = Array.from({ length: L }, () => []);
  boxes.forEach((sides, box) => sides.forEach((line) => near[line].push(box)));
  const shape = { rows, cols, H, L, ends, boxes, masks, near };
  shapes.set(key, shape);
  return shape;
}

/** 가로선인가 */
export const isLevel = (shape, line) => line < shape.H;

/** 판이 규격에 맞는가. 맞으면 null, 아니면 까닭('size' | 'drawn' | 'full' | 'first') */
export function checkBoard(board) {
  if (!board || typeof board !== 'object') return 'size';
  if (!sizeOk(board.rows, board.cols)) return 'size';
  const L = lineCount(board.rows, board.cols);
  const { drawn } = board;
  if (!Array.isArray(drawn) || !drawn.every((line, at) => whole(line, 0, L - 1) && (at === 0 || drawn[at - 1] < line))) return 'drawn';
  if (drawn.length >= L) return 'full';
  if (!(board.first === null || SIDES.includes(board.first))) return 'first';
  return null;
}

export const copyBoard = (board) => ({ rows: board.rows, cols: board.cols, drawn: [...board.drawn], first: board.first ?? null });

/** 판을 글자로 적는다(시드와 같은 판인지 견주는 데 쓴다) */
export const boardKey = (board) => `${board.rows}x${board.cols}:${board.drawn.join('.')}:${board.first ?? 'choose'}`;

export const sameBoard = (a, b) => boardKey(a) === boardKey(b);

/** 빈 판 */
export const emptyBoard = (rows, cols, first = null) => ({ rows, cols, drawn: [], first });

const maskOf = (lines) => lines.reduce((bits, line) => bits | (1 << line), 0);

/** 칸에 그어진 변의 수 */
export function sidesOf(shape, mask, box) {
  let n = 0;
  for (const line of shape.boxes[box]) if (mask & (1 << line)) n += 1;
  return n;
}

/** 그 선을 그으면 닫히는 칸의 수(0, 1, 2) */
export function closesOf(shape, mask, line) {
  const after = mask | (1 << line);
  let n = 0;
  for (const box of shape.near[line]) if ((shape.masks[box] & after) === shape.masks[box]) n += 1;
  return n;
}

// ---- 두기 ----

/**
 * 처음 선과 둔 선들을 처음부터 다시 긋는다.
 * @param {object} board
 * @param {number[]} trail 그은 선들(차례대로)
 * @param {'kid'|'teacher'} first 먼저 긋는 쪽
 * @returns {{ok, mask, placed, owners, kid, teacher, next, over, open, winner}}
 *   ok       모두 그을 수 있는 선이었는가(그을 수 없는 선을 만나면 그 앞까지의 모습이다)
 *   mask     그어진 선의 비트. placed 둔 선들 { line, by, took(닫은 칸의 수) }
 *   owners   칸마다 'kid' | 'teacher' | 'given'(처음부터 닫힌 칸) | null(아직 열린 칸)
 *   kid, teacher 차지한 칸의 수. next 둘 차례인 쪽(끝났으면 null). over 끝났는가. open 아직 긋지 않은 선들
 *   winner   'kid' | 'teacher' | 'draw'(끝나지 않았으면 null)
 */
export function replay(board, trail, first = board.first ?? 'kid') {
  const shape = shapeOf(board.rows, board.cols);
  let mask = maskOf(board.drawn);
  const owners = shape.masks.map((bits) => ((bits & mask) === bits ? 'given' : null));
  const placed = [];
  const counts = { kid: 0, teacher: 0 };
  let side = SIDES.includes(first) ? first : 'kid';
  let ok = Array.isArray(trail);
  if (ok) {
    for (const line of trail) {
      if (!whole(line, 0, shape.L - 1) || mask & (1 << line)) {
        ok = false;
        break;
      }
      mask |= 1 << line;
      let took = 0;
      for (const box of shape.near[line]) {
        if (owners[box] === null && (shape.masks[box] & mask) === shape.masks[box]) {
          owners[box] = side;
          took += 1;
        }
      }
      counts[side] += took;
      placed.push({ line, by: side, took });
      if (took === 0) side = otherSide(side);
    }
  }
  const open = [];
  for (let line = 0; line < shape.L; line++) if (!(mask & (1 << line))) open.push(line);
  const over = open.length === 0;
  const winner = !over ? null : counts.kid > counts.teacher ? 'kid' : counts.teacher > counts.kid ? 'teacher' : 'draw';
  return { ok, mask, placed, owners, kid: counts.kid, teacher: counts.teacher, next: over ? null : side, over, open, winner };
}

/**
 * 세 변 칸 보기: 지금 판의 사실 둘. 어디에 그으라는 말이 아니다.
 *   ready  세 변이 그어진 칸(네 번째 변을 그으면 닫힌다)
 *   gives  그으면 세 변 칸이 새로 생기는 선(맞닿은 칸에 두 변이 그어져 있다)
 */
export function threeFacts(board, mask) {
  const shape = shapeOf(board.rows, board.cols);
  const ready = [];
  for (let box = 0; box < shape.boxes.length; box++) if (sidesOf(shape, mask, box) === 3) ready.push(box);
  const gives = [];
  for (let line = 0; line < shape.L; line++) {
    if (mask & (1 << line)) continue;
    if (shape.near[line].some((box) => sidesOf(shape, mask, box) === 2)) gives.push(line);
  }
  return { ready, gives };
}

// ---- 풀이 프로그램 ----

const tables = new Map();
const UNKNOWN = -128;

/** 판의 모양마다의 표(그어진 선의 비트 → 둘 차례인 쪽이 앞으로 더 차지할 칸 수). 처음에는 모두 모른다 */
function tableOf(shape) {
  const key = `${shape.rows}x${shape.cols}`;
  if (!tables.has(key)) tables.set(key, new Int8Array(2 ** shape.L).fill(UNKNOWN));
  return tables.get(key);
}

/** 그어진 선이 mask일 때 둘 차례인 쪽이 둘 다 잘 두면 앞으로 상대보다 몇 칸 더 차지하는가(음수면 덜) */
export function futureOf(shape, mask) {
  const table = tableOf(shape);
  const full = 2 ** shape.L - 1;
  function value(bits) {
    if (bits === full) return 0;
    const known = table[bits];
    if (known !== UNKNOWN) return known;
    let best = -100;
    for (let line = 0; line < shape.L; line++) {
      if (bits & (1 << line)) continue;
      const after = bits | (1 << line);
      const took = closesOf(shape, bits, line);
      const got = took > 0 ? took + value(after) : -value(after);
      if (got > best) best = got;
    }
    table[bits] = best;
    return best;
  }
  return value(mask);
}

/** 둘 차례인 쪽이 그 선을 그으면, 둘 다 잘 둘 때 그쪽이 앞으로 상대보다 몇 칸 더 차지하는가 */
export function lineValue(shape, mask, line) {
  const took = closesOf(shape, mask, line);
  const after = mask | (1 << line);
  return took > 0 ? took + futureOf(shape, after) : -futureOf(shape, after);
}

/** 아이 쪽에서 본 끝: 'win' | 'draw' | 'lose' */
export const outcomeOf = (value) => (value > 0 ? 'win' : value < 0 ? 'lose' : 'draw');

/**
 * 이 자리에서 둘 다 잘 두면 끝에 (내 칸 − 선생님 칸)이 얼마인가(이미 차지한 칸도 넣는다). 끝난 자리면 그 값이다.
 */
export function valueAt(board, trail, first = board.first ?? 'kid') {
  const now = replay(board, trail, first);
  if (!now.ok) return null;
  const sofar = now.kid - now.teacher;
  if (now.over) return sofar;
  const future = futureOf(shapeOf(board.rows, board.cols), now.mask);
  return sofar + (now.next === 'kid' ? future : -future);
}

/**
 * 둘 차례인 쪽이 그을 수 있는 선마다, 그은 뒤 둘 다 잘 두면 끝에 (내 칸 − 선생님 칸)이 얼마인가.
 * @returns {{line: number, value: number}[]}
 */
export function moveValues(board, trail, first = board.first ?? 'kid') {
  const now = replay(board, trail, first);
  if (!now.ok || now.over) return [];
  const shape = shapeOf(board.rows, board.cols);
  const sofar = now.kid - now.teacher;
  const sign = now.next === 'kid' ? 1 : -1;
  return now.open.map((line) => ({ line, value: sofar + sign * lineValue(shape, now.mask, line) }));
}

/** 둘 차례인 쪽에게 가장 좋은 선들(둘 다 잘 둘 때) */
export function bestLines(board, trail, first = board.first ?? 'kid') {
  const now = replay(board, trail, first);
  const values = moveValues(board, trail, first);
  if (values.length === 0) return [];
  const mine = (value) => (now.next === 'kid' ? value : -value);
  const top = Math.max(...values.map((item) => mine(item.value)));
  return values.filter((item) => mine(item.value) === top).map((item) => item.line);
}

/**
 * 판을 푼다: 아이가 먼저 그을 때와 선생님이 먼저 그을 때, 둘 다 잘 두면 끝에 (내 칸 − 선생님 칸)이 얼마인가.
 * @returns {{possible: true, kid: number, teacher: number, value: number|null, boxes: number}}
 *   value  판에 먼저 긋는 쪽이 정해져 있으면 그때의 값(고르는 판이면 null). boxes 차지할 수 있는 칸의 수(처음부터 닫힌 칸을 뺀다)
 */
export function solve(board) {
  const kid = valueAt(board, [], 'kid');
  const teacher = valueAt(board, [], 'teacher');
  const boxes = replay(board, [], 'kid').owners.filter((owner) => owner === null).length;
  return { possible: true, kid, teacher, value: board.first === null ? null : board.first === 'kid' ? kid : teacher, boxes };
}

/** 아이가 먼저 그으면(first가 'kid') 또는 나중에 그으면, 둘 다 잘 두면 아이는 어떻게 되는가 */
export function seatOutcome(solution, first) {
  const value = solution?.[first];
  return value === null || value === undefined ? null : outcomeOf(value);
}

// ---- 선생님(컴퓨터)과 두기 ----

/** 그 선을 그은 뒤 상대가 이어서 닫을 수 있는 칸의 수(세 변 칸을 차례로 모두 닫아 본다) */
export function givenBy(shape, mask, line) {
  let bits = mask | (1 << line);
  let total = 0;
  for (let again = true; again; ) {
    again = false;
    for (let box = 0; box < shape.boxes.length; box++) {
      if (sidesOf(shape, bits, box) !== 3) continue;
      const missing = shape.boxes[box].find((side) => !(bits & (1 << side)));
      total += closesOf(shape, bits, missing);
      bits |= 1 << missing;
      again = true;
    }
  }
  return total;
}

/**
 * 쉬운 선생님이 고를 수 있는 선들: 닫을 수 있는 칸이 있으면 닫는 선, 없으면 세 변 칸을 만들지 않는 선,
 * 그것도 없으면 상대가 이어서 닫을 수 있는 칸이 가장 적은 선.
 */
export function simpleOptions(shape, mask) {
  const open = [];
  for (let line = 0; line < shape.L; line++) if (!(mask & (1 << line))) open.push(line);
  const closing = open.filter((line) => closesOf(shape, mask, line) > 0);
  if (closing.length > 0) return closing;
  const safe = open.filter((line) => shape.near[line].every((box) => sidesOf(shape, mask, box) <= 1));
  if (safe.length > 0) return safe;
  const given = open.map((line) => givenBy(shape, mask, line));
  const least = Math.min(...given);
  return open.filter((_, at) => given[at] === least);
}

/**
 * 컴퓨터가 긋는 선. 더 그을 선이 없으면 null.
 *   simple  쉬운 선생님: simpleOptions 가운데 시드 난수로 고른다(보이는 칸은 늘 다 가져간다)
 *   best    잘 두는 선생님: 둘 다 잘 둘 때 자기에게 가장 좋은 선 가운데 시드 난수로 고른다
 */
export function pickMove(board, trail, first, rng, teacher = 'best') {
  const now = replay(board, trail, first);
  if (!now.ok || now.over) return null;
  const shape = shapeOf(board.rows, board.cols);
  const choose = (list) => list[randInt(rng, 0, list.length - 1)];
  if (teacher === 'simple') return choose(simpleOptions(shape, now.mask));
  return choose(bestLines(board, trail, first));
}

/**
 * 선생님의 다음 선. 같은 (단계, 판 번호, 먼저 긋는 쪽, 선생님이 두는 법, 지금까지 그은 선들)이면 늘 같은 선을 긋는다.
 * 직접 만든 판과 작은 판은 판 번호가 없으므로 판의 모습을 시드로 쓴다.
 */
export function teacherMove(board, trail, { level = null, seed = null, first = 'kid', teacher = 'best' } = {}) {
  const now = replay(board, trail, first);
  if (!now.ok || now.over || now.next !== 'teacher') return null;
  const rng = createRng(seedFrom('boxes-move', level ?? 'make', seed ?? boardKey(board), first, teacher, trail.join(',')));
  return pickMove(board, trail, first, rng, teacher);
}

const rank = { win: 2, draw: 1, lose: 0 };

/**
 * 아이가 잘 두면 갈 수 있던 끝보다 나쁜 자리로 보낸 선(이기는 자리에서 비기거나 지는 자리로, 비기는 자리에서 지는 자리로).
 * 몇 번째 선인지(1부터)의 목록이다.
 */
export function slipsOf(board, trail, first) {
  const slips = [];
  for (let index = 0; index < trail.length; index++) {
    const before = trail.slice(0, index);
    const now = replay(board, before, first);
    if (!now.ok || now.over) break;
    if (now.next !== 'kid') continue;
    const after = [...before, trail[index]];
    if (!replay(board, after, first).ok) break;
    if (rank[outcomeOf(valueAt(board, after, first))] < rank[outcomeOf(valueAt(board, before, first))]) slips.push(index + 1);
  }
  return slips;
}

// ---- 지난 기록: "왜 그럴까?"가 열리는 때, 연달아 진 판 ----

/** 끝까지 둔 게임들(오래된 것부터). 이긴 판도 진 판도 비긴 판도 들어간다. 작은 판(곁판)은 세지 않는다 */
function finishedGames(records) {
  if (!Array.isArray(records)) return [];
  return latestById(records).filter(
    (record) => record.kind === 'round' && record.format === 'boxes' && record.side !== true && record.outcome === 'solved' && SIDES.concat('draw').includes(record.winner),
  );
}

/** 끝까지 둔 게임의 수 */
export function finishedCount(records) {
  return finishedGames(records).length;
}

/** "왜 그럴까?"를 열어도 되는가: 게임을 WHY_AFTER판 끝까지 둔 뒤에 열린다(임시) */
export function whyOpen(records) {
  return finishedCount(records) >= WHY_AFTER;
}

/** 맨 뒤에서부터 연달아 진 게임의 수. 화면에 보여 주지 않는다. 자리를 바꿔 보기를 권할 때만 쓴다 */
export function lostStreak(records) {
  const games = finishedGames(records);
  let streak = 0;
  while (streak < games.length && games[games.length - 1 - streak].winner === 'teacher') streak += 1;
  return streak;
}
