// 원 위 점 잇기: 판의 규칙과 풀이 프로그램. 순수 함수만 둔다.
//
// 판(board)은 { kind, n, given }이다.
//   kind  'free'(선 긋기: 선끼리 엇갈리지만 않으면 된다. 한 점에 여러 선이 모여도 된다)
//         | 'once'(점마다 선 하나: 엇갈리지 않고, 한 점에는 선을 하나만 이을 수 있다)
//   n     원 위에 놓인 점의 수(3~10). 점 번호는 맨 위에서부터 시계 방향으로 0, 1, 2, …
//   given 처음부터 그어 둔 선들. 선 하나는 두 점 [a, b](a < b)이고, 목록은 작은 것부터 적는다
// 이웃한 두 점(원 둘레를 따라 붙은 두 점)도 이을 수 있다. 곧은 선만 긋는다.
// 두 선이 엇갈리는가: 끝점을 같이 쓰면 엇갈리지 않는다. 아니면 한 선의 두 끝이 다른 선의 두 끝 사이와 바깥에 하나씩 있을 때 엇갈린다
// (점들이 원 위에 차례로 있어서, 정수 차례만 보면 된다).
// 게임: 선생님과 번갈아 선 하나를 긋는다. 더 그을 수 없는 쪽이 진다(마지막에 그은 쪽이 이긴다).
//
// 풀이 프로그램(선 긋기): 그어 둔 선들이 원 안을 조각으로 나눈다. 조각마다 꼭짓점의 수와, 둘레 가운데 아직 긋지 않은 이웃한 두 점의 자리가
// 정해지면 그 조각에서 더 그을 수 있는 선의 수가 정해진다. 조각 안에서 선을 그으면 그 조각은 둘로 나뉘거나(안쪽 선) 그대로다(둘레의 선).
// 조각마다 "더 그을 선의 가장 적은 수와 가장 많은 수"를 모든 긋는 차례를 끝까지 따져 적어 둔다(조각의 꼴로 적어 둔다).
// 판 전체는 조각들의 합이다. 가장 적은 수와 가장 많은 수가 같으면 누가 어떻게 두어도 긋는 횟수가 같다.
// 풀이 프로그램(점마다 선 하나): 아직 선이 없는 점들은 그어 둔 선에 갈라진 무리로 나뉜다. 한 무리 안의 두 점만 이을 수 있고,
// 이으면 그 무리는 두 선 사이 안쪽과 바깥쪽 두 무리로 갈린다. 무리의 점 수마다 "차례가 오면 이기는가"를 따로 따진 값(그런디 수)을
// 적어 두고, 무리들의 값을 합쳐(배타적 논리합) 판 전체의 승패를 낸다. 끝날 때까지의 선의 수도 무리마다 따로 따져 더한다.
// 테스트에서 다른 방법(점의 실제 자리로 엇갈림을 따지고, 그을 수 있는 선을 모두 하나씩 그어 보는 탐색)으로 다시 구해 견준다.
import { latestById } from './level.js';
import { createRng, randInt, seedFrom } from './rng.js';

export const KINDS = ['free', 'once'];
export const SIDES = ['kid', 'teacher'];

/** 점의 수. 풀이 프로그램이 모든 자리를 바로 따질 수 있는 크기만 넣는다 */
export const LIMITS = { min: 3, max: 10 };

/** "왜 그럴까?"가 열리는 때: 선 긋기 판을 이만큼 끝까지 한 뒤(임시) */
export const WHY_AFTER = 3;

const whole = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;
export const otherSide = (side) => (side === 'kid' ? 'teacher' : 'kid');

// ---- 선 ----

/** 두 점을 작은 것부터 적은 선 */
export const pairOf = (a, b) => (a < b ? [a, b] : [b, a]);
const keyOf = (line) => line[0] * 16 + line[1];
export const sameLine = (p, q) => p[0] === q[0] && p[1] === q[1];
const byOrder = (p, q) => p[0] - q[0] || p[1] - q[1];
export const sortLines = (lines) => lines.map((line) => line.slice()).sort(byOrder);

/** 점 n개인 판의 선으로 쓸 수 있는 값인가(두 점이 다르고 판 안에 있다, 작은 것부터) */
export function lineOk(n, line) {
  return Array.isArray(line) && line.length === 2 && whole(line[0], 0, n - 1) && whole(line[1], 0, n - 1) && line[0] < line[1];
}

/** 이웃한 두 점(원 둘레를 따라 붙은 두 점)을 잇는 선인가 */
export const isSide = (n, [a, b]) => b - a === 1 || (a === 0 && b === n - 1);

/** 두 선이 엇갈리는가. 끝점을 같이 쓰면 엇갈리지 않는다. 한 선의 두 끝이 다른 선의 두 끝 사이와 바깥에 하나씩 있으면 엇갈린다 */
export function crosses(p, q) {
  const [a, b] = p;
  const [c, d] = q;
  if (a === c || a === d || b === c || b === d) return false;
  const inside = (x) => a < x && x < b;
  return inside(c) !== inside(d);
}

/**
 * 이 선을 그을 수 없는 까닭. 그을 수 있으면 null.
 *   'taken' 벌써 그은 선이다. 'cross' 그은 선과 엇갈린다. 'used' 점마다 선 하나인 판에서 끝점에 벌써 선이 있다
 */
export function blockOf(board, lines, line) {
  if (lines.some((item) => sameLine(item, line))) return 'taken';
  if (board.kind === 'once' && lines.some((item) => item.includes(line[0]) || item.includes(line[1]))) return 'used';
  if (lines.some((item) => crosses(item, line))) return 'cross';
  return null;
}

/** 이 선과 엇갈리는 그은 선들 */
export const crossedBy = (lines, line) => lines.filter((item) => crosses(item, line));

/** 지금 그을 수 있는 선 모두(작은 것부터) */
export function movesOf(board, lines) {
  const out = [];
  for (let a = 0; a < board.n; a++) for (let b = a + 1; b < board.n; b++) if (blockOf(board, lines, [a, b]) === null) out.push([a, b]);
  return out;
}

/** 선이 이어진 점들 */
export function usedPoints(lines) {
  const used = new Set();
  for (const [a, b] of lines) {
    used.add(a);
    used.add(b);
  }
  return [...used].sort((x, y) => x - y);
}

// ---- 판 ----

/** 판으로 쓸 수 있는 값인가. 쓸 수 있으면 null, 아니면 까닭. 그을 선이 하나도 남지 않은 판은 쓰지 않는다('full') */
export function checkBoard(board) {
  if (!board || typeof board !== 'object') return 'board';
  if (!KINDS.includes(board.kind)) return 'kind';
  if (!whole(board.n, LIMITS.min, LIMITS.max)) return 'size';
  if (!Array.isArray(board.given) || !board.given.every((line) => lineOk(board.n, line))) return 'lines';
  for (let i = 1; i < board.given.length; i++) if (byOrder(board.given[i - 1], board.given[i]) >= 0) return 'lines';
  for (let i = 0; i < board.given.length; i++) {
    const why = blockOf(board, board.given.slice(0, i), board.given[i]);
    if (why !== null) return why;
  }
  if (movesOf(board, board.given).length === 0) return 'full';
  return null;
}

export const copyBoard = (board) => ({ kind: board.kind, n: board.n, given: board.given.map((line) => line.slice()) });

/** 판을 글자로 적는다(시드와 같은 판 가리기에 쓴다) */
export const boardKey = (board) => `${board.kind}:${board.n}:${board.given.map((line) => line.join('-')).join('.')}`;

/** 빈 판 */
export const emptyBoard = (kind, n) => ({ kind, n, given: [] });

// ---- 두기 ----

/**
 * 둔 수들을 처음부터 다시 둔다.
 * @param {object} board
 * @param {number[][]} trail 둔 선들(먼저 두는 쪽부터 번갈아)
 * @param {'kid'|'teacher'} first 먼저 두는 쪽
 * @returns {{ok, lines, placed, next, over, last, count, left}}
 *   ok     모두 그을 수 있는 선이었는가(그을 수 없는 선을 만나면 그 앞까지의 모습이다)
 *   lines  판에 있는 선 모두(처음부터 그어 둔 선도). placed 둔 선들 { line, by }
 *   next   둘 차례인 쪽(끝났으면 null). over 더 그을 선이 없는가. last 마지막에 그은 쪽(둔 수가 없으면 null)
 *   count  판에 있는 선의 수. left 지금 그을 수 있는 선의 수
 */
export function replay(board, trail, first) {
  let ok = Array.isArray(trail) && SIDES.includes(first);
  const lines = board.given.map((line) => line.slice());
  const placed = [];
  let by = first;
  if (ok) {
    for (const line of trail) {
      if (!lineOk(board.n, line) || blockOf(board, lines, line) !== null) {
        ok = false;
        break;
      }
      lines.push(line.slice());
      placed.push({ line: line.slice(), by });
      by = otherSide(by);
    }
  }
  const left = movesOf(board, lines).length;
  const over = left === 0;
  return { ok, lines, placed, next: over ? null : by, over, last: placed.length > 0 ? placed.at(-1).by : null, count: lines.length, left };
}

/** 혼자 긋는 판(표 채우기)의 선들이 쓸 수 있는 값인가: 차례대로 모두 그을 수 있다 */
export function drawOk(board, lines) {
  if (!Array.isArray(lines)) return false;
  const drawn = board.given.map((line) => line.slice());
  for (const line of lines) {
    if (!lineOk(board.n, line) || blockOf(board, drawn, line) !== null) return false;
    drawn.push(line);
  }
  return true;
}

// ---- 풀이 프로그램: 선 긋기 ----

/**
 * 그어 둔 선들이 나눈 조각들. 조각마다 꼭짓점(원 위의 차례대로)과, 둘레의 선마다 그어져 있는지.
 * 둘레 t는 points[t]와 points[t+1](끝은 처음과)을 잇는다. 조각의 꼭짓점은 셋 이상이다.
 * @returns {{points: number[], drawn: boolean[]}[]}
 */
export function facesOf(n, lines) {
  const keys = new Set(lines.map(keyOf));
  const has = (a, b) => keys.has(keyOf(pairOf(a, b)));
  const faces = [];
  const split = (points) => {
    const k = points.length;
    for (let i = 0; i < k; i++) {
      for (let j = i + 2; j < k; j++) {
        if (i === 0 && j === k - 1) continue;
        if (has(points[i], points[j])) {
          split(points.slice(i, j + 1));
          split([...points.slice(j), ...points.slice(0, i + 1)]);
          return;
        }
      }
    }
    faces.push({ points, drawn: points.map((point, t) => has(point, points[(t + 1) % k])) });
  };
  split(Array.from({ length: n }, (_, point) => point));
  return faces;
}

const faceMemo = new Map();

/**
 * 꼭짓점 k개인 조각에서 둘레의 선 가운데 mask의 비트(둘레 t)가 그어져 있을 때, 그 조각 안에서 더 그을 선의 가장 적은 수와 가장 많은 수.
 * 그을 수 있는 선을 하나씩 모두 그어 보며 끝까지 따진다(안쪽 선은 조각을 둘로 나눈다). 꼴마다 적어 둔다.
 */
export function faceRange(k, mask) {
  const key = k * 4096 + mask;
  const known = faceMemo.get(key);
  if (known) return known;
  let min = Infinity;
  let max = -Infinity;
  const take = (more) => {
    min = Math.min(min, 1 + more.min);
    max = Math.max(max, 1 + more.max);
  };
  // 둘레의 선
  for (let t = 0; t < k; t++) if (!((mask >> t) & 1)) take(faceRange(k, mask | (1 << t)));
  // 안쪽 선 (i, j): 꼭짓점 i..j의 조각과 j..k-1, 0..i의 조각. 새 선은 두 조각 모두의 둘레다
  for (let i = 0; i < k; i++) {
    for (let j = i + 2; j < k; j++) {
      if (i === 0 && j === k - 1) continue;
      let one = 0;
      for (let t = i; t < j; t++) if ((mask >> t) & 1) one |= 1 << (t - i);
      one |= 1 << (j - i);
      let two = 0;
      let at = 0;
      for (let t = j; t < k; t++, at++) if ((mask >> t) & 1) two |= 1 << at;
      for (let t = 0; t < i; t++, at++) if ((mask >> t) & 1) two |= 1 << at;
      two |= 1 << at;
      const a = faceRange(j - i + 1, one);
      const b = faceRange(k - (j - i) + 1, two);
      take({ min: a.min + b.min, max: a.max + b.max });
    }
  }
  const found = Number.isFinite(min) ? { min, max } : { min: 0, max: 0 };
  faceMemo.set(key, found);
  return found;
}

/** 선 긋기 판에서 지금부터 더 그을 선의 가장 적은 수와 가장 많은 수(조각마다 따진 것의 합) */
export function freeLeft(n, lines) {
  let min = 0;
  let max = 0;
  for (const face of facesOf(n, lines)) {
    const mask = face.drawn.reduce((m, drawn, t) => (drawn ? m | (1 << t) : m), 0);
    const range = faceRange(face.points.length, mask);
    min += range.min;
    max += range.max;
  }
  return { min, max };
}

// ---- 풀이 프로그램: 점마다 선 하나 ----

/** 아직 선이 없는 점들을, 그어 둔 선에 갈리지 않는 무리로 나눈다(무리마다 원 위의 차례대로) */
export function groupsOf(n, lines) {
  const used = new Set(usedPoints(lines));
  const groups = new Map();
  for (let point = 0; point < n; point++) {
    if (used.has(point)) continue;
    const sign = lines.map(([a, b]) => (a < point && point < b ? 1 : 0)).join('');
    if (!groups.has(sign)) groups.set(sign, []);
    groups.get(sign).push(point);
  }
  return [...groups.values()];
}

const grundyMemo = [0, 0];
const onceMemo = [
  { min: 0, max: 0 },
  { min: 0, max: 0 },
];

/** 점 m개의 무리 하나의 값(그런디 수). 두 점을 이으면 안쪽 a개와 바깥쪽 m-2-a개의 두 무리가 된다 */
export function grundy(m) {
  for (let size = grundyMemo.length; size <= m; size++) {
    const seen = new Set();
    for (let a = 0; a <= size - 2; a++) seen.add(grundyMemo[a] ^ grundyMemo[size - 2 - a]);
    let value = 0;
    while (seen.has(value)) value += 1;
    grundyMemo.push(value);
  }
  return grundyMemo[m];
}

/** 점 m개의 무리 하나에서 끝날 때까지 그을 선의 가장 적은 수와 가장 많은 수 */
export function onceRange(m) {
  for (let size = onceMemo.length; size <= m; size++) {
    let min = Infinity;
    let max = -Infinity;
    for (let a = 0; a <= size - 2; a++) {
      const x = onceMemo[a];
      const y = onceMemo[size - 2 - a];
      min = Math.min(min, 1 + x.min + y.min);
      max = Math.max(max, 1 + x.max + y.max);
    }
    onceMemo.push({ min, max });
  }
  return onceMemo[m];
}

/** 점마다 선 하나인 판에서 지금부터 더 그을 선의 가장 적은 수, 가장 많은 수와 판의 값(0이면 차례가 온 쪽이 진다) */
export function onceLeft(n, lines) {
  let min = 0;
  let max = 0;
  let value = 0;
  for (const group of groupsOf(n, lines)) {
    const range = onceRange(group.length);
    min += range.min;
    max += range.max;
    value ^= grundy(group.length);
  }
  return { min, max, value };
}

// ---- 풀이 프로그램: 판 전체 ----

/** 지금부터 더 그을 선의 가장 적은 수와 가장 많은 수 */
export const leftRange = (board, lines) => (board.kind === 'free' ? freeLeft(board.n, lines) : onceLeft(board.n, lines));

/**
 * 지금 차례가 온 쪽이 잘 두면 이기는가. 선 긋기는 더 그을 선의 수가 늘 같을 때만 따진다(홀수면 이긴다).
 * 같지 않은 판이 있다면 풀이 프로그램이 모르는 판이라서 오류를 낸다(테스트가 그런 판이 없다는 것을 확인한다).
 */
export function moverWins(board, lines) {
  if (board.kind === 'once') return onceLeft(board.n, lines).value !== 0;
  const { min, max } = freeLeft(board.n, lines);
  if (min !== max) throw new Error(`긋는 횟수가 정해지지 않는 판이에요: ${boardKey(board)}`);
  return min % 2 === 1;
}

/**
 * 판을 푼다.
 * @returns {{possible: true, kind, n, min, max, fixed, firstWins, winner}}
 *   min, max  끝날 때 판에 있는 선의 가장 적은 수와 가장 많은 수(처음부터 그어 둔 선도 센다). fixed 둘이 같은가
 *   firstWins 먼저 긋는 쪽이 잘 두면 이기는가. winner 'first' | 'second'
 */
export function solve(board) {
  const range = leftRange(board, board.given);
  const firstWins = moverWins(board, board.given);
  return {
    possible: true,
    kind: board.kind,
    n: board.n,
    min: board.given.length + range.min,
    max: board.given.length + range.max,
    fixed: range.min === range.max,
    firstWins,
    winner: firstWins ? 'first' : 'second',
  };
}

/** 빈 선 긋기 판에서 끝날 때의 선의 수 */
export const freeTotal = (n) => solve(emptyBoard('free', n)).min;

/** 아이가 order('first' | 'second')로 둘 때 잘 두면: 'win' | 'lose' */
export const seatOutcome = (solution, order) => ((order === 'first') === solution.firstWins ? 'win' : 'lose');

// ---- 선생님(컴퓨터)과 두기 ----

/**
 * 선생님의 다음 수. 그을 선이 없으면 null.
 *   선 긋기: 그을 수 있는 선 가운데서 시드 난수로 고른다(어떻게 두어도 결과가 같은 판이라 일부러 잘 두지 않는다).
 *   점마다 선 하나: 이기는 수(두고 나면 상대가 지는 자리)가 있으면 그 가운데서, 없으면 아무 선이나 고른다.
 * 같은 (단계, 판 번호, 먼저 두는 쪽, 지금까지 둔 수들, 다시 한 횟수)이면 늘 같은 수를 둔다. 직접 만든 판과 작은 판은 판의 모습을 시드로 쓴다.
 */
export function teacherMove(board, trail, { level = null, seed = null, first = 'kid', again = 0 } = {}) {
  const now = replay(board, trail, first);
  if (!now.ok || now.over) return null;
  const moves = movesOf(board, now.lines);
  const rng = createRng(seedFrom('chords-move', level ?? 'make', seed ?? boardKey(board), first, again, trail.map((line) => line.join('-')).join(',')));
  if (board.kind === 'once') {
    const winning = moves.filter((line) => !moverWins(board, [...now.lines, line]));
    if (winning.length > 0) return winning[randInt(rng, 0, winning.length - 1)];
  }
  return moves[randInt(rng, 0, moves.length - 1)];
}

/** 아이가 이기는 자리에서 지는 자리로 보낸 수(몇 번째 수인지, 1부터) */
export function slipsOf(board, trail, first) {
  const slips = [];
  for (let index = 0; index < trail.length; index++) {
    const before = replay(board, trail.slice(0, index), first);
    if (!before.ok || before.over) break;
    if (before.next !== 'kid') continue;
    const after = replay(board, trail.slice(0, index + 1), first);
    if (!after.ok) break;
    if (moverWins(board, before.lines) && moverWins(board, after.lines)) slips.push(index + 1);
  }
  return slips;
}

// ---- 작은 판: 점이 적은 판 ----

/** 맨 끝 점을 뺀 판. 그 점에 닿은 선은 함께 빠진다 */
export function dropLast(board) {
  const n = board.n - 1;
  return { kind: board.kind, n, given: board.given.filter(([a, b]) => a < n && b < n).map((line) => line.slice()) };
}

// ---- 지난 기록: 지난 판의 표, "왜 그럴까?"가 열리는 때, 연달아 진 판 ----

/** 끝까지 그은 판의 기록들(오래된 것부터). 작은 판(곁판)과 직접 만든 판도 넣는다. 게임 한 판마다 lineCount, first, last가 있다 */
function finishedRounds(records) {
  if (!Array.isArray(records)) return [];
  return latestById(records).filter((record) => record.kind === 'round' && record.format === 'chords' && record.outcome === 'solved' && Array.isArray(record.games));
}

/**
 * 지난 판의 표에 적을 줄들(최근 것부터 limit개). kind가 같은 판의 게임만. 게임마다 { n, lines, first, last }.
 * 작은 판의 게임도 적는다(점의 수가 다른 판을 견주어 보게).
 */
export function pastGames(records, kind, limit = 6) {
  const rows = [];
  for (const record of finishedRounds(records)) {
    if (record.board?.kind !== kind) continue;
    for (const game of record.games) if (SIDES.includes(game.first) && SIDES.includes(game.last) && Number.isInteger(game.lines)) rows.push({ n: record.board.n, lines: game.lines, first: game.first, last: game.last });
  }
  return rows.slice(-limit).reverse();
}

/** 끝까지 한 선 긋기 판의 수(작은 판은 빼고) */
export function freeFinished(records) {
  return finishedRounds(records).filter((record) => record.side !== true && record.board?.kind === 'free').length;
}

/** "왜 그럴까?"를 열어도 되는가: 선 긋기 판을 WHY_AFTER판 끝까지 한 뒤에 열린다 */
export const whyOpen = (records) => freeFinished(records) >= WHY_AFTER;

/** 맨 뒤에서부터 연달아 진 게임의 수(작은 판은 빼고). 화면에 보여 주지 않는다. 자리를 바꿔 보기를 권할 때만 쓴다 */
export function lostStreak(records) {
  const games = finishedRounds(records).filter((record) => record.side !== true && SIDES.includes(record.winner));
  let streak = 0;
  while (streak < games.length && games[games.length - 1 - streak].winner === 'teacher') streak += 1;
  return streak;
}
