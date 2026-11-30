// 원 위 점 잇기를 풀이 프로그램과 다른 방법으로 다시 따진다.
// 점을 원 위의 실제 자리(가로, 세로)에 놓고, 두 선분이 엇갈리는지는 세 점의 돌아가는 방향으로 따진다(끝점을 같이 쓰면 엇갈리지 않는다).
// 그을 수 있는 선을 하나씩 모두 그어 보며 끝까지 간다(선의 모음마다 한 번만 따진다). 조각이나 무리로 나누지 않는다.

/** 점 i의 자리 */
const spot = (n, i) => [Math.cos((2 * Math.PI * i) / n), Math.sin((2 * Math.PI * i) / n)];

/** p, q, r이 돌아가는 방향(1, -1). 원 위의 서로 다른 세 점은 한 줄에 있지 않다 */
function turn(p, q, r) {
  const value = (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  if (Math.abs(value) < 1e-9) throw new Error('세 점이 한 줄에 있어요');
  return Math.sign(value);
}

/** 두 선분(점 번호 둘씩)이 엇갈리는가 */
export function bruteCross(n, [a, b], [c, d]) {
  if (a === c || a === d || b === c || b === d) return false;
  const [A, B, C, D] = [a, b, c, d].map((i) => spot(n, i));
  return turn(A, B, C) !== turn(A, B, D) && turn(C, D, A) !== turn(C, D, B);
}

/** 지금 그을 수 있는 선들 */
export function bruteMoves(kind, n, lines) {
  const out = [];
  for (let a = 0; a < n; a++) {
    for (let b = a + 1; b < n; b++) {
      if (lines.some(([c, d]) => c === a && d === b)) continue;
      if (kind === 'once' && lines.some((line) => line.includes(a) || line.includes(b))) continue;
      if (lines.some((line) => bruteCross(n, line, [a, b]))) continue;
      out.push([a, b]);
    }
  }
  return out;
}

const keyOf = (lines) =>
  lines
    .map(([a, b]) => a * 16 + b)
    .sort((x, y) => x - y)
    .join(',');

/**
 * 선들(lines)에서 시작해 끝까지 모든 차례로 그어 본다.
 * @returns {{finals: number[], win: boolean, states: number}}
 *   finals 끝날 때 판에 있을 수 있는 선의 수들(작은 것부터). win 지금 차례가 온 쪽이 잘 두면 이기는가(마지막에 긋는 쪽이 이긴다)
 *   states 따져 본 선의 모음의 수
 */
export function bruteExplore(kind, n, lines = []) {
  const memo = new Map();
  const walk = (now) => {
    const key = keyOf(now);
    if (memo.has(key)) return memo.get(key);
    const moves = bruteMoves(kind, n, now);
    let found;
    if (moves.length === 0) found = { finals: new Set([now.length]), win: false };
    else {
      const finals = new Set();
      let win = false;
      for (const line of moves) {
        const next = walk([...now, line]);
        for (const value of next.finals) finals.add(value);
        if (!next.win) win = true;
      }
      found = { finals, win };
    }
    memo.set(key, found);
    return found;
  };
  const result = walk(lines.map((line) => line.slice()));
  return { finals: [...result.finals].sort((x, y) => x - y), win: result.win, states: memo.size };
}

/** 빈 판에서 갈 수 있는 모든 선의 모음마다, 끝날 때 있을 수 있는 선의 수들과 차례가 온 쪽이 이기는지 */
export function bruteAll(kind, n) {
  const memo = new Map();
  const walk = (now) => {
    const key = keyOf(now);
    if (memo.has(key)) return memo.get(key);
    const moves = bruteMoves(kind, n, now);
    const finals = new Set();
    let win = false;
    if (moves.length === 0) finals.add(now.length);
    for (const line of moves) {
      const next = walk([...now, line]);
      for (const value of next.finals) finals.add(value);
      if (!next.win) win = true;
    }
    const found = { lines: now, finals, win };
    memo.set(key, found);
    return found;
  };
  walk([]);
  return [...memo.values()].map((item) => ({ lines: item.lines, finals: [...item.finals].sort((x, y) => x - y), win: item.win }));
}
