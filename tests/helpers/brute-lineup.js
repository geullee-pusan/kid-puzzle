// 한 줄 세우기를 풀이 프로그램과 다른 방법으로 따진다(테스트 전용).
// 결과를 "이긴 표"(행렬)로 풀어 두고, 팀의 모든 차례(순열)를 사전 순으로 하나씩 만들어 줄마다 이웃을 모두 견준다.
// 가지치기도, 팀 묶음의 표도 쓰지 않는다. 팀이 일곱이면 5,040가지라 테스트에서 쓸 수 있다.

/** edges 글을 행렬로: win[a][b]가 true면 a가 b를 이겼다 */
export function bruteMatrix(n, edges) {
  const win = Array.from({ length: n }, () => new Array(n).fill(false));
  let at = 0;
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      if (edges[at] === '1') win[i][j] = true;
      else win[j][i] = true;
      at += 1;
    }
  }
  return win;
}

/** 0부터 n − 1까지의 모든 차례(사전 순) */
export function brutePerms(n) {
  const out = [];
  const perm = Array.from({ length: n }, (_, at) => at);
  for (;;) {
    out.push(perm.slice());
    let i = n - 2;
    while (i >= 0 && perm[i] > perm[i + 1]) i -= 1;
    if (i < 0) return out;
    let j = n - 1;
    while (perm[j] < perm[i]) j -= 1;
    [perm[i], perm[j]] = [perm[j], perm[i]];
    for (let a = i + 1, b = n - 1; a < b; a++, b--) [perm[a], perm[b]] = [perm[b], perm[a]];
  }
}

/** 차례 하나가 바른 줄인가 */
export const bruteOk = (win, perm) => perm.every((team, at) => at === 0 || win[perm[at - 1]][team]);

/** 바른 줄 모두(사전 순). keep이 있으면 그 팀들이 그 차례대로 선 줄만 */
export function bruteLines(n, edges, keep = []) {
  const win = bruteMatrix(n, edges);
  return brutePerms(n).filter((perm) => bruteOk(win, perm) && keep.every((team, at) => at === 0 || perm.indexOf(keep[at - 1]) < perm.indexOf(team)));
}

/** 모든 결과(edges 글)를 차례로: 두 팀마다 두 가지 */
export function bruteTournaments(n) {
  const m = (n * (n - 1)) / 2;
  return Array.from({ length: 2 ** m }, (_, code) => code.toString(2).padStart(m, '0'));
}
