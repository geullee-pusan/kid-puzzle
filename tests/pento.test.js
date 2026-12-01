// 다섯 칸 조각으로 직사각형의 판과 풀이를 점검한다: 조각의 모양, 판의 규격, 덮는 방법의 수(다른 방법으로 다시 센다),
// 지금 놓인 대로 끝까지 되는지와 안 되는 까닭, 큰 직사각형의 수, 놓고 빼기.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  COUNT_BUDGET,
  FULL_COUNTS,
  KINDS,
  MAX_H,
  MAX_W,
  ORIENTS,
  badRegions,
  boardKey,
  boardOfRows,
  canFinish,
  cellsAt,
  checkBoard,
  countCompletions,
  fits,
  isCovered,
  isShape,
  leftKinds,
  placesOf,
  rectBoard,
  regionsOf,
  replay,
  rowsOfBoard,
  shapeOf,
  solve,
  stuckReason,
  transformBoard,
  unfitKinds,
  usedOf,
  visibleReason,
} from '../src/core/pento.js';
import { bruteBoard, bruteCount, isPiece, masks, regionSizes, variants } from './helpers/brute-pento.js';

/** k개를 고르는 모든 묶음 */
function combos(list, k, start = 0, chosen = [], out = []) {
  if (chosen.length === k) {
    out.push(chosen.slice());
    return out;
  }
  for (let i = start; i < list.length; i++) combos(list, k, i + 1, [...chosen, list[i]], out);
  return out;
}

test('조각: 열두 가지이고, 돌리고 뒤집어 놓이는 모양은 모두 63가지다(그림에서 따로 만든 것과 같다)', () => {
  assert.equal(KINDS.length, 12);
  assert.equal(new Set(KINDS).size, 12);
  const counts = Object.fromEntries(KINDS.map((kind) => [kind, ORIENTS[kind].length]));
  assert.deepEqual(counts, { i: 2, l: 8, p: 8, u: 4, v: 4, t: 4, y: 8, n: 8, z: 4, w: 4, f: 8, x: 1 });
  assert.equal(Object.values(counts).reduce((a, b) => a + b, 0), 63);
  for (const kind of KINDS) {
    assert.equal(variants(kind).length, counts[kind], kind);
    // 풀이 프로그램의 모양마다 그림의 모양과 같은 종류다
    for (const shape of ORIENTS[kind]) {
      const cells = shape.map(([x, y]) => y * 10 + x);
      assert.ok(isPiece(kind, 10, cells), kind);
      assert.ok(isShape(kind, 10, cells), kind);
      for (const other of KINDS.filter((item) => item !== kind)) assert.equal(isShape(other, 10, cells), false, `${kind}/${other}`);
    }
    // 네 번 돌리면 처음 모양, 두 번 뒤집으면 처음 모양
    assert.deepEqual(shapeOf(kind, 4), shapeOf(kind, 0));
    assert.deepEqual(shapeOf(kind, 0, true).length, 5);
  }
  // 줄 끝에서 다음 줄로 넘어간 칸들은 조각 모양이 아니다(가로 5칸 판의 4, 5, 6, 7, 8번 칸)
  assert.equal(isShape('i', 5, [4, 5, 6, 7, 8]), false);
  assert.equal(isShape('i', 5, [0, 1, 2, 3, 4]), true);
});

test('판의 규격: 직사각형, 칸 수 = 조각 수 × 5, 같은 종류는 한 번, 미리 놓아 둔 조각은 판 안에서 겹치지 않는다', () => {
  assert.equal(MAX_W, 10);
  assert.equal(MAX_H, 6);
  const ok = boardOfRows(['UU###', 'U####', 'UU###'], ['l', 'p']);
  assert.equal(checkBoard(ok), null);
  assert.deepEqual(ok.fixed, [{ kind: 'u', cells: [0, 1, 5, 10, 11] }]);
  assert.deepEqual(rowsOfBoard(ok), ['UU###', 'U####', 'UU###']);
  assert.equal(checkBoard(null), 'no-board');
  assert.equal(checkBoard(rectBoard(11, 5, KINDS.slice(0, 11))), 'size');
  assert.equal(checkBoard(rectBoard(10, 7, KINDS)), 'size');
  assert.equal(checkBoard(rectBoard(5, 3, ['l', 'p'])), 'size');
  assert.equal(checkBoard(rectBoard(5, 3, ['l', 'l', 'p'])), 'pieces');
  assert.equal(checkBoard(rectBoard(5, 3, ['l', 'p', 'q'])), 'pieces');
  assert.equal(checkBoard(rectBoard(5, 3, [])), 'pieces');
  assert.equal(checkBoard({ ...ok, pieces: ['u', 'p'] }), 'pieces');
  assert.equal(checkBoard({ ...ok, fixed: [{ kind: 'u', cells: [0, 1, 5, 10, 12] }] }), 'fixed');
  assert.equal(checkBoard({ ...ok, fixed: [{ kind: 'u', cells: [0, 1, 5, 10, 11] }, { kind: 'i', cells: [10, 11, 12, 13, 14] }], pieces: ['l'] }), 'fixed');
  assert.equal(checkBoard({ ...ok, fixed: 'u' }), 'fixed');
  assert.equal(checkBoard({ w: 5, h: 3, pieces: ['l', 'p', 'v'], fixed: [] }), null);
  // 한 줄의 글과 다른 모습
  assert.equal(boardKey(ok), '5x3:l.p:u0.1.5.10.11');
  const turned = transformBoard(ok, { tr: true });
  assert.deepEqual([turned.w, turned.h], [3, 5]);
  assert.equal(checkBoard(turned), null);
  assert.deepEqual(rowsOfBoard(transformBoard(ok, { mx: true })), ['###UU', '####U', '###UU']);
  assert.deepEqual(rowsOfBoard(transformBoard(transformBoard(ok, { mx: true, my: true }), { mx: true, my: true })), rowsOfBoard(ok));
});

test('놓일 수 있는 자리: 가로 10칸 세로 6칸 판의 자리 수를 다른 방법(그림의 모양을 모든 자리에 대 보기)과 견준다', () => {
  for (const [w, h] of [[10, 6], [5, 3], [3, 5], [10, 2]]) {
    const { all, first } = placesOf(w, h);
    for (const kind of KINDS) {
      assert.equal(all[kind].length, masks(w, h, kind).length, `${w}x${h} ${kind}`);
      // 맨 앞 칸으로 나눈 것을 모으면 모두와 같다
      assert.equal(first.reduce((sum, here) => sum + (here[kind]?.length ?? 0), 0), all[kind].length);
    }
  }
  assert.equal(placesOf(10, 2).all.x.length, 0);
});

test('덮는 방법의 수: 가로 5칸 세로 3칸은 세 조각 묶음 220가지를 모두, 가로 5칸 세로 4칸은 덮이는 묶음 26가지를 다른 방법으로 다시 센다', () => {
  let tileable = 0;
  for (const set of combos(KINDS, 3)) {
    const core = countCompletions(rectBoard(5, 3, set), new Set(), set).count;
    assert.equal(core, bruteCount(5, 3, new Set(), set), set.join(''));
    if (core > 0) {
      tileable += 1;
      // 덮이는 묶음은 모두 4가지(한 가지를 돌리고 뒤집은 것)다
      assert.equal(core, 4, set.join(''));
    }
  }
  assert.equal(tileable, 7);
  const four = combos(KINDS, 4).filter((set) => countCompletions(rectBoard(5, 4, set), new Set(), set, { limit: 1 }).count > 0);
  assert.equal(four.length, 26);
  for (const set of four) assert.equal(countCompletions(rectBoard(5, 4, set), new Set(), set).count, bruteCount(5, 4, new Set(), set), set.join(''));
  // 가로 10칸 세로 2칸을 덮는 네 조각 묶음은 둘뿐이다(가로 5칸 세로 2칸은 서로 다른 두 조각으로 덮을 수 없다)
  const two = combos(KINDS, 4).filter((set) => countCompletions(rectBoard(10, 2, set), new Set(), set, { limit: 1 }).count > 0);
  assert.deepEqual(two.map((set) => set.join('')), ['ilpy', 'ilpn']);
  assert.equal(combos(KINDS, 2).filter((set) => countCompletions(rectBoard(5, 2, set), new Set(), set, { limit: 1 }).count > 0).length, 0);
  // 가로세로를 바꾼 판에서 센 덮는 법도 판 안의 바른 자리다
  const wide = countCompletions(rectBoard(10, 2, ['i', 'l', 'p', 'n']), new Set(), ['i', 'l', 'p', 'n'], { limit: 1 }).first;
  for (const item of wide) assert.ok(isPiece(item.kind, 10, item.cells), item.kind);
  assert.deepEqual(wide.flatMap((item) => item.cells).sort((a, b) => a - b), [...Array(20).keys()]);
});

test('큰 직사각형: 가로 20칸 세로 3칸은 8가지, 가로 10칸 세로 6칸은 십자 조각을 한 귀퉁이 쪽에 묶어 세면 2,339가지다(9,356 = 2,339 × 4)', () => {
  assert.equal(countCompletions(rectBoard(10, 3, KINDS.slice(0, 6)), new Set(), KINDS.slice(0, 6)).count, bruteCount(10, 3, new Set(), KINDS.slice(0, 6)));
  // 가로 20칸 판은 화면에 내지 않으니 판의 규격(가로 10칸까지)과 상관없이 센다
  assert.equal(countCompletions({ w: 20, h: 3 }, new Set(), KINDS).count, FULL_COUNTS['3x20']);
  assert.equal(FULL_COUNTS['3x20'], 8);
  // 십자 조각의 가운데가 판의 왼쪽 위 4분의 1(가로 1~4, 세로 1~2)에 있는 덮는 법. 가운데가 판의 가운데 줄에 놓일 수 없어서
  // 돌리고 뒤집은 네 모습 가운데 꼭 하나만 여기에 든다
  let restricted = 0;
  for (let cy = 1; cy <= 2; cy++) {
    for (let cx = 1; cx <= 4; cx++) {
      const plus = [(cy - 1) * 10 + cx, cy * 10 + cx - 1, cy * 10 + cx, cy * 10 + cx + 1, (cy + 1) * 10 + cx];
      restricted += countCompletions({ w: 10, h: 6 }, new Set(plus), KINDS.filter((kind) => kind !== 'x')).count;
    }
  }
  assert.equal(restricted, 2339);
  assert.equal(FULL_COUNTS['6x10'], 4 * 2339);
  assert.equal(FULL_COUNTS['10x6'], FULL_COUNTS['6x10']);
  assert.deepEqual([FULL_COUNTS['5x12'], FULL_COUNTS['4x15']], [4 * 1010, 4 * 368]);
  // 빈 직사각형을 열두 조각으로 푸는 판은 세지 않고 이 수를 쓴다
  const full = solve(rectBoard(10, 6, KINDS));
  assert.equal(full.possible, true);
  assert.equal(full.count, 9356);
  assert.equal(full.complete, true);
  assert.equal(isCovered(rectBoard(10, 6, KINDS), full.cover.map((item) => item.cells)), true);
});

test('세다가 멈추기: 놓아 보는 횟수의 위 끝을 넘으면 다 세지 못했다고 알린다', () => {
  const board = rectBoard(10, 5, KINDS.filter((kind) => kind !== 'x' && kind !== 'i'));
  const all = countCompletions(board, new Set(), board.pieces);
  assert.equal(all.complete, true);
  assert.equal(all.count, 612);
  assert.ok(all.steps < COUNT_BUDGET, `${all.steps}`);
  const cut = countCompletions(board, new Set(), board.pieces, { budget: 1000 });
  assert.equal(cut.complete, false);
  assert.ok(cut.count < all.count);
  const partial = solve(board, { budget: 1000 });
  assert.equal(partial.possible, true);
  assert.equal(partial.complete, false);
});

test('끝까지 될까: 지금 놓인 대로 덮이는지와 안 되는 까닭(막힌 빈칸 덩어리, 들어가지 않는 조각, 모두 해 본 것)', () => {
  const board = rectBoard(5, 3, ['p', 'u', 'v']);
  assert.equal(canFinish(board, [null, null, null], board.pieces), true);
  // 컵을 위쪽 끝에 엎어 놓으면 가운데 한 칸이 갇힌다
  const cup = [0, 2, 5, 6, 7];
  assert.ok(isShape('u', 5, cup));
  const placed = [null, cup, null];
  assert.equal(canFinish(board, placed, leftKinds(board, placed)), false);
  assert.equal(bruteBoard(board, placed), 0);
  const why = stuckReason(board, placed, leftKinds(board, placed));
  assert.equal(why.reason, 'hole');
  assert.deepEqual(why.regions[0], [1]);
  assert.deepEqual(regionSizes(5, 3, usedOf(board, placed)), [1, 9]);
  assert.deepEqual(regionsOf(board, usedOf(board, placed)).map((region) => region.length).sort((a, b) => a - b), [1, 9]);
  assert.ok(visibleReason('hole'));
  // 빈칸이 모두 5칸씩이어도 들어가지 않는 조각이 있으면 안 된다: 가로 10칸 세로 2칸 판의 십자 조각
  const narrow = rectBoard(10, 2, ['i', 'l', 'p', 'x']);
  assert.deepEqual(unfitKinds(narrow, new Set(), narrow.pieces), ['x']);
  assert.equal(stuckReason(narrow, [null, null, null, null], narrow.pieces).reason, 'nofit');
  assert.ok(visibleReason('nofit'));
  // 칸 수도 맞고 모든 조각이 들어가는데 안 되는 판
  const tried = rectBoard(5, 3, ['i', 'l', 'p']);
  assert.equal(stuckReason(tried, [null, null, null], tried.pieces).reason, 'tried');
  assert.equal(bruteBoard(tried), 0);
  assert.equal(visibleReason('tried'), false);
  // 막힌 덩어리는 늘 둘 이상이고 작은 것부터 나온다
  const two = badRegions(board, new Set(cup));
  assert.deepEqual(two.map((region) => region.length), [1, 9]);
  // 되는 판의 풀이
  const result = solve(board);
  assert.equal(result.possible, true);
  assert.equal(result.count, 4);
  assert.equal(result.reason, null);
  const stuck = solve({ ...board, pieces: ['p', 'v'], fixed: [{ kind: 'u', cells: cup }] });
  assert.equal(stuck.possible, false);
  assert.equal(stuck.reason, 'hole');
});

test('미리 놓아 둔 조각이 있는 판도 다른 방법으로 다시 센 수와 같다(무작위가 아닌 몇 판)', () => {
  const boards = [
    boardOfRows(['####V', '####V', '##VVV'], ['p', 'u']),
    boardOfRows(['LL####', 'L#####', 'L#####', 'L#####', '######'], ['t', 'w', 'i', 'y', 'p']),
    boardOfRows(['TTT#######', 'LT########', 'LTY#NN####', 'LYYYYNNNPP', 'LLIIIIIPPP'], ['f', 'w', 'u', 'x']),
  ];
  for (const board of boards) {
    assert.equal(checkBoard(board), null);
    assert.equal(countCompletions(board, usedOf(board), board.pieces).count, bruteBoard(board), rowsOfBoard(board).join('/'));
  }
});

test('놓고 빼기: 모양이 맞고 빈칸일 때만 놓인다. 미리 놓아 둔 조각과 겹치지 않는다. 옮기기와 쟁반으로 돌려보내기', () => {
  const board = boardOfRows(['####V', '####V', '##VVV'], ['p', 'u']);
  const cup = [0, 1, 5, 10, 11];
  const flag = [2, 3, 6, 7, 8];
  assert.deepEqual(replay(board, []), { ok: true, placed: [null, null] });
  const done = replay(board, [{ t: 'put', slot: 1, cells: cup }, { t: 'put', slot: 0, cells: flag }]);
  assert.equal(done.ok, true);
  assert.equal(isCovered(board, done.placed), true);
  // 모양이 다르거나, 미리 놓아 둔 조각과 겹치거나, 이미 놓인 조각은 못 놓는다
  assert.equal(replay(board, [{ t: 'put', slot: 0, cells: cup }]).ok, false);
  assert.equal(replay(board, [{ t: 'put', slot: 1, cells: [2, 3, 4, 7, 8] }]).ok, false);
  assert.equal(replay(board, [{ t: 'put', slot: 1, cells: cup }, { t: 'put', slot: 1, cells: cup }]).ok, false);
  assert.equal(replay(board, [{ t: 'take', slot: 0 }]).ok, false);
  assert.equal(replay(board, [{ t: 'move', slot: 1, cells: cup }]).ok, false);
  assert.equal(replay(board, 'x').ok, false);
  assert.equal(replay(board, [{ t: 'swap', slot: 0 }]).ok, false);
  // 옮기기와 빼기
  const moved = replay(board, [{ t: 'put', slot: 1, cells: [0, 2, 5, 6, 7] }, { t: 'move', slot: 1, cells: cup }, { t: 'take', slot: 1 }]);
  assert.equal(moved.ok, true);
  assert.deepEqual(moved.placed, [null, null]);
  assert.deepEqual(leftKinds(board, [null, cup]), ['p']);
  // 붙잡은 칸을 맞춰 놓을 자리
  const shape = shapeOf('u', 1);
  assert.deepEqual(cellsAt(board, shape, 0, 0, 0), cup);
  assert.equal(cellsAt(board, shape, 0, 4, 0), null);
  assert.equal(fits(board, [null, null], cup), true);
  assert.equal(fits(board, [null, null], [4, 9, 12, 13, 14]), false);
  assert.equal(fits(board, [null, cup], cup), false);
  assert.equal(fits(board, [null, null], null), false);
});
