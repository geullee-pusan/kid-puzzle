// 같은 모양 다시 만들기를 풀이 프로그램과 다른 방법으로 따진다(테스트에서만 쓴다).
// 조각 모양은 여기서 따로 적고(줄마다 한 글), 돌리고 뒤집은 모양도 여기서 따로 만든다.
// 덮는 법은 맨 앞 빈칸(위 줄부터 읽어서)을 덮는 자리를 남은 조각마다 놓아 보는 되짚기로 센다
// (풀이 프로그램은 한 조각의 자리마다 남은 칸의 모양을 견준다).

/** 다섯 칸 조각 열두 가지(글자는 코드 안의 이름) */
const FIVE = {
  i: ['#####'],
  l: ['####', '#...'],
  p: ['###', '##.'],
  u: ['#.#', '###'],
  v: ['#..', '#..', '###'],
  t: ['###', '.#.', '.#.'],
  y: ['####', '.#..'],
  n: ['###.', '..##'],
  z: ['##.', '.#.', '.##'],
  w: ['#..', '##.', '.##'],
  f: ['.##', '##.', '.#.'],
  x: ['.#.', '###', '.#.'],
};

/** 네 칸 조각 다섯 가지 */
const FOUR = {
  long: ['####'],
  square: ['##', '##'],
  tee: ['###', '.#.'],
  bend: ['###', '#..'],
  zig: ['##.', '.##'],
};

const pointsOfRows = (rows) => rows.flatMap((row, y) => [...row].flatMap((mark, x) => (mark === '#' ? [[x, y]] : [])));

/** 점들을 왼쪽 위로 붙이고 읽는 차례로 */
function tidy(points) {
  const mx = Math.min(...points.map(([x]) => x));
  const my = Math.min(...points.map(([, y]) => y));
  return points.map(([x, y]) => [x - mx, y - my]).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
}

/** 여덟 가지로 돌리고 뒤집은 모양 가운데 서로 다른 것 */
function orientations(rows) {
  const seen = new Map();
  for (const flip of [1, -1]) {
    for (let turn = 0; turn < 4; turn++) {
      let points = pointsOfRows(rows).map(([x, y]) => [flip * x, y]);
      for (let k = 0; k < turn; k++) points = points.map(([x, y]) => [y, -x]);
      const shape = tidy(points);
      seen.set(JSON.stringify(shape), shape);
    }
  }
  return [...seen.values()];
}

export const SHAPES = {
  five: Object.fromEntries(Object.entries(FIVE).map(([kind, rows]) => [kind, orientations(rows)])),
  four: Object.fromEntries(Object.entries(FOUR).map(([kind, rows]) => [kind, orientations(rows)])),
};
export const FIVE_KINDS = Object.keys(FIVE);
export const FOUR_KINDS = Object.keys(FOUR);

const familyOf = (kinds) => (kinds.every((kind) => kind in FIVE) ? SHAPES.five : SHAPES.four);

/**
 * 모양(칸 자리 [x, y]들)을 조각 kinds로 한 번씩 써서 덮는 법을 모두 센다(맨 앞 빈칸부터).
 * @returns {{count: number, covers: {kind: string, points: number[][]}[][]}}
 */
export function bruteCovers(points, kinds) {
  const shapes = familyOf(kinds);
  const key = (x, y) => `${x},${y}`;
  const inside = new Set(points.map(([x, y]) => key(x, y)));
  const order = points.slice().sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  const used = new Set();
  const covers = [];
  const place = [];
  const walk = (left) => {
    const first = order.find(([x, y]) => !used.has(key(x, y)));
    if (!first) {
      if (left.length === 0) covers.push(place.map((item) => ({ kind: item.kind, points: item.points.slice() })));
      return;
    }
    left.forEach((kind, at) => {
      for (const shape of shapes[kind]) {
        // 모양의 맨 앞 칸을 빈칸에 맞춘다
        const [ax, ay] = shape[0];
        const cells = shape.map(([x, y]) => [x - ax + first[0], y - ay + first[1]]);
        if (!cells.every(([x, y]) => inside.has(key(x, y)) && !used.has(key(x, y)))) continue;
        cells.forEach(([x, y]) => used.add(key(x, y)));
        place.push({ kind, points: cells });
        walk(left.filter((_, other) => other !== at));
        place.pop();
        cells.forEach(([x, y]) => used.delete(key(x, y)));
      }
    });
  };
  walk(kinds.slice());
  return { count: covers.length, covers };
}

/** 모양 안에 그 조각을 놓는 자리 모두(점들의 글로 적은 것) */
export function brutePlacements(points, kind) {
  const shapes = familyOf([kind]);
  const inside = new Set(points.map(([x, y]) => `${x},${y}`));
  const out = new Set();
  for (const shape of shapes[kind]) {
    for (const [px, py] of points) {
      // 모양의 맨 앞 칸을 모양의 칸마다 맞춘다
      const [ax, ay] = shape[0];
      const cells = shape.map(([x, y]) => [x - ax + px, y - ay + py]);
      if (cells.every(([x, y]) => inside.has(`${x},${y}`))) out.add(JSON.stringify(cells.sort((a, b) => a[1] - b[1] || a[0] - b[0])));
    }
  }
  return [...out].map((text) => JSON.parse(text));
}

/** 두 조각 어느 것도 닿지 못하는 칸들(점) */
export function bruteDead(points, kinds) {
  const reach = new Set(kinds.flatMap((kind) => brutePlacements(points, kind).flat().map(([x, y]) => `${x},${y}`)));
  return points.filter(([x, y]) => !reach.has(`${x},${y}`));
}

/** 판(칸 번호) → 점들 */
export const pointsOfBoard = (board) => board.cells.map((cell) => [cell % board.w, Math.floor(cell / board.w)]);

/** 점들이 몇 덩어리로 이어져 있는가 */
export function pieceCount(points) {
  const left = new Set(points.map(([x, y]) => `${x},${y}`));
  let groups = 0;
  while (left.size > 0) {
    groups += 1;
    const todo = [left.values().next().value];
    left.delete(todo[0]);
    while (todo.length > 0) {
      const [x, y] = todo.pop().split(',').map(Number);
      for (const next of [`${x + 1},${y}`, `${x - 1},${y}`, `${x},${y + 1}`, `${x},${y - 1}`]) {
        if (left.has(next)) {
          left.delete(next);
          todo.push(next);
        }
      }
    }
  }
  return groups;
}

/**
 * 한 가족(다섯 칸이나 네 칸)에서 서로 다른 두 조각을 변으로 붙인 모양을 모두 만들고(돌리고 뒤집어 같은 모양도 따로),
 * 처음 두 조각이 아닌 서로 다른 두 조각으로 다시 덮이는 것이 몇 개인지 센다.
 * @returns {{made: number, remade: number}}
 */
export function familyRemakes(family) {
  const shapes = SHAPES[family];
  const kinds = Object.keys(shapes);
  let made = 0;
  let remade = 0;
  for (let i = 0; i < kinds.length; i++) {
    for (let j = i + 1; j < kinds.length; j++) {
      const a = kinds[i];
      const b = kinds[j];
      const seen = new Set();
      const base = shapes[a][0];
      const inA = new Set(base.map(([x, y]) => `${x},${y}`));
      for (const shape of shapes[b]) {
        for (let dx = -5; dx <= 5; dx++) {
          for (let dy = -5; dy <= 5; dy++) {
            const moved = shape.map(([x, y]) => [x + dx, y + dy]);
            if (moved.some(([x, y]) => inA.has(`${x},${y}`))) continue;
            if (!moved.some(([x, y]) => inA.has(`${x + 1},${y}`) || inA.has(`${x - 1},${y}`) || inA.has(`${x},${y + 1}`) || inA.has(`${x},${y - 1}`))) continue;
            const points = tidy([...base, ...moved]);
            const text = JSON.stringify(points);
            if (seen.has(text)) continue;
            seen.add(text);
            made += 1;
            const rest = kinds.filter((kind) => kind !== a && kind !== b);
            let ok = false;
            for (let p = 0; p < rest.length && !ok; p++) for (let q = p + 1; q < rest.length && !ok; q++) ok = bruteCovers(points, [rest[p], rest[q]]).count > 0;
            if (ok) remade += 1;
          }
        }
      }
    }
  }
  return { made, remade };
}
