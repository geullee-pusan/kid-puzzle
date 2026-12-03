// 두 단추 승강기의 판과 풀이 점검: 누르기 규칙, 갈 수 있는 층과 가장 적은 횟수(다른 방법으로 다시 푼 것과 견준다),
// 못 가는 까닭(함께 나누는 수, 멈추는 층), 칠한 층 견주기.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { MAX_FLOORS, MAX_STEP, boardKey, chainOf, checkBoard, copyBoard, divisorOf, explore, movesAt, paintCheck, pressOf, replay, rowOf, solve, stuckAt, whyNot } from '../src/core/lift.js';
import { bruteFewest, bruteStuck, walk } from './helpers/brute-lift.js';

const paint = (floors, up, down, start = 1) => ({ floors, up, down, start, task: 'paint', goal: null, fewest: false });
const go = (floors, up, down, goal, start = 1, fewest = false) => ({ floors, up, down, start, task: 'go', goal, fewest });
/** 두 수를 모두 나누는 가장 큰 수(풀이 프로그램과 따로 센다: 작은 수부터 거꾸로 나누어 본다) */
const common = (a, b) => {
  for (let d = Math.min(a, b); d >= 1; d--) if (a % d === 0 && b % d === 0) return d;
  return 1;
};

test('누르기: 정한 층 수만큼 움직이고, 맨 위층보다 높아지거나 1층보다 낮아지면 움직이지 않는다', () => {
  const board = paint(9, 3, 2);
  assert.equal(pressOf(board, 1, 'u'), 4);
  assert.equal(pressOf(board, 4, 'd'), 2);
  assert.equal(pressOf(board, 7, 'u'), null);
  assert.equal(pressOf(board, 9, 'u'), null);
  assert.equal(pressOf(board, 6, 'u'), 9);
  assert.equal(pressOf(board, 2, 'd'), null);
  assert.equal(pressOf(board, 3, 'd'), 1);
  assert.equal(pressOf(board, 3, 'x'), null);
  assert.deepEqual(movesAt(board, 1), ['u']);
  assert.deepEqual(movesAt(board, 5), ['u', 'd']);
  assert.deepEqual(replay(board, ['u', 'u', 'd']), { ok: true, floor: 5, path: [1, 4, 7, 5] });
  assert.equal(replay(board, ['d']).ok, false);
  // 6층 건물에 5층과 3층: 3층에서는 두 단추 모두 움직이지 않는다
  const low = paint(6, 5, 3);
  assert.equal(stuckAt(low, 3), true);
  assert.equal(stuckAt(low, 1), false);
  assert.deepEqual(chainOf(low), [1, 6, 3]);
});

test('판의 규격: 층 수 2~20, 두 수 1~9, 처음 층은 건물 안, 가기 판은 처음 층과 다른 층으로', () => {
  assert.equal(checkBoard(go(9, 3, 2, 5)), null);
  assert.equal(checkBoard(paint(20, 9, 9, 20)), null);
  assert.equal(checkBoard(paint(1, 1, 1)), 'floors');
  assert.equal(checkBoard(paint(MAX_FLOORS + 1, 1, 1)), 'floors');
  assert.equal(checkBoard(paint(9, 0, 2)), 'steps');
  assert.equal(checkBoard(paint(9, 3, MAX_STEP + 1)), 'steps');
  assert.equal(checkBoard(paint(9, 3, 2, 10)), 'start');
  assert.equal(checkBoard(go(9, 3, 2, 1)), 'goal');
  assert.equal(checkBoard(go(9, 3, 2, 10)), 'goal');
  assert.equal(checkBoard({ ...paint(9, 3, 2), goal: 4 }), 'goal');
  assert.equal(checkBoard({ ...paint(9, 3, 2), fewest: true }), 'fewest');
  assert.equal(checkBoard({ ...paint(9, 3, 2), task: 'jump' }), 'task');
  assert.equal(checkBoard(null), 'no-board');
  const board = go(9, 3, 2, 5, 1, true);
  assert.deepEqual(copyBoard(board), board);
  assert.notEqual(boardKey(board), boardKey(go(9, 3, 2, 5)));
});

test('갈 수 있는 층과 가장 적은 횟수: 2~14층, 두 수 1~9, 모든 처음 층에서 다른 방법으로 다시 푼 것과 같다', () => {
  let boards = 0;
  for (let floors = 2; floors <= 14; floors++) {
    for (let up = 1; up <= 9; up++) for (let down = 1; down <= 9; down++) for (let start = 1; start <= floors; start++) {
      const board = paint(floors, up, down, start);
      const found = explore(board);
      const brute = bruteFewest(board);
      assert.deepEqual(found.reach, brute.reach, boardKey(board));
      for (let floor = 1; floor <= floors; floor++) assert.equal(found.fewest[floor], brute.fewest.get(floor) ?? null, `${boardKey(board)} ${floor}층`);
      // 가장 적게 누르는 차례는 실제로 그 층에 그 횟수만에 간다
      for (const floor of found.reach) {
        const path = walk(board, found.via[floor].split(''));
        assert.ok(path, boardKey(board));
        assert.equal(path.at(-1), floor);
        assert.equal(path.length - 1, found.fewest[floor]);
      }
      boards += 1;
    }
  }
  assert.equal(boards, 13 * 81 * 8);
});

test('가기 판과 칠하기 판의 풀이: 갈 수 있는가, 가장 적은 횟수, 못 가는 까닭', () => {
  const first = solve(go(9, 3, 2, 5));
  assert.equal(first.possible, true);
  assert.equal(first.min, 3);
  assert.deepEqual(first.steps, ['u', 'u', 'd']);
  // 4층과 6층: 1층에서는 1, 3, 5, 7, 9층뿐이고 4층은 함께 나누는 수 때문에 못 간다
  const row = solve(go(9, 4, 6, 4));
  assert.equal(row.possible, false);
  assert.equal(row.reason, 'divisor');
  assert.deepEqual(row.reach, [1, 3, 5, 7, 9]);
  assert.equal(row.divisor, 2);
  assert.equal(row.min, null);
  assert.equal(row.steps, null);
  // 칠하기 판은 모든 층에 가는지가 possible이다
  assert.equal(solve(paint(9, 3, 2)).possible, true);
  assert.equal(solve(paint(9, 4, 6)).possible, false);
  assert.equal(solve(paint(9, 4, 6)).reason, 'divisor');
  // 낮은 건물: 8층에 5층과 4층은 1, 6, 2, 7, 3, 8, 4층을 지나 4층에서 멈추고 5층에는 못 간다
  const low = solve(paint(8, 5, 4));
  assert.equal(low.reason, 'stuck');
  assert.equal(low.stuck, 4);
  assert.equal(low.single, true);
  assert.deepEqual(low.missing, [5]);
  assert.deepEqual(chainOf(paint(8, 5, 4)), [1, 6, 2, 7, 3, 8, 4]);
  // 두 까닭이 함께: 7층에 4층과 6층, 2층에서 시작하면 2, 6층만 간다(4층은 멈춰서, 홀수 층은 줄이 달라서)
  const both = solve(paint(7, 4, 6, 2));
  assert.deepEqual(both.reach, [2, 6]);
  assert.equal(both.reason, 'both');
  assert.equal(whyNot(paint(7, 4, 6, 2), both.reach, 4), 'stuck');
  assert.equal(whyNot(paint(7, 4, 6, 2), both.reach, 3), 'divisor');
  assert.equal(whyNot(paint(7, 4, 6, 2), both.reach, 6), null);
});

test('바뀌지 않는 것: 1~30층, 두 수 1~12, 모든 처음 층에서 간 층은 처음 층과 같은 줄이고, 높은 건물은 그 줄을 다 돌고, 낮은 건물은 한 길로 가다 멈춘다', () => {
  let low = 0;
  let stuckCases = 0;
  let coveredAnyway = 0;
  for (let floors = 1; floors <= 30; floors++) {
    for (let up = 1; up <= 12; up++) for (let down = 1; down <= 12; down++) for (let start = 1; start <= floors; start++) {
      const board = paint(floors, up, down, start);
      const { reach } = explore(board);
      const d = common(up, down);
      assert.equal(divisorOf(board), d);
      // 간 층과 처음 층의 차이는 늘 d의 배수다
      for (const floor of reach) assert.ok((floor - start) % d === 0);
      const line = rowOf(board);
      const all = line.every((floor) => reach.includes(floor));
      if (line.length * d >= up + down) {
        // 높은 건물: 같은 줄의 층에는 모두 간다
        assert.ok(all, `${floors}층 ${up}, ${down} ${start}층`);
        continue;
      }
      low += 1;
      // 낮은 건물: 지나는 층마다 움직이는 단추가 많아야 하나다(승강기가 한 길로만 간다)
      for (const floor of reach) assert.ok(movesAt(board, floor).length <= 1, `${floors}층 ${up}, ${down} ${start}층`);
      assert.deepEqual([...chainOf(board)].sort((a, b) => a - b), reach);
      if (all) {
        coveredAnyway += 1;
        continue;
      }
      // 같은 줄에 못 가는 층이 있으면 두 단추 모두 움직이지 않는 층이 딱 하나 있고, 그 층이 길의 끝이다
      stuckCases += 1;
      const stuck = reach.filter((floor) => bruteStuck(board, floor));
      assert.equal(stuck.length, 1, `${floors}층 ${up}, ${down} ${start}층`);
      assert.equal(chainOf(board).at(-1), stuck[0]);
      assert.equal(solve(board).stuck, stuck[0]);
    }
  }
  assert.ok(low > 0 && stuckCases > 0 && coveredAnyway > 0, `${low} ${stuckCases} ${coveredAnyway}`);
});

test('칠한 층 견주기: 빠진 층과 더 칠한 층', () => {
  assert.deepEqual(paintCheck([1, 3, 5], [5, 3, 1]), { same: true, missed: [], extra: [] });
  assert.deepEqual(paintCheck([1, 3, 5], [1, 2, 5]), { same: false, missed: [3], extra: [2] });
  assert.deepEqual(paintCheck([1, 3, 5], []), { same: false, missed: [1, 3, 5], extra: [] });
  assert.deepEqual(paintCheck([1, 2], [1, 2, 9, 4]), { same: false, missed: [], extra: [4, 9] });
});

test('어느 층에 가는 차례가 여럿이어도 누른 횟수는 가장 적은 횟수에서 (두 수의 합 ÷ 함께 나누는 수)씩만 늘어난다: 2~12층, 두 수 1~6, 모든 처음 층과 가려는 층', () => {
  let longer = 0;
  for (let floors = 2; floors <= 12; floors++) {
    for (let up = 1; up <= 6; up++) for (let down = 1; down <= 6; down++) for (let start = 1; start <= floors; start++) {
      const board = paint(floors, up, down, start);
      const { fewest } = explore(board);
      const step = (up + down) / common(up, down);
      // 누른 횟수마다 승강기가 있을 수 있는 층들을 따라가며, 어느 층에 닿는 횟수를 모두 모은다(14번까지)
      let now = new Set([start]);
      for (let presses = 1; presses <= 14; presses++) {
        const next = new Set();
        for (const floor of now) for (const button of ['u', 'd']) {
          const to = pressOf(board, floor, button);
          if (to === null) continue;
          next.add(to);
          assert.ok(fewest[to] !== null && (presses - fewest[to]) % step === 0, `${boardKey(board)} ${to}층 ${presses}번`);
          if (presses > fewest[to]) longer += 1;
        }
        now = next;
      }
    }
  }
  assert.ok(longer > 0);
});
