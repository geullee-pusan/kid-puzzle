// 의자 돌리기의 판과 풀이. 순수 함수만 둔다.
// 판: { w: 가로 칸 수, h: 세로 칸 수, boxes: 상자가 놓인 칸들(작은 번호부터), start: 처음 의자, target: 점선 자리 }
//   칸 번호는 y × w + x(왼쪽 위가 0). 의자와 점선 자리는 { cell: 칸, face: 등받이 쪽 }이다.
//   등받이 쪽: 0 위, 1 오른쪽, 2 아래, 3 왼쪽(위에서 내려다본 그림에서 등받이가 칸의 어느 변에 붙어 있는가).
// 한 번 돌리기: 의자(칸 하나를 차지하는 네모)를 네 귀퉁이 가운데 하나를 축으로 90도 돌린다. 의자는 그 귀퉁이에 닿은 옆 칸으로 가고 등받이도 90도 돈다.
//   귀퉁이: 0 왼쪽 위, 1 오른쪽 위, 2 오른쪽 아래, 3 왼쪽 아래. 돌리는 쪽: 1 시계 방향, -1 시계 반대 방향.
//   귀퉁이 k를 축으로 시계 방향이면 (k + 3) % 4 쪽 옆 칸으로(왼쪽 위 → 왼쪽, 오른쪽 위 → 위, 오른쪽 아래 → 오른쪽, 왼쪽 아래 → 아래),
//   시계 반대 방향이면 k 쪽 옆 칸으로 간다(왼쪽 위 → 위, 오른쪽 위 → 오른쪽, 오른쪽 아래 → 아래, 왼쪽 아래 → 왼쪽).
//   등받이 쪽은 시계 방향이면 1 늘고, 반대 방향이면 1 준다(4로 나눈 나머지). 그래서 옆 칸 넷에 저마다 두 가지(등받이가 두 쪽)로 갈 수 있다.
//   방 밖이나 상자 칸에는 놓을 수 없다. 돌아가는 동안 지나가는 칸은 따지지 않는다(의자를 들어서 다리 하나로 돌린다).
// 물음: 의자를 점선 자리(칸과 등받이 쪽이 모두 같게)에 놓을 수 있을까. 놓을 수 있으면 가장 적게 몇 번 돌리면 될까.
//
// 바뀌지 않는 것: 바닥을 바둑판처럼 칠하면(칸 (x, y)의 색은 (x + y) % 2) 한 번 돌릴 때마다 의자는 다른 색 칸으로 가고,
//   등받이는 가로(위나 아래)와 세로(왼쪽이나 오른쪽)를 오간다. 그래서 (칸의 색 + 등받이 쪽) % 2는 늘 그대로다.
//   바로 옆 칸에 같은 방향으로는 색만 바뀌니 놓을 수 없다.
// 풀이 프로그램은 (칸, 등받이 쪽) 상태를 너비 우선으로 모두 따진다. 따져 보니(테스트가 다른 방법으로 다시 확인한다)
//   놓을 수 있는 것은 "색과 등받이의 짝이 같고, 점선 자리가 의자 칸과 (상자를 피해) 옆 칸으로 이어진 같은 덩어리에 있는" 때뿐이다.
//   다만 의자 칸 하나만 덩어리를 이루면(둘레가 모두 막혔으면) 한 번도 돌릴 수 없다.
//   그래서 안 되는 판의 까닭은 셋으로 나뉜다: 'colour'(짝이 다르다. 바닥을 칠하면 보인다), 'walled'(상자가 길을 막는다), 'stuck'(돌릴 곳이 없다).
//   상자가 없는 방에서 가장 적은 횟수는 의자 칸과 점선 칸 사이의 가로·세로 칸 수의 합이다(같은 칸에서 등받이만 반대로면 2번).

/** 방의 크기 범위 */
export const MIN_SIDE = 1;
export const MAX_SIDE = 6;

/** 옆 칸 쪽: 0 위, 1 오른쪽, 2 아래, 3 왼쪽 */
export const DIRS = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];

/** 귀퉁이의 자리(칸의 왼쪽 위에서 본 x, y): 0 왼쪽 위, 1 오른쪽 위, 2 오른쪽 아래, 3 왼쪽 아래 */
export const CORNER_AT = [
  [0, 0],
  [1, 0],
  [1, 1],
  [0, 1],
];

/** 돌리는 쪽 */
export const CW = 1;
export const CCW = -1;
export const SPINS = [CW, CCW];

const isInt = (value) => Number.isInteger(value);

export const xyOf = (w, cell) => [cell % w, Math.floor(cell / w)];
export const cellOf = (w, x, y) => y * w + x;

/** 칸의 색(바둑판 칠하기): 0 동그라미 칸, 1 세모 칸. 왼쪽 위 칸이 동그라미 칸이다 */
export const colourOf = (w, cell) => {
  const [x, y] = xyOf(w, cell);
  return (x + y) % 2;
};

/** 등받이의 갈래: 0 가로(위나 아래), 1 세로(왼쪽이나 오른쪽) */
export const kindOf = (face) => face % 2;

/** 의자 자리 하나의 짝: (칸의 색 + 등받이 갈래) % 2. 한 번 돌려도 그대로다 */
export const pairOf = (w, pose) => (colourOf(w, pose.cell) + kindOf(pose.face)) % 2;

/** 귀퉁이와 돌리는 쪽으로 의자가 가는 옆 칸의 쪽과 등받이의 바뀜 */
export function turnOf(corner, spin) {
  return spin === CW ? { dir: (corner + 3) % 4, delta: 1 } : { dir: corner, delta: 3 };
}

const poseOk = (board, pose) =>
  pose && typeof pose === 'object' && isInt(pose.cell) && pose.cell >= 0 && pose.cell < board.w * board.h && isInt(pose.face) && pose.face >= 0 && pose.face < 4;

/** 판이 규격에 맞는가. 맞으면 null, 아니면 까닭 */
export function checkBoard(board) {
  if (!board || typeof board !== 'object') return 'no-board';
  const { w, h, boxes, start, target } = board;
  if (![w, h].every((side) => isInt(side) && side >= MIN_SIDE && side <= MAX_SIDE)) return 'size';
  if (!Array.isArray(boxes) || !boxes.every((cell) => isInt(cell) && cell >= 0 && cell < w * h)) return 'boxes';
  for (let index = 1; index < boxes.length; index++) if (boxes[index] <= boxes[index - 1]) return 'boxes';
  if (!poseOk(board, start) || !poseOk(board, target)) return 'pose';
  if (boxes.includes(start.cell) || boxes.includes(target.cell)) return 'on-box';
  return null;
}

export const copyPose = (pose) => ({ cell: pose.cell, face: pose.face });

export function copyBoard(board) {
  return { w: board.w, h: board.h, boxes: board.boxes.slice(), start: copyPose(board.start), target: copyPose(board.target) };
}

/** 판을 한 줄의 글로(같은 판인지 견주고, 적어 둘 때 쓴다) */
export function boardKey(board) {
  return `${board.w}x${board.h}:${board.boxes.join(',')}:${board.start.cell}.${board.start.face}>${board.target.cell}.${board.target.face}`;
}

export const sameBoard = (a, b) => boardKey(a) === boardKey(b);
export const samePose = (a, b) => a.cell === b.cell && a.face === b.face;

/** 칸이 방 안의 빈 바닥인가(상자가 없는가) */
export function isFloor(board, x, y) {
  if (x < 0 || y < 0 || x >= board.w || y >= board.h) return false;
  return !board.boxes.includes(cellOf(board.w, x, y));
}

/** 의자를 그 귀퉁이를 축으로 그쪽으로 돌린 자리. 방 밖이나 상자 칸이면 null */
export function landing(board, pose, corner, spin) {
  if (!isInt(corner) || corner < 0 || corner > 3 || !SPINS.includes(spin)) return null;
  const { dir, delta } = turnOf(corner, spin);
  const [x, y] = xyOf(board.w, pose.cell);
  const nx = x + DIRS[dir][0];
  const ny = y + DIRS[dir][1];
  if (!isFloor(board, nx, ny)) return null;
  return { cell: cellOf(board.w, nx, ny), face: (pose.face + delta) % 4 };
}

/** 지금 자리에서 할 수 있는 돌리기 모두: { corner, spin, pose } */
export function movesOf(board, pose) {
  const out = [];
  for (let corner = 0; corner < 4; corner++) {
    for (const spin of SPINS) {
      const next = landing(board, pose, corner, spin);
      if (next) out.push({ corner, spin, pose: next });
    }
  }
  return out;
}

/**
 * 처음 자리에서 돌리기들([귀퉁이, 돌리는 쪽])을 차례로 한 자리.
 * @returns {{ok: boolean, pose: object, moves: number}} ok가 거짓이면 할 수 없는 돌리기가 있었다(pose는 그 앞까지)
 */
export function replay(board, trail) {
  let pose = copyPose(board.start);
  if (!Array.isArray(trail)) return { ok: false, pose, moves: 0 };
  let moves = 0;
  for (const item of trail) {
    if (!Array.isArray(item) || item.length !== 2) return { ok: false, pose, moves };
    const next = landing(board, pose, item[0], item[1]);
    if (!next) return { ok: false, pose, moves };
    pose = next;
    moves += 1;
  }
  return { ok: true, pose, moves };
}

/** 의자 칸에서 옆 칸으로 이어진 빈 바닥의 덩어리(칸 번호의 모음) */
export function areaOf(board, cell) {
  const seen = new Set([cell]);
  const queue = [cell];
  while (queue.length > 0) {
    const at = queue.shift();
    const [x, y] = xyOf(board.w, at);
    for (const [dx, dy] of DIRS) {
      if (!isFloor(board, x + dx, y + dy)) continue;
      const next = cellOf(board.w, x + dx, y + dy);
      if (!seen.has(next)) {
        seen.add(next);
        queue.push(next);
      }
    }
  }
  return seen;
}

const stateOf = (pose) => pose.cell * 4 + pose.face;

/**
 * 판을 푼다: (칸, 등받이 쪽)을 처음 자리에서 너비 우선으로 모두 따진다.
 * @returns {{possible: boolean, min: number|null, path: number[][], reason: string|null, reach: number}}
 *   path   가장 적게 돌리는 한 가지 방법([귀퉁이, 돌리는 쪽]). 안 되는 판이면 빈 목록
 *   reason 안 되는 판의 까닭: 'colour'(색과 등받이의 짝이 다르다), 'stuck'(돌릴 곳이 없다), 'walled'(상자가 길을 막는다). 되는 판은 null
 *   reach  처음 자리에서 갈 수 있는 (칸, 등받이 쪽)의 수(처음 자리도 센다)
 */
export function solve(board) {
  const start = stateOf(board.start);
  const goal = stateOf(board.target);
  const back = new Map([[start, null]]);
  let layer = [board.start];
  while (layer.length > 0) {
    const next = [];
    for (const pose of layer) {
      for (const move of movesOf(board, pose)) {
        const key = stateOf(move.pose);
        if (back.has(key)) continue;
        back.set(key, { from: stateOf(pose), move: [move.corner, move.spin] });
        next.push(move.pose);
      }
    }
    layer = next;
  }
  const reach = back.size;
  if (!back.has(goal)) {
    let reason = 'walled';
    if (pairOf(board.w, board.start) !== pairOf(board.w, board.target)) reason = 'colour';
    else if (areaOf(board, board.start.cell).size === 1) reason = 'stuck';
    return { possible: false, min: null, path: [], reason, reach };
  }
  const path = [];
  for (let at = goal; back.get(at) !== null; at = back.get(at).from) path.unshift(back.get(at).move);
  return { possible: true, min: path.length, path, reason: null, reach };
}

/** 상자가 없는 방에서의 가장 적은 횟수(짝이 맞을 때): 가로·세로 칸 수의 합, 같은 칸이면 등받이가 그대로 0번, 반대면 2번 */
export function openMin(w, from, to) {
  const [ax, ay] = xyOf(w, from.cell);
  const [bx, by] = xyOf(w, to.cell);
  const steps = Math.abs(ax - bx) + Math.abs(ay - by);
  if (steps > 0) return steps;
  return from.face === to.face ? 0 : 2;
}
