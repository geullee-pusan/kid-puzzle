// 새 모으기를 풀이 프로그램과 다른 방법으로 다시 푼다(테스트에서만 쓴다).
// 풀이 프로그램은 나무마다의 새 수를 수 하나로 적고 "오른쪽으로 나는 나무, 왼쪽으로 나는 나무"를 고른다.
// 여기서는 새마다 앉은 나무 번호(1부터)를 작은 것부터 늘어놓은 줄로 적고, 새 두 마리(번호가 다른 두 새)와 거리를 모두 골라 본다.
// 모일 나무에 모두 앉은 모습에서 거꾸로 퍼져 나가며 모습마다 가장 적은 옮기기 수를 적는다(옮기기는 거꾸로 해도 옮기기다).

/** 나무마다의 새 수 → 새마다 앉은 나무 번호(1부터, 작은 것부터) */
export function positionsOf(birds) {
  return birds.flatMap((value, tree) => Array(value).fill(tree + 1));
}

const keyOf = (positions) => positions.join('.');

/** 한 번 옮기기로 갈 수 있는 모습들: 새 a가 d만큼 오른쪽으로, 다른 새 b가 d만큼 왼쪽으로 */
export function bruteMoves(n, positions) {
  const out = [];
  for (let a = 0; a < positions.length; a++) {
    for (let b = 0; b < positions.length; b++) {
      if (a === b) continue;
      for (let d = 1; d < n; d++) {
        if (positions[a] + d > n || positions[b] - d < 1) continue;
        const next = positions.slice();
        next[a] += d;
        next[b] -= d;
        out.push(next.sort((x, y) => x - y));
      }
    }
  }
  return out;
}

const tables = new Map();

/** 나무 n그루, 새 k마리가 나무 goal(1부터)에 모일 때까지의 가장 적은 수를 모습마다 */
export function bruteTable(n, k, goal) {
  const key = `${n}:${k}:${goal}`;
  if (tables.has(key)) return tables.get(key);
  const start = Array(k).fill(goal);
  const dist = new Map([[keyOf(start), 0]]);
  const queue = [start];
  for (let head = 0; head < queue.length; head++) {
    const here = queue[head];
    const depth = dist.get(keyOf(here));
    for (const next of bruteMoves(n, here)) {
      const id = keyOf(next);
      if (dist.has(id)) continue;
      dist.set(id, depth + 1);
      queue.push(next);
    }
  }
  tables.set(key, dist);
  return dist;
}

/**
 * 판을 다시 푼다. 정해 둔 나무(target, 0부터)가 있으면 그 나무에만, 없으면 어느 나무에든 모이는 가장 적은 수.
 * @returns {{min: number|null, trees: number[]}} trees: 모일 수 있는 나무들(0부터)
 */
export function bruteSolve(board) {
  const positions = positionsOf(board.birds);
  const k = positions.length;
  const trees = [];
  let min = null;
  for (let goal = 1; goal <= board.n; goal++) {
    if (board.target !== null && board.target !== undefined && goal !== board.target + 1) continue;
    const depth = bruteTable(board.n, k, goal).get(keyOf(positions));
    if (depth === undefined) continue;
    trees.push(goal - 1);
    if (min === null || depth < min) min = depth;
  }
  return { min, trees };
}

/** 나무 n그루에 새 k마리를 앉히는 모든 판(나무마다의 새 수) */
export function allBoards(n, k) {
  const out = [];
  const place = (tree, left, birds) => {
    if (tree === n - 1) {
      out.push([...birds, left]);
      return;
    }
    for (let here = 0; here <= left; here++) place(tree + 1, left - here, [...birds, here]);
  };
  place(0, k, []);
  return out;
}
