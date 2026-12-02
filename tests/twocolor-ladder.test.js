// 두 색 칠하기의 사다리: 단계마다 판이 조건에 맞는지, 안 되는 판의 까닭이 판에 보이는지, 선 하나 더의 가장 적은 수, 더 작은 판.
// 풀이 프로그램이 말하는 것은 모눈 칠하기와 빠짐없는 찾기(tests/helpers/brute-twocolor.js)로 다시 따진다.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { smallerTwocolor } from '../src/core/smaller.js';
import { LADDER, MAKE_LEVEL, MIN_RADIUS, TOP_LEVEL, fullCount, generateBoard, impossibleAt, nextSeed, rungOf, smallBoards } from '../src/core/twocolor-ladder.js';
import { GRID, arrange, changedCount, checkBoard, freshInfo, isFull, measure, solve } from '../src/core/twocolor.js';
import { bruteColourings, rasterPieces } from './helpers/brute-twocolor.js';

/** 단계마다 살펴볼 판 번호(5단계는 판을 만드는 데 시간이 더 걸려서 적게 본다) */
const SEEDS = { 1: 30, 2: 30, 3: 30, 4: 30, 5: 18 };
const seedsOf = (level) => Array.from({ length: SEEDS[level] }, (_, k) => k + 1);

test('사다리: 여섯 단계(기본 둘, 응용 둘, 도전 둘), 맨 위는 직접 만들기', () => {
  assert.deepEqual(
    LADDER.map((rung) => [rung.level, rung.tag, rung.mode]),
    [
      [1, 'basic', 'paint'],
      [2, 'basic', 'more'],
      [3, 'applied', 'add'],
      [4, 'applied', 'stops'],
      [5, 'challenge', 'big'],
      [6, 'challenge', 'make'],
    ],
  );
  assert.equal(TOP_LEVEL, 5);
  assert.equal(MAKE_LEVEL, 6);
  assert.throws(() => generateBoard(6, 1));
  assert.throws(() => generateBoard(1, 0));
  assert.throws(() => rungOf(9));
});

test('첫 판: 1단계 1번은 곧은 선 둘이 엇갈린 조각 넷, 4단계 2번(처음 만나는 안 되는 판)은 가로 직선에 위에서 내려와 멈춘 선 하나(조각 셋)', () => {
  const first = generateBoard(1, 1).board;
  assert.equal(arrange(first).pieces.length, 4);
  assert.equal(fullCount(first), 2);
  assert.deepEqual(generateBoard(1, 7, { small: true }).board, first);
  const no = generateBoard(4, 2).board;
  assert.deepEqual(no.lines, [[0, 100, 240, 100], [120, 0, 120, 100]]);
  assert.equal(arrange(no).pieces.length, 3);
  assert.equal(solve(no).possible, false);
  assert.deepEqual(arrange(no).meets.map((item) => item.count), [3]);
});

test('판마다: 규격에 맞고, 같은 번호는 같은 판, 가장 작은 조각에도 반지름 12 동그라미가 들어가고, 조각 수와 직선 수가 단계의 범위 안이다', () => {
  for (let level = 1; level <= TOP_LEVEL; level++) {
    const rung = rungOf(level);
    for (const seed of seedsOf(level)) {
      const where = `${level}단계 ${seed}번`;
      const { board } = generateBoard(level, seed);
      assert.equal(checkBoard(board), null, where);
      assert.deepEqual(generateBoard(level, seed).board, board, where);
      const pieces = arrange(board).pieces.length;
      assert.ok(pieces >= rung.pieces[0] && pieces <= rung.pieces[1], `${where}: 조각 ${pieces}`);
      assert.ok(measure(board).every((item) => item.radius >= MIN_RADIUS), where);
      // 사다리의 선 끝은 격자 위에 있다(멈춘 선의 끝은 다른 선 위의 정수 자리)
      for (const line of board.lines.filter(isFull)) assert.ok(line.every((v) => v % GRID === 0), where);
      if (rung.mode === 'paint' || rung.mode === 'more') {
        assert.ok(board.lines.every(isFull), where);
        assert.ok(board.lines.length >= rung.lines[0] && board.lines.length <= rung.lines[1], where);
      }
      if (rung.mode === 'big' && seed % 2 === 1) assert.ok(board.rings.length >= 1, where);
      if (rung.mode !== 'add') assert.equal(board.fresh, null, where);
    }
  }
});

test('되는 판과 안 되는 판: 4, 5단계에만 여섯 판에 둘(연달아 나오지 않는다). 안 되는 판에는 조각이 홀수 개 모인 점이 있고, 되는 판은 모든 점이 짝수다', () => {
  for (let level = 1; level <= TOP_LEVEL; level++) {
    const rung = rungOf(level);
    for (const seed of seedsOf(level)) {
      const where = `${level}단계 ${seed}번`;
      const { board } = generateBoard(level, seed);
      const found = solve(board);
      assert.equal(found.possible, !impossibleAt(rung, seed), where);
      const odd = arrange(board).meets.filter((item) => item.count % 2 === 1);
      assert.equal(odd.length > 0, !found.possible, where);
      // 끝에서 끝까지 그은 직선과 동그라미만 있는 판은 늘 된다
      if (board.lines.every(isFull)) assert.ok(found.possible, where);
      // 빠짐없는 찾기로도 같다
      const { pieces, pairs } = arrange(board);
      assert.equal(bruteColourings(pieces.length, pairs, 1).length > 0, found.possible, where);
    }
  }
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7].map((seed) => impossibleAt(rungOf(4), seed)), [false, true, false, false, true, false, false]);
  assert.equal(impossibleAt(rungOf(2), 2), false);
});

test('4단계의 되는 판에도 멈춘 선이 있다(함께 멈추는 선 둘이나 가운데 네모). 5단계에는 동그라미가 있는 판과 직선이 여섯인 판이 번갈아 나온다', () => {
  let stopping = 0;
  for (const seed of seedsOf(4)) {
    const { board } = generateBoard(4, seed);
    if (!impossibleAt(rungOf(4), seed)) {
      assert.ok(board.lines.some((line) => !isFull(line)), `${seed}번`);
      stopping += 1;
    }
  }
  assert.ok(stopping >= 15);
  assert.ok(generateBoard(5, 1).board.rings.length >= 1);
  assert.equal(fullCount(generateBoard(5, 4).board), 6);
});

test('선 하나 더: 새 선은 맨 뒤의 끝에서 끝까지 그은 직선이고, 조각 둘 이상을 나눈다. 가장 적게 바꾸는 수는 양쪽 조각 수 가운데 작은 것이고 빠짐없는 찾기와 같다', () => {
  for (const seed of seedsOf(3)) {
    const where = `3단계 ${seed}번`;
    const { board } = generateBoard(3, seed);
    assert.equal(board.fresh, board.lines.length - 1, where);
    assert.ok(board.lines.every(isFull), where);
    const old = { ...board, lines: board.lines.slice(0, -1), fresh: null };
    assert.ok(arrange(board).pieces.length - arrange(old).pieces.length >= 2, where);
    const info = freshInfo(board);
    assert.notEqual(info.counts[0], info.counts[1], where);
    assert.equal(info.fewest, Math.min(...info.counts), where);
    assert.ok(info.fewest >= 2, where);
    const { pieces, pairs } = arrange(board);
    const all = bruteColourings(pieces.length, pairs);
    assert.equal(all.length, 2, where);
    assert.equal(Math.min(...all.map((colours) => changedCount(info.start, colours))), info.fewest, where);
  }
});

test('모눈 칠하기로 찾은 조각과 이웃이 사다리의 판(단계마다 앞의 세 판)과 같다', () => {
  for (let level = 1; level <= TOP_LEVEL; level++) {
    for (const seed of [1, 2, 3]) {
      const where = `${level}단계 ${seed}번`;
      const { board } = generateBoard(level, seed);
      const map = arrange(board);
      const raster = rasterPieces(board);
      assert.equal(raster.count, map.pieces.length, where);
      const name = measure(board).map(({ label }) => raster.of(label[0], label[1]));
      assert.equal(new Set(name).size, map.pieces.length, where);
      const mine = new Set(map.pairs.map(([a, b]) => (name[a] < name[b] ? `${name[a]},${name[b]}` : `${name[b]},${name[a]}`)));
      for (const pair of raster.pairs) assert.ok(mine.has(pair), `${where}: ${pair}`);
      assert.equal(bruteColourings(raster.count, raster.pairs, 1).length > 0, solve(board).possible, where);
    }
  }
});

test('다음 판 번호는 방금 한 판과 다른 판을 낸다', () => {
  for (let level = 1; level <= 4; level++) {
    for (const seed of [1, 2, 3, 4]) assert.notDeepEqual(generateBoard(level, nextSeed(level, seed)).board, generateBoard(level, seed).board);
  }
  assert.equal(nextSeed(6, 3), 4);
});

test('더 작은 판: 선(또는 동그라미) 하나를 뺀 같은 종이의 판. 되는 판에서는 되는 판만, 안 되는 판에서는 되는 판부터 안 되는 판과 번갈아 낸다', () => {
  for (let level = 1; level <= TOP_LEVEL; level++) {
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const where = `${level}단계 ${seed}번`;
      const { board } = generateBoard(level, seed);
      const from = solve(board);
      const lists = smallBoards({ board });
      if (!from.possible) assert.ok(lists.no.length > 0 || lists.yes.length > 0, where);
      for (const turn of [0, 1, 2, 3]) {
        const small = smallerTwocolor({ mode: rungOf(level).mode, board }, turn);
        if (small === null) {
          assert.equal(lists.yes.length + (from.possible ? 0 : lists.no.length), 0, where);
          continue;
        }
        const b = small.board;
        assert.equal(checkBoard(b), null, where);
        assert.equal(b.lines.length + b.rings.length, board.lines.length + board.rings.length - 1, where);
        assert.ok(measure(b).every((item) => item.radius >= MIN_RADIUS), where);
        assert.deepEqual(smallerTwocolor({ mode: rungOf(level).mode, board }, turn), small, where);
        const found = solve(b);
        if (from.possible) assert.ok(found.possible, where);
        // 선 하나 더: 새 선은 그대로 있고 바꿀 조각이 있다
        if (board.fresh !== null) {
          assert.deepEqual(b.lines[b.fresh], board.lines[board.fresh], where);
          assert.ok(freshInfo(b).fewest >= 1, where);
        }
      }
      if (!from.possible && lists.yes.length > 0 && lists.no.length > 0) {
        assert.equal(solve(smallerTwocolor({ board }, 0).board).possible, true, where);
        assert.equal(solve(smallerTwocolor({ board }, 1).board).possible, false, where);
      }
    }
  }
  // 첫 판(직선 둘)은 직선 하나인 판으로 줄어든다. 처음 만나는 안 되는 판은 멈춘 선을 빼면 끝이 뜨지 않는 판(직선 하나)만 남는다
  assert.equal(smallerTwocolor({ board: generateBoard(1, 1).board }, 0).board.lines.length, 1);
  assert.deepEqual(smallBoards({ board: generateBoard(4, 2).board }).no, []);
  assert.equal(smallerTwocolor({ board: null }), null);
});
