// 직선으로 피자 자르기의 셈(src/core/pizza.js)을 다른 방법(tests/helpers/brute-pizza.js)으로 다시 센다.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { MAX_CUTS, POINTS, RADIUS, RIM, checkBoard, countCuts, crossInside, cutKey, cutProblem, exampleOf, extendMost, mostOf, newestMeets, piecesOf, readCuts, shapesOf, solve } from '../src/core/pizza.js';
import { createRng, randInt } from '../src/core/rng.js';
import { BRUTE_RIM, bruteMeetCount, eulerPieces, splitPieces } from './helpers/brute-pizza.js';

/** 시드 난수로 고른 서로 다른 선 k개 */
function randomCuts(rng, k) {
  const keys = new Set();
  const cuts = [];
  while (cuts.length < k) {
    const a = randInt(rng, 0, POINTS - 1);
    const b = randInt(rng, 0, POINTS - 1);
    if (a === b) continue;
    const cut = a < b ? [a, b] : [b, a];
    if (keys.has(cutKey(cut))) continue;
    keys.add(cutKey(cut));
    cuts.push(cut);
  }
  return cuts;
}

test('테두리 점: 반지름 169인 원 위의 정수 점 16개이고, 각도 차례로 놓여 있다. 다른 방법으로 찾은 점과 같다', () => {
  assert.equal(POINTS, 16);
  assert.equal(RADIUS, 169);
  for (const [x, y] of RIM) assert.equal(x * x + y * y, 169 * 169);
  const angles = RIM.map(([x, y]) => (Math.atan2(y, x) + 2 * Math.PI) % (2 * Math.PI));
  for (let i = 1; i < angles.length; i++) assert.ok(angles[i] > angles[i - 1]);
  // 이웃한 점 사이는 22°에서 23° 사이(고르게 놓였다)
  for (let i = 0; i < 16; i++) {
    const gap = (((angles[(i + 1) % 16] - angles[i]) * 180) / Math.PI + 360) % 360;
    assert.ok(gap > 22 && gap < 23, String(gap));
  }
  assert.deepEqual(BRUTE_RIM.map((point) => point.map(Number)), RIM);
  // 마주 보는 점(번호 차이 8)은 원의 가운데를 지나는 지름이다
  for (let i = 0; i < 8; i++) assert.deepEqual(RIM[i + 8], [0 - RIM[i][0], 0 - RIM[i][1]]);
});

test('조각 세기: 시드로 고른 선 1~7개 300벌에서 오일러 공식으로 센 것, 만나는 점의 수, 그림의 조각 수가 모두 같다', () => {
  const rng = createRng(20261130);
  for (let round = 0; round < 300; round++) {
    const cuts = randomCuts(rng, randInt(rng, 1, MAX_CUTS));
    const { pieces, points } = countCuts(cuts);
    assert.equal(eulerPieces(cuts), pieces, JSON.stringify(cuts));
    assert.equal(bruteMeetCount(cuts), points.length, JSON.stringify(cuts));
    assert.equal(shapesOf(cuts).length, pieces, JSON.stringify(cuts));
    // 가장 많은 조각보다 많아지는 일은 없다
    assert.ok(pieces <= mostOf(cuts.length));
    assert.ok(pieces >= cuts.length + 1);
  }
});

test('조각 세기: 32각형을 정확한 분수로 갈라 센 것과도 같다(시드로 고른 60벌, 정해 둔 자르기 63가지)', () => {
  const rng = createRng(7);
  for (let round = 0; round < 60; round++) {
    const cuts = randomCuts(rng, randInt(rng, 1, MAX_CUTS));
    assert.equal(splitPieces(cuts), piecesOf(cuts), JSON.stringify(cuts));
  }
  for (let k = 1; k <= MAX_CUTS; k++) {
    for (let n = k + 1; n <= mostOf(k); n++) {
      const cuts = exampleOf(k, n);
      assert.equal(cuts.length, k);
      assert.equal(splitPieces(cuts), n, `${k}번 ${n}조각`);
      assert.equal(eulerPieces(cuts), n, `${k}번 ${n}조각`);
    }
  }
});

test('세 선이 한 점에서 만나면 조각이 하나 줄고, 테두리에서 만나는 것은 만나는 점으로 세지 않는다', () => {
  // 지름 셋: 가운데 한 점에 셋이 모인다. 6조각
  const three = [[0, 8], [4, 12], [2, 10]];
  const counted = countCuts(three);
  assert.equal(counted.points.length, 1);
  assert.deepEqual(counted.points[0].cuts, [0, 1, 2]);
  assert.equal(counted.pieces, 6);
  assert.equal(eulerPieces(three), 6);
  // 셋째 선이 가운데를 비켜 가면 7조각
  assert.equal(piecesOf([[0, 8], [4, 12], [1, 11]]), 7);
  // 가운데가 아닌 곳에서 셋이 모이는 판도 정확히 안다
  const off = readCuts('4-13 3-12 0-8');
  assert.equal(countCuts(off).points.length, 1);
  assert.equal(countCuts(off).points[0].cuts.length, 3);
  assert.equal(eulerPieces(off), 6);
  // 끝점 하나를 함께 쓰는 두 선은 테두리에서 만난다: 만나는 점이 없고 3조각
  assert.equal(crossInside([0, 5], [5, 9]), false);
  assert.deepEqual([countCuts([[0, 5], [5, 9]]).points.length, countCuts([[0, 5], [5, 9]]).rim, piecesOf([[0, 5], [5, 9]])], [0, 1, 3]);
  assert.equal(eulerPieces([[0, 5], [5, 9]]), 3);
  // 세모: 세 선이 끝점을 둘씩 나눠 쓰면 4조각
  assert.equal(piecesOf([[0, 4], [4, 9], [0, 9]]), 4);
  assert.equal(splitPieces([[0, 4], [4, 9], [0, 9]]), 4);
});

test('마지막 선이 앞의 선과 만나는 점(만나는 점 세기 도구)은 다른 방법으로 센 것과 같다', () => {
  const rng = createRng(31);
  for (let round = 0; round < 80; round++) {
    const cuts = randomCuts(rng, randInt(rng, 2, 6));
    const last = cuts.at(-1);
    const before = cuts.slice(0, -1);
    // 마지막 선을 더하면 늘어나는 조각 = 만나는 점의 수 + 1
    assert.equal(piecesOf(cuts) - piecesOf(before), newestMeets(cuts).length + 1, JSON.stringify(cuts));
    assert.equal(eulerPieces(cuts) - eulerPieces(before), newestMeets(cuts).length + 1);
    assert.ok(newestMeets(cuts).length <= before.length);
    assert.ok(newestMeets(cuts).every((spot) => spot.cuts.includes(cuts.indexOf(last))));
  }
  assert.deepEqual(newestMeets([[0, 8]]), []);
});

test('가장 많은 조각: 1 + 1 + 2 + … + k(2, 4, 7, 11, 16, 22, 29). 이 점들로 7번까지는 그만큼 만들 수 있다', () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7].map(mostOf), [2, 4, 7, 11, 16, 22, 29]);
  for (let k = 1; k <= MAX_CUTS; k++) {
    const cuts = extendMost([], k);
    assert.equal(cuts.length, k);
    assert.equal(eulerPieces(cuts), mostOf(k), `${k}번`);
  }
  // 8번이면 끝점 16개를 모두 써서 마주 보는 점끼리 이어야 하는데, 그러면 지름 8개가 가운데 한 점에서 만난다(16조각)
  const diameters = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => [i, i + 8]);
  assert.equal(eulerPieces(diameters), 16);
  assert.equal(extendMost([], 8), null);
});

test('미리 자른 선이 있으면: 짧은 선(1-6)은 사이에 점이 넷뿐이라 다섯 선과 만날 수 없다. 지름 둘이 있어도 22조각까지 된다', () => {
  assert.equal(extendMost([[1, 6]], 6), null);
  const two = extendMost([[0, 8], [4, 12]], 6);
  assert.equal(eulerPieces(two), 22);
  assert.ok(two.some((cut) => cutKey(cut) === '0-8') && two.some((cut) => cutKey(cut) === '4-12'));
  assert.equal(eulerPieces(extendMost([[1, 6]], 3)), 7);
});

test('자르기를 받지 않는 때: 같은 선, 한 점', () => {
  assert.equal(cutProblem([[0, 8]], [0, 8]), 'same');
  assert.equal(cutProblem([[0, 8]], [8, 0]), 'same');
  assert.equal(cutProblem([[0, 8]], [3, 3]), 'point');
  assert.equal(cutProblem([[0, 8]], [3, 9]), null);
});

test('판 적기: 맞지 않는 판은 받지 않는다. 풀이는 다른 방법으로 센 것과 같다', () => {
  assert.equal(checkBoard({ kind: 'most', cuts: 3, given: [] }), null);
  assert.equal(checkBoard({ kind: 'most', cuts: 8, given: [] }), 'cuts');
  assert.equal(checkBoard({ kind: 'most', cuts: 6, given: [[1, 6]] }), 'most');
  assert.equal(checkBoard({ kind: 'most', cuts: 2, given: [[0, 8], [4, 12]] }), 'given');
  assert.equal(checkBoard({ kind: 'table', rows: [1, 2, 4], guesses: [] }), 'rows');
  assert.equal(checkBoard({ kind: 'table', rows: [1, 2, 3], guesses: [5] }), 'guesses');
  assert.equal(checkBoard({ kind: 'count', given: [[0, 8]] }), 'given');
  assert.equal(checkBoard({ kind: 'count', given: [[0, 8], [8, 0]] }), 'given');
  assert.equal(checkBoard({ kind: 'exact', cuts: 3, target: 8, example: exampleOf(3, 7) }), 'target');
  assert.equal(checkBoard({ kind: 'exact', cuts: 3, target: 6, example: exampleOf(3, 7) }), 'example');
  assert.equal(checkBoard({ kind: 'nope' }), 'no-board');
  const count = { kind: 'count', given: readCuts('4-13 2-6 7-11 0-8 3-12') };
  assert.equal(solve(count).pieces, eulerPieces(count.given));
  assert.equal(solve(count).points, bruteMeetCount(count.given));
  const most = { kind: 'most', cuts: 6, given: readCuts('2-9 5-13') };
  assert.equal(eulerPieces(solve(most).example), solve(most).most);
});

test('풀이 프로그램이 알려 준 것: 6번에 22조각이 되는 끝점 고르기는 1820가지 가운데 1024가지, 7번에 29조각은 120가지 가운데 28가지다', () => {
  // 모든 선이 서로 만나려면 끝점 2k개를 골라 차례로 i번째와 (i + k)번째를 이어야 한다. 남는 것은 세 선이 한 점에서 만나는지뿐이다
  const tally = (k) => {
    let all = 0;
    let top = 0;
    const pick = (start, chosen) => {
      if (chosen.length === 2 * k) {
        all += 1;
        const cuts = [];
        for (let i = 0; i < k; i++) cuts.push([chosen[i], chosen[i + k]]);
        if (piecesOf(cuts) === mostOf(k)) top += 1;
        return;
      }
      for (let point = start; point <= POINTS - (2 * k - chosen.length); point++) pick(point + 1, [...chosen, point]);
    };
    pick(0, []);
    return [all, top];
  };
  assert.deepEqual(tally(6), [1820, 1024]);
  assert.deepEqual(tally(7), [120, 28]);
});
