// 직선으로 가르기의 판 규격, 직선 다루기, 조각과 점 세기, 아래 끝, 풀이 프로그램을 확인한다.
// 조각과 든 점, 가장 적은 직선의 수는 풀이 프로그램과 다른 방법(tests/helpers/brute-linesplit.js: 판을 정확한 분수로 잘라 조각을 만들고,
// 가르는 모양 k개를 고르는 모든 경우를 가지치기 없이 해 본다)으로 다시 구해 견준다.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { CELLS, MAKE_LIMIT, MARKS, MAX_DOTS, MAX_LINES, MIN_DOTS, PER_SIDE, SIDE, allowedLines, checkBoard, crowdedGroups, cutsOf, dotSpot, groupsOf, isSplit, lineOk, lineProblem, linesOk, lowerBound, markSpot, mostPieces, piecesBound, piecesOf, shapesOf, sideOf, solve, solveBoard, threadsOf, touches } from '../src/core/linesplit.js';
import { createRng, randInt } from '../src/core/rng.js';
import { bruteMin, linesFor, markAt, regionsOf, splitByRegions } from './helpers/brute-linesplit.js';

/** 시드로 고른 점 n개(한 칸에 하나) */
function randomDots(rng, n) {
  const dots = [];
  while (dots.length < n) {
    const dot = [randInt(rng, 0, CELLS - 1), randInt(rng, 0, CELLS - 1)];
    if (!dots.some(([c, r]) => c === dot[0] && r === dot[1])) dots.push(dot);
  }
  return dots;
}

test('판과 표시: 8칸 판, 변마다 표시 7개(모두 28개)가 칸 금 자리에 시계 방향으로 놓인다. 점은 칸 가운데다', () => {
  assert.deepEqual([SIDE, CELLS, PER_SIDE, MARKS, MIN_DOTS, MAX_DOTS, MAX_LINES], [16, 8, 7, 28, 2, 10, 10]);
  for (let mark = 0; mark < MARKS; mark++) assert.deepEqual(markSpot(mark), markAt(mark), String(mark));
  assert.deepEqual([markSpot(0), markSpot(6), markSpot(7), markSpot(14), markSpot(21), markSpot(27)], [[2, 0], [14, 0], [16, 2], [14, 16], [0, 14], [0, 2]]);
  assert.deepEqual([0, 6, 7, 13, 14, 20, 21, 27].map(sideOf), [0, 0, 1, 1, 2, 2, 3, 3]);
  assert.deepEqual(dotSpot([0, 0]), [1, 1]);
  assert.deepEqual(dotSpot([7, 3]), [15, 7]);
  assert.equal(checkBoard({ dots: [[1, 1], [2, 2]] }), null);
  assert.equal(checkBoard({ dots: [[1, 1]] }), 'count');
  assert.equal(checkBoard({ dots: Array.from({ length: 11 }, (_, index) => [index % 8, Math.floor(index / 8)]) }), 'count');
  assert.equal(checkBoard({ dots: [[1, 1], [8, 2]] }), 'cell');
  assert.equal(checkBoard({ dots: [[1, 1], [1, 1]] }), 'same');
  assert.equal(checkBoard(null), 'board');
});

test('직선: 서로 다른 변의 두 표시만 잇고, 점에 닿는 직선(거리 0.7보다 가까움)과 벌써 그은 직선, 열한째 직선은 받지 않는다', () => {
  const board = { dots: [[3, 3], [4, 3]] };
  assert.ok(lineOk([3, 17]));
  assert.ok(!lineOk([17, 3]));
  assert.ok(!lineOk([0, 6]));
  assert.equal(lineProblem(board, [], [3, 3]), 'point');
  assert.equal(lineProblem(board, [], [0, 6]), 'side');
  // 두 점 사이의 세로 직선(가운데 x = 8)은 두 점에서 1만큼 떨어져 있다
  assert.equal(lineProblem(board, [], [17, 3]), null);
  assert.equal(lineProblem(board, [[3, 17]], [17, 3]), 'same');
  // 가로 직선 y = 8은 점 (7, 7)에서 1만큼 떨어지고, 비스듬한 직선 (0, 6)~(16, 8)은 점 (7, 7)에 0.12쯤으로 닿는다
  assert.equal(lineProblem(board, [], [10, 24]), null);
  assert.equal(lineProblem(board, [], [10, 25]), 'dot');
  assert.ok(touches([10, 25], [3, 3]));
  assert.ok(!touches([10, 24], [3, 3]));
  const full = allowedLines(board).slice(0, MAX_LINES);
  assert.equal(lineProblem(board, full, allowedLines(board)[MAX_LINES]), 'full');
  assert.ok(linesOk(board, full));
  assert.ok(!linesOk(board, [[3, 17], [3, 17]]));
  assert.ok(!linesOk(board, [[10, 25]]));
  // 그을 수 있는 직선은 직선의 식으로 따로 구한 것과 같다
  const rng = createRng(11);
  for (let round = 0; round < 12; round++) {
    const dots = randomDots(rng, randInt(rng, 2, 10));
    assert.deepEqual(allowedLines({ dots }), linesFor(dots), JSON.stringify(dots));
  }
});

test('조각과 든 점: 판을 분수로 잘라 만든 조각과 같다. 조각의 수는 1 + 직선 + Σ(만나는 점마다 지나는 직선 − 1)', () => {
  const rng = createRng(23);
  for (let round = 0; round < 60; round++) {
    const dots = randomDots(rng, randInt(rng, 2, 9));
    const pool = allowedLines({ dots });
    const lines = [];
    const k = randInt(rng, 0, 5);
    while (lines.length < k) {
      const line = pool[randInt(rng, 0, pool.length - 1)];
      if (!lines.some((item) => item[0] === line[0] && item[1] === line[1])) lines.push(line);
    }
    const board = { dots };
    const regions = regionsOf(dots, lines);
    assert.equal(piecesOf(lines), regions.pieces, JSON.stringify({ dots, lines }));
    const groups = groupsOf(board, lines).map((group) => group.join(',')).sort();
    assert.deepEqual(groups, regions.dotsIn.filter((list) => list.length > 0).map((list) => list.join(',')).sort());
    assert.equal(isSplit(board, lines), splitByRegions(dots, lines));
    assert.equal(crowdedGroups(board, lines).length, regions.dotsIn.filter((list) => list.length > 1).length);
    // 그림의 조각도 수가 같고, 점은 모두 한 번씩 들어간다
    const shapes = shapesOf(board, lines);
    assert.equal(shapes.length, regions.pieces);
    assert.deepEqual(shapes.flatMap((shape) => shape.dots).sort((a, b) => a - b), dots.map((_, index) => index));
  }
  // 세 직선이 한 점에서 만나면 조각은 7개가 아니라 6개다(가로, 세로, 대각선이 가운데에서 만난다)
  assert.equal(piecesOf([[3, 17], [10, 24], [27, 13]]), 6);
  assert.equal(regionsOf([], [[3, 17], [10, 24], [27, 13]]).pieces, 6);
  // 테두리의 같은 표시에서 만나는 두 직선은 판 안에서 만나지 않는다
  assert.equal(piecesOf([[3, 17], [3, 10]]), 3);
});

test('직선 k개로 생기는 조각은 많아야 2, 4, 7, 11, 16개다. 점 n개를 가르려면 조각 수로 센 아래 끝만큼은 있어야 한다', () => {
  assert.deepEqual([1, 2, 3, 4, 5].map(mostPieces), [2, 4, 7, 11, 16]);
  assert.deepEqual([2, 3, 4, 5, 7, 8, 10, 11, 12].map(piecesBound), [1, 2, 2, 3, 3, 4, 4, 4, 5]);
  // 아무 직선이나 k개 그어도 조각은 그보다 많지 않다
  const rng = createRng(5);
  for (let round = 0; round < 40; round++) {
    const pool = allowedLines({ dots: [[0, 0], [7, 7]] });
    const k = randInt(rng, 1, 6);
    const lines = [];
    while (lines.length < k) {
      const line = pool[randInt(rng, 0, pool.length - 1)];
      if (!lines.some((item) => item[0] === line[0] && item[1] === line[1])) lines.push(line);
    }
    assert.ok(piecesOf(lines) <= mostPieces(k));
  }
});

test('아래 끝: 조각 수, 한 줄로 선 점(m − 1), 볼록한 둘레 위의 점(m ÷ 2를 올림) 가운데 가장 큰 것. 가장 적은 수는 늘 그 이상이다', () => {
  assert.deepEqual(lowerBound({ dots: [[1, 1], [6, 2], [3, 6]] }), { pieces: 2, row: 0, ring: 0, best: 2, rowDots: [], ringDots: [] });
  const row = lowerBound({ dots: [[1, 3], [2, 3], [3, 3], [4, 3], [5, 3], [3, 6]] });
  assert.deepEqual([row.pieces, row.row, row.best, row.rowDots], [3, 4, 4, [0, 1, 2, 3, 4]]);
  const ring = lowerBound({ dots: [[1, 2], [3, 0], [6, 1], [7, 4], [5, 7], [2, 7], [0, 5]] });
  assert.deepEqual([ring.pieces, ring.ring, ring.best, ring.ringDots.length], [3, 4, 4, 7]);
  // 가운데 점이 있으면 둘레 위의 점이 아니다
  assert.equal(lowerBound({ dots: [[1, 1], [6, 1], [6, 6], [1, 6], [3, 3]] }).ring, 2);
  const rng = createRng(31);
  for (let round = 0; round < 30; round++) {
    const dots = randomDots(rng, randInt(rng, 2, 7));
    assert.ok(lowerBound({ dots }).best <= bruteMin(dots).best, JSON.stringify(dots));
  }
});

test('풀이: 가장 적은 직선의 수가 모든 경우를 해 본 것과 같고, 알려 준 직선들이 조각으로 따져도 모든 점을 가른다', () => {
  const rng = createRng(47);
  for (let round = 0; round < 40; round++) {
    const dots = randomDots(rng, randInt(rng, 2, 7));
    const found = solveBoard({ dots });
    assert.ok(found.done);
    assert.equal(found.best, bruteMin(dots).best, JSON.stringify(dots));
    assert.equal(found.lines.length, found.best);
    assert.ok(linesOk({ dots }, found.lines));
    assert.ok(splitByRegions(dots, found.lines), JSON.stringify(dots));
  }
  // 한 줄로 선 점 n개는 n − 1개(이 판의 표시로도 된다)
  assert.equal(solve({ dots: [[0, 7], [1, 6], [2, 5], [3, 4], [4, 3], [5, 2], [6, 1]] }).best, 6);
  // 가르는 모양마다 직선은 하나씩, 모든 점을 한쪽에 두는 직선은 없다
  const cuts = cutsOf({ dots: [[1, 1], [6, 2], [3, 6]] });
  assert.equal(new Set(cuts.map((cut) => cut.mask)).size, cuts.length);
  assert.ok(cuts.every((cut) => cut.mask > 0 && (cut.mask & 1) === 0));
});

test('직접 만들기의 판: 점 10개까지의 아무 판도 정한 갈래 안에서 끝까지 따진다', () => {
  const rng = createRng(59);
  let most = 0;
  for (let round = 0; round < 60; round++) {
    const dots = randomDots(rng, randInt(rng, 8, 10));
    const found = solveBoard({ dots }, { limit: MAKE_LIMIT });
    assert.ok(found.done, JSON.stringify(dots));
    assert.ok(found.best <= dots.length - 1);
    most = Math.max(most, found.nodes);
  }
  assert.ok(most < MAKE_LIMIT / 10, String(most));
  // 갈래의 위 끝을 넘으면 끝까지 따지지 못했다고 알린다
  assert.deepEqual(solveBoard({ dots: [[0, 0], [1, 1], [2, 2]] }, { limit: 0 }).done, false);
});

test('한 조각에 든 점 잇기: 같은 조각의 점만 잇고, 이은 선은 어떤 직선과도 만나지 않는다. 조각마다 (점 − 1)개', () => {
  const rng = createRng(71);
  for (let round = 0; round < 40; round++) {
    const dots = randomDots(rng, randInt(rng, 3, 10));
    const pool = allowedLines({ dots });
    const lines = pool.filter((_, index) => index % randInt(rng, 7, 40) === 0).slice(0, 4);
    const board = { dots };
    const threads = threadsOf(board, lines);
    const groups = crowdedGroups(board, lines);
    assert.equal(threads.length, groups.reduce((sum, group) => sum + group.length - 1, 0));
    for (const [i, j] of threads) {
      assert.ok(groups.some((group) => group.includes(i) && group.includes(j)));
      for (const line of lines) {
        const [ax, ay] = markAt(line[0]);
        const [bx, by] = markAt(line[1]);
        const side = ([x, y]) => Math.sign((bx - ax) * (y - ay) - (by - ay) * (x - ax));
        assert.equal(side(dotSpot(dots[i])), side(dotSpot(dots[j])));
      }
    }
  }
  assert.deepEqual(threadsOf({ dots: [[1, 1], [6, 2]] }, [[3, 17]]), []);
});
