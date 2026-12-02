// 공평한 규칙 만들기의 사다리: 단계마다 판이 조건에 맞는지, 안 되는 판이 셋에 하나이고 까닭이 판에 보이는지, 다시 굴리기의 가장 적은 수, 더 작은 판.
// 판 모음의 되는지와 가장 적은 수는 정의대로 찾기와 앞에서부터 쌓기(tests/helpers/brute-fairrule.js)로 다시 따진다.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { smallerFairrule } from '../src/core/smaller.js';
import { LADDER, MAKE_LEVEL, TOP_LEVEL, allBoards, generateBoard, impossibleAt, nextSeed, rungOf, smallBoards } from '../src/core/fairrule-ladder.js';
import { cellCount, checkBoard, groupsOf, sameBoard, shareTotal, solve, targetsOf } from '../src/core/fairrule.js';
import { bruteCells, brutePack } from './helpers/brute-fairrule.js';

const SEEDS = Array.from({ length: 36 }, (_, index) => index + 1);

/** 다른 방법으로 따진 되는지와 가장 적게 다시 하는 칸 */
function bruteSolve(board) {
  const total = cellCount(board.device);
  if (!board.sums) return bruteCells(total, board.shares, board.reroll);
  const targets = targetsOf(board.shares, total);
  return { possible: targets !== null && brutePack(groupsOf(board).map((group) => group.cells.length), targets), fewest: 0 };
}

test('사다리: 여섯 단계(기본 둘, 응용 둘, 도전 둘), 맨 위는 직접 만들기', () => {
  assert.deepEqual(
    LADDER.map((rung) => [rung.level, rung.tag, rung.mode]),
    [
      [1, 'basic', 'deal'],
      [2, 'basic', 'table'],
      [3, 'applied', 'maybe'],
      [4, 'applied', 'twice'],
      [5, 'challenge', 'reroll'],
      [6, 'challenge', 'make'],
    ],
  );
  assert.equal(TOP_LEVEL, 5);
  assert.equal(MAKE_LEVEL, 6);
  assert.throws(() => generateBoard(6, 1));
  assert.throws(() => generateBoard(1, 0));
  assert.throws(() => rungOf(9));
});

test('판 모음: 모두 규격에 맞고, 되는지(다시 굴리기는 가장 적게 다시 하는 칸)가 다른 방법으로 따진 것과 같다. 안 되는 판의 까닭은 남는 칸이거나 몫보다 큰 덩어리다', () => {
  for (const rung of LADDER.filter((item) => item.mode !== 'make')) {
    for (const { board, expect } of allBoards(rung)) {
      const where = `${rung.level}단계 ${JSON.stringify(board)}`;
      assert.equal(checkBoard(board), null, where);
      const found = solve(board);
      const brute = bruteSolve(board);
      assert.equal(found.possible, expect === 'yes', where);
      assert.equal(brute.possible, found.possible, where);
      if (!found.possible) assert.ok(['divide', 'big'].includes(found.reason.kind), where);
      if (board.reroll) {
        assert.equal(found.fewest, brute.fewest, where);
        assert.ok(found.fewest >= 1, where);
      }
      // 단계마다 판의 종류
      if (rung.mode === 'deal') assert.ok(['die', 'coin2', 'coin3'].includes(board.device) || board.device.startsWith('spin'), where);
      if (rung.mode === 'table') assert.ok(['dice', 'coindie'].includes(board.device), where);
      if (rung.mode !== 'twice') assert.equal(board.shares[0], 1, where);
      if (rung.mode !== 'twice') assert.equal(board.sums, false, where);
      assert.equal(board.reroll, rung.mode === 'reroll', where);
    }
  }
  // 4단계의 값으로 나눠 주는 안 되는 판에는 몫보다 큰 덩어리(동전 둘과 셋의 앞면 수를 네 색에)와 남는 칸이 모두 있다
  const kinds = rungOf(4).sumsNo.map((board) => solve(board).reason.kind);
  assert.ok(kinds.includes('big') && kinds.includes('divide'));
  assert.ok(rungOf(4).twiceYes.every((board) => board.shares[0] > 1) && rungOf(4).twiceNo.every((board) => board.shares[0] > 1));
  assert.ok([...rungOf(4).sumsYes, ...rungOf(4).sumsNo].every((board) => board.sums && board.shares[0] === 1));
});

test('첫 판: 1단계는 주사위 하나를 두 색에, 2단계는 36칸을 여섯 색에, 처음 만나는 안 되는 판(3단계 2번)은 주사위 하나를 네 색에, 5단계 첫 판도 주사위 하나를 네 색에', () => {
  const at = (level, seed) => generateBoard(level, seed).board;
  assert.deepEqual(at(1, 1), { device: 'die', shares: [1, 1], sums: false, reroll: false });
  assert.deepEqual(generateBoard(1, 9, { small: true }).board, at(1, 1));
  assert.deepEqual(at(2, 1), { device: 'dice', shares: [1, 1, 1, 1, 1, 1], sums: false, reroll: false });
  assert.deepEqual(at(3, 2), { device: 'die', shares: [1, 1, 1, 1], sums: false, reroll: false });
  assert.deepEqual(solve(at(3, 2)).reason, { kind: 'divide', left: 2 });
  assert.deepEqual(at(4, 1), { device: 'die', shares: [2, 1], sums: false, reroll: false });
  assert.deepEqual(at(4, 6), { device: 'coin2', shares: [1, 1, 1, 1], sums: true, reroll: false });
  assert.deepEqual(at(5, 1), { device: 'die', shares: [1, 1, 1, 1], sums: false, reroll: true });
  assert.equal(solve(at(5, 1)).fewest, 2);
});

test('판마다: 같은 번호는 같은 판, 안 되는 판은 3, 4단계에만 셋에 하나(연달아 나오지 않는다), 4단계는 몫이 다른 판과 값으로 나눠 주는 판이 번갈아 나온다', () => {
  for (let level = 1; level <= TOP_LEVEL; level++) {
    const rung = rungOf(level);
    let no = 0;
    let before = false;
    for (const seed of SEEDS) {
      const where = `${level}단계 ${seed}번`;
      const { board } = generateBoard(level, seed);
      assert.deepEqual(generateBoard(level, seed).board, board, where);
      const impossible = !solve(board).possible;
      assert.equal(impossible, impossibleAt(rung, seed), where);
      assert.ok(!(impossible && before), where);
      before = impossible;
      if (impossible) no += 1;
      if (level === 4) assert.equal(board.sums, seed % 2 === 0, where);
    }
    assert.equal(no, ['maybe', 'twice'].includes(rung.mode) ? SEEDS.length / 3 : 0, `${level}단계`);
  }
});

test('다음 판 번호는 방금 한 판과 다른 판을 낸다', () => {
  for (let level = 1; level <= TOP_LEVEL; level++) {
    for (const seed of SEEDS.slice(0, 14)) assert.ok(!sameBoard(generateBoard(level, nextSeed(level, seed)).board, generateBoard(level, seed).board), `${level}단계 ${seed}번`);
  }
  assert.equal(nextSeed(6, 3), 4);
});

test('더 작은 판: 색이 하나 적거나 칸이 더 적은 판. 되는 판에서는 되는 판만, 안 되는 판에서는 되는 판부터 번갈아 낸다', () => {
  for (let level = 1; level <= TOP_LEVEL; level++) {
    for (const seed of SEEDS.slice(0, 12)) {
      const where = `${level}단계 ${seed}번`;
      const { board } = generateBoard(level, seed);
      const from = solve(board);
      const lists = smallBoards({ board });
      for (const turn of [0, 1, 2, 3]) {
        const small = smallerFairrule({ mode: rungOf(level).mode, board }, turn);
        if (small === null) {
          assert.equal(lists.yes.length + (from.possible ? 0 : lists.no.length), 0, where);
          continue;
        }
        const b = small.board;
        assert.equal(checkBoard(b), null, where);
        assert.deepEqual(smallerFairrule({ board }, turn), small, where);
        assert.ok(cellCount(b.device) < cellCount(board.device) || b.shares.length < board.shares.length, where);
        assert.ok(cellCount(b.device) >= shareTotal(b.shares), where);
        assert.equal(b.sums, board.sums, where);
        assert.equal(b.reroll, board.reroll, where);
        assert.equal(b.shares[0], board.shares[0], where);
        if (from.possible) assert.ok(solve(b).possible, where);
        if (b.reroll) assert.ok(solve(b).fewest >= 1, where);
      }
      if (!from.possible && lists.yes.length > 0 && lists.no.length > 0) {
        assert.equal(solve(smallerFairrule({ board }, 0).board).possible, true, where);
        assert.equal(solve(smallerFairrule({ board }, 1).board).possible, false, where);
      }
    }
  }
  // 주사위 하나를 네 색에(안 되는 판)는 세 색의 판(되는 판)부터
  assert.deepEqual(smallerFairrule({ board: generateBoard(3, 2).board }, 0).board, { device: 'die', shares: [1, 1, 1], sums: false, reroll: false });
  // 동전 둘을 두 색에는 더 줄일 수 없다
  assert.equal(smallerFairrule({ board: generateBoard(1, 2).board }, 0), null);
  assert.equal(smallerFairrule({ board: null }), null);
});
