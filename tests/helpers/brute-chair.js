// 의자 돌리기를 풀이 프로그램과 다른 방법으로 따진다(테스트에서만 쓴다).
// 돌리기: 의자의 네 꼭짓점과 등받이 가운데 점을 좌표로 적고, 축 귀퉁이를 중심으로 90도(시계 방향이면 (x, y) → (−y, x)) 직접 돌린다.
//   돌린 네 꼭짓점의 가장 작은 x, y가 새 칸이고, 등받이 가운데 점이 새 칸 가운데에서 어느 쪽에 있는지로 등받이 쪽을 읽는다.
// 갈 수 있는 자리는 깊이 우선으로 모두 모으고, 가장 적은 횟수는 "더 줄지 않을 때까지 이웃에서 하나 더해 보기"(벨만-포드)로 센다.

/** 귀퉁이의 좌표(칸의 왼쪽 위에서): 왼쪽 위, 오른쪽 위, 오른쪽 아래, 왼쪽 아래 */
const CORNERS = [
  [0, 0],
  [1, 0],
  [1, 1],
  [0, 1],
];

/** 등받이 가운데 점(칸의 왼쪽 위에서. 칸 가운데에서 등받이 쪽으로 반 칸) */
const BACK = [
  [0.5, 0],
  [1, 0.5],
  [0.5, 1],
  [0, 0.5],
];

/** 점 p를 중심 c로 90도 돌린다. spin 1은 화면에서 시계 방향(아래가 y+) */
function rotate([px, py], [cx, cy], spin) {
  const dx = px - cx;
  const dy = py - cy;
  return spin === 1 ? [cx - dy, cy + dx] : [cx + dy, cy - dx];
}

/** 자리 하나를 그 귀퉁이를 축으로 돌린 자리({x, y, face}). 방 밖이나 상자면 null */
export function bruteTurn(board, pose, corner, spin) {
  const x = pose.cell % board.w;
  const y = Math.floor(pose.cell / board.w);
  const pivot = [x + CORNERS[corner][0], y + CORNERS[corner][1]];
  const points = CORNERS.map(([cx, cy]) => rotate([x + cx, y + cy], pivot, spin));
  const nx = Math.min(...points.map((p) => p[0]));
  const ny = Math.min(...points.map((p) => p[1]));
  const [bx, by] = rotate([x + BACK[pose.face][0], y + BACK[pose.face][1]], pivot, spin);
  const face = BACK.findIndex(([ox, oy]) => Math.abs(nx + ox - bx) < 1e-9 && Math.abs(ny + oy - by) < 1e-9);
  if (nx < 0 || ny < 0 || nx >= board.w || ny >= board.h) return null;
  const cell = ny * board.w + nx;
  if (board.boxes.includes(cell)) return null;
  return { cell, face };
}

/** 한 자리에서 할 수 있는 돌리기 모두 */
export function bruteMoves(board, pose) {
  const out = [];
  for (let corner = 0; corner < 4; corner++) {
    for (const spin of [1, -1]) {
      const next = bruteTurn(board, pose, corner, spin);
      if (next) out.push({ corner, spin, pose: next });
    }
  }
  return out;
}

const key = (pose) => `${pose.cell}/${pose.face}`;

/** 처음 자리에서 갈 수 있는 자리마다 가장 적은 횟수(Map: 'cell/face' → 수) */
export function bruteDistances(board, start = board.start) {
  // 깊이 우선으로 갈 수 있는 자리를 모두 모은다
  const seen = new Map([[key(start), start]]);
  const stack = [start];
  while (stack.length > 0) {
    const pose = stack.pop();
    for (const move of bruteMoves(board, pose)) {
      if (!seen.has(key(move.pose))) {
        seen.set(key(move.pose), move.pose);
        stack.push(move.pose);
      }
    }
  }
  // 이웃에서 하나 더한 것보다 크면 줄인다. 더 줄지 않을 때까지 되풀이한다
  const dist = new Map([...seen.keys()].map((name) => [name, Infinity]));
  dist.set(key(start), 0);
  for (let changed = true; changed; ) {
    changed = false;
    for (const [name, pose] of seen) {
      const here = dist.get(name);
      if (here === Infinity) continue;
      for (const move of bruteMoves(board, pose)) {
        if (dist.get(key(move.pose)) > here + 1) {
          dist.set(key(move.pose), here + 1);
          changed = true;
        }
      }
    }
  }
  return dist;
}

/** 판의 가장 적은 횟수(안 되면 null) */
export function bruteMin(board) {
  return bruteDistances(board).get(key(board.target)) ?? null;
}

/** 돌리기 목록([귀퉁이, 돌리는 쪽])을 차례로 한 자리(할 수 없는 것이 있으면 null) */
export function bruteWalk(board, path, start = board.start) {
  let pose = start;
  for (const [corner, spin] of path) {
    pose = bruteTurn(board, pose, corner, spin);
    if (!pose) return null;
  }
  return pose;
}

/** 의자 칸과 옆 칸으로 이어진 빈 바닥의 칸들(채우기) */
export function bruteArea(board, cell) {
  const out = new Set();
  const fill = (c) => {
    if (out.has(c) || board.boxes.includes(c)) return;
    out.add(c);
    const x = c % board.w;
    const y = Math.floor(c / board.w);
    if (x > 0) fill(c - 1);
    if (x < board.w - 1) fill(c + 1);
    if (y > 0) fill(c - board.w);
    if (y < board.h - 1) fill(c + board.w);
  };
  fill(cell);
  return out;
}
