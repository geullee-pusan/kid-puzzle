// 모자 게임의 사다리: 단계, 판 내기(같은 번호는 같은 판), 단계의 조건, 더 작은 판, 직접 만든 판과 선생님의 말.
// 이기는 경우의 수와 가장 많이 이기는 수는 글자로 적은 모자와 표(tests/helpers/brute-hatgame.js)로 다시 센다.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { FIXED, GIVEN_NAMES, LADDER, MAKE_FIRST, MAKE_LEVEL, MAKE_SIZES, TOP_LEVEL, generateBoard, givenRules, losePairOf, madeAnswer, madeBoard, nextSeed, rungOf, smallBoards, tablesFor } from '../src/core/hatgame-ladder.js';
import { QUIET, bestOf, caseCount, checkBoard, evaluate, quietRules, rowCount, tableCount, targetOf } from '../src/core/hatgame.js';
import { smallerHatgame } from '../src/core/smaller.js';
import { allRows, bruteCount } from './helpers/brute-hatgame.js';

const SEEDS = Array.from({ length: 60 }, (_, index) => index + 1);

/** 바꿀 수 있는 표를 모두 바꾸어 글자로 센 가장 많이 이기는 수(꼭 이길 경우를 지키는 것만). 바꿀 칸이 여덟 칸 이하인 판만 */
function bruteBest(board) {
  const rows = allRows(rowCount(board.n, board.table));
  let best = -1;
  const walk = (at, rules) => {
    if (at === board.open.length) {
      const result = bruteCount(board.n, board.table, rules);
      const names = Array.from({ length: caseCount(board.n) }, (_, c) => Array.from({ length: board.n }, (_, i) => ((c >> i) & 1 ? '달' : '해')).join(''));
      if (board.must.some((c) => result.lost.includes(names[c]))) return;
      best = Math.max(best, result.wins);
      return;
    }
    for (const row of rows) {
      const next = rules.map((item) => item.slice());
      next[board.open[at]] = row;
      walk(at + 1, next);
    }
  };
  walk(0, board.rules.map((row) => row.slice()));
  return best;
}

test('사다리: 다섯 단계와 직접 만들기, 표시는 기본·응용·도전', () => {
  assert.deepEqual(LADDER.map((rung) => [rung.level, rung.tag, rung.mode]), [
    [1, 'basic', 'given'],
    [2, 'basic', 'one'],
    [3, 'applied', 'shared'],
    [4, 'applied', 'own'],
    [5, 'challenge', 'size'],
    [6, 'challenge', 'make'],
  ]);
  assert.equal(TOP_LEVEL, 5);
  assert.equal(MAKE_LEVEL, 6);
  assert.throws(() => rungOf(7));
  assert.throws(() => generateBoard(6, 1));
  assert.throws(() => generateBoard(1, 0));
});

test('정해 둔 작전(1단계): 셋이면 한 명만 늘 해 4가지, 모두 늘 해 1가지, 모두 가만히 0가지 …, 글자로 센 것과 같다', () => {
  const three = Object.fromEntries(GIVEN_NAMES.map((name) => [name, bruteCount(3, 'own', givenRules(name, 3)).wins]));
  assert.deepEqual(three, { 'one-sun': 4, 'all-sun': 1, 'all-quiet': 0, 'two-sun': 2, 'copy-next': 2, 'unlike-next': 0, 'one-copy': 4, 'sun-moon': 2, 'same-say': 2 });
  const two = Object.fromEntries(GIVEN_NAMES.map((name) => [name, bruteCount(2, 'own', givenRules(name, 2)).wins]));
  // 둘이면 저마다 다음 친구의 모자와 반대로 말하면 2가지에서 이긴다(셋이면 0가지)
  assert.deepEqual(two, { 'one-sun': 2, 'all-sun': 1, 'all-quiet': 0, 'two-sun': 1, 'copy-next': 2, 'unlike-next': 2, 'one-copy': 2, 'sun-moon': 1, 'same-say': 2 });
  for (const name of GIVEN_NAMES) for (const n of [2, 3]) assert.equal(evaluate({ n, table: 'own' }, givenRules(name, n)).wins, (n === 3 ? three : two)[name]);
  // 2단계의 친구 표: 두 모자가 같으면 반대를 말하는 표는 함께 쓰는 6가지 표와 같다
  assert.deepEqual(FIXED.odd, [1, QUIET, QUIET, 0]);
});

test('첫 판: 가람만 늘 해(4가지), 가람의 표만(가장 많이 4가지), 함께 쓰는 표 모두 가만히(6가지까지), 해 해 해에서 꼭 이기기(6가지), 친구 둘(2가지)', () => {
  const first = [1, 2, 3, 4, 5].map((level) => generateBoard(level, 1).board);
  assert.deepEqual(first.map((board) => [board.kind, board.n, board.table, board.goal]), [
    ['given', 3, 'own', 'count'],
    ['one', 3, 'own', 'most'],
    ['shared', 3, 'shared', 'most'],
    ['own', 3, 'own', 'most'],
    ['size', 2, 'own', 'most'],
  ]);
  assert.equal(first[0].name, 'one-sun');
  assert.deepEqual(first[1].open, [0]);
  assert.deepEqual(first[3].must, [0]);
  assert.deepEqual(first.map((board) => targetOf(board)), [4, 4, 6, 6, 2]);
  assert.deepEqual([bruteCount(3, 'own', first[0].rules).wins, bruteBest(first[1]), bruteBest(first[2]), bruteBest(first[4])], [4, 4, 6, 2]);
  // 4단계의 첫 판은 처음 작전이 6가지에서 이기지만 꼭 이겨야 하는 해 해 해에서 진다
  const start = bruteCount(3, 'own', first[3].rules);
  assert.equal(start.wins, 6);
  assert.ok(start.lost.includes('해해해'));
});

test('판 내기: 같은 번호는 늘 같은 판, 판마다 단계의 조건에 맞고, 목표는 글자로 다시 센 것과 같다', () => {
  for (const rung of LADDER.filter((item) => item.mode !== 'make')) {
    const targets = new Set();
    const boards = new Set();
    for (const seed of SEEDS) {
      const made = generateBoard(rung.level, seed);
      assert.deepEqual(made, generateBoard(rung.level, seed));
      const { board } = made;
      assert.equal(checkBoard(board), null);
      assert.equal(board.kind, rung.mode);
      const target = targetOf(board);
      const start = bruteCount(board.n, board.table, board.rules);
      if (rung.mode === 'given') {
        assert.equal(target, start.wins);
        assert.ok(GIVEN_NAMES.includes(board.name));
        assert.deepEqual(board.rules, givenRules(board.name, 3));
      } else {
        // 처음 작전은 목표보다 적게 이기거나(꼭 이길 경우가 있으면) 그 경우에서 진다
        const names = Array.from({ length: caseCount(board.n) }, (_, c) => Array.from({ length: board.n }, (_, i) => ((c >> i) & 1 ? '달' : '해')).join(''));
        assert.ok(start.wins < target || board.must.some((c) => start.lost.includes(names[c])), `${rung.level}단계 ${seed}번`);
        // 바꿀 칸이 적은 판은 글자로 모두 센다(셋이 저마다의 표를 모두 바꾸는 4단계는 hatgame.test.js에서 따로 센다)
        if (board.open.length * rowCount(board.n, board.table) <= 4) assert.equal(bruteBest(board), target, `${rung.level}단계 ${seed}번`);
      }
      if (rung.mode === 'one') {
        assert.equal(board.open.length, 1);
        assert.ok(target >= 3 && target - start.wins >= 2);
      }
      if (rung.mode === 'shared') assert.ok(start.wins <= 4 && target === 6);
      if (rung.mode === 'own') {
        assert.equal(start.wins, 6);
        assert.equal(target, 6);
        assert.equal(board.must.length, 1);
      }
      if (rung.mode === 'size') {
        assert.ok([2, 4].includes(board.n));
        assert.equal(target, board.n === 2 ? 2 : 11);
        assert.equal(board.table, board.n === 2 ? 'own' : 'shared');
      }
      targets.add(target);
      boards.add(JSON.stringify(board));
    }
    assert.ok(boards.size >= (rung.mode === 'own' ? 8 : 5), `${rung.mode}: 판 ${boards.size}가지`);
    if (rung.mode === 'given') assert.deepEqual([...targets].sort(), [0, 1, 2, 4]);
  }
});

test('수준 맞추기의 작은 판: 1단계에서만 친구가 둘인 판', () => {
  for (const seed of SEEDS.slice(0, 20)) {
    const small = generateBoard(1, seed, { small: true });
    assert.equal(small.small, true);
    assert.equal(small.board.n, 2);
    assert.equal(checkBoard(small.board), null);
    assert.equal(generateBoard(2, seed, { small: true }).small, false);
  }
});

test('다음 판 번호: 방금 한 판과 다른 판으로 간다', () => {
  for (const rung of LADDER.filter((item) => item.mode !== 'make')) {
    for (const seed of SEEDS.slice(0, 15)) {
      const next = nextSeed(rung.level, seed);
      assert.ok(next > seed);
      if (next < seed + 20) assert.notDeepEqual(generateBoard(rung.level, next).board, generateBoard(rung.level, seed).board);
    }
  }
  assert.equal(nextSeed(MAKE_LEVEL, 3), 4);
});

test('더 작은 판: 같은 갈래로, 한 친구의 표만 바꾸는 판(가장 많이 이기는 수는 그대로), 친구가 적은 판, 같은 작전을 친구 둘이', () => {
  for (const rung of LADDER.filter((item) => item.mode !== 'make')) {
    for (const seed of SEEDS.slice(0, 12)) {
      const { board } = generateBoard(rung.level, seed);
      const small = smallBoards(board);
      assert.ok(small.length > 0, `${rung.level}단계 ${seed}번`);
      for (const item of small) {
        assert.equal(checkBoard(item), null);
        assert.equal(item.kind, board.kind);
        assert.ok(item.n < board.n || item.open.length < board.open.length);
        if (item.goal === 'count') assert.equal(targetOf(item), bruteCount(2, 'own', item.rules).wins);
        else if (item.open.length * rowCount(item.n, item.table) <= 4) assert.equal(targetOf(item), bruteBest(item));
        // 한 친구의 표만 바꾸는 판은 원래 판과 같은 수까지 이긴다
        if (item.n === board.n) assert.equal(targetOf(item), targetOf(board));
      }
      for (const turn of [0, 1, 2]) assert.deepEqual(smallerHatgame({ mode: board.kind, board }, turn)?.board ?? null, small[turn % small.length]);
    }
  }
  // 친구 둘이 한 표만 바꾸는 판에는 더 작은 판이 없다
  assert.equal(smallerHatgame({ board: { kind: 'one', n: 2, table: 'own', rules: quietRules(2, 'own'), open: [0], goal: 'most', must: [] } }), null);
  assert.equal(smallerHatgame({ board: null }), null);
});

test('직접 만들기: 꼴이 맞는 판만 만들고, 선생님의 말(madeAnswer)은 이긴 수, 말한 것의 수, 모두 따져 본 가장 많이 이기는 수를 차례로 말한다', () => {
  assert.deepEqual(MAKE_SIZES, [2, 3, 4]);
  assert.deepEqual(tablesFor(4), ['shared']);
  assert.deepEqual(madeBoard(MAKE_FIRST), { kind: 'made', n: 3, table: 'shared', rules: [[2, 2, 2]], open: [0], goal: 'most', must: [] });
  assert.equal(madeBoard({ n: 4, table: 'own', rules: quietRules(4, 'own') }), null);
  assert.equal(madeBoard({ n: 5, table: 'shared', rules: quietRules(5, 'shared') }), null);
  assert.equal(madeBoard({ n: 3, table: 'shared', rules: [[0, 1]] }), null);
  assert.equal(madeBoard(null), null);
  const best = { '2-shared': 2, '2-own': 2, '3-shared': 6, '3-own': 6, '4-shared': 11 };
  for (const n of MAKE_SIZES) {
    for (const table of tablesFor(n)) {
      const rows = allRows(rowCount(n, table));
      for (let k = 0; k < 12; k++) {
        const rules = Array.from({ length: tableCount(n, table) }, (_, t) => rows[(k * 7 + t * 13) % rows.length]);
        const board = madeBoard({ n, table, rules });
        assert.ok(board);
        const result = madeAnswer(board);
        const brute = bruteCount(n, table, rules);
        assert.equal(result.wins, brute.wins);
        assert.equal(result.best, best[`${n}-${table}`]);
        assert.deepEqual(result.parts.map(([key]) => key), ['count', brute.right === 0 ? 'none' : 'said', brute.wins === result.best ? 'best-same' : 'best']);
        assert.deepEqual(result.parts[0][1], { total: caseCount(n), k: brute.wins });
        if (brute.right > 0) assert.deepEqual(result.parts[1][1], { k: brute.right, n: brute.wrong });
        assert.deepEqual(result.parts[2][1], { total: caseCount(n), k: result.best, n: 3 ** (tableCount(n, table) * rowCount(n, table)) });
      }
    }
  }
  // 6가지에서 이기는 함께 쓰는 표는 그것이 가장 많다고 말한다
  assert.equal(madeAnswer(madeBoard({ n: 3, table: 'shared', rules: [[1, 2, 0]] })).parts[2][0], 'best-same');
});

test('지는 두 경우가 서로 반대인가(losePairOf): 셋이 6가지에서 이기는 작전은 늘 그렇다', () => {
  const board = { kind: 'made', n: 3, table: 'own', rules: quietRules(3, 'own'), open: [0, 1, 2], goal: 'most', must: [] };
  assert.equal(bestOf(board).best, 6);
  assert.deepEqual(losePairOf(board, bestOf(board).rules)?.length, 2);
  assert.equal(losePairOf({ n: 3, table: 'own' }, givenRules('one-sun', 3)), null);
});
