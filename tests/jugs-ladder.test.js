// 통 세 개로 물 재기의 사다리와 판 내기, 더 작은 판: 단계마다 판의 종류(수도, 통 수, 두 통에 나누기), 되는 판과 안 되는 판의 차례,
// 안 되는 판의 까닭을 아이가 볼 수 있는지(통의 크기가 모두 2씩이나 3씩 뛰어 세는 수인데 만들 양은 아니다) 본다.
// 되는지와 가장 적은 붓기 수는 다른 방법(tests/helpers/brute-jugs.js)으로 다시 따진다.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { FAMOUS, FIRST, FIRST_NO, LADDER, MAKE_LEVEL, TOP_LEVEL, famous, generateBoard, impossibleAt, kindAt, kindOf, madeBoard, nextSeed, rungOf, smallBoards } from '../src/core/jugs-ladder.js';
import { boardKey, checkBoard, divisorOf, reached, solve } from '../src/core/jugs.js';
import { smallerJugs } from '../src/core/smaller.js';
import { bruteSolve } from './helpers/brute-jugs.js';

const SEEDS = Array.from({ length: 60 }, (_, index) => index + 1);
const inRange = (value, [lo, hi]) => value >= lo && value <= hi;
const sorted = (sizes) => sizes.slice().sort((a, b) => a - b);

test('사다리: 여섯 단계, 표시는 기본·기본·응용·응용·도전·도전, 맨 위는 직접 만들기', () => {
  assert.deepEqual(LADDER.map((rung) => rung.level), [1, 2, 3, 4, 5, 6]);
  assert.deepEqual(LADDER.map((rung) => rung.tag), ['basic', 'basic', 'applied', 'applied', 'challenge', 'challenge']);
  assert.deepEqual(LADDER.map((rung) => rung.mode), ['two', 'closed', 'maybe', 'limit', 'big', 'make']);
  assert.equal(TOP_LEVEL, 5);
  assert.equal(MAKE_LEVEL, 6);
  assert.throws(() => generateBoard(6, 1));
  assert.throws(() => generateBoard(1, 0));
  assert.throws(() => rungOf(9));
});

test('판 번호 1~60: 같은 번호는 같은 판, 규격에 맞고, 처음부터 만들 양이 든 판과 잘 알려진 통의 짝이 없다. 가장 적은 수는 다른 방법과 같고 단계의 범위 안이다', () => {
  for (let level = 1; level <= TOP_LEVEL; level++) {
    const rung = rungOf(level);
    for (const seed of SEEDS) {
      const { board } = generateBoard(level, seed);
      const where = `${level}단계 ${seed}번 ${boardKey(board)}`;
      assert.equal(checkBoard(board), null, where);
      assert.deepEqual(generateBoard(level, seed).board, board, where);
      assert.ok(!reached(board, board.start), where);
      assert.ok(!famous(board) && !FAMOUS.includes(sorted(board.sizes).join()), where);
      assert.deepEqual(board.sizes, sorted(board.sizes), where);
      assert.equal(new Set(board.sizes).size, board.sizes.length, where);
      const found = solve(board);
      const brute = bruteSolve(board);
      assert.equal(found.min, brute.min, where);
      assert.equal(found.possible, !impossibleAt(rung, seed), where);
      assert.equal(board.limit !== null, rung.mode === 'limit', where);
      // 판의 종류
      if (rung.mode === 'two') assert.ok(board.tap && board.sizes.length === 2 && Math.max(...board.sizes) <= 9, where);
      if (rung.mode === 'closed') assert.ok(!board.tap && board.sizes.length === 3 && inRange(board.sizes[2], [6, 10]) && board.two === (seed % 3 === 0), where);
      if (rung.mode === 'maybe') assert.ok(board.tap && board.sizes.length === (seed % 2 === 0 ? 2 : 3) && Math.max(...board.sizes) <= 10, where);
      if (rung.mode === 'limit' || rung.mode === 'big') {
        const kind = kindAt(seed);
        assert.equal(board.tap, kind !== 'closed', where);
        assert.equal(board.sizes.length, kind === 'tap2' ? 2 : 3, where);
      }
      if (board.two) assert.equal(board.goal * 2, board.sizes[2], where);
      if (!board.two) assert.ok(!board.sizes.includes(board.goal) && board.goal < Math.max(...board.sizes), where);
      if (!found.possible) {
        // 안 되는 판: 통의 크기가 모두 2씩이나 3씩 뛰어 세는 수이고, 만들 양은 아니다(나온 양에 점을 찍으면 보이는 까닭)
        assert.equal(found.reason, 'divisor', where);
        assert.ok([2, 3].includes(divisorOf(board)), where);
        assert.notEqual(board.goal % divisorOf(board), 0, where);
        assert.ok(board.goal < Math.max(...board.sizes), where);
        continue;
      }
      if (level === 1 && seed === 1) continue;
      assert.ok(inRange(found.min, rung.min), `${where}: ${found.min}번`);
      if (rung.mode === 'limit') assert.equal(board.limit, found.min, where);
      // 될까요 안 될까요?의 되는 판은 반쯤이 뛰어 세는 통이다(통만 보고 찍을 수 없다)
      if (rung.mode === 'maybe') assert.equal(divisorOf(board) >= 2, [0, 3, 5].includes(seed % 6), where);
    }
  }
});

test('안 되는 판은 3단계에만 여섯 판에 둘이고 연달아 나오지 않는다. 첫 판과 첫 안 되는 판', () => {
  for (const rung of LADDER.filter((item) => item.mode !== 'make')) {
    const pattern = SEEDS.map((seed) => !solve(generateBoard(rung.level, seed).board).possible);
    if (!rung.mixesNo) {
      assert.ok(pattern.every((no) => !no), `${rung.level}단계`);
      continue;
    }
    assert.equal(rung.level, 3);
    assert.equal(pattern.filter(Boolean).length, 20);
    assert.ok(pattern.every((no, index) => !(no && pattern[index + 1])));
    assert.equal(pattern[0], false);
  }
  assert.deepEqual(generateBoard(1, 1).board, FIRST);
  assert.deepEqual(FIRST, { sizes: [3, 7], start: [0, 0], tap: true, goal: 4, two: false, limit: null });
  assert.equal(bruteSolve(FIRST).min, 2);
  assert.deepEqual(generateBoard(3, 2).board, FIRST_NO);
  assert.deepEqual(bruteSolve(FIRST_NO).reach, [0, 2, 4, 6]);
  assert.equal(bruteSolve(FIRST_NO).possible, false);
  // 수준 맞추기의 작은 판은 첫 판이다
  assert.deepEqual(generateBoard(1, 7, { small: true }).board, FIRST);
  // 다음 판 번호는 같은 판을 건너뛴다
  for (let level = 1; level <= TOP_LEVEL; level++) {
    for (const seed of SEEDS.slice(0, 20)) assert.notEqual(boardKey(generateBoard(level, nextSeed(level, seed)).board), boardKey(generateBoard(level, seed).board));
  }
  // 5단계는 모두 6번 넘게 부어야 하고, 두 통에 나누는 판도 있다
  assert.ok(SEEDS.some((seed) => generateBoard(5, seed).board.two));
});

test('직접 만든 판: 수도 있는 판은 빈 통에서, 닫힌 판은 가장 큰 통이 가득. 두 통에 나누기의 만들 양은 가장 큰 통의 반', () => {
  assert.deepEqual(madeBoard({ sizes: [4, 9], tap: true, goal: 6, two: false }), { sizes: [4, 9], start: [0, 0], tap: true, goal: 6, two: false, limit: null });
  assert.deepEqual(madeBoard({ sizes: [3, 5, 10], tap: false, goal: 1, two: true }), { sizes: [3, 5, 10], start: [0, 0, 10], tap: false, goal: 5, two: true, limit: null });
  assert.deepEqual(madeBoard({ sizes: [7, 2], tap: false, goal: 1, two: false }).start, [7, 0]);
});

test('더 작은 판: 같은 종류에 통이 더 작고, 되는 판에서는 가장 적은 수가 많지 않은 되는 판, 안 되는 판에서는 같은 까닭으로 안 되는 판과 번갈아', () => {
  const sizeSum = (board) => board.sizes.reduce((a, b) => a + b, 0);
  let none = 0;
  for (let level = 1; level <= TOP_LEVEL; level++) {
    for (const seed of SEEDS.slice(0, 30)) {
      const { board } = generateBoard(level, seed);
      const from = solve(board);
      const { yes, no } = smallBoards({ board });
      const where = `${level}단계 ${seed}번 ${boardKey(board)}`;
      if (yes.length === 0) none += 1;
      for (const small of [...yes, ...no]) {
        assert.equal(checkBoard(small), null, where);
        assert.equal(small.tap, board.tap, where);
        assert.equal(small.sizes.length, board.sizes.length, where);
        assert.equal(small.two, board.two, where);
        assert.ok(sizeSum(small) < sizeSum(board) && Math.max(...small.sizes) <= Math.max(...board.sizes), where);
        assert.ok(!famous(small), where);
      }
      for (const small of yes) {
        const found = bruteSolve(small);
        assert.ok(found.possible && found.min >= 2, where);
        if (from.possible) assert.ok(found.min <= from.min, where);
        assert.equal(small.limit, board.limit === null ? null : found.min, where);
      }
      if (from.possible) assert.equal(no.length, 0, where);
      for (const small of no) assert.equal(kindOf(small), kindOf(board), where);
      // 2씩 뛰어 세는 가장 작은 통(2, 4리터나 2, 4, 6리터)이면 같은 까닭으로 안 되는 더 작은 판이 없다
      if (!from.possible) assert.ok(no.length > 0 || ['2,4', '2,4,6'].includes(board.sizes.join()), where);
      // 같은 판에서는 같은 작은 판. 안 되는 판에서는 되는 판부터 번갈아
      for (const turn of [0, 1, 2, 3]) {
        const picked = smallerJugs({ mode: rungOf(level).mode, board }, turn);
        assert.deepEqual(smallerJugs({ mode: rungOf(level).mode, board }, turn), picked, where);
        if (!picked) continue;
        const possible = solve(picked.board).possible;
        if (from.possible || (turn % 2 === 0 && yes.length > 0) || no.length === 0) assert.equal(possible, true, `${where} ${turn}번째`);
        else assert.equal(possible, false, `${where} ${turn}번째`);
      }
    }
  }
  assert.ok(none <= 5, `작은 판이 없는 판 ${none}개`);
  assert.equal(smallerJugs({ board: null }), null);
});
