// 세 자리 맞히기의 풀이 프로그램: 숨은 줄을 모두 늘어놓고 적힌 줄로 지우는 것, 맞지 않는 줄 찾기, 꼭 필요한 줄, 함께 맞출 수 없는 줄,
// 물을 줄 고르기(선생님의 대답, 내놓는 줄, 가장 많이 남을 수)를 다른 방법(tests/helpers/brute-guess3.js)으로 다시 센 것과 견준다.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  OFFER_COUNT,
  allRows,
  answerFor,
  bestAsks,
  candidatesOf,
  checkBoard,
  clashOf,
  firstMismatch,
  groupsOf,
  matchCount,
  offersFor,
  openDigits,
  replayAsks,
  solve,
  startAlive,
  trailOf,
  uselessClues,
  worstOf,
  zeroCrossed,
} from '../src/core/guess3.js';
import { createRng, randInt } from '../src/core/rng.js';
import { bruteMatch, bruteOpen, bruteRows, bruteSolve, bruteWorst } from './helpers/brute-guess3.js';

const SHAPES = [
  [2, '1234'],
  [3, '1234'],
  [3, '123456'],
  [3, '0123456789'],
  [4, '123456'],
];

/** 시드로 아무 줄이나 몇 개 */
function randomClues(rng, places, digits, n) {
  const rows = allRows(places, digits);
  return Array.from({ length: n }, () => ({ guess: rows[randInt(rng, 0, rows.length - 1)], count: randInt(rng, 0, places - 1) }));
}

test('숨은 줄을 모두 늘어놓는다: 같은 숫자를 여러 번 써도 되어서 숫자 수를 자리 수만큼 곱한 가짓수다', () => {
  for (const [places, digits] of SHAPES) {
    const rows = allRows(places, digits);
    assert.equal(rows.length, digits.length ** places);
    assert.deepEqual(rows.slice().sort(), bruteRows(places, digits).slice().sort());
    assert.equal(new Set(rows).size, rows.length);
  }
  assert.equal(allRows(3, '1234').length, 64);
  assert.equal(allRows(3, '0123456789').length, 1000);
  assert.ok(allRows(3, '1234').includes('111'));
});

test('같은 자리에 같은 숫자인 곳만 센다(들어 있지만 자리가 다른 숫자는 세지 않는다)', () => {
  assert.equal(matchCount('123', '321'), 1);
  assert.equal(matchCount('123', '312'), 0);
  assert.equal(matchCount('111', '112'), 2);
  assert.equal(matchCount('1212', '2121'), 0);
  const rng = createRng(7);
  for (let at = 0; at < 300; at++) {
    const [places, digits] = SHAPES[at % SHAPES.length];
    const rows = allRows(places, digits);
    const a = rows[randInt(rng, 0, rows.length - 1)];
    const b = rows[randInt(rng, 0, rows.length - 1)];
    assert.equal(matchCount(a, b), bruteMatch(a, b, digits), `${a} ${b}`);
  }
});

test('적힌 줄과 모두 맞는 숨은 줄, 줄마다 남는 수, 맞지 않는 첫 줄이 다른 방법으로 센 것과 같다', () => {
  const rng = createRng(11);
  for (let at = 0; at < 120; at++) {
    const [places, digits] = SHAPES[at % SHAPES.length];
    const clues = randomClues(rng, places, digits, randInt(rng, 1, 4));
    const alive = candidatesOf(places, digits, clues);
    assert.deepEqual(alive.slice().sort(), bruteSolve(places, digits, clues).slice().sort());
    const { start, counts } = trailOf(places, digits, clues);
    assert.equal(start, digits.length ** places);
    counts.forEach((n, index) => assert.equal(n, bruteSolve(places, digits, clues.slice(0, index + 1)).length));
    const row = allRows(places, digits)[randInt(rng, 0, start - 1)];
    const miss = firstMismatch(row, clues);
    const expected = clues.findIndex((clue) => bruteMatch(row, clue.guess, digits) !== clue.count);
    assert.equal(miss, expected);
    const result = solve({ kind: 'table', places, digits, clues, tie: 0 });
    assert.equal(result.count, alive.length);
    assert.equal(result.possible, alive.length > 0);
    assert.equal(result.answer, alive.length === 1 ? alive[0] : null);
  }
});

test('꼭 필요하지 않은 줄과 함께 맞출 수 없는 줄', () => {
  // 0자리 줄 셋이면 자리마다 숫자가 하나씩 남는다. 넷째 줄(그 답과 1자리)은 빼도 하나뿐이다
  const clues = [
    { guess: '123', count: 0 },
    { guess: '231', count: 0 },
    { guess: '312', count: 0 },
    { guess: '412', count: 1 },
  ];
  assert.deepEqual(candidatesOf(3, '1234', clues), ['444']);
  assert.deepEqual(uselessClues(3, '1234', clues), [3]);
  // 함께 맞출 수 없는 줄: 가장 적게 고른 줄만 남기고, 그 가운데 하나를 빼면 맞는 숨은 줄이 생긴다
  const rng = createRng(5);
  let seen = 0;
  for (let at = 0; at < 200 && seen < 40; at++) {
    const [places, digits] = SHAPES[at % 3];
    const list = randomClues(rng, places, digits, randInt(rng, 2, 5));
    if (bruteSolve(places, digits, list).length > 0) {
      assert.deepEqual(clashOf(places, digits, list), []);
      continue;
    }
    seen += 1;
    const clash = clashOf(places, digits, list);
    assert.ok(clash.length >= 1);
    assert.equal(bruteSolve(places, digits, clash.map((index) => list[index])).length, 0);
    for (const skip of clash) assert.ok(bruteSolve(places, digits, clash.filter((index) => index !== skip).map((index) => list[index])).length > 0);
  }
  assert.ok(seen >= 10, `함께 맞출 수 없는 표 ${seen}개`);
  // 1자리와 2자리가 함께 맞을 수 없는 줄(같은 줄인데 수가 다르다)
  assert.deepEqual(clashOf(3, '1234', [{ guess: '444', count: 0 }, { guess: '123', count: 1 }, { guess: '123', count: 2 }]), [1, 2]);
});

test('자리마다 남은 숫자와 0자리 줄이 지우는 숫자', () => {
  const rng = createRng(3);
  for (let at = 0; at < 60; at++) {
    const [places, digits] = SHAPES[at % SHAPES.length];
    const clues = randomClues(rng, places, digits, randInt(rng, 1, 3));
    assert.deepEqual(openDigits(places, digits, clues), bruteOpen(places, digits, clues));
  }
  // 0자리 줄만 있으면 지우기 판(0자리 줄이 지운 숫자)과 남은 숫자가 꼭 맞는다
  const zeros = [{ guess: '123', count: 0 }, { guess: '214', count: 0 }];
  assert.deepEqual(zeroCrossed(3, zeros), ['12', '12', '34']);
  assert.deepEqual(bruteOpen(3, '1234', zeros), ['34', '34', '12']);
});

test('물을 줄: 대답마다 남는 숨은 줄과 가장 많이 남을 수, 선생님은 남는 줄이 가장 많은 대답을 한다', () => {
  const rng = createRng(13);
  for (let at = 0; at < 80; at++) {
    const [places, digits] = SHAPES[at % 3];
    const clues = randomClues(rng, places, digits, 1);
    const alive = candidatesOf(places, digits, clues);
    if (alive.length < 2) continue;
    const rows = allRows(places, digits);
    const guess = rows[randInt(rng, 0, rows.length - 1)];
    const groups = groupsOf(alive, guess);
    assert.equal(groups.reduce((sum, group) => sum + group.length, 0), alive.length);
    groups.forEach((group, count) => assert.ok(group.every((row) => bruteMatch(row, guess, digits) === count)));
    assert.equal(worstOf(alive, guess), bruteWorst(alive, guess));
    const answer = answerFor(alive, guess, at, 0);
    assert.equal(groups[answer].length, bruteWorst(alive, guess));
    assert.equal(answerFor(alive, guess, at, 0), answer, '같은 물음에는 늘 같은 대답');
  }
});

test('내놓는 줄 셋: 적히거나 물은 줄이 아니고, 남은 줄을 가장 잘 가르는 줄과 가장 못 가르는 줄이 들어 있다', () => {
  const board = { kind: 'ask', places: 3, digits: '1234', clues: [{ guess: '213', count: 2 }], tie: 4 };
  const alive = startAlive(board);
  assert.equal(alive.length, 9);
  for (let step = 0; step < 3; step++) {
    const offers = offersFor(board, alive, step);
    assert.ok(offers.length >= 2 && offers.length <= OFFER_COUNT);
    assert.equal(new Set(offers).size, offers.length);
    assert.ok(!offers.includes('213'));
    const unused = bruteRows(3, '1234').filter((row) => row !== '213');
    const scores = unused.map((row) => bruteWorst(alive, row));
    const worsts = offers.map((row) => bruteWorst(alive, row));
    assert.equal(Math.min(...worsts), Math.min(...scores));
    assert.equal(Math.max(...worsts), Math.max(...scores));
    assert.deepEqual(offersFor(board, alive, step), offers, '같은 판, 같은 차례에는 같은 줄');
  }
  assert.deepEqual(offersFor(board, ['111'], 0), []);
});

test('물은 것을 처음부터 따라간다: 내놓은 줄이고 선생님의 대답과 같아야 한다. 가장 잘 가르는 줄을 차례로 물으면 하나로 좁혀진다', () => {
  const board = { kind: 'ask', places: 3, digits: '1234', clues: [{ guess: '213', count: 2 }], tie: 4 };
  const best = bestAsks(board);
  assert.equal(best.alive.length, 1);
  assert.ok(best.steps.length >= 2 && best.steps.length <= 3);
  const asked = best.steps.map((step) => ({ guess: step.guess, count: step.count, left: step.left }));
  const replayed = replayAsks(board, asked);
  assert.ok(replayed.ok);
  assert.deepEqual(replayed.lefts, best.steps.map((step) => step.left));
  assert.deepEqual(replayed.alive, best.alive);
  // 대답을 바꾸거나 내놓지 않은 줄을 물으면 따라갈 수 없다
  assert.equal(replayAsks(board, [{ ...asked[0], count: (asked[0].count + 1) % 3 }]).ok, false);
  const offered = offersFor(board, startAlive(board), 0);
  const other = bruteRows(3, '1234').find((row) => !offered.includes(row) && row !== '213');
  assert.equal(replayAsks(board, [{ guess: other, count: answerFor(startAlive(board), other, board.tie, 0) }]).ok, false);
  // 남은 줄은 다른 방법으로 센 것과 같다
  const clues = [...board.clues, ...asked.map(({ guess, count }) => ({ guess, count }))];
  assert.deepEqual(best.alive, bruteSolve(3, '1234', clues));
});

test('판의 규격', () => {
  const good = { kind: 'table', places: 3, digits: '1234', clues: [{ guess: '123', count: 0 }], tie: 1 };
  assert.equal(checkBoard(good), null);
  assert.notEqual(checkBoard({ ...good, kind: 'x' }), null);
  assert.notEqual(checkBoard({ ...good, places: 5 }), null);
  assert.notEqual(checkBoard({ ...good, places: 1 }), null);
  assert.notEqual(checkBoard({ ...good, digits: '4321' }), null);
  assert.notEqual(checkBoard({ ...good, digits: '1' }), null);
  assert.notEqual(checkBoard({ ...good, clues: [{ guess: '125', count: 0 }] }), null);
  assert.notEqual(checkBoard({ ...good, clues: [{ guess: '12', count: 0 }] }), null);
  assert.notEqual(checkBoard({ ...good, clues: [{ guess: '123', count: 4 }] }), null);
  assert.notEqual(checkBoard({ ...good, tie: -1 }), null);
  assert.notEqual(checkBoard(null), null);
});
