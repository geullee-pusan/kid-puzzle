// 끝자리의 되풀이의 사다리: 단계, 판 내기(같은 번호는 같은 판), 단계의 조건, 더 작은 판, 직접 만든 판과 선생님의 말.
// 답과 사실은 숫자 배열의 세로 곱셈(tests/helpers/brute-lastdigit.js)으로 다시 센다.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { FIRST, LADDER, MAKE_ASKS, MAKE_FIRST, MAKE_LEVEL, MAKE_RANGES, OTHER_ENDS, RUNG_BASES, RUNG_TIMES, SMALL_STEPS, SMALL_TIMES, TOP_LEVEL, generateBoard, madeAnswer, madeBoard, nextSeed, rungOf, smallBoards } from '../src/core/lastdigit-ladder.js';
import { answerOf, checkBoard, cycleOf, layoutOf } from '../src/core/lastdigit.js';
import { smallerLastdigit } from '../src/core/smaller.js';
import { bruteFacts } from './helpers/brute-lastdigit.js';

const SEEDS = Array.from({ length: 100 }, (_, index) => index + 1);

test('사다리: 다섯 단계와 직접 만들기, 표시는 기본·응용·도전', () => {
  assert.deepEqual(LADDER.map((rung) => [rung.level, rung.tag, rung.mode]), [
    [1, 'basic', 'few'],
    [2, 'basic', 'far'],
    [3, 'applied', 'other'],
    [4, 'applied', 'week'],
    [5, 'challenge', 'sum'],
    [6, 'challenge', 'make'],
  ]);
  assert.equal(TOP_LEVEL, 5);
  assert.equal(MAKE_LEVEL, 6);
  assert.throws(() => rungOf(7));
  assert.throws(() => generateBoard(6, 1));
  assert.throws(() => generateBoard(1, 0));
});

test('첫 판: 5를 여섯 번(늘 5), 7을 아흔아홉 번, 13을 쉰 번, 2를 서른 번 곱한 날, 2와 3을 쉰 번', () => {
  assert.deepEqual(generateBoard(1, 1).board, { kind: 'few', ask: 'digit', bases: [5], times: 6 });
  assert.deepEqual(generateBoard(2, 1).board, { kind: 'far', ask: 'digit', bases: [7], times: 99 });
  assert.deepEqual(generateBoard(3, 1).board, { kind: 'other', ask: 'digit', bases: [13], times: 50 });
  assert.deepEqual(generateBoard(4, 1).board, { kind: 'week', ask: 'week', bases: [2], times: 30 });
  assert.deepEqual(generateBoard(5, 1).board, { kind: 'sum', ask: 'sum', bases: [2, 3], times: 50 });
  for (const [mode, first] of Object.entries(FIRST)) assert.ok(first.times >= 6, mode);
  // 첫 판은 칸을 늘려 가면 늘 같은 끝자리만 나온다(실패할 수 없다)
  assert.deepEqual(cycleOf(5, 10).values, [5]);
  // 답: 7을 99번은 3, 13을 50번은 9, 2를 30번 곱한 날만큼 지나면 화요일(1), 2와 3을 50번 더하면 3
  assert.deepEqual([2, 3, 4, 5].map((level) => bruteFacts(generateBoard(level, 1).board).answer), [3, 9, 1, 3]);
});

test('판 내기: 같은 번호는 늘 같은 판, 판마다 단계의 조건(곱하는 수와 횟수의 범위)에 맞고, 답은 세로 곱셈으로 끝까지 곱한 것과 같다', () => {
  for (const rung of LADDER.filter((item) => item.mode !== 'make')) {
    const answers = new Set();
    const bases = new Set();
    for (const seed of SEEDS) {
      const made = generateBoard(rung.level, seed);
      assert.deepEqual(made, generateBoard(rung.level, seed));
      const { board } = made;
      assert.equal(checkBoard(board), null);
      assert.equal(board.kind, rung.mode);
      const [low, high] = seed === 1 ? [FIRST[rung.mode].times, FIRST[rung.mode].times] : RUNG_TIMES[rung.mode];
      assert.ok(board.times >= low && board.times <= high, `${rung.level}단계 ${seed}번`);
      if (rung.mode === 'other') {
        assert.ok(board.bases[0] >= 10 && OTHER_ENDS.includes(board.bases[0] % 10), String(board.bases[0]));
      } else if (seed > 1) {
        for (const base of board.bases) assert.ok(RUNG_BASES[rung.mode].includes(base), `${rung.mode} ${base}`);
      }
      if (rung.mode === 'sum') assert.ok(board.bases[0] < board.bases[1]);
      // 칸을 다 채워도 답 칸은 보이지 않는다(열두 칸이 물은 칸보다 앞이다). 1단계는 짧은 판이 섞인다
      if (rung.level > 1) assert.ok(board.times > 12);
      const brute = bruteFacts(board);
      assert.equal(answerOf(board), brute.answer, `${rung.level}단계 ${seed}번`);
      answers.add(brute.answer);
      bases.add(board.bases.join(','));
    }
    // 답과 곱하는 수가 고루 나온다
    assert.ok(answers.size >= 4, `${rung.mode}: 답 ${[...answers]}`);
    assert.ok(bases.size >= 4, `${rung.mode}: 곱하는 수 ${bases.size}가지`);
  }
  // 아주 많이 곱하는 판은 모두 네 칸 되풀이
  for (const seed of SEEDS) assert.equal(cycleOf(generateBoard(2, seed).board.bases[0], 10).values.length, 4);
});

test('수준 맞추기의 작은 판: 1단계에서만 횟수가 적은 판(6~9번)', () => {
  for (const seed of SEEDS.slice(0, 30)) {
    const small = generateBoard(1, seed, { small: true });
    assert.equal(small.small, true);
    assert.ok(small.board.times >= SMALL_TIMES[0] && small.board.times <= SMALL_TIMES[1]);
    assert.equal(generateBoard(2, seed, { small: true }).small, false);
  }
});

test('다음 판 번호: 방금 한 판과 곱하는 수가 다른 판으로 간다', () => {
  for (const rung of LADDER.filter((item) => item.mode !== 'make')) {
    for (const seed of SEEDS.slice(0, 30)) {
      const next = nextSeed(rung.level, seed);
      assert.ok(next > seed);
      if (next < seed + 20) assert.notDeepEqual(generateBoard(rung.level, next).board.bases, generateBoard(rung.level, seed).board.bases);
    }
  }
  assert.equal(nextSeed(MAKE_LEVEL, 3), 4);
});

test('더 작은 판: 같은 갈래로, 여러 자리 수는 먼저 끝자리가 같은 한 자리 수, 그다음 횟수가 더 적은 판. 답은 세로 곱셈과 같다', () => {
  for (const rung of LADDER.filter((item) => item.mode !== 'make')) {
    for (const seed of SEEDS.slice(0, 40)) {
      const { board } = generateBoard(rung.level, seed);
      const small = smallBoards(board);
      for (const item of small) {
        assert.equal(checkBoard(item), null);
        assert.equal(item.kind, board.kind);
        assert.ok(item.times < board.times || item.bases[0] < board.bases[0]);
        assert.equal(answerOf(item), bruteFacts(item).answer);
      }
      if (board.times > SMALL_STEPS.at(-1)) assert.ok(small.length > 0, `${rung.level}단계 ${seed}번`);
      if (rung.mode === 'other') assert.deepEqual(small[0], { ...board, bases: [board.bases[0] % 10] });
      // 틀이 부르는 함수: 차례마다 그 목록의 판
      for (const turn of [0, 1, 2, 3]) assert.deepEqual(smallerLastdigit({ mode: board.kind, board }, turn)?.board ?? null, small.length ? small[turn % small.length] : null);
    }
  }
  // 요일 판은 끝자리로 줄이지 않는다(12와 2는 요일이 다르다)
  assert.deepEqual(smallBoards({ kind: 'week', ask: 'week', bases: [12], times: 40 }).map((item) => item.bases[0]), [12, 12, 12]);
  // 6번 이하로 곱하는 판에는 더 작은 판이 없다
  assert.equal(smallerLastdigit({ board: generateBoard(1, 1).board }), null);
  assert.equal(smallerLastdigit({ board: null }), null);
  assert.equal(smallerLastdigit({ board: { kind: 'few', ask: 'digit', bases: [1], times: 9 } }), null);
});

test('직접 만들기: 범위 안의 판만 만들고, 선생님의 말(madeAnswer)은 되풀이와 마디와 답, 끝까지 곱한 숫자 개수를 차례로 말한다', () => {
  assert.deepEqual(MAKE_ASKS, ['digit', 'week']);
  assert.deepEqual(MAKE_RANGES, { base: [2, 99], times: [2, 1000] });
  assert.deepEqual(madeBoard(MAKE_FIRST), { kind: 'made', ask: 'digit', bases: [7], times: 100 });
  assert.equal(madeBoard({ ask: 'sum', base: 7, times: 10 }), null);
  assert.equal(madeBoard({ ask: 'digit', base: 1, times: 10 }), null);
  assert.equal(madeBoard({ ask: 'digit', base: 100, times: 10 }), null);
  assert.equal(madeBoard({ ask: 'digit', base: 7, times: 1 }), null);
  assert.equal(madeBoard({ ask: 'week', base: 7, times: 1001 }), null);
  assert.equal(madeBoard(null), null);
  // 모든 곱할 수와 몇 가지 횟수: 말의 차례와 값
  for (const ask of MAKE_ASKS) {
    for (let base = MAKE_RANGES.base[0]; base <= MAKE_RANGES.base[1]; base++) {
      for (const times of [2, 3, 7, 12, 99, 1000]) {
        const board = madeBoard({ ask, base, times });
        assert.ok(board);
        const result = madeAnswer(board);
        const keys = result.parts.map(([key]) => key);
        const week = ask === 'week';
        const cycle = cycleOf(base, week ? 7 : 10).values;
        assert.deepEqual(result.cycle, cycle);
        assert.equal(result.answer, answerOf(board));
        if (cycle.length === 1) assert.deepEqual(keys, week ? ['same-week', 'answer-week', 'check-week'] : ['same', 'answer', 'check']);
        else {
          const layout = layoutOf(base, ask, times);
          assert.deepEqual(keys, [week ? 'cycle-week' : 'cycle', layout.rest === 0 ? 'place-even' : 'place', week ? 'answer-week' : 'answer', week ? 'check-week' : 'check']);
          assert.deepEqual(result.parts[1][1], { k: cycle.length, n: layout.full, f: layout.rest, total: times });
        }
        assert.deepEqual(result.parts.at(-2)[1], { n: times, value: result.answer });
      }
    }
  }
  // 끝까지 곱한 숫자의 개수는 세로 곱셈과 같다(몇 가지만. 99를 천 번 곱하면 숫자 1,996개)
  for (const [base, times] of [[99, 1000], [7, 100], [2, 1000], [13, 77]]) {
    const board = madeBoard({ ask: 'digit', base, times });
    const brute = bruteFacts(board);
    assert.equal(madeAnswer(board).parts.at(-1)[1].k, brute.digits);
    assert.equal(madeAnswer(board).answer, brute.answer);
  }
  assert.equal(bruteFacts(madeBoard({ ask: 'digit', base: 99, times: 1000 })).digits, 1996);
  // 요일 판도 7로 나눈 나머지를 세로 나눗셈으로 다시 구해 같다
  for (const base of [2, 3, 10, 14, 50, 99]) {
    const board = madeBoard({ ask: 'week', base, times: 300 });
    assert.equal(madeAnswer(board).answer, bruteFacts(board).answer);
  }
});
