// 두 단추 승강기의 사다리(단계)와 판 내기, 더 작은 판, 직접 만든 판에 선생님이 할 말. 순수 함수만 둔다.
// (단계, 판 번호) → 판. 같은 번호는 늘 같은 판이다. 단계마다 조건에 맞는 판을 모두 늘어놓고(많아야 몇천 가지) 시드 난수(rng.js)로 하나를 고른다.
// 사다리의 건물은 9층까지다(누르는 방이 44픽셀 넘게, 굴리지 않고 1180×820 화면에 들어간다). 직접 만든 판은 20층까지 되고, 그때는 건물이 굴러간다.
//
//   1단계 가고 싶은 층: 올라가는 수와 내려가는 수를 함께 나누는 수가 1뿐이고 건물이 넉넉히 높다. 가장 적게 2~4번 눌러 가는 층.
//        첫 판은 9층 건물, 올라가기 3층, 내려가기 2층으로 5층(올라가기, 올라가기, 내려가기의 세 번).
//   2단계 모두 칠하기: 1단계와 같은 승강기로 갈 수 있는 층을 모두 칠한다(모든 층에 간다. 처음 층은 1~3층). 첫 판은 8층 건물에 3층과 2층.
//   3단계 못 가는 층: 두 수를 함께 나누는 수가 2나 3이다(건물은 넉넉히 높다). 셋에 하나는 칠하기, 하나는 못 가는 층, 하나는 갈 수 있는 층이다.
//        못 가는 까닭은 "다녀온 층 보기"로 보인다(다녀온 층이 한 층이나 두 층씩 건너뛴다). 첫 판은 9층에 4층과 6층 칠하기,
//        처음 만나는 못 가는 층(2번)은 8층에 2층과 4층으로 4층.
//   4단계 가장 적게: 1단계 같은 승강기로 먼 층에 가장 적게 눌러 간다(가장 적게 5~8번). 가장 적은 횟수로 닿으면 끝난다.
//   5단계 낮은 건물: 함께 나누는 수는 1인데 건물이 올라가는 수와 내려가는 수의 합보다 낮다. 층마다 움직이는 단추가 하나뿐이고
//        승강기가 두 단추 모두 움직이지 않는 층에서 멈춘다(그것이 보이는 까닭이다). 셋에 하나는 칠하기, 하나는 못 가는 층, 하나는 갈 수 있는 층이다.
//        첫 판은 8층에 5층과 4층 칠하기(1, 6, 2, 7, 3, 8, 4층을 지나 4층에서 멈추고 5층에는 못 간다).
import { MAX_FLOORS, MAX_STEP, MIN_FLOORS, MIN_STEP, boardKey, checkBoard, copyBoard, divisorOf, gcd, movesAt, replay, rowOf, solve } from './lift.js';
import { createRng, randInt, seedFrom } from './rng.js';

/**
 * 사다리.
 *   tag   'basic'(기본) | 'applied'(응용) | 'challenge'(도전). 난이도를 알려 주는 표시일 뿐이다
 *   mode  'go'(가고 싶은 층) | 'paint'(모두 칠하기) | 'maybe'(못 가는 층) | 'far'(가장 적게) | 'short'(낮은 건물) | 'make'(직접 만든다)
 */
export const LADDER = [
  { level: 1, tag: 'basic', mode: 'go' },
  { level: 2, tag: 'basic', mode: 'paint' },
  { level: 3, tag: 'applied', mode: 'maybe' },
  { level: 4, tag: 'applied', mode: 'far' },
  { level: 5, tag: 'challenge', mode: 'short' },
  { level: 6, tag: 'challenge', mode: 'make' },
];

/** 판을 내는 맨 위 단계(그 위는 직접 만들기) */
export const TOP_LEVEL = 5;
export const MAKE_LEVEL = 6;
/** 사다리의 건물은 이 층까지 */
export const LADDER_FLOORS = 9;

const board = (floors, up, down, goal = null, start = 1, fewest = false) => ({ floors, up, down, start, task: goal === null ? 'paint' : 'go', goal, fewest });

/** 정해 둔 판: 1단계의 첫 판, 2단계의 첫 판, 3단계의 첫 판과 처음 만나는 못 가는 층, 5단계의 첫 판 */
export const FIRST = board(9, 3, 2, 5);
export const FIRST_PAINT = board(8, 3, 2);
export const FIRST_ROW = board(9, 4, 6);
export const FIRST_NO = board(8, 2, 4, 4);
export const FIRST_SHORT = board(8, 5, 4);
/** 직접 만들기의 처음 값 */
export const MAKE_FIRST = { floors: 12, up: 4, down: 6, start: 1 };

export function rungOf(level) {
  const rung = LADDER.find((item) => item.level === level);
  if (!rung) throw new Error(`없는 단계예요: ${level}`);
  return rung;
}

/** 한 번 푼 판은 적어 둔다 */
const solved = new Map();
export function solveOnce(item) {
  const key = boardKey(item);
  if (!solved.has(key)) solved.set(key, solve(item));
  return solved.get(key);
}

/** 3, 5단계에서 판 번호마다의 할 일: 칠하기, 못 가는 층, 갈 수 있는 층(셋에 하나가 못 가는 층이고 연달아 나오지 않는다) */
export const kindAt = (seed) => ['paint', 'no', 'yes'][(seed - 1) % 3];

/** 처음 층과 같은 줄의 층에 모두 가는가(건물이 넉넉히 높은가) */
export const roomy = (item) => rowOf(item).length * divisorOf(item) >= item.up + item.down;

/** 승강기가 지나는 길에서 두 단추를 모두 한 번 이상 쓰는가(5단계: 한 단추만 계속 누르는 판은 내지 않는다) */
function bothUsed(item) {
  const { reach } = solveOnce(item);
  const used = new Set(reach.flatMap((floor) => movesAt(item, floor)));
  return used.has('u') && used.has('d');
}

const range = (lo, hi) => Array.from({ length: hi - lo + 1 }, (_, index) => lo + index);
const inRange = (value, [lo, hi]) => value !== null && value >= lo && value <= hi;

/** 승강기(건물 높이, 두 수, 처음 층)들. 칠하기 판으로 늘어놓는다 */
function lifts({ floors, steps, starts = [1], keep }) {
  const list = [];
  for (const n of floors) for (const up of steps) for (const down of steps) for (const start of starts) {
    if (up === down || up >= n || down >= n || start > n) continue;
    const item = board(n, up, down, null, start);
    if (keep(item)) list.push(item);
  }
  return list;
}

/** 칠하기 판의 승강기로 가기 판들(가려는 층이 조건에 맞는 것) */
function goals(list, fits, fewest = false) {
  const out = [];
  for (const item of list) {
    for (let goal = 1; goal <= item.floors; goal++) {
      if (goal === item.start) continue;
      const go = { ...item, task: 'go', goal, fewest };
      if (fits(go, solveOnce(go))) out.push(go);
    }
  }
  return out;
}

const plain = (item) => gcd(item.up, item.down) === 1 && item.floors >= item.up + item.down;
const rowed = (item) => [2, 3].includes(gcd(item.up, item.down)) && roomy(item) && solveOnce(item).reach.length >= 3;
const low = (item) => gcd(item.up, item.down) === 1 && item.floors < item.up + item.down && bothUsed(item) && solveOnce(item).reach.length >= 3 && !solveOnce(item).possible;

/** 단계와 할 일마다 낼 수 있는 판들(한 번 만들면 적어 둔다) */
const pools = new Map();
function poolOf(mode, kind) {
  const key = `${mode}:${kind}`;
  if (pools.has(key)) return pools.get(key);
  let list;
  if (mode === 'go') list = goals(lifts({ floors: range(7, LADDER_FLOORS), steps: range(2, 5), keep: plain }), (go, found) => inRange(found.min, [2, 4]));
  else if (mode === 'paint') list = lifts({ floors: range(6, LADDER_FLOORS), steps: range(2, 6), starts: [1, 2, 3], keep: plain });
  else if (mode === 'far') list = goals(lifts({ floors: range(8, LADDER_FLOORS), steps: range(2, 7), keep: plain }), (go, found) => inRange(found.min, [5, 8]), true);
  else {
    const base = mode === 'maybe' ? lifts({ floors: range(7, LADDER_FLOORS), steps: range(2, 8), starts: [1, 2], keep: rowed }) : lifts({ floors: range(5, LADDER_FLOORS), steps: range(2, 8), keep: low });
    if (kind === 'paint') list = base;
    else if (kind === 'no') list = goals(base, (go, found) => !found.possible && found.reason === (mode === 'maybe' ? 'divisor' : 'stuck'));
    else list = goals(base, (go, found) => inRange(found.min, [2, 6]));
  }
  pools.set(key, list);
  return list;
}

/** 그 단계의 판 번호로 만드는 판 */
function boardAt(rung, seed) {
  if (seed === 1) {
    const first = { go: FIRST, paint: FIRST_PAINT, maybe: FIRST_ROW, short: FIRST_SHORT }[rung.mode];
    if (first) return copyBoard(first);
  }
  if (rung.mode === 'maybe' && seed === 2) return copyBoard(FIRST_NO);
  const kind = ['maybe', 'short'].includes(rung.mode) ? kindAt(seed) : 'one';
  const list = poolOf(rung.mode, kind);
  const rng = createRng(seedFrom('lift', rung.level, seed));
  return copyBoard(list[randInt(rng, 0, list.length - 1)]);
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
  const before = boardKey(boardAt(rung, seed));
  let next = seed + 1;
  while (boardKey(boardAt(rung, next)) === before) next += 1;
  return next;
}

// ---- 더 작은 판 ----

/** 판의 갈래: 할 일, 되는지(안 되면 그 까닭), 승강기가 한 길로만 가는 낮은 건물인가 */
export function kindOf(item) {
  const found = solveOnce(item);
  return `${item.task}:${item.fewest ? 'fewest' : ''}:${found.possible ? 'yes' : found.reason}:${roomy(item) ? 'roomy' : 'low'}`;
}

/**
 * 더 작은 판들. 같은 판에는 늘 같은 판들이 나온다. 건물이 더 낮거나(먼저 낸다) 두 수가 더 작다(층 수와 두 수의 합이 작아진다). 할 일은 같다.
 *   yes: 되는 판(가기 판은 가장 적은 횟수가 원래 판보다 많지 않다. 칠하기 판은 원래 판과 같은 갈래)
 *   no:  원래 판이 못 가는 층을 묻는 판이면 같은 까닭으로 못 가는 판
 * 원래 판이 되는 판이면 no는 비어 있다. 더 줄일 수 없으면 둘 다 비어 있다.
 * @param {object} origin 판
 * @returns {{yes: object[], no: object[]}}
 */
export function smallBoards(origin) {
  const from = solveOnce(origin);
  const size = (item) => item.floors + item.up + item.down;
  const shape = roomy(origin);
  const yes = [];
  const no = [];
  const seen = new Set([boardKey(origin)]);
  // 가까운 크기부터 본다: 층 수가 하나 적은 판, 두 수가 하나 작은 판…
  const candidates = [];
  for (let floors = Math.max(MIN_FLOORS, origin.floors - 4); floors <= origin.floors; floors++) {
    for (let up = MIN_STEP + 1; up <= origin.up; up++) for (let down = MIN_STEP + 1; down <= origin.down; down++) {
      const start = Math.min(origin.start, floors);
      const item = board(floors, up, down, null, start);
      if (up === down || up >= floors || down >= floors || size(item) >= size(origin) || roomy(item) !== shape) continue;
      // 함께 나누는 수가 1보다 큰지는 원래 판과 같게 둔다
      if ((gcd(up, down) > 1) !== (divisorOf(origin) > 1)) continue;
      candidates.push(item);
    }
  }
  // 건물이 낮은 판을 먼저 내고(눈에 띄게 작다), 높이가 같은 판(두 수만 작은 판)은 그다음에 낸다
  const same = (item) => (item.floors === origin.floors ? 1 : 0);
  candidates.sort((a, b) => same(a) - same(b) || size(b) - size(a) || b.floors - a.floors || a.up - b.up || a.down - b.down);
  const fresh = (item) => {
    const key = boardKey(item);
    if (seen.has(key) || checkBoard(item) !== null) return false;
    seen.add(key);
    return true;
  };
  for (const lift of candidates) {
    if (yes.length >= 2 && (from.possible || no.length >= 2)) break;
    if (origin.task === 'paint') {
      if (yes.length < 2 && kindOf(lift) === kindOf(origin) && solveOnce(lift).reach.length >= 3 && fresh(lift)) yes.push(lift);
      continue;
    }
    for (let goal = lift.floors; goal >= 1; goal--) {
      if (goal === lift.start) continue;
      const go = { ...lift, task: 'go', goal, fewest: origin.fewest };
      const found = solveOnce(go);
      if (found.possible) {
        if (yes.length < 2 && found.min >= 2 && (!from.possible || found.min <= from.min) && fresh(go)) yes.push(go);
      } else if (!from.possible && no.length < 2 && found.reason === from.reason && fresh(go)) no.push(go);
    }
  }
  return { yes, no };
}

// ---- 직접 만든 판 ----

/** 직접 만든 판: 아이가 정한 건물 높이, 두 수, 처음 층으로 갈 수 있는 층을 모두 칠하는 판 */
export function madeBoard({ floors, up, down, start }) {
  return board(floors, up, down, null, start);
}

/** 직접 만들기에서 쓸 수 있는 값인가 */
export function draftOk(draft) {
  if (!draft || typeof draft !== 'object') return false;
  const { floors, up, down, start } = draft;
  const whole = (value, lo, hi) => Number.isInteger(value) && value >= lo && value <= hi;
  return whole(floors, MIN_FLOORS, MAX_FLOORS) && whole(up, MIN_STEP, MAX_STEP) && whole(down, MIN_STEP, MAX_STEP) && whole(start, 1, floors);
}

/**
 * 직접 만든 판에 선생님이 할 말. 대본(make)의 열쇠와 채울 값의 차례로 돌려준다. 화면은 이 차례대로 이어 말한다(테스트가 같은 함수를 부른다).
 *   all       모든 층에 간다
 *   reach     갈 수 있는 층들과 그 수
 *   fewest    층마다 가장 적게 누르는 횟수를 그림에 적었다
 *   divisor   처음 층과 같은 줄이 아닌 층: 갈 수 있는 층은 모두 처음 층에서 그 수씩 떨어져 있다
 *   stuck     같은 줄인데 못 가는 층: 승강기가 그 층에서 멈춘다(두 단추 모두 움직이지 않는다), 층마다 움직이는 단추가 하나뿐이다
 * @returns {{parts: [string, object][], reach: number[], fewest: (number|null)[], missing: number[], stuck: number|null, divisor: number}}
 */
export function madeAnswer(item) {
  const found = solve(item);
  const parts = [];
  const list = (floors) => floors.join(', ');
  if (found.missing.length === 0) parts.push(['all', { total: item.floors }]);
  else parts.push(['reach', { face: list(found.reach), k: found.reach.length }]);
  parts.push(['fewest', {}]);
  const away = found.missing.filter((floor) => (floor - item.start) % found.divisor !== 0);
  const blocked = found.missing.filter((floor) => (floor - item.start) % found.divisor === 0);
  if (away.length > 0) parts.push(['divisor', { no: item.start, f: found.divisor, face: list(away) }]);
  if (blocked.length > 0) parts.push(['stuck', { no: found.stuck, face: list(blocked) }]);
  return { parts, reach: found.reach, fewest: found.fewest, missing: found.missing, stuck: found.stuck, divisor: found.divisor };
}

/** 가장 적게 누르는 차례로 지나는 층들(풀이 그림에 쓴다) */
export function pathOf(item, steps) {
  return replay(item, steps).path;
}
