// 네 칸 다섯 가지를 한 번씩의 판과 풀이를 점검한다: 조각의 모양, 바둑판 색칠로 조각이 덮는 색, 덮는 방법의 수(모든 자리를 짝지어 보는 다른 방법과 견준다),
// 직사각형 판, 조각 하나 바꾸기, 안 되는 까닭, 모든 경우 펼쳐 보기, 놓고 빼기.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createRng, randInt } from '../src/core/rng.js';
import {
  KINDS,
  ORIENTS,
  allSwaps,
  boardOfRows,
  casesAt,
  cellsAt,
  checkBoard,
  circleOptions,
  colourCounts,
  countCovers,
  deadCells,
  fits,
  isCovered,
  isShape,
  rectBoard,
  reasonFor,
  replay,
  rowsOfBoard,
  shapeOf,
  solve,
  swapped,
  transformBoard,
} from '../src/core/tetra.js';
import { bruteCount, bruteDead, parityCounts, parityCovers, variants } from './helpers/brute-tetra.js';

test('조각: 다섯 종류, 놓이는 모양은 2 + 1 + 4 + 8 + 4 = 19가지(다른 방법으로 만든 모양과 같다)', () => {
  assert.deepEqual(KINDS, ['long', 'square', 'tee', 'bend', 'zig']);
  assert.deepEqual(KINDS.map((kind) => ORIENTS[kind].length), [2, 1, 4, 8, 4]);
  for (const kind of KINDS) {
    assert.equal(variants(kind).length, ORIENTS[kind].length, kind);
    const keys = (list) => list.map((cells) => cells.map(([x, y]) => `${x},${y}`).sort().join(' ')).sort();
    assert.deepEqual(keys(ORIENTS[kind]), keys(variants(kind)), kind);
  }
  // 쟁반의 모양: 네 번 돌리면 처음으로, 뒤집고 반대로 돌린 것은 지금 모양을 뒤집은 것
  for (const kind of KINDS) {
    for (let turn = 0; turn < 4; turn++) {
      for (const flip of [false, true]) {
        const now = shapeOf(kind, turn, flip);
        const flipped = shapeOf(kind, (4 - turn) % 4, !flip);
        const mirrored = now.map(([x, y]) => [Math.max(...now.map((p) => p[0])) - x, y]).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
        assert.deepEqual(flipped, mirrored, `${kind} ${turn} ${flip}`);
      }
    }
  }
  assert.equal(isShape('tee', 5, [0, 1, 2, 6]), true);
  assert.equal(isShape('tee', 5, [0, 1, 2, 7]), false);
  assert.equal(isShape('zig', 5, [1, 2, 5, 6]), true);
});

test('바둑판 색칠: 일자, 네모, ㄱ자, 번개는 어디에 놓아도 두 색을 2칸씩, ㅗ자는 한 색을 3칸이나 1칸 덮는다', () => {
  for (const kind of ['long', 'square', 'bend', 'zig']) assert.deepEqual(parityCovers(kind), [2], kind);
  assert.deepEqual(parityCovers('tee'), [1, 3]);
  // 풀이 프로그램의 동그라미 칸 수(다섯 조각은 9칸이나 11칸, ㅗ자가 없으면 8칸, 둘이면 8, 10, 12칸)
  assert.deepEqual(circleOptions(KINDS), [9, 11]);
  assert.deepEqual(circleOptions(['long', 'square', 'bend', 'bend', 'zig']), [10]);
  assert.deepEqual(circleOptions(['long', 'tee', 'tee', 'bend', 'zig']), [8, 10, 12]);
  assert.deepEqual(circleOptions(['tee', 'bend']), [3, 5]);
  assert.deepEqual(colourCounts(5, rectBoard(5, 4).cells), [10, 10]);
});

test('직사각형은 한 가지도 안 된다: 칸 20개인 직사각형(1×20, 2×10, 4×5)은 다섯 조각으로 덮이지 않고, 까닭은 색칠이다', () => {
  for (const [w, h] of [[20, 1], [10, 2], [5, 4], [4, 5], [2, 10]]) {
    const board = rectBoard(w, h);
    assert.equal(bruteCount(board, KINDS), 0, `${w}×${h}`);
    assert.deepEqual(parityCounts(board), [10, 10]);
    if (w > 10 || h > 10) continue;
    assert.equal(checkBoard(board), null);
    assert.equal(countCovers(board, KINDS).count, 0);
    assert.equal(reasonFor(board), 'colour');
  }
});

test('조각 하나 바꾸기: 가로 5칸 세로 4칸은 네모를 ㅗ자로, ㅗ자를 ㄱ자로, 번개를 ㅗ자로 바꿀 때만 덮이고, 가로 10칸 세로 2칸은 어떻게 바꿔도 안 된다', () => {
  const wide = rectBoard(5, 4, KINDS, true);
  const result = solve(wide);
  assert.deepEqual(
    result.swaps.map(({ slot, kind }) => [KINDS[slot], kind]),
    [['square', 'tee'], ['tee', 'bend'], ['zig', 'tee']],
  );
  for (const swap of allSwaps(KINDS)) {
    const brute = bruteCount(wide, swapped(KINDS, swap));
    assert.equal(brute > 0, result.swaps.some((item) => item.slot === swap.slot && item.kind === swap.kind), `${KINDS[swap.slot]}→${swap.kind}`);
  }
  // 덮이는 바꾸기마다 덮는 방법의 수(같은 종류 둘은 한 가지로 센다. 뒤집거나 돌려 같은 것도 따로 센다)
  assert.deepEqual(result.swaps.map((swap) => bruteCount(wide, swapped(KINDS, swap))), [32, 16, 8]);
  for (const swap of result.swaps) assert.equal(countCovers(wide, swapped(KINDS, swap), 100).count, bruteCount(wide, swapped(KINDS, swap)));
  const long = rectBoard(10, 2, KINDS, true);
  assert.equal(solve(long).swaps.length, 0);
  for (const swap of allSwaps(KINDS)) assert.equal(bruteCount(long, swapped(KINDS, swap)), 0, `2×10 ${KINDS[swap.slot]}→${swap.kind}`);
  assert.equal(allSwaps(KINDS).length, 20);
});

test('덮는 방법의 수: 시드 모양 150개에서 풀이 프로그램이 센 수가 모든 자리를 짝지어 본 수와 같고, 찾은 덮는 법이 규칙에 맞는다', () => {
  const rng = createRng(20261201);
  let yes = 0;
  for (let round = 0; round < 150; round++) {
    // 가로 6칸 세로 5칸 안에서 칸 20개짜리 한 덩어리를 키운다
    const cells = new Set([randInt(rng, 0, 29)]);
    while (cells.size < 20) {
      const from = [...cells][randInt(rng, 0, cells.size - 1)];
      const x = from % 6;
      const next = [x > 0 ? from - 1 : -1, x < 5 ? from + 1 : -1, from - 6, from + 6][randInt(rng, 0, 3)];
      if (next >= 0 && next < 30) cells.add(next);
    }
    const board = { w: 6, h: 5, cells: [...cells].sort((a, b) => a - b), pieces: KINDS.slice(), swap: false };
    assert.equal(checkBoard(board), null);
    const brute = bruteCount(board, KINDS);
    const found = countCovers(board, KINDS, 1000);
    assert.equal(found.count, brute, rowsOfBoard(board).join('/'));
    const result = solve(board);
    assert.equal(result.possible, brute > 0);
    if (brute > 0) {
      yes += 1;
      assert.deepEqual(result.cover.map((part) => part.kind).sort(), KINDS.slice().sort());
      assert.ok(result.cover.every((part) => isShape(part.kind, board.w, part.cells)));
      assert.deepEqual(result.cover.flatMap((part) => part.cells).sort((a, b) => a - b), board.cells);
      assert.equal(result.reason, null);
    } else {
      // 안 되는 까닭: 색칠이면 동그라미 칸이 9칸도 11칸도 아니다. 아니면 색은 맞는다
      const [circles] = colourCounts(board.w, board.cells);
      assert.equal(result.reason === 'colour', circles !== 9 && circles !== 11, rowsOfBoard(board).join('/'));
      if (result.reason === 'dead') assert.ok(bruteDead(board, new Set(), KINDS).length > 0);
    }
  }
  assert.ok(yes > 10 && yes < 140, `덮이는 모양 ${yes}개`);
});

test('안 되는 까닭과 모든 경우 펼쳐 보기: 덮을 수 없는 칸은 다른 방법과 같고, 마름모 칸은 덮는 방법이 가장 적은 빈칸이다', () => {
  const board = boardOfRows(['.#####', '...##.', '.###..', '#####.', '#####.']);
  assert.equal(bruteCount(board, KINDS), 0);
  assert.deepEqual(colourCounts(board.w, board.cells), [9, 11]);
  assert.deepEqual(deadCells(board, new Set(), KINDS), []);
  const cases = casesAt(board, new Set(), KINDS);
  assert.equal(cases.cell, 1);
  assert.deepEqual(
    cases.ways.map((way) => [way.kind, way.cells, way.dead]),
    [['long', [1, 2, 3, 4], [5]], ['bend', [1, 2, 3, 9], [4, 5, 10]]],
  );
  for (const way of cases.ways) assert.deepEqual(way.dead, bruteDead(board, new Set(way.cells), KINDS.filter((kind) => kind !== way.kind)));
  assert.equal(reasonFor(board), 'cases');
  // 어느 조각으로도 덮을 수 없는 칸이 있는 판
  const crossLike = { w: 7, h: 5, cells: [3, 10, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 30, 31, 32, 33], pieces: KINDS.slice(), swap: false };
  assert.equal(checkBoard(crossLike), null);
  assert.deepEqual(deadCells(crossLike, new Set(), KINDS), bruteDead(crossLike, new Set(), KINDS));
  // 빈칸이 없으면 펼쳐 볼 칸이 없다
  assert.equal(casesAt(rectBoard(2, 2, ['square']), new Set([0, 1, 2, 3]), []), null);
});

test('판의 규격: 칸은 한 덩어리이고 조각 수의 네 배, 같은 종류는 한 번씩, 가로세로 10칸까지', () => {
  assert.equal(checkBoard(rectBoard(5, 4)), null);
  assert.equal(checkBoard(rectBoard(4, 2, ['long', 'tee'])), null);
  assert.equal(checkBoard({ ...rectBoard(5, 4), cells: rectBoard(5, 4).cells.slice(1) }), 'cells');
  assert.equal(checkBoard({ ...rectBoard(4, 2, ['long', 'tee']), cells: [0, 1, 2, 3, 0, 5, 6, 7] }), 'cells');
  assert.equal(checkBoard(rectBoard(4, 2, ['tee', 'tee'])), 'pieces');
  assert.equal(checkBoard(rectBoard(4, 2, ['long', 'cross'])), 'pieces');
  assert.equal(checkBoard({ w: 5, h: 2, cells: [0, 1, 3, 4, 5, 6, 8, 9], pieces: ['square', 'tee'], swap: false }), 'cells');
  assert.equal(checkBoard({ ...rectBoard(5, 4), swap: 'yes' }), 'swap');
  assert.equal(checkBoard({ ...rectBoard(5, 4), w: 11 }), 'size');
  assert.equal(checkBoard(null), 'no-board');
  // 뒤집고 돌린 판은 같은 덮는 방법의 수
  const board = boardOfRows(['####.', '###..', '#####', '#####', '.###.']);
  const count = bruteCount(board, KINDS);
  for (const flips of [{ mx: true }, { my: true }, { tr: true }, { mx: true, my: true, tr: true }]) assert.equal(countCovers(transformBoard(board, flips), KINDS, 1000).count, count);
});

test('놓고 빼기: 조각의 모양이고 판 안의 빈칸에만 놓인다. 옮기기, 빼기, 바꾸기(바꾼 조각과 앞에 바꾼 조각은 쟁반으로 돌아온다)', () => {
  const board = rectBoard(5, 4, KINDS, true);
  assert.deepEqual(replay(board, []).placed, [null, null, null, null, null]);
  const put = replay(board, [{ t: 'put', slot: 0, cells: [0, 1, 2, 3] }, { t: 'put', slot: 1, cells: [5, 6, 10, 11] }]);
  assert.equal(put.ok, true);
  assert.deepEqual(put.placed, [[0, 1, 2, 3], [5, 6, 10, 11], null, null, null]);
  // 겹치거나, 모양이 다르거나, 판 밖이면 할 수 없다
  assert.equal(replay(board, [{ t: 'put', slot: 0, cells: [0, 1, 2, 3] }, { t: 'put', slot: 1, cells: [3, 4, 8, 9] }]).ok, false);
  assert.equal(replay(board, [{ t: 'put', slot: 2, cells: [0, 1, 2, 3] }]).ok, false);
  assert.equal(replay(board, [{ t: 'put', slot: 0, cells: [3, 4, 5, 6] }]).ok, false);
  assert.equal(replay(board, [{ t: 'take', slot: 0 }]).ok, false);
  assert.equal(replay(board, 'x').ok, false);
  // 옮기기는 제 칸과 겹쳐도 된다
  const moved = replay(board, [{ t: 'put', slot: 0, cells: [0, 1, 2, 3] }, { t: 'move', slot: 0, cells: [1, 2, 3, 4] }]);
  assert.deepEqual(moved.placed[0], [1, 2, 3, 4]);
  assert.equal(replay(board, [{ t: 'move', slot: 0, cells: [1, 2, 3, 4] }]).ok, false);
  // 바꾸기: 쟁반의 ㅗ자를 ㄱ자로. 놓여 있던 ㅗ자는 돌아온다. 다시 바꾸면 앞에 바꾼 것이 돌아온다
  const swapped1 = replay(board, [{ t: 'put', slot: 2, cells: [0, 1, 2, 6] }, { t: 'swap', slot: 2, kind: 'bend' }]);
  assert.equal(swapped1.ok, true);
  assert.deepEqual(swapped1.kinds, ['long', 'square', 'bend', 'bend', 'zig']);
  assert.equal(swapped1.placed[2], null);
  const swapped2 = replay(board, [{ t: 'swap', slot: 2, kind: 'bend' }, { t: 'put', slot: 2, cells: [0, 5, 10, 11] }, { t: 'swap', slot: 1, kind: 'tee' }]);
  assert.deepEqual(swapped2.kinds, ['long', 'tee', 'tee', 'bend', 'zig']);
  assert.equal(swapped2.placed[2], null);
  assert.deepEqual(replay(board, [{ t: 'swap', slot: 2, kind: 'bend' }, { t: 'swap', slot: null }]).kinds, KINDS);
  assert.equal(replay(board, [{ t: 'swap', slot: 2, kind: 'tee' }]).ok, false);
  assert.equal(replay(rectBoard(5, 4), [{ t: 'swap', slot: 2, kind: 'bend' }]).ok, false);
  // 다 덮으면 끝: 덮이는 바꾸기 하나로 덮어 본다
  const swap = solve(board).swaps[1];
  const trail = [{ t: 'swap', slot: swap.slot, kind: swap.kind }];
  const kinds = swapped(KINDS, swap);
  const left = KINDS.map((_, slot) => slot);
  for (const part of swap.cover) {
    const slot = left.find((at) => kinds[at] === part.kind);
    left.splice(left.indexOf(slot), 1);
    trail.push({ t: 'put', slot, cells: part.cells });
  }
  const end = replay(board, trail);
  assert.equal(end.ok, true);
  assert.equal(isCovered(board, end.placed), true);
  assert.equal(isCovered(board, replay(board, trail.slice(0, -1)).placed), false);
  // 붙잡은 칸으로 놓을 자리 정하기
  assert.deepEqual(cellsAt(board, shapeOf('tee'), 1, 2, 0), [1, 2, 3, 7]);
  assert.equal(cellsAt(board, shapeOf('long'), 0, 3, 0), null);
  assert.equal(fits(board, [[1, 2, 3, 4], null, null, null, null], [1, 2, 3, 7]), false);
  assert.equal(fits(board, [[1, 2, 3, 4], null, null, null, null], [11, 12, 13, 17]), true);
});
