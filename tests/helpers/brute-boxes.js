// 선 그어 칸 차지를 풀이 프로그램과 다른 방법으로 따진다(테스트 전용).
// 선을 번호의 비트가 아니라 두 점의 자리('x,y-x,y')로 적고, 칸이 닫혔는지는 네 변의 점 자리가 모두 그어졌는지로 본다.
//   plainValue   적어 두지 않고 모든 차례를 하나하나 그어 보는 탐색(작은 판만)
//   memoValue    그어진 선의 자리를 글자로 늘어놓은 이름으로 적어 두는 탐색
//   simpleMoves  쉬운 선생님이 고를 수 있는 선(규칙 글대로 다시 적었다)
//   forcedVsSimple 쉬운 선생님이 고를 수 있는 선 가운데 아이에게 가장 나쁜 것을 고른다고 칠 때, 아이가 잘 그어 지킬 수 있는 (내 칸 − 선생님 칸)

/** 선 번호 → 두 점의 자리. 번호를 매기는 약속(가로선을 위 줄부터 먼저, 그다음 세로선)만 따른다 */
export function segmentOf(rows, cols, line) {
  const H = (rows + 1) * cols;
  if (line < H) {
    const r = Math.floor(line / cols);
    const c = line % cols;
    return `${c},${r}-${c + 1},${r}`;
  }
  const at = line - H;
  const r = Math.floor(at / (cols + 1));
  const c = at % (cols + 1);
  return `${c},${r}-${c},${r + 1}`;
}

/** 판의 모든 선(두 점의 자리)과 칸마다 네 변 */
export function geometry(rows, cols) {
  const segments = [];
  for (let y = 0; y <= rows; y++) for (let x = 0; x < cols; x++) segments.push(`${x},${y}-${x + 1},${y}`);
  for (let y = 0; y < rows; y++) for (let x = 0; x <= cols; x++) segments.push(`${x},${y}-${x},${y + 1}`);
  const boxes = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) boxes.push([`${x},${y}-${x + 1},${y}`, `${x},${y + 1}-${x + 1},${y + 1}`, `${x},${y}-${x},${y + 1}`, `${x + 1},${y}-${x + 1},${y + 1}`]);
  }
  return { segments, boxes };
}

/** 그 선을 그으면 새로 닫히는 칸의 수 */
export function closedBy(geo, drawn, segment) {
  let n = 0;
  for (const sides of geo.boxes) {
    if (!sides.includes(segment)) continue;
    if (sides.every((side) => side === segment || drawn.has(side))) n += 1;
  }
  return n;
}

/** 칸에 그어진 변의 수 */
export const sidesDrawn = (drawn, sides) => sides.filter((side) => drawn.has(side)).length;

/** 적어 두지 않는 탐색: 둘 차례인 쪽이 앞으로 상대보다 몇 칸 더 차지하는가 */
export function plainValue(geo, drawn) {
  const open = geo.segments.filter((segment) => !drawn.has(segment));
  if (open.length === 0) return 0;
  let best = -Infinity;
  for (const segment of open) {
    const took = closedBy(geo, drawn, segment);
    drawn.add(segment);
    const rest = plainValue(geo, drawn);
    drawn.delete(segment);
    best = Math.max(best, took > 0 ? took + rest : -rest);
  }
  // -0은 0으로 적는다
  return best + 0;
}

/** 글자 이름으로 적어 두는 탐색 */
export function memoSolver(geo) {
  const memo = new Map();
  function value(drawn) {
    const key = [...drawn].sort().join('|');
    if (memo.has(key)) return memo.get(key);
    const open = geo.segments.filter((segment) => !drawn.has(segment));
    let best = open.length === 0 ? 0 : -Infinity;
    for (const segment of open) {
      const took = closedBy(geo, drawn, segment);
      const next = new Set(drawn);
      next.add(segment);
      const rest = value(next);
      best = Math.max(best, took > 0 ? took + rest : -rest);
    }
    memo.set(key, best + 0);
    return best + 0;
  }
  return { value, size: () => memo.size };
}

/** 쉬운 선생님이 고를 수 있는 선: 닫는 선, 없으면 세 변 칸을 만들지 않는 선, 없으면 상대가 이어서 가져갈 칸이 가장 적은 선 */
export function simpleMoves(geo, drawn) {
  const open = geo.segments.filter((segment) => !drawn.has(segment));
  const closing = open.filter((segment) => closedBy(geo, drawn, segment) > 0);
  if (closing.length > 0) return closing;
  const touching = (segment) => geo.boxes.filter((sides) => sides.includes(segment));
  const safe = open.filter((segment) => touching(segment).every((sides) => sidesDrawn(drawn, sides) <= 1));
  if (safe.length > 0) return safe;
  const given = open.map((segment) => {
    const now = new Set(drawn);
    now.add(segment);
    let total = 0;
    for (let found = true; found; ) {
      found = false;
      for (const sides of geo.boxes) {
        if (sidesDrawn(now, sides) !== 3) continue;
        const missing = sides.find((side) => !now.has(side));
        total += closedBy(geo, now, missing);
        now.add(missing);
        found = true;
      }
    }
    return total;
  });
  const least = Math.min(...given);
  return open.filter((_, at) => given[at] === least);
}

/** 쉬운 선생님이 고를 수 있는 선 가운데 아이에게 가장 나쁜 것을 고른다고 칠 때, 아이가 잘 그어 지킬 수 있는 앞으로의 (내 칸 − 선생님 칸) */
export function forcedVsSimple(geo) {
  const memo = new Map();
  function value(drawn, kid) {
    const key = `${kid ? 'k' : 't'}:${[...drawn].sort().join('|')}`;
    if (memo.has(key)) return memo.get(key);
    const open = geo.segments.filter((segment) => !drawn.has(segment));
    let out = 0;
    if (open.length > 0) {
      const choices = kid ? open : simpleMoves(geo, drawn);
      out = kid ? -Infinity : Infinity;
      for (const segment of choices) {
        const took = closedBy(geo, drawn, segment);
        const next = new Set(drawn);
        next.add(segment);
        const got = took > 0 ? (kid ? took : -took) + value(next, kid) : value(next, !kid);
        out = kid ? Math.max(out, got) : Math.min(out, got);
      }
    }
    memo.set(key, out);
    return out;
  }
  return value;
}

/** 아무도 고르지 않을 때(모든 선을 둘 다 아무렇게나 그을 때) 아이에게 가장 나쁜 끝: 첫 판이 "어떻게 그어도" 이기는지 본다 */
export function worstAll(geo, drawn, kid) {
  const open = geo.segments.filter((segment) => !drawn.has(segment));
  if (open.length === 0) return 0;
  let worst = Infinity;
  for (const segment of open) {
    const took = closedBy(geo, drawn, segment);
    const next = new Set(drawn);
    next.add(segment);
    const got = took > 0 ? (kid ? took : -took) + worstAll(geo, next, kid) : worstAll(geo, next, !kid);
    worst = Math.min(worst, got);
  }
  return worst;
}

/** 판(선 번호의 처음 선)을 점 자리의 선 모음으로 */
export function drawnSet(rows, cols, lines) {
  return new Set(lines.map((line) => segmentOf(rows, cols, line)));
}

/**
 * 그은 선들을 따라가 칸의 주인과 칸 수를 센다(점 자리로). 처음부터 닫힌 칸은 'given'.
 * @returns {{kid: number, teacher: number, next: string, owners: (string|null)[]}}
 */
export function followTrail(rows, cols, given, trail, first) {
  const geo = geometry(rows, cols);
  const drawn = drawnSet(rows, cols, given);
  const owners = geo.boxes.map((sides) => (sides.every((side) => drawn.has(side)) ? 'given' : null));
  const got = { kid: 0, teacher: 0 };
  let side = first;
  for (const line of trail) {
    const segment = segmentOf(rows, cols, line);
    if (drawn.has(segment)) throw new Error('벌써 그어진 선');
    drawn.add(segment);
    let took = 0;
    geo.boxes.forEach((sides, box) => {
      if (owners[box] === null && sides.every((item) => drawn.has(item))) {
        owners[box] = side;
        took += 1;
      }
    });
    got[side] += took;
    if (took === 0) side = side === 'kid' ? 'teacher' : 'kid';
  }
  return { ...got, next: side, owners, drawn, geo };
}
