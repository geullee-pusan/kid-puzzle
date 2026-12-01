// 세는 노래를 다른 방법으로 다시 센다(테스트 전용). src/core/rhyme.js의 식과 줄여 가는 셈을 쓰지 않는다.
// 친구마다 "아직 원에 있는가"를 적은 줄을 두고, 손가락을 한 칸씩 옮기며 낱말을 센다.

/** 손가락을 시계 방향으로 한 칸: 아직 원에 있는 다음 친구 */
function nextIn(alive, at) {
  let next = at;
  do next = (next + 1) % alive.length;
  while (!alive[next]);
  return next;
}

/**
 * 시작에서 노래를 부른다. 빼기 판이면 마지막 낱말의 친구를 빼고, 그다음 친구부터 다시 부른다.
 * @returns {{chosen: number, order: number[], words: number}} 술래(마지막까지 남은 친구), 빠진 차례, 부른 낱말의 수
 */
export function bruteSing(n, k, start, leave) {
  const alive = Array(n).fill(true);
  let at = start;
  let words = 0;
  const order = [];
  for (;;) {
    for (let word = 1; word < k; word++) {
      at = nextIn(alive, at);
      words += 1;
    }
    words += 1;
    if (!leave) return { chosen: at, order, words };
    alive[at] = false;
    order.push(at);
    if (alive.filter(Boolean).length === 1) return { chosen: alive.indexOf(true), order, words };
    at = nextIn(alive, at);
  }
}

/** 깃발 친구가 술래가 되는 시작을 모두 찾는다(모든 친구부터 불러 본다) */
export function bruteStarts({ n, k, target, leave }) {
  const starts = [];
  for (let start = 0; start < n; start++) if (bruteSing(n, k, start, leave).chosen === target) starts.push(start);
  return starts;
}
