// 끊긴 내기 나누기의 사다리와 판 내기, 직접 만들기의 말, 더 작은 판 점검.
// 판마다 경우의 수는 면의 줄을 모두 늘어놓는 다른 코드(tests/helpers/brute-stake.js)로, 첫 1,000번은 같은 시드 난수로 다시 해 본다.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { CHANCES, DIE_SETS, FEW_SETS, LADDER, LONG_SETS, MAKE_FIRST, MAKE_LEVEL, ONE_SETS, SMALL_FIRST, TOP_LEVEL, WINS_SETS, generateBoard, madeAnswer, madeBoard, nextSeed, rungOf, smallBoards } from '../src/core/stake-ladder.js';
import { LIMITS, MANY, byWinsOf, checkBoard, fairOf, layOf, restOf, sameBoard, waysOf } from '../src/core/stake.js';
import { smallerStake } from '../src/core/smaller.js';
import { fill } from '../src/core/text.js';
import { bruteRest, bruteTally, bruteWays } from './helpers/brute-stake.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const T = JSON.parse(readFileSync(resolve(ROOT, 'src/content/stake.json'), 'utf8'));
const SEEDS = Array.from({ length: 21 }, (_, index) => index + 1);
const RUNGS = LADDER.filter((rung) => rung.mode !== 'make');

test('사다리: 여섯 단계, 맨 위는 직접 만들기. 단계의 종류와 표시', () => {
  assert.deepEqual(LADDER.map((rung) => rung.mode), ['one', 'few', 'wins', 'long', 'die', 'make']);
  assert.deepEqual(LADDER.map((rung) => rung.tag), ['basic', 'basic', 'applied', 'applied', 'challenge', 'challenge']);
  assert.equal(TOP_LEVEL, 5);
  assert.equal(MAKE_LEVEL, 6);
  assert.throws(() => generateBoard(6, 1));
  assert.throws(() => generateBoard(1, 0));
  assert.throws(() => rungOf(9));
});

test('판 모음: 사탕은 경우의 수대로 꼭 맞게 나누어지고, 단계마다의 조건을 지킨다', () => {
  const all = [...ONE_SETS, ...FEW_SETS, ...WINS_SETS, ...LONG_SETS, ...DIE_SETS];
  for (const values of all) {
    const board = { kind: values.sides === 6 ? 'die' : 'made', ...values, seed: 1 };
    assert.equal(checkBoard(board), null, JSON.stringify(values));
    assert.ok(fairOf(board).whole, JSON.stringify(values));
    // 처음에 반씩 놓을 수 있게 사탕은 짝수다
    assert.equal(values.prize % 2, 0, JSON.stringify(values));
    assert.ok(values.prize <= 32);
  }
  // 한 판 더 이기면: 한 사람은 한 판만 더, 다른 사람은 많아야 두 판
  for (const values of ONE_SETS) {
    const need = [values.goal - values.a, values.goal - values.b].sort();
    assert.equal(need[0], 1);
    assert.ok(need[1] <= 2);
  }
  // 두세 판 남은 내기: 끝까지 다 던지면 2~4판이라 줄로 늘어놓는다
  for (const values of FEW_SETS) {
    assert.ok(bruteRest(values) >= 2 && bruteRest(values) <= 4);
    assert.equal(layOf(values), 'rows');
  }
  // 이긴 판 수대로?: 이긴 판 수대로 나눈 것도 꼭 맞고, 경우의 수대로 나눈 것과 다르다
  for (const values of WINS_SETS) {
    const wins = byWinsOf(values);
    assert.ok(wins.whole);
    assert.notEqual(wins.first, fairOf(values).first, JSON.stringify(values));
  }
  // 긴 내기: 먼저 5~7판
  for (const values of LONG_SETS) assert.ok(values.goal >= 5);
  assert.deepEqual(LONG_SETS[0], { goal: 7, a: 6, b: 4, prize: 24, sides: 2, mine: 1 });
  // 주사위로 정하면: 36칸 안에 늘어놓을 수 있다
  for (const values of DIE_SETS) {
    assert.equal(values.sides, 6);
    assert.equal(layOf(values), 'grid');
  }
});

test('판 내기: 같은 번호는 같은 판, 종류가 단계와 같고, 첫 1,000번이 셈에 가깝다(다른 코드로 다시 해 본다)', () => {
  for (const rung of RUNGS) {
    for (const seed of SEEDS) {
      const { board } = generateBoard(rung.level, seed);
      assert.equal(checkBoard(board), null);
      assert.equal(board.kind, rung.mode);
      assert.deepEqual(generateBoard(rung.level, seed).board, board);
      const ways = bruteWays(board);
      assert.deepEqual(waysOf(board), ways);
      const { first } = bruteTally(board, MANY, board.seed);
      assert.ok(Math.abs(first * ways.cases - MANY * ways.first) < 15 * ways.cases, `${rung.level}단계 ${seed}번: ${first}`);
    }
  }
  // 첫 판: 먼저 2판 이기기의 1 대 0, 사탕 12개(4가지 가운데 3가지, 9개와 3개)
  const first = generateBoard(1, 1).board;
  assert.deepEqual([first.goal, first.a, first.b, first.prize], [2, 1, 0, 12]);
  assert.deepEqual([fairOf(first).first, fairOf(first).second], [9, 3]);
  // 긴 내기의 첫 판: 먼저 7판 이기기의 6 대 4, 사탕 24개(8가지 가운데 7가지, 21개와 3개)
  const long = generateBoard(4, 1).board;
  assert.deepEqual([long.goal, long.a, long.b, fairOf(long).first], [7, 6, 4, 21]);
  // 수준 맞추기의 작은 판: 한 판만 하면 끝난다
  const small = generateBoard(1, 3, { small: true });
  assert.equal(small.small, true);
  assert.equal(restOf(small.board), 1);
  assert.deepEqual({ goal: small.board.goal, a: small.board.a, b: small.board.b }, { goal: SMALL_FIRST.goal, a: SMALL_FIRST.a, b: SMALL_FIRST.b });
  assert.equal(generateBoard(2, 3, { small: true }).small, false);
});

test('다음 판 번호: 판의 값이 같은 판은 건너뛴다', () => {
  for (const rung of RUNGS) {
    for (const seed of SEEDS) {
      const now = generateBoard(rung.level, seed).board;
      const next = generateBoard(rung.level, nextSeed(rung.level, seed)).board;
      assert.ok(!sameBoard({ ...now, seed: 0 }, { ...next, seed: 0 }), `${rung.level}단계 ${seed}번`);
    }
  }
});

test('직접 만들기: 범위 안의 값만 판이 되고, 선생님의 말은 대본에 있으며 다른 방법으로 센 것과 같다', () => {
  assert.deepEqual(MAKE_FIRST, { goal: 3, a: 2, b: 1, prize: 12, chance: 0 });
  assert.equal(madeBoard({ ...MAKE_FIRST, a: 3 }), null);
  assert.equal(madeBoard({ ...MAKE_FIRST, chance: 3 }), null);
  assert.equal(madeBoard({ ...MAKE_FIRST, prize: LIMITS.maxPrize + 1 }), null);
  assert.equal(madeBoard({ ...MAKE_FIRST, goal: 8 }), null);
  assert.equal(CHANCES.length, T.make.chances.length);
  const keys = new Set();
  for (let goal = 2; goal <= 7; goal++) {
    for (let a = 0; a < goal; a++) {
      for (let b = 0; b < goal; b++) {
        for (let chance = 0; chance < CHANCES.length; chance++) {
          for (const prize of [12, 13]) {
            const board = madeBoard({ goal, a, b, prize, chance });
            assert.ok(board, JSON.stringify({ goal, a, b, prize, chance }));
            const answer = madeAnswer(board);
            for (const part of answer.parts) {
              keys.add(part.key);
              assert.ok(typeof T.make[part.key] === 'string', part.key);
              assert.ok(fill(T.make[part.key], part.values).length > 0);
            }
            // 늘어놓을 수 있는 크기면 면의 줄을 모두 늘어놓아 다시 센다
            const exact = board.sides ** restOf(board) <= 4096 ? bruteWays(board) : waysOf(board);
            const cases = answer.parts[0];
            assert.deepEqual([cases.values.total, cases.values.k, cases.values.n], [exact.cases, exact.first, exact.second]);
            const share = answer.parts[1];
            if (share.key === 'fair') assert.equal(share.values.k * exact.cases, prize * exact.first);
            else assert.ok(Math.abs(share.values.k * exact.cases - prize * exact.first) * 2 <= exact.cases);
            const many = answer.parts.at(-1);
            assert.equal(many.key, 'many');
            assert.equal(many.values.k, bruteTally(board, MANY, board.seed).first);
          }
        }
      }
    }
  }
  assert.deepEqual([...keys].sort(), ['cases', 'cases-die', 'fair', 'fair-not', 'fair-tie', 'many', 'unit'].sort());
  // 처음 값의 말: 4가지 가운데 3가지, 9개와 3개
  const first = madeAnswer(madeBoard(MAKE_FIRST));
  assert.deepEqual(first.parts.slice(0, 2), [
    { key: 'cases', values: { total: 4, k: 3, n: 1, no: 2 } },
    { key: 'fair', values: { total: 12, k: 9, n: 3 } },
  ]);
});

test('더 작은 판: 남은 판이 더 적고, 사탕이 꼭 맞게 나누어진다. 한 판씩만 남은 판에는 없다', () => {
  for (const rung of RUNGS) {
    for (const seed of SEEDS.slice(0, 7)) {
      const { board } = generateBoard(rung.level, seed);
      const list = smallBoards(board);
      for (const item of list) {
        assert.equal(checkBoard(item), null);
        assert.ok(restOf(item) < restOf(board));
        assert.ok(fairOf(item).whole);
        assert.equal(item.sides, board.sides);
        assert.equal(item.mine, board.mine);
        if (item.kind === 'wins') assert.ok(byWinsOf(item).whole);
      }
      if (restOf(board) === 1) assert.equal(list.length, 0);
      else assert.ok(list.length >= 1);
      const picked = smallerStake({ mode: board.kind, board }, 0);
      if (list.length === 0) assert.equal(picked, null);
      else assert.ok(sameBoard(picked.board, list[0]));
    }
  }
  assert.equal(smallerStake({ board: null }), null);
});
