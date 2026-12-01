// 세는 노래의 사다리, 판 내기, 더 작은 판, 직접 만든 판. 판마다의 시작(꼭 하나)과 단계의 약속을 손가락으로 센 것으로 다시 본다.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { FIRST, FIRST_MAKE, LADDER, MAKE_FRIENDS, MAKE_LEVEL, MAKE_WORDS, TOP_LEVEL, generateBoard, madeBoard, makeOk, nextSeed, rungOf, smallBoards, smallerItems, solveOnce } from '../src/core/rhyme-ladder.js';
import { checkBoard } from '../src/core/rhyme.js';
import { smallerRhyme } from '../src/core/smaller.js';
import { bruteSing, bruteStarts } from './helpers/brute-rhyme.js';

const SEEDS = Array.from({ length: 100 }, (_, index) => index + 1);
const COUNTS = { 1: 2, 2: 3, 3: 3, 4: 2, 5: 2 };
const rest = ({ n, k }) => k % n;

test('사다리: 여섯 단계, 맨 위는 직접 만들기. 기본·기본·응용·응용·도전·도전', () => {
  assert.deepEqual(LADDER.map((rung) => rung.level), [1, 2, 3, 4, 5, 6]);
  assert.deepEqual(LADDER.map((rung) => rung.tag), ['basic', 'basic', 'applied', 'applied', 'challenge', 'challenge']);
  assert.deepEqual(LADDER.map((rung) => rung.mode), ['short', 'long', 'same', 'longsong', 'leave', 'make']);
  assert.equal(TOP_LEVEL, 5);
  assert.equal(MAKE_LEVEL, 6);
  assert.throws(() => generateBoard(6, 1));
  assert.throws(() => generateBoard(1, 0));
  assert.throws(() => rungOf(7));
});

test('판 내기: 판 번호 1~100의 판이 모두 규격에 맞고, 원마다 시작이 꼭 하나이며 풀이 프로그램의 시작과 같다. 같은 번호는 같은 판, 이웃한 번호는 다른 판이다', () => {
  for (let level = 1; level <= TOP_LEVEL; level++) {
    for (const seed of SEEDS) {
      const made = generateBoard(level, seed);
      const { board } = made;
      assert.equal(checkBoard(board), null, `${level}단계 ${seed}번`);
      assert.equal(board.items.length, COUNTS[level]);
      assert.deepEqual(made, generateBoard(level, seed));
      assert.notDeepEqual(board, generateBoard(level, nextSeed(level, seed)).board);
      const solution = solveOnce(board);
      board.items.forEach((item, index) => assert.deepEqual([solution.items[index].start], bruteStarts(item), `${level}단계 ${seed}번 ${index}`));
      // 한 판 안에 같은 원이 두 번 나오지 않는다
      assert.equal(new Set(board.items.map((item) => `${item.n},${item.k},${item.target},${item.leave}`)).size, board.items.length);
    }
    assert.deepEqual(generateBoard(level, 1).board, FIRST[level]);
  }
});

test('단계의 약속: 1단계는 노래가 원보다 짧고, 2단계는 한 바퀴를 넘으며 꼭 바퀴로 끝나는 원과 하나 남는 원이 하나씩, 3단계는 같은 노래와 같은 깃발 친구, 4단계는 아주 긴 노래, 5단계는 빼기 판이다', () => {
  for (const seed of SEEDS) {
    for (const item of generateBoard(1, seed).board.items) {
      assert.ok(item.k >= 2 && item.k < item.n && item.k <= 5 && item.n >= 5 && item.n <= 8 && !item.leave, JSON.stringify(item));
      // 처음 짚은 친구는 술래가 되지 않는다(노래가 원보다 짧고 2개 이상이다)
      assert.notEqual(bruteSing(item.n, item.k, 0, false).chosen, 0);
    }
    const long = generateBoard(2, seed).board.items;
    assert.ok(long.every((item) => item.k > item.n || item.k === item.n));
    assert.equal(long.filter((item) => rest(item) === 0).length, 1, `2단계 ${seed}번`);
    assert.equal(long.filter((item) => rest(item) === 1).length, 1);
    assert.ok(long.every((item) => item.n >= 4 && item.n <= 7 && item.k <= 2 * item.n + 1 && !item.leave));
    const same = generateBoard(3, seed).board.items;
    assert.equal(new Set(same.map((item) => `${item.k},${item.song},${item.target}`)).size, 1);
    assert.equal(new Set(same.map((item) => item.n)).size, 3);
    assert.ok(new Set(solveOnce({ items: same }).items.map((answer) => answer.start)).size >= 2);
    assert.ok(same.every((item) => item.k >= 9 && item.k <= 14 && item.k > item.n));
    for (const item of generateBoard(4, seed).board.items) assert.ok(item.k >= 21 && item.k <= 50 && item.n >= 4 && item.n <= 7 && !item.leave);
    const [first, second] = generateBoard(5, seed).board.items;
    assert.ok(first.leave && second.leave);
    assert.ok(first.n >= 4 && first.n <= 5 && first.k >= 2 && first.k <= 3);
    assert.ok(second.n >= 5 && second.n <= 7 && second.k >= 2 && second.k <= 4);
  }
  // 첫 판: 친구 5명에 낱말 3개, 깃발 친구는 강아지(3). 곰(1)부터 짚으면 된다
  assert.deepEqual(FIRST[1].items[0], { n: 5, k: 3, target: 3, leave: false, song: 0 });
  assert.deepEqual(bruteStarts(FIRST[1].items[0]), [1]);
  // 맨 아래 단계의 작은 판: 친구 4~5명, 낱말 2~3개
  for (const seed of SEEDS.slice(0, 30)) {
    const small = generateBoard(1, seed, { small: true });
    assert.equal(small.small, true);
    for (const item of small.board.items) assert.ok(item.n >= 4 && item.n <= 5 && item.k >= 2 && item.k <= 3);
  }
  assert.equal(generateBoard(2, 3, { small: true }).small, false);
});

test('더 작은 판: 친구가 적거나 노래가 짧고, 같은 놀이다. 같은 원에서 바퀴를 덜어 낸 노래는 시작이 원래 원과 같다. 같은 판에는 늘 같은 작은 판이 나온다', () => {
  let none = 0;
  let sameStart = 0;
  for (let level = 1; level <= TOP_LEVEL; level++) {
    for (const seed of SEEDS.slice(0, 40)) {
      const { board } = generateBoard(level, seed);
      for (const turn of [0, 1, 2]) {
        const small = smallerRhyme({ mode: rungOf(level).mode, board }, turn);
        if (!small) {
          none += 1;
          assert.equal(smallBoards({ board }).yes.length, 0);
          continue;
        }
        assert.equal(checkBoard(small.board), null);
        assert.deepEqual(smallerRhyme({ board }, turn), small);
        for (const item of small.board.items) {
          const from = board.items.find((origin) => smallerItems(origin).some((entry) => JSON.stringify(entry) === JSON.stringify(item)));
          assert.ok(from, `${level}단계 ${seed}번 ${JSON.stringify(item)}`);
          assert.ok(item.n <= from.n && item.k <= from.k && item.n + item.k < from.n + from.k);
          assert.equal(item.leave, from.leave);
          if (!item.leave && item.n === from.n) {
            assert.deepEqual(bruteStarts(item), bruteStarts(from));
            sameStart += 1;
          }
        }
        assert.equal(new Set(small.board.items.map((item) => JSON.stringify(item))).size, small.board.items.length);
      }
    }
  }
  assert.equal(none, 0);
  assert.ok(sameStart > 100);
  // 아주 긴 노래(친구 5명, 낱말 24개): 한 바퀴와 남는 낱말 4개(9개), 그다음 남는 낱말만(4개)
  assert.deepEqual(smallerItems({ n: 5, k: 24, target: 1, leave: false, song: 0 }).slice(0, 2).map((item) => [item.n, item.k]), [[5, 9], [5, 4]]);
  // 바퀴보다 하나 많은 노래는 친구가 적은 원에서도 바퀴보다 하나 많다(시작한 친구가 술래)
  assert.deepEqual(smallerItems({ n: 6, k: 7, target: 3, leave: false, song: 0 }).map((item) => [item.n, item.k]), [[5, 6], [4, 5]]);
  assert.equal(smallerRhyme({ board: null }), null);
});

test('직접 만든 판: 고른 원 하나. 직접 만들기의 끝(친구 3~12명, 낱말 1~60개) 안에서 모든 판이 규격에 맞고 시작이 꼭 하나다', () => {
  assert.deepEqual(MAKE_FRIENDS, [3, 12]);
  assert.deepEqual(MAKE_WORDS, [1, 60]);
  assert.deepEqual(FIRST_MAKE, { n: 6, k: 10, target: 0, leave: false });
  assert.deepEqual(madeBoard(FIRST_MAKE), { items: [{ n: 6, k: 10, target: 0, leave: false, song: 0 }] });
  for (const leave of [false, true]) {
    for (const n of [3, 7, 12]) {
      for (const k of [1, 2, 30, 59, 60]) {
        const board = madeBoard({ n, k, target: n - 1, leave });
        assert.equal(checkBoard(board), null);
        assert.equal(bruteStarts(board.items[0]).length, 1);
      }
    }
  }
  assert.equal(makeOk({ n: 13, k: 5, target: 0, leave: false }), false);
  assert.equal(makeOk({ n: 5, k: 61, target: 0, leave: false }), false);
  assert.equal(makeOk({ n: 5, k: 6, target: 5, leave: false }), false);
  assert.equal(makeOk({ n: 5, k: 6, target: 4, leave: 'no' }), false);
});
