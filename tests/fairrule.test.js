// 공평한 규칙 만들기의 풀이 프로그램(src/core/fairrule.js): 칸, 덩어리, 공평한지, 되는지와 가장 적게 다시 하는 칸, 뽑아 보기.
// 풀이 프로그램이 말하는 것은 tests/helpers/brute-fairrule.js의 다른 방법(정의대로 찾기, 모두 해 보기, 앞에서부터 쌓기, 따로 만든 난수)으로 다시 따진다.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  AGAIN,
  DEVICE_IDS,
  MANY,
  NONE,
  SUM_DEVICES,
  applyStroke,
  canExperiment,
  cellCount,
  checkBoard,
  checkOwners,
  countsOf,
  dealOf,
  experiment,
  groupsOf,
  handOut,
  isFair,
  manySeed,
  manyTally,
  outcomesOf,
  replay,
  solve,
  targetsOf,
  valueOf,
  verbOf,
} from '../src/core/fairrule.js';
import { bruteAll, bruteCells, bruteExperiment, bruteOutcomes, brutePack, bruteValue } from './helpers/brute-fairrule.js';

const board = (device, k, { m = 1, sums = false, reroll = false } = {}) => ({ device, shares: [m, ...new Array(k - 1).fill(1)], sums, reroll });

test('칸: 던지는 것마다 칸을 새로 늘어놓은 것과 같고, 값(합, 앞면의 수)도 같다', () => {
  assert.deepEqual(DEVICE_IDS, ['die', 'coin2', 'coin3', 'coindie', 'dice', 'spin3', 'spin4', 'spin5', 'spin6', 'spin7', 'spin8', 'spin9', 'spin10']);
  const sizes = { die: 6, coin2: 4, coin3: 8, coindie: 12, dice: 36 };
  for (const device of DEVICE_IDS) {
    assert.deepEqual(outcomesOf(device), bruteOutcomes(device), device);
    assert.equal(cellCount(device), sizes[device] ?? Number(device.slice(4)), device);
    assert.equal(new Set(outcomesOf(device).map((faces) => faces.join(','))).size, cellCount(device), device);
  }
  for (const device of SUM_DEVICES) {
    const groups = groupsOf(board(device, 2, { sums: true }));
    assert.equal(groups.flatMap((group) => group.cells).length, cellCount(device));
    for (const group of groups) for (const cell of group.cells) assert.equal(bruteValue(device, outcomesOf(device)[cell]), group.value);
    for (const [cell, faces] of outcomesOf(device).entries()) assert.equal(valueOf(device, faces), bruteValue(device, bruteOutcomes(device)[cell]));
  }
  // 두 눈의 합은 2부터 12까지 1, 2, 3, 4, 5, 6, 5, 4, 3, 2, 1칸이다
  assert.deepEqual(groupsOf(board('dice', 2, { sums: true })).map((group) => group.cells.length), [1, 2, 3, 4, 5, 6, 5, 4, 3, 2, 1]);
  assert.deepEqual(groupsOf(board('coin3', 2, { sums: true })).map((group) => [group.value, group.cells.length]), [[0, 1], [1, 3], [2, 3], [3, 1]]);
  assert.deepEqual(['die', 'dice', 'coin2', 'coin3', 'coindie', 'spin7'].map(verbOf), ['roll', 'roll', 'toss', 'toss', 'toss', 'spin']);
});

test('판의 규격: 색은 2~6가지, 빨강만 1~3배, 값으로 나눠 주기는 주사위 둘과 동전만, 다시 하기와 함께 쓰지 않는다', () => {
  assert.equal(checkBoard(board('die', 4)), null);
  assert.equal(checkBoard(board('die', 1)), 'colours');
  assert.equal(checkBoard(board('die', 7)), 'colours');
  assert.equal(checkBoard(board('die', 3, { m: 4 })), 'shares');
  assert.equal(checkBoard({ device: 'die', shares: [1, 2], sums: false, reroll: false }), 'shares');
  assert.equal(checkBoard(board('die', 2, { sums: true })), 'sums');
  assert.equal(checkBoard(board('dice', 2, { sums: true, reroll: true })), 'sums-reroll');
  assert.equal(checkBoard({ device: 'spin11', shares: [1, 1], sums: false, reroll: false }), 'device');
  assert.equal(checkBoard(null), 'no-board');
});

test('칸마다 나눠 주는 판: 되는지와 가장 적게 다시 하는 칸은 정의대로 찾은 것과 같고, 작은 판은 모든 경우를 해 본 것과도 같다', () => {
  let checked = 0;
  for (const device of DEVICE_IDS) {
    for (let k = 2; k <= 6; k++) {
      for (const m of [1, 2, 3]) {
        for (const reroll of [false, true]) {
          const b = board(device, k, { m, reroll });
          const found = solve(b);
          const brute = bruteCells(cellCount(device), b.shares, reroll);
          const where = JSON.stringify(b);
          assert.equal(found.possible, brute.possible, where);
          if (reroll) assert.equal(found.fewest, brute.fewest, where);
          if (found.possible) {
            assert.ok(isFair(b, found.owners), where);
            assert.equal(countsOf(b, found.owners).again, found.fewest, where);
          } else assert.ok(['few', 'divide'].includes(found.reason.kind), where);
          if (found.reason?.kind === 'divide') assert.equal(found.reason.left, dealOf(found.total, found.parts).left, where);
          checked += 1;
        }
      }
    }
  }
  assert.equal(checked, 13 * 5 * 3 * 2);
  // 칸이 여덟 개까지인 판은 칸마다 색을 정하는 모든 경우를 하나하나 해 본다
  for (const device of ['die', 'coin2', 'spin5']) {
    for (let k = 2; k <= 4; k++) {
      for (const reroll of [false, true]) {
        const b = board(device, k, { reroll });
        const all = bruteAll(cellCount(device), b.shares, reroll);
        assert.equal(solve(b).possible, all.possible, JSON.stringify(b));
        if (reroll) assert.equal(solve(b).fewest, all.fewest, JSON.stringify(b));
      }
    }
  }
  const coins = bruteAll(8, [1, 1, 1], true);
  assert.deepEqual([coins.possible, coins.fewest], [true, 2]);
  assert.deepEqual([solve(board('die', 3, { m: 2 })).possible, bruteAll(6, [2, 1, 1], false).possible], [false, false]);
  assert.deepEqual([solve(board('die', 2, { m: 2 })).possible, bruteAll(6, [2, 1], false).possible], [true, true]);
});

test('값으로 나눠 주는 판: 되는지는 덩어리를 앞에서부터 쌓아 본 것과 같고, 안 되는 까닭은 남는 칸이거나 몫보다 큰 덩어리다', () => {
  const kinds = new Set();
  const packs = [];
  for (const device of SUM_DEVICES) {
    for (let k = 2; k <= 6; k++) {
      for (const m of [1, 2, 3]) {
        const b = board(device, k, { m, sums: true });
        const found = solve(b);
        const total = cellCount(device);
        const targets = targetsOf(b.shares, total);
        const sizes = groupsOf(b).map((group) => group.cells.length);
        const brute = targets !== null && brutePack(sizes, targets);
        assert.equal(found.possible, brute, JSON.stringify(b));
        if (found.possible) {
          assert.ok(isFair(b, found.owners));
          assert.ok(checkOwners(b, found.owners));
        } else {
          kinds.add(found.reason.kind);
          // 모두 따져 봐야만 아는 판은 빨강의 몫이 다른 판에만 있다(사다리와 직접 만들기에는 값으로 나눠 주는 판의 몫이 다른 판이 없다)
          if (found.reason.kind === 'pack') packs.push(`${device}:${b.shares.join(',')}`);
          if (found.reason.kind === 'big') assert.ok(found.reason.size > Math.max(...targets));
        }
      }
    }
  }
  assert.deepEqual([...kinds].sort(), ['big', 'divide', 'few', 'pack']);
  assert.deepEqual(packs, ['coin3:2,1,1', 'coin3:3,1,1,1,1,1']);
  // 동전 셋의 앞면 수를 네 색에: 8칸은 2칸씩 남김없이 돌아가지만 앞면이 1개인 칸이 3칸이다
  assert.deepEqual(solve(board('coin3', 4, { sums: true })).reason, { kind: 'big', value: 1, size: 3, share: 2 });
  assert.deepEqual(solve(board('coin2', 4, { sums: true })).reason, { kind: 'big', value: 1, size: 2, share: 1 });
  assert.deepEqual(solve(board('dice', 5, { sums: true })).reason, { kind: 'divide', left: 1 });
  // 두 주사위의 합은 두, 세, 네, 여섯 색에 나눌 수 있다
  for (const k of [2, 3, 4, 6]) assert.ok(solve(board('dice', k, { sums: true })).possible, String(k));
});

test('나눠 주기: 한 번에 그은 칸이 한 걸음이고, 값으로 나눠 주는 판은 같은 값의 칸이 모두 바뀐다. 정하지 않은 칸이 있거나 몫이 어긋나면 공평하지 않다', () => {
  const b = board('die', 3);
  let owners = applyStroke(b, new Array(6).fill(NONE), [0, 1], 0);
  owners = applyStroke(b, owners, [2, 3], 1);
  assert.deepEqual(countsOf(b, owners), { counts: [2, 2, 0], again: 0, none: 2 });
  assert.equal(isFair(b, owners), false);
  owners = applyStroke(b, owners, [4, 5], 2);
  assert.ok(isFair(b, owners));
  assert.deepEqual(replay(b, [{ cells: [0, 1], to: 0 }, { cells: [2, 3], to: 1 }, { cells: [4, 5], to: 2 }]), owners);
  assert.deepEqual(replay(b, [{ cells: [0, 1], to: 0 }, { cells: [1], to: NONE }]), [0, NONE, NONE, NONE, NONE, NONE]);
  // 다시 하는 칸은 다시 하기를 쓰는 판에서만 센다
  const four = board('die', 4, { reroll: true });
  assert.ok(isFair(four, [0, 1, 2, 3, AGAIN, AGAIN]));
  assert.equal(isFair({ ...four, reroll: false }, [0, 1, 2, 3, AGAIN, AGAIN]), false);
  assert.equal(isFair(four, [AGAIN, AGAIN, AGAIN, AGAIN, AGAIN, AGAIN]), false);
  assert.equal(checkOwners({ ...four, reroll: false }, [0, 1, 2, 3, AGAIN, AGAIN]), false);
  // 값으로 나눠 주는 판: 합이 7인 칸 하나를 누르면 여섯 칸이 모두 바뀐다
  const sums = board('dice', 2, { sums: true });
  const seven = applyStroke(sums, new Array(36).fill(NONE), [5], 0);
  assert.equal(seven.filter((owner) => owner === 0).length, 6);
  assert.ok(checkOwners(sums, seven));
  assert.equal(checkOwners(sums, Object.assign(new Array(36).fill(NONE), { 1: 1 })), false);
  // 칸마다 나눠 준 한 가지 모습: 맨 뒤의 칸을 다시 하는 칸으로 둔다
  assert.deepEqual(handOut(four, 2), [0, 1, 2, 3, AGAIN, AGAIN]);
  assert.equal(handOut(board('die', 4), 0), null);
  assert.deepEqual(dealOf(6, 4), { total: 6, parts: 4, rounds: 1, left: 2 });
  assert.deepEqual(dealOf(36, 4), { total: 36, parts: 4, rounds: 9, left: 0 });
});

test('뽑아 보기: 따로 만든 난수로 같은 차례로 굴린 것과 꼭 같고, 공평한 규칙은 1,000번에 색마다 고르게 나온다(다시 한 수도 칸 수에 맞는다)', () => {
  const cases = [
    [board('die', 4, { reroll: true }), [0, 1, 2, 3, AGAIN, AGAIN]],
    [board('coin3', 2), [0, 1, 0, 1, 0, 1, 0, 1]],
    [board('spin7', 3, { reroll: true }), [0, 1, 2, 0, 1, 2, AGAIN]],
    [board('coindie', 3), handOut(board('coindie', 3))],
    [board('dice', 5, { reroll: true }), handOut(board('dice', 5, { reroll: true }), 1)],
  ];
  for (const [b, owners] of cases) {
    for (const seed of [1, 3, 99]) {
      const found = experiment(b, owners, MANY, seed);
      const brute = bruteExperiment(b.device, owners, b.shares.length, MANY, seed);
      assert.deepEqual(found.counts, brute.counts, JSON.stringify(b));
      assert.equal(found.again, brute.again);
      assert.equal(found.total, MANY);
    }
    const tally = manyTally(b, owners, 3);
    const kept = owners.filter((owner) => owner !== AGAIN).length;
    const again = owners.length - kept;
    for (const value of tally.counts) assert.ok(Math.abs(value - tally.total / b.shares.length) < 120, `${JSON.stringify(b)}: ${value}`);
    assert.ok(Math.abs(tally.again - (tally.total * again) / kept) < 150, `${JSON.stringify(b)}: ${tally.again}`);
  }
  // 정하지 않은 칸이 있거나 모두 다시 하는 칸이면 뽑아 볼 수 없다
  assert.equal(canExperiment([0, NONE]), false);
  assert.equal(canExperiment([AGAIN, AGAIN]), false);
  assert.equal(experiment(board('die', 2), [0, 1, 0, 1, 0, NONE], 10, 1), null);
  // 시드는 규칙마다, 누른 차례마다 다르다
  assert.notEqual(manySeed(board('die', 2), [0, 0, 0, 1, 1, 1], 0), manySeed(board('die', 2), [0, 0, 1, 0, 1, 1], 0));
  assert.notEqual(manySeed(board('die', 2), [0, 0, 0, 1, 1, 1], 0), manySeed(board('die', 2), [0, 0, 0, 1, 1, 1], 1));
});
