// 두 단추 승강기를 풀이 프로그램(src/core/lift.js)과 다른 방법으로 다시 푼다.
// 층 두 개씩 짝을 지어 "한 번 눌러서 갈 수 있는 짝"인지를 차이로 따지고(올라가는 수만큼 높거나 내려가는 수만큼 낮은 층),
// 층마다의 가장 적은 횟수를 더 줄지 않을 때까지 고쳐 쓴다(너비 우선 탐색을 쓰지 않는다).

/** 층 from에서 한 번 눌러 to에 갈 수 있는가(차이로 본다) */
export const stepOk = (floors, up, down, from, to) => from >= 1 && to >= 1 && from <= floors && to <= floors && (to - from === up || from - to === down);

/**
 * @param {{floors: number, up: number, down: number, start: number}} board
 * @returns {{fewest: Map<number, number>, reach: number[]}}
 */
export function bruteFewest(board) {
  const { floors, up, down, start } = board;
  const fewest = new Map([[start, 0]]);
  let changed = true;
  while (changed) {
    changed = false;
    for (let from = 1; from <= floors; from++) {
      if (!fewest.has(from)) continue;
      for (let to = 1; to <= floors; to++) {
        if (!stepOk(floors, up, down, from, to)) continue;
        const next = fewest.get(from) + 1;
        if (!fewest.has(to) || fewest.get(to) > next) {
          fewest.set(to, next);
          changed = true;
        }
      }
    }
  }
  return { fewest, reach: [...fewest.keys()].sort((a, b) => a - b) };
}

/** 누른 차례(글자 'u', 'd'의 줄)를 따라가 지나는 층들. 움직이지 못하는 누름이 있으면 null */
export function walk(board, presses) {
  const path = [board.start];
  for (const press of presses) {
    const at = path.at(-1);
    const to = press === 'u' ? at + board.up : at - board.down;
    if (!stepOk(board.floors, board.up, board.down, at, to)) return null;
    path.push(to);
  }
  return path;
}

/** 두 단추 모두 움직이지 않는 층인가(차이로 본다) */
export function bruteStuck(board, floor) {
  for (let to = 1; to <= board.floors; to++) if (stepOk(board.floors, board.up, board.down, floor, to)) return false;
  return true;
}
