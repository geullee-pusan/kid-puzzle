// 도미노 창문 풀이 프로그램 점검: 창틀의 모양, 두 번 세기(네 변을 더한 수 = 점 모두 + 모서리), 판정과 방법의 수, 안 되는 까닭.
// 판정과 방법의 수는 다른 방법(tests/helpers/brute-dframe.js: 테두리를 걸어 칸을 모으고, 모든 차례와 뒤집음을 늘어놓아 모눈에서 변을 더한다)으로 다시 센다.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  checkBoard,
  copyBoard,
  cornerPlacement,
  cornerRange,
  cornerSlotsOf,
  cornersOf,
  countOf,
  countsOf,
  emptyPlaced,
  equalSum,
  isDone,
  placedOk,
  reasonOf,
  ringOf,
  sidesOf,
  sidesSum,
  slotsOf,
  solve,
  trayPips,
} from '../src/core/dframe.js';
import { createRng, randInt } from '../src/core/rng.js';
import { bruteAll, bruteDone, bruteFourBounds, gridSums, walkBorder } from './helpers/brute-dframe.js';

/** 0~top 점 도미노 모두 */
const dominoes = (top) => {
  const list = [];
  for (let a = 0; a <= top; a++) for (let b = a; b <= top; b++) list.push([a, b]);
  return list;
};
const DOMINOES = dominoes(6);
const pick = (rng, count, top = 6) => {
  const pool = dominoes(top);
  const out = [];
  while (out.length < count) out.push(pool.splice(randInt(rng, 0, pool.length - 1), 1)[0]);
  return out;
};
const board = (n, tray, target = null, goal = 'equal') => ({ n, tray, target, goal, start: null });
/** 풀이 프로그램의 방법의 수를 Map으로 */
const waysOf = (found) => new Map(Object.entries(found.ways).map(([sum, count]) => [Number(sum), count]));

test('창틀의 모양: 테두리 칸, 변, 모서리, 도미노 자리가 걸어서 모은 칸과 같다. 3×3은 바람개비(자리마다 모서리 하나)다', () => {
  for (const n of [3, 4, 5]) {
    assert.deepEqual(ringOf(n), walkBorder(n));
    const ring = ringOf(n);
    const sides = sidesOf(n);
    assert.equal(sides.length, 4);
    for (const side of sides) assert.equal(side.length, n);
    // 모서리 칸은 두 변에, 나머지 칸은 한 변에 들어간다
    ring.forEach((_, at) => {
      const times = sides.filter((side) => side.includes(at)).length;
      assert.equal(times, cornersOf(n).includes(at) ? 2 : 1);
    });
    assert.deepEqual(
      cornersOf(n).map((at) => ring[at]),
      [
        [0, 0],
        [n - 1, 0],
        [n - 1, n - 1],
        [0, n - 1],
      ],
    );
    // 도미노 자리는 테두리 칸을 한 번씩 덮고, 두 칸은 이웃한다
    const covered = slotsOf(n).flat();
    assert.deepEqual([...covered].sort((a, b) => a - b), ring.map((_, at) => at));
    for (const [p, q] of slotsOf(n)) assert.equal(Math.abs(ring[p][0] - ring[q][0]) + Math.abs(ring[p][1] - ring[q][1]), 1);
    assert.equal(slotsOf(n).length, countOf(n));
    // 모서리 칸을 가진 자리는 넷이고, 자리 하나에 모서리는 하나까지다
    const cornerSlots = cornerSlotsOf(n).map((item) => item.slot);
    assert.equal(new Set(cornerSlots).size, 4);
  }
  assert.deepEqual(
    cornerSlotsOf(3).map((item) => item.slot),
    [0, 1, 2, 3],
  );
  assert.deepEqual([countOf(3), countOf(4), countOf(5)], [4, 6, 8]);
});

test('두 번 세기: 아무렇게나 놓아도 네 변을 더한 수는 점 모두에 모서리 네 칸을 더한 수다(모눈에서 다시 센다)', () => {
  const rng = createRng(11);
  for (let round = 0; round < 300; round++) {
    const n = [3, 4, 5][round % 3];
    const k = countOf(n);
    const tray = pick(rng, k + randInt(rng, 0, 2));
    const b = board(n, tray);
    // 몇 자리는 비워 둔다
    const order = tray.map((_, index) => index);
    const placed = emptyPlaced(b).map((_, slot) => {
      if (randInt(rng, 0, 4) === 0) return null;
      return [order.splice(randInt(rng, 0, order.length - 1), 1)[0], randInt(rng, 0, 1)];
    });
    assert.ok(placedOk(b, placed));
    const counts = countsOf(b, placed);
    const grid = gridSums(n, tray, placed);
    assert.equal(counts.all, grid.all);
    assert.equal(counts.corner, grid.corner);
    assert.deepEqual(
      sidesSum(b, placed).map((side) => side.sum),
      grid.sides,
    );
    assert.equal(counts.four, counts.all + counts.corner);
    assert.equal(isDone(b, placed), bruteDone(b, placed));
  }
});

test('3×3 창틀에 0~4점 도미노 네 장(1,365묶음): 변의 합마다 방법의 수가 다른 방법과 같다', () => {
  const pool = dominoes(4);
  let sets = 0;
  for (let a = 0; a < pool.length; a++)
    for (let b = a + 1; b < pool.length; b++)
      for (let c = b + 1; c < pool.length; c++)
        for (let d = c + 1; d < pool.length; d++) {
          const tray = [pool[a], pool[b], pool[c], pool[d]];
          const found = solve(board(3, tray));
          const brute = bruteAll(3, tray);
          assert.deepEqual(waysOf(found), brute.ways, JSON.stringify(tray));
          // 정한 수 없이 안 되는 판의 까닭: 4단의 수가 안 되는 판('mod')은 네 변을 더한 수가 늘 4로 나누어떨어지지 않는 판이다
          if (!found.possible) assert.equal(found.reason === 'mod', !brute.fourMods.has(0), JSON.stringify(tray));
          sets += 1;
        }
  assert.equal(sets, 1365);
});

test('여러 크기의 판(아무렇게나 고른 도미노, 남는 도미노가 있는 판): 판정, 방법의 수, 한 가지 방법이 다른 방법과 같다', () => {
  const rng = createRng(29);
  const cases = [
    [3, 4, 120],
    [3, 5, 60],
    [3, 6, 25],
    [4, 6, 8],
    [4, 7, 2],
  ];
  for (const [n, count, times] of cases) {
    for (let round = 0; round < times; round++) {
      const tray = pick(rng, count);
      const found = solve(board(n, tray));
      const brute = bruteAll(n, tray);
      assert.deepEqual(waysOf(found), brute.ways, `${n}: ${JSON.stringify(tray)}`);
      for (const sum of found.sums) assert.ok(bruteDone(board(n, tray, sum), found.examples[sum]));
      // 가장 큰 합과 가장 작은 합
      const sums = [...brute.ways.keys()].sort((a, b) => a - b);
      assert.equal(solve(board(n, tray, null, 'max')).best, sums.length > 0 ? sums.at(-1) : null);
      assert.equal(solve(board(n, tray, null, 'min')).best, sums.length > 0 ? sums[0] : null);
      // 정한 수가 있으면 그 수로 되는지만 본다
      for (let target = 0; target <= 3 * 6; target += 1 + randInt(rng, 0, 3)) assert.equal(solve(board(n, tray, target)).possible, brute.ways.has(target));
    }
  }
});

test('5×5 창틀에 여덟 장(겹 도미노가 많아 늘어놓기가 짧은 두 판): 판정과 방법의 수가 다른 방법과 같다', () => {
  const trays = [
    [[0, 0], [1, 1], [2, 2], [3, 3], [5, 5], [0, 4], [1, 6], [2, 5]],
    [[0, 0], [1, 1], [2, 2], [3, 3], [4, 4], [5, 5], [1, 6], [0, 3]],
  ];
  for (const tray of trays) assert.deepEqual(waysOf(solve(board(5, tray))), bruteAll(5, tray).ways);
  assert.deepEqual(solve(board(5, trays[0])).sums, [11, 12, 14, 15]);
  assert.deepEqual(solve(board(5, trays[1])).sums, []);
});

test('안 되는 까닭: 정한 수가 너무 크면 over, 너무 작으면 under(모서리 네 칸만 늘어놓아 다시 따진다). 모서리를 맞출 수 있으면 tried다', () => {
  const rng = createRng(5);
  let over = 0;
  let under = 0;
  let tried = 0;
  for (let round = 0; round < 400; round++) {
    const n = [3, 4, 5][round % 3];
    const tray = pick(rng, countOf(n));
    const target = randInt(rng, 2, 18);
    const b = board(n, tray, target);
    const { low, high } = bruteFourBounds(tray);
    const range = cornerRange(b);
    assert.equal(trayPips(b) + range.low, low);
    assert.equal(trayPips(b) + range.high, high);
    const why = reasonOf(b);
    if (4 * target > high) {
      assert.equal(why, 'over');
      over += 1;
    } else if (4 * target < low) {
      assert.equal(why, 'under');
      under += 1;
    } else {
      assert.equal(why, 'tried');
      tried += 1;
    }
    // 큰 쪽(작은 쪽)을 모두 모서리에 놓은 모습은 네 변을 더한 수가 가장 크다(작다)
    for (const high2 of [true, false]) {
      const placed = cornerPlacement(b, high2);
      assert.ok(placedOk(b, placed) && placed.every((item) => item !== null));
      const four = gridSums(n, tray, placed).sides.reduce((sum, side) => sum + side, 0);
      assert.equal(four, high2 ? high : low);
    }
  }
  assert.ok(over > 0 && under > 0 && tried > 0);
});

test('3×3 창틀에 네 장(0~6점 도미노 20,475묶음): 되는 묶음은 1,037개이고, 놓는 방법은 늘 4가지나 8가지(한 창문을 돌린 것)다', () => {
  let possible = 0;
  let two = 0;
  let mod = 0;
  const counts = new Set();
  for (let a = 0; a < 28; a++)
    for (let b = a + 1; b < 28; b++)
      for (let c = b + 1; c < 28; c++)
        for (let d = c + 1; d < 28; d++) {
          const tray = [DOMINOES[a], DOMINOES[b], DOMINOES[c], DOMINOES[d]];
          const found = solve(board(3, tray));
          if (!found.possible) {
            if (found.reason === 'mod') mod += 1;
            continue;
          }
          possible += 1;
          if (found.sums.length === 2) two += 1;
          for (const sum of found.sums) {
            counts.add(found.ways[sum]);
            // 변마다 S이면 4 × S = 점 모두 + 모서리
            const { all, corner } = countsOf(board(3, tray), found.examples[sum]);
            assert.equal(4 * sum, all + corner);
          }
        }
  assert.equal(possible, 1037);
  assert.equal(two, 33);
  assert.equal(mod, 2432);
  assert.deepEqual([...counts].sort((x, y) => x - y), [4, 8]);
});

test('판의 규격', () => {
  const good = board(3, DOMINOES.slice(0, 4));
  assert.equal(checkBoard(good), null);
  assert.equal(checkBoard(copyBoard(good)), null);
  assert.equal(checkBoard({ ...good, n: 6 }), 'size');
  assert.equal(checkBoard({ ...good, tray: DOMINOES.slice(0, 3) }), 'tray');
  assert.equal(checkBoard({ ...good, tray: DOMINOES.slice(0, 7) }), 'tray');
  assert.equal(checkBoard({ ...good, tray: [[0, 0], [0, 1], [1, 0], [2, 2]] }), 'domino');
  assert.equal(checkBoard({ ...good, tray: [[0, 0], [0, 1], [0, 1], [2, 2]] }), 'twice');
  assert.equal(checkBoard({ ...good, goal: 'max', target: 5 }), 'target');
  assert.equal(checkBoard({ ...good, start: [[0, 0], [0, 1], null, null] }), 'start');
  assert.equal(checkBoard({ ...good, start: [[0, 0], [1, 1], null, null] }), null);
  assert.equal(equalSum(good, emptyPlaced(good)), null);
});
