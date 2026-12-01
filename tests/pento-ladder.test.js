// 다섯 칸 조각으로 직사각형의 사다리와 판 내기를 점검한다: 단계의 꼴, 목록의 판(조각마다 자리를 모두 늘어놓고 짝지어 보는 다른 방법으로 다시 센다),
// 같은 번호는 같은 판, 안 되는 판의 비율과 까닭이 아이가 셀 수 있는 것인지, 끝까지 될까요?와 큰 직사각형의 조건, 더 작은 판.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { FIRST_NO, LADDER, MAKE_LEVEL, POOLS, SMALL, TOP_LEVEL, generateBoard, impossibleAt, nextSeed, rungOf, smallBoards, solveOnce } from '../src/core/pento-ladder.js';
import { KINDS, boardKey, boardOfRows, checkBoard, placesOf, rectBoard, rowsOfBoard, usedOf } from '../src/core/pento.js';
import { SMALLER, smallerPento } from '../src/core/smaller.js';
import { bruteBoard, bruteCount, regionCells, regionSizes } from './helpers/brute-pento.js';

const SEEDS = Array.from({ length: 60 }, (_, index) => index + 1);
const TURNS = [0, 1, 2, 3];
const kindsOf = (letters) => KINDS.filter((kind) => letters.includes(kind));
const fromItem = (item) => boardOfRows(item.rows, kindsOf(item.pieces));
const usedSet = (board) => new Set(board.fixed.flatMap((item) => item.cells));

/** 판 하나를 다른 방법으로 다시 센 것(같은 판은 한 번만) */
const memo = new Map();
function brute(board) {
  const key = boardKey(board);
  if (!memo.has(key)) memo.set(key, bruteBoard(board));
  return memo.get(key);
}

/** 맨 앞의 빈칸을 덮는 자리마다 놓아 본 뒤 끝까지 되는지(다른 방법으로 센다): { total, dead, visible } */
function traps(board) {
  const used = usedSet(board);
  let first = 0;
  while (used.has(first)) first += 1;
  const { all } = placesOf(board.w, board.h);
  let total = 0;
  let dead = 0;
  let visible = 0;
  for (const kind of board.pieces) {
    for (const cells of all[kind]) {
      if (!cells.includes(first) || cells.some((cell) => used.has(cell))) continue;
      total += 1;
      const next = new Set([...used, ...cells]);
      if (bruteCount(board.w, board.h, next, board.pieces.filter((item) => item !== kind)) === 0) {
        dead += 1;
        if (regionSizes(board.w, board.h, next).some((size) => size % 5 !== 0)) visible += 1;
      }
    }
  }
  return { total, dead, visible };
}

test('사다리: 다섯 단계와 직접 만들기, 기본·응용·도전', () => {
  assert.deepEqual(
    LADDER.map((rung) => [rung.level, rung.tag, rung.mode]),
    [
      [1, 'basic', 'three'],
      [2, 'basic', 'four'],
      [3, 'applied', 'fixed'],
      [4, 'applied', 'check'],
      [5, 'challenge', 'big'],
      [6, 'challenge', 'make'],
    ],
  );
  assert.equal(TOP_LEVEL, 5);
  assert.equal(MAKE_LEVEL, 6);
  assert.throws(() => rungOf(7));
  assert.throws(() => generateBoard(6, 1));
  assert.throws(() => generateBoard(1, 0));
  // 첫 판: 가로 5칸 세로 3칸에 모서리 조각을 미리 놓아 두고 컵과 깃발 두 조각만 놓는다(덮는 방법은 한 가지)
  const first = generateBoard(1, 1).board;
  assert.deepEqual(rowsOfBoard(first), ['####V', '####V', '##VVV']);
  assert.deepEqual(first.pieces, ['p', 'u']);
  assert.equal(brute(first), 1);
  assert.deepEqual(generateBoard(1, 7, { small: true }).board, first);
  // 2단계 첫 판: 가로 5칸 세로 4칸을 막대 없이 ㄱ자, 깃발, 나뭇가지, 계단으로(덮는 방법 20가지)
  const second = generateBoard(2, 1).board;
  assert.deepEqual([second.w, second.h, second.pieces], [5, 4, ['l', 'p', 'y', 'w']]);
  assert.equal(brute(second), 20);
});

test('판 내기: 같은 번호는 같은 판이고 모두 규격에 맞는다. 다음 판 번호는 방금 한 판과 다른 판이다. 칸은 가로 10칸, 세로 6칸 안이다', () => {
  for (let level = 1; level <= TOP_LEVEL; level++) {
    for (const seed of SEEDS) {
      const { board } = generateBoard(level, seed);
      assert.equal(checkBoard(board), null, `${level}단계 ${seed}번`);
      assert.deepEqual(generateBoard(level, seed).board, board);
      assert.ok(board.w <= 10 && board.h <= 6);
      const next = nextSeed(level, seed);
      assert.ok(next > seed);
      assert.notEqual(boardKey(generateBoard(level, next).board), boardKey(board), `${level}단계 ${seed}번`);
    }
  }
});

test('단계마다의 판: 덮는 방법의 수를 다른 방법으로 다시 센 것과 같고, 단계의 조건에 맞는다', () => {
  const seen = new Set();
  for (let level = 1; level <= TOP_LEVEL; level++) {
    const rung = rungOf(level);
    for (const seed of SEEDS) {
      const { board } = generateBoard(level, seed);
      const key = boardKey(board);
      const result = solveOnce(board);
      if (!seen.has(key)) {
        seen.add(key);
        assert.equal(result.count, brute(board), `${level}단계 ${seed}번 ${rowsOfBoard(board).join('/')}`);
      }
      assert.equal(result.possible, result.count > 0);
      assert.equal(result.complete, true);
      assert.equal(result.possible, !impossibleAt(rung, seed), `${level}단계 ${seed}번`);
      if (rung.mode === 'three') {
        assert.equal(board.w * board.h, 15);
        assert.ok(board.pieces.length >= 2 && board.pieces.length <= 3);
        assert.equal(board.fixed.length, (seed - 1) % 3 === 0 ? 1 : 0, `${seed}번`);
      }
      if (rung.mode === 'four') {
        assert.equal(board.fixed.length, 0);
        assert.ok([4, 5].includes(board.pieces.length));
        // 덮는 방법이 여럿이다(가로 10칸 세로 2칸은 4가지, 가로 5칸 세로 4칸은 8가지 이상, 가로 5칸 세로 5칸은 16가지 이상)
        assert.ok(result.count >= (board.h === 2 ? 4 : board.pieces.length === 4 ? 8 : 16), `${seed}번 ${result.count}`);
      }
      if (rung.mode === 'fixed') {
        assert.ok(board.fixed.length >= 2);
        assert.ok([3, 4].includes(board.pieces.length), `${seed}번`);
      }
      if (rung.mode === 'check') {
        assert.ok([4, 5].includes(board.pieces.length), `${seed}번`);
        assert.ok(result.count >= 1 && result.count <= 2, `${seed}번 ${result.count}`);
      }
      if (rung.mode === 'big') {
        assert.equal(board.w, 10);
        assert.ok([5, 6].includes(board.h));
        assert.ok(board.pieces.length >= 3 && board.pieces.length <= 5, `${seed}번`);
        assert.ok(result.count >= 1 && result.count <= 2, `${seed}번 ${result.count}`);
        // 남은 빈칸은 한 덩어리다(이웃한 조각들을 뺐다)
        assert.equal(regionSizes(board.w, board.h, usedSet(board)).length, 1, `${seed}번`);
      }
    }
  }
});

test('안 되는 판: 미리 놓아 둔 판에서만 여섯 판에 둘(연달아 나오지 않는다). 까닭은 막힌 1~4칸 빈칸 덩어리이고, 첫 안 되는 판은 구석 한 칸이다', () => {
  for (const rung of LADDER.filter((item) => item.mode !== 'make')) {
    const no = SEEDS.filter((seed) => impossibleAt(rung, seed));
    if (rung.mode !== 'fixed') {
      assert.equal(no.length, 0, rung.mode);
      continue;
    }
    assert.equal(no.length, 20);
    for (const seed of no) assert.equal(no.includes(seed + 1), false);
    for (const seed of no) {
      const { board } = generateBoard(rung.level, seed);
      const result = solveOnce(board);
      assert.equal(result.reason, 'hole');
      // 다른 방법으로 센 덩어리: 5로 나누어떨어지지 않는 것 가운데 가장 작은 것이 1~4칸이고, 선생님이 말하는 것과 같다
      const bad = regionSizes(board.w, board.h, usedSet(board)).filter((size) => size % 5 !== 0);
      assert.ok(bad.length >= 2);
      assert.ok(bad[0] <= 4, `${seed}번 ${bad}`);
      assert.equal(result.detail.regions[0].length, bad[0]);
    }
  }
  const first = generateBoard(3, 2).board;
  assert.deepEqual(first, fromItem(FIRST_NO));
  const cells = regionCells(first.w, first.h, usedSet(first)).filter((list) => list.length % 5 !== 0);
  assert.deepEqual(cells.map((list) => list.length).sort((a, b) => a - b)[0], 1);
  // 그 한 칸은 오른쪽 위 구석이다
  assert.ok(cells.some((list) => list.length === 1 && list[0] === first.w - 1));
});

test('목록: 모든 판이 규격에 맞고, 되는 판과 안 되는 판이 적어 둔 대로다(다른 방법으로 다시 센다)', () => {
  for (const item of POOLS.fixedYes) {
    const board = fromItem(item);
    assert.equal(checkBoard(board), null, item.rows.join('/'));
    assert.ok(brute(board) >= 1, item.rows.join('/'));
  }
  for (const item of [...POOLS.fixedNo, FIRST_NO]) {
    const board = fromItem(item);
    assert.equal(checkBoard(board), null, item.rows.join('/'));
    assert.equal(brute(board), 0, item.rows.join('/'));
    assert.ok(regionSizes(board.w, board.h, usedSet(board))[0] <= 4, item.rows.join('/'));
  }
  for (const item of [...POOLS.check, ...POOLS.big]) {
    const board = fromItem(item);
    assert.equal(checkBoard(board), null, item.rows.join('/'));
    const count = brute(board);
    assert.ok(count >= 1 && count <= 2, `${item.rows.join('/')}: ${count}`);
  }
  for (const rows of POOLS.three) {
    const kinds = kindsOf([...new Set(rows.join('').toLowerCase())].join(''));
    assert.equal(bruteCount(5, 3, new Set(), kinds), 4, rows.join('/'));
  }
  for (const letters of POOLS.four) assert.ok(bruteCount(5, 4, new Set(), kindsOf(letters)) >= 8, letters);
  for (const letters of POOLS.five) assert.ok(bruteCount(5, 5, new Set(), kindsOf(letters)) >= 16, letters);
  for (const letters of POOLS.twoRows) assert.equal(bruteCount(10, 2, new Set(), kindsOf(letters)), 4, letters);
});

test('끝까지 될까요?의 판: 맨 앞의 빈칸을 덮는 자리의 60% 넘게가 끝까지 안 되고, 둘 이상은 놓자마자 막힌 빈칸 덩어리가 생긴다(다른 방법으로 센다)', () => {
  for (const item of POOLS.check) {
    const { total, dead, visible } = traps(fromItem(item));
    assert.ok(total >= 6, item.rows.join('/'));
    assert.ok(dead / total >= 0.6, `${item.rows.join('/')}: ${dead}/${total}`);
    assert.ok(visible >= 2, `${item.rows.join('/')}: ${visible}`);
  }
  // 큰 직사각형도 맨 앞의 빈칸을 덮는 자리 대부분이 끝까지 안 된다
  for (const item of POOLS.big) {
    const { total, dead } = traps(fromItem(item));
    assert.ok(dead / total >= 0.6, `${item.rows.join('/')}: ${dead}/${total}`);
  }
});

test('더 작은 판: 쟁반의 조각이 하나둘 적은 같은 판(되는 판), 안 되는 판에서는 되는 작은 판과 막힌 빈칸으로 안 되는 작은 판을 번갈아 낸다', () => {
  assert.equal(SMALLER.pento, smallerPento);
  for (let level = 1; level <= TOP_LEVEL; level++) {
    for (const seed of SEEDS.slice(0, 24)) {
      const { board } = generateBoard(level, seed);
      const origin = { mode: rungOf(level).mode, board };
      const lists = smallBoards(origin);
      if (board.pieces.length <= 2) {
        assert.equal(smallerPento(origin, 0), null);
        continue;
      }
      const possible = solveOnce(board).possible;
      for (const small of [...lists.yes, ...lists.no]) {
        assert.equal(checkBoard(small), null);
        assert.ok(small.pieces.length < board.pieces.length || small.w * small.h < board.w * board.h);
      }
      for (const small of lists.yes) assert.ok(brute(small) > 0);
      for (const small of lists.no) {
        assert.equal(brute(small), 0);
        assert.ok(regionSizes(small.w, small.h, usedSet(small)).some((size) => size % 5 !== 0));
      }
      if (possible) {
        assert.ok(lists.yes.length > 0);
        assert.equal(lists.no.length, 0);
        // 같은 판에 조각을 더 미리 놓아 둔 것이다
        for (const small of lists.yes) {
          assert.deepEqual([small.w, small.h], [board.w, board.h]);
          for (const item of board.fixed) assert.ok(small.fixed.some((other) => other.kind === item.kind && other.cells.join() === item.cells.join()));
        }
      } else assert.ok(lists.no.length > 0);
      for (const turn of TURNS) assert.deepEqual(smallerPento(origin, turn), smallerPento(origin, turn));
      if (!possible) {
        assert.equal(brute(smallerPento(origin, 0).board) > 0, true);
        assert.equal(brute(smallerPento(origin, 1).board), 0);
      }
    }
  }
  for (const item of SMALL.no) assert.equal(bruteBoard(fromItem(item)), 0);
  assert.equal(smallerPento({ board: null }), null);
  assert.equal(smallerPento({ board: rectBoard(5, 3, ['l']) }), null);
});

test('큰 직사각형의 빈칸이 가장 큰 판도 쟁반 조각을 다 놓아 보는 데 오래 걸리지 않는다', () => {
  const started = performance.now();
  for (const item of POOLS.big) solveOnce(fromItem(item));
  assert.ok(performance.now() - started < 2000);
  // 판의 칸은 모두 판 안이다
  for (const item of POOLS.big) assert.equal(usedOf(fromItem(item)).size + 5 * item.pieces.length, 10 * item.rows.length);
});
