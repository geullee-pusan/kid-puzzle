// 어림 수수께끼의 사다리, 더 작은 판, 직접 만들기의 선생님 말(src/core/guessbig-ladder.js)을 본다. 답은 다른 방법으로 다시 셈한다.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { FIELDS, LANDMARKS, answerOf, checkBoard, stepRange } from '../src/core/guessbig.js';
import {
  FIRST,
  FOLD_BIG,
  FOLD_HARD,
  FOLD_SMALL,
  HUGE_SIDES,
  LADDER,
  LADDER_CELLS,
  LADDER_FOLDS,
  MAKE_FIRST,
  MAKE_KINDS,
  MAKE_LEVEL,
  MAKE_RANGES,
  SMALL_SIDES,
  TIME_LONG,
  TIME_SHORT,
  TOP_LEVEL,
  factsAt,
  generateBoard,
  madeAnswer,
  madeBoard,
  madeRaw,
  nextSeed,
  rungOf,
  smallBoards,
} from '../src/core/guessbig-ladder.js';
import { smallerGuessbig } from '../src/core/smaller.js';
import { bruteBin, bruteFence, bruteFirstOver, bruteGroup, bruteLily, bruteNearest, bruteThickMm } from './helpers/brute-guessbig.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const T = JSON.parse(readFileSync(resolve(ROOT, 'src/content/guessbig.json'), 'utf8'));
const SEEDS = Array.from({ length: 60 }, (_, index) => index + 1);

/** 다른 방법으로 셈한 답 */
function bruteAnswer(item) {
  if (item.kind === 'fence') return bruteFence(item.side, item.move).extra;
  if (item.kind === 'fold') return bruteNearest(item.folds).key;
  if (item.kind === 'time') return bruteBin(item.power);
  if (item.kind === 'grain') return item.ask === 'cell' ? bruteGroup(item.cell) : bruteFirstOver(item.over).row;
  return bruteLily(item.days, item.ask === 'half' ? 0.5 : 0.25);
}

/** 칸의 경계(만, 억, 조, 경)에서 두 배 넘게 떨어진 칸인가 */
function cellClear(cell) {
  const value = 2 ** (cell - 1);
  return [1e4, 1e8, 1e12, 1e16].every((edge) => value < edge / 2 || value >= edge * 2);
}

/** 시간이 칸의 경계에서 1.5배 넘게 떨어졌는가 */
function timeClear(power) {
  const seconds = 10 ** power;
  const day = 86400;
  const edges = [60, 3600, day, 30 * day, 365 * day, 3650 * day, 36500 * day, 365000 * day, 3650000 * day];
  return edges.every((edge) => seconds < edge / 1.5 || seconds >= edge * 1.5);
}

test('사다리: 다섯 단계와 직접 만들기. 대본의 단계 이름과 같다', () => {
  assert.deepEqual(LADDER.map((rung) => [rung.level, rung.tag, rung.mode]), [
    [1, 'basic', 'fence'],
    [2, 'basic', 'fold'],
    [3, 'applied', 'time'],
    [4, 'applied', 'twice'],
    [5, 'challenge', 'mix'],
    [6, 'challenge', 'make'],
  ]);
  assert.equal(TOP_LEVEL, 5);
  assert.equal(MAKE_LEVEL, 6);
  assert.equal(rungOf(4).mode, 'twice');
  assert.throws(() => rungOf(7));
  assert.throws(() => generateBoard(6, 1));
  assert.throws(() => generateBoard(1, 0));
  assert.deepEqual(T.levels.map((entry) => entry.level), LADDER.map((rung) => rung.level));
});

test('판 내기: 모든 판이 규격에 맞고, 답이 다른 방법으로 셈한 것과 같다. 단계마다의 조건', () => {
  for (let level = 1; level <= TOP_LEVEL; level++) {
    const kinds = new Set();
    for (const seed of SEEDS) {
      const { board } = generateBoard(level, seed);
      const where = `${level}단계 ${seed}번`;
      assert.equal(checkBoard(board), null, where);
      assert.equal(board.kind, rungOf(level).mode, where);
      assert.equal(board.items.length, 2, where);
      assert.deepEqual(generateBoard(level, seed), generateBoard(level, seed), where);
      for (const item of board.items) {
        assert.deepEqual(answerOf(item), bruteAnswer(item), where);
        assert.equal(item.options.filter((choice) => choice === bruteAnswer(item)).length, 1, where);
        kinds.add(item.kind);
        // 접기는 가장 가까운 높이와 1.6배 안쪽, 쌀알 칸과 시간은 경계에서 넉넉히 떨어진 수
        if (item.kind === 'fold') assert.ok(LADDER_FOLDS.includes(item.folds) && bruteNearest(item.folds).ratio <= 1.6, where);
        if (item.kind === 'grain' && item.ask === 'cell') assert.ok(cellClear(item.cell), where);
        if (item.kind === 'time') assert.ok(timeClear(item.power), where);
      }
      const [first, second] = board.items;
      if (level === 1) {
        assert.ok(SMALL_SIDES.includes(first.side) && HUGE_SIDES.includes(second.side) && first.move === second.move, where);
        assert.equal(answerOf(first), answerOf(second), where);
      }
      if (level === 2) {
        assert.ok(FOLD_SMALL.includes(first.folds) && FOLD_BIG.includes(second.folds), where);
        for (const item of board.items) assert.equal(item.options.length, 3, where);
      }
      if (level === 3) {
        assert.ok(TIME_SHORT.includes(first.power) && TIME_LONG.includes(second.power), where);
        for (const item of board.items) assert.equal(item.options.length, 4, where);
      }
      if (level === 4) assert.deepEqual([first.kind, second.kind], ['grain', 'lily'], where);
      if (level === 5) {
        assert.notEqual(first.kind, second.kind, where);
        for (const item of board.items) {
          if (item.kind === 'fold') assert.ok(FOLD_HARD.includes(item.folds), where);
          if (item.kind !== 'fence') assert.ok(item.options.length >= 3, where);
        }
      }
    }
    if (level === 5) assert.deepEqual([...kinds].sort(), ['fence', 'fold', 'grain', 'lily', 'time']);
    assert.ok(nextSeed(level, 1) > 1);
    assert.notDeepEqual(generateBoard(level, nextSeed(level, 3)).board, generateBoard(level, 3).board);
  }
  // 첫 판: 한 변 10미터인 밭과 100만 미터인 밭, 1미터씩. 수준 맞추기의 작은 판은 작은 밭 하나
  assert.deepEqual(generateBoard(1, 1).board.items.map((item) => [item.side, item.move]), FIRST.map((text) => text.split(' ').slice(1).map(Number)));
  assert.deepEqual(generateBoard(1, 9, { small: true }).board.items.map((item) => item.side), [10]);
  assert.deepEqual(generateBoard(2, 1).board.items.map((item) => item.folds), [9, 42]);
  assert.deepEqual(generateBoard(3, 1).board.items.map((item) => item.power), [6, 9]);
  assert.deepEqual(generateBoard(4, 1).board.items.map((item) => answerOf(item)), [4, 29]);
  // 대본의 단계 그림은 판의 값이다
  for (const entry of T.levels.filter((item) => !item.picture.blank)) generateBoard(entry.level, entry.picture.seed);
});

test('실험의 사실: 대본에 있는 열쇠만 쓰고, 단계마다 범위 안이다', () => {
  for (let level = 1; level <= TOP_LEVEL; level++) {
    for (const seed of [1, 2, 3, 4, 5]) {
      for (const item of generateBoard(level, seed).board.items) {
        const [low, high] = stepRange(item);
        for (let step = low; step <= high; step++) {
          for (const part of factsAt(item, step)) {
            assert.ok(T.facts[part.key], part.key);
            for (const [table, key] of Object.values(part.words ?? {})) assert.ok(T[table][key], `${table} ${key}`);
          }
        }
      }
    }
  }
});

test('더 작은 판: 지금 수수께끼와 같은 종류에서 수가 작은 것 하나. 고를 것은 서로 먼 셋이고 답이 들어 있다', () => {
  let none = 0;
  for (let level = 1; level <= TOP_LEVEL; level++) {
    for (const seed of SEEDS.slice(0, 30)) {
      const { board } = generateBoard(level, seed);
      board.items.forEach((item, at) => {
        const list = smallBoards(board, at);
        if (list.length === 0) none += 1;
        for (const small of list) {
          const where = `${level}단계 ${seed}번 ${at}`;
          assert.equal(checkBoard(small), null, where);
          assert.equal(small.kind, board.kind, where);
          assert.equal(small.items.length, 1, where);
          const [one] = small.items;
          assert.equal(one.kind, item.kind, where);
          assert.deepEqual(answerOf(one), bruteAnswer(one), where);
          if (one.kind === 'fence') assert.ok(one.side < item.side || one.move < item.move, where);
          if (one.kind === 'fold') assert.ok(one.folds < item.folds && LANDMARKS.indexOf(answerOf(one)) < LANDMARKS.indexOf(answerOf(item)), where);
          if (one.kind === 'time') assert.ok(one.power < item.power, where);
          if (one.kind === 'grain') assert.ok(one.ask === 'cell' ? one.cell < item.cell : one.over < item.over, where);
          if (one.kind === 'lily') assert.ok(one.days < item.days && one.ask === item.ask, where);
        }
        // 틀이 쓰는 함수: 같은 판에는 같은 작은 판, 차례대로
        const first = smallerGuessbig({ board, at }, 0);
        if (list.length === 0) assert.equal(first, null);
        else assert.deepEqual(first.board, list[0]);
      });
    }
  }
  // 더 줄일 수 없는 수수께끼: 한 변 10미터에 1미터 옮기기
  assert.deepEqual(smallBoards({ kind: 'fence', items: [generateBoard(1, 1).board.items[0]] }), []);
  assert.ok(none > 0 && none < 150, `${none}`);
  assert.equal(smallerGuessbig({ board: null }), null);
});

test('직접 만들기: 모든 종류와 수에서 선생님이 실험한 사실과 답이 다른 방법으로 셈한 것과 같다. 맞혀 볼 수 없는 접기는 판이 되지 않는다', () => {
  assert.deepEqual(MAKE_KINDS, ['fence', 'fold', 'time', 'grain', 'lily']);
  assert.deepEqual(MAKE_FIRST, { kind: 'fold', n: 42 });
  assert.deepEqual(MAKE_RANGES, { fence: [0, 4], fold: [1, 52], time: [1, 12], grain: [1, 64], lily: [6, 60] });
  let unclear = 0;
  for (const kind of MAKE_KINDS) {
    const [low, high] = MAKE_RANGES[kind];
    assert.equal(madeRaw({ kind, n: low - 1 }), null);
    assert.equal(madeRaw({ kind, n: high + 1 }), null);
    assert.equal(madeAnswer({ kind, n: high + 1 }), null);
    for (let n = low; n <= high; n++) {
      const result = madeAnswer({ kind, n });
      const board = madeBoard({ kind, n });
      const raw = madeRaw({ kind, n });
      const clear = kind !== 'fold' || bruteNearest(n).ratio <= 2;
      if (!clear) unclear += 1;
      assert.equal(result.answer, clear ? bruteAnswer(raw) : null, `${kind} ${n}`);
      assert.equal(board !== null, clear, `${kind} ${n}`);
      if (board) {
        assert.equal(checkBoard(board), null);
        assert.equal(board.kind, 'made');
        assert.ok(board.items[0].options.includes(result.answer));
      }
      for (const part of result.parts) assert.ok(T.facts[part.key], part.key);
      assert.equal(result.parts.at(-1).key, clear ? 'made-answer' : 'made-unclear');
      // 선생님은 물은 것이 보이는 단계까지 실험한다
      if (kind === 'fold') {
        assert.equal(result.step, n);
        const thick = result.parts.find((part) => part.key === 'fold-thick' || part.key === 'fold-thin');
        assert.ok(thick, `${n}`);
        if (thick.key === 'fold-thin') assert.ok(bruteThickMm(n) < 1);
      }
      if (kind === 'fence') assert.equal(Number(result.parts[2].big.face), bruteFence(FIELDS[n], 1).extra);
      if (kind === 'grain') assert.equal(result.step, n);
      if (kind === 'lily') assert.equal(result.step, n - 1);
    }
  }
  // 1~52번 접기 가운데 가장 가까운 높이와 두 배 넘게 떨어져 맞혀 볼 수 없는 것
  assert.equal(unclear, 52 - 16);
});
