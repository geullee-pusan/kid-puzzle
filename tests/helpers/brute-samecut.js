// 격자 따라 똑같이 자르기를 풀이 프로그램과 다른 방법으로 따진다(테스트 전용. 작은 판만).
// 자르기: 비어 있는 맨 앞 칸이 든 조각을 "남은 칸 가운데 그 칸과 다른 칸 m − 1개를 고르는 모든 묶음"에서 이어진 것만 골라 정하고,
//   끝까지 나눈 뒤에 조각들이 모두 같은 모양인지(돌리고 뒤집은 여덟 가지를 칸 자리의 집합으로 견주어), 그림이 조각마다 종류마다 하나씩인지 본다.
// 풀이 프로그램은 모양을 먼저 정하고 그 모양을 놓을 자리를 늘어놓으므로 방법이 다르다.

/** 줄마다의 글자로 판을 만든다: '#' 도형의 칸, '.' 빈 곳, 'a' 'b' 'c' 그림이 든 칸 */
export function rowsBoard(rows, k) {
  const w = rows[0].length;
  const shape = [];
  const marks = [];
  for (const row of rows) {
    for (const ch of row) {
      shape.push(ch === '.' ? 0 : 1);
      marks.push('abc'.indexOf(ch));
    }
  }
  return { w, h: rows.length, k, shape, marks };
}

/** 칸들이 옆으로 이어져 있는가(따로 짠 것) */
export function joined(w, cells) {
  const inside = new Set(cells);
  const seen = new Set();
  const visit = (cell) => {
    if (!inside.has(cell) || seen.has(cell)) return;
    seen.add(cell);
    const x = cell % w;
    visit(cell - w);
    visit(cell + w);
    if (x > 0) visit(cell - 1);
    if (x < w - 1) visit(cell + 1);
  };
  visit(cells[0]);
  return seen.size === cells.length;
}

/** 두 칸 묶음이 같은 모양인가: B를 여덟 가지로 돌리고 뒤집어, A의 왼쪽 위 칸에 맞춰 옮겼을 때 자리 집합이 같은지 */
export function congruent(w, one, two) {
  if (one.length !== two.length) return false;
  const spots = (cells) => cells.map((cell) => [cell % w, Math.floor(cell / w)]);
  const a = spots(one);
  const target = new Set(a.map(([x, y]) => `${x}:${y}`));
  const anchor = (list) => list.reduce((best, spot) => (spot[1] < best[1] || (spot[1] === best[1] && spot[0] < best[0]) ? spot : best));
  const [ax, ay] = anchor(a);
  for (const flip of [false, true]) {
    for (let quarter = 0; quarter < 4; quarter++) {
      let b = spots(two).map(([x, y]) => (flip ? [-x, y] : [x, y]));
      for (let turn = 0; turn < quarter; turn++) b = b.map(([x, y]) => [y, -x]);
      const [bx, by] = anchor(b);
      if (b.every(([x, y]) => target.has(`${x - bx + ax}:${y - by + ay}`))) return true;
    }
  }
  return false;
}

/** 고르기: list에서 r개를 고르는 모든 묶음 */
function* choose(list, r, from = 0, picked = []) {
  if (picked.length === r) {
    yield picked.slice();
    return;
  }
  for (let at = from; at <= list.length - (r - picked.length); at++) {
    picked.push(list[at]);
    yield* choose(list, r, at + 1, picked);
    picked.pop();
  }
}

/** 맞게 자르는 모든 방법(조각마다 칸 번호의 묶음, 맨 앞 칸의 차례) */
export function bruteCuts(board) {
  const { w, k, shape, marks } = board;
  const cells = shape.flatMap((value, cell) => (value === 1 ? [cell] : []));
  if (cells.length % k !== 0) return [];
  const m = cells.length / k;
  const kinds = [...new Set(marks.filter((kind) => kind >= 0))];
  const out = [];
  const pieces = [];
  const walk = (left) => {
    if (left.length === 0) {
      if (pieces.every((piece) => congruent(w, pieces[0], piece)) && pieces.every((piece) => kinds.every((kind) => piece.filter((cell) => marks[cell] === kind).length === 1))) {
        out.push(pieces.map((piece) => piece.slice()));
      }
      return;
    }
    const [head, ...rest] = left;
    for (const others of choose(rest, m - 1)) {
      const piece = [head, ...others];
      if (!joined(w, piece)) continue;
      if (pieces.length > 0 && !congruent(w, pieces[0], piece)) continue;
      pieces.push(piece);
      walk(rest.filter((cell) => !others.includes(cell)));
      pieces.pop();
    }
  };
  walk(cells);
  return out;
}

/** 한 칸 건너 놓은 돌(왼쪽 위 칸과 같은 쪽)의 수와 놓이지 않은 칸의 수(따로 센 것) */
export function bruteStones(board) {
  let stones = 0;
  let plain = 0;
  board.shape.forEach((value, cell) => {
    if (value !== 1) return;
    const x = cell % board.w;
    const y = (cell - x) / board.w;
    if ((x + y) % 2 === 0) stones += 1;
    else plain += 1;
  });
  return { stones, plain };
}
