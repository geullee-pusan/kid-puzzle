// 통 세 개로 물 재기를 풀이 프로그램과 다른 방법으로 다시 푼다(테스트에서만 쓴다).
// 풀이 프로그램은 붓는 곳과 받는 곳을 고르는 옮기기로 너비 우선 탐색을 한다. 여기서는 붓기를 "받는 통에 남은 자리와 붓는 통의 물 가운데 작은 만큼"으로 따로 적고,
//   갈 수 있는 모습의 모임이 더 늘지 않을 때까지 되풀이해 넓힌다. 가장 적은 붓기 수도 모든 모습의 수를 한 바퀴씩 고쳐 가며(더 줄지 않을 때까지) 구한다.

/** 한 번에 갈 수 있는 모습들(같은 모습이 여러 번 나와도 된다) */
export function stepsOf(sizes, tap, water) {
  const out = [];
  const n = sizes.length;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      if (i === j) continue;
      const room = sizes[j] - water[j];
      const amount = water[i] < room ? water[i] : room;
      if (amount <= 0) continue;
      const next = water.slice();
      next[i] = water[i] - amount;
      next[j] = water[j] + amount;
      out.push(next);
    }
  }
  if (tap) {
    for (let j = 0; j < n; j++) {
      if (water[j] !== sizes[j]) out.push(water.map((value, k) => (k === j ? sizes[j] : value)));
      if (water[j] !== 0) out.push(water.map((value, k) => (k === j ? 0 : value)));
    }
  }
  return out;
}

/** 처음 모습에서 갈 수 있는 모든 모습까지의 가장 적은 붓기 수(모습의 글 → 수) */
export function distances(sizes, tap, start) {
  const dist = new Map([[start.join(' '), 0]]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const [key, d] of [...dist]) {
      for (const next of stepsOf(sizes, tap, key.split(' ').map(Number))) {
        const nextKey = next.join(' ');
        if (!dist.has(nextKey) || dist.get(nextKey) > d + 1) {
          dist.set(nextKey, d + 1);
          changed = true;
        }
      }
    }
  }
  return dist;
}

/** 처음 모습: 수도 있는 판은 빈 통, 닫힌 판은 가장 큰 통(같으면 맨 오른쪽)이 가득 */
export function startOf(sizes, tap) {
  if (tap) return sizes.map(() => 0);
  let top = 0;
  sizes.forEach((size, jug) => {
    if (size >= sizes[top]) top = jug;
  });
  return sizes.map((size, jug) => (jug === top ? size : 0));
}

/** 판을 다시 푼다: 되는지, 가장 적은 붓기 수, 나올 수 있는 양, 모습의 수 */
export function bruteSolve(board) {
  const dist = distances(board.sizes, board.tap, board.start);
  let min = null;
  const amounts = new Set();
  for (const [key, d] of dist) {
    const water = key.split(' ').map(Number);
    for (const value of water) amounts.add(value);
    const hits = water.filter((value) => value === board.goal).length;
    if (hits >= (board.two ? 2 : 1) && (min === null || d < min)) min = d;
  }
  return { possible: min !== null, min, reach: [...amounts].sort((a, b) => a - b), states: dist.size };
}
