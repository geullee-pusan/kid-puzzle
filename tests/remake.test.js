// 같은 모양 다시 만들기의 풀이 프로그램(src/core/remake.js) 점검.
// 덮는 짝과 덮는 법의 수, 놓을 자리, 닿는 칸, 안 되는 까닭을 맨 앞 빈칸부터 덮는 되짚기(tests/helpers/brute-remake.js)로 다시 센다.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  KINDS,
  boardOfRows,
  cellsAt,
  checkBoard,
  copyBoard,
  coveredKinds,
  coversOf,
  deadCells,
  fits,
  isCovered,
  kindOfCells,
  madeBoardOf,
  pairKey,
  pairsIn,
  placementsOf,
  reachOf,
  reasonFor,
  replay,
  shapePairs,
  solve,
  transformBoard,
} from '../src/core/remake.js';
import { createRng, randInt } from '../src/core/rng.js';
import { FIVE_KINDS, bruteCovers, bruteDead, brutePlacements, pointsOfBoard } from './helpers/brute-remake.js';

const board = (rows, tray, options) => boardOfRows(rows, tray, options);

test('조각 이름과 차례는 다섯 칸 조각으로 직사각형과 같다. 모양을 칸 번호로 알아본다', () => {
  assert.deepEqual(KINDS, FIVE_KINDS);
  assert.equal(kindOfCells(5, [0, 1, 2, 3, 4]), 'i');
  assert.equal(kindOfCells(5, [0, 5, 10, 11, 12]), 'v');
  assert.equal(kindOfCells(5, [0, 1, 2, 3, 9]), null);
  assert.equal(kindOfCells(5, [0, 1, 2]), null);
  assert.equal(pairKey('v', 'l'), 'l+v');
});

test('판의 규격: 10칸, 한 덩어리, 처음 두 조각이 모양을 덮는다, 쟁반에 처음 두 조각이 없다', () => {
  const ok = board(['iiiii', '...pp', '..ppp'], ['l', 'v']);
  assert.equal(checkBoard(ok), null);
  assert.deepEqual(ok.origin.map((item) => item.kind), ['i', 'p']);
  assert.equal(checkBoard({ ...copyBoard(ok), pieces: ['i', 'v'] }), 'pieces');
  assert.equal(checkBoard({ ...copyBoard(ok), pieces: ['v', 'v'] }), 'pieces');
  assert.equal(checkBoard({ ...copyBoard(ok), must: 'l' }), null);
  assert.equal(checkBoard({ ...copyBoard(ok), must: 'x' }), 'must');
  assert.equal(checkBoard({ ...copyBoard(ok), goal: 'maybe', pieces: ['l', 'v', 'x'] }), 'pieces');
  assert.equal(checkBoard({ ...copyBoard(ok), goal: 'all', must: 'l' }), 'must');
  assert.equal(checkBoard({ ...copyBoard(ok), goal: 'which' }), 'goal');
  // 같은 종류 둘로 만든 모양은 낼 수 없다
  const same = copyBoard(ok);
  same.origin[1].kind = 'i';
  assert.equal(checkBoard(same), 'origin');
  assert.equal(checkBoard(board(['iiiii.', '......', '.ppp..', '.pp...'], ['l', 'v'])), 'cells');
  // 돌리고 뒤집어도 규격에 맞고 같은 짝으로 덮인다
  for (const flips of [{ mx: true }, { my: true }, { tr: true }, { mx: true, my: true, tr: true }]) {
    const moved = transformBoard(ok, flips);
    assert.equal(checkBoard(moved), null);
    assert.deepEqual(solve(moved).pairs.map((pair) => pair.kinds), [['l', 'v']]);
  }
});

/** 이어진 10칸 모양 하나를 아무렇게나 키운다(가로 6칸 세로 5칸 안) */
function grow(rng) {
  const w = 6;
  const h = 5;
  const cells = new Set([randInt(rng, 0, w * h - 1)]);
  while (cells.size < 10) {
    const list = [...cells];
    const cell = list[randInt(rng, 0, list.length - 1)];
    const x = cell % w;
    const options = [x > 0 ? cell - 1 : -1, x < w - 1 ? cell + 1 : -1, cell - w, cell + w].filter((next) => next >= 0 && next < w * h);
    cells.add(options[randInt(rng, 0, options.length - 1)]);
  }
  return { w, h, cells: [...cells].sort((a, b) => a - b) };
}

test('덮는 짝과 덮는 법의 수: 아무렇게나 키운 모양과 두 조각을 붙인 모양에서 되짚기로 센 것과 같다', () => {
  const rng = createRng(20261203);
  let pairs = 0;
  // 두 조각을 붙인 모양(한 조각을 놓고 남은 칸이 조각인 모양이 많도록 일부러 만든다)
  const shapes = [];
  for (let k = 0; k < 40; k++) shapes.push(grow(rng));
  for (const rows of [['iiiii', '...pp', '..ppp'], ['zvvv', 'zzzv', '..zv'], ['yyyy', '.uyu', '.uuu'], ['uux.', 'uxxx', 'uux.']]) {
    const made = board(rows, ['l', 'v']);
    shapes.push({ w: made.w, h: made.h, cells: made.cells });
  }
  for (const shape of shapes) {
    const points = pointsOfBoard(shape);
    for (let i = 0; i < KINDS.length; i++) {
      for (let j = i + 1; j < KINDS.length; j++) {
        const c = KINDS[i];
        const d = KINDS[j];
        const brute = bruteCovers(points, [c, d]).count;
        assert.equal(coversOf(shape, c, d).length, brute, `${shape.cells.join()} ${c}+${d}`);
        pairs += brute > 0 ? 1 : 0;
      }
    }
    assert.deepEqual(
      pairsIn(shape, KINDS).map((pair) => pair.kinds.join('+')),
      KINDS.flatMap((c, i) => KINDS.slice(i + 1).flatMap((d) => (bruteCovers(points, [c, d]).count > 0 ? [`${c}+${d}`] : []))),
    );
  }
  assert.ok(pairs > 20, `${pairs}`);
});

test('놓을 자리, 닿는 칸, 안 되는 까닭', () => {
  const rng = createRng(7);
  for (let k = 0; k < 25; k++) {
    const shape = grow(rng);
    const points = pointsOfBoard(shape);
    for (const kind of KINDS) {
      assert.equal(placementsOf(shape, kind).length, brutePlacements(points, kind).length, kind);
      const reach = reachOf(shape, new Set(), kind).map((cell) => `${cell % shape.w},${Math.floor(cell / shape.w)}`);
      assert.deepEqual(new Set(reach), new Set(brutePlacements(points, kind).flat().map(([x, y]) => `${x},${y}`)));
    }
    const c = KINDS[randInt(rng, 0, 11)];
    const d = KINDS.filter((kind) => kind !== c)[randInt(rng, 0, 10)];
    const why = reasonFor(shape, c, d);
    const covers = bruteCovers(points, [c, d]).count;
    if (covers > 0) assert.equal(why, null);
    else if (brutePlacements(points, c).length === 0 || brutePlacements(points, d).length === 0) assert.equal(why.reason, 'nofit');
    else if (bruteDead(points, [c, d]).length > 0) {
      assert.equal(why.reason, 'dead');
      assert.deepEqual(why.cells.length, bruteDead(points, [c, d]).length);
    } else assert.equal(why.reason, 'tried');
  }
  // 놓인 조각이 있으면 그 칸은 비어 있지 않다
  const first = board(['iiiii', '...pp', '..ppp'], ['l', 'v']);
  const used = new Set([0, 1, 2, 3, 8]);
  assert.ok(reachOf(first, used, 'v').every((cell) => !used.has(cell)));
  assert.deepEqual(deadCells(first, new Set(), ['l', 'v']), []);
});

test('놓기, 옮기기, 빼기를 차례대로 하면 지금 모습이 된다. 다 덮으면 그 두 조각의 종류를 안다', () => {
  const first = board(['iiiii', '...pp', '..ppp'], ['l', 'v']);
  const [l, v] = coversOf(first, 'l', 'v')[0];
  let state = replay(first, [{ t: 'put', slot: 0, cells: l.cells }]);
  assert.ok(state.ok);
  assert.equal(isCovered(first, state.placed), false);
  assert.equal(coveredKinds(first, state.placed), null);
  state = replay(first, [
    { t: 'put', slot: 0, cells: l.cells },
    { t: 'put', slot: 1, cells: v.cells },
  ]);
  assert.ok(state.ok);
  assert.deepEqual(coveredKinds(first, state.placed), ['l', 'v']);
  // 모양이 아닌 칸, 다른 조각의 모양, 겹치기, 없는 조각 빼기는 할 수 없다
  assert.equal(replay(first, [{ t: 'put', slot: 0, cells: v.cells }]).ok, false);
  assert.equal(replay(first, [{ t: 'put', slot: 0, cells: [5, 6, 7, 8, 9] }]).ok, false);
  assert.equal(replay(first, [{ t: 'take', slot: 1 }]).ok, false);
  assert.equal(replay(first, [{ t: 'put', slot: 0, cells: l.cells }, { t: 'put', slot: 0, cells: l.cells }]).ok, false);
  assert.equal(replay(first, [{ t: 'move', slot: 0, cells: l.cells }]).ok, false);
  assert.ok(replay(first, [{ t: 'put', slot: 0, cells: l.cells }, { t: 'take', slot: 0 }]).placed.every((item) => item === null));
  // 끌어 놓을 자리
  const shape = [[0, 0], [1, 0], [2, 0], [3, 0], [3, 1]];
  assert.deepEqual(cellsAt(first, shape, 0, 0, 0), [0, 1, 2, 3, 8]);
  assert.equal(cellsAt(first, shape, 0, 3, 0), null);
  assert.ok(fits(first, [null, null], [0, 1, 2, 3, 8]));
  assert.equal(fits(first, [null, null], [0, 1, 2, 3, 5]), false);
});

test('풀이: 쟁반에서 덮는 짝, 처음 두 조각이 아닌 열 가지에서 덮는 짝의 수, 될까요 판의 까닭', () => {
  const first = board(['iiiii', '...pp', '..ppp'], ['l', 'v', 'x']);
  const result = solve(first);
  assert.equal(result.possible, true);
  assert.deepEqual(result.pairs.map((pair) => pair.kinds), [['l', 'v']]);
  assert.equal(result.others, 1);
  assert.equal(result.why, null);
  const nofit = board(['v.....', 'viiiii', 'vvv...'], ['y', 'x'], { goal: 'maybe' });
  assert.deepEqual(solve(nofit).why, { reason: 'nofit', kinds: ['x'] });
  const dead = board(['..ww.', 'vvvww', '..v.w', '..v..'], ['t', 'z'], { goal: 'maybe' });
  assert.deepEqual(solve(dead).why, { reason: 'dead', cells: [3] });
});

test('직접 만들기: 칠한 10칸에서 서로 다른 두 조각으로 만드는 짝을 모두 찾고, 겹치지 않는 짝이 있으면 풀 판을 만든다', () => {
  // 가로 8칸 판에 칠한 칸(막대와 깃발로 만든 모양)
  const painted = [9, 10, 11, 12, 13, 20, 21, 27, 28, 29];
  const shape = shapePairs(8, 6, painted);
  assert.deepEqual([shape.w, shape.h], [5, 3]);
  const brute = KINDS.flatMap((c, i) => KINDS.slice(i + 1).flatMap((d) => (bruteCovers(pointsOfBoard(shape), [c, d]).count > 0 ? [[c, d]] : [])));
  assert.deepEqual(
    shape.pairs.map((pair) => pair.kinds),
    brute,
  );
  const made = madeBoardOf(shape);
  assert.equal(checkBoard(made), null);
  assert.equal(made.goal, 'all');
  assert.ok(solve(made).pairs.length >= 1);
  // 덜 칠하거나 떨어지면 따지지 않는다
  assert.equal(shapePairs(8, 6, painted.slice(1)), null);
  assert.equal(shapePairs(8, 6, [0, 1, 2, 3, 4, 40, 41, 42, 43, 44]), null);
  // 짝이 하나뿐인 모양은 풀 판이 되지 않는다(겹치지 않는 다른 짝이 없다)
  const lone = shapePairs(8, 6, [0, 1, 2, 3, 4, 8, 16, 24, 32, 9]);
  assert.ok(lone.pairs.every((pair) => lone.pairs.every((other) => other === pair || other.kinds.some((kind) => pair.kinds.includes(kind)))));
  assert.equal(madeBoardOf(lone), null);
});
