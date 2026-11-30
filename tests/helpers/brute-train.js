// 기차 비켜 가기를 풀이 프로그램과 다른 방법으로 다시 푼다(테스트 전용).
//
// 풀이 프로그램(src/core/train.js)은 "한 번 떠나서 멈출 때까지"를 한 걸음으로 보고, 고리는 세지 않으니 끄는 것을 앞에서부터 몇 개든 고를 수 있다고 본다.
// 여기서는 화면에서 하는 그대로 한 칸씩 움직인다.
//   - 선로는 갈림목마다 왼쪽에서 오른쪽으로 읽는 줄 두 개로 펼친다(곧은 길이면 큰길 한 줄과 곁길 한 줄, 곁길이면 "큰길 왼쪽 + 곁길" 한 줄과 큰길 오른쪽 한 줄).
//   - 고리를 모습에 넣는다. 처음에는 같은 기차에서 이웃한 것끼리 이어져 있고, 이웃한 둘의 고리는 언제든 떼거나 이을 수 있다.
//   - 갈림목은 갈림목 칸이 비어 있을 때만 바꾼다. 갈림목도 고리도 늘 모습에 그대로 적는다(비어 있어도 0으로 고치지 않는다).
//   - 횟수: 한 칸 갈 때, 바로 앞의 일이 같은 기관차가 같은 쪽으로 간 것이면 0, 아니면 1을 더한다. 고리나 갈림목을 바꾸면 이어 가기가 끊긴다.
// 0과 1의 무게가 있는 너비 우선 탐색(덱)으로 가장 적은 횟수를 구한다. 모습은 글자로 적는다.

function linesOf(main, at, spur, sw) {
  const spurCells = Array.from({ length: spur }, (_, index) => main + index);
  const mainCells = Array.from({ length: main }, (_, index) => index);
  if (sw === 0) return [mainCells, spurCells];
  return [[...mainCells.slice(0, at + 1), ...spurCells], mainCells.slice(at + 1)];
}

function placeOf(lines, cell) {
  for (let line = 0; line < lines.length; line++) {
    const index = lines[line].indexOf(cell);
    if (index >= 0) return { line, index };
  }
  return null;
}

/**
 * @param {{main: number, at: number, spur: number, units: object[], start: number[], goal: number[]}} board
 * @param {number} limit 따지는 모습 수의 위 끝(넘으면 던진다)
 * @returns {{fewest: number|null, seen: number}}
 */
export function bruteFewest(board, limit = 400000) {
  const { main, at, spur, units, start, goal } = board;
  const engines = units.map((unit, index) => (unit.kind === 'engine' ? index : -1)).filter((index) => index >= 0);
  const lineSets = [linesOf(main, at, spur, 0), linesOf(main, at, spur, 1)];
  const pairKey = (a, b) => (a < b ? `${a}.${b}` : `${b}.${a}`);
  const goalText = goal.join(',');

  // 처음 고리: 같은 기차에서 같은 줄에 바로 이웃한 둘
  const neighboursOf = (pos, sw) => {
    const pairs = [];
    for (const line of lineSets[sw]) {
      for (let index = 0; index + 1 < line.length; index++) {
        const a = pos.indexOf(line[index]);
        const b = pos.indexOf(line[index + 1]);
        if (a >= 0 && b >= 0) pairs.push([a, b]);
      }
    }
    return pairs;
  };
  const firstLinks = neighboursOf(start, 0)
    .filter(([a, b]) => units[a].train === units[b].train)
    .map(([a, b]) => pairKey(a, b))
    .sort();

  const encode = (pos, sw, links, tag) => `${pos.join(',')}/${sw}/${links.join(' ')}/${tag}`;
  const dist = new Map();
  const deque = [];
  let head = 0;
  const begin = { pos: start.slice(), sw: 0, links: firstLinks, tag: '' };
  dist.set(encode(begin.pos, begin.sw, begin.links, begin.tag), 0);
  deque.push([0, begin]);
  // 덱: 무게 0은 앞에, 1은 뒤에 넣는다. 앞에 넣는 것은 따로 쌓아 먼저 꺼낸다
  const front = [];
  const push = (cost, state, zero) => {
    const key = encode(state.pos, state.sw, state.links, state.tag);
    const known = dist.get(key);
    if (known !== undefined && known <= cost) return;
    dist.set(key, cost);
    if (dist.size > limit) throw new Error('모습이 너무 많아요');
    if (zero) front.push([cost, state]);
    else deque.push([cost, state]);
  };
  while (front.length > 0 || head < deque.length) {
    const [cost, state] = front.length > 0 ? front.pop() : deque[head++];
    if (dist.get(encode(state.pos, state.sw, state.links, state.tag)) !== cost) continue;
    if (state.pos.join(',') === goalText) return { fewest: cost, seen: dist.size };
    const { pos, sw, links } = state;
    const lines = lineSets[sw];
    const linked = new Set(links);
    // 갈림목 바꾸기(갈림목 칸이 비어 있을 때)
    if (!pos.includes(at)) {
      const other = 1 - sw;
      // 바꾼 갈림목에서 이웃하지 않게 되는 고리는 없다(갈림목 칸이 비어 있으면 갈림목을 지나는 고리가 없다)
      push(cost, { pos, sw: other, links, tag: '' }, true);
    }
    // 고리 떼기와 잇기
    for (const [a, b] of neighboursOf(pos, sw)) {
      const key = pairKey(a, b);
      const next = linked.has(key) ? links.filter((item) => item !== key) : [...links, key].sort();
      push(cost, { pos, sw, links: next, tag: '' }, true);
    }
    // 기관차 한 칸
    for (const e of engines) {
      for (const d of [1, -1]) {
        const place = placeOf(lines, pos[e]);
        const line = lines[place.line];
        const unitAt = (index) => (index >= 0 && index < line.length ? pos.indexOf(line[index]) : -2);
        // 앞: 붙어 있는 것을 모두 민다
        let index = place.index + d;
        const ahead = [];
        while (unitAt(index) >= 0) {
          ahead.push(unitAt(index));
          index += d;
        }
        if (index < 0 || index >= line.length) continue;
        // 뒤: 고리로 이어진 것만 끈다
        const pulled = [];
        let last = e;
        let back = place.index - d;
        while (unitAt(back) >= 0 && linked.has(pairKey(last, unitAt(back)))) {
          pulled.push(unitAt(back));
          last = unitAt(back);
          back -= d;
        }
        const next = pos.slice();
        for (const unit of [...ahead, e, ...pulled]) next[unit] = line[line.indexOf(pos[unit]) + d];
        const tag = `${e}${d > 0 ? '>' : '<'}`;
        const zero = state.tag === tag;
        push(cost + (zero ? 0 : 1), { pos: next, sw, links, tag }, zero);
      }
    }
  }
  return { fewest: null, seen: dist.size };
}

/** 처음 모습에서 갈 수 있는 자리(갈림목 포함)의 수. 고리와 횟수는 보지 않는다(풀이 프로그램이 센 모습 수와 견준다) */
export function bruteReachable(board) {
  const { main, at, spur, units, start } = board;
  const engines = units.map((unit, index) => (unit.kind === 'engine' ? index : -1)).filter((index) => index >= 0);
  const lineSets = [linesOf(main, at, spur, 0), linesOf(main, at, spur, 1)];
  // 고리를 세지 않으면, 끄는 것은 뒤에 이웃한 것 가운데 앞에서부터 몇 개든 된다
  const keyOf = (pos, sw) => `${pos.join(',')}/${pos.includes(at) ? sw : 0}`;
  const seen = new Set([keyOf(start, 0)]);
  const queue = [{ pos: start, sw: 0 }];
  while (queue.length > 0) {
    const { pos, sw } = queue.pop();
    for (const way of pos.includes(at) ? [sw] : [0, 1]) {
      const lines = lineSets[way];
      for (const e of engines) {
        for (const d of [1, -1]) {
          const place = placeOf(lines, pos[e]);
          const line = lines[place.line];
          const unitAt = (index) => (index >= 0 && index < line.length ? pos.indexOf(line[index]) : -2);
          let index = place.index + d;
          const ahead = [];
          while (unitAt(index) >= 0) {
            ahead.push(unitAt(index));
            index += d;
          }
          if (index < 0 || index >= line.length) continue;
          const behind = [];
          let back = place.index - d;
          while (unitAt(back) >= 0) {
            behind.push(unitAt(back));
            back -= d;
          }
          for (let pull = 0; pull <= behind.length; pull++) {
            const next = pos.slice();
            for (const unit of [...ahead, e, ...behind.slice(0, pull)]) next[unit] = line[line.indexOf(pos[unit]) + d];
            const key = keyOf(next, way);
            if (seen.has(key)) continue;
            seen.add(key);
            queue.push({ pos: next, sw: way });
          }
        }
      }
    }
  }
  return seen.size;
}
