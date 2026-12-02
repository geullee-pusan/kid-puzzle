// 백을 넘으면 끝의 사다리와 판 내기, 더 작은 판 점검. 규칙 견주기 판의 첫 1,000판이 정확한 셈과 같은 쪽인지는 같은 시드 난수로 다른 코드가 다시 해 본다.
// 정확한 셈(가장 많이 모으는 규칙)도 다른 방법(tests/helpers/brute-hundred.js, 모든 눈의 줄을 늘어놓기)으로 다시 구한다.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { BEST_ROLLS, CAP_SETS, KEEP_SETS, LADDER, MAKE_FIRST, MAKE_LEVEL, SIMPLE_SETS, SMALL_GAMES, TOP_LEVEL, generateBoard, kindOf, madeBoard, modeOf, nextSeed, rungOf, smallBoards } from '../src/core/hundred-ladder.js';
import { GAME, MANY, checkBoard, gameOf, sameBoard } from '../src/core/hundred.js';
import { smallerHundred } from '../src/core/smaller.js';
import { bruteTally, bruteValue } from './helpers/brute-hundred.js';

const SEEDS = Array.from({ length: 24 }, (_, index) => index + 1);
const RUNGS = LADDER.filter((rung) => rung.mode !== 'make');
const values = new Map();
/** 다른 방법으로 구한 규칙의 값(기억해 둔다) */
const valueOf = (rule, game = GAME) => {
  const key = `${JSON.stringify(game)}|${rule}`;
  if (!values.has(key)) values.set(key, bruteValue(rule, game).sum);
  return values.get(key);
};
/** 다른 방법으로 구한 가장 많이 모으는 규칙들 */
function bruteTop(rules, game = GAME) {
  const sums = rules.map((rule) => valueOf(rule, game));
  const max = Math.max(...sums);
  return rules.filter((_, index) => sums[index] === max);
}
/** 판의 첫 1,000판(다른 코드로 다시 해 본 것)에서 가장 많이 모은 규칙이 하나이고 셈으로도 가장 많이 모으는 규칙인가 */
function agreesBrute(board) {
  const result = bruteTally(board.rules, gameOf(board), MANY, board.seed);
  const max = Math.max(...result.map((item) => item.total));
  const top = result.filter((item) => item.total === max).map((item) => item.rule);
  return top.length === 1 && bruteTop(board.rules, gameOf(board)).join() === top[0];
}

test('사다리: 여섯 단계, 맨 위는 직접 만들기. 단계의 종류와 표시', () => {
  assert.deepEqual(LADDER.map((rung) => rung.mode), ['play', 'simple', 'cap', 'keep', 'best', 'make']);
  assert.deepEqual(LADDER.map((rung) => rung.tag), ['basic', 'basic', 'applied', 'applied', 'challenge', 'challenge']);
  assert.deepEqual(RUNGS.map((rung) => kindOf(rung.mode)), ['play', 'trial', 'trial', 'trial', 'best']);
  assert.equal(TOP_LEVEL, 5);
  assert.equal(MAKE_LEVEL, 6);
  assert.throws(() => generateBoard(6, 1));
  assert.throws(() => generateBoard(1, 0));
  assert.throws(() => rungOf(7));
});

test('판 모음: 견줄 규칙마다 셈으로 가장 많이 모으는 규칙이 하나다. 단계마다 그 규칙은 정해 둔 것이다', () => {
  for (const rules of [...SIMPLE_SETS, ...CAP_SETS, ...KEEP_SETS]) {
    assert.equal(checkBoard({ kind: 'trial', ...GAME, rules, seed: 1 }), null, String(rules));
    assert.equal(bruteTop(rules).length, 1, String(rules));
  }
  assert.deepEqual(SIMPLE_SETS.map((rules) => bruteTop(rules)[0]), ['first:2', 'first:1', 'first:2', 'first:2', 'first:1', 'first:2']);
  assert.deepEqual(CAP_SETS.map((rules) => bruteTop(rules)[0]), ['cap:80', 'cap:80', 'cap:85', 'cap:80', 'cap:85', 'cap:80', 'cap:80']);
  assert.deepEqual(KEEP_SETS.map((rules) => bruteTop(rules)[0]), ['keep:5', 'keep:6', 'keep:5', 'keep:5', 'keep:5', 'keep:6', 'keep:5']);
  // 견줄 규칙의 가장 많은 것과 그다음은 1,000판에 700 넘게 차이 난다(1,000판이면 대개 드러난다)
  for (const rules of [...SIMPLE_SETS, ...CAP_SETS, ...KEEP_SETS]) {
    const sums = rules.map((rule) => valueOf(rule)).sort((x, y) => y - x);
    assert.ok(((sums[0] - sums[1]) * 1000) / 6 ** 6 > 700, String(rules));
  }
  assert.deepEqual(BEST_ROLLS, [6, 5, 7, 4, 8]);
});

test('판 번호 1~24: 쓸 수 있는 판이고, 규칙 견주기의 첫 1,000판은 셈과 같은 쪽이다(다른 코드로 다시 해 본다). 다음 판 번호는 같은 판을 건너뛴다', () => {
  for (const rung of RUNGS) {
    for (const seed of SEEDS) {
      const { board } = generateBoard(rung.level, seed);
      const where = `${rung.level}단계 ${seed}번`;
      assert.equal(checkBoard(board), null, where);
      assert.equal(board.kind, kindOf(rung.mode), where);
      assert.equal(modeOf(board), rung.mode, where);
      if (board.kind === 'trial') {
        assert.deepEqual(gameOf(board), GAME, where);
        assert.ok(agreesBrute(board), where);
      }
      if (board.kind === 'play') assert.deepEqual(gameOf(board), GAME, where);
      // 같은 번호는 늘 같은 판이다
      assert.ok(sameBoard(generateBoard(rung.level, seed).board, board), where);
      const next = generateBoard(rung.level, nextSeed(rung.level, seed)).board;
      assert.ok(!sameBoard(next, board), where);
      if (board.kind !== 'play') assert.notDeepEqual({ ...next, seed: 0 }, { ...board, seed: 0 }, where);
    }
  }
  // 첫 바퀴는 적힌 차례다
  assert.deepEqual(generateBoard(2, 1).board.rules, SIMPLE_SETS[0]);
  assert.deepEqual(generateBoard(3, 1).board.rules, CAP_SETS[0]);
  assert.deepEqual(generateBoard(4, 1).board.rules, KEEP_SETS[0]);
  assert.equal(generateBoard(5, 2).board.rolls, 5);
  // 수준 맞추기의 작은 판: 1단계에서 네 번 굴려 50에 가깝게
  const small = generateBoard(1, 3, { small: true });
  assert.equal(small.small, true);
  assert.deepEqual([small.board.rolls, small.board.target], [4, 50]);
});

test('더 작은 판: 손으로 하기는 굴리는 수와 목표가 작은 판, 규칙 견주기는 가장 많이 모으는 규칙을 남기고 규칙을 줄인 판, 가장 좋은 규칙과 견주기는 굴리는 수를 줄인 판', () => {
  for (const rung of RUNGS) {
    for (const seed of SEEDS.slice(0, 8)) {
      const { board } = generateBoard(rung.level, seed);
      const where = `${rung.level}단계 ${seed}번`;
      const small = smallBoards(board);
      for (const item of small) assert.equal(checkBoard(item), null, where);
      if (board.kind === 'play') {
        assert.deepEqual(small.map((item) => [item.rolls, item.target, item.mult]), SMALL_GAMES.map((game) => [game.rolls, game.target, board.mult]), where);
      } else if (board.kind === 'trial') {
        if (board.rules.length === 2) assert.deepEqual(small, [], where);
        else {
          assert.equal(small.length, 1, where);
          assert.equal(small[0].rules.length, board.rules.length > 3 ? 3 : 2, where);
          assert.ok(small[0].rules.includes(bruteTop(board.rules)[0]), where);
          assert.ok(small[0].rules.every((rule) => board.rules.includes(rule)), where);
          assert.equal(modeOf(small[0]), modeOf(board), where);
          assert.ok(agreesBrute(small[0]), where);
        }
      } else {
        assert.deepEqual(small.map((item) => item.rolls), [board.rolls - 2 >= 3 ? board.rolls - 2 : board.rolls - 1], where);
      }
      // 틀의 함수는 차례대로 돌려 낸다
      const first = smallerHundred({ mode: modeOf(board), board }, 0);
      if (small.length === 0) assert.equal(first, null, where);
      else assert.ok(sameBoard(first.board, small[0]), where);
    }
  }
  // 직접 만든 판(여덟 번, 50)은 네 번에 50과 세 번에 30, 네 번에 50인 판은 세 번에 30, 세 번에 30인 판은 더 작은 판이 없다
  assert.deepEqual(smallBoards(madeBoard(8, 50, 5)).map((item) => [item.rolls, item.target]), [[4, 50], [3, 30]]);
  assert.deepEqual(smallBoards({ kind: 'play', rolls: 4, target: 50, mult: 10, seed: 1 }).map((item) => [item.rolls, item.target]), [[3, 30]]);
  assert.deepEqual(smallBoards({ kind: 'play', rolls: 3, target: 30, mult: 10, seed: 1 }), []);
  assert.equal(smallerHundred({ board: { kind: 'play', rolls: 2, target: 30, mult: 10, seed: 1 } }), null);
});

test('직접 만들기: 굴리는 수 4~8번, 목표 50·100·200, 두 배·세 배·다섯 배·열 배의 손으로 하기 판', () => {
  assert.deepEqual(MAKE_FIRST, { rolls: 6, target: 100, mult: 10 });
  assert.equal(checkBoard(madeBoard(6, 100, 10)), null);
  assert.equal(madeBoard(3, 100, 10), null);
  assert.equal(madeBoard(9, 100, 10), null);
  assert.equal(madeBoard(6, 30, 10), null);
  assert.equal(madeBoard(6, 100, 4), null);
  assert.ok(sameBoard(madeBoard(5, 50, 2), madeBoard(5, 50, 2)));
  assert.ok(!sameBoard(madeBoard(5, 50, 2), madeBoard(5, 50, 3)));
});
