// 어림 수수께끼의 수와 셈(src/core/guessbig.js)을 다른 방법(tests/helpers/brute-guessbig.js)으로 다시 셈한다.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  BINS,
  CELLS,
  FIELDS,
  GROUPS,
  LANDMARKS,
  LANDMARK_MM,
  MAX_FOLDS,
  MOVES,
  OVERS,
  POWERS,
  answerOf,
  askedStep,
  cellsOf,
  checkBoard,
  checkItem,
  copyBoard,
  fenceAt,
  fenceChoices,
  firstCellIn,
  firstCellOver,
  foldClear,
  foldsToPass,
  frontTwo,
  grainsOf,
  groupOf,
  lilyDay,
  nearestLandmark,
  passedOf,
  readItem,
  readOf,
  sheetsOf,
  solve,
  stepFor,
  stepRange,
  thicknessOf,
  timeLadder,
} from '../src/core/guessbig.js';
import { MARKS_MM, bruteBin, bruteCells, bruteFence, bruteFirstOver, bruteGroup, bruteLily, bruteNearest, bruteThickMm, bruteTimeSteps, doubledText } from './helpers/brute-guessbig.js';

test('울타리: 밭이 크든 작든 더 드는 울타리는 옮긴 거리의 여덟 배다. 좌표로 잰 둘레와 같다', () => {
  for (const side of [...FIELDS, 1, 7, 55, 123456]) {
    for (const move of MOVES) {
      const fence = fenceAt(side, move);
      const brute = bruteFence(side, move);
      assert.equal(Number(fence.before), brute.before);
      assert.equal(Number(fence.after), brute.after);
      assert.equal(Number(fence.extra), brute.extra);
      assert.equal(brute.extra, 8 * move, `${side} ${move}`);
    }
  }
  // 고를 것: 변마다 한 조각(4 × 옮긴 거리), 답, 밭이 클수록 커지는 값. 답이 꼭 하나
  assert.deepEqual(fenceChoices(10, 1), [4, 8, 40]);
  assert.deepEqual(fenceChoices(1000000, 1), [4, 8, 400000, 4000000]);
  assert.deepEqual(fenceChoices(10, 5), [20, 40, 80]);
  for (const side of FIELDS) {
    for (const move of MOVES) {
      const options = fenceChoices(side, move);
      assert.ok(options.length >= 3 && options.length <= 4, `${side} ${move}`);
      assert.equal(options.filter((value) => value === 8 * move).length, 1);
      assert.equal(checkItem({ kind: 'fence', side, move, options }), null);
    }
  }
});

test('접기: 겹친 종이는 2를 접은 횟수만큼 곱한 수다(세로 덧셈으로 두 배씩 한 것과 같다). 넘은 높이와 가장 가까운 높이', () => {
  // 테스트에 따로 적은 높이와 같다
  assert.deepEqual(LANDMARKS, MARKS_MM.map(([key]) => key));
  for (const [key, mm] of MARKS_MM) assert.equal(Number(LANDMARK_MM[key]), mm, key);
  for (let folds = 0; folds <= MAX_FOLDS; folds++) {
    assert.equal(sheetsOf(folds).toString(), doubledText(folds), `${folds}`);
    const t = bruteThickMm(folds);
    assert.deepEqual(passedOf(folds), MARKS_MM.filter(([, mm]) => t >= mm).map(([key]) => key), `${folds}`);
    const near = bruteNearest(folds);
    assert.equal(nearestLandmark(folds), near.key, `${folds}`);
    assert.equal(foldClear(folds), near.ratio <= 2, `${folds}`);
    // 두 높이 사이의 꼭 가운데(몇 배로 같은 거리)에 놓이는 횟수는 없다
    const sorted = MARKS_MM.map(([, mm]) => Math.max(t / mm, mm / t)).sort((a, b) => a - b);
    assert.ok(sorted[1] / sorted[0] > 1.01, `${folds}`);
  }
  // 처음 넘는 횟수: 동전 5, 책 9, 어른 키 15, 아파트 20, 비행기 27, 우주 정거장 32, 달 42, 태양 51
  assert.deepEqual(LANDMARKS.map(foldsToPass), [5, 9, 15, 20, 27, 32, 42, 51]);
  for (const key of LANDMARKS) {
    const folds = foldsToPass(key);
    assert.ok(bruteThickMm(folds) >= LANDMARK_MM[key] && bruteThickMm(folds - 1) < Number(LANDMARK_MM[key]), key);
  }
  // 마흔두 번 접으면 43만 킬로미터가 넘어 달(38만)을 지난다. 마흔한 번은 21만 킬로미터쯤
  assert.deepEqual(thicknessOf(42), { unit: 'km', value: 430000n });
  assert.ok(bruteThickMm(42) / 1e6 > 439804 && bruteThickMm(42) / 1e6 < 439805);
  assert.deepEqual(thicknessOf(41), { unit: 'km', value: 210000n });
  assert.deepEqual(thicknessOf(0), { unit: 'under', value: 0n });
  assert.deepEqual(thicknessOf(5), { unit: 'mm', value: 3n });
  assert.deepEqual(thicknessOf(10), { unit: 'cm', value: 10n });
  assert.deepEqual(thicknessOf(20), { unit: 'm', value: 100n });
  // 앞의 두 숫자만 남긴 값은 내림이라 넘은 높이를 바꾸지 않는다
  for (let folds = 0; folds <= MAX_FOLDS; folds++) {
    const { unit, value } = thicknessOf(folds);
    if (unit === 'under') continue;
    const scale = { mm: 1, cm: 10, m: 1000, km: 1e6 }[unit];
    assert.ok(Number(value) * scale <= bruteThickMm(folds), `${folds}`);
    assert.ok(Number(value) * scale > bruteThickMm(folds) * 0.9 - scale, `${folds}`);
  }
  assert.equal(frontTwo(439804n), 430000n);
  assert.equal(frontTwo(97n), 97n);
});

test('시간: 단위마다 나눈 몫과 칸(몇 초 ~ 몇만 년). 백만 초는 11일쯤, 십억 초는 31년쯤', () => {
  for (const power of POWERS) {
    const ladder = timeLadder(power);
    assert.deepEqual(ladder.map((step) => Number(step.value)), bruteTimeSteps(power), `${power}`);
    assert.equal(answerOf({ kind: 'time', power, story: 'sec' }), bruteBin(power), `${power}`);
  }
  assert.deepEqual(bruteTimeSteps(6), [1000000, 16666, 277, 11, 0]);
  assert.deepEqual(bruteTimeSteps(9), [1000000000, 16666666, 277777, 11574, 31]);
  assert.deepEqual(POWERS.map((power) => bruteBin(power)), ['sec', 'min', 'min', 'hour', 'day', 'day', 'month', 'year', 'decade', 'century', 'millennium', 'myriad']);
  assert.equal(BINS.length, 10);
});

test('쌀알: 칸마다 두 배. 묶음은 숫자 개수로 가린 것과 같다. 처음으로 만, 억, 조, 경을 넘는 칸은 15, 28, 41, 55번째', () => {
  for (let cell = 1; cell <= CELLS; cell++) {
    assert.equal(grainsOf(cell).toString(), doubledText(cell - 1));
    assert.equal(groupOf(grainsOf(cell)), bruteGroup(cell), `${cell}`);
  }
  assert.deepEqual(OVERS.map(firstCellOver), [15, 28, 41, 55]);
  for (const over of OVERS) {
    assert.equal(firstCellOver(over), bruteFirstOver(over).cell);
    assert.equal(answerOf({ kind: 'grain', ask: 'row', over }), bruteFirstOver(over).row);
  }
  assert.deepEqual(OVERS.map((over) => bruteFirstOver(over).row), [2, 4, 6, 7]);
  assert.equal(grainsOf(64).toString(), '9223372036854775808');
  assert.equal(firstCellIn('under'), 1);
  assert.equal(firstCellIn('gyeong'), 55);
  assert.deepEqual(GROUPS, ['under', 'man', 'eok', 'jo', 'gyeong']);
});

test('연잎: 반이 덮인 날은 다 덮인 날의 하루 전, 반의 반은 이틀 전이다. 덮인 칸은 거꾸로 반씩 줄인 것과 같다', () => {
  for (let days = 6; days <= 60; days++) {
    assert.equal(lilyDay(days, 'half'), bruteLily(days, 0.5));
    assert.equal(lilyDay(days, 'quarter'), bruteLily(days, 0.25));
    assert.equal(lilyDay(days, 'half'), days - 1);
    assert.equal(lilyDay(days, 'quarter'), days - 2);
    for (let day = 1; day <= days; day++) assert.equal(Number(cellsOf(days, day)), bruteCells(days, day), `${days} ${day}`);
  }
});

test('고를 것: 차례가 있는 후보에서 답이 든 이웃한 넷, 또는 답과 서로 먼 셋. 규격에 맞지 않는 수수께끼는 막는다', () => {
  const close = readItem('time 6 sec', 'close', 3);
  assert.deepEqual(close.options, ['sec', 'min', 'hour', 'day']);
  assert.deepEqual(readItem('time 6 sec', 'close', 0).options, ['day', 'month', 'year', 'decade']);
  assert.deepEqual(readItem('fold 42', 'wide').options, ['apart', 'plane', 'moon']);
  assert.deepEqual(readItem('lily 30 half', 'wide').options, [15, 22, 29]);
  assert.deepEqual(readItem('lily 30 quarter', 'wide').options, [15, 28, 29]);
  assert.deepEqual(readItem('lily 30 half', 'close').options, [15, 27, 28, 29]);
  assert.deepEqual(readItem('lily 6 quarter', 'close').options, [3, 4, 5]);
  assert.deepEqual(readItem('grain row 2', 'close', 1).options, [3, 4, 5, 6]);
  for (const text of ['fence 10 1', 'fold 42', 'fold 9', 'time 6 sec', 'grain cell 64', 'grain row 4', 'lily 30 quarter']) {
    for (const spread of ['wide', 'close']) {
      for (const pos of [0, 1, 2, 3]) {
        const item = readItem(text, spread, pos);
        assert.equal(checkItem(item), null, `${text} ${spread} ${pos}`);
        assert.equal(item.options.filter((choice) => choice === answerOf(item)).length, 1);
      }
    }
  }
  const good = readItem('fold 42');
  assert.match(checkItem({ ...good, options: ['moon', 'apart', 'plane'] }), /차례/);
  assert.match(checkItem({ ...good, options: ['apart', 'plane', 'station'] }), /답이 없어요/);
  assert.match(checkItem({ ...good, options: ['moon', 'sun'] }), /서너 개/);
  assert.match(checkItem({ kind: 'fold', folds: 36, options: ['station', 'moon', 'sun'] }), /맞혀 볼 수 없는/);
  assert.match(checkItem({ kind: 'fence', side: 50, move: 1, options: [4, 8, 20] }), /범위 밖/);
  assert.match(checkItem({ kind: 'time', power: 13, story: 'sec', options: ['sec', 'min', 'hour'] }), /범위 밖/);
  assert.match(checkItem({ kind: 'lily', days: 30, ask: 'half', options: [15, 29, 30] }), /범위 밖/);
  assert.match(checkItem({ kind: 'grain', ask: 'cell', cell: 65, options: ['man', 'eok', 'jo'] }), /판 밖/);
  assert.equal(checkBoard({ kind: 'fence', items: [] }), '수수께끼는 하나나 둘이에요');
  assert.equal(checkBoard({ kind: 'nope', items: [good] }), '판의 갈래가 없어요');
  const board = { kind: 'mix', items: [good, readItem('lily 30 half')] };
  assert.equal(checkBoard(board), null);
  assert.deepEqual(copyBoard(board), board);
  assert.notEqual(copyBoard(board).items[0].options, board.items[0].options);
  assert.deepEqual(solve(board), { possible: true, answers: ['moon', 29] });
});

test('실험: 답을 고르면 물은 곳, 다르면 고른 것을 해 보는 곳에서 펼친다. 단계는 범위 안이다', () => {
  const fold = readItem('fold 9');
  assert.equal(stepFor(fold, 'book'), 9);
  assert.equal(stepFor(fold, 'apart'), 20);
  assert.equal(stepFor(fold, 'plane'), 27);
  const grain = readItem('grain cell 36', 'close', 1);
  assert.equal(stepFor(grain, 'eok'), 36);
  assert.equal(stepFor(grain, 'man'), 15);
  assert.equal(stepFor(grain, 'gyeong'), 55);
  const row = readItem('grain row 2', 'close', 1);
  assert.equal(stepFor(row, 4), 28);
  assert.equal(stepFor(row, 3), 24);
  const lily = readItem('lily 30 half', 'close');
  assert.equal(stepFor(lily, 29), 29);
  assert.equal(stepFor(lily, 15), 15);
  const time = readItem('time 6 sec', 'close', 3);
  assert.equal(stepFor(time, 'day'), 4);
  assert.equal(stepFor(time, 'sec'), 1);
  const fence = readItem('fence 1000000 2');
  for (const choice of fence.options) assert.equal(stepFor(fence, choice), 4);
  for (const item of [fold, grain, row, lily, time, fence]) {
    const [low, high] = stepRange(item);
    for (const choice of item.options) {
      const step = stepFor(item, choice);
      assert.ok(step >= low && step <= high);
    }
    assert.equal(stepFor(item, answerOf(item)), askedStep(item));
  }
});

test('큰 수 읽기: 네 자리씩 끊고 0뿐인 묶음은 뺀다', () => {
  assert.deepEqual(readOf(4000008n), [
    { text: '400', at: 1 },
    { text: '8', at: 0 },
  ]);
  assert.deepEqual(readOf(9223372036854775808n).map((part) => part.text + ['', '만', '억', '조', '경'][part.at]), ['922경', '3372조', '368억', '5477만', '5808']);
  assert.deepEqual(readOf(0n), [{ text: '0', at: 0 }]);
});
