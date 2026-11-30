// 대각선이 지나는 칸을 풀이 프로그램과 다른 방법으로 센다: 선을 따라가며 금을 넘는 곳을 모두 모은다.
// 선 위의 점을 (0, 0)에서 (w, h)까지 가는 비율 t로 적고, t에 w × h를 곱한 정수 자리로 다룬다(소수를 쓰지 않는다).
//   세로 금 x = k를 넘는 자리는 k × h, 가로 금 y = k를 넘는 자리는 k × w다. 두 자리가 같으면 그곳은 꼭짓점이다.
//   넘는 자리들로 나뉜 토막마다 선은 칸 하나 안에 있다. 토막의 가운데 점이 들어 있는 칸이 그 칸이다.
// 풀이 프로그램(src/core/diagonal.js)은 칸마다 네 꼭짓점이 선의 어느 쪽에 있는지로 따진다. 이 파일은 그 함수를 쓰지 않는다.

/**
 * @param {number} w 가로 칸 수
 * @param {number} h 세로 칸 수
 * @returns {{cells: number[], count: number, hits: number[][], vertical: number, horizontal: number}}
 *   cells 선이 지나는 칸 번호(작은 것부터), hits 판 안쪽에서 선이 지나는 꼭짓점 [x, y],
 *   vertical, horizontal 선이 넘는 세로 금과 가로 금의 수(꼭짓점에서 넘는 것도 센다)
 */
export function bruteWalk(w, h) {
  const total = w * h;
  const at = new Map(); // 자리 → { v: 세로 금, k: 가로 금 }
  for (let k = 1; k < w; k++) at.set(k * h, { ...(at.get(k * h) ?? {}), v: k });
  for (let k = 1; k < h; k++) at.set(k * w, { ...(at.get(k * w) ?? {}), k });
  const marks = [0, ...[...at.keys()].sort((a, b) => a - b), total];
  const cells = [];
  for (let index = 0; index + 1 < marks.length; index++) {
    // 토막의 가운데: t = (p + q) / (2wh). x = t·w = (p + q) / 2h, y = t·h = (p + q) / 2w
    const sum = marks[index] + marks[index + 1];
    const i = Math.floor(sum / (2 * h));
    const j = Math.floor(sum / (2 * w));
    cells.push(j * w + i);
  }
  const hits = [...at.values()].filter((item) => item.v !== undefined && item.k !== undefined).map((item) => [item.v, item.k]);
  hits.sort((a, b) => a[0] - b[0]);
  return { cells: [...new Set(cells)].sort((a, b) => a - b), count: cells.length, hits, vertical: w - 1, horizontal: h - 1 };
}

/** 두 수를 함께 나누어떨어지게 하는 가장 큰 수를 작은 수부터 하나씩 해 보아 찾는다 */
export function bruteGcd(a, b) {
  let best = 1;
  for (let d = 1; d <= Math.min(a, b); d++) if (a % d === 0 && b % d === 0) best = d;
  return best;
}
