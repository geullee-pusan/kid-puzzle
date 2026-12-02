// 뛰어넘어 없애기를 풀이 프로그램과 다른 방법으로 따진다(테스트에서만 쓴다).
// 판을 비트 묶음이 아니라 글자 줄로 들고, 말마다 네 쪽을 하나하나 살펴 뛰어 본다.
//   bruteMoves: 한 모습에서 뛸 수 있는 것을 모두 글자 줄로
//   bruteReach: 말 수가 하나씩 줄어드는 층마다 모든 모습을 펼친다(모습의 수, 하나가 남는 구멍, 가장 적게 남는 말 수)
//   bruteDeep: 적어 두지 않고 모든 차례를 끝까지 해 보는 깊이 우선 찾기(아주 작은 판에서만)
//   bruteCounts: 칸을 하나하나 보며 무늬마다(줄 + 칸을 3으로 나눈 나머지) 말을 센다
//   brutePath: 뛰는 차례가 규칙에 맞는지 하나하나 확인하고 끝 모습을 낸다

const DIRS = [
  [0, 1],
  [1, 0],
  [0, -1],
  [-1, 0],
];

const at = (rows, r, c) => (r >= 0 && r < rows.length && c >= 0 && c < rows[0].length ? rows[r][c] : '.');
const put = (rows, r, c, ch) => rows.map((row, y) => (y === r ? row.slice(0, c) + ch + row.slice(c + 1) : row));

/** 한 모습에서 뛸 수 있는 것: [{ from, over, to, rows(뛴 뒤) }] */
export function bruteMoves(rows) {
  const list = [];
  rows.forEach((row, r) => {
    for (let c = 0; c < row.length; c++) {
      if (row[c] !== 'o') continue;
      for (const [dr, dc] of DIRS) {
        if (at(rows, r + dr, c + dc) !== 'o' || at(rows, r + 2 * dr, c + 2 * dc) !== '_') continue;
        let next = put(rows, r, c, '_');
        next = put(next, r + dr, c + dc, '_');
        next = put(next, r + 2 * dr, c + 2 * dc, 'o');
        list.push({ from: [r, c], over: [r + dr, c + dc], to: [r + 2 * dr, c + 2 * dc], rows: next });
      }
    }
  });
  return list;
}

const pegsOf = (rows) => rows.join('').split('').filter((ch) => ch === 'o').length;
function onlyPeg(rows) {
  for (let r = 0; r < rows.length; r++) {
    const c = rows[r].indexOf('o');
    if (c >= 0) return `${r},${c}`;
  }
  return null;
}

/** 모든 모습을 층마다 펼친다 */
export function bruteReach(rows) {
  let layer = new Map([[rows.join('/'), rows]]);
  let states = 1;
  let fewest = pegsOf(rows);
  const finals = new Set();
  while (layer.size > 0) {
    const next = new Map();
    for (const item of layer.values()) {
      const moves = bruteMoves(item);
      if (moves.length === 0) {
        const n = pegsOf(item);
        fewest = Math.min(fewest, n);
        if (n === 1) finals.add(onlyPeg(item));
      }
      for (const move of moves) next.set(move.rows.join('/'), move.rows);
    }
    states += next.size;
    layer = next;
  }
  return { states, finals: [...finals].sort(), fewest };
}

/** 적어 두지 않고 끝까지 해 본다. target은 'r,c' 또는 null */
export function bruteDeep(rows, target = null) {
  if (pegsOf(rows) === 1) return target === null || onlyPeg(rows) === target;
  return bruteMoves(rows).some((move) => bruteDeep(move.rows, target));
}

/** 무늬마다의 말 수 */
export function bruteCounts(rows) {
  const counts = [0, 0, 0];
  rows.forEach((row, r) => {
    for (let c = 0; c < row.length; c++) if (row[c] === 'o') counts[(r + c) % 3] += 1;
  });
  return counts;
}

/**
 * 뛰는 차례([{ from: [r, c], to: [r, c] }])를 하나하나 해 본다. 규칙에 맞지 않으면 null, 맞으면 끝 모습의 글자 줄
 */
export function brutePath(rows, steps) {
  let now = rows;
  for (const { from, to } of steps) {
    const move = bruteMoves(now).find((item) => item.from.join() === from.join() && item.to.join() === to.join());
    if (!move) return null;
    now = move.rows;
  }
  return now;
}

/** 끝 모습이 말 하나(깃발 구멍이 있으면 그 구멍)인가 */
export const bruteDone = (rows, target = null) => pegsOf(rows) === 1 && (target === null || onlyPeg(rows) === target);
