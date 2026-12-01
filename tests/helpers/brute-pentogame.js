// 번갈아 놓기 게임을 다른 방법으로 다시 푼다(테스트 전용).
// 조각 모양은 풀이 프로그램(src/core/pento.js)의 것을 쓰지 않고 아래 그림 글에서 따로 만든다(여덟 방향을 모두 돌려 보고 같은 것을 뺀다).
// 판은 칸마다 한 글자인 글로 적고('.'은 빈칸), 자리는 "판 글 | 남은 조각 글자"로 적어 둔다.
// 이기고 지는 것은 끝에서부터 모두 따진다(지름길 없이 모든 수를 본다).

/** 조각마다 그림(줄마다 한 글, '#'이 칸) */
const PICTURES = {
  i: ['#####'],
  l: ['####', '#...'],
  p: ['###', '##.'],
  u: ['#.#', '###'],
  v: ['#..', '#..', '###'],
  t: ['###', '.#.', '.#.'],
  y: ['####', '.#..'],
  n: ['##..', '.###'],
  z: ['##.', '.#.', '.##'],
  w: ['#..', '##.', '.##'],
  f: ['.##', '##.', '.#.'],
  x: ['.#.', '###', '.#.'],
};

const pointsOf = (rows) => rows.flatMap((row, y) => [...row].map((mark, x) => (mark === '#' ? [x, y] : null)).filter(Boolean));

function tidy(points) {
  const mx = Math.min(...points.map(([x]) => x));
  const my = Math.min(...points.map(([, y]) => y));
  return points.map(([x, y]) => [x - mx, y - my]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
}

/** 조각 하나의 서로 다른 모양들(여덟 방향) */
export function bruteShapes(kind) {
  const base = pointsOf(PICTURES[kind]);
  const seen = new Map();
  for (const [a, b, c, d] of [[1, 0, 0, 1], [0, -1, 1, 0], [-1, 0, 0, -1], [0, 1, -1, 0], [-1, 0, 0, 1], [0, 1, 1, 0], [1, 0, 0, -1], [0, -1, -1, 0]]) {
    const shape = tidy(base.map(([x, y]) => [a * x + b * y, c * x + d * y]));
    seen.set(JSON.stringify(shape), shape);
  }
  return [...seen.values()];
}

const placeMemo = new Map();

/** 판(가로 w, 세로 h)에 그 조각을 놓을 수 있는 모든 자리(칸 번호들, 작은 것부터. 겹치는지는 보지 않는다) */
export function brutePlaces(w, h, kind) {
  const key = `${w}x${h}${kind}`;
  if (placeMemo.has(key)) return placeMemo.get(key);
  const out = [];
  for (const shape of bruteShapes(kind)) {
    for (let oy = 0; oy < h; oy++) {
      for (let ox = 0; ox < w; ox++) {
        const cells = shape.map(([x, y]) => [x + ox, y + oy]);
        if (cells.some(([x, y]) => x >= w || y >= h)) continue;
        out.push(cells.map(([x, y]) => y * w + x).sort((a, b) => a - b));
      }
    }
  }
  placeMemo.set(key, out);
  return out;
}

/** 판의 처음 글(처음부터 놓인 조각은 그 글자) */
function startText(board) {
  const marks = Array(board.w * board.h).fill('.');
  for (const item of board.fixed) for (const cell of item.cells) marks[cell] = item.kind;
  return marks.join('');
}

/** 자리(판 글, 남은 조각들)에서 둘 수 있는 수 모두 */
export function bruteMovesAt(board, text, kinds) {
  const out = [];
  for (const kind of kinds) {
    for (const cells of brutePlaces(board.w, board.h, kind)) if (cells.every((cell) => text[cell] === '.')) out.push({ kind, cells });
  }
  return out;
}

const put = (text, move) => {
  const marks = [...text];
  for (const cell of move.cells) marks[cell] = move.kind;
  return marks.join('');
};

/** 둔 수들 뒤의 자리(판 글과 남은 조각). 둘 수 없는 수가 있으면 null */
export function brutePosition(board, trail = []) {
  let text = startText(board);
  let kinds = board.pieces.slice();
  for (const move of trail) {
    if (!kinds.includes(move.kind)) return null;
    if (!bruteMovesAt(board, text, [move.kind]).some((item) => item.cells.join() === move.cells.join())) return null;
    text = put(text, move);
    kinds = kinds.filter((kind) => kind !== move.kind);
  }
  return { text, kinds };
}

/** 이 자리에서 둘 차례인 사람이 잘 두면 이기는가(모두 따진다) */
export function bruteWins(board, trail = [], memo = new Map()) {
  const start = brutePosition(board, trail);
  const walk = (text, kinds) => {
    const key = `${text}|${kinds.join('')}`;
    if (memo.has(key)) return memo.get(key);
    let result = false;
    for (const move of bruteMovesAt(board, text, kinds)) {
      if (!walk(put(text, move), kinds.filter((kind) => kind !== move.kind))) {
        result = true;
        break;
      }
    }
    memo.set(key, result);
    return result;
  };
  return walk(start.text, start.kinds);
}

/** 둘 차례인 사람의 이기는 수들 */
export function bruteWinning(board, trail = []) {
  const now = brutePosition(board, trail);
  const memo = new Map();
  return bruteMovesAt(board, now.text, now.kinds).filter((move) => !bruteWins(board, [...trail, move], memo));
}

/** 한 수로 끝내는 수들: 두고 나면 다음 사람이 둘 수 있는 수가 없다 */
export function bruteFinishing(board, trail = []) {
  const now = brutePosition(board, trail);
  return bruteMovesAt(board, now.text, now.kinds).filter((move) => bruteMovesAt(board, put(now.text, move), now.kinds.filter((kind) => kind !== move.kind)).length === 0);
}

/** 둘 다 아무렇게나 둘 때 가장 오래 가는 게임의 수(조각이 몇 개까지 들어가는가) */
export function bruteLongest(board, trail = []) {
  const now = brutePosition(board, trail);
  const memo = new Map();
  const walk = (text, kinds) => {
    const key = `${text}|${kinds.join('')}`;
    if (memo.has(key)) return memo.get(key);
    let best = 0;
    for (const move of bruteMovesAt(board, text, kinds)) best = Math.max(best, 1 + walk(put(text, move), kinds.filter((kind) => kind !== move.kind)));
    memo.set(key, best);
    return best;
  };
  return walk(now.text, now.kinds);
}

/** 쟁반에 남은 조각마다 놓을 수 있는 자리의 수(남지 않은 조각은 null) */
export function bruteRooms(board, trail = []) {
  const now = brutePosition(board, trail);
  return board.pieces.map((kind) => (now.kinds.includes(kind) ? bruteMovesAt(board, now.text, [kind]).length : null));
}
