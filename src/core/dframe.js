// 도미노 창문의 판과 풀이. 순수 함수만 둔다.
// 창틀: 가로 n칸, 세로 n칸 네모의 가장자리 칸들(가운데는 비어 있는 창). n은 3, 4, 5다.
//   가장자리 칸은 4 × (n − 1)개이고, 도미노 2 × (n − 1)장(4장, 6장, 8장)이 덮는다. 도미노 한 장은 칸 두 개를 덮는다.
//   가장자리 칸을 왼쪽 위 모서리부터 시계 방향으로 0, 1, 2, …로 센다(테두리 번호). 도미노 자리 s는 테두리 번호 2s와 2s + 1을 덮는다.
//   그래서 3×3 창틀은 바람개비 모양이다: 도미노 네 장이 저마다 한 변을 따라 눕고, 한쪽 끝이 모서리에 있다.
//   모서리 칸은 두 변(가로 변 하나와 세로 변 하나)에 함께 들어간다. 변 하나는 n칸이다.
//   4×4 창틀은 위와 아래 변에 도미노가 두 장씩(저마다 한쪽 끝이 모서리), 왼쪽과 오른쪽 변의 가운데에 한 장씩 눕는다.
//   5×5 창틀은 변마다 두 장씩 바람개비 모양이다(모서리에 끝이 닿는 도미노 한 장과 가운데 도미노 한 장).
// 판: { n: 창틀의 크기, tray: 쟁반의 도미노([작은 쪽 점, 큰 쪽 점], 0~6, 서로 다르다), target: 변마다 맞출 수(없으면 null), goal: 'equal' | 'max' | 'min',
//       start: 처음에 미리 놓여 있는 모습(없으면 null. 미리 놓인 도미노도 옮기고 뒤집을 수 있다) }
//   쟁반의 도미노는 창틀에 필요한 장수보다 두 장까지 많을 수 있다(골라서 놓는다).
//   goal 'equal'은 네 변의 합을 모두 같게(target이 있으면 그 수로) 만들면 끝난다. 'max'·'min'은 네 변이 같은 창문 가운데 변의 합이 가장 크게(작게) 만든다.
// 놓은 모습(placed): 도미노 자리마다 null(비었다) 또는 [쟁반 번호, 뒤집음(0 또는 1)].
//   뒤집지 않으면 도미노의 작은 쪽 점이 테두리 번호 2s에, 큰 쪽 점이 2s + 1에 온다. 뒤집으면 반대다.
//
// 두 번 세기: 네 변의 합을 모두 더하면 모서리 칸은 두 번, 나머지 칸은 한 번 세어진다.
//   그래서 (네 변을 모두 더한 수) = (창틀의 점 모두) + (모서리 네 칸의 점)이고, 변마다 S로 같으면 4 × S = 점 모두 + 모서리다.
//   S는 모서리의 점으로 정해진다. 모서리에 올 수 있는 점의 합의 범위를 넘으면 그 S는 될 수 없다.
// 풀이 프로그램은 도미노 자리를 차례로 채우며(쓸 도미노와 뒤집음을 모두 해 본다) 다 찬 변의 합이 앞의 변과 다르면 그 갈래를 버린다.
//   따져 보니(테스트가 다른 방법으로 다시 확인한다) 4S = 점 모두 + 모서리는 꼭 맞아야 하지만 그것만으로는 모자라다.
//   그래서 안 되는 판의 까닭은 넷으로 나뉜다:
//     'over'  정한 수가 너무 크다: 도미노의 큰 쪽 점을 모두 모서리에 놓아도 네 변을 더한 수가 4 × S에 못 미친다
//     'under' 정한 수가 너무 작다: 작은 쪽 점을 모두 모서리에 놓아도 네 변을 더한 수가 4 × S를 넘는다
//     'mod'   정한 수가 없는 판에서, 어느 끝을 모서리에 놓아도 네 변을 더한 수가 4단의 수가 되지 않는다
//     'tried' 그 밖(모서리는 맞출 수 있는데 모든 경우를 해 봐도 안 된다)

/** 창틀의 크기 */
export const SIZES = [3, 4, 5];
/** 쟁반에 창틀에 필요한 것보다 더 둘 수 있는 도미노의 수 */
export const MAX_EXTRA = 2;
/** 도미노 한쪽의 가장 큰 점 */
export const MAX_PIP = 6;
export const GOALS = ['equal', 'max', 'min'];

const isInt = (value) => Number.isInteger(value);

/** 창틀에 놓는 도미노의 수 */
export const countOf = (n) => 2 * (n - 1);
/** 테두리 칸의 수 */
export const ringLength = (n) => 4 * (n - 1);

/** 테두리 칸마다 [x, y](왼쪽 위 모서리부터 시계 방향) */
export function ringOf(n) {
  const cells = [];
  for (let x = 0; x < n; x++) cells.push([x, 0]);
  for (let y = 1; y < n; y++) cells.push([n - 1, y]);
  for (let x = n - 2; x >= 0; x--) cells.push([x, n - 1]);
  for (let y = n - 2; y >= 1; y--) cells.push([0, y]);
  return cells;
}

/** 모서리 칸의 테두리 번호: 왼쪽 위, 오른쪽 위, 오른쪽 아래, 왼쪽 아래 */
export const cornersOf = (n) => [0, n - 1, 2 * (n - 1), 3 * (n - 1)];

/** 변마다 들어가는 테두리 번호: 0 위, 1 오른쪽, 2 아래, 3 왼쪽(모서리 칸은 두 변에 들어간다) */
export function sidesOf(n) {
  const L = ringLength(n);
  const side = (start) => Array.from({ length: n }, (_, index) => (start + index) % L);
  return [side(0), side(n - 1), side(2 * (n - 1)), side(3 * (n - 1))];
}

/** 도미노 자리마다 덮는 테두리 번호 두 개 */
export const slotsOf = (n) => Array.from({ length: countOf(n) }, (_, s) => [2 * s, 2 * s + 1]);

/** 모서리 칸이 들어 있는 도미노 자리(모서리 칸의 테두리 번호와 그 자리에서의 끝: 0 앞 끝, 1 뒤 끝) */
export function cornerSlotsOf(n) {
  return cornersOf(n).map((at) => ({ slot: Math.floor(at / 2), end: at % 2, at }));
}

export const sameDomino = (a, b) => a[0] === b[0] && a[1] === b[1];
export const pipsOf = (domino) => domino[0] + domino[1];
export const isDouble = (domino) => domino[0] === domino[1];

const dominoOk = (domino) => Array.isArray(domino) && domino.length === 2 && domino.every((pip) => isInt(pip) && pip >= 0 && pip <= MAX_PIP) && domino[0] <= domino[1];

/** 판이 규격에 맞는가. 맞으면 null, 아니면 까닭 */
export function checkBoard(board) {
  if (!board || typeof board !== 'object') return 'no-board';
  const { n, tray, target, goal } = board;
  if (!SIZES.includes(n)) return 'size';
  if (!Array.isArray(tray) || tray.length < countOf(n) || tray.length > countOf(n) + MAX_EXTRA) return 'tray';
  if (!tray.every(dominoOk)) return 'domino';
  for (let i = 0; i < tray.length; i++) for (let j = i + 1; j < tray.length; j++) if (sameDomino(tray[i], tray[j])) return 'twice';
  if (!GOALS.includes(goal)) return 'goal';
  if (target !== null && !(isInt(target) && target >= 0 && target <= n * MAX_PIP)) return 'target';
  if (goal !== 'equal' && target !== null) return 'target';
  if ((board.start ?? null) !== null && !placedOk(board, board.start)) return 'start';
  return null;
}

export function copyBoard(board) {
  return { n: board.n, tray: board.tray.map((domino) => [domino[0], domino[1]]), target: board.target, goal: board.goal, start: board.start ? copyPlaced(board.start) : null };
}

/** 판을 한 줄의 글로(같은 판인지 견주고, 적어 둘 때 쓴다) */
export function boardKey(board) {
  const start = board.start ? board.start.map((item) => (item === null ? '_' : item.join(''))).join(',') : '-';
  return `${board.n}:${board.tray.map((domino) => domino.join('')).join(',')}:${board.target ?? '-'}:${board.goal}:${start}`;
}
export const sameBoard = (a, b) => boardKey(a) === boardKey(b);

/** 빈 창틀 */
export const emptyPlaced = (board) => Array.from({ length: countOf(board.n) }, () => null);

export const copyPlaced = (placed) => placed.map((item) => (item === null ? null : [item[0], item[1]]));

/** 놓은 모습이 규격에 맞는가(같은 도미노를 두 번 놓지 않았다) */
export function placedOk(board, placed) {
  if (!Array.isArray(placed) || placed.length !== countOf(board.n)) return false;
  const used = new Set();
  for (const item of placed) {
    if (item === null) continue;
    if (!Array.isArray(item) || item.length !== 2 || !isInt(item[0]) || item[0] < 0 || item[0] >= board.tray.length || ![0, 1].includes(item[1])) return false;
    if (used.has(item[0])) return false;
    used.add(item[0]);
  }
  return true;
}

/** 도미노 자리에 놓인 도미노의 두 끝(테두리 번호 2s, 2s + 1에 오는 점) */
export function endsOf(board, item) {
  const domino = board.tray[item[0]];
  return item[1] === 0 ? [domino[0], domino[1]] : [domino[1], domino[0]];
}

/** 테두리 칸마다의 점(비었으면 null) */
export function valuesOf(board, placed) {
  const values = new Array(ringLength(board.n)).fill(null);
  placed.forEach((item, slot) => {
    if (item === null) return;
    const [a, b] = endsOf(board, item);
    values[2 * slot] = a;
    values[2 * slot + 1] = b;
  });
  return values;
}

/** 변마다 놓인 점의 합과 다 찼는지: [{ sum, full }] (위, 오른쪽, 아래, 왼쪽) */
export function sidesSum(board, placed) {
  const values = valuesOf(board, placed);
  return sidesOf(board.n).map((side) => ({ sum: side.reduce((total, at) => total + (values[at] ?? 0), 0), full: side.every((at) => values[at] !== null) }));
}

/** 판 아래에 적는 세 수: 창틀의 점 모두, 모서리 네 칸의 점, 네 변의 합을 모두 더한 수(늘 앞의 둘을 더한 것과 같다) */
export function countsOf(board, placed) {
  const values = valuesOf(board, placed);
  const all = values.reduce((total, value) => total + (value ?? 0), 0);
  const corner = cornersOf(board.n).reduce((total, at) => total + (values[at] ?? 0), 0);
  const four = sidesSum(board, placed).reduce((total, side) => total + side.sum, 0);
  return { all, corner, four };
}

/** 창틀이 다 찼고 네 변의 합이 같으면 그 합, 아니면 null */
export function equalSum(board, placed) {
  if (placed.some((item) => item === null)) return null;
  const sums = sidesSum(board, placed).map((side) => side.sum);
  return sums.every((sum) => sum === sums[0]) ? sums[0] : null;
}

/** 끝났는가: 네 변이 같고(정한 수가 있으면 그 수로) */
export function isDone(board, placed) {
  const sum = equalSum(board, placed);
  return sum !== null && (board.target === null || sum === board.target);
}

/** 다 찬 변이 어느 도미노 자리를 놓은 뒤에 다 차는가(자리 차례대로 채울 때) */
function closingOf(n) {
  const sides = sidesOf(n);
  const closes = Array.from({ length: countOf(n) }, () => []);
  sides.forEach((side, index) => {
    const last = Math.max(...side.map((at) => Math.floor(at / 2)));
    closes[last].push(index);
  });
  return closes;
}

/**
 * 판을 푼다: 도미노 자리를 0번부터 차례로 채우며 쓸 도미노와 뒤집음을 모두 해 본다(겹 도미노는 뒤집어도 같아서 한 번만).
 * 다 찬 변의 합이 앞서 다 찬 변과 다르면 그 갈래를 버린다.
 * @returns {{sums: number[], ways: object, examples: object, possible: boolean, best: number|null, reason: string|null}}
 *   sums     네 변이 같은 창문을 만들 수 있는 변의 합(작은 것부터)
 *   ways     합마다 놓는 방법의 수(도미노 자리마다 쓴 도미노와 뒤집음이 다르면 다른 방법. 돌려서 같은 것도 따로 센다)
 *   examples 합마다 놓는 한 가지 방법
 *   possible 이 판을 끝낼 수 있는가(정한 수가 있으면 그 수로)
 *   best     goal이 'max'면 가장 큰 합, 'min'이면 가장 작은 합, 'equal'이면 정한 수나(없으면) 가장 작은 합. 안 되면 null
 *   reason   안 되는 판의 까닭('over', 'under', 'mod', 'tried'). 되는 판은 null
 */
export function solve(board) {
  const { n, tray } = board;
  const k = countOf(n);
  const sides = sidesOf(n);
  const closes = closingOf(n);
  const values = new Array(ringLength(n)).fill(0);
  const used = new Array(tray.length).fill(false);
  const placed = new Array(k).fill(null);
  const ways = {};
  const examples = {};
  const sideSum = (index) => sides[index].reduce((total, at) => total + values[at], 0);
  function walk(slot, sum) {
    if (slot === k) {
      ways[sum] = (ways[sum] ?? 0) + 1;
      if (!(sum in examples)) examples[sum] = copyPlaced(placed);
      return;
    }
    for (let d = 0; d < tray.length; d++) {
      if (used[d]) continue;
      used[d] = true;
      for (const flip of isDouble(tray[d]) ? [0] : [0, 1]) {
        const [a, b] = flip === 0 ? tray[d] : [tray[d][1], tray[d][0]];
        values[2 * slot] = a;
        values[2 * slot + 1] = b;
        let next = sum;
        let ok = true;
        for (const index of closes[slot]) {
          const total = sideSum(index);
          if (next === null) next = total;
          else if (total !== next) {
            ok = false;
            break;
          }
        }
        if (ok) {
          placed[slot] = [d, flip];
          walk(slot + 1, next);
          placed[slot] = null;
        }
      }
      used[d] = false;
    }
    values[2 * slot] = 0;
    values[2 * slot + 1] = 0;
  }
  walk(0, null);
  const sums = Object.keys(ways)
    .map(Number)
    .sort((a, b) => a - b);
  let possible;
  let best;
  if (board.goal === 'max') best = sums.length > 0 ? sums.at(-1) : null;
  else if (board.goal === 'min') best = sums.length > 0 ? sums[0] : null;
  if (board.goal !== 'equal') possible = sums.length > 0;
  else if (board.target !== null) {
    possible = sums.includes(board.target);
    best = possible ? board.target : null;
  } else {
    possible = sums.length > 0;
    best = possible ? sums[0] : null;
  }
  return { sums, ways, examples, possible, best, reason: possible ? null : reasonOf(board) };
}

/**
 * 모서리에 올 수 있는 점의 합: 모서리 네 칸에는 도미노 네 장의 한쪽 끝이 하나씩 온다(3×3이면 네 장 모두, 4×4·5×5면 고른 네 장).
 * 쟁반의 도미노를 모두 쓰는 판에서만 쓴다.
 * @returns {{low: number, high: number, reach: Set<number>}} low 작은 쪽 점이 가장 작은 네 장의 작은 쪽을 놓은 합, high 큰 쪽 점이 가장 큰 네 장의 큰 쪽을 놓은 합,
 *   reach 모서리의 점의 합으로 될 수 있는 수 모두
 */
export function cornerRange(board) {
  const { tray } = board;
  const low = tray
    .map((domino) => domino[0])
    .sort((a, b) => a - b)
    .slice(0, 4)
    .reduce((total, pip) => total + pip, 0);
  const high = tray
    .map((domino) => domino[1])
    .sort((a, b) => b - a)
    .slice(0, 4)
    .reduce((total, pip) => total + pip, 0);
  // 네 장을 고르고 저마다 한쪽 끝을 고른다: (몇 장 골랐는가, 합)을 차례로 넓힌다
  let layer = [new Set([0]), new Set(), new Set(), new Set(), new Set()];
  for (const domino of tray) {
    const next = layer.map((set) => new Set(set));
    for (let used = 0; used < 4; used++) for (const sum of layer[used]) for (const pip of domino) next[used + 1].add(sum + pip);
    layer = next;
  }
  return { low, high, reach: layer[4] };
}

/** 쟁반의 점 모두 */
export const trayPips = (board) => board.tray.reduce((total, domino) => total + pipsOf(domino), 0);

/** 안 되는 판의 까닭(쟁반을 모두 쓰는 판만 'over', 'under', 'mod'가 될 수 있다) */
export function reasonOf(board) {
  if (board.tray.length !== countOf(board.n) || board.goal !== 'equal') return 'tried';
  const total = trayPips(board);
  const { low, high, reach } = cornerRange(board);
  if (board.target !== null) {
    const need = 4 * board.target - total;
    if (need > high) return 'over';
    if (need < low) return 'under';
    return 'tried';
  }
  return [...reach].some((corner) => (total + corner) % 4 === 0) ? 'tried' : 'mod';
}

/**
 * 모서리의 점이 가장 크게(또는 가장 작게) 놓은 한 가지 모습(안 되는 판의 까닭을 보이는 그림에 쓴다).
 * 큰 쪽(작은 쪽) 점이 가장 큰(작은) 네 장을 모서리가 있는 자리에 그 끝이 모서리에 오게 놓고, 나머지는 남은 자리에 차례로 놓는다.
 */
export function cornerPlacement(board, high) {
  const k = countOf(board.n);
  const order = board.tray
    .map((domino, index) => ({ index, pip: high ? domino[1] : domino[0] }))
    .sort((a, b) => (high ? b.pip - a.pip : a.pip - b.pip) || a.index - b.index)
    .slice(0, k);
  const placed = new Array(k).fill(null);
  const corner = cornerSlotsOf(board.n);
  corner.forEach(({ slot, end }, index) => {
    const { index: d } = order[index];
    const domino = board.tray[d];
    // 모서리 끝(end)에 고른 점이 오게 뒤집음을 정한다
    const pip = high ? domino[1] : domino[0];
    const front = end === 0 ? pip : domino[0] + domino[1] - pip;
    placed[slot] = [d, front === domino[0] ? 0 : 1];
  });
  let next = 4;
  for (let slot = 0; slot < k; slot++) {
    if (placed[slot] !== null) continue;
    placed[slot] = [order[next].index, 0];
    next += 1;
  }
  return placed;
}
