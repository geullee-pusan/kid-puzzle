// 꽃잎 뜯기 사다리 점검: 단계마다 판이 그 단계의 조건에 맞는지(누가 이기는지, 똑같은 두 줄인지)를 끝까지 두어 보는 탐색으로 다시 따진다.
// 판 내기와 다음 판 번호, 더 작은 판, 직접 만들기에서 선생님이 하는 말(madeAnswer)도 본다.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { LADDER, MAKE_LEVEL, TOP_LEVEL, generateBoard, madeAnswer, nextSeed, oneWinningMove, petalCount, rungOf, simpleTeacher, smallBoards, splitRing } from '../src/core/petals-ladder.js';
import { LIMITS, checkBoard, movesOf, replay, startPresent, twinRows } from '../src/core/petals.js';
import { smallerPetals } from '../src/core/smaller.js';
import { fill } from '../src/core/text.js';
import { bruteFirstWins, bruteRuns } from './helpers/brute-petals.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const T = JSON.parse(readFileSync(resolve(ROOT, 'src/content/petals.json'), 'utf8'));

const boardsOf = (rung) => [rung.first, rung.small, ...rung.boards];
const runsOf = (board) => bruteRuns(board, startPresent(board));

test('사다리는 여섯 단계이고 맨 위는 직접 만들기다. 판은 모두 규격에 맞고, 같은 번호는 늘 같은 판이다', () => {
  assert.deepEqual(LADDER.map((rung) => rung.mode), ['flower', 'copy', 'circle', 'line', 'uneven', 'make']);
  assert.deepEqual(LADDER.map((rung) => rung.tag), ['basic', 'basic', 'applied', 'applied', 'challenge', 'challenge']);
  assert.equal(TOP_LEVEL, 5);
  assert.equal(MAKE_LEVEL, 6);
  assert.throws(() => rungOf(9));
  assert.throws(() => generateBoard(6, 1));
  for (const rung of LADDER.filter((item) => item.boards)) {
    for (const board of boardsOf(rung)) assert.equal(checkBoard(board), null, JSON.stringify(board));
    for (let seed = 1; seed <= rung.boards.length + 2; seed++) {
      assert.deepEqual(generateBoard(rung.level, seed), generateBoard(rung.level, seed));
      const next = nextSeed(rung.level, seed);
      assert.notDeepEqual(generateBoard(rung.level, next).board, generateBoard(rung.level, seed).board);
    }
    assert.deepEqual(generateBoard(rung.level, 1).board, rung.first);
    assert.deepEqual(generateBoard(rung.level, 5, { small: true }).board, rung.small);
  }
  assert.ok(simpleTeacher(1));
  assert.ok(!simpleTeacher(2) && !simpleTeacher(MAKE_LEVEL));
  assert.deepEqual(splitRing([3, 5]), { shape: 'ring', n: 10, gone: [0, 4], first: null });
});

test('1단계 작은 꽃: 판이 차례를 정한다. 맨 처음 판은 떨어진 꽃잎 석 장이라 먼저 뜯는 아이가 어떻게 해도 마지막 꽃잎을 뜯는다', () => {
  const rung = rungOf(1);
  for (const board of boardsOf(rung)) {
    assert.equal(board.shape, 'ring');
    assert.ok(board.first === 'kid' || board.first === 'teacher');
    assert.ok(petalCount(board) >= 3 && petalCount(board) <= 7);
  }
  assert.ok(rung.boards.some((board) => board.first === 'kid') && rung.boards.some((board) => board.first === 'teacher'));
  const first = rung.first;
  assert.deepEqual(runsOf(first), [1, 1, 1]);
  assert.equal(first.first, 'kid');
  // 모든 수의 차례를 끝까지 따라가 본다
  const ends = [];
  const walk = (trail) => {
    const now = replay(first, trail, 'kid');
    if (now.over) {
      ends.push(now.winner);
      return;
    }
    for (const take of movesOf(first, now.present)) walk([...trail, take]);
  };
  walk([]);
  assert.equal(ends.length, 6);
  assert.ok(ends.every((winner) => winner === 'kid'));
});

test('2단계 똑같은 두 줄: 빈 자리로 나뉜 길이가 같은 두 줄이고 선생님이 먼저 뜯는다. 둘 다 잘 두면 아이가 이긴다', () => {
  const rung = rungOf(2);
  for (const board of boardsOf(rung)) {
    const runs = runsOf(board);
    assert.equal(runs.length, 2);
    assert.equal(runs[0], runs[1]);
    assert.ok(twinRows(board, startPresent(board)));
    assert.equal(board.first, 'teacher');
    assert.equal(bruteFirstWins(board), false);
  }
  assert.ok(boardsOf(rung).some((board) => board.shape === 'line') && boardsOf(rung).some((board) => board.shape === 'ring'));
});

test('3단계 둥근 꽃은 늘 나중에, 4단계 줄기는 늘 먼저 뜯는 쪽이 이긴다. 뜯기 전에 고른다', () => {
  for (const board of boardsOf(rungOf(3))) {
    assert.equal(board.shape, 'ring');
    assert.deepEqual(board.gone, []);
    assert.equal(board.first, null);
    assert.equal(bruteFirstWins(board), false);
  }
  for (const board of boardsOf(rungOf(4))) {
    assert.equal(board.shape, 'line');
    assert.deepEqual(board.gone, []);
    assert.equal(board.first, null);
    assert.equal(bruteFirstWins(board), true);
  }
  assert.ok(Math.max(...boardsOf(rungOf(3)).map((board) => board.n)) === LIMITS.ring.max);
  assert.ok(Math.max(...boardsOf(rungOf(4)).map((board) => board.n)) === LIMITS.line.max);
});

test('5단계 길이가 다른 줄: 줄이 둘 이상이고 길이가 모두 같지는 않다. 먼저 뜯는 쪽이 이기는 판과 나중 쪽이 이기는 판이 섞여 있다', () => {
  const rung = rungOf(5);
  const winners = boardsOf(rung).map((board) => {
    const runs = runsOf(board);
    assert.ok(runs.length >= 2);
    assert.ok(new Set(runs).size > 1, JSON.stringify(runs));
    assert.equal(board.first, null);
    return bruteFirstWins(board) ? 'first' : 'second';
  });
  const second = winners.filter((winner) => winner === 'second').length;
  assert.ok(second >= 3 && second <= winners.length - 3, winners.join());
  // 첫 판(2장과 3장)은 3장 줄의 끝 한 장을 뜯어 똑같은 두 줄을 만들면 이긴다
  assert.deepEqual(runsOf(rung.first), [2, 3]);
  assert.equal(bruteFirstWins(rung.first), true);
});

test('더 작은 판: 같은 단계, 같은 꼴이고 꽃잎이 더 적다. 고르는 판이면 작은 판도 고른다. 직접 만든 판은 빈 자리 없는 작은 판이다', () => {
  for (const rung of LADDER.filter((item) => item.boards)) {
    for (const board of boardsOf(rung)) {
      for (const small of smallBoards({ mode: rung.mode, board })) {
        assert.ok(petalCount(small) < petalCount(board));
        assert.equal(small.shape, board.shape);
        assert.equal(small.first === null, board.first === null);
        assert.equal(checkBoard(small), null);
      }
    }
  }
  assert.deepEqual(smallBoards({ mode: 'copy', board: splitRing([3, 3], 'teacher') }).map(runsOf), [[2, 2], [1, 1]]);
  const made = smallBoards({ mode: 'made', board: { shape: 'line', n: 9, gone: [4], first: null } });
  assert.ok(made.length > 0 && made.every((board) => board.shape === 'line' && board.gone.length === 0 && board.n < 8));
  assert.equal(smallerPetals({ mode: 'flower', board: rungOf(1).first }), null);
  assert.ok(smallerPetals({ mode: 'circle', board: rungOf(3).boards[0] }));
});

test('직접 만들기: madeAnswer는 둘 다 잘 두면 누가 이기는지와 이기는 첫 수 하나를 말하고, 그 수는 탐색으로도 이기는 수다. 대본에 모든 말이 있다', () => {
  const said = new Set();
  const check = (board) => {
    const answer = madeAnswer(board);
    for (const [key, values] of answer.parts) {
      said.add(key);
      assert.ok(typeof T.make[key] === 'string', key);
      assert.ok(fill(T.make[key], values).length > 0);
    }
    if (!answer.ok) return;
    const wins = bruteFirstWins(board);
    assert.equal(answer.winner, wins ? 'first' : 'second');
    if (!wins) {
      assert.equal(answer.move, null);
      return;
    }
    const present = startPresent(board);
    const after = present.filter((at) => !answer.move.includes(at));
    assert.ok(replay(board, [answer.move], 'kid').ok);
    assert.ok(after.length === 0 || !bruteFirstWins(board, after), JSON.stringify([board, answer.move]));
    assert.deepEqual(oneWinningMove(board), answer.move);
  };
  for (const shape of ['ring', 'line']) {
    for (let n = LIMITS[shape].min; n <= Math.min(LIMITS[shape].max, 8); n++) {
      for (let mask = 0; mask < 1 << n; mask++) {
        const gone = Array.from({ length: n }, (_, at) => at).filter((at) => (mask >> at) & 1);
        check({ shape, n, gone, first: null });
      }
    }
  }
  for (let n = 9; n <= LIMITS.ring.max; n++) check({ shape: 'ring', n, gone: [], first: null });
  check({ shape: 'line', n: 9, gone: [], first: null });
  assert.deepEqual([...said].sort(), ['after-none', 'after-rows', 'after-twin', 'count', 'count-ring', 'empty', 'first-only', 'first-wins', 'move-one', 'move-two', 'only-one', 'only-two', 'second-wins', 'twin-now'].sort());
  assert.deepEqual(madeAnswer({ shape: 'ring', n: 2, gone: [], first: null }).parts, [['not-yet', {}]]);
  // 줄기 8장: 이기는 첫 수는 한가운데 두 장 하나뿐이다
  assert.deepEqual(madeAnswer({ shape: 'line', n: 8, gone: [], first: null }).parts.slice(1, 3), [['first-only', {}], ['only-two', {}]]);
  // 줄기 7장: 한가운데 한 장을 뜯어 세 장짜리 똑같은 줄 두 개를 남긴다
  assert.deepEqual(madeAnswer({ shape: 'line', n: 7, gone: [], first: null }), {
    ok: true,
    parts: [['count', { n: 7, k: 1 }], ['first-wins', { n: 3 }], ['move-one', {}], ['after-twin', { n: 3 }]],
    move: [3],
    winner: 'first',
  });
});
