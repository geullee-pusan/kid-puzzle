// 몇 줄에 몇 개씩을 풀이 프로그램(src/core/orchard.js)과 다른 방법으로 다시 센다.
// 곧은 줄은 세 점의 넓이(가로세로 차의 엇갈린 곱)가 0인지로 가린다. 방향을 줄여서 모으는 풀이 프로그램의 방법과 다르다.
//   bruteRows   심은 나무 둘마다 그 둘과 한 줄에 선 나무를 모두 모아, 나무가 꼭 per그루인 묶음(세는 줄)과 더 많은 묶음(세지 않는 줄)을 센다
//   bruteMax    나무를 심는 모든 경우를 차례로 만들어 bruteRows로 센 가장 많은 줄(점이 열여섯 개 이하인 밭)
//   cappedMax   점마다 심을지 말지 정하는 다른 찾기. 아직 per그루가 될 수 있는 줄을 모두 더해도 모자라면 그 갈래를 버린다(큰 밭)
const at = (w, point) => [point % w, Math.floor(point / w)];

/** 세 점이 한 곧은 줄 위에 있는가 */
export function collinear(w, a, b, c) {
  const [ax, ay] = at(w, a);
  const [bx, by] = at(w, b);
  const [cx, cy] = at(w, c);
  return (bx - ax) * (cy - ay) - (by - ay) * (cx - ax) === 0;
}

/** 심은 나무로 생긴 줄: 나무가 꼭 per그루인 줄과 더 많은 줄의 나무 묶음(작은 것부터) */
export function bruteRows(board, planted) {
  const { w, per } = board;
  const groups = new Map();
  for (let i = 0; i < planted.length; i++) {
    for (let j = i + 1; j < planted.length; j++) {
      const group = planted.filter((c) => collinear(w, planted[i], planted[j], c)).sort((p, q) => p - q);
      groups.set(group.join(','), group);
    }
  }
  const all = [...groups.values()];
  return { counted: all.filter((group) => group.length === per), over: all.filter((group) => group.length > per) };
}

/** 나무 trees그루를 심는 모든 경우를 해 본 가장 많은 줄 */
export function bruteMax(board) {
  const { w, h, trees } = board;
  let best = -1;
  const picked = [];
  const walk = (from) => {
    if (picked.length === trees) {
      best = Math.max(best, bruteRows(board, picked).counted.length);
      return;
    }
    for (let p = from; p <= w * h - (trees - picked.length); p++) {
      picked.push(p);
      walk(p + 1);
      picked.pop();
    }
  };
  walk(0);
  return best;
}

/** 밭의 점 세 개 이상을 지나는 곧은 줄(점 묶음)을 세 점씩 견주어 모은다 */
export function bruteLines(w, h) {
  const groups = new Map();
  const N = w * h;
  for (let a = 0; a < N; a++) {
    for (let b = a + 1; b < N; b++) {
      const group = [];
      for (let c = 0; c < N; c++) if (c === a || c === b || collinear(w, a, b, c)) group.push(c);
      groups.set(group.join(','), group);
    }
  }
  return [...groups.values()];
}

/** 가로, 세로, 45도 줄인가: 줄의 첫 두 점의 가로 차와 세로 차로 본다 */
export function plainGroup(w, group) {
  const [ax, ay] = at(w, group[0]);
  const [bx, by] = at(w, group[1]);
  return ax === bx || ay === by || Math.abs(ax - bx) === Math.abs(ay - by);
}

/**
 * 큰 밭의 가장 많은 줄: 점마다 심을지 말지 정하고, 더 될 수 있는 줄을 모두 더해도 지금까지보다 많지 않으면 버린다.
 * plain이면 가로, 세로, 45도 줄만 센다.
 */
export function cappedMax(board, { plain = false } = {}) {
  const { w, h, trees, per } = board;
  const N = w * h;
  const lines = bruteLines(w, h).filter((group) => group.length >= per && (!plain || plainGroup(w, group)));
  const where = Array.from({ length: N }, () => []);
  lines.forEach((group, index) => group.forEach((point) => where[point].push(index)));
  const count = lines.map(() => 0);
  const last = lines.map((group) => group[group.length - 1]);
  // 줄마다, p번 점부터 아직 정하지 않은 점의 수
  const undecidedFrom = lines.map((group) => Array.from({ length: N + 1 }, (_, p) => group.filter((point) => point >= p).length));
  let best = -1;
  const walk = (p, left) => {
    // p보다 앞의 점은 모두 정했다
    let sure = 0;
    let maybe = 0;
    for (let l = 0; l < lines.length; l++) {
      const undecided = undecidedFrom[l][p];
      if (count[l] > per || count[l] + Math.min(undecided, left) < per) continue;
      if (last[l] < p) sure += 1;
      else maybe += 1;
    }
    if (sure + maybe <= best) return;
    if (left === 0 || p === N) {
      if (left === 0) best = Math.max(best, lines.filter((group, l) => count[l] === per).length);
      return;
    }
    if (N - p > left) walk(p + 1, left);
    for (const l of where[p]) count[l] += 1;
    walk(p + 1, left - 1);
    for (const l of where[p]) count[l] -= 1;
  };
  walk(0, trees);
  return best;
}
