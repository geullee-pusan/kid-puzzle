// 두 단추 승강기의 판과 풀이. 순수 함수만 둔다.
// 판: { floors: 층 수(1층부터 맨 위층까지. 땅 밑 층은 없다), up: 올라가기 단추가 올라가는 층 수, down: 내려가기 단추가 내려가는 층 수,
//       start: 승강기가 처음 있는 층, task: 'go'(정한 층에 가기) | 'paint'(갈 수 있는 층을 모두 칠하기), goal: 가려는 층(칠하기 판은 null),
//       fewest: 가장 적게 눌러서 가야 끝나는 판인가(4단계) }
// 단추를 한 번 누르면 승강기가 정한 층 수만큼 움직인다. 맨 위층보다 높아지거나 1층보다 낮아지는 단추는 눌러도 승강기가 움직이지 않는다.
// 누른 차례는 'u'(올라가기)와 'd'(내려가기)의 줄로 적는다. 움직이지 않은 누름은 적지 않는다.
//
// 바뀌지 않는 것: 한 번 누를 때마다 층이 up만큼 늘거나 down만큼 준다. 그래서 간 층과 처음 층의 차이는 늘 up과 down을 모두 나누는 가장 큰 수(divisorOf)의 배수다.
//   그 수씩 떨어지지 않은 층에는 끝내 못 간다(까닭 'divisor').
//   처음 층과 같은 줄(그 수씩 떨어진 층들)의 층 수 × 그 수가 up + down 이상이면(건물이 넉넉히 높으면) 같은 줄의 층에는 모두 간다.
//   그보다 낮으면 지나는 층마다 움직이는 단추가 많아야 하나라서 승강기가 한 길로만 간다. 그 길이 같은 줄을 다 돌기 전에
//   두 단추 모두 움직이지 않는 층에서 멈추면 같은 줄에도 못 가는 층이 생긴다(까닭 'stuck'). 같은 줄에 못 가는 층이 있으면 늘 그런 멈춘 층이 있다.
//   (테스트가 층 수 1~30, up과 down 1~12, 모든 처음 층에서 확인한다)
// 가장 적게 누르는 횟수: 처음 층에서 너비 우선 탐색으로 구한다.

/** 판의 범위 */
export const MIN_FLOORS = 2;
export const MAX_FLOORS = 20;
export const MIN_STEP = 1;
export const MAX_STEP = 9;
export const TASKS = ['go', 'paint'];

export const gcd = (a, b) => (b === 0 ? a : gcd(b, a % b));

/** 올라가는 수와 내려가는 수를 모두 나누는 가장 큰 수 */
export const divisorOf = (board) => gcd(board.up, board.down);

const whole = (value, lo, hi) => Number.isInteger(value) && value >= lo && value <= hi;

/** 판이 규격에 맞는가. 맞으면 null, 아니면 까닭 */
export function checkBoard(board) {
  if (!board || typeof board !== 'object') return 'no-board';
  const { floors, up, down, start, task, goal } = board;
  if (!whole(floors, MIN_FLOORS, MAX_FLOORS)) return 'floors';
  if (!whole(up, MIN_STEP, MAX_STEP) || !whole(down, MIN_STEP, MAX_STEP)) return 'steps';
  if (!whole(start, 1, floors)) return 'start';
  if (!TASKS.includes(task)) return 'task';
  if (task === 'go' && (!whole(goal, 1, floors) || goal === start)) return 'goal';
  if (task === 'paint' && goal !== null) return 'goal';
  if (typeof board.fewest !== 'boolean' || (board.fewest && task !== 'go')) return 'fewest';
  return null;
}

export function copyBoard(board) {
  return { floors: board.floors, up: board.up, down: board.down, start: board.start, task: board.task, goal: board.goal ?? null, fewest: board.fewest === true };
}

/** 판을 한 줄의 글로(같은 판인지 견주고, 적어 둘 때 쓴다) */
export function boardKey(board) {
  return `${board.floors}:${board.up}+${board.down}@${board.start}>${board.task === 'go' ? board.goal : 'paint'}${board.fewest ? '!' : ''}`;
}

export const sameBoard = (a, b) => boardKey(a) === boardKey(b);

// ---- 누르기 ----

/** floor 층에서 단추(button: 'u' | 'd')를 누르면 가는 층. 움직이지 않으면 null */
export function pressOf(board, floor, button) {
  const next = button === 'u' ? floor + board.up : button === 'd' ? floor - board.down : NaN;
  return Number.isInteger(next) && next >= 1 && next <= board.floors ? next : null;
}

/** floor 층에서 움직이는 단추들 */
export const movesAt = (board, floor) => ['u', 'd'].filter((button) => pressOf(board, floor, button) !== null);

/** 두 단추 모두 움직이지 않는 층인가 */
export const stuckAt = (board, floor) => movesAt(board, floor).length === 0;

/**
 * 처음 층에서 누른 차례대로 가 본다.
 * @returns {{ok: boolean, floor: number, path: number[]}} path는 처음 층부터 지나온 층들. 움직이지 않는 누름이 있으면 ok가 거짓
 */
export function replay(board, trail) {
  let floor = board.start;
  const path = [floor];
  for (const button of trail) {
    const next = pressOf(board, floor, button);
    if (next === null) return { ok: false, floor, path };
    floor = next;
    path.push(floor);
  }
  return { ok: true, floor, path };
}

/**
 * 처음 층에서 너비 우선 탐색. 층마다 가장 적게 누르는 횟수와, 그 횟수로 가는 차례(올라가기를 먼저 본다).
 * @returns {{fewest: (number|null)[], via: (string|null)[], reach: number[]}} fewest[f]는 f층까지의 가장 적은 횟수(못 가면 null. 0번 칸은 쓰지 않는다)
 */
export function explore(board) {
  const fewest = Array(board.floors + 1).fill(null);
  const via = Array(board.floors + 1).fill(null);
  fewest[board.start] = 0;
  via[board.start] = '';
  const queue = [board.start];
  for (let at = 0; at < queue.length; at++) {
    const floor = queue[at];
    for (const button of ['u', 'd']) {
      const next = pressOf(board, floor, button);
      if (next === null || fewest[next] !== null) continue;
      fewest[next] = fewest[floor] + 1;
      via[next] = via[floor] + button;
      queue.push(next);
    }
  }
  const reach = [];
  for (let floor = 1; floor <= board.floors; floor++) if (fewest[floor] !== null) reach.push(floor);
  return { fewest, via, reach };
}

/** 처음 층과 같은 줄(가장 큰 공통의 수씩 떨어진 층)에 있는 층들 */
export function rowOf(board) {
  const step = divisorOf(board);
  const row = [];
  for (let floor = 1; floor <= board.floors; floor++) if ((floor - board.start) % step === 0) row.push(floor);
  return row;
}

/** f층에 못 가는 까닭: 'divisor'(처음 층과 같은 줄이 아니다) | 'stuck'(같은 줄인데 승강기가 멈춘다). 갈 수 있으면 null */
export function whyNot(board, reach, floor) {
  if (reach.includes(floor)) return null;
  return (floor - board.start) % divisorOf(board) === 0 ? 'stuck' : 'divisor';
}

/**
 * 판을 푼다.
 *   reach    갈 수 있는 층들(작은 차례)
 *   fewest   층마다 가장 적게 누르는 횟수(못 가면 null)
 *   possible 가기 판은 가려는 층에 갈 수 있는가, 칠하기 판은 모든 층에 갈 수 있는가(못 가는 층이 있는 판을 "안 되는 판"으로 센다)
 *   min      가기 판에서 가장 적게 누르는 횟수(못 가면 null). 칠하기 판은 null
 *   steps    가기 판에서 가장 적게 누르는 차례(못 가면 null)
 *   reason   못 가는 까닭('divisor' | 'stuck' | 'both' | null). 가기 판은 가려는 층의 까닭, 칠하기 판은 못 가는 층 모두의 까닭
 *   stuck    갈 수 있는 층 가운데 두 단추 모두 움직이지 않는 층(없으면 null)
 *   divisor  up과 down을 모두 나누는 가장 큰 수
 *   single   갈 수 있는 층마다 움직이는 단추가 많아야 하나인가(승강기가 한 길로만 간다)
 */
export function solve(board) {
  const { fewest, via, reach } = explore(board);
  const stuck = reach.find((floor) => stuckAt(board, floor)) ?? null;
  const single = reach.every((floor) => movesAt(board, floor).length <= 1);
  const missing = [];
  for (let floor = 1; floor <= board.floors; floor++) if (fewest[floor] === null) missing.push(floor);
  const kinds = new Set(missing.map((floor) => whyNot(board, reach, floor)));
  const reasonOf = (set) => (set.size === 0 ? null : set.size === 2 ? 'both' : [...set][0]);
  const base = { reach, fewest, stuck, single, divisor: divisorOf(board), missing };
  if (board.task === 'go') {
    const can = fewest[board.goal] !== null;
    return { ...base, possible: can, min: can ? fewest[board.goal] : null, steps: can ? via[board.goal].split('') : null, reason: can ? null : whyNot(board, reach, board.goal) };
  }
  return { ...base, possible: missing.length === 0, min: null, steps: null, reason: reasonOf(kinds) };
}

/** 승강기가 한 길로만 가다 멈추는 판에서 지나는 층들(처음 층부터 멈춘 층까지) */
export function chainOf(board) {
  const path = [board.start];
  let floor = board.start;
  for (let guard = 0; guard < board.floors; guard++) {
    const moves = movesAt(board, floor);
    if (moves.length !== 1) break;
    floor = pressOf(board, floor, moves[0]);
    if (path.includes(floor)) break;
    path.push(floor);
  }
  return path;
}

/** 칠한 층들이 갈 수 있는 층과 같은가. 다르면 빠진 층(갈 수 있는데 안 칠한 층)과 더 칠한 층(못 가는데 칠한 층) */
export function paintCheck(reach, painted) {
  const set = new Set(painted);
  const missed = reach.filter((floor) => !set.has(floor));
  const extra = [...set].filter((floor) => !reach.includes(floor)).sort((a, b) => a - b);
  return { same: missed.length === 0 && extra.length === 0, missed, extra };
}
