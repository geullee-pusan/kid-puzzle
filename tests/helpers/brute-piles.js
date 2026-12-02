// 있는 만큼 받기를 풀이 프로그램과 다른 방법으로 다시 푼다(테스트에서만 쓴다).
// 풀이 프로그램은 그릇의 차례가 있는 모습으로 너비 우선 탐색을 한다. 여기서는 그릇의 차례를 버리고(작은 수부터 늘어놓은 모습)
//   깊이를 하나씩 늘려 가며 깊이 우선으로 찾는다. 옮기기 규칙은 이름이 붙은 그릇이 없어도 같으므로 차례를 버려도 답은 같다.

/** 작은 수부터 늘어놓은 모습 */
const sorted = (heaps) => heaps.slice().sort((a, b) => a - b);

/** 한 번 옮긴 모습들(차례를 버린 모습) */
export function stepsOf(heaps) {
  const out = [];
  for (let i = 0; i < heaps.length; i++) {
    for (let j = 0; j < heaps.length; j++) {
      if (i === j || heaps[j] === 0 || heaps[i] < heaps[j]) continue;
      const next = heaps.slice();
      next[i] = heaps[i] - heaps[j];
      next[j] = heaps[j] * 2;
      out.push(sorted(next));
    }
  }
  return out;
}

const same = (heaps) => heaps.every((value) => value === heaps[0]);

/** 처음 모습에서 갈 수 있는 모든 모습(차례를 버린 모습의 글) */
export function closureOf(heaps) {
  const seen = new Set([sorted(heaps).join(' ')]);
  const stack = [sorted(heaps)];
  while (stack.length > 0) {
    for (const next of stepsOf(stack.pop())) {
      const key = next.join(' ');
      if (seen.has(key)) continue;
      seen.add(key);
      stack.push(next);
    }
  }
  return seen;
}

/** 그릇의 차례가 있는 모습으로 셌을 때 갈 수 있는 모습의 수(풀이 프로그램이 해 본 모습의 수와 견준다) */
export function orderedCount(heaps) {
  const seen = new Set([heaps.join(',')]);
  const stack = [heaps];
  while (stack.length > 0) {
    const now = stack.pop();
    for (let i = 0; i < now.length; i++) {
      for (let j = 0; j < now.length; j++) {
        if (i === j || now[j] === 0 || now[i] < now[j]) continue;
        const next = now.slice();
        next[i] -= now[j];
        next[j] += now[j];
        if (!seen.has(next.join(','))) {
          seen.add(next.join(','));
          stack.push(next);
        }
      }
    }
  }
  return seen.size;
}

/** goal에 닿는 가장 적은 옮기기 수(깊이를 늘려 가는 깊이 우선 찾기). 닿지 않으면 null */
export function bruteMin(heaps, goal = same) {
  if (![...closureOf(heaps)].some((key) => goal(key.split(' ').map(Number)))) return null;
  const failed = new Map(); // 모습 → 이 깊이 안에는 닿지 않는다고 본 가장 큰 깊이
  const reach = (state, depth) => {
    if (goal(state)) return true;
    if (depth === 0) return false;
    const key = state.join(' ');
    if ((failed.get(key) ?? -1) >= depth) return false;
    for (const next of stepsOf(state)) if (reach(next, depth - 1)) return true;
    failed.set(key, depth);
    return false;
  };
  for (let depth = 0; ; depth++) if (reach(sorted(heaps), depth)) return depth;
}

/** 판을 다시 푼다: 되는지와 가장 적은 옮기기 수 */
export function bruteSolve(board) {
  const min = bruteMin(board.heaps);
  return { possible: min !== null, min };
}
