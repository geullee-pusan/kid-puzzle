// 원 위 점 잇기의 사다리와 판 내기를 점검한다: 단계의 꼴, 같은 번호는 같은 판, 판마다 풀이가 맞는지(다른 방법으로), 더 작은 판.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { LADDER, MAKE_LEVEL, TABLE_FLOOR, TOP_LEVEL, generateBoard, nextSeed, orderOf, rowsOf, rungOf, smallBoards } from '../src/core/chords-ladder.js';
import { checkBoard, solve } from '../src/core/chords.js';
import { SMALLER, smallerChords } from '../src/core/smaller.js';
import { bruteCross, bruteExplore } from './helpers/brute-chords.js';

const SEEDS = Array.from({ length: 40 }, (_, index) => index + 1);

test('사다리: 다섯 단계와 직접 만들기, 기본·응용·도전', () => {
  assert.deepEqual(
    LADDER.map((rung) => [rung.level, rung.tag, rung.mode]),
    [
      [1, 'basic', 'play'],
      [2, 'basic', 'guess'],
      [3, 'applied', 'table'],
      [4, 'applied', 'side'],
      [5, 'challenge', 'real'],
      [6, 'challenge', 'make'],
    ],
  );
  assert.equal(TOP_LEVEL, 5);
  assert.equal(MAKE_LEVEL, 6);
  assert.throws(() => rungOf(7));
  assert.throws(() => generateBoard(6, 1));
  // 첫 판만 아이가 먼저 긋고, 자물쇠 판은 늘 아이가 먼저다. 나머지는 고른다
  assert.deepEqual([orderOf('play', 1), orderOf('play', 2), orderOf('guess', 5), orderOf('side', 1), orderOf('real', 1), orderOf('made', null)], ['first', null, 'first', null, null, null]);
  // 표의 줄: 점 3~6개 가운데 맞힐 점의 수보다 작은 것
  assert.deepEqual(rowsOf(8), [3, 4, 5, 6]);
  assert.deepEqual(rowsOf(5), [3, 4]);
});

test('판 번호 1~40: 단계마다 규칙과 점의 수가 차례대로이고, 쓸 수 있는 판이며, 같은 번호는 늘 같은 판이다', () => {
  for (let level = 1; level <= TOP_LEVEL; level++) {
    const rung = rungOf(level);
    for (const seed of SEEDS) {
      const made = generateBoard(level, seed);
      const [kind, n] = rung.plan[(seed - 1) % rung.plan.length];
      assert.deepEqual([made.board.kind, made.board.n], [kind, n], `${level}단계 ${seed}번`);
      assert.equal(checkBoard(made.board), null);
      assert.deepEqual(generateBoard(level, seed), made);
      // 처음 선은 자물쇠 판의 짝수 번(4번부터)에만, 한두 개다. 서로 엇갈리지 않는다
      const given = made.board.given;
      if (level === 2 && seed >= 4 && seed % 2 === 0) assert.ok(given.length >= 1 && given.length <= 2, `${seed}번`);
      else assert.equal(given.length, 0);
      for (const p of given) for (const q of given) assert.equal(bruteCross(made.board.n, p, q), false);
    }
    const small = generateBoard(level, 1, { small: true }).board;
    assert.deepEqual([small.n, small.given.length], [rung.small, 0]);
  }
  // 첫 판: 점 4개 선 긋기(먼저 긋는 아이가 이긴다), 점 5개 자물쇠, 맞힐 점 8개의 표, 점 5개 선 긋기, 점 6개 점마다 선 하나
  assert.deepEqual([1, 2, 3, 4, 5].map((level) => generateBoard(level, 1).board.n), [4, 5, 8, 5, 6]);
  assert.equal(generateBoard(1, 1).solution.firstWins, true);
});

test('판의 풀이: 모든 판에서 다른 방법으로 따진 것과 같다(이기는 쪽, 끝날 때 선의 수의 폭). 선 긋기는 끝날 때 선의 수가 늘 같다', () => {
  const seen = new Map();
  for (let level = 1; level <= TOP_LEVEL; level++) {
    for (const seed of SEEDS) {
      const { board, solution } = generateBoard(level, seed);
      const key = JSON.stringify(board);
      if (!seen.has(key)) seen.set(key, board.kind === 'free' && board.n > 6 ? null : bruteExplore(board.kind, board.n, board.given));
      const brute = seen.get(key);
      // 처음 선이 있으면 남은 선의 수가 홀수일 때만 먼저 긋는 쪽이 이긴다
      if (board.kind === 'free') assert.deepEqual([solution.min, solution.max, solution.firstWins], [2 * board.n - 3, 2 * board.n - 3, (2 * board.n - 3 - board.given.length) % 2 === 1], key);
      if (brute) assert.deepEqual([solution.min, solution.max, solution.firstWins], [brute.finals[0], brute.finals.at(-1), brute.win], key);
    }
  }
  // 4단계의 점마다 선 하나: 점 5개만 나중에 긋는 쪽이 이긴다. 5단계는 점 5개와 9개
  const winners = (level) => rungOf(level).plan.filter(([kind]) => kind === 'once').map(([kind, n]) => [n, solve({ kind, n, given: [] }).winner]);
  assert.deepEqual(winners(4), [[4, 'first'], [5, 'second'], [6, 'first'], [7, 'first'], [5, 'second'], [6, 'first']]);
  assert.deepEqual(winners(5), [[6, 'first'], [5, 'second'], [8, 'first'], [7, 'first'], [10, 'first'], [9, 'second']]);
});

test('다음 판 번호: 방금 한 판과 같은 판은 건너뛴다', () => {
  for (let level = 1; level <= TOP_LEVEL; level++) {
    for (const seed of SEEDS.slice(0, 12)) {
      const next = nextSeed(level, seed);
      assert.ok(next > seed);
      assert.notDeepEqual(generateBoard(level, next).board, generateBoard(level, seed).board, `${level}단계 ${seed}번`);
    }
  }
});

test('더 작은 판: 같은 규칙에 점이 하나씩 적은 판(표 판은 맞힐 점의 수가 적은 판). 같은 판에서는 늘 같다', () => {
  assert.equal(SMALLER.chords, smallerChords);
  for (let level = 1; level <= TOP_LEVEL; level++) {
    const mode = rungOf(level).mode;
    for (const seed of SEEDS.slice(0, 16)) {
      const { board } = generateBoard(level, seed);
      const list = smallBoards({ mode, board });
      const floor = mode === 'table' ? TABLE_FLOOR : 3;
      assert.equal(list.length, board.n - floor, `${level}단계 ${seed}번`);
      list.forEach((small, index) => {
        assert.equal(checkBoard(small), null);
        assert.deepEqual([small.kind, small.n], [board.kind, board.n - 1 - index]);
        // 처음 선은 빠진 점에 닿지 않은 것만 남는다
        for (const line of small.given) assert.ok(board.given.some((item) => item[0] === line[0] && item[1] === line[1]));
      });
      for (const turn of [0, 1, 2]) {
        const small = smallerChords({ mode, board }, turn);
        assert.deepEqual(small, smallerChords({ mode, board }, turn));
        assert.deepEqual(small.board, list[turn % list.length]);
      }
    }
  }
  assert.equal(smallerChords({ mode: 'play', board: { kind: 'free', n: 3, given: [] } }), null);
  assert.equal(smallerChords({ mode: 'table', board: { kind: 'free', n: 5, given: [] } }), null);
  assert.equal(smallerChords({ mode: 'play', board: null }), null);
});
