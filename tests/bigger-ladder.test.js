// 어느 쪽이 클까의 사다리, 판 내기, 더 작은 판. 판마다 선생님이 하는 말(큰 쪽, 숫자의 개수)과 단계의 약속을 세로 곱셈과 소인수로 다시 센다.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { BOARDS, FIRST_MAKE, LADDER, MAKE_BASE, MAKE_LEVEL, MAKE_TIMES, TOP_LEVEL, generateBoard, madeBoard, nextSeed, rungOf, smallBoards, smallerItems, solveOnce } from '../src/core/bigger-ladder.js';
import { checkBoard, explain, rootSide } from '../src/core/bigger.js';
import { smallerBigger } from '../src/core/smaller.js';
import { bruteAnswer, powerDigits, primeKey } from './helpers/brute-bigger.js';

const digitsOf = ([base, times]) => powerDigits(base, times).length;
const gcd = (a, b) => (b === 0 ? a : gcd(b, a % b));
/** 판의 물음마다 [물음, 단계] */
const all = () => Object.entries(BOARDS).flatMap(([level, list]) => list.flatMap((board) => board.items.map((item) => [item, Number(level), board])));

test('사다리: 여섯 단계, 맨 위는 직접 만들기. 기본·기본·응용·응용·도전·도전', () => {
  assert.deepEqual(LADDER.map((rung) => rung.level), [1, 2, 3, 4, 5, 6]);
  assert.deepEqual(LADDER.map((rung) => rung.tag), ['basic', 'basic', 'applied', 'applied', 'challenge', 'challenge']);
  assert.deepEqual(LADDER.map((rung) => rung.mode), ['small', 'one', 'regroup', 'thousand', 'tough', 'make']);
  assert.equal(TOP_LEVEL, 5);
  assert.equal(MAKE_LEVEL, 6);
  assert.throws(() => generateBoard(6, 1));
  assert.throws(() => generateBoard(1, 0));
  assert.throws(() => rungOf(7));
});

test('정해 둔 판: 모두 규격에 맞고 물음이 셋이다. 풀이 프로그램의 큰 쪽과 숫자의 개수가 세로 곱셈으로 센 것과 같다', () => {
  for (const [level, list] of Object.entries(BOARDS)) {
    assert.ok(list.length >= 4, `${level}단계`);
    for (const board of list) {
      assert.equal(checkBoard(board), null, JSON.stringify(board));
      assert.equal(board.items.length, 3);
      const solution = solveOnce(board);
      assert.equal(solution.possible, true);
      board.items.forEach((item, index) => {
        const told = solution.items[index];
        if (item.ask === 'digits') {
          assert.equal(told.digits, digitsOf(item.sides[0]));
          return;
        }
        assert.equal(told.answer, bruteAnswer(...item.sides));
        assert.deepEqual(told.digits, item.sides.map(digitsOf));
        // 같다고 하는 것은 소인수의 개수가 같을 때뿐이다
        assert.equal(told.answer === 'same', primeKey(item.sides[0]) === primeKey(item.sides[1]));
      });
    }
  }
});

test('단계의 약속: 1단계는 세 자리까지이고 판마다 같은 수가 하나, 2단계는 하나만 다르다가 셋째는 둘 다 큰 쪽, 3단계는 같은 곱하는 수로 바꿀 수 있다', () => {
  for (const board of BOARDS[1]) {
    for (const item of board.items) assert.ok(item.sides.every((side) => digitsOf(side) <= 3), JSON.stringify(item));
    assert.equal(board.items.filter((item) => bruteAnswer(...item.sides) === 'same').length, 1);
  }
  // 첫 판은 2를 5번(32)과 5를 2번(25)에서 시작한다
  assert.deepEqual(generateBoard(1, 1).board.items[0].sides, [[2, 5], [5, 2]]);
  for (const board of BOARDS[2]) {
    const [first, second, third] = board.items.map((item) => item.sides);
    for (const [[b1, n1], [b2, n2]] of [first, second]) assert.ok((b1 === b2) !== (n1 === n2));
    const [[b1, n1], [b2, n2]] = third;
    assert.ok(b1 !== b2 && n1 !== n2 && (b1 > b2) === (n1 > n2), JSON.stringify(third));
  }
  for (const board of BOARDS[3]) {
    for (const item of board.items) {
      const [a, b] = item.sides;
      assert.notEqual(a[0], b[0]);
      assert.equal(rootSide(a)[0], rootSide(b)[0], JSON.stringify(item));
    }
    assert.equal(board.items.filter((item) => bruteAnswer(...item.sides) === 'same').length, 1);
  }
});

test('4단계: 가운데쯤에 숫자 세기 물음(2를 10번, 20번 … 곱한 수)이 하나씩, 고르기는 2·4·8을 곱한 수와 10을 곱한 수다. 2를 10k번은 숫자가 3k + 1개다', () => {
  for (const board of BOARDS[4]) {
    const counts = board.items.filter((item) => item.ask === 'digits');
    assert.equal(counts.length, 1);
    const [[base, times]] = counts[0].sides;
    assert.equal(base, 2);
    assert.equal(times % 10, 0);
    for (const item of board.items.filter((entry) => entry.ask === 'pick')) {
      const bases = item.sides.map(([b]) => b).sort((x, y) => x - y);
      assert.ok([2, 4, 8].includes(bases[0]) && bases[1] === 10, JSON.stringify(item));
    }
  }
  for (let k = 1; k <= 9; k++) assert.equal(digitsOf([2, 10 * k]), 3 * k + 1);
  // 2를 10번은 1024(천보다 조금 크다), 10을 n번은 1 뒤에 0이 n개다
  assert.equal(powerDigits(2, 10).reverse().join(''), '1024');
  for (let n = 1; n <= 20; n++) assert.equal(digitsOf([10, n]), n + 1);
});

test('5단계: 곱하는 수도 횟수도 다르고 한쪽이 둘 다 크지 않다. 같은 곱하는 수로 바꿀 수 없고, 똑같은 묶음 수로 나눈 묶음 하나가 천 남짓까지라 견주어 볼 수 있다', () => {
  for (const board of BOARDS[5]) {
    for (const item of board.items) {
      const [a, b] = item.sides;
      const told = explain(a, b);
      assert.ok(a[0] !== b[0] && a[1] !== b[1]);
      assert.equal(told.both, false, JSON.stringify(item));
      assert.equal(told.root, null);
      const m = gcd(a[1], b[1]);
      assert.ok(m >= 2);
      const groupA = powerDigits(a[0], a[1] / m);
      const groupB = powerDigits(b[0], b[1] / m);
      assert.ok(groupA.length <= 4 && groupB.length <= 4, JSON.stringify(item));
      // 묶음 하나끼리의 차례가 두 수의 차례다(곱하는 수가 큰 쪽이나 횟수가 많은 쪽 하나는 늘 진다)
      const order = bruteAnswer([a[0], a[1] / m], [b[0], b[1] / m]);
      assert.equal(order, bruteAnswer(a, b));
      assert.notEqual(order, 'same');
    }
  }
});

test('판 내기: 같은 번호는 늘 같은 판이고, 이웃한 번호는 다른 판이다. 맨 아래 단계의 작은 판은 1번 판이다', () => {
  for (const rung of LADDER.filter((item) => item.mode !== 'make')) {
    for (let seed = 1; seed <= 12; seed++) {
      const made = generateBoard(rung.level, seed);
      assert.deepEqual(made, generateBoard(rung.level, seed));
      assert.notDeepEqual(made.board, generateBoard(rung.level, nextSeed(rung.level, seed)).board);
    }
  }
  assert.deepEqual(generateBoard(1, 3, { small: true }).board, generateBoard(1, 1).board);
  assert.equal(generateBoard(2, 3, { small: true }).small, false);
});

test('더 작은 판: 곱하는 수는 그대로, 횟수만 줄어 숫자가 적다. 큰 쪽(같아요)이 그대로이고 같은 판에는 늘 같은 작은 판이 나온다', () => {
  let none = 0;
  for (const [level, list] of Object.entries(BOARDS)) {
    for (const board of list) {
      for (const turn of [0, 1, 2]) {
        const small = smallerBigger({ mode: rungOf(Number(level)).mode, board }, turn);
        if (!small) {
          none += turn === 0 ? 1 : 0;
          assert.equal(smallBoards({ board }).yes.length, 0);
          continue;
        }
        assert.equal(checkBoard(small.board), null);
        assert.deepEqual(smallerBigger({ board }, turn), small);
        for (const item of small.board.items) {
          // 원래 판의 물음 가운데 같은 곱하는 수의 물음이 있고, 그것보다 숫자가 적고 답이 같다
          const from = board.items.find((origin) => origin.ask === item.ask && origin.sides.every((side, index) => side[0] === item.sides[index][0] && side[1] >= item.sides[index][1]) && smallerItems(origin).some((entry) => JSON.stringify(entry) === JSON.stringify(item)));
          assert.ok(from, `${level}단계 ${JSON.stringify(item)}`);
          assert.ok(Math.max(...item.sides.map(digitsOf)) < Math.max(...from.sides.map(digitsOf)));
          assert.ok(item.sides.every(([, times]) => times >= 2));
          if (item.ask === 'pick') assert.equal(bruteAnswer(...item.sides), bruteAnswer(...from.sides));
        }
        // 한 판 안에 같은 물음이 두 번 나오지 않는다
        assert.equal(new Set(small.board.items.map((item) => JSON.stringify(item))).size, small.board.items.length);
      }
    }
  }
  // 1단계의 판은 대개 더 줄일 수 없다(세 자리까지인 수다)
  assert.ok(none >= 2 && none <= 5, `없는 판 ${none}개`);
  // 똑같은 묶음 수로 나눈 꼴: 2를 100번과 3을 60번 → 2를 5번과 3을 3번(32와 27), 그다음 2를 10번과 3을 6번
  const tough = smallBoards({ board: BOARDS[5][0] }).yes;
  assert.deepEqual(tough[0].items[0].sides, [[2, 5], [3, 3]]);
  assert.deepEqual(tough[1].items[0].sides, [[2, 10], [3, 6]]);
  // 같은 곱하는 수로 바꿀 수 있는 판은 바꾼 두 횟수의 차이가 같게 줄인다: 4를 5번과 2를 9번(2를 10번과 9번) → 4를 2번과 2를 3번
  assert.deepEqual(smallerItems({ ask: 'pick', sides: [[4, 5], [2, 9]] })[0].sides, [[4, 2], [2, 3]]);
  assert.equal(smallerBigger({ board: null }), null);
});

test('직접 만든 판: 고른 두 수를 견주는 물음 하나. 직접 만들기의 끝 안에서 모든 판이 규격에 맞는다', () => {
  assert.deepEqual(madeBoard([2, 10], [10, 3]), { items: [{ ask: 'pick', sides: [[2, 10], [10, 3]] }] });
  assert.deepEqual(FIRST_MAKE, [[2, 10], [10, 3]]);
  assert.deepEqual([MAKE_BASE, MAKE_TIMES], [[2, 20], [2, 100]]);
  for (const base of [MAKE_BASE[0], 7, MAKE_BASE[1]]) {
    for (const times of [MAKE_TIMES[0], 33, MAKE_TIMES[1]]) assert.equal(checkBoard(madeBoard([base, times], [MAKE_BASE[1], MAKE_TIMES[1]])), null);
  }
});
