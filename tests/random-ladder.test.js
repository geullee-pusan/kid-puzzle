// 아무렇게나 누르기의 사다리: 단계마다 나오는 판, 판 번호, 진짜 동전 찾기의 두 줄, 더 작은 판.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { LADDER, MAKE_LEVEL, TOP_LEVEL, coinLongest, generateBoard, madeOk, madePick, modeOf, nextSeed, personSwitches, rungOf, smallBoards } from '../src/core/random-ladder.js';
import { PERSON, checkBoard, lengthOf, sameBoard } from '../src/core/random.js';
import { smallerRandom } from '../src/core/smaller.js';
import { bruteLongest } from './helpers/brute-random.js';

const SEEDS = Array.from({ length: 30 }, (_, index) => index + 1);
const switches = (row) => row.slice(1).filter((face, index) => face !== row[index]).length;

test('사다리: 다섯 단계와 직접 만들기. 단계마다 표시와 판의 종류가 있다', () => {
  assert.deepEqual(LADDER.map((rung) => [rung.level, rung.tag, rung.mode, rung.n ?? null]), [
    [1, 'basic', 'press', 30],
    [2, 'basic', 'pick', 30],
    [3, 'applied', 'runs', 100],
    [4, 'applied', 'fool', 30],
    [5, 'challenge', 'least', 40],
    [6, 'challenge', 'make', null],
  ]);
  assert.equal(TOP_LEVEL, 5);
  assert.equal(MAKE_LEVEL, 6);
  assert.throws(() => rungOf(7));
  assert.throws(() => generateBoard(MAKE_LEVEL, 1));
  assert.throws(() => generateBoard(1, 0));
});

test('단계마다의 판: 쓸 수 있는 판이고 같은 번호는 늘 같은 판이다. 판의 종류를 판에서 다시 읽을 수 있다', () => {
  for (const rung of LADDER.filter((item) => item.mode !== 'make')) {
    const seen = [];
    for (const seed of SEEDS) {
      const { board, seed: same, small } = generateBoard(rung.level, seed);
      assert.equal(same, seed);
      assert.equal(small, false);
      assert.equal(checkBoard(board), null, `${rung.level}단계 ${seed}번`);
      assert.equal(modeOf(board), rung.mode);
      assert.equal(lengthOf(board), rung.n);
      assert.ok(sameBoard(board, generateBoard(rung.level, seed).board));
      assert.ok(!seen.some((other) => sameBoard(other, board)), `${rung.level}단계 ${seed}번이 앞의 판과 같아요`);
      seen.push(board);
      assert.equal(nextSeed(rung.level, seed), seed + 1);
    }
  }
  // 작은 판: 맨 아래 단계에서만 20번 누르기
  assert.equal(generateBoard(1, 3, { small: true }).board.n, 20);
  assert.equal(generateBoard(1, 3, { small: true }).small, true);
  assert.equal(generateBoard(2, 3, { small: true }).small, false);
});

test('진짜 동전 찾기: 동전 줄은 같은 면이 길게 이어지고, 사람이 적은 줄은 3번까지만 이어지며 더 자주 바뀐다. 위아래가 번갈아 나온다', () => {
  const tops = [];
  for (const seed of SEEDS) {
    const { board } = generateBoard(2, seed);
    const coin = board.rows[board.coin];
    const person = board.rows[1 - board.coin];
    assert.equal(board.made, false);
    assert.ok(bruteLongest(coin) >= coinLongest(30), `${seed}번`);
    assert.ok(bruteLongest(person) <= PERSON.longest, `${seed}번`);
    assert.ok(switches(person) >= personSwitches(30));
    assert.ok(switches(coin) <= switches(person) - 3);
    tops.push(board.coin);
  }
  assert.deepEqual(tops.slice(0, 4), [0, 1, 0, 1]);
});

test('직접 만든 줄: 20~60개. 진짜 동전 줄과 나란히 놓고, 만든 줄은 그대로 들어간다', () => {
  const row = Array.from({ length: 24 }, (_, index) => (index % 3 === 0 ? 1 : 0));
  assert.equal(madeOk(row), true);
  assert.equal(madeOk(row.slice(0, 19)), false);
  assert.equal(madeOk([...row, ...row, ...row]), false);
  assert.equal(madeOk([...row.slice(1), 2]), false);
  const board = madePick(row);
  assert.equal(checkBoard(board), null);
  assert.equal(board.made, true);
  assert.deepEqual(board.rows[1 - board.coin], row);
  assert.ok(sameBoard(board, madePick(row)));
  assert.equal(modeOf(board), 'made');
});

test('더 작은 판: 같은 종류에서 누를 수, 던질 수, 줄의 길이가 적은 판. 차례대로 돌아가며 내고 바닥에서는 없다', () => {
  for (const level of [1, 3, 4, 5, 2]) {
    for (const seed of SEEDS.slice(0, 6)) {
      const { board } = generateBoard(level, seed);
      const list = smallBoards(board);
      assert.ok(list.length >= 2, `${level}단계`);
      for (const small of list) {
        assert.equal(checkBoard(small), null);
        assert.equal(modeOf(small), modeOf(board));
        assert.ok(lengthOf(small) < lengthOf(board));
      }
      assert.deepEqual(smallerRandom({ board }, 0).board, list[0]);
      assert.deepEqual(smallerRandom({ board }, 1).board, list[1]);
      assert.deepEqual(smallerRandom({ board }, list.length).board, list[0]);
    }
  }
  assert.deepEqual(smallBoards(generateBoard(1, 1).board).map(lengthOf), [20, 12]);
  assert.deepEqual(smallBoards(generateBoard(5, 1).board).map(lengthOf), [30, 20]);
  assert.deepEqual(smallBoards(generateBoard(3, 1).board).map(lengthOf), [50, 30]);
  // 가장 작은 판에는 더 작은 판이 없다
  assert.equal(smallerRandom({ board: { kind: 'press', goal: 'free', n: 12, seed: 1 } }), null);
  assert.equal(smallerRandom({ board: { kind: 'runs', n: 30, seed: 1 } }), null);
  assert.equal(smallerRandom({ board: null }), null);
  // 직접 만든 줄은 앞에서부터 자른다
  const row = Array.from({ length: 30 }, (_, index) => (index % 4 < 2 ? 0 : 1));
  const small = smallBoards(madePick(row));
  assert.deepEqual(small.map(lengthOf), [20, 12]);
  for (const item of small) assert.deepEqual(item.rows[1 - item.coin], row.slice(0, lengthOf(item)));
});
