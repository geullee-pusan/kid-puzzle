// 짝수 화단을 풀이 프로그램과 다른 방법으로 푼다: 빈칸에 꽃을 심는 모든 경우(2의 빈칸 수제곱 가지)를 하나씩 해 본다.
// 줄 단위로 나누지 않고, 한 칸씩만 바꾸며(그레이 부호의 차례) 가로줄과 세로줄의 홀짝과 꽃의 수를 따라간다. 빈칸이 20칸 이하인 판에 쓴다.

/**
 * @param {number} w 가로 칸 수
 * @param {number} h 세로 칸 수
 * @param {number[]} stones 돌이 놓인 칸
 * @returns {boolean[]} n송이로 모든 줄이 짝수 송이가 될 수 있으면 [n]이 참
 */
export function bruteCounts(w, h, stones = []) {
  const free = [];
  for (let cell = 0; cell < w * h; cell++) if (!stones.includes(cell)) free.push(cell);
  if (free.length > 20) throw new Error('빈칸이 너무 많아요');
  const ok = Array(w * h + 1).fill(false);
  let rows = 0; // 가로줄마다 꽃이 홀수 송이인지(비트)
  let cols = 0;
  let count = 0;
  const on = Array(free.length).fill(false);
  ok[0] = true;
  for (let step = 1; step < 2 ** free.length; step++) {
    // 이번에 바꿀 칸: step의 가장 낮은 1비트의 자리
    let at = 0;
    while (((step >> at) & 1) === 0) at += 1;
    const cell = free[at];
    on[at] = !on[at];
    count += on[at] ? 1 : -1;
    rows ^= 1 << Math.floor(cell / w);
    cols ^= 1 << (cell % w);
    if (rows === 0 && cols === 0) ok[count] = true;
  }
  return ok;
}

/** 꽃들이 놓인 모습이 규칙에 맞는가(돌이 아닌 다른 칸, 모든 줄이 짝수 송이) */
export function bruteCheck(w, h, stones, flowers) {
  if (new Set(flowers).size !== flowers.length) return false;
  if (flowers.some((cell) => !Number.isInteger(cell) || cell < 0 || cell >= w * h || stones.includes(cell))) return false;
  for (let r = 0; r < h; r++) if (flowers.filter((cell) => Math.floor(cell / w) === r).length % 2 !== 0) return false;
  for (let c = 0; c < w; c++) if (flowers.filter((cell) => cell % w === c).length % 2 !== 0) return false;
  return true;
}
