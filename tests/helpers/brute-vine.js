// 숫자 덩굴: 테스트에서 풀이 프로그램과 견줄 때 쓰는 다른 방법.
// 판을 줄마다 칸의 배열(null 빈칸, 'stone' 돌, { who, n } 수)로 들고, 적어 두는 것 없이 모든 갈래를 끝까지 두어 본다.
// 차례는 (누가, 이번 차례에 더 적을 수)로 따로 센다. 풀이 프로그램과 생각이 다른 방법이다.

const other = (who) => (who === 'kid' ? 'teacher' : 'kid');

function gridOf(board) {
  const grid = Array.from({ length: board.h }, () => Array(board.w).fill(null));
  const at = (cell) => [cell % board.w, Math.floor(cell / board.w)];
  for (const cell of board.stones) {
    const [x, y] = at(cell);
    grid[y][x] = 'stone';
  }
  for (const who of ['kid', 'teacher']) {
    for (const [cell, n] of board[who]) {
      const [x, y] = at(cell);
      grid[y][x] = { who, n };
    }
  }
  return grid;
}

/** 그 사람이 적을 수 있는 칸들 [x, y, 적힐 수] */
function options(grid, who) {
  const out = [];
  for (let y = 0; y < grid.length; y++) {
    for (let x = 0; x < grid[y].length; x++) {
      if (grid[y][x] !== null) continue;
      let top = 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const item = grid[y + dy]?.[x + dx];
        if (item && item !== 'stone' && item.who === who && item.n > top) top = item.n;
      }
      if (top > 0) out.push([x, y, top + 1]);
    }
  }
  return out;
}

function largest(grid, who) {
  let top = 0;
  for (const row of grid) for (const item of row) if (item && item !== 'stone' && item.who === who && item.n > top) top = item.n;
  return top;
}

/**
 * 모든 갈래를 끝까지 두어 본 값(아이 쪽에서 본 1, 0, -1).
 * pick: 사람마다 고르는 법('best' 자기에게 가장 좋게, 'worst' 아이에게 가장 나쁘게). 보통은 둘 다 잘 둔다
 */
function play(board, first, pick = { kid: 'best', teacher: 'best' }, start = 1) {
  const per = board.rule === 'two' ? 2 : 1;
  const grid = gridOf(board);
  const go = (who, left) => {
    const mine = options(grid, who);
    if (mine.length === 0) {
      if (options(grid, other(who)).length === 0) return Math.sign(largest(grid, 'kid') - largest(grid, 'teacher'));
      return go(other(who), per);
    }
    const values = [];
    for (const [x, y, n] of mine) {
      grid[y][x] = { who, n };
      values.push(left > 1 ? go(who, left - 1) : go(other(who), per));
      grid[y][x] = null;
    }
    const high = (who === 'kid') === (pick[who] === 'best');
    return high ? Math.max(...values) : Math.min(...values);
  };
  return go(first, start);
}

/** 둘 다 잘 두면 아이 쪽에서 본 값 */
export const bruteValue = (board, first) => play(board, first);

/** 아이가 어떻게 두어도(가장 나쁘게 두어도) 선생님이 잘 두면 아이 쪽에서 본 값. 1이면 아이가 어디에 적어도 이긴다 */
export const bruteWorst = (board, first) => play(board, first, { kid: 'worst', teacher: 'best' });

/** 처음 사람의 첫 칸마다 그 뒤에 둘 다 잘 두면 아이 쪽에서 본 값 [{ cell, value }](칸 번호 작은 것부터) */
export function bruteFirstMoves(board, first) {
  const grid = gridOf(board);
  const out = [];
  for (const [x, y, n] of options(grid, first)) {
    const next = structuredClone(board);
    next[first] = [...next[first], [y * board.w + x, n]].sort((a, b) => a[0] - b[0]);
    // 첫 차례는 한 칸이라 다음은 상대 차례다(두 번씩 두는 규칙이면 상대는 두 칸. 상대가 적을 칸이 없으면 다시 처음 사람)
    out.push({ cell: y * board.w + x, value: play(next, other(first), undefined, board.rule === 'two' ? 2 : 1) });
  }
  return out.sort((a, b) => a.cell - b.cell);
}

/**
 * 반 바퀴 돌려 따라 두기: 선생님이 먼저 두고(한 칸씩), 아이는 선생님이 방금 적은 칸을 반 바퀴 돌린 칸에 적는다.
 * 선생님의 모든 갈래를 늘어놓고, 아이가 늘 그 칸에 같은 수를 적을 수 있었는지와 끝난 판의 값들(아이 쪽)을 돌려준다.
 * @returns {{always: boolean, results: Set<number>, games: number}}
 */
export function bruteCopy(board) {
  const grid = gridOf(board);
  const results = new Set();
  let always = true;
  let games = 0;
  const go = () => {
    const mine = options(grid, 'teacher');
    if (mine.length === 0) {
      // 선생님이 적을 칸이 없는데 아이만 적을 칸이 있으면 따라 두기의 모습이 깨진 것이다
      if (options(grid, 'kid').length > 0) always = false;
      results.add(Math.sign(largest(grid, 'kid') - largest(grid, 'teacher')));
      games += 1;
      return;
    }
    for (const [x, y, n] of mine) {
      grid[y][x] = { who: 'teacher', n };
      const mx = board.w - 1 - x;
      const my = board.h - 1 - y;
      const copy = options(grid, 'kid').find(([ox, oy]) => ox === mx && oy === my);
      if (!copy || copy[2] !== n) {
        always = false;
        games += 1;
      } else {
        grid[my][mx] = { who: 'kid', n };
        go();
        grid[my][mx] = null;
      }
      grid[y][x] = null;
    }
  };
  go();
  return { always, results, games };
}
