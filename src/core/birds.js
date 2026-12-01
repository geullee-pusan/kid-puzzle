// 새 모으기의 판과 풀이. 순수 함수만 둔다.
// 판: { n: 나무 수(2~9), birds: 나무마다 앉은 새의 수, target: 정해 둔 나무(없으면 null) }
//   나무는 한 줄로 서 있고 왼쪽부터 1번, 2번, … n번 나무다. 코드에서는 0부터 센다(0이 1번 나무).
// 한 번 옮기기: 새 한 마리가 오른쪽(또는 왼쪽)으로 d칸 날아가면, 다른 새 한 마리가 반대쪽으로 같은 d칸 날아간다(d ≥ 1).
//   두 새는 같은 나무에 앉아 있던 새여도 된다. 두 새 모두 줄 안(1번~n번 나무)에 내려앉아야 한다. 한 새를 두 번 날릴 수는 없다.
// 물음: 새를 모두 한 나무에 모을 수 있을까(target이 있으면 그 나무에).
//
// 화면에서는 새를 한 마리씩 날린다(한 걸음). 걸음 두 개가 한 번이다. 걸음은 [나간 나무, 들어간 나무]로 적는다.
//   둘째 걸음은 첫째 걸음과 거리가 같고 방향이 반대여야 하고, 첫째 걸음으로 막 들어간 새가 아닌 새여야 한다.
//
// 바뀌지 않는 것: 새가 앉은 나무 번호를 모두 더한 수(같은 나무의 새는 그 수만큼 더한다). 한 새가 d만큼 커지면
//   다른 새가 d만큼 작아지므로 합은 그대로다. 새 k마리가 모두 t번 나무에 앉으면 합은 k × t다.
//   그래서 합이 새의 수로 나누어떨어지지 않는 판은 어느 나무에도 모일 수 없고, 정해 둔 나무 t가 있으면 합이 k × t가 아닌 판은 안 된다.
//   거꾸로 합이 k × t인 판은 늘 t번 나무에 모인다: 모두 t에 있지 않으면 t보다 왼쪽에 한 마리, 오른쪽에 한 마리가 있고,
//   둘을 t까지의 거리 가운데 짧은 쪽만큼 서로 가까이 날리면 적어도 한 마리가 t에 앉고 두 새는 줄 밖으로 나가지 않는다.
//   (테스트가 다른 방법으로 나무 6그루, 새 6마리까지의 모든 판을 따져 확인한다.)
// 가장 적은 옮기기 수: 모일 나무에서 거꾸로 퍼져 나가는 너비 우선 탐색으로 구한다. 옮기기는 거꾸로 해도 옮기기다
//   (두 새가 저마다 왔던 나무로 같은 거리를 날아간다). (나무 수, 새 수, 모일 나무)마다 한 번만 따지고 적어 둔다.
//   새가 10마리까지라서 합이 같은 모습은 가장 많아도 수천 가지다.

/** 나무 수, 새 수의 범위 */
export const MIN_TREES = 2;
export const MAX_TREES = 9;
export const MIN_BIRDS = 2;
export const MAX_BIRDS = 10;

const count = (value) => Number.isInteger(value) && value >= 0;

export const totalOf = (birds) => birds.reduce((sum, value) => sum + value, 0);

/** 새가 앉은 나무 번호(1부터)의 합. 같은 나무의 새는 그 수만큼 더한다 */
export const sumOf = (birds) => birds.reduce((sum, value, tree) => sum + value * (tree + 1), 0);

/** 판이 규격에 맞는가. 맞으면 null, 아니면 까닭 */
export function checkBoard(board) {
  if (!board || typeof board !== 'object') return 'no-board';
  const { n, birds, target } = board;
  if (!Number.isInteger(n) || n < MIN_TREES || n > MAX_TREES) return 'size';
  if (!Array.isArray(birds) || birds.length !== n || !birds.every(count)) return 'birds';
  const total = totalOf(birds);
  if (total < MIN_BIRDS || total > MAX_BIRDS) return 'total';
  if (target !== null && (!Number.isInteger(target) || target < 0 || target >= n)) return 'target';
  return null;
}

export function copyBoard(board) {
  return { n: board.n, birds: board.birds.slice(), target: board.target ?? null };
}

/** 판을 한 줄의 글로(같은 판인지 견주고, 적어 둘 때 쓴다) */
export function boardKey(board) {
  return `${board.n}:${board.birds.join(',')}${board.target === null || board.target === undefined ? '' : `@${board.target}`}`;
}

export const sameBoard = (a, b) => boardKey(a) === boardKey(b);

/** 새가 모두 한 나무에 있는가(새가 있는 나무가 하나뿐) */
export const isGathered = (birds) => birds.filter((value) => value > 0).length <= 1;

/** 모두 모인 나무(없으면 -1) */
export const gatheredTree = (birds) => (isGathered(birds) ? birds.findIndex((value) => value > 0) : -1);

/** 새가 한 그루에 한 마리씩인 판인가 */
export const onePerTree = (board) => board.birds.every((value) => value === 1);

/** 새가 모두 그 나무에 앉으면 되는 번호의 합(나무는 0부터) */
export const sumIfAll = (birds, tree) => totalOf(birds) * (tree + 1);

/** 합만 보고 모일 수 있는 나무(합이 새의 수로 나누어떨어질 때 그 몫의 나무). 없으면 -1 */
export function forcedTree(birds) {
  const total = totalOf(birds);
  const sum = sumOf(birds);
  return sum % total === 0 ? sum / total - 1 : -1;
}

// ---- 걸음과 옮기기 ----

/** 걸음 하나가 판의 걸음 모양인가 */
const stepShape = (n, step) => Array.isArray(step) && step.length === 2 && step.every((tree) => Number.isInteger(tree) && tree >= 0 && tree < n) && step[0] !== step[1];

/** 그 나무에서 이번에 날릴 수 있는 새의 수(첫째 걸음으로 막 들어간 새는 다시 날 수 없다) */
export function freeIn(birds, pending, tree) {
  return birds[tree] - (pending && pending[1] === tree ? 1 : 0);
}

/** 첫째 걸음 [from, to] 뒤에 반대쪽으로 같은 거리를 날 수 있는 새가 있는 나무들 */
export function partnersOf(n, birds, step) {
  const [from, to] = step;
  const after = birds.slice();
  after[from] -= 1;
  after[to] += 1;
  const back = from - to; // 둘째 새가 나는 거리(방향까지)
  const out = [];
  for (let tree = 0; tree < n; tree++) {
    const land = tree + back;
    if (land < 0 || land >= n) continue;
    if (freeIn(after, step, tree) > 0) out.push(tree);
  }
  return out;
}

/** 나무 from의 새 한 마리가 첫째 걸음으로 갈 수 있는 나무들(그 뒤에 둘째 새가 있어야 한다) */
export function targetsOf(n, birds, from) {
  if (from < 0 || from >= n || birds[from] === 0) return [];
  const out = [];
  for (let to = 0; to < n; to++) if (to !== from && partnersOf(n, birds, [from, to]).length > 0) out.push(to);
  return out;
}

/**
 * 처음 모습에서 걸음들을 차례로 한 모습.
 * @returns {{ok: boolean, birds: number[], pending: number[]|null, moves: number}}
 *   pending: 한 번의 첫째 걸음만 한 때 그 걸음(둘째 새를 아직 안 날렸다). moves: 끝난 옮기기의 수
 *   ok가 거짓이면 할 수 없는 걸음이 있었다(birds는 그 앞까지의 모습)
 */
export function replay(board, trail) {
  const birds = board.birds.slice();
  const { n } = board;
  if (!Array.isArray(trail)) return { ok: false, birds, pending: null, moves: 0 };
  let pending = null;
  let moves = 0;
  for (const step of trail) {
    if (!stepShape(n, step)) return { ok: false, birds, pending, moves };
    const [from, to] = step;
    if (pending) {
      if (to - from !== pending[0] - pending[1] || freeIn(birds, pending, from) <= 0) return { ok: false, birds, pending, moves };
    } else if (birds[from] <= 0 || partnersOf(n, birds, step).length === 0) return { ok: false, birds, pending, moves };
    birds[from] -= 1;
    birds[to] += 1;
    if (pending) {
      pending = null;
      moves += 1;
    } else pending = step.slice();
  }
  return { ok: true, birds, pending, moves };
}

// ---- 모습을 수 하나로 ----

const BASE = MAX_BIRDS + 1;

function encode(birds) {
  let code = 0;
  for (let tree = birds.length - 1; tree >= 0; tree--) code = code * BASE + birds[tree];
  return code;
}

function decode(code, n) {
  const birds = [];
  let rest = code;
  for (let tree = 0; tree < n; tree++) {
    birds.push(rest % BASE);
    rest = Math.floor(rest / BASE);
  }
  return birds;
}

/**
 * 한 번 옮기기로 갈 수 있는 모습마다 그 옮기기(걸음 둘)를 낸다.
 * 오른쪽으로 나는 새는 나무 i, 왼쪽으로 나는 새는 나무 j에서 고른다(i = j면 새가 둘 있어야 한다). 같은 모습이 여러 번 나올 수 있다.
 */
export function nextOf(n, birds) {
  const out = [];
  for (let i = 0; i < n; i++) {
    if (birds[i] === 0) continue;
    for (let j = 0; j < n; j++) {
      if (birds[j] === 0 || (i === j && birds[i] < 2)) continue;
      for (let d = 1; i + d < n && j - d >= 0; d++) {
        const next = birds.slice();
        next[i] -= 1;
        next[i + d] += 1;
        next[j] -= 1;
        next[j - d] += 1;
        out.push({ birds: next, steps: [[i, i + d], [j, j - d]] });
      }
    }
  }
  return out;
}

/** (나무 수, 새 수, 모일 나무)마다 모습 → 그 나무에 모일 때까지 가장 적은 옮기기 수. 모일 수 없는 모습은 없다 */
const tables = new Map();

export function tableOf(n, total, tree) {
  const key = `${n}:${total}:${tree}`;
  if (tables.has(key)) return tables.get(key);
  const start = Array(n).fill(0);
  start[tree] = total;
  const dist = new Map([[encode(start), 0]]);
  let layer = [encode(start)];
  for (let depth = 1; layer.length > 0; depth++) {
    const next = [];
    for (const code of layer) {
      for (const item of nextOf(n, decode(code, n))) {
        const to = encode(item.birds);
        if (dist.has(to)) continue;
        dist.set(to, depth);
        next.push(to);
      }
    }
    layer = next;
  }
  tables.set(key, dist);
  return dist;
}

/** 모일 나무(정해 둔 나무가 있으면 그 나무, 없으면 합이 정하는 나무). 합이 맞지 않으면 -1 */
export function goalOf(board) {
  const tree = forcedTree(board.birds);
  if (board.target === null || board.target === undefined) return tree;
  return tree === board.target ? tree : -1;
}

/**
 * 판을 푼다.
 * @returns {{possible: boolean, min: number|null, steps: number[][], tree: number, sum: number, total: number, other: number}}
 *   steps 가장 적게 옮기는 한 가지 방법(걸음 둘이 한 번). 안 되는 판이면 빈 목록
 *   tree  모일 나무(0부터). 안 되는 판이면 -1
 *   sum, total  번호의 합과 새의 수(안 되는 판의 까닭으로 보인다)
 *   other 정해 둔 나무가 있는 판에서, 정해 둔 나무는 안 되지만 합으로 모일 수 있는 다른 나무(없으면 -1)
 */
export function solve(board) {
  const { n } = board;
  const total = totalOf(board.birds);
  const sum = sumOf(board.birds);
  const forced = forcedTree(board.birds);
  const tree = goalOf(board);
  const other = board.target !== null && board.target !== undefined && tree === -1 ? forced : -1;
  if (tree === -1) return { possible: false, min: null, steps: [], tree: -1, sum, total, other };
  const table = tableOf(n, total, tree);
  const min = table.get(encode(board.birds));
  const steps = [];
  let birds = board.birds.slice();
  for (let left = min; left > 0; left--) {
    // 하나 더 가까운 모습 가운데 처음 나오는 것으로 간다(늘 같은 길이 나온다)
    const item = nextOf(n, birds).find((next) => table.get(encode(next.birds)) === left - 1);
    steps.push(...item.steps);
    birds = item.birds;
  }
  return { possible: true, min, steps, tree, sum, total, other };
}
