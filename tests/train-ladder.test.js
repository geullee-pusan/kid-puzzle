// 기차 비켜 가기의 사다리 점검: 단계마다 판이 되는 판인지, 가장 적은 횟수를 다른 방법(한 칸씩, 고리를 모습에 넣어)으로 다시 구해도 같은지 본다.
// 더 작은 판과 직접 만들기의 판의 크기도 여기서 본다.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { LADDER, MAKE_LEVEL, TOP_LEVEL, boardsOf, generateBoard, nextSeed, passSpecOf, recordMode, rungOf, smallBoards, solveOnce } from '../src/core/train-ladder.js';
import { carsOf, checkBoard, engines, passBoard, sameBoard, textOf, twoTrains } from '../src/core/train.js';
import { smallerTrain } from '../src/core/smaller.js';
import { bruteFewest } from './helpers/brute-train.js';

test('사다리: 여섯 단계, 맨 위는 직접 만들기. 기본·기본·응용·응용·도전·도전', () => {
  assert.deepEqual(
    LADDER.map((rung) => [rung.level, rung.tag, rung.mode]),
    [
      [1, 'basic', 'shunt'],
      [2, 'basic', 'give'],
      [3, 'applied', 'parts'],
      [4, 'applied', 'both'],
      [5, 'challenge', 'fewest'],
      [6, 'challenge', 'make'],
    ],
  );
  assert.equal(TOP_LEVEL, 5);
  assert.equal(MAKE_LEVEL, 6);
  assert.throws(() => generateBoard(6, 1));
  assert.throws(() => generateBoard(1, 0));
  assert.throws(() => rungOf(9));
  // 가장 적게 움직이는 판(기록 깨기)은 5단계와 직접 만든 판이다. 앞의 단계는 "가장 적게"를 걸지 않는다
  assert.deepEqual(['shunt', 'give', 'parts', 'both', 'fewest', 'made'].filter(recordMode), ['fewest', 'made']);
});

/** 단계마다 가장 적은 횟수의 범위 */
const RANGE = { 1: [2, 4], 2: [4, 4], 3: [10, 12], 4: [10, 14], 5: [8, 18] };

test('단계마다 정해 둔 판: 모두 되는 판이고, 가장 적은 횟수를 한 칸씩 따진 것과 같고, 단계의 범위 안이다', () => {
  for (let level = 1; level <= TOP_LEVEL; level++) {
    const list = boardsOf(level);
    assert.equal(list.length, 6, `${level}단계`);
    list.forEach((board, index) => {
      const where = `${level}단계 ${index + 1}번 ${textOf(board, board.start)} @${board.at}`;
      assert.equal(checkBoard(board), null, where);
      assert.ok(!list.slice(0, index).some((other) => sameBoard(other, board)), `${where}: 같은 판이 없다`);
      const result = solveOnce(board);
      assert.equal(result.possible, true, where);
      // 판이 작다(모습이 만 이천 개 이하)
      assert.ok(result.states <= 12000, `${where}: ${result.states}`);
      assert.equal(bruteFewest(board).fewest, result.fewest, where);
      const [low, high] = RANGE[level];
      assert.ok(result.fewest >= low && result.fewest <= high, `${where}: ${result.fewest}`);
    });
  }
});

test('단계의 판의 꼴: 1단계는 기관차 하나, 2단계는 짧은 쪽이 곁길에 다 들어가고, 3단계는 칸 둘 달린 기차가 곁길보다 길고, 4단계는 두 기차에 모두 칸이 있다', () => {
  for (const board of boardsOf(1)) assert.equal(engines(board).length, 1);
  for (const board of boardsOf(2)) {
    assert.ok(twoTrains(board));
    assert.ok([0, 1].some((train) => carsOf(board, train) + 1 <= board.spur));
  }
  for (const board of boardsOf(3)) {
    assert.ok(twoTrains(board));
    const long = Math.max(carsOf(board, 0), carsOf(board, 1));
    assert.equal(Math.min(carsOf(board, 0), carsOf(board, 1)), 0);
    assert.equal(long, 2);
    // 긴 기차는 곁길에 다 들어가지 않는다(기관차와 칸 둘이 세 칸, 곁길은 두 칸)
    assert.ok(long + 1 > board.spur);
  }
  for (const board of boardsOf(4)) {
    assert.ok(twoTrains(board));
    assert.ok(carsOf(board, 0) > 0 && carsOf(board, 1) > 0);
  }
  // 두 기차가 비켜 가는 판은 정해 둔 꼴(passBoard)로 다시 만들 수 있다
  for (let level = 2; level <= TOP_LEVEL; level++) for (const board of boardsOf(level)) if (twoTrains(board)) assert.ok(passSpecOf(board), textOf(board, board.start));
});

test('판 번호: 같은 번호는 같은 판이고, 목록을 차례로 돈다. 첫 판은 칸 하나를 곁길에 넣고 돌아오는 판이다', () => {
  for (let level = 1; level <= TOP_LEVEL; level++) {
    for (let seed = 1; seed <= 14; seed++) {
      const made = generateBoard(level, seed);
      assert.deepEqual(generateBoard(level, seed), made);
      assert.ok(sameBoard(made.board, boardsOf(level)[(seed - 1) % 6]));
      assert.equal(made.solution.possible, true);
      assert.equal(made.solution.fewest, solveOnce(made.board).fewest);
      assert.ok(!sameBoard(generateBoard(level, nextSeed(level, seed)).board, made.board));
    }
  }
  const first = generateBoard(1, 1);
  assert.equal(textOf(first.board, first.board.start), 'O1..|.');
  assert.equal(textOf(first.board, first.board.goal), 'O...|1');
  assert.equal(first.solution.fewest, 2);
  // 작은 판(수준 맞추기)은 맨 아래 단계에서만 낸다
  const small = generateBoard(1, 3, { small: true });
  assert.equal(small.small, true);
  assert.equal(textOf(small.board, small.board.start), 'O1..|.');
  assert.equal(generateBoard(2, 1, { small: true }).small, false);
  // 3단계 첫 판: 기관차가 뒤에서 미는 칸 둘 달린 기차와 기관차, 곁길 두 칸
  const parts = generateBoard(3, 1).board;
  assert.equal(textOf(parts, parts.start), 'O12...X|..');
  assert.equal(generateBoard(3, 1).solution.fewest, 10);
  // 4단계 첫 판: 곁길에 한 칸만 들어가는 판(10번)
  const both = generateBoard(4, 1).board;
  assert.equal(textOf(both, both.start), '1O....Xa|.');
  assert.equal(generateBoard(4, 1).solution.fewest, 10);
});

test('더 작은 판: 같은 종류로 칸이 하나 적고, 되는 판이고, 가장 적은 횟수가 원래 판보다 많지 않다', () => {
  for (let level = 1; level <= TOP_LEVEL; level++) {
    for (const board of boardsOf(level)) {
      const where = `${level}단계 ${textOf(board, board.start)}`;
      const list = smallBoards({ mode: rungOf(level).mode, board });
      const cars = carsOf(board, 0) + carsOf(board, 1);
      if (cars === 0 || (!twoTrains(board) && cars === 1)) assert.equal(list.length, 0, where);
      else assert.ok(list.length >= 1, where);
      for (const small of list) {
        assert.equal(checkBoard(small), null, where);
        assert.equal(twoTrains(small), twoTrains(board), where);
        assert.equal(small.units.length, board.units.length - 1, where);
        const fewest = bruteFewest(small).fewest;
        assert.notEqual(fewest, null, where);
        assert.equal(solveOnce(small).fewest, fewest, where);
        assert.ok(fewest <= solveOnce(board).fewest, where);
      }
      // 틀이 쓰는 함수: 차례마다 돌아가며 낸다. 없으면 null
      const first = smallerTrain({ mode: rungOf(level).mode, board }, 0);
      if (list.length === 0) assert.equal(first, null, where);
      else assert.ok(sameBoard(first.board, list[0]), where);
    }
  }
  assert.equal(smallerTrain({ mode: 'give', board: null }), null);
});

test('직접 만들기의 판: 두 기차의 칸 0~2개, 곁길 1~3칸, 큰길과 곁길을 합해 아홉 칸까지는 모두 따질 수 있고 모습이 오천 개를 넘지 않는다', () => {
  let possible = 0;
  let never = 0;
  let most = 0;
  for (let left = 0; left <= 2; left++) {
    for (let right = 0; right <= 2; right++) {
      for (let spur = 1; spur <= 3; spur++) {
        for (let gap = 1; gap <= 6; gap++) {
          const main = left + right + 2 + gap;
          if (main < 4 || main + spur > 9) continue;
          for (let at = 1; at <= main - 2; at++) {
            const result = solveOnce(passBoard({ left, right, main, at, spur }));
            most = Math.max(most, result.states);
            if (result.possible) possible += 1;
            else never += 1;
          }
        }
      }
    }
  }
  assert.ok(most <= 5000, String(most));
  // 되는 판과 안 되는 판이 섞인다
  assert.deepEqual([possible, never], [91, 221]);
});
