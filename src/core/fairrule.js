// 공평한 규칙 만들기: 판과 풀이. 순수 함수만 둔다.
// 판은 굴리거나 던지거나 돌리는 것(device) 하나와 색 몇 가지다. 나올 수 있는 경우(칸)마다 뽑힐 색을 하나씩 정해 주면 규칙이 된다.
// 칸은 모두 똑같이 잘 나온다. 색마다 받은 칸의 수가 정한 몫대로면(보통은 모두 같게) 공평하다.
//   shares  색마다 받는 몫. 첫째 색(빨강)만 1보다 클 수 있다(두 배, 세 배). 몫을 모두 더한 수가 "몫의 수"다
//   sums    칸 하나하나가 아니라 값(두 주사위의 합, 동전은 앞면의 수)마다 색을 정한다. 같은 값의 칸은 늘 같은 색이다
//   reroll  어떤 칸은 "다시 하기"(AGAIN)로 정할 수 있다. 그 칸이 나오면 다시 굴린다. 남은 칸만 센다
// 공평한지는 늘 칸을 세어서 정한다. 컴퓨터가 1,000번 뽑아 보는 것(experiment)은 보여 주기만 하고 답을 정하지 않는다.
// 던지기는 시드 난수(rng.js)만 쓰고, 주사위는 주사위 미로의 rollDie를 그대로 쓴다(공정한 게임일까와 같다).
import { rollDie } from './maze.js';
import { createRng, randInt, seedFrom } from './rng.js';

/** 칸의 주인: 아직 정하지 않은 칸, 다시 하는 칸. 색은 0부터의 번호다 */
export const NONE = -1;
export const AGAIN = -2;

/** 돌림판의 칸 수 범위 */
export const SPIN_MIN = 3;
export const SPIN_MAX = 10;
/** 색의 수 범위, 첫째 색의 몫의 위 끝 */
export const MIN_COLOURS = 2;
export const MAX_COLOURS = 6;
export const MAX_SHARE = 3;

const range = (from, to) => Array.from({ length: to - from + 1 }, (_, index) => from + index);

/** 던지는 것의 부분: 주사위(1~6), 동전(1 앞면, 0 뒷면), 돌림판(1~n) */
const DIE = { kind: 'die', sides: range(1, 6) };
const COIN = { kind: 'coin', sides: [1, 0] };
const spinOf = (n) => ({ kind: 'spin', sides: range(1, n) });

/** 던지는 것마다 부분들(앞의 것이 표의 가로줄, 뒤의 것이 세로줄) */
export const DEVICES = {
  die: [DIE],
  coin2: [COIN, COIN],
  coin3: [COIN, COIN, COIN],
  coindie: [COIN, DIE],
  dice: [DIE, DIE],
  ...Object.fromEntries(range(SPIN_MIN, SPIN_MAX).map((n) => [`spin${n}`, [spinOf(n)]])),
};
export const DEVICE_IDS = Object.keys(DEVICES);
/** 값(합, 앞면의 수)으로 나눠 줄 수 있는 것 */
export const SUM_DEVICES = ['dice', 'coin2', 'coin3'];

export const isSpin = (device) => device.startsWith('spin');
export const spinCount = (device) => (isSpin(device) ? Number(device.slice(4)) : null);
/** 말할 때의 낱말: 굴리기(주사위), 던지기(동전), 돌리기(돌림판) */
export const verbOf = (device) => (isSpin(device) ? 'spin' : device === 'die' || device === 'dice' ? 'roll' : 'toss');

/** 나올 수 있는 모든 경우(칸). 앞 부분이 바깥 차례다 */
export function outcomesOf(device) {
  let list = [[]];
  for (const part of DEVICES[device]) list = list.flatMap((faces) => part.sides.map((side) => [...faces, side]));
  return list;
}

export const cellCount = (device) => DEVICES[device].reduce((total, part) => total * part.sides.length, 1);

/** 칸의 값: 주사위 둘은 두 눈의 합, 동전은 앞면의 수 */
export function valueOf(device, faces) {
  if (device === 'dice') return faces[0] + faces[1];
  return faces.filter((face) => face === 1).length;
}

export const shareTotal = (shares) => shares.reduce((total, share) => total + share, 0);

/**
 * 색을 정하는 덩어리. 칸마다 나눠 주는 판은 칸 하나가 한 덩어리이고, 값으로 나눠 주는 판은 같은 값의 칸들이 한 덩어리다(값의 차례대로).
 * @returns {Array<{value: number, cells: number[]}>}
 */
export function groupsOf(board) {
  const outcomes = outcomesOf(board.device);
  if (!board.sums) return outcomes.map((_, cell) => ({ value: cell, cells: [cell] }));
  const map = new Map();
  outcomes.forEach((faces, cell) => {
    const value = valueOf(board.device, faces);
    if (!map.has(value)) map.set(value, []);
    map.get(value).push(cell);
  });
  return [...map.entries()].sort((x, y) => x[0] - y[0]).map(([value, cells]) => ({ value, cells }));
}

/** 칸마다 그 칸이 든 덩어리의 번호 */
export function groupOfCells(board) {
  const of = new Array(cellCount(board.device)).fill(0);
  groupsOf(board).forEach((group, index) => {
    for (const cell of group.cells) of[cell] = index;
  });
  return of;
}

// ---- 판 ----

/** 판이 쓸 수 있는 값인가. 쓸 수 없으면 까닭, 쓸 수 있으면 null */
export function checkBoard(board) {
  if (!board || typeof board !== 'object') return 'no-board';
  if (!DEVICE_IDS.includes(board.device)) return 'device';
  const { shares } = board;
  if (!Array.isArray(shares) || shares.length < MIN_COLOURS || shares.length > MAX_COLOURS) return 'colours';
  if (!shares.every((share) => Number.isInteger(share) && share >= 1 && share <= MAX_SHARE)) return 'shares';
  if (shares.slice(1).some((share) => share !== 1)) return 'shares';
  if (typeof board.sums !== 'boolean' || typeof board.reroll !== 'boolean') return 'kind';
  if (board.sums && !SUM_DEVICES.includes(board.device)) return 'sums';
  if (board.sums && board.reroll) return 'sums-reroll';
  return null;
}

export const copyBoard = (board) => ({ device: board.device, shares: board.shares.slice(), sums: board.sums === true, reroll: board.reroll === true });
export const boardKey = (board) => `${board.device}|${board.shares.join(',')}|${board.sums ? 1 : 0}|${board.reroll ? 1 : 0}`;
export const sameBoard = (x, y) => boardKey(x) === boardKey(y);

/** 칸마다의 주인이 이 판에 쓸 수 있는 값인가(값으로 나눠 주는 판은 같은 값의 칸이 같은 주인) */
export function checkOwners(board, owners) {
  const n = cellCount(board.device);
  if (!Array.isArray(owners) || owners.length !== n) return false;
  const k = board.shares.length;
  if (!owners.every((owner) => Number.isInteger(owner) && (owner === NONE || (owner === AGAIN && board.reroll) || (owner >= 0 && owner < k)))) return false;
  if (board.sums) return groupsOf(board).every((group) => group.cells.every((cell) => owners[cell] === owners[group.cells[0]]));
  return true;
}

export const blankOwners = (board) => new Array(cellCount(board.device)).fill(NONE);

/**
 * 한 번 누르거나 그은 것을 놓는다: 칸들(값으로 나눠 주는 판은 그 칸의 덩어리 전체)을 to(색, NONE, AGAIN)로 바꾼다.
 * @returns {number[]} 새 주인 목록
 */
export function applyStroke(board, owners, cells, to) {
  const next = owners.slice();
  const groups = board.sums ? groupsOf(board) : null;
  const of = board.sums ? groupOfCells(board) : null;
  for (const cell of cells) {
    if (!Number.isInteger(cell) || cell < 0 || cell >= next.length) continue;
    for (const target of groups ? groups[of[cell]].cells : [cell]) next[target] = to;
  }
  return next;
}

/** 처음부터 누른 것(steps: [{cells, to}])을 차례로 놓은 모습 */
export function replay(board, steps) {
  let owners = blankOwners(board);
  for (const step of steps) owners = applyStroke(board, owners, step.cells, step.to);
  return owners;
}

/** 색마다 받은 칸의 수, 다시 하는 칸의 수, 아직 정하지 않은 칸의 수 */
export function countsOf(board, owners) {
  const counts = new Array(board.shares.length).fill(0);
  let again = 0;
  let none = 0;
  for (const owner of owners) {
    if (owner === AGAIN) again += 1;
    else if (owner === NONE) none += 1;
    else counts[owner] += 1;
  }
  return { counts, again, none };
}

/** 남은 칸 kept개를 몫대로 나눈 색마다의 칸 수. 남김없이 나뉘지 않거나 한 몫에 한 칸도 안 돌아가면 null */
export function targetsOf(shares, kept) {
  const parts = shareTotal(shares);
  if (kept < parts || kept % parts !== 0) return null;
  return shares.map((share) => (share * kept) / parts);
}

/** 모든 칸을 정했고, 색마다 받은 칸이 몫대로인가(다시 하는 칸은 빼고 센다) */
export function isFair(board, owners) {
  const { counts, again, none } = countsOf(board, owners);
  if (none > 0 || (again > 0 && !board.reroll)) return false;
  const targets = targetsOf(board.shares, owners.length - again);
  return targets !== null && targets.every((target, index) => counts[index] === target);
}

/** 한 칸씩 돌아가며 놓기: total칸을 parts줄에 하나씩 돌아가며 놓으면 꽉 찬 바퀴 수와 남는 칸 */
export const dealOf = (total, parts) => ({ total, parts, rounds: Math.floor(total / parts), left: total % parts });

// ---- 풀이 ----

/**
 * 칸마다 나눠 주는 판의 한 가지 공평한 모습: 맨 뒤의 again칸을 다시 하는 칸으로 두고, 앞에서부터 차례로 색마다 몫만큼 준다.
 * 남은 칸이 몫대로 나뉘지 않으면 null
 */
export function handOut(board, again = 0) {
  const n = cellCount(board.device);
  const targets = targetsOf(board.shares, n - again);
  if (targets === null) return null;
  const owners = new Array(n).fill(AGAIN);
  let at = 0;
  targets.forEach((target, colour) => {
    for (let step = 0; step < target; step++) owners[at++] = colour;
  });
  return owners;
}

/**
 * 값으로 나눠 주는 판: 덩어리를 색마다 정한 칸 수에 꼭 맞게 담는다(큰 덩어리부터, 남은 자리가 같은 색은 한 번만 해 본다).
 * @returns {number[] | null} 덩어리마다의 색
 */
export function packGroups(sizes, targets) {
  const order = sizes.map((size, index) => index).sort((x, y) => sizes[y] - sizes[x] || x - y);
  const room = targets.slice();
  const pick = new Array(sizes.length).fill(NONE);
  function place(at) {
    if (at === order.length) return room.every((value) => value === 0);
    const group = order[at];
    const tried = new Set();
    for (let colour = 0; colour < room.length; colour++) {
      if (room[colour] < sizes[group] || tried.has(`${room[colour]}|${targets[colour]}`)) continue;
      tried.add(`${room[colour]}|${targets[colour]}`);
      room[colour] -= sizes[group];
      pick[group] = colour;
      if (place(at + 1)) return true;
      room[colour] += sizes[group];
      pick[group] = NONE;
    }
    return false;
  }
  return place(0) ? pick : null;
}

/**
 * 판의 풀이.
 *   possible  공평하게 나눌 수 있는가(다시 하기를 쓰는 판은 다시 하는 칸을 써서)
 *   total     칸의 수, parts 몫의 수
 *   reason    안 되는 까닭: { kind: 'few' }(칸이 몫의 수보다 적다) | { kind: 'divide', left }(돌아가며 놓으면 남는 칸)
 *             | { kind: 'big', value, size, share }(한 값의 칸이 한 색의 몫보다 많다) | { kind: 'pack' }(모두 따져 봐야 아는 것. 사다리에는 내지 않는다)
 *   fewest    다시 하기를 쓰는 판에서 가장 적게 다시 하는 칸의 수(다른 판은 0, 안 되면 null)
 *   owners    한 가지 공평한 모습(칸마다의 주인). 안 되면 null
 */
export function solve(board) {
  const total = cellCount(board.device);
  const parts = shareTotal(board.shares);
  const base = { total, parts };
  if (total < parts) return { ...base, possible: false, reason: { kind: 'few' }, fewest: null, owners: null };
  if (board.reroll) {
    const fewest = total % parts;
    return { ...base, possible: true, reason: null, fewest, owners: handOut(board, fewest) };
  }
  if (total % parts !== 0) return { ...base, possible: false, reason: { kind: 'divide', left: total % parts }, fewest: null, owners: null };
  if (!board.sums) return { ...base, possible: true, reason: null, fewest: 0, owners: handOut(board) };
  const groups = groupsOf(board);
  const targets = targetsOf(board.shares, total);
  const pick = packGroups(
    groups.map((group) => group.cells.length),
    targets,
  );
  if (pick !== null) {
    const owners = new Array(total).fill(NONE);
    groups.forEach((group, index) => {
      for (const cell of group.cells) owners[cell] = pick[index];
    });
    return { ...base, possible: true, reason: null, fewest: 0, owners };
  }
  const most = Math.max(...targets);
  const big = groups.filter((group) => group.cells.length > most).sort((x, y) => y.cells.length - x.cells.length)[0];
  const reason = big ? { kind: 'big', value: big.value, size: big.cells.length, share: most } : { kind: 'pack' };
  return { ...base, possible: false, reason, fewest: null, owners: null };
}

// ---- 컴퓨터가 많이 뽑아 보기 ----

/** 컴퓨터가 한 번에 뽑는 수 */
export const MANY = 1000;
/** 더 뽑게 하는 수의 위 끝(누를 때마다 1,000번) */
export const MAX_MANY = 10;

/** 한 번 굴리거나 던지거나 돌려서 나온 칸의 번호 */
export function throwCell(device, rng) {
  let cell = 0;
  for (const part of DEVICES[device]) {
    const face = part.kind === 'die' ? rollDie(rng) : part.kind === 'coin' ? randInt(rng, 0, 1) : randInt(rng, 1, part.sides.length);
    cell = cell * part.sides.length + part.sides.indexOf(face);
  }
  return cell;
}

/** 모든 칸을 정했고, 다시 하지 않는 칸이 하나라도 있어서 뽑아 볼 수 있는가 */
export const canExperiment = (owners) => owners.every((owner) => owner !== NONE) && owners.some((owner) => owner >= 0);

/**
 * 컴퓨터가 n번 뽑는다. 다시 하는 칸이 나오면 다시 굴린다(그 수를 센다). 같은 (판, 주인, n, 시드)는 늘 같은 결과다.
 * @returns {{counts: number[], again: number, total: number} | null} 뽑아 볼 수 없으면 null
 */
export function experiment(board, owners, n, seed) {
  if (!canExperiment(owners)) return null;
  const rng = createRng(seed);
  const counts = new Array(board.shares.length).fill(0);
  let again = 0;
  for (let pick = 0; pick < n; pick++) {
    for (;;) {
      const owner = owners[throwCell(board.device, rng)];
      if (owner === AGAIN) {
        again += 1;
        continue;
      }
      counts[owner] += 1;
      break;
    }
  }
  return { counts, again, total: n };
}

/** 컴퓨터에게 뽑게 한 시드: 판과 지금 주인과 누른 차례로 만든다 */
export const manySeed = (board, owners, press) => seedFrom('fairrule-many', boardKey(board), owners.join(','), press);

/** presses번(번마다 1,000번) 뽑게 한 결과를 모두 더한 것 */
export function manyTally(board, owners, presses) {
  const sum = { counts: new Array(board.shares.length).fill(0), again: 0, total: 0 };
  for (let press = 0; press < presses; press++) {
    const result = experiment(board, owners, MANY, manySeed(board, owners, press));
    if (result === null) return null;
    result.counts.forEach((value, index) => {
      sum.counts[index] += value;
    });
    sum.again += result.again;
    sum.total += result.total;
  }
  return sum;
}
