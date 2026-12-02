// 끊긴 내기 나누기의 판과 풀이 점검. 경우의 수는 세 길(이긴 판 수마다 곱해 더하기, 한 판씩 따라가는 되부름, 면의 줄을 모두 늘어놓기)로 구해 견주고,
// 컴퓨터가 해 본 수는 같은 시드 난수로 다른 코드가 다시 해 본다.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  MANY,
  byWinsOf,
  casesOf,
  checkBoard,
  choose,
  copyBoard,
  endPaths,
  fairOf,
  gridOf,
  layOf,
  manyOf,
  manySeed,
  near,
  nearestOf,
  needsOf,
  pathTally,
  pickSeed,
  restOf,
  rowsOf,
  sameBoard,
  solve,
  tableOf,
  tally,
  waysByStep,
  waysOf,
} from '../src/core/stake.js';
import { bruteTally, bruteWays, bruteWaysByPaths } from './helpers/brute-stake.js';

const coin = (goal, a, b, prize = 12) => ({ kind: 'made', goal, a, b, prize, sides: 2, mine: 1, seed: 7 });
const die = (goal, a, b, mine = 4, prize = 18) => ({ kind: 'made', goal, a, b, prize, sides: 6, mine, seed: 7 });

/** 먼저 이기는 판 수가 goal 이하인 모든 자리 */
function allSpots(maxGoal, make) {
  const out = [];
  for (let goal = 2; goal <= maxGoal; goal++) for (let a = 0; a < goal; a++) for (let b = 0; b < goal; b++) out.push(make(goal, a, b));
  return out;
}

test('경우의 수: 곱해 더하기, 한 판씩 따라가기, 면의 줄을 모두 늘어놓기, 멈추는 길로 세기가 모두 같다', () => {
  const boards = [...allSpots(6, (g, a, b) => coin(g, a, b)), ...allSpots(3, (g, a, b) => die(g, a, b, 4)), ...allSpots(3, (g, a, b) => die(g, a, b, 2))];
  for (const board of boards) {
    const ways = waysOf(board);
    assert.deepEqual(waysByStep(board), ways, JSON.stringify(board));
    assert.deepEqual(bruteWays(board), ways, JSON.stringify(board));
    assert.equal(bruteWaysByPaths(board), ways.first, JSON.stringify(board));
    assert.equal(ways.cases, casesOf(board));
    assert.equal(ways.first + ways.second, ways.cases);
  }
  // 긴 판은 늘어놓지 않고 두 셈만 견준다(먼저 7판, 주사위)
  for (const board of [...allSpots(7, (g, a, b) => coin(g, a, b)), ...allSpots(7, (g, a, b) => die(g, a, b, 4))]) {
    assert.deepEqual(waysByStep(board), waysOf(board), JSON.stringify(board));
    assert.equal(bruteWaysByPaths(board), waysOf(board).first, JSON.stringify(board));
  }
  assert.equal(choose(6, 3), 20);
  assert.equal(choose(4, 5), 0);
});

test('잘 알려진 자리: 먼저 7판 이기기의 6 대 4는 8가지 가운데 7가지, 1 대 0(먼저 2판)은 4가지 가운데 3가지', () => {
  assert.deepEqual(waysOf(coin(7, 6, 4)), { first: 7, second: 1, cases: 8 });
  assert.deepEqual(waysOf(coin(2, 1, 0)), { first: 3, second: 1, cases: 4 });
  assert.deepEqual(needsOf(coin(7, 6, 4)), { first: 1, second: 3 });
  assert.equal(restOf(coin(7, 6, 4)), 3);
  // 같은 판 수가 남으면 같은 경우의 수다: 먼저 7판의 6 대 4와 먼저 4판의 3 대 1
  assert.deepEqual(waysOf(coin(7, 6, 4)), waysOf(coin(4, 3, 1)));
  // 같은 자리면 반반이다
  for (let goal = 2; goal <= 7; goal++) for (let a = 0; a < goal; a++) assert.equal(2 * waysOf(coin(goal, a, a)).first, waysOf(coin(goal, a, a)).cases);
  // 주사위 1~4면 가온: 가온 1판, 나래 2판 남으면 36가지 가운데 32가지, 반대면 16가지
  assert.deepEqual(waysOf(die(2, 1, 0)), { first: 32, second: 4, cases: 36 });
  assert.deepEqual(waysOf(die(2, 0, 1)), { first: 16, second: 20, cases: 36 });
});

test('경우의 수대로 나누기: 꼭 맞게 나누어지는 가장 적은 사탕 수, 가장 가깝게 나누기', () => {
  assert.deepEqual(fairOf(coin(2, 1, 0, 12)), { first: 9, second: 3, whole: true, unit: 4, unitFirst: 3 });
  assert.deepEqual(fairOf(coin(7, 6, 4, 24)), { first: 21, second: 3, whole: true, unit: 8, unitFirst: 7 });
  assert.equal(fairOf(coin(7, 6, 4, 12)).whole, false);
  // 12 × 7 ÷ 8 = 10과 반: 10개 반과 1개 반
  assert.deepEqual(nearestOf(coin(7, 6, 4, 12)), { first: 10, second: 1, tie: true });
  assert.deepEqual(nearestOf(coin(7, 6, 4, 13)), { first: 11, second: 2, tie: false });
  // 3/4의 사탕 2개는 1개 반과 반 개: 꼭 반 개가 남는다
  assert.deepEqual(nearestOf(coin(2, 1, 0, 2)), { first: 1, second: 0, tie: true });
  assert.deepEqual(fairOf(die(2, 1, 0, 4, 18)), { first: 16, second: 2, whole: true, unit: 9, unitFirst: 8 });
  // 모든 자리와 사탕 수: 꼭 맞으면 사탕 × 경우 ÷ 모든 경우, 아니면 가장 가까운 것
  for (const board of allSpots(5, (g, a, b) => coin(g, a, b))) {
    const { first, cases } = waysOf(board);
    for (let prize = 2; prize <= 36; prize++) {
      const item = { ...board, prize };
      const fair = fairOf(item);
      assert.equal(fair.whole, (prize * first) % cases === 0);
      if (fair.whole) assert.equal(fair.first * cases, prize * first);
      else {
        const nearest = nearestOf(item);
        const twice = (2 * prize * first) / cases;
        if (nearest.tie) assert.equal(2 * nearest.first + 1, twice);
        else assert.ok(Math.abs(nearest.first * cases - prize * first) * 2 < cases, JSON.stringify(item));
      }
      assert.equal(prize % fair.unit === 0, fair.whole);
    }
  }
  // 이긴 판 수대로
  assert.deepEqual(byWinsOf(coin(3, 2, 1, 12)), { first: 8, second: 4, whole: true });
  assert.equal(byWinsOf(coin(3, 0, 0, 12)), null);
});

test('늘어놓기: 동전의 줄, 주사위의 칸, 이긴 판 수마다 센 표가 경우의 수와 맞다', () => {
  for (const board of allSpots(5, (g, a, b) => coin(g, a, b)).filter((item) => layOf(item) === 'rows')) {
    const rows = rowsOf(board);
    assert.equal(rows.length, casesOf(board));
    assert.equal(rows.filter((row) => row.winner === 0).length, waysOf(board).first);
    // 줄은 모두 다르고, 먼저 닿은 자리 뒤의 판은 마저 던진 판이다
    assert.equal(new Set(rows.map((row) => row.wins.join(''))).size, rows.length);
    for (const row of rows) assert.ok(row.endAt <= restOf(board) - 1);
  }
  for (const board of [die(2, 1, 0), die(2, 0, 1), die(2, 1, 1, 2), die(3, 2, 2)]) {
    assert.equal(layOf(board), 'grid');
    const cells = gridOf(board);
    assert.equal(cells.length, casesOf(board));
    assert.equal(cells.filter((cell) => cell.winner === 0).length, waysOf(board).first);
  }
  for (const board of [coin(5, 2, 1), coin(7, 0, 0), die(3, 1, 1), die(5, 0, 0, 2)]) {
    assert.equal(layOf(board), 'table');
    const rows = tableOf(board);
    assert.equal(rows.reduce((sum, row) => sum + row.count, 0), casesOf(board));
    assert.equal(rows.filter((row) => row.winner === 0).reduce((sum, row) => sum + row.count, 0), waysOf(board).first);
  }
  // 먼저 5판 이기기의 2 대 1: 남은 6판에서 이긴 판 수마다 1, 6, 15, 20, 15, 6, 1가지
  assert.deepEqual(tableOf(coin(5, 2, 1)).map((row) => row.count), [1, 6, 15, 20, 15, 6, 1]);
  // 끝나는 길: 가온, 나래 가온, 나래 나래
  assert.deepEqual(endPaths(coin(3, 2, 1)).map((item) => item.path.join('')), ['0', '10', '11']);
  assert.deepEqual(endPaths(coin(3, 2, 1)).map((item) => item.winner), [0, 0, 1]);
});

test('실험: 같은 시드는 같은 결과이고, 다른 코드로 다시 해 본 것과 같다. 끝난 길마다 센 것도 같다', () => {
  for (const board of [coin(2, 1, 0), coin(7, 6, 4), coin(5, 2, 1), die(2, 1, 0), die(3, 2, 1, 2)]) {
    for (const seed of [1, 2, 99]) {
      const mine = tally(board, MANY, seed);
      const other = bruteTally(board, MANY, seed);
      assert.equal(mine.first, other.first);
      assert.equal(mine.second, other.second);
      assert.deepEqual(mine, tally(board, MANY, seed));
      assert.deepEqual(new Map([...pathTally(board, MANY, seed)].sort()), new Map([...other.paths].sort()));
    }
  }
  // 누를 때마다 1,000번씩 더한다
  const board = { ...coin(3, 2, 1), seed: 5 };
  const three = manyOf(board, 3);
  assert.equal(three.rounds, 3000);
  const parts = [0, 1, 2].map((press) => tally(board, MANY, manySeed(board, press)));
  assert.equal(three.first, parts.reduce((sum, item) => sum + item.first, 0));
  assert.equal(manySeed(board, 0), 5);
});

test('시드 고르기: 첫 1,000번이 셈에 가까운(1,000번에 15보다 적게 차이 나는) 시드를 고른다', () => {
  for (const board of [coin(2, 1, 0), coin(7, 6, 4, 24), die(2, 0, 1)]) {
    const seed = pickSeed(board, 'test');
    assert.ok(near({ ...board, seed }));
    const ways = waysOf(board);
    const { first } = bruteTally(board, MANY, seed);
    assert.ok(Math.abs(first - (MANY * ways.first) / ways.cases) < 15);
  }
});

test('판 점검: 범위 밖의 값과 맞지 않는 종류를 막는다', () => {
  assert.equal(checkBoard(coin(3, 2, 1)), null);
  assert.equal(checkBoard({ ...coin(3, 2, 1), kind: 'wins' }), null);
  assert.equal(checkBoard({ ...coin(3, 0, 0), kind: 'wins' }), 'wins');
  assert.equal(checkBoard({ ...coin(3, 3, 1) }), 'wins');
  assert.equal(checkBoard({ ...coin(8, 2, 1) }), 'goal');
  assert.equal(checkBoard({ ...coin(3, 2, 1), prize: 37 }), 'prize');
  assert.equal(checkBoard({ ...coin(3, 2, 1), mine: 2 }), 'chance');
  assert.equal(checkBoard({ ...die(3, 2, 1), mine: 3 }), 'chance');
  assert.equal(checkBoard({ ...die(3, 2, 1), kind: 'few' }), 'chance');
  assert.equal(checkBoard({ ...coin(3, 2, 1), kind: 'die' }), 'chance');
  assert.equal(checkBoard({ ...coin(3, 2, 1), seed: 1.5 }), 'seed');
  assert.equal(checkBoard(null), 'no-board');
  assert.ok(sameBoard(coin(3, 2, 1), copyBoard(coin(3, 2, 1))));
  assert.deepEqual(solve(coin(3, 2, 1)), { possible: true, kind: 'made', cases: 4, first: 3, second: 1, fairFirst: 9, fairSecond: 3, whole: true, unit: 4 });
});
