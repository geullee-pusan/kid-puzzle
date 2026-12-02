// 가장 나쁜 주머니를 풀이 프로그램과 다른 방법으로 다시 따진다(테스트 전용).
// 꺼낼 수 있는 모든 꺼내기(색마다 0개부터 그 색이 있는 만큼까지 꺼낸 모든 묶음)를 하나하나 늘어놓고,
// 꺼낸 수마다 "그 수로 꺼내는 모든 묶음이 물음대로인가"를 본다. 처음으로 모두 물음대로인 수가 답이다.
// 물음대로인지는 꺼낸 구슬을 한 줄로 늘어놓고 세는 다른 방법으로 본다(src/core/pouch.js의 isMet을 쓰지 않는다).

/** 색마다 꺼낸 수의 모든 묶음 */
export function allDraws(counts) {
  let out = [[]];
  for (const count of counts) {
    const next = [];
    for (const head of out) for (let take = 0; take <= count; take++) next.push([...head, take]);
    out = next;
  }
  return out;
}

/** 꺼낸 구슬을 한 줄로 늘어놓고 물음대로인지 센다 */
export function bruteMet(goal, drawn) {
  const line = drawn.flatMap((take, slot) => Array.from({ length: take }, () => slot));
  const kinds = [...new Set(line)];
  const howMany = (slot) => line.filter((item) => item === slot).length;
  if (goal.kind === 'same') return kinds.some((slot) => howMany(slot) >= goal.k);
  if (goal.kind === 'color') return howMany(goal.color) >= goal.k;
  if (goal.kind === 'every') return kinds.length === drawn.length;
  return kinds.length >= 2;
}

/**
 * 적어도 몇 개를 꺼내면 반드시 물음대로인가(없으면 null), 물음대로 되지 않는 가장 많은 꺼내기의 수,
 * 그런 꺼내기의 모든 묶음.
 */
export function bruteNeed(board) {
  const total = board.counts.reduce((sum, value) => sum + value, 0);
  const draws = allDraws(board.counts);
  const sizeOf = (drawn) => drawn.reduce((sum, value) => sum + value, 0);
  // 수마다 그 수로 꺼내는 묶음이 모두 물음대로인지 적는다
  const allMet = new Array(total + 1).fill(true);
  let worst = -1;
  const failing = [];
  for (const drawn of draws) {
    if (bruteMet(board.goal, drawn)) continue;
    const size = sizeOf(drawn);
    allMet[size] = false;
    worst = Math.max(worst, size);
    failing.push(drawn);
  }
  let need = null;
  for (let size = 1; size <= total && need === null; size++) if (allMet[size]) need = size;
  const worstDraws = failing.filter((drawn) => sizeOf(drawn) === worst);
  return { need, worst, worstDraws };
}
