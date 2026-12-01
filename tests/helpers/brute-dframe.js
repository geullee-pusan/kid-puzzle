// 도미노 창문을 풀이 프로그램(src/core/dframe.js)과 다른 방법으로 따진다.
// 창틀의 칸은 왼쪽 위에서 오른쪽, 아래, 왼쪽, 위로 n − 1칸씩 걸어서 모으고, 도미노 자리는 걸은 차례로 두 칸씩 묶는다.
// 놓는 방법은 쟁반 번호의 모든 차례(앞에서부터 고르기)와 뒤집음의 모든 비트로 늘어놓고(갈래를 버리지 않는다),
// 점을 n×n 모눈에 적은 뒤 맨 윗줄, 맨 아랫줄, 맨 왼쪽 줄, 맨 오른쪽 줄을 저마다 더해 변의 합을 낸다.
// 겹 도미노는 뒤집어도 같으니 뒤집지 않은 것만 센다(풀이 프로그램과 같은 셈).

/** 테두리를 걸어 모은 칸([x, y])들 */
export function walkBorder(n) {
  const cells = [];
  let x = 0;
  let y = 0;
  for (const [dx, dy] of [
    [1, 0],
    [0, 1],
    [-1, 0],
    [0, -1],
  ]) {
    for (let step = 0; step < n - 1; step++) {
      cells.push([x, y]);
      x += dx;
      y += dy;
    }
  }
  return cells;
}

/** 놓은 모습(도미노 자리마다 [쟁반 번호, 뒤집음])을 모눈에 적고 네 변의 합(위, 오른쪽, 아래, 왼쪽)과 점 모두, 모서리를 낸다 */
export function gridSums(n, tray, placed) {
  const cells = walkBorder(n);
  const grid = Array.from({ length: n }, () => new Array(n).fill(0));
  placed.forEach((item, slot) => {
    if (item === null) return;
    const domino = tray[item[0]];
    const [a, b] = item[1] === 0 ? domino : [domino[1], domino[0]];
    const [x0, y0] = cells[2 * slot];
    const [x1, y1] = cells[2 * slot + 1];
    grid[y0][x0] = a;
    grid[y1][x1] = b;
  });
  let top = 0;
  let bottom = 0;
  let left = 0;
  let right = 0;
  for (let i = 0; i < n; i++) {
    top += grid[0][i];
    bottom += grid[n - 1][i];
    left += grid[i][0];
    right += grid[i][n - 1];
  }
  let all = 0;
  for (const row of grid) for (const value of row) all += value;
  const corner = grid[0][0] + grid[0][n - 1] + grid[n - 1][0] + grid[n - 1][n - 1];
  return { sides: [top, right, bottom, left], all, corner };
}

/** 쟁반에서 k장을 고르는 모든 차례 */
function orders(count, k) {
  const out = [];
  const pick = (chosen) => {
    if (chosen.length === k) {
      out.push(chosen.slice());
      return;
    }
    for (let d = 0; d < count; d++) {
      if (chosen.includes(d)) continue;
      chosen.push(d);
      pick(chosen);
      chosen.pop();
    }
  };
  pick([]);
  return out;
}

/**
 * 모든 놓는 방법을 늘어놓는다.
 * @returns {{ways: Map<number, number>, minFour: number, maxFour: number, fourMods: Set<number>, examples: Map<number, Array>}}
 *   ways 네 변이 같은 합마다 방법의 수, minFour·maxFour 네 변을 더한 수의 가장 작은 값과 큰 값, fourMods 네 변을 더한 수를 4로 나눈 나머지들
 */
export function bruteAll(n, tray) {
  const k = 2 * (n - 1);
  const ways = new Map();
  const examples = new Map();
  let minFour = Infinity;
  let maxFour = -Infinity;
  const fourMods = new Set();
  for (const order of orders(tray.length, k)) {
    // 뒤집어 볼 자리: 겹 도미노가 아닌 도미노가 놓인 자리
    const turnable = order.map((d, slot) => (tray[d][0] === tray[d][1] ? -1 : slot)).filter((slot) => slot >= 0);
    for (let bits = 0; bits < 1 << turnable.length; bits++) {
      const placed = order.map((d) => [d, 0]);
      turnable.forEach((slot, i) => {
        placed[slot][1] = (bits >> i) & 1;
      });
      const { sides } = gridSums(n, tray, placed);
      const four = sides[0] + sides[1] + sides[2] + sides[3];
      minFour = Math.min(minFour, four);
      maxFour = Math.max(maxFour, four);
      fourMods.add(four % 4);
      if (sides.every((sum) => sum === sides[0])) {
        ways.set(sides[0], (ways.get(sides[0]) ?? 0) + 1);
        if (!examples.has(sides[0])) examples.set(sides[0], placed);
      }
    }
  }
  return { ways, minFour, maxFour, fourMods, examples };
}

/**
 * 네 변을 더한 수의 가장 작은 값과 큰 값을 모서리 네 칸만 보고 다른 방법으로 낸다:
 * 쟁반에서 모서리에 끝을 둘 네 장을 고르는 모든 묶음과 끝의 모든 고름을 늘어놓는다(나머지 칸은 한 번씩 세어지니 점 모두에 모서리를 더하면 된다).
 * 쟁반의 도미노를 모두 쓰는 판에서만 맞다.
 */
export function bruteFourBounds(tray) {
  const total = tray.reduce((sum, domino) => sum + domino[0] + domino[1], 0);
  let low = Infinity;
  let high = -Infinity;
  const corners = new Set();
  const m = tray.length;
  for (let a = 0; a < m; a++)
    for (let b = a + 1; b < m; b++)
      for (let c = b + 1; c < m; c++)
        for (let d = c + 1; d < m; d++)
          for (let bits = 0; bits < 16; bits++) {
            const corner = [a, b, c, d].reduce((sum, index, i) => sum + tray[index][(bits >> i) & 1], 0);
            corners.add(corner);
            low = Math.min(low, total + corner);
            high = Math.max(high, total + corner);
          }
  return { low, high, fours: new Set([...corners].map((corner) => total + corner)) };
}

/** 그 모습이 끝난 모습인가(다 찼고 네 변이 같고, 정한 수가 있으면 그 수) */
export function bruteDone(board, placed) {
  if (placed.some((item) => item === null)) return false;
  const used = new Set(placed.map((item) => item[0]));
  if (used.size !== placed.length) return false;
  const { sides } = gridSums(board.n, board.tray, placed);
  return sides.every((sum) => sum === sides[0]) && (board.target === null || sides[0] === board.target);
}
