// 끝자리의 되풀이: 판의 꼴, 칸의 값, 되풀이, 답과 사실을 다른 방법(숫자 배열의 세로 곱셈, tests/helpers/brute-lastdigit.js)으로 다시 따진다.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { LIMITS, STRIP_MAX, answerOf, cellOf, checkBoard, choicesOf, cycleOf, factsOf, groupsOf, layoutOf, limitOf, marksOf, residue, shownNumber, solve, valueAt } from '../src/core/lastdigit.js';
import { bruteCell, bruteFacts, digitsOf, multiply, powerDigits, remainder7 } from './helpers/brute-lastdigit.js';

test('돕는 셈이 맞다: 세로 곱셈, 7로 나눈 나머지', () => {
  assert.deepEqual(multiply(digitsOf(2401), digitsOf(7)), digitsOf(16807));
  assert.deepEqual(powerDigits(7, 12), digitsOf(13841287201));
  assert.equal(remainder7(digitsOf(1073741824)), 1073741824 % 7);
  assert.equal(powerDigits(2, 10).length, 4);
});

test('끝자리(10)와 요일(7)은 2~9999 어떤 수든 첫 칸부터 되풀이한다(앞에 따로 가는 칸이 없다). 되풀이는 끝자리 네 칸, 요일 여섯 칸을 넘지 않는다', () => {
  const longest = { 10: 0, 7: 0 };
  for (let base = LIMITS.base[0]; base <= LIMITS.base[1]; base++) {
    for (const m of [10, 7]) {
      const cycle = cycleOf(base, m);
      assert.equal(cycle.lead, 0, `${base}, ${m}`);
      longest[m] = Math.max(longest[m], cycle.values.length);
      // 되풀이 칸의 첫 값은 곱하는 수 그 자체의 나머지이고, 한 바퀴 뒤에 다시 나온다
      assert.equal(cycle.values[0], base % m);
      assert.equal(residue(base, cycle.values.length + 1, m), base % m);
    }
  }
  assert.deepEqual(longest, { 10: 4, 7: 6 });
  // 한 자리 수의 끝자리 되풀이
  const digits = Object.fromEntries([0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => [d, cycleOf(d === 0 ? 10 : d === 1 ? 11 : d, 10).values.join('')]));
  assert.deepEqual(digits, { 0: '0', 1: '1', 2: '2486', 3: '3971', 4: '46', 5: '5', 6: '6', 7: '7931', 8: '8426', 9: '91' });
  // 요일: 2를 곱하면 2, 4, 1(수, 금, 화), 3은 여섯 칸, 7의 배수는 늘 0(월요일)
  assert.deepEqual(cycleOf(2, 7).values, [2, 4, 1]);
  assert.equal(cycleOf(3, 7).values.length, 6);
  assert.deepEqual(cycleOf(14, 7).values, [0]);
});

test('칸의 값(나머지만 남기며 곱하기)은 끝까지 곱한 수와 같다', () => {
  for (const ask of ['digit', 'week']) {
    for (const base of [2, 3, 7, 8, 9, 12, 13, 99, 2026]) {
      const board = { kind: 'made', ask, bases: [base], times: 30 };
      for (let k = 1; k <= 15; k++) assert.deepEqual(cellOf(board, k), bruteCell(board, k), `${ask} ${base} ${k}`);
    }
  }
  const sum = { kind: 'sum', ask: 'sum', bases: [2, 3], times: 50 };
  for (let k = 1; k <= 12; k++) assert.deepEqual(cellOf(sum, k), bruteCell(sum, k));
});

test('답: 되풀이로 짐작한 값, BigInt로 끝까지 곱한 값, 세로 곱셈으로 끝까지 곱한 값이 모두 같다', () => {
  const boards = [];
  for (const ask of ['digit', 'week']) for (const base of [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 17, 99, 123, 2026]) for (const times of [2, 3, 4, 5, 13, 50, 99, 100]) boards.push({ kind: 'made', ask, bases: [base], times });
  for (const [a, b] of [[2, 3], [2, 9], [4, 7], [8, 9], [3, 7]]) for (const times of [20, 50, 64, 99]) boards.push({ kind: 'sum', ask: 'sum', bases: [a, b], times });
  for (const board of boards) {
    const brute = bruteFacts(board);
    const facts = factsOf(board);
    assert.equal(answerOf(board), brute.answer, JSON.stringify(board));
    assert.equal(facts.answer, brute.answer);
    assert.deepEqual(facts.rows.map((row) => row.value), brute.rows);
    assert.deepEqual(facts.rows.map((row) => row.digits), brute.lengths);
    assert.equal(solve(board).digits, brute.digits);
    assert.equal(solve(board).answer, brute.answer);
    assert.equal(checkBoard(board), null);
  }
  // 이야기에 나오는 수: 7을 99번 곱하면 숫자 84개, 끝자리 3. 100번이면 85개, 끝자리 1
  assert.deepEqual([bruteFacts({ ask: 'digit', bases: [7], times: 99 }).digits, answerOf({ ask: 'digit', bases: [7], times: 99 })], [84, 3]);
  assert.deepEqual([bruteFacts({ ask: 'digit', bases: [7], times: 100 }).digits, answerOf({ ask: 'digit', bases: [7], times: 100 })], [85, 1]);
  // 2를 50번과 3을 50번: 끝자리 4와 9, 더하면 숫자 24개에 끝자리 3
  const two = bruteFacts({ ask: 'sum', bases: [2, 3], times: 50 });
  assert.deepEqual([two.rows, two.digits, two.answer], [[4, 9], 24, 3]);
});

test('마디로 늘어놓기: 마디 수와 남은 칸이 횟수와 맞고, 마지막 값이 답이다', () => {
  for (const ask of ['digit', 'week']) {
    for (const base of [2, 3, 4, 5, 9, 11, 2026]) {
      for (let times = 2; times <= 120; times++) {
        const layout = layoutOf(base, ask, times);
        assert.equal(layout.lead + layout.full * layout.period + layout.rest, times);
        assert.ok(layout.rest < layout.period);
        assert.equal(layout.blocks.at(-1).to, times);
        assert.equal(layout.blocks.at(-1).values.at(-1), layout.last);
        assert.equal(layout.last, answerOf({ ask, bases: [base], times }));
        // 그리는 마디: 다 찬 마디가 넷 이하면 모두, 넘으면 첫 둘과 마지막 하나(건너뛴 수를 적는다)
        const drawn = layout.blocks.filter((block) => block.values.length === layout.period).length;
        assert.equal(drawn + layout.skipped, layout.full);
        for (const block of layout.blocks) for (const [at, value] of block.values.entries()) assert.equal(value, valueAt(cycleOf(base, ask === 'week' ? 7 : 10), block.from + at));
      }
    }
  }
  assert.deepEqual(layoutOf(7, 'digit', 99), { period: 4, full: 24, rest: 3, lead: 0, last: 3, skipped: 21, blocks: [{ from: 1, to: 4, values: [7, 9, 3, 1] }, { from: 5, to: 8, values: [7, 9, 3, 1] }, { from: 93, to: 96, values: [7, 9, 3, 1] }, { from: 97, to: 99, values: [7, 9, 3] }] });
});

test('마디 보기(도구): 처음 값이 다시 나온 뒤에만 마디를 나누고, 다 찬 마디와 남은 칸을 센다', () => {
  assert.equal(marksOf(7, 'digit', 4), null);
  assert.deepEqual(marksOf(7, 'digit', 5), { period: 4, lead: 0, full: 1, part: 1 });
  assert.deepEqual(marksOf(7, 'digit', 12), { period: 4, lead: 0, full: 3, part: 0 });
  assert.deepEqual(marksOf(5, 'digit', 2), { period: 1, lead: 0, full: 2, part: 0 });
  assert.equal(marksOf(2, 'week', 3), null);
  assert.deepEqual(marksOf(2, 'week', 9), { period: 3, lead: 0, full: 3, part: 0 });
  // 마디를 나눴다면 칸에서 처음 값이 정말 다시 나왔다
  for (const base of [2, 3, 4, 7, 9, 12]) {
    for (let shown = 1; shown <= STRIP_MAX; shown++) {
      const marks = marksOf(base, 'digit', shown);
      const cells = Array.from({ length: shown }, (_, at) => bruteCell({ ask: 'digit', bases: [base] }, at + 1)[0]);
      const back = cells.slice(1).indexOf(cells[0]);
      assert.equal(marks === null, back < 0, `${base} ${shown}`);
      if (marks) assert.equal(marks.period, back + 1);
    }
  }
});

test('판의 꼴: 칸은 열두 칸까지, 물은 칸 앞까지. 고를 것은 끝자리 열 개나 요일 일곱. 쓸 수 없는 판을 가려낸다', () => {
  assert.equal(limitOf({ times: 99 }), 12);
  assert.equal(limitOf({ times: 6 }), 5);
  assert.equal(limitOf({ times: 2 }), 1);
  assert.equal(choicesOf({ ask: 'digit' }).length, 10);
  assert.equal(choicesOf({ ask: 'week' }).length, 7);
  const good = { kind: 'far', ask: 'digit', bases: [7], times: 99 };
  assert.equal(checkBoard(good), null);
  assert.notEqual(checkBoard({ ...good, ask: 'week' }), null);
  assert.notEqual(checkBoard({ ...good, bases: [1] }), null);
  assert.notEqual(checkBoard({ ...good, bases: [7, 8] }), null);
  assert.notEqual(checkBoard({ ...good, times: 1 }), null);
  assert.notEqual(checkBoard({ ...good, times: 1001 }), null);
  assert.notEqual(checkBoard({ ...good, kind: 'nope' }), null);
  assert.notEqual(checkBoard({ kind: 'sum', ask: 'sum', bases: [3, 3], times: 20 }), null);
  assert.notEqual(checkBoard({ kind: 'made', ask: 'sum', bases: [2, 3], times: 20 }), null);
  assert.notEqual(checkBoard(null), null);
});

test('곱한 수를 보여 주는 꼴: 숫자 열여섯 개까지는 네 자리씩 끊고, 넘으면 숫자의 개수만', () => {
  assert.deepEqual(groupsOf(13841287201n), [{ text: '138', at: 2 }, { text: '4128', at: 1 }, { text: '7201', at: 0 }]);
  assert.deepEqual(groupsOf(7n), [{ text: '7', at: 0 }]);
  assert.deepEqual(shownNumber(10, 15).groups.map((group) => group.text), ['1000', '0000', '0000', '0000']);
  assert.equal(shownNumber(10, 15).digits, 16);
  assert.deepEqual(shownNumber(10, 16), { groups: null, digits: 17 });
  assert.equal(shownNumber(2026, 12).digits, powerDigits(2026, 12).length);
});
