// 같은 모양 다시 만들기의 사다리(src/core/remake-ladder.js) 점검.
// 목록의 판마다 덮는 짝과 안 되는 까닭을 맨 앞 빈칸부터 덮는 되짚기(tests/helpers/brute-remake.js)로 다시 구한다.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { FIRST, LADDER, MAKE_LEVEL, POOLS, TOP_LEVEL, boardOfItem, generateBoard, impossibleAt, nextSeed, rungOf, smallBoards } from '../src/core/remake-ladder.js';
import { KINDS, checkBoard, otherKinds, sameBoard, solve } from '../src/core/remake.js';
import { bruteCovers, bruteDead, brutePlacements, pointsOfBoard } from './helpers/brute-remake.js';

/** 쟁반의 짝 가운데 덮이는 것(되짚기로) */
function brutePairs(board, kinds = board.pieces) {
  const points = pointsOfBoard(board);
  const out = [];
  for (let i = 0; i < kinds.length; i++) for (let j = i + 1; j < kinds.length; j++) if (bruteCovers(points, [kinds[i], kinds[j]]).count > 0) out.push([kinds[i], kinds[j]]);
  return out;
}

const GOAL = { given: 'cover', partner: 'cover', choose: 'cover', maybeYes: 'maybe', maybeNo: 'maybe', all: 'all' };
const boardsOf = (name) => POOLS[name].map((item) => boardOfItem(item, GOAL[name]));

test('사다리: 다섯 단계와 직접 만들기, 기본·응용·도전 표시', () => {
  assert.deepEqual(LADDER.map((rung) => rung.mode), ['given', 'partner', 'choose', 'maybe', 'all', 'make']);
  assert.deepEqual(LADDER.map((rung) => rung.tag), ['basic', 'basic', 'applied', 'applied', 'challenge', 'challenge']);
  assert.equal(TOP_LEVEL, 5);
  assert.equal(MAKE_LEVEL, 6);
  assert.throws(() => rungOf(7));
  assert.throws(() => generateBoard(6, 1));
  assert.throws(() => generateBoard(1, 0));
});

test('목록의 판은 모두 규격에 맞고(가로 6칸, 세로 4칸 안), 한 목록 안에서 같은 모양이 거듭 나오지 않는다', () => {
  for (const name of Object.keys(POOLS)) {
    const seen = new Set();
    for (const board of boardsOf(name)) {
      assert.equal(checkBoard(board), null, `${name} ${board.cells}`);
      assert.ok(board.w <= 6 && board.h <= 4, name);
      const key = `${board.w}:${board.cells.join('.')}`;
      assert.ok(!seen.has(key), `${name} ${key}`);
      seen.add(key);
    }
  }
});

test('1단계 새 조각 둘: 정해 준 두 조각으로 덮인다. 두 조각을 놓을 자리는 모두 합쳐 3~8개다. 첫 판은 막대와 깃발 → ㄱ자와 모서리', () => {
  for (const board of boardsOf('given')) {
    assert.equal(board.pieces.length, 2);
    assert.deepEqual(brutePairs(board), [board.pieces]);
    const places = board.pieces.reduce((sum, kind) => sum + brutePlacements(pointsOfBoard(board), kind).length, 0);
    assert.ok(places >= 3 && places <= 8, `${places}`);
  }
  const first = generateBoard(1, 1).board;
  assert.ok(sameBoard(first, boardOfItem(FIRST, 'cover')));
  assert.deepEqual(first.origin.map((item) => item.kind), ['i', 'p']);
  assert.deepEqual(first.pieces, ['l', 'v']);
  assert.ok(sameBoard(generateBoard(1, 7, { small: true }).board, first));
});

test('2단계 짝 찾기와 3단계 둘 고르기: 쟁반에서 덮는 짝은 꼭 하나다(짝 찾기는 꼭 쓸 조각이 든 짝). 다른 조각도 모양 어딘가에 들어간다', () => {
  for (const board of boardsOf('partner')) {
    assert.equal(board.pieces.length, 5);
    const pairs = brutePairs(board);
    assert.equal(pairs.length, 1);
    assert.ok(pairs[0].includes(board.must));
    for (const kind of board.pieces) assert.ok(brutePlacements(pointsOfBoard(board), kind).length > 0, kind);
  }
  const sizes = new Set();
  for (const board of boardsOf('choose')) {
    assert.equal(board.must, null);
    sizes.add(board.pieces.length);
    assert.equal(brutePairs(board).length, 1);
    for (const kind of board.pieces) assert.ok(brutePlacements(pointsOfBoard(board), kind).length > 0, kind);
  }
  assert.deepEqual([...sizes].sort(), [5, 6]);
});

test('4단계 이 둘로 될까요?: 되는 판은 두 조각으로 덮이고, 안 되는 판은 한 조각이 어디에도 안 들어가거나 두 조각 모두 닿지 못하는 칸이 한두 칸 있다', () => {
  for (const board of boardsOf('maybeYes')) assert.deepEqual(brutePairs(board), [board.pieces]);
  const reasons = { nofit: 0, dead: 0 };
  for (const board of boardsOf('maybeNo')) {
    const points = pointsOfBoard(board);
    assert.equal(bruteCovers(points, board.pieces).count, 0);
    const fitsNowhere = board.pieces.filter((kind) => brutePlacements(points, kind).length === 0);
    const why = solve(board).why;
    if (fitsNowhere.length > 0) {
      assert.deepEqual(why, { reason: 'nofit', kinds: fitsNowhere });
      reasons.nofit += 1;
    } else {
      const dead = bruteDead(points, board.pieces);
      assert.ok(dead.length >= 1 && dead.length <= 2);
      assert.equal(why.reason, 'dead');
      assert.equal(why.cells.length, dead.length);
      reasons.dead += 1;
    }
  }
  assert.deepEqual(reasons, { nofit: 5, dead: 8 });
  // 여섯 판에 둘이 안 되는 판이고, 연달아 나오지 않는다
  const rung = rungOf(4);
  const kinds = Array.from({ length: 24 }, (_, at) => solve(generateBoard(4, at + 1).board).possible);
  assert.equal(kinds.filter((possible) => !possible).length, 8);
  kinds.forEach((possible, at) => assert.equal(possible, !impossibleAt(rung, at + 1)));
  for (let at = 1; at < kinds.length; at++) assert.ok(kinds[at] || kinds[at - 1]);
});

test('5단계 모두 찾기: 쟁반은 처음 두 조각이 아닌 열 가지이고, 덮는 짝은 2~4가지다', () => {
  const counts = [];
  for (const board of boardsOf('all')) {
    assert.deepEqual(board.pieces, otherKinds(board));
    assert.equal(board.pieces.length, 10);
    const pairs = brutePairs(board);
    assert.deepEqual(
      solve(board).pairs.map((pair) => pair.kinds),
      pairs,
    );
    counts.push(pairs.length);
  }
  assert.ok(counts.every((n) => n >= 2 && n <= 4));
  assert.ok(counts.includes(4) && counts.includes(3));
});

test('판 내기: 같은 번호는 늘 같은 판, 뒤집어도 규격에 맞고 풀이가 같다. 다음 번호는 다른 판이다', () => {
  for (const rung of LADDER.filter((item) => item.mode !== 'make')) {
    for (let seed = 1; seed <= 30; seed++) {
      const { board } = generateBoard(rung.level, seed);
      assert.equal(checkBoard(board), null);
      assert.ok(sameBoard(board, generateBoard(rung.level, seed).board));
      const result = solve(board);
      if (rung.mode === 'maybe') assert.equal(result.possible, !impossibleAt(rung, seed));
      else assert.ok(result.possible);
      if (rung.mode === 'partner' || rung.mode === 'choose') assert.equal(result.pairs.length, 1);
      if (rung.mode === 'all') assert.ok(result.pairs.length >= 2 && result.pairs.length <= 4);
      if (rung.mode === 'given') assert.equal(board.pieces.length, 2);
      const next = nextSeed(rung.level, seed);
      assert.ok(next > seed);
      assert.ok(!sameBoard(generateBoard(rung.level, next).board, board));
    }
  }
});

test('더 작은 판: 같은 모양에서 고를 조각이 더 적다. 되는 판은 되는 판만, 안 되는 판은 되는 판과 같은 까닭의 안 되는 판', () => {
  for (const rung of LADDER.filter((item) => item.mode !== 'make')) {
    for (let seed = 1; seed <= 12; seed++) {
      const { board } = generateBoard(rung.level, seed);
      const { yes, no } = smallBoards({ board });
      const result = solve(board);
      for (const small of yes) {
        assert.equal(checkBoard(small), null);
        assert.ok(solve(small).possible);
        if (result.possible) {
          assert.equal(small.cells.join(), board.cells.join());
          assert.ok(small.pieces.length < board.pieces.length || small.goal !== board.goal);
        }
      }
      for (const small of no) {
        assert.equal(checkBoard(small), null);
        assert.equal(solve(small).why.reason, 'nofit');
      }
      if (rung.mode === 'given') assert.deepEqual([yes.length, no.length], [0, 0]);
      if (rung.mode === 'partner') assert.deepEqual(yes.map((item) => [item.pieces.length, item.must]), [[2, null]]);
      if (rung.mode === 'choose') {
        assert.equal(yes.length, 2);
        assert.ok(yes[0].must !== null && yes[0].pieces.length < board.pieces.length);
        assert.equal(yes[1].pieces.length, 2);
      }
      if (rung.mode === 'maybe' && !result.possible) assert.ok(yes.length > 0 && no.length > 0);
      if (rung.mode === 'all') {
        assert.deepEqual(
          yes.map((item) => solve(item).pairs.length),
          Array.from({ length: result.pairs.length - 1 }, (_, at) => result.pairs.length - 1 - at),
        );
      }
    }
  }
  assert.equal(KINDS.length, 12);
});
