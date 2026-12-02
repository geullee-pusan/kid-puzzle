// 두 거울 점검: 각과 물고기 자리마다 눈에 보이는 물고기(자리, 뒤집혔는지, 수)와 비친 거울을
// 다른 방법(tests/helpers/brute-mirrors.js의 광선 추적)으로 다시 세고, 판의 규격과 풀이를 본다.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { ANGLES, MAX_ANGLE, MIN_ANGLE, SPOTS, STEP, anglesFor, checkBoard, copiesOf, countOf, countsAt, everyAngles, fishAngle, mirrorImages, sameEverywhere, slicesOf, solve } from '../src/core/mirrors.js';
import { bruteCopies, bruteCount, bruteLines } from './helpers/brute-mirrors.js';

const shown = (list) => list.map((item) => `${Math.round((item.at % 360) * 1e4) / 1e4}:${item.flip}`).sort();

test('거울을 돌려 만드는 각은 20~180도(5도씩) 서른세 가지이고, 물고기 자리는 셋(각의 5분의 1, 2분의 1, 5분의 4)이다', () => {
  assert.deepEqual([MIN_ANGLE, MAX_ANGLE, STEP], [20, 180, 5]);
  assert.equal(ANGLES.length, 33);
  assert.deepEqual(SPOTS, ['low', 'mid', 'high']);
  for (const angle of ANGLES) assert.deepEqual(SPOTS.map((spot) => fishAngle(angle, spot)), [angle / 5, angle / 2, (4 * angle) / 5]);
  assert.throws(() => copiesOf(22, 'mid'));
  assert.throws(() => copiesOf(185, 'mid'));
  assert.throws(() => copiesOf(90, 'top'));
});

test('보이는 물고기: 모든 각과 자리에서 자리와 뒤집힌 모습이 광선 추적과 같다. 진짜 물고기는 하나이고 뒤집히지 않았다', () => {
  for (const angle of ANGLES) {
    for (const spot of SPOTS) {
      const copies = copiesOf(angle, spot);
      const real = copies.filter((item) => item.k === 0);
      assert.deepEqual(real, [{ k: 0, at: fishAngle(angle, spot), flip: false }]);
      assert.deepEqual(shown(copies.filter((item) => item.k !== 0)), shown(bruteCopies(angle, spot)), `${angle}도 ${spot}`);
      assert.equal(countOf(angle, spot), copies.length);
      // 서로 겹치는 물고기는 없다
      assert.equal(new Set(copies.map((item) => item.at)).size, copies.length);
    }
  }
});

test('세는 수는 눈과 물고기가 경첩에서 얼마나 떨어졌는지에 따라 바뀌지 않는다(거울 길이 안이면)', () => {
  for (const angle of [25, 40, 55, 85, 100, 135, 170]) {
    for (const spot of SPOTS) {
      for (const [fish, eye] of [[0.2, 0.99], [0.9, 0.3]]) assert.equal(bruteCount(angle, spot, { fish, eye }), countOf(angle, spot), `${angle}도 ${spot} ${fish} ${eye}`);
    }
  }
});

test('각이 360을 똑같이 나누면 물고기를 어디에 두어도 모두 360 ÷ 각마리다(20, 30, 40, 45, 60, 90, 120, 180도)', () => {
  const divides = ANGLES.filter((angle) => 360 % angle === 0);
  assert.deepEqual(divides, [20, 30, 40, 45, 60, 90, 120, 180]);
  for (const angle of divides) for (const spot of SPOTS) assert.equal(countOf(angle, spot), 360 / angle, `${angle}도 ${spot}`);
});

test('풀이 프로그램이 알려 준 것: 자리마다 수의 표. 가운데에서 짝수 마리는 꼭 한 각뿐이고, 거울 쪽은 두 자리가 같다', () => {
  const table = (spot) => ANGLES.map((angle) => countOf(angle, spot)).join(' ');
  // 20, 25, …, 180도
  assert.equal(table('mid'), '18 15 12 11 9 8 7 7 6 5 5 5 5 5 4 3 3 3 3 3 3 3 3 3 3 3 3 3 3 3 3 3 2');
  assert.equal(table('low'), '18 14 12 10 9 8 7 6 6 6 5 5 4 4 4 4 4 4 3 3 3 3 3 3 2 2 2 2 2 2 2 2 2');
  assert.equal(table('high'), table('low'));
  for (const n of [2, 4, 6, 8, 12, 18]) assert.deepEqual(anglesFor(n, 'mid'), [360 / n]);
  assert.deepEqual(anglesFor(5, 'mid'), [65, 70, 75, 80, 85]);
  assert.deepEqual(anglesFor(4, 'low'), [80, 85, 90, 95, 100, 105]);
  assert.deepEqual(countsAt('mid'), [2, 3, 4, 5, 6, 7, 8, 9, 11, 12, 15, 18]);
  assert.deepEqual(countsAt('low'), [2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 14, 18]);
  // 어디에 두어도 같은 수인 각: 짝수 마리는 360 ÷ 수도 하나뿐이고, 홀수 마리는 360을 나누지 않는 각도 있다
  for (const n of [2, 4, 6, 8, 12, 18]) assert.deepEqual(everyAngles(n), [360 / n]);
  assert.deepEqual(everyAngles(3), [110, 115, 120, 125, 130, 135]);
  assert.deepEqual(everyAngles(5), [70, 75]);
  assert.deepEqual(everyAngles(7), [50]);
  assert.equal(sameEverywhere(100), null);
  assert.equal(sameEverywhere(90), 4);
});

test('거울 쪽 자리는 5도씩의 어느 각에서도 빛길이 경첩을 꼭 지나지 않는다. 가운데 자리는 각이 180을 나눌 때만 지나고, 그 물고기는 한 마리로 센다', () => {
  for (const angle of ANGLES) {
    for (let k = -40; k <= 40; k++) for (const sign of [1, -1]) assert.notEqual(Math.abs(angle * (10 * k + 3 * sign)), 1800);
    const seam = ANGLES.includes(angle) && 180 % angle === 0;
    // 가운데: 경첩 바로 뒤(눈의 반대쪽)에 물고기가 있는 것은 각이 180을 나눌 때뿐이다
    const behind = copiesOf(angle, 'mid').some((item) => Math.abs(((item.at - (angle / 2 + 180)) % 360 + 360) % 360) < 1e-9);
    assert.equal(behind, seam, `${angle}도`);
  }
});

test('비친 거울: 눈에 보이는 거울의 비친 모습이 광선 추적과 같다. 각이 360을 나누면 한 바퀴가 같은 칸으로 나뉘고, 아니면 뒤쪽에 넓이가 다른 칸이 하나 남는다', () => {
  for (const angle of ANGLES) {
    assert.deepEqual(mirrorImages(angle), bruteLines(angle).map((at) => at % 360).sort((a, b) => a - b), `${angle}도`);
    const slices = slicesOf(angle);
    assert.equal(slices.reduce((sum, value) => sum + value, 0), 360);
    if (360 % angle === 0) assert.deepEqual(slices, Array(360 / angle).fill(angle), `${angle}도`);
    else {
      const odd = slices.filter((value) => value !== angle);
      assert.equal(odd.length, 1, `${angle}도`);
    }
  }
  assert.deepEqual(slicesOf(100), [100, 100, 60, 100]);
  assert.deepEqual(mirrorImages(90), [180, 270]);
});

test('판의 규격과 풀이: 맞출 수가 되는 각이 있어야 하고, 처음 모습으로 끝나지 않는다', () => {
  const board = { goal: 'count', targets: [4], spot: 'mid', move: false, start: 120 };
  assert.equal(checkBoard(board), null);
  assert.deepEqual(solve(board), { possible: true, angles: [90], rows: [[90]] });
  assert.equal(checkBoard({ ...board, start: 90 }), 'start');
  assert.equal(checkBoard({ ...board, targets: [10] }), 'none');
  assert.equal(checkBoard({ ...board, start: 121 }), 'start');
  assert.equal(checkBoard({ ...board, spot: 'top' }), 'spot');
  assert.equal(checkBoard({ ...board, goal: 'more' }), 'goal');
  assert.equal(checkBoard({ ...board, targets: [4, 6] }), 'targets');
  assert.equal(checkBoard({ goal: 'table', targets: [6, 4], spot: 'mid', move: false, start: 180 }), 'targets');
  assert.equal(checkBoard({ goal: 'table', targets: [4, 6, 8], spot: 'mid', move: false, start: 180 }), null);
  assert.deepEqual(solve({ goal: 'table', targets: [4, 6, 8], spot: 'mid', move: false, start: 180 }).rows, [[90], [60], [45]]);
  assert.equal(checkBoard({ goal: 'every', targets: [4], spot: 'low', move: false, start: 100 }), 'move');
  assert.equal(checkBoard({ goal: 'every', targets: [4], spot: 'low', move: true, start: 100 }), null);
  assert.equal(checkBoard({ goal: 'every', targets: [10], spot: 'low', move: true, start: 100 }), 'none');
  assert.deepEqual(solve({ goal: 'all', targets: [6], spot: 'low', move: false, start: 90 }).angles, [55, 60, 65]);
  assert.equal(checkBoard(null), 'board');
});
