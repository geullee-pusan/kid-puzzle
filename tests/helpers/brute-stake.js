// 끊긴 내기 나누기를 다른 방법으로 다시 따진다(테스트 전용).
// - 경우의 수: 남은 판을 끝까지 다 던지는 면의 줄(면의 수를 남은 판만큼 곱한 가짓수)을 하나하나 늘어놓고, 판마다 점수판처럼 한 판씩 더해 누가 먼저 닿는지 본다
// - 멈추는 길: 누가 닿으면 멈추는 길마다 그 길이 나올 가짓수(남은 판까지 면의 수를 곱한 것)를 더해도 같은지 본다
// - 컴퓨터가 해 본 수: 같은 시드 난수로 판마다 면을 다시 뽑고 다시 적은 코드로 끝까지 해 본다
import { createRng, randInt, seedFrom } from '../../src/core/rng.js';

/** 남은 판(누가 이기든 끝까지 다 던질 때)의 수 */
export const bruteRest = (board) => 2 * board.goal - board.a - board.b - 1;

/** 면의 줄을 모두 늘어놓고 가온(0)이 먼저 닿는 줄을 센다 */
export function bruteWays(board) {
  const rest = bruteRest(board);
  const total = board.sides ** rest;
  let first = 0;
  for (let code = 0; code < total; code++) {
    let x = board.a;
    let y = board.b;
    let rem = code;
    let winner = null;
    for (let at = 0; at < rest; at++) {
      const face = (rem % board.sides) + 1;
      rem = Math.floor(rem / board.sides);
      if (face <= board.mine) x += 1;
      else y += 1;
      if (winner === null && x === board.goal) winner = 0;
      if (winner === null && y === board.goal) winner = 1;
    }
    if (winner === 0) first += 1;
  }
  return { first, second: total - first, cases: total };
}

/** 멈추는 길로 센다: 길이 L에서 멈추는 길은 남은 판(rest − L)을 마저 던지는 가짓수만큼 늘어난다 */
export function bruteWaysByPaths(board) {
  const rest = bruteRest(board);
  let first = 0;
  const walk = (x, y, depth, weight) => {
    if (x === board.goal) {
      first += weight * board.sides ** (rest - depth);
      return;
    }
    if (y === board.goal) return;
    walk(x + 1, y, depth + 1, weight * board.mine);
    walk(x, y + 1, depth + 1, weight * (board.sides - board.mine));
  };
  walk(board.a, board.b, 0, 1);
  return first;
}

/** 같은 시드로 n번 끝까지 다시 해 본다. paths: 끝난 길마다의 수 */
export function bruteTally(board, n, seed) {
  const rng = createRng(seedFrom('stake-many', seed));
  let first = 0;
  const paths = new Map();
  for (let round = 0; round < n; round++) {
    let x = board.a;
    let y = board.b;
    let path = '';
    while (x < board.goal && y < board.goal) {
      if (randInt(rng, 1, board.sides) <= board.mine) {
        x += 1;
        path += '0';
      } else {
        y += 1;
        path += '1';
      }
    }
    if (x === board.goal) first += 1;
    paths.set(path, (paths.get(path) ?? 0) + 1);
  }
  return { first, second: n - first, paths };
}
