// 기차 비켜 가기의 판과 풀이 프로그램. 순수 함수만 둔다.
//
// 선로: 가로로 놓인 큰길 칸 0, 1, …, main − 1(왼쪽부터)과, 큰길의 갈림목 칸(at)에서 오른쪽 위로 갈라져 나가는 막다른 곁길 칸.
//   곁길 칸의 번호는 main, main + 1, …, main + spur − 1이다(main이 갈림목에 가장 가까운 칸). 그림에서는 큰길 at + 1, at + 2, … 칸의 위에 놓인다.
//   갈림목(sw)은 0이면 곧은 길(at과 at + 1이 이어진다), 1이면 곁길(at과 곁길 첫 칸이 이어진다)이다.
//   그래서 곁길에는 갈림목의 왼쪽에서 오른쪽으로만 들어가고, 곁길에서 나오면 갈림목을 지나 왼쪽으로 간다.
//   갈림목 칸에 기관차나 칸이 있으면 갈림목을 바꿀 수 없다.
// 판(board): { main, at, spur, units, start, goal }
//   units  기관차와 칸. { kind: 'engine' | 'car', train: 0 | 1, no }. train 0은 동그라미 기차, 1은 네모 기차. no는 그 기차의 칸 번호(1부터. 기관차는 0)
//   start  처음 자리(units와 같은 차례의 칸 번호), goal 끝 자리(흐린 그림으로 보인다)
// 모습(state): { pos, sw }. pos는 units마다의 칸 번호다.
// 움직이기: 기관차 하나가 왼쪽이나 오른쪽으로 한 칸 간다. 가는 쪽 앞에 붙어 있는 것은 모두 밀고, 뒤쪽은 고리로 이어진 것만 끌고 간다.
//   맨 앞의 것 앞에 길이 없으면(큰길 끝, 곁길 끝, 갈림목이 다른 길로 놓여 있음) 가지 못한다.
// 횟수: 같은 기관차가 같은 쪽으로 이어서 간 것(그사이에 갈림목이나 고리를 바꾸지 않은 것)을 한 번으로 센다(한 번 떠나서 멈출 때까지).
//   갈림목을 바꾸는 것과 고리를 떼거나 잇는 것은 세지 않는다.
// 끝: 모든 기관차와 칸이 끝 자리에 있으면 끝난다(고리와 갈림목은 보지 않는다).
//
// 풀이 프로그램: 횟수(한 번 떠나서 멈출 때까지)마다 너비 우선 탐색을 한다. 고리는 세지 않으므로, 기관차가 끄는 것은 뒤에 붙어 있는 것 가운데 앞에서부터 몇 개든 고를 수 있다고 본다.
// 갈림목도 세지 않으므로 갈림목 칸이 비어 있으면 두 길을 모두 본다. 모습의 번호는 칸 번호들을 (main + spur)진법으로 읽고 갈림목을 붙인 수다(갈림목 칸이 비어 있으면 갈림목은 0으로 적는다).

/** 판의 크기 */
export const MIN_MAIN = 4;
export const MAX_MAIN = 11;
export const MAX_SPUR = 3;
export const MAX_UNITS = 7;
/** 한 기차의 칸 수의 위 끝 */
export const MAX_CARS = 3;

/** 판이 맞는 값인가. 맞으면 null, 아니면 까닭 */
export function checkBoard(board) {
  if (!board || typeof board !== 'object') return 'no-board';
  const { main, at, spur, units, start, goal } = board;
  if (!Number.isInteger(main) || main < MIN_MAIN || main > MAX_MAIN) return 'main';
  if (!Number.isInteger(at) || at < 1 || at > main - 2) return 'at';
  if (!Number.isInteger(spur) || spur < 1 || spur > MAX_SPUR) return 'spur';
  if (!Array.isArray(units) || units.length < 1 || units.length > MAX_UNITS) return 'units';
  for (const unit of units) {
    if (!unit || (unit.kind !== 'engine' && unit.kind !== 'car') || (unit.train !== 0 && unit.train !== 1)) return 'unit';
    if (!Number.isInteger(unit.no) || unit.no < 0 || unit.no > MAX_CARS || (unit.kind === 'engine') !== (unit.no === 0)) return 'no';
  }
  for (const train of [0, 1]) {
    const mine = units.filter((unit) => unit.train === train);
    if (mine.filter((unit) => unit.kind === 'engine').length > 1) return 'engines';
    const numbers = mine.filter((unit) => unit.kind === 'car').map((unit) => unit.no);
    if (new Set(numbers).size !== numbers.length) return 'numbers';
  }
  if (!units.some((unit) => unit.kind === 'engine')) return 'no-engine';
  const cells = main + spur;
  for (const list of [start, goal]) {
    if (!Array.isArray(list) || list.length !== units.length) return 'cells';
    if (!list.every((cell) => Number.isInteger(cell) && cell >= 0 && cell < cells)) return 'cell';
    if (new Set(list).size !== list.length) return 'overlap';
  }
  return null;
}

export const copyBoard = (board) => ({
  main: board.main,
  at: board.at,
  spur: board.spur,
  units: board.units.map((unit) => ({ kind: unit.kind, train: unit.train, no: unit.no })),
  start: board.start.slice(),
  goal: board.goal.slice(),
});
export const sameBoard = (a, b) => JSON.stringify(copyBoard(a)) === JSON.stringify(copyBoard(b));

export const cellCount = (board) => board.main + board.spur;
export const isSpur = (board, cell) => cell >= board.main;
export const engines = (board) => board.units.map((unit, index) => (unit.kind === 'engine' ? index : -1)).filter((index) => index >= 0);

/**
 * 칸 cell에서 d쪽(1 오른쪽, −1 왼쪽)으로 이어진 칸. 없으면 −1.
 * 갈림목이 곁길이면 at의 오른쪽은 곁길 첫 칸이고 at + 1의 왼쪽은 끊긴다. 곧은 길이면 곁길 첫 칸의 왼쪽이 끊긴다.
 */
export function nextCell(board, cell, sw, d) {
  const { main, at, spur } = board;
  if (cell < main) {
    if (d > 0) {
      if (cell === at && sw === 1) return main;
      return cell + 1 < main ? cell + 1 : -1;
    }
    if (cell === at + 1 && sw === 1) return -1;
    return cell > 0 ? cell - 1 : -1;
  }
  const m = cell - main;
  if (d > 0) return m + 1 < spur ? cell + 1 : -1;
  if (m === 0) return sw === 1 ? at : -1;
  return cell - 1;
}

/** 길이 끊긴 까닭: 'end'(큰길이나 곁길의 끝) | 'switch'(갈림목이 다른 길로 놓여 있다) */
export function stopReason(board, cell, sw, d) {
  const { main, at } = board;
  if (d < 0 && ((cell === at + 1 && sw === 1) || (cell === main && sw === 0))) return 'switch';
  return 'end';
}

/** 갈림목 칸에 무엇이 있는가(그러면 갈림목을 바꿀 수 없다) */
export const switchLocked = (board, pos) => pos.includes(board.at);

/** 처음 모습 */
export const startState = (board) => ({ pos: board.start.slice(), sw: 0 });
export const isDone = (board, state) => state.pos.every((cell, index) => cell === board.goal[index]);

/** 칸마다 놓인 것(없으면 −1) */
function occupancy(board, pos) {
  const at = new Array(cellCount(board)).fill(-1);
  pos.forEach((cell, index) => {
    at[cell] = index;
  });
  return at;
}

/** 기관차 e의 d쪽 앞에 붙어 있는 것들(가까운 것부터)과 그 앞 칸 */
function aheadOf(board, pos, sw, e, d, at) {
  const ahead = [];
  let cell = nextCell(board, pos[e], sw, d);
  while (cell >= 0 && at[cell] >= 0) {
    ahead.push(at[cell]);
    cell = nextCell(board, cell, sw, d);
  }
  return { ahead, target: cell, front: ahead.length ? pos[ahead.at(-1)] : pos[e] };
}

/** 기관차 e의 d 반대쪽 뒤에 붙어 있는 것들(가까운 것부터) */
function behindOf(board, pos, sw, e, d, at) {
  const behind = [];
  let cell = nextCell(board, pos[e], sw, -d);
  while (cell >= 0 && at[cell] >= 0) {
    behind.push(at[cell]);
    cell = nextCell(board, cell, sw, -d);
  }
  return behind;
}

/** 줄(앞에서부터)을 한 칸 옮긴 자리. 맨 앞은 target으로, 나머지는 바로 앞의 것이 있던 칸으로 간다 */
function shift(pos, chain, target) {
  const next = pos.slice();
  let to = target;
  for (const unit of chain) {
    next[unit] = to;
    to = pos[unit];
  }
  return next;
}

// ---- 화면에서 하는 움직임: 고리를 따라 끈다 ----

/** 고리 이름: 두 칸의 번호(작은 것부터) */
export const linkKey = (a, b) => (a < b ? `${a}-${b}` : `${b}-${a}`);

/** 처음 고리: 같은 기차에서 처음에 이웃한 것끼리 잇는다 */
export function startLinks(board) {
  const links = [];
  const state = startState(board);
  for (const [a, b] of neighbours(board, state)) if (board.units[a].train === board.units[b].train) links.push(linkKey(a, b));
  return links.sort();
}

/** 지금 이웃한 둘(고리를 떼거나 이을 수 있는 자리). [왼쪽, 오른쪽](곁길은 갈림목 쪽이 왼쪽)의 목록 */
export function neighbours(board, state) {
  const at = occupancy(board, state.pos);
  const pairs = [];
  state.pos.forEach((cell, index) => {
    const right = nextCell(board, cell, state.sw, 1);
    if (right >= 0 && at[right] >= 0) pairs.push([index, at[right]]);
  });
  return pairs;
}

/** 고리 가운데 지금도 이웃한 것만 남긴다(이웃하지 않은 고리는 없다. 잘못 적힌 값을 고칠 때 쓴다) */
export function liveLinks(board, state, links) {
  const near = new Set(neighbours(board, state).map(([a, b]) => linkKey(a, b)));
  return links.filter((key) => near.has(key)).sort();
}

/**
 * 기관차 e를 d쪽으로 한 칸(화면에서 화살표를 한 번 누른 것). 뒤쪽은 고리로 이어진 것만 끈다.
 * @returns {{state: object, moved: number[]} | {problem: 'not-engine' | 'end' | 'switch'}}
 */
export function step(board, state, links, e, d) {
  if (board.units[e]?.kind !== 'engine' || (d !== 1 && d !== -1)) return { problem: 'not-engine' };
  const at = occupancy(board, state.pos);
  const { ahead, target, front } = aheadOf(board, state.pos, state.sw, e, d, at);
  if (target < 0) return { problem: stopReason(board, front, state.sw, d) };
  const linked = new Set(links);
  const pulled = [];
  let last = e;
  for (const unit of behindOf(board, state.pos, state.sw, e, d, at)) {
    if (!linked.has(linkKey(last, unit))) break;
    pulled.push(unit);
    last = unit;
  }
  const chain = [...ahead.slice().reverse(), e, ...pulled];
  return { state: { pos: shift(state.pos, chain, target), sw: state.sw }, moved: chain };
}

/** 갈림목을 바꾼 모습. 갈림목 칸에 무엇이 있으면 null */
export function flipSwitch(board, state) {
  if (switchLocked(board, state.pos)) return null;
  return { pos: state.pos.slice(), sw: 1 - state.sw };
}

// ---- 풀이 프로그램 ----

/** 모습의 번호 */
export function stateKey(board, pos, sw) {
  const base = cellCount(board);
  let key = 0;
  for (const cell of pos) key = key * base + cell;
  return key * 2 + (pos.includes(board.at) ? sw : 0);
}

/**
 * 한 모습에서 한 번(한 번 떠나서 멈출 때까지)에 갈 수 있는 모습들.
 * run: { engine, dir, steps, pull, sw } — 기관차, 가는 쪽, 간 칸 수, 끈 것의 수, 그때의 갈림목
 * @param {(pos: number[], sw: number, run: object) => void} visit
 */
export function eachRun(board, pos, sw, visit) {
  const ways = switchLocked(board, pos) ? [sw] : [0, 1];
  const at0 = occupancy(board, pos);
  for (const way of ways) {
    for (const e of engines(board)) {
      for (const d of [1, -1]) {
        const behind = behindOf(board, pos, way, e, d, at0);
        for (let pull = 0; pull <= behind.length; pull++) {
          const tail = behind.slice(0, pull);
          let now = pos;
          let steps = 0;
          for (;;) {
            const at = occupancy(board, now);
            const { ahead, target } = aheadOf(board, now, way, e, d, at);
            if (target < 0) break;
            now = shift(now, [...ahead.slice().reverse(), e, ...tail], target);
            steps += 1;
            visit(now, way, { engine: e, dir: d, steps, pull, sw: way });
          }
        }
      }
    }
  }
}

/** 갈 수 있는 모습의 수의 위 끝(넘으면 따지지 않는다. 사다리와 직접 만들기의 판은 넘지 않는다) */
export const MAX_STATES = 200000;

/**
 * 풀이: 가장 적은 횟수와 그렇게 하는 한 가지 방법.
 * @returns {{possible: boolean, fewest: number|null, path: object[], states: number}}
 *   path는 run의 차례. 같은 판에는 늘 같은 방법을 낸다. states는 처음 모습에서 갈 수 있는 모습을 끝까지 센 수(되는 판도 끝까지 센다)
 */
export function solve(board) {
  const start = startState(board);
  const parent = new Map();
  const first = stateKey(board, start.pos, start.sw);
  parent.set(first, null);
  let layer = [{ pos: start.pos, sw: start.sw, key: first }];
  let depth = 0;
  let found = null;
  let foundDepth = null;
  const isGoal = (pos) => pos.every((cell, index) => cell === board.goal[index]);
  if (isGoal(start.pos)) {
    found = first;
    foundDepth = 0;
  }
  while (layer.length > 0 && parent.size <= MAX_STATES) {
    const next = [];
    for (const item of layer) {
      eachRun(board, item.pos, item.sw, (pos, way, run) => {
        const sw = switchLocked(board, pos) ? way : 0;
        const key = stateKey(board, pos, sw);
        if (parent.has(key)) return;
        parent.set(key, { from: item.key, run });
        next.push({ pos, sw, key });
        if (found === null && isGoal(pos)) {
          found = key;
          foundDepth = depth + 1;
        }
      });
    }
    layer = next;
    depth += 1;
  }
  if (parent.size > MAX_STATES) throw new Error('모습이 너무 많아요');
  if (found === null) return { possible: false, fewest: null, path: [], states: parent.size };
  const path = [];
  for (let key = found; parent.get(key); key = parent.get(key).from) path.push(parent.get(key).run);
  path.reverse();
  return { possible: true, fewest: foundDepth, path, states: parent.size };
}

/** 한 번(run)을 해 본 모습 */
export function applyRun(board, state, run) {
  if (state.sw !== run.sw && switchLocked(board, state.pos)) return null;
  let now = { pos: state.pos.slice(), sw: run.sw };
  const at0 = occupancy(board, now.pos);
  const tail = behindOf(board, now.pos, run.sw, run.engine, run.dir, at0).slice(0, run.pull);
  if (tail.length !== run.pull) return null;
  for (let index = 0; index < run.steps; index++) {
    const at = occupancy(board, now.pos);
    const { ahead, target } = aheadOf(board, now.pos, run.sw, run.engine, run.dir, at);
    if (target < 0) return null;
    now = { pos: shift(now.pos, [...ahead.slice().reverse(), run.engine, ...tail], target), sw: run.sw };
  }
  return now;
}

/** 방법(run의 차례)을 차례로 해 본 모습들(처음 모습 다음부터). 할 수 없는 run이 있으면 null */
export function replayRuns(board, path) {
  const frames = [];
  let now = startState(board);
  for (const run of path) {
    now = applyRun(board, now, run);
    if (!now) return null;
    frames.push(now);
  }
  return frames;
}

// ---- 판 적기: 글자 한 줄로 판을 적는다(사다리와 테스트가 쓴다) ----
// 'O'는 동그라미 기관차, '1'~'3'은 동그라미 기차의 칸, 'X'는 네모 기관차, 'a'~'c'는 네모 기차의 칸, '.'은 빈칸.
// 큰길과 곁길을 '|'로 가른다. 예: { start: 'O1..|.', goal: 'O...|1', at: 2 }

const SYMBOLS = { O: { kind: 'engine', train: 0, no: 0 }, X: { kind: 'engine', train: 1, no: 0 }, 1: { kind: 'car', train: 0, no: 1 }, 2: { kind: 'car', train: 0, no: 2 }, 3: { kind: 'car', train: 0, no: 3 }, a: { kind: 'car', train: 1, no: 1 }, b: { kind: 'car', train: 1, no: 2 }, c: { kind: 'car', train: 1, no: 3 } };

/** 글자로 적은 판을 판으로. 맞지 않으면 null */
export function boardFrom({ start, goal, at }) {
  const [mainStart, spurStart = ''] = start.split('|');
  const [mainGoal, spurGoal = ''] = goal.split('|');
  if (mainStart.length !== mainGoal.length || spurStart.length !== spurGoal.length) return null;
  const full = mainStart + spurStart;
  const fullGoal = mainGoal + spurGoal;
  const symbols = [...full].filter((ch) => ch !== '.');
  if (symbols.some((ch) => !SYMBOLS[ch])) return null;
  const board = {
    main: mainStart.length,
    at,
    spur: spurStart.length,
    units: symbols.map((ch) => ({ ...SYMBOLS[ch] })),
    start: symbols.map((ch) => full.indexOf(ch)),
    goal: symbols.map((ch) => fullGoal.indexOf(ch)),
  };
  return checkBoard(board) === null ? board : null;
}

/** 판의 모습을 글자로(테스트와 기록 보기에 쓴다) */
export function textOf(board, pos) {
  const symbol = (unit) => Object.keys(SYMBOLS).find((ch) => SYMBOLS[ch].kind === unit.kind && SYMBOLS[ch].train === unit.train && SYMBOLS[ch].no === unit.no);
  const cells = new Array(cellCount(board)).fill('.');
  pos.forEach((cell, index) => {
    cells[cell] = symbol(board.units[index]);
  });
  return `${cells.slice(0, board.main).join('')}|${cells.slice(board.main).join('')}`;
}

/**
 * 두 기차가 비켜 가는 판: 동그라미 기차는 왼쪽 끝, 네모 기차는 오른쪽 끝에서 서로 마주 본다. 끝 자리는 서로 반대쪽 끝(칸의 차례는 그대로).
 * @param {{left: number, right: number, main: number, at: number, spur: number, leftBack?: boolean, rightBack?: boolean}} spec
 *   left, right: 두 기차의 칸 수(0이면 기관차만). leftBack, rightBack: 기관차가 기차의 뒤쪽(바깥쪽)에 있으면 true
 */
export function passBoard({ left, right, main, at, spur, leftBack = false, rightBack = false }) {
  const leftCars = '123'.slice(0, left);
  const rightCars = 'abc'.slice(0, right);
  const leftTrain = leftBack ? `O${leftCars}` : `${leftCars}O`;
  const rightTrain = rightBack ? `${rightCars}X` : `X${rightCars}`;
  const gap = main - leftTrain.length - rightTrain.length;
  if (gap < 1) return null;
  const empty = (count) => '.'.repeat(count);
  const spurs = empty(spur);
  return boardFrom({
    start: `${leftTrain}${empty(gap)}${rightTrain}|${spurs}`,
    goal: `${rightTrain}${empty(gap)}${leftTrain}|${spurs}`,
    at,
  });
}

/** 판에 있는 기차의 칸 수 */
export const carsOf = (board, train) => board.units.filter((unit) => unit.train === train && unit.kind === 'car').length;
/** 기관차가 둘인가(두 기차가 비켜 가는 판) */
export const twoTrains = (board) => engines(board).length === 2;
