// 있는 만큼 받기의 판과 풀이. 순수 함수만 둔다.
// 판: { heaps: 그릇마다 구슬의 수(그릇 3~4개), limit: 정한 횟수(없으면 null) }
//   그릇은 왼쪽부터 가, 나, 다, 라 그릇이다. 코드에서는 0부터 센다(0이 가 그릇).
// 한 번 옮기기: 주는 그릇 하나와 받는 그릇 하나를 고른다. 주는 그릇은 받는 그릇에 지금 있는 만큼 구슬을 준다(받는 그릇은 두 배가 된다).
//   주는 그릇에 그만큼 없으면 줄 수 없다. 빈 그릇은 받을 것이 없어서 받는 그릇이 될 수 없다. 옮기기는 [주는 그릇, 받는 그릇]으로 적는다.
// 물음: 그릇마다 구슬 수를 똑같이 만들 수 있을까(정한 횟수가 있으면 그 안에).
//
// 바뀌지 않는 것: 구슬은 모두 몇 개인지. 주는 그릇에서 빠진 만큼 받는 그릇에 들어간다.
//   그래서 모두 몇 개가 그릇 수로 나누어떨어지지 않으면 똑같이 만들 수 없다(아이가 "모두 몇 개"로 볼 수 있는 까닭).
// 나누어떨어져도 안 되는 판이 있다. 마지막에 받은 그릇은 두 배가 되었으니 받고 나면 늘 둘로 똑같이 나뉘는 수다.
//   그릇마다 홀수 개씩인 모습은 처음 모습이 아니면 끝에 올 수 없다("왜 그럴까?"에서 거꾸로 가 보며 보인다).
//   그 밖에도 모든 경우를 따져야만 아는 판이 있다(그릇 셋, 구슬 12개의 3, 3, 6처럼). 그런 판은 사다리에 내지 않고 직접 만들기에서만 만난다.
// 가장 적은 옮기기 수: 처음 모습에서 너비 우선 탐색으로 구한다. 구슬이 40개까지라서 모습은 많아야 1만 몇천 가지다.

/** 그릇 수와 구슬 수의 범위 */
export const MIN_BOWLS = 3;
export const MAX_BOWLS = 4;
export const MIN_TOTAL = 2;
export const MAX_TOTAL = 40;

const count = (value) => Number.isInteger(value) && value >= 0;

export const totalOf = (heaps) => heaps.reduce((sum, value) => sum + value, 0);

/** 그릇마다 구슬 수가 같은가 */
export const isEqual = (heaps) => heaps.every((value) => value === heaps[0]);

/** 판이 규격에 맞는가. 맞으면 null, 아니면 까닭 */
export function checkBoard(board) {
  if (!board || typeof board !== 'object') return 'no-board';
  const { heaps, limit } = board;
  if (!Array.isArray(heaps) || heaps.length < MIN_BOWLS || heaps.length > MAX_BOWLS || !heaps.every(count)) return 'heaps';
  const total = totalOf(heaps);
  if (total < MIN_TOTAL || total > MAX_TOTAL) return 'total';
  if (limit !== null && (!Number.isInteger(limit) || limit < 1)) return 'limit';
  return null;
}

export function copyBoard(board) {
  return { heaps: board.heaps.slice(), limit: board.limit ?? null };
}

/** 판을 한 줄의 글로(같은 판인지 견주고, 적어 둘 때 쓴다) */
export function boardKey(board) {
  return `${board.heaps.join(',')}${board.limit === null || board.limit === undefined ? '' : `@${board.limit}`}`;
}

export const sameBoard = (a, b) => boardKey(a) === boardKey(b);

// ---- 옮기기 ----

/**
 * 주는 그릇 from이 받는 그릇 to에 줄 수 없는 까닭. 줄 수 있으면 null.
 *   'same'  같은 그릇, 'empty' 받는 그릇이 비어 있다, 'few' 주는 그릇의 구슬이 받는 그릇보다 적다
 */
export function refusalOf(heaps, from, to) {
  if (from === to) return 'same';
  if (heaps[to] === 0) return 'empty';
  if (heaps[from] < heaps[to]) return 'few';
  return null;
}

export const canGive = (heaps, from, to) => refusalOf(heaps, from, to) === null;

/** 옮긴 뒤의 모습 */
export function give(heaps, from, to) {
  const next = heaps.slice();
  next[from] -= heaps[to];
  next[to] += heaps[to];
  return next;
}

/** 그릇 from이 줄 수 있는 그릇들 */
export const receiversOf = (heaps, from) => heaps.map((_, to) => to).filter((to) => canGive(heaps, from, to));

/** 한 번 옮기기로 갈 수 있는 모습마다 그 옮기기 */
export function nextOf(heaps) {
  const out = [];
  for (let from = 0; from < heaps.length; from++) {
    for (let to = 0; to < heaps.length; to++) if (canGive(heaps, from, to)) out.push({ move: [from, to], heaps: give(heaps, from, to) });
  }
  return out;
}

/**
 * 처음 모습에서 옮기기들을 차례로 한 모습.
 * @returns {{ok: boolean, heaps: number[], moves: number}} ok가 거짓이면 할 수 없는 옮기기가 있었다(heaps는 그 앞까지의 모습)
 */
export function replay(board, trail) {
  let heaps = board.heaps.slice();
  if (!Array.isArray(trail)) return { ok: false, heaps, moves: 0 };
  let moves = 0;
  for (const move of trail) {
    const ok = Array.isArray(move) && move.length === 2 && move.every((bowl) => Number.isInteger(bowl) && bowl >= 0 && bowl < heaps.length);
    if (!ok || !canGive(heaps, move[0], move[1])) return { ok: false, heaps, moves };
    heaps = give(heaps, move[0], move[1]);
    moves += 1;
  }
  return { ok: true, heaps, moves };
}

/**
 * 거꾸로 한 번: 이 모습이 되기 바로 전에 있을 수 있는 모습들. 받은 그릇은 두 배가 되었으니 받기 전에는 반이었고,
 * 준 그릇은 그 반만큼 더 있었다. 받은 그릇이 둘로 똑같이 나뉘지 않으면(또는 비어 있으면) 그 그릇은 받은 그릇일 수 없다.
 */
export function previousOf(heaps) {
  const out = [];
  for (let to = 0; to < heaps.length; to++) {
    if (heaps[to] === 0 || heaps[to] % 2 !== 0) continue;
    const half = heaps[to] / 2;
    for (let from = 0; from < heaps.length; from++) {
      if (from === to) continue;
      const before = heaps.slice();
      before[to] = half;
      before[from] += half;
      out.push({ move: [from, to], heaps: before });
    }
  }
  return out;
}

// ---- 풀이 ----

/**
 * 판을 푼다(너비 우선 탐색).
 * @returns {{possible: boolean, min: number|null, steps: number[][], total: number, share: number|null, reason: string|null, tried: number}}
 *   steps  가장 적게 옮기는 한 가지 방법([주는 그릇, 받는 그릇]). 안 되는 판이면 빈 목록
 *   share  똑같아졌을 때 그릇마다의 구슬 수(모두 몇 개가 그릇 수로 나누어떨어지지 않으면 null)
 *   reason 안 되는 까닭: 'count'(모두 몇 개가 그릇 수로 나누어떨어지지 않는다) | 'search'(모든 경우를 해 봐도 안 된다). 되는 판은 null
 *   tried  처음 모습에서 갈 수 있는 모습의 수(안 되는 판에서 선생님이 해 본 모습의 수. 처음 모습도 센다)
 */
export function solve(board) {
  const { heaps } = board;
  const total = totalOf(heaps);
  const share = total % heaps.length === 0 ? total / heaps.length : null;
  const startKey = heaps.join(',');
  const parent = new Map([[startKey, null]]);
  let layer = [heaps];
  let found = isEqual(heaps) ? heaps : null;
  while (!found && layer.length > 0) {
    const next = [];
    for (const state of layer) {
      for (const item of nextOf(state)) {
        const key = item.heaps.join(',');
        if (parent.has(key)) continue;
        parent.set(key, { from: state.join(','), move: item.move });
        if (isEqual(item.heaps)) {
          found = item.heaps;
          break;
        }
        next.push(item.heaps);
      }
      if (found) break;
    }
    layer = next;
  }
  if (!found) return { possible: false, min: null, steps: [], total, share, reason: share === null ? 'count' : 'search', tried: parent.size };
  const steps = [];
  for (let key = found.join(','); parent.get(key) !== null; key = parent.get(key).from) steps.unshift(parent.get(key).move);
  return { possible: true, min: steps.length, steps, total, share, reason: null, tried: parent.size };
}

/** 정한 횟수: 판에 적혀 있으면 그 수, 없으면 null */
export const limitOf = (board) => board.limit ?? null;
