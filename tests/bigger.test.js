// 어느 쪽이 클까의 셈(src/core/bigger.js)을 다른 방법으로 다시 센다: 큰 수는 숫자 배열의 세로 곱셈으로, 같은지는 소인수의 개수로,
// 숫자의 개수는 10으로 거듭 나누어. 묶어 보기의 사실(묶음 수, 남는 개수, 묶음 하나의 값)과 까닭(같은 곱하는 수로 바꾸기, 똑같은 묶음 수)도 본다.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { MAX_BASE, MAX_DIGITS, MAX_TIMES, checkBoard, chunksOf, compareSides, copyBoard, digitsOf, explain, groupOf, powerOf, readItem, rootOf, rootSide, sideDigits, solve } from '../src/core/bigger.js';
import { createRng, randInt } from '../src/core/rng.js';
import { bruteAnswer, compareDigits, digitsByDivision, powerDigits, primeKey, textOf, timesDigits } from './helpers/brute-bigger.js';

test('곱한 수와 숫자의 개수: 곱하는 수 2~30, 횟수 1~100 모두가 세로 곱셈, 10으로 거듭 나누기와 같다', () => {
  for (let base = 2; base <= MAX_BASE; base++) {
    let digits = [1];
    for (let times = 1; times <= MAX_TIMES; times++) {
      digits = timesDigits(digits, powerDigits(base, 1));
      const value = powerOf(base, times);
      assert.equal(value.toString(), textOf(digits), `${base}^${times}`);
      assert.equal(digitsOf(value), digits.length);
      assert.equal(digitsByDivision(value), sideDigits([base, times]));
    }
  }
  // 직접 만들기의 가장 큰 수(20을 100번)는 숫자가 131개라 판의 위 끝 안이다
  assert.equal(sideDigits([20, 100]), 131);
  assert.ok(131 <= MAX_DIGITS);
});

test('큰 쪽: 작은 수끼리는 모두, 큰 수는 시드 난수로 고른 2000쌍을 세로 곱셈으로 견준 것과 같다', () => {
  for (let b1 = 2; b1 <= 10; b1++) {
    for (let n1 = 1; n1 <= 10; n1++) {
      for (let b2 = 2; b2 <= 10; b2++) {
        for (let n2 = 1; n2 <= 10; n2++) assert.equal(compareSides([b1, n1], [b2, n2]), bruteAnswer([b1, n1], [b2, n2]));
      }
    }
  }
  const rng = createRng(61);
  for (let i = 0; i < 2000; i++) {
    const a = [randInt(rng, 2, 30), randInt(rng, 1, 100)];
    const b = [randInt(rng, 2, 30), randInt(rng, 1, 100)];
    assert.equal(compareSides(a, b), bruteAnswer(a, b), `${a} ${b}`);
  }
});

test('같은 수: 곱하는 수 2~30, 횟수 1~40에서 값이 같은 두 수는 소인수의 개수가 같은 두 수와 꼭 같다', () => {
  const byValue = new Map();
  const byPrime = new Map();
  for (let base = 2; base <= MAX_BASE; base++) {
    for (let times = 1; times <= 40; times++) {
      const side = [base, times];
      const value = powerOf(base, times).toString();
      const prime = primeKey(side);
      byValue.set(value, [...(byValue.get(value) ?? []), side.join('^')]);
      byPrime.set(prime, [...(byPrime.get(prime) ?? []), side.join('^')]);
    }
  }
  const groups = (map) => [...map.values()].map((list) => list.sort().join(',')).sort();
  assert.deepEqual(groups(byValue), groups(byPrime));
  // 같은 값이 둘 이상인 묶음은 같은 곱하는 수로 바꿀 수 있는 수들이다(2^12 = 4^6 = 8^4 = 16^3)
  assert.deepEqual(byValue.get(powerOf(2, 12).toString()).sort(), ['16^3', '2^12', '4^6', '8^4']);
  for (const list of byValue.values()) {
    const roots = new Set(list.map((text) => rootSide(text.split('^').map(Number)).join('^')));
    assert.equal(roots.size, 1, list.join(','));
  }
});

test('가장 작은 곱하는 수: 30까지에서 4, 8, 16, 9, 27, 25만 다른 수를 여러 번 곱한 수다', () => {
  const powers = [];
  for (let base = 2; base <= MAX_BASE; base++) {
    const { root, k } = rootOf(base);
    assert.equal(Number(powerOf(root, k)), base);
    // root는 그 자신이 다른 수를 여러 번 곱한 수가 아니고, 더 작은 수로는 안 된다
    assert.equal(rootOf(root).k, 1);
    for (let smaller = 2; smaller < root; smaller++) {
      let value = smaller;
      while (value < base) value *= smaller;
      assert.notEqual(value, base, `${base}`);
    }
    if (k > 1) powers.push(base);
  }
  assert.deepEqual(powers, [4, 8, 9, 16, 25, 27]);
  assert.deepEqual(rootSide([27, 4]), [3, 12]);
});

test('묶어 보기: 묶음 하나를 묶음 수만큼 곱하고 남는 것을 더 곱하면 처음 수다(세로 곱셈으로 다시 곱한다)', () => {
  for (const [base, times] of [[2, 10], [2, 30], [3, 20], [10, 9], [7, 20], [2, 100], [3, 60], [13, 17]]) {
    for (let size = 1; size <= times; size++) {
      const { size: g, count, rest, value } = groupOf([base, times], size);
      assert.equal(g, size);
      assert.equal(count * g + rest, times);
      assert.ok(rest < g);
      assert.equal(value.toString(), textOf(powerDigits(base, g)));
      let digits = [1];
      for (let i = 0; i < count; i++) digits = timesDigits(digits, powerDigits(base, g));
      digits = timesDigits(digits, powerDigits(base, rest));
      assert.equal(compareDigits(digits, powerDigits(base, times)), 0, `${base}^${times} ${size}개씩`);
    }
  }
  // 범위 밖의 묶는 개수는 끝에 멈춘다
  assert.equal(groupOf([2, 10], 0).size, 1);
  assert.equal(groupOf([2, 10], 99).size, 10);
});

test('까닭: 같은 곱하는 수로 바꾼 두 횟수, 똑같은 묶음 수와 묶음 하나의 두 값, 둘 다 큰 쪽', () => {
  const told = explain([2, 100], [3, 60]);
  assert.equal(told.answer, 'left');
  assert.deepEqual(told.digits, [31, 29]);
  assert.equal(told.root, null);
  assert.deepEqual([told.groups.count, ...told.groups.values], [20, 32n, 27n]);
  assert.equal(told.both, false);
  assert.deepEqual(explain([4, 5], [2, 9]).root, { root: 2, times: [10, 9] });
  assert.equal(explain([4, 5], [2, 9]).groups, null);
  assert.equal(explain([3, 9], [2, 8]).both, true);
  // 시드 난수로 고른 쌍: 묶음 하나의 두 값의 크기 차례가 두 수의 차례와 같다(묶음 수가 같으므로). 같은 곱하는 수로 바꾼 두 횟수의 차례도 같다
  const rng = createRng(7);
  for (let i = 0; i < 400; i++) {
    const a = [randInt(rng, 2, 30), randInt(rng, 1, 100)];
    const b = [randInt(rng, 2, 30), randInt(rng, 1, 100)];
    const result = explain(a, b);
    const answer = bruteAnswer(a, b);
    assert.equal(result.answer, answer);
    if (result.groups) {
      const [x, y] = result.groups.values;
      assert.equal(x === y ? 'same' : x > y ? 'left' : 'right', answer);
      assert.equal(a[1] % result.groups.count, 0);
      assert.equal(b[1] % result.groups.count, 0);
    }
    if (result.root) {
      const [p, q] = result.root.times;
      assert.equal(p === q ? 'same' : p > q ? 'left' : 'right', answer);
      assert.equal(powerOf(result.root.root, p), powerOf(...a));
      assert.equal(powerOf(result.root.root, q), powerOf(...b));
    }
    if (result.both) assert.notEqual(answer, a[0] >= b[0] && a[1] >= b[1] ? 'right' : 'left');
  }
});

test('세 자리씩 끊기, 판의 규격, 물음 읽기', () => {
  assert.deepEqual(chunksOf('1073741824'), ['1', '073', '741', '824']);
  assert.deepEqual(chunksOf('900'), ['900']);
  assert.deepEqual(chunksOf('25'), ['25']);
  for (let n = 1; n <= 40; n++) {
    const text = textOf(powerDigits(3, n));
    const parts = chunksOf(text);
    assert.equal(parts.join(''), text);
    assert.ok(parts.slice(1).every((part) => part.length === 3) && parts[0].length >= 1 && parts[0].length <= 3);
  }
  assert.deepEqual(readItem('2^10 10^3'), { ask: 'pick', sides: [[2, 10], [10, 3]] });
  assert.deepEqual(readItem('#2^30'), { ask: 'digits', sides: [[2, 30]] });
  const board = { items: [readItem('2^10 10^3'), readItem('#2^30')] };
  assert.equal(checkBoard(board), null);
  assert.deepEqual(copyBoard(board), board);
  assert.deepEqual(solve(board), { possible: true, items: [{ ask: 'pick', answer: 'left', digits: [4, 4] }, { ask: 'digits', digits: 10 }] });
  for (const bad of [null, {}, { items: [] }, { items: [readItem('1^5 2^3')] }, { items: [readItem('2^0 2^3')] }, { items: [readItem('31^2 2^3')] }, { items: [readItem('2^101 2^3')] }, { items: [{ ask: 'pick', sides: [[2, 3]] }] }, { items: [{ ask: 'digits', sides: [[2, 3], [2, 4]] }] }, { items: Array(5).fill(readItem('2^3 3^2')) }]) {
    assert.notEqual(checkBoard(bad), null, JSON.stringify(bad));
  }
});
