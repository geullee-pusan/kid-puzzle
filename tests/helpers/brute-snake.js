// 제 몸에 닿지 않는 가장 긴 뱀을 풀이 프로그램과 다른 방법으로 다시 센다(테스트 전용).
// 풀이 프로그램은 머리에서 깊이 우선으로 늘리며 "갈 수 있는 빈칸의 수"로 갈래를 버린다.
// 여기서는 갈래를 버리지 않고, (지난 칸 모음, 머리) 상태를 길이마다 한 겹씩 모두 넓힌다.
// 뱀이 규칙을 지키는지는 칸 둘씩 모두 견주어(가로세로 거리가 1인가) 본다.

const xy = (w, cell) => [cell % w, Math.floor(cell / w)];
const touch = (w, a, b) => {
  const [ax, ay] = xy(w, a);
  const [bx, by] = xy(w, b);
  return Math.abs(ax - bx) + Math.abs(ay - by) === 1;
};

/** 뱀이 규칙을 지키는가: 판 안, 돌이 아닌 칸, 겹치지 않음, 이어진 칸끼리 이웃, 이어지지 않은 칸끼리는 이웃이 아님, 출발 칸 */
export function bruteValid(board, path) {
  const { w, h, rocks, start } = board;
  if (path.length === 0) return true;
  if (start !== null && path[0] !== start) return false;
  if (new Set(path).size !== path.length) return false;
  for (const cell of path) if (!Number.isInteger(cell) || cell < 0 || cell >= w * h || rocks.includes(cell)) return false;
  for (let i = 0; i < path.length; i++) {
    for (let j = i + 1; j < path.length; j++) {
      const near = touch(w, path[i], path[j]);
      if (j === i + 1 && !near) return false;
      if (j > i + 1 && near) return false;
    }
  }
  return true;
}

/** 머리를 한 칸 더 늘릴 수 있는 칸들(모든 칸을 하나씩 붙여 보고 bruteValid로 본다) */
export function bruteNext(board, path) {
  const out = [];
  for (let cell = 0; cell < board.w * board.h; cell++) if (bruteValid(board, [...path, cell])) out.push(cell);
  return out;
}

/** 닿는 칸: 돌도 뱀도 아닌 칸 가운데 머리를 뺀 몸의 칸과 가로세로 거리가 1인 칸 */
export function bruteTouched(board, path) {
  const out = [];
  for (let cell = 0; cell < board.w * board.h; cell++) {
    if (board.rocks.includes(cell) || path.includes(cell)) continue;
    if (path.slice(0, -1).some((body) => touch(board.w, body, cell))) out.push(cell);
  }
  return out;
}

/**
 * 모든 뱀을 길이마다 한 겹씩 늘어놓는다. 같은 (지난 칸 모음, 머리)는 한 번만 둔다.
 * @returns {{max: number, layers: number[][][]}} layers[k]는 길이 k + 1인 뱀들(상태마다 하나)
 */
export function bruteLayers(board) {
  const { w, h, rocks, start } = board;
  let layer = [];
  for (let cell = 0; cell < w * h; cell++) {
    if (rocks.includes(cell) || (start !== null && cell !== start)) continue;
    layer.push([cell]);
  }
  const layers = [];
  while (layer.length > 0) {
    layers.push(layer);
    const next = new Map();
    for (const path of layer) {
      const head = path.at(-1);
      for (let cell = 0; cell < w * h; cell++) {
        if (rocks.includes(cell) || path.includes(cell) || !touch(w, head, cell)) continue;
        if (path.slice(0, -1).some((body) => touch(w, body, cell))) continue;
        const grown = [...path, cell];
        const key = `${[...grown].sort((a, b) => a - b).join(',')}:${cell}`;
        if (!next.has(key)) next.set(key, grown);
      }
    }
    layer = [...next.values()];
  }
  return { max: layers.length, layers };
}

/** 가장 긴 뱀의 길이(다른 방법) */
export const bruteLongest = (board) => bruteLayers(board).max;

/** 막힌 뱀(더 늘릴 수 없는 뱀)을 깊이 우선으로 모두 늘어놓아 그 길이들을 모은다(작은 판에서만) */
export function bruteDeadEnds(board) {
  const lengths = new Set();
  const walk = (path) => {
    const next = bruteNext(board, path);
    if (next.length === 0) {
      lengths.add(path.length);
      return;
    }
    for (const cell of next) walk([...path, cell]);
  };
  for (let cell = 0; cell < board.w * board.h; cell++) {
    if (board.rocks.includes(cell) || (board.start !== null && cell !== board.start)) continue;
    walk([cell]);
  }
  return [...lengths].sort((a, b) => a - b);
}

/** 돌이 없는 판(줄 판의 표에 쓴다) */
export const open = (w, h) => ({ w, h, rocks: [], start: null, strip: false });
