// 같은 수 카드 사이에 끼워 넣기를 풀이 프로그램(src/core/cardgap.js)과 다른 방법으로 다시 따진다.
// 풀이 프로그램은 큰 수부터 두 자리를 정한다. 여기서는 왼쪽부터 빈자리를 하나씩 채운다:
// 가장 왼쪽 빈자리에 놓을 수를 하나씩 해 보고, 그 수의 다른 한 장은 규칙의 거리만큼 오른쪽 자리에 놓는다(한 장이 이미 왼쪽에 있으면 거리가 맞을 때만 놓는다).
// 다 채운 줄은 쌍마다 사이의 카드를 하나하나 세어 다시 확인한다.

/** 두 k 사이에 있어야 할 카드 수 */
export const needBetween = (rule, k) => (rule === 'near' ? k - 1 : k);

/** 다 채운 줄을 쌍마다 사이의 카드를 세어 확인한다 */
export function rowOk(rule, row) {
  const n = row.length / 2;
  for (let k = 1; k <= n; k++) {
    const at = [];
    for (let seat = 0; seat < row.length; seat++) if (row[seat] === k) at.push(seat);
    if (at.length !== 2) return false;
    let between = 0;
    for (let seat = at[0] + 1; seat < at[1]; seat++) between += 1;
    if (between !== needBetween(rule, k)) return false;
  }
  return true;
}

/**
 * 미리 놓인 카드(given)를 그대로 두고 맞게 채운 줄을 모두 늘어놓는다.
 * @param {{n: number, rule: string, given: number[]}} board
 * @param {number} limit 이만큼 찾으면 멈춘다
 * @returns {number[][]}
 */
export function bruteRows(board, limit = Infinity) {
  const { n, rule } = board;
  const row = board.given.slice();
  const found = [];
  const used = (k) => row.filter((value) => value === k).length;
  function fillFrom(start) {
    if (found.length >= limit) return;
    let seat = start;
    while (seat < row.length && row[seat] !== 0) seat += 1;
    if (seat === row.length) {
      if (rowOk(rule, row)) found.push(row.slice());
      return;
    }
    for (let k = 1; k <= n; k++) {
      const far = needBetween(rule, k) + 1;
      const count = used(k);
      if (count === 2) continue;
      if (count === 1) {
        // 한 장이 이미 있다: 그 자리에서 거리가 맞을 때만 여기에 놓는다
        const other = row.indexOf(k);
        if (Math.abs(other - seat) !== far) continue;
        row[seat] = k;
        fillFrom(seat + 1);
        row[seat] = 0;
        continue;
      }
      if (seat + far >= row.length || row[seat + far] !== 0) continue;
      row[seat] = k;
      row[seat + far] = k;
      fillFrom(seat + 1);
      row[seat] = 0;
      row[seat + far] = 0;
    }
  }
  fillFrom(0);
  return found;
}

/** 줄의 자리에 해(0)와 달(1)을 번갈아 입혔을 때, 쌍마다 두 장이 같은 무늬인지 */
export function sameStripe(row, k) {
  const at = [];
  row.forEach((value, seat) => {
    if (value === k) at.push(seat);
  });
  return at[0] % 2 === at[1] % 2;
}
