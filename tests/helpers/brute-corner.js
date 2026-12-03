// 구석으로 가는 말을 풀이 프로그램(src/core/corner.js)과 다른 방법으로 다시 따진다.
// 판을 칸 번호가 아니라 (오른쪽으로 몇째, 아래에서 몇째) 자리로 적고, 말이 갈 수 있는 곳을 자리마다 한 걸음씩 걸어 보며 찾는다.
//   allGames  적어 두지 않고 끝까지 두어 보는 탐색: 둘 차례인 쪽이 이길 수 있는가(작은 판에서만 쓴다)
//   memoWins  자리마다 적어 두는 탐색(큰 판에서 쓴다)
//   pattern   알려진 무늬: 한 칸씩은 남은 거리의 합이 짝수, 곧게 가는 말은 두 거리가 같은 칸, 비스듬히도 가는 말은 차례로 만든 짝(0과 0, 1과 2, 3과 5 …)

/** 판을 자리로: 칸 번호 → [x, y](x는 왼쪽에서, y는 아래에서 0부터) */
export function spotOf(board, cell) {
  const r = Math.floor(cell / board.cols);
  return [cell % board.cols, board.rows - 1 - r];
}

/** 자리 → 칸 번호 */
export function cellAt(board, [x, y]) {
  return (board.rows - 1 - y) * board.cols + x;
}

const key = ([x, y]) => `${x}/${y}`;

/** 자리에서 한 번에 갈 수 있는 자리들(막힌 칸에서 멈춘다) */
export function stepsOf(board, spot) {
  const shut = new Set(board.blocked.map((cell) => key(spotOf(board, cell))));
  const ways = board.move === 'queen' ? ['right', 'up', 'both'] : ['right', 'up'];
  const out = [];
  for (const way of ways) {
    let [x, y] = spot;
    for (;;) {
      if (way !== 'up') x += 1;
      if (way !== 'right') y += 1;
      if (x >= board.cols || y >= board.rows || shut.has(key([x, y]))) break;
      out.push([x, y]);
      if (board.move === 'step') break;
    }
  }
  return out;
}

const goal = (board) => [board.cols - 1, board.rows - 1];
const atGoal = (board, [x, y]) => x === board.cols - 1 && y === board.rows - 1;

/** 적어 두지 않는 탐색: 그 자리에서 둘 차례인 쪽이 둘 다 잘 두면 이기는가(구석이면 둘 차례인 쪽은 이미 진 것이다) */
export function allGames(board, spot) {
  if (atGoal(board, spot)) return false;
  for (const next of stepsOf(board, spot)) if (!allGames(board, next)) return true;
  return false;
}

/** 적어 두는 탐색: 자리마다 둘 차례인 쪽이 이기는가 */
export function memoWins(board) {
  const memo = new Map();
  const wins = (spot) => {
    const name = key(spot);
    if (memo.has(name)) return memo.get(name);
    const value = !atGoal(board, spot) && stepsOf(board, spot).some((next) => !wins(next));
    memo.set(name, value);
    return value;
  };
  return wins;
}

/** 다른 방법으로 칠한 판: 칸마다 'win'(놓은 사람이 이기는 칸) | 'lose' | null(막힌 칸) */
export function bruteColors(board, { memo = true } = {}) {
  const wins = memo ? memoWins(board) : (spot) => allGames(board, spot);
  const shut = new Set(board.blocked);
  return Array.from({ length: board.rows * board.cols }, (_, cell) => (shut.has(cell) ? null : wins(spotOf(board, cell)) ? 'lose' : 'win'));
}

/** 구석까지 갈 수 있는 칸인가(자리에서 걸어 본다) */
export function reaches(board, cell) {
  const seen = new Set();
  const walk = (spot) => {
    if (atGoal(board, spot)) return true;
    if (seen.has(key(spot))) return false;
    seen.add(key(spot));
    return stepsOf(board, spot).some(walk);
  };
  return walk(spotOf(board, cell));
}

/** 비스듬히도 가는 말의 짝: 앞에서 안 쓴 가장 작은 수 a와 a + (몇 번째 짝인지). 0과 0, 1과 2, 3과 5, 4와 7, 6과 10, … */
export function queenPairs(limit) {
  const used = new Set();
  const pairs = [];
  for (let k = 0; ; k++) {
    let a = 0;
    while (used.has(a)) a += 1;
    if (a > limit) return pairs;
    pairs.push([a, a + k]);
    used.add(a);
    used.add(a + k);
  }
}

/** 막힌 칸이 없는 판의 알려진 무늬로 칠한 판(구석까지 남은 거리 dx, dy로) */
export function patternColors(board) {
  const pairs = queenPairs(Math.max(board.rows, board.cols));
  return Array.from({ length: board.rows * board.cols }, (_, cell) => {
    const [x, y] = spotOf(board, cell);
    const dx = board.cols - 1 - x;
    const dy = board.rows - 1 - y;
    let win;
    if (board.move === 'step') win = (dx + dy) % 2 === 0;
    else if (board.move === 'rook') win = dx === dy;
    else win = pairs.some(([a, b]) => (a === dx && b === dy) || (a === dy && b === dx));
    return win ? 'win' : 'lose';
  });
}

/** 끝까지 두어 보는 모든 판(아이와 선생님이 아무렇게나 둔 모든 갈래). 끝날 때 구석에 놓은 쪽들의 목록 */
export function allEndings(board, first) {
  const out = [];
  const other = (side) => (side === 'kid' ? 'teacher' : 'kid');
  const go = (spot, side, last) => {
    if (atGoal(board, spot)) {
      out.push(last);
      return;
    }
    for (const next of stepsOf(board, spot)) go(next, other(side), side);
  };
  go(spotOf(board, board.start), first, null);
  return out;
}

export { goal };
