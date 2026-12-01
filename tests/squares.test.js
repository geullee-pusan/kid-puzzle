// 판 속 정사각형 세기의 셈(src/core/squares.js)을 다른 방법(네 점의 모든 묶음, 한 칸씩 밀기)과 견준다.
// 판 위의 정사각형 모두, 모양마다의 수, 두 꼭짓점으로 찾기, 한 크기씩 밀어 보기, 찾은 것의 목록, 판의 규격을 본다.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createRng, randInt } from '../src/core/rng.js';
import {
  LIMITS,
  TILTS,
  checkBoard,
  cornersOf,
  countByShape,
  foundOk,
  fromCorners,
  keyOf,
  makeBoard,
  onBoard,
  parseKey,
  shapeIndex,
  shapeOf,
  shelfOf,
  slideOf,
  slideSizes,
  solve,
  squareOfCorners,
  squareTotals,
  squaresOf,
} from '../src/core/squares.js';
import { bruteSquares, slideCount } from './helpers/brute-squares.js';

const cornerKey = (square) => cornersOf(square).map((point) => point.join(',')).sort().join('|');

/** 풀이 프로그램과 네 점의 모든 묶음이 같은 정사각형들을 찾는가 */
function sameAsBrute(board, where) {
  const mine = squaresOf(board);
  const brute = bruteSquares(board);
  assert.equal(mine.length, brute.total, `${where}: 수`);
  assert.deepEqual(new Set(mine.map(cornerKey)), brute.keys, `${where}: 정사각형`);
  // 모양마다의 수를 더하면 모두이고, 한 변 길이의 제곱마다의 수도 같다
  const solved = solve(board);
  assert.equal(solved.total, brute.total, where);
  assert.equal(solved.upright, brute.upright, where);
  const bySide = new Map();
  for (const { shape, count } of solved.shapes) {
    const [a, b] = shape.split('-').map(Number);
    bySide.set(a * a + b * b, (bySide.get(a * a + b * b) ?? 0) + count);
  }
  assert.deepEqual(bySide, brute.bySide, `${where}: 크기마다`);
  return mine;
}

test('빠진 것이 없는 금 판: 네 점의 모든 묶음과 한 칸씩 밀기와 같다. 정사각형 판은 1, 5, 14, 30, 55, 91개다', () => {
  for (let h = 1; h <= 6; h++) {
    for (let w = h; w <= 6; w++) {
      const board = makeBoard('grid', w, h);
      const mine = w * h <= 30 ? sameAsBrute(board, `${h}×${w}`) : squaresOf(board);
      assert.equal(mine.length, slideCount(w, h), `${h}×${w}`);
      // 가로와 세로를 바꾼 판도 수가 같다
      assert.equal(solve(makeBoard('grid', h, w)).total, mine.length);
      // 반듯한 것만 있다
      assert.ok(mine.every((square) => square.b === 0));
    }
  }
  assert.deepEqual(squareTotals(6), [1, 5, 14, 30, 55, 91]);
  // 6×6 판도 네 점의 모든 묶음으로 확인한다(사다리의 가장 큰 판)
  sameAsBrute(makeBoard('grid', 6, 6), '6×6');
  // 크기마다의 수는 (가로 − k + 1) × (세로 − k + 1)이다(풀이 프로그램이 알려 준 것을 다른 셈으로 확인)
  for (const [w, h] of [[4, 3], [5, 3], [6, 6]]) {
    for (const { shape, count } of countByShape(makeBoard('grid', w, h))) {
      const k = Number(shape.split('-')[0]);
      assert.equal(count, (w - k + 1) * (h - k + 1), `${h}×${w} ${k}칸`);
    }
  }
});

test('점 판: 비스듬한 것도 센다. 네 점의 모든 묶음과 같고, 점 2×2부터 6×6까지 1, 6, 20, 50, 105개다', () => {
  const totals = [];
  for (let n = 1; n <= 5; n++) {
    sameAsBrute(makeBoard('dots', n, n), `점 ${n + 1}×${n + 1}`);
    totals.push(solve(makeBoard('dots', n, n)).total);
  }
  assert.deepEqual(totals, [1, 6, 20, 50, 105]);
  // 반듯한 것만 세면 같은 크기의 금 판과 같다
  for (let n = 1; n <= 5; n++) assert.equal(solve(makeBoard('dots', n, n)).upright, solve(makeBoard('grid', n, n)).total);
  // 직사각형 점 판도
  for (const [w, h] of [[3, 1], [4, 2], [5, 3]]) sameAsBrute(makeBoard('dots', w, h), `점 ${h + 1}×${w + 1}`);
  // 비스듬한 모양은 TILTS의 차례대로 놓이고, 가장 큰 점 판에 놓일 수 있는 것이 모두 들어 있다
  const shapes = countByShape(makeBoard('dots', 5, 5)).map((item) => item.shape);
  assert.deepEqual(shapes.filter((shape) => !shape.endsWith('-0')), TILTS);
  assert.deepEqual(TILTS.map(shapeIndex), [6, 7, 8, 9, 10, 11]);
});

test('반듯한 틀: 비스듬한 정사각형은 가로세로 (a + b)칸인 반듯한 틀에 꼭 맞고, 한 변이 k칸인 틀 하나에는 정사각형이 꼭 k개 들어간다', () => {
  for (let n = 1; n <= 5; n++) {
    const board = makeBoard('dots', n, n);
    const frames = new Map();
    for (const square of squaresOf(board)) {
      const xs = cornersOf(square).map(([x]) => x);
      const ys = cornersOf(square).map(([, y]) => y);
      const side = Math.max(...xs) - Math.min(...xs);
      assert.equal(side, Math.max(...ys) - Math.min(...ys));
      assert.equal(side, square.a + square.b);
      const key = `${Math.min(...xs)},${Math.min(...ys)},${side}`;
      frames.set(key, (frames.get(key) ?? 0) + 1);
    }
    for (const [key, count] of frames) assert.equal(count, Number(key.split(',')[2]), `점 ${n + 1}×${n + 1} 틀 ${key}`);
    // 틀은 한 칸씩 밀어 놓이는 자리마다 있다(k칸 틀은 (n − k + 1)²곳)
    for (let k = 1; k <= n; k++) assert.equal([...frames.keys()].filter((key) => key.endsWith(`,${k}`)).length, (n - k + 1) ** 2);
  }
});

test('빠진 칸(점)이 있는 판: 정해 둔 판과 시드로 고른 판 마흔 개를 네 점의 모든 묶음과 견준다', () => {
  // 가운데 칸이 빠진 5×5 판: 1칸 24개, 2칸 12개, 3칸 이상은 없다
  const middle = makeBoard('grid', 5, 5, { holes: [12] });
  sameAsBrute(middle, '가운데가 빠진 5×5');
  assert.deepEqual(countByShape(middle), [{ shape: '1-0', count: 24 }, { shape: '2-0', count: 12 }]);
  // 맨 윗줄 가운데 칸이 빠진 3×3 판은 10개다(직접 만들기의 안내 글이 묻는 판)
  assert.equal(solve(makeBoard('grid', 3, 3, { holes: [1] })).total, 10);
  const rng = createRng(20261201);
  for (let index = 0; index < 40; index++) {
    const kind = index % 2 === 0 ? 'grid' : 'dots';
    const w = randInt(rng, 1, kind === 'grid' ? 5 : 4);
    const h = randInt(rng, 1, kind === 'grid' ? 5 : 4);
    const spots = kind === 'grid' ? w * h : (w + 1) * (h + 1);
    const holes = [...new Set(Array.from({ length: randInt(rng, 0, 3) }, () => randInt(rng, 0, spots - 1)))].sort((a, b) => a - b);
    const board = makeBoard(kind, w, h, { holes });
    assert.equal(checkBoard(board), null);
    sameAsBrute(board, `${kind} ${w}×${h} ${holes}`);
  }
});

test('두 꼭짓점으로 찾기: 작은 판의 모든 점의 짝에서, 정사각형을 주는 것과 마주 보는 꼭짓점이 그 두 점인 정사각형이 꼭 맞는다. 받지 않는 까닭도 맞다', () => {
  const boards = [makeBoard('grid', 3, 3), makeBoard('grid', 4, 2, { holes: [5] }), makeBoard('dots', 3, 3), makeBoard('dots', 3, 2, { holes: [6] })];
  for (const board of boards) {
    const squares = squaresOf(board);
    const points = [];
    for (let y = 0; y <= board.h; y++) for (let x = 0; x <= board.w; x++) points.push([x, y]);
    for (const p of points) {
      for (const q of points) {
        const result = fromCorners(board, p, q);
        // 마주 보는 꼭짓점이 p, q인 판 위의 정사각형(있으면 하나뿐이다)
        const wanted = squares.filter((square) => {
          const c = cornersOf(square).map((point) => point.join(','));
          return (c[0] === p.join(',') && c[2] === q.join(',')) || (c[2] === p.join(',') && c[0] === q.join(',')) || (c[1] === p.join(',') && c[3] === q.join(',')) || (c[3] === p.join(',') && c[1] === q.join(','));
        });
        assert.ok(wanted.length <= 1);
        if (wanted.length === 1) {
          assert.deepEqual(result.square, wanted[0], `${board.kind} ${p} ${q}`);
          continue;
        }
        assert.equal(result.square, undefined, `${board.kind} ${p} ${q}`);
        const [dx, dy] = [q[0] - p[0], q[1] - p[1]];
        const gone = (point) => board.kind === 'dots' && board.holes.includes(point[1] * (board.w + 1) + point[0]);
        if (gone(p) || gone(q)) assert.equal(result.problem, 'hole');
        else if (dx === 0 && dy === 0) assert.equal(result.problem, 'same');
        else if (board.kind === 'grid' && (dx === 0 || dy === 0)) assert.equal(result.problem, 'line');
        else if (board.kind === 'grid' && Math.abs(dx) !== Math.abs(dy)) assert.equal(result.problem, 'oblong');
        else if ((dx + dy) % 2 !== 0) assert.equal(result.problem, 'between');
        else assert.ok(['off', 'hole'].includes(result.problem), `${board.kind} ${p} ${q}: ${result.problem}`);
      }
    }
  }
  // 이름: 정사각형 하나에 적는 법이 하나다. 네 꼭짓점에서 다시 찾아도 같다
  for (const square of squaresOf(makeBoard('dots', 4, 4))) {
    assert.deepEqual(parseKey(keyOf(square)), square);
    assert.deepEqual(squareOfCorners(cornersOf(square)), square);
    assert.deepEqual(squareOfCorners(cornersOf(square).reverse()), square);
  }
  assert.equal(parseKey('1,2,0,1'), null);
  assert.equal(parseKey('a,b'), null);
});

test('한 크기씩 밀어 보기: 놓이는 자리는 그 크기의 반듯한 정사각형과 같고, 빠진 것이 없는 판은 가로 자리 × 세로 자리다', () => {
  for (const board of [makeBoard('grid', 5, 5), makeBoard('grid', 4, 3), makeBoard('grid', 5, 5, { holes: [12] }), makeBoard('dots', 3, 3), makeBoard('dots', 3, 3, { holes: [5] })]) {
    assert.deepEqual(slideSizes(board), Array.from({ length: Math.min(board.w, board.h) }, (_, index) => index + 1));
    for (const k of slideSizes(board)) {
      const slide = slideOf(board, k);
      const upright = squaresOf(board).filter((square) => square.b === 0 && square.a === k);
      assert.deepEqual(slide.positions, upright.map(({ x, y }) => [x, y]));
      if (board.holes.length === 0) {
        assert.deepEqual([slide.across, slide.down], [board.w - k + 1, board.h - k + 1]);
        assert.equal(slide.positions.length, slide.across * slide.down);
      } else assert.deepEqual([slide.across, slide.down], [null, null]);
    }
  }
  // 가운데가 빠진 5×5 판에서 2칸짜리는 16자리가 아니라 12자리, 3칸짜리는 0자리다
  assert.equal(slideOf(makeBoard('grid', 5, 5, { holes: [12] }), 2).positions.length, 12);
  assert.equal(slideOf(makeBoard('grid', 5, 5, { holes: [12] }), 3).positions.length, 0);
});

test('찾은 것의 목록과 모양마다 묶기, 판의 규격', () => {
  const board = makeBoard('dots', 3, 3);
  const all = squaresOf(board).map(keyOf);
  assert.equal(foundOk(board, all), true);
  assert.equal(foundOk(board, [all[0], all[0]]), false);
  assert.equal(foundOk(board, ['9,9,1,0']), false);
  assert.equal(foundOk(makeBoard('grid', 3, 3), ['1,0,1,1']), false, '금 판에는 비스듬한 것이 없다');
  const shelf = shelfOf([...all].reverse());
  assert.deepEqual(shelf.map((group) => group.shape), ['1-0', '2-0', '3-0', '1-1', '2-1']);
  assert.deepEqual(shelf.map((group) => group.keys.length), [9, 4, 1, 4, 2]);
  assert.deepEqual(shelf.flatMap((group) => group.keys), all, '모양의 차례, 그 안은 위에서 아래로');
  for (const key of all) assert.equal(onBoard(board, parseKey(key)), true);
  assert.equal(shapeOf({ x: 2, y: 0, a: 1, b: 2 }), '2-1');
  // 규격
  assert.equal(checkBoard(makeBoard('grid', LIMITS.grid.max, LIMITS.grid.max)), null);
  assert.equal(checkBoard(makeBoard('grid', 7, 1)), 'size');
  assert.equal(checkBoard(makeBoard('dots', 6, 2)), 'size');
  assert.equal(checkBoard(makeBoard('grid', 2, 2, { holes: [4] })), 'holes');
  assert.equal(checkBoard({ ...makeBoard('grid', 2, 2), holes: [1, 1] }), 'holes');
  assert.equal(checkBoard(makeBoard('dots', 2, 2, { holes: [8] })), null);
  assert.equal(checkBoard(makeBoard('grid', 2, 2, { guess: true, lock: true })), 'flags');
  assert.equal(checkBoard({ kind: 'hex', w: 2, h: 2, holes: [], guess: false, lock: false }), 'kind');
});
