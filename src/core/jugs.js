// 통 세 개로 물 재기의 판과 풀이. 순수 함수만 둔다.
// 판: { sizes: 통마다 크기(리터, 통 2~3개), start: 처음에 통마다 든 물, tap: 수도와 버리는 곳이 있는가, goal: 만들 양, two: 두 통에 goal씩인가, limit: 정한 횟수(없으면 null) }
//   통은 왼쪽부터 가, 나, 다 통이다. 코드에서는 0부터 센다(0이 가 통). 통에는 눈금이 없다.
//   수도 있는 판: 처음에 통이 모두 비어 있다. 수도로 통 하나를 가득 채우거나(받기), 통 하나를 버리는 곳에 다 비울 수 있다(버리기).
//   닫힌 판: 수도와 버리는 곳이 없다. 처음에 가장 큰 통이 가득 차 있고 나머지는 비어 있다(직접 만들기도 같다).
// 한 번 붓기: 붓는 통에서 받는 통으로, 붓는 통이 비거나 받는 통이 가득 찰 때까지 붓는다. 그 사이에서 멈출 수 없다.
//   붓기, 받기, 버리기를 모두 한 번으로 센다. 옮기기는 [붓는 곳, 받는 곳]으로 적는다. 붓는 곳 -1은 수도, 받는 곳 -1은 버리는 곳이다.
// 물음: 어느 통에든 goal리터가 들게 할 수 있을까(two면 두 통에 goal리터씩. 닫힌 판에서 물을 둘로 똑같이 나누는 판).
//
// 바뀌지 않는 것: 붓고 나면 새 양은 있던 양에 통의 크기를 더하거나 뺀 양이다(붓는 통이 비면 두 양의 합, 받는 통이 차면 받는 통의 크기를 뺀 나머지).
//   그래서 통의 크기와 처음 양을 모두 나누는 가장 큰 수(divisorOf)의 배수만 나온다. 이 수로 나누어떨어지지 않는 양은 만들 수 없다.
//   수도 있는 판에서는 그 배수가 가장 큰 통까지 모두 나온다(테스트가 통 둘, 셋에서 확인한다).
//   닫힌 판에서는 그 배수 가운데에도 끝내 안 나오는 양이 있다(4, 5, 6리터 통에 6리터의 3리터처럼). 모든 경우를 따져야 알아서 사다리에 내지 않는다.
// 가장 적은 붓기 수: 처음 모습에서 너비 우선 탐색으로 구한다. 통 셋이 12리터까지라 모습은 많아야 2천 몇백 가지다.

/** 통 수와 크기의 범위 */
export const MIN_JUGS = 2;
export const MAX_JUGS = 3;
export const MIN_SIZE = 1;
export const MAX_SIZE = 12;
/** 수도, 버리는 곳(옮기기에 적는 수) */
export const TAP = -1;
export const DRAIN = -1;

const whole = (value) => Number.isInteger(value) && value >= 0;

export const gcd = (a, b) => (b === 0 ? a : gcd(b, a % b));

/** 통의 크기와 처음 양을 모두 나누는 가장 큰 수(나오는 양은 모두 이 수의 배수다) */
export const divisorOf = (board) => [...board.sizes, ...board.start].reduce((g, value) => gcd(g, value), 0);

/** 가장 큰 통의 크기 */
export const biggest = (sizes) => Math.max(...sizes);

/** 닫힌 판의 처음 모습: 가장 큰 통(같은 크기가 여럿이면 맨 오른쪽)이 가득 차 있다 */
export function closedStart(sizes) {
  const top = sizes.lastIndexOf(biggest(sizes));
  return sizes.map((size, jug) => (jug === top ? size : 0));
}

/** 판이 규격에 맞는가. 맞으면 null, 아니면 까닭 */
export function checkBoard(board) {
  if (!board || typeof board !== 'object') return 'no-board';
  const { sizes, start, tap, goal, two, limit } = board;
  if (!Array.isArray(sizes) || sizes.length < MIN_JUGS || sizes.length > MAX_JUGS) return 'sizes';
  if (!sizes.every((size) => Number.isInteger(size) && size >= MIN_SIZE && size <= MAX_SIZE)) return 'sizes';
  if (typeof tap !== 'boolean') return 'tap';
  if (!Array.isArray(start) || start.length !== sizes.length || !start.every((value, jug) => whole(value) && value <= sizes[jug])) return 'start';
  // 수도 있는 판은 빈 통에서, 닫힌 판은 가장 큰 통이 가득 찬 채로 시작한다
  const expected = tap ? sizes.map(() => 0) : closedStart(sizes);
  if (start.join() !== expected.join()) return 'start';
  if (!Number.isInteger(goal) || goal < 1 || goal > MAX_SIZE) return 'goal';
  if (typeof two !== 'boolean') return 'two';
  if (limit !== null && (!Number.isInteger(limit) || limit < 1)) return 'limit';
  return null;
}

export function copyBoard(board) {
  return { sizes: board.sizes.slice(), start: board.start.slice(), tap: board.tap, goal: board.goal, two: board.two, limit: board.limit ?? null };
}

/** 판을 한 줄의 글로(같은 판인지 견주고, 적어 둘 때 쓴다) */
export function boardKey(board) {
  return `${board.tap ? 'tap' : 'closed'}:${board.sizes.join(',')}>${board.two ? 'two' : ''}${board.goal}${board.limit === null || board.limit === undefined ? '' : `@${board.limit}`}`;
}

export const sameBoard = (a, b) => boardKey(a) === boardKey(b);

/** 이 모습이 물음대로인가 */
export function reached(board, water) {
  const hits = water.filter((value) => value === board.goal).length;
  return hits >= (board.two ? 2 : 1);
}

// ---- 붓기 ----

/**
 * 붓는 곳 from에서 받는 곳 to로 부을 수 없는 까닭. 부을 수 있으면 null.
 *   'same' 같은 통, 'empty' 붓는 통이 비어 있다, 'full' 받는 통이 가득 차 있다, 'no-tap' 수도나 버리는 곳이 없는 판, 'tap-drain' 수도에서 버리는 곳으로
 */
export function refusalOf(board, water, from, to) {
  if (from === TAP && to === DRAIN) return 'tap-drain';
  if ((from === TAP || to === DRAIN) && !board.tap) return 'no-tap';
  if (from === to) return 'same';
  if (from !== TAP && water[from] === 0) return 'empty';
  if (to !== DRAIN && water[to] === board.sizes[to]) return 'full';
  return null;
}

export const canPour = (board, water, from, to) => refusalOf(board, water, from, to) === null;

/** 부은 뒤의 모습과 옮겨 간 양 */
export function pourOf(board, water, from, to) {
  const next = water.slice();
  let moved;
  if (from === TAP) {
    moved = board.sizes[to] - water[to];
    next[to] = board.sizes[to];
  } else if (to === DRAIN) {
    moved = water[from];
    next[from] = 0;
  } else {
    moved = Math.min(water[from], board.sizes[to] - water[to]);
    next[from] -= moved;
    next[to] += moved;
  }
  return { water: next, moved };
}

export const pour = (board, water, from, to) => pourOf(board, water, from, to).water;

/** 이 판에서 고를 수 있는 붓는 곳들(수도는 TAP) */
export const sourcesOf = (board) => [...(board.tap ? [TAP] : []), ...board.sizes.map((_, jug) => jug)];

/** 붓는 곳 from이 부을 수 있는 받는 곳들(버리는 곳은 DRAIN) */
export function targetsOf(board, water, from) {
  const all = [...board.sizes.map((_, jug) => jug), ...(board.tap ? [DRAIN] : [])];
  return all.filter((to) => !(from === TAP && to === DRAIN) && canPour(board, water, from, to));
}

/** 한 번 붓기로 갈 수 있는 모습마다 그 옮기기 */
export function nextOf(board, water) {
  const out = [];
  for (const from of sourcesOf(board)) for (const to of targetsOf(board, water, from)) out.push({ move: [from, to], water: pour(board, water, from, to) });
  return out;
}

const validEnd = (board, value, end) => Number.isInteger(value) && ((value === end && board.tap) || (value >= 0 && value < board.sizes.length));

/**
 * 처음 모습에서 옮기기들을 차례로 한 모습.
 * @returns {{ok: boolean, water: number[], moves: number}} ok가 거짓이면 할 수 없는 옮기기가 있었다(water는 그 앞까지의 모습)
 */
export function replay(board, trail) {
  let water = board.start.slice();
  if (!Array.isArray(trail)) return { ok: false, water, moves: 0 };
  let moves = 0;
  for (const move of trail) {
    const ok = Array.isArray(move) && move.length === 2 && validEnd(board, move[0], TAP) && validEnd(board, move[1], DRAIN);
    if (!ok || !canPour(board, water, move[0], move[1])) return { ok: false, water, moves };
    water = pour(board, water, move[0], move[1]);
    moves += 1;
  }
  return { ok: true, water, moves };
}

/** 지나온 모습들에서 어느 통에든 한 번이라도 든 양(0도 센다). 작은 것부터 */
export function seenAmounts(board, trail) {
  const seen = new Set(board.start);
  let water = board.start.slice();
  for (const move of trail) {
    water = pour(board, water, move[0], move[1]);
    for (const value of water) seen.add(value);
  }
  return [...seen].sort((a, b) => a - b);
}

// ---- 풀이 ----

/**
 * 판을 푼다(너비 우선 탐색. 처음 모습에서 갈 수 있는 모든 모습을 다 본다).
 * @returns {{possible: boolean, min: number|null, steps: number[][], reach: number[], states: number, divisor: number, reason: string|null, all: number[][]}}
 *   steps    가장 적게 붓는 한 가지 방법. 안 되는 판이면 빈 목록
 *   reach    갈 수 있는 모습에서 어느 통에든 들 수 있는 양(0도 센다). 작은 것부터
 *   states   처음 모습에서 갈 수 있는 모습의 수(처음 모습도 센다)
 *   divisor  통의 크기와 처음 양을 모두 나누는 가장 큰 수
 *   reason   안 되는 까닭: 'big'(만들 양이 가장 큰 통보다 크다) | 'divisor'(만들 양이 divisor로 나누어떨어지지 않는다) | 'search'(모든 경우를 해 봐도 안 된다). 되는 판은 null
 *   all      갈 수 있는 모든 모습(처음 모습부터, 붓는 횟수가 적은 차례)
 */
export function solve(board) {
  const start = board.start.slice();
  const parent = new Map([[start.join(','), null]]);
  const all = [start];
  let layer = [start];
  let found = reached(board, start) ? start : null;
  while (layer.length > 0) {
    const next = [];
    for (const state of layer) {
      for (const item of nextOf(board, state)) {
        const key = item.water.join(',');
        if (parent.has(key)) continue;
        parent.set(key, { from: state.join(','), move: item.move });
        all.push(item.water);
        if (!found && reached(board, item.water)) found = item.water;
        next.push(item.water);
      }
    }
    layer = next;
  }
  const reach = [...new Set(all.flat())].sort((a, b) => a - b);
  const divisor = divisorOf(board);
  const base = { reach, states: all.length, divisor, all };
  if (!found) {
    const reason = board.goal > biggest(board.sizes) ? 'big' : board.goal % divisor !== 0 ? 'divisor' : 'search';
    return { possible: false, min: null, steps: [], reason, ...base };
  }
  const steps = [];
  for (let key = found.join(','); parent.get(key) !== null; key = parent.get(key).from) steps.unshift(parent.get(key).move);
  return { possible: true, min: steps.length, steps, reason: null, ...base };
}

/** 정한 횟수: 판에 적혀 있으면 그 수, 없으면 null */
export const limitOf = (board) => board.limit ?? null;
