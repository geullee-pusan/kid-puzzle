// 네 칸 다섯 가지를 한 번씩의 사다리와 판 내기를 점검한다: 단계의 꼴, 모양 목록(모든 자리를 짝지어 보는 다른 방법으로 다시 푼다),
// 같은 번호는 같은 판, 안 되는 판의 비율과 까닭이 아이가 볼 수 있는 것인지, 더 작은 판.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { FIRST, LADDER, MAKE_LEVEL, POOLS, RECTS, SMALL, TOP_LEVEL, generateBoard, impossibleAt, nextSeed, rungOf, smallBoards, solveOnce } from '../src/core/tetra-ladder.js';
import { KINDS, allSwaps, boardKey, boardOfRows, casesAt, checkBoard, colourCounts, rowsOfBoard, swapped, transformBoard } from '../src/core/tetra.js';
import { SMALLER, smallerTetra } from '../src/core/smaller.js';
import { bruteCount, bruteDead, parityCounts, pocketSize } from './helpers/brute-tetra.js';

const SEEDS = Array.from({ length: 60 }, (_, index) => index + 1);
const TURNS = [0, 1, 2, 3];

/** 모양 하나를 모든 자리로 다시 푼 것(같은 모양은 한 번만) */
const memo = new Map();
function brute(board, kinds = board.pieces) {
  const key = `${boardKey(board)}|${kinds.join('.')}`;
  if (!memo.has(key)) memo.set(key, bruteCount(board, kinds));
  return memo.get(key);
}
/** 동그라미 칸(가로 + 세로가 짝수인 칸)의 수가 ㅗ자 하나인 조각들이 덮을 수 있는 수인가 */
const colourFits = (board) => {
  const [even] = parityCounts(board);
  const others = 2 * (board.pieces.length - 1);
  return even === others + 1 || even === others + 3;
};
/** 모양 목록의 판이 뒤집혀 나온 것인지 */
const variantsOf = (rows) => {
  const board = boardOfRows(rows);
  return [{}, { mx: true }, { my: true }, { mx: true, my: true }].map((flips) => rowsOfBoard(transformBoard(board, flips)).join('/'));
};

test('사다리: 다섯 단계와 직접 만들기, 기본·응용·도전', () => {
  assert.deepEqual(
    LADDER.map((rung) => [rung.level, rung.tag, rung.mode]),
    [
      [1, 'basic', 'cover'],
      [2, 'basic', 'rect'],
      [3, 'applied', 'mixed'],
      [4, 'applied', 'swap'],
      [5, 'challenge', 'tough'],
      [6, 'challenge', 'make'],
    ],
  );
  assert.equal(TOP_LEVEL, 5);
  assert.equal(MAKE_LEVEL, 6);
  assert.throws(() => rungOf(7));
  assert.throws(() => generateBoard(6, 1));
  assert.throws(() => generateBoard(1, 0));
  // 첫 판들: 덮는 방법이 9가지인 모양, 가로 5칸 세로 4칸 직사각형, 조각 하나 바꾸기의 가로 5칸 세로 4칸
  assert.deepEqual(rowsOfBoard(generateBoard(1, 1).board), FIRST);
  assert.equal(brute(generateBoard(1, 1).board), 9);
  assert.deepEqual(generateBoard(2, 1).board, { w: 5, h: 4, cells: Array.from({ length: 20 }, (_, cell) => cell), pieces: KINDS, swap: false });
  assert.deepEqual(RECTS, [[5, 4], [10, 2], [4, 5]]);
  assert.equal(generateBoard(4, 1).board.swap, true);
  assert.deepEqual([generateBoard(4, 1).board.w, generateBoard(4, 1).board.h], [5, 4]);
  assert.deepEqual(generateBoard(1, 7, { small: true }).board, generateBoard(1, 1).board);
});

test('모양 목록: 모든 자리를 짝지어 다시 풀면 목록마다 적어 둔 조건에 맞는다', () => {
  for (const [name, list] of Object.entries(POOLS)) {
    for (const rows of list) {
      const board = boardOfRows(rows);
      const where = `${name} ${rows.join('/')}`;
      assert.equal(checkBoard(board), null, where);
      assert.equal(board.cells.length, 20, where);
      assert.ok(board.w <= 7 && board.h <= 5 && board.w >= board.h, where);
      assert.ok(rows.every((row) => row.includes('#')) && rows.some((row) => row[0] === '#') && rows.some((row) => row.at(-1) === '#'), `${where}: 둘레에 빈 줄`);
      // 어느 칸이든 덮는 조각이 하나는 있다
      assert.deepEqual(bruteDead(board, new Set(), KINDS), [], where);
      const count = brute(board);
      const even = parityCounts(board)[0];
      if (name === 'cover') assert.ok(count >= 5, where);
      if (name === 'mixedYes') assert.ok(count >= 2 && count <= 12, where);
      if (name === 'mixedNo') {
        assert.equal(count, 0, where);
        assert.ok([8, 10, 12].includes(even), where);
        assert.equal(solveOnce(board).reason, 'colour', where);
      }
      if (name === 'toughYes') assert.ok(count >= 1 && count <= 2 && colourFits(board), where);
      if (name === 'toughNo') {
        assert.equal(count, 0, where);
        assert.ok(colourFits(board), where);
        assert.equal(solveOnce(board).reason, 'cases', where);
        // 마름모 칸을 덮는 2~5가지 어느 것이든, 3칸 이하로 갇혀 덮을 수 없는 칸이 생긴다
        const cases = casesAt(board, new Set(), KINDS);
        assert.ok(cases.ways.length >= 2 && cases.ways.length <= 5, where);
        for (const way of cases.ways) {
          const used = new Set(way.cells);
          const dead = bruteDead(board, used, KINDS.filter((kind) => kind !== way.kind));
          assert.deepEqual(way.dead, dead, where);
          assert.ok(dead.some((cell) => pocketSize(board, used, cell) < 4), where);
        }
      }
      if (name === 'swap') {
        assert.equal(count, 0, where);
        assert.equal(even, 10, where);
        const swapBoard = { ...board, swap: true };
        const works = allSwaps(KINDS).filter((swap) => brute(board, swapped(KINDS, swap)) > 0);
        assert.ok(works.length >= 1 && works.length <= 3, where);
        assert.deepEqual(
          solveOnce(swapBoard).swaps.map(({ slot, kind }) => ({ slot, kind })),
          works,
          where,
        );
      }
    }
  }
  assert.deepEqual(Object.fromEntries(Object.entries(POOLS).map(([name, list]) => [name, list.length])), { cover: 16, mixedYes: 12, mixedNo: 12, swap: 12, toughYes: 10, toughNo: 10 });
});

test('판 번호 1~60: 쓸 수 있는 판이고 같은 번호는 같은 판이다. 되는지는 다시 푼 것과 같고, 안 되는 판은 여섯 판에 둘이며 까닭이 판에서 보인다', () => {
  for (let level = 1; level <= TOP_LEVEL; level++) {
    const rung = rungOf(level);
    let no = 0;
    for (const seed of SEEDS) {
      const where = `${level}단계 ${seed}번`;
      const made = generateBoard(level, seed);
      const { board } = made;
      assert.equal(checkBoard(board), null, where);
      assert.deepEqual(generateBoard(level, seed), made, where);
      assert.deepEqual(board.pieces, KINDS, where);
      assert.equal(board.swap, rung.mode === 'swap', where);
      const result = solveOnce(board);
      const rows = rowsOfBoard(board).join('/');
      if (rung.mode === 'rect') {
        assert.deepEqual([board.w, board.h], RECTS[(seed - 1) % 3], where);
        assert.equal(result.possible, false, where);
        assert.equal(result.reason, 'colour', where);
        continue;
      }
      if (rung.mode === 'swap') {
        assert.ok(seed === 1 || POOLS.swap.some((item) => variantsOf(item).includes(rows)), where);
        assert.equal(result.possible, true, where);
        assert.equal(result.reason, 'colour', where);
        assert.deepEqual(colourCounts(board.w, board.cells), [10, 10], where);
        continue;
      }
      const possible = brute(board) > 0;
      assert.equal(result.possible, possible, where);
      assert.equal(possible, !impossibleAt(rung, seed), where);
      if (!possible) no += 1;
      if (rung.mode === 'cover') assert.ok(seed === 1 || POOLS.cover.some((item) => variantsOf(item).includes(rows)), where);
      if (rung.mode === 'mixed') assert.ok(POOLS[possible ? 'mixedYes' : 'mixedNo'].some((item) => variantsOf(item).includes(rows)), where);
      if (rung.mode === 'tough') {
        assert.ok(POOLS[possible ? 'toughYes' : 'toughNo'].some((item) => variantsOf(item).includes(rows)), where);
        // 색칠로는 갈리지 않는다
        assert.ok(colourFits(board), where);
      }
      if (!possible) assert.equal(result.reason, rung.mode === 'mixed' ? 'colour' : 'cases', where);
    }
    if (rung.mode === 'mixed' || rung.mode === 'tough') assert.equal(no, 20, `${level}단계: 60판에 20판`);
    if (rung.mode === 'cover') assert.equal(no, 0);
  }
});

test('다음 판 번호는 방금 한 판과 같은 판을 건너뛴다', () => {
  for (let level = 1; level <= TOP_LEVEL; level++) {
    for (const seed of SEEDS.slice(0, 30)) {
      const next = nextSeed(level, seed);
      assert.ok(next > seed);
      assert.notDeepEqual(generateBoard(level, next).board, generateBoard(level, seed).board, `${level}단계 ${seed}번`);
    }
  }
  assert.equal(nextSeed(MAKE_LEVEL, 3), 4);
});

test('더 작은 판의 목록: 조각 두세 개, 다시 푼 것과 같은 답과 까닭', () => {
  for (const item of SMALL.yes) assert.ok(bruteCount(boardOfRows(item.rows, item.pieces), item.pieces) > 0, item.rows.join('/'));
  for (const item of SMALL.colour) {
    const board = boardOfRows(item.rows, item.pieces);
    assert.equal(bruteCount(board, item.pieces), 0);
    assert.ok(item.pieces.includes('tee') && !colourFits(board), item.rows.join('/'));
    assert.equal(solveOnce(board).reason, 'colour');
  }
  for (const item of SMALL.cases) {
    const board = boardOfRows(item.rows, item.pieces);
    assert.equal(bruteCount(board, item.pieces), 0);
    assert.ok(colourFits(board), item.rows.join('/'));
    assert.deepEqual(bruteDead(board, new Set(), item.pieces), []);
    assert.equal(solveOnce(board).reason, 'cases');
  }
  for (const item of SMALL.swap) {
    const board = boardOfRows(item.rows, item.pieces, true);
    assert.equal(bruteCount(board, item.pieces), 0);
    const works = allSwaps(item.pieces).filter((swap) => bruteCount(board, swapped(item.pieces, swap)) > 0);
    assert.ok(works.length > 0);
    assert.deepEqual(solveOnce(board).swaps.map(({ slot, kind }) => ({ slot, kind })), works);
  }
  for (const list of Object.values(SMALL)) for (const item of list) assert.ok(item.pieces.length >= 2 && item.pieces.length <= 3 && item.pieces.includes('tee'));
});

test('더 작은 판: 같은 판에는 같은 작은 판. 덮이는 판에서는 덮이는 작은 판만, 안 되는 판에서는 덮이는 판부터 같은 까닭으로 안 되는 판과 번갈아', () => {
  assert.equal(SMALLER.tetra, smallerTetra);
  for (let level = 1; level <= TOP_LEVEL; level++) {
    for (const seed of SEEDS.slice(0, 20)) {
      const { board } = generateBoard(level, seed);
      const origin = { mode: rungOf(level).mode, board };
      const from = solveOnce(board);
      for (const turn of TURNS) {
        const where = `${level}단계 ${seed}번 ${turn}`;
        const small = smallerTetra(origin, turn);
        assert.ok(small, where);
        const piece = small.board;
        assert.equal(checkBoard(piece), null, where);
        assert.ok(piece.pieces.length >= 2 && piece.pieces.length <= 3, where);
        assert.deepEqual(smallerTetra(origin, turn), small, where);
        assert.equal(piece.swap, board.swap, where);
        const result = solveOnce(piece);
        if (board.swap) {
          assert.ok(result.possible && result.reason === 'colour', where);
          continue;
        }
        const count = bruteCount(piece, piece.pieces);
        assert.equal(result.possible, count > 0, where);
        assert.equal(count > 0, from.possible || turn % 2 === 0, where);
        if (count === 0) assert.equal(result.reason, from.reason === 'colour' ? 'colour' : 'cases', where);
        // 덮이는 판에서 온 작은 판은 그 판의 덮는 법의 한 부분이다(같은 조각)
        if (from.possible) assert.ok(piece.pieces.every((kind) => KINDS.includes(kind)), where);
      }
      // 직사각형 판에서 오면 직사각형인 작은 판부터 낸다
      if (level === 2) assert.equal(smallerTetra(origin, 1).board.cells.length, smallerTetra(origin, 1).board.w * smallerTetra(origin, 1).board.h);
    }
  }
  // 조각이 셋 이하인 판과 규격에 맞지 않는 판에는 없다
  const small = boardOfRows(SMALL.yes[1].rows, SMALL.yes[1].pieces);
  assert.equal(smallerTetra({ mode: 'cover', board: small }), null);
  assert.deepEqual(smallBoards({ board: small }), { yes: [], no: [] });
  assert.equal(smallerTetra({ mode: 'cover', board: null }), null);
});
