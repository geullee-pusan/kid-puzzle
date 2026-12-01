// 한 줄 세우기의 사다리: 단계마다 판의 꼴, 첫 판, 같은 번호는 같은 판, 더 작은 판. 판의 수는 다른 방법(모든 차례)으로 다시 센다.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { INSERT_SPOTS, LADDER, MAKE_FIRST, MAKE_LEVEL, MAKE_MAX, MAKE_MIN, SPECS, TOP_LEVEL, blankEdges, generateBoard, madeBoard, nextSeed, rungOf, smallBoards } from '../src/core/lineup-ladder.js';
import { checkBoard, countLines, cycleCount, extremesOf, firstTeams, insertSpots, sameBoard, solve } from '../src/core/lineup.js';
import { SMALLER } from '../src/core/smaller.js';
import { bruteLines, bruteMatrix } from './helpers/brute-lineup.js';

const SEEDS = 40;
const freshOf = (board) => Array.from({ length: board.n }, (_, team) => team).filter((team) => !board.start.includes(team));
/** 모든 팀을 이긴 팀도 모든 팀에게 진 팀도 없는가(행렬로 다시 본다) */
function noExtremesBrute(board) {
  const win = bruteMatrix(board.n, board.edges);
  const wins = win.map((row) => row.filter(Boolean).length);
  return !wins.includes(0) && !wins.includes(board.n - 1);
}

test('사다리는 다섯 단계와 직접 만들기다', () => {
  assert.deepEqual(
    LADDER.map((rung) => [rung.level, rung.tag, rung.mode]),
    [
      [1, 'basic', 'small'],
      [2, 'basic', 'cycle'],
      [3, 'applied', 'insert'],
      [4, 'applied', 'big'],
      [5, 'challenge', 'count'],
      [6, 'challenge', 'make'],
    ],
  );
  assert.equal(TOP_LEVEL, 5);
  assert.equal(MAKE_LEVEL, 6);
  assert.throws(() => rungOf(9));
  assert.throws(() => generateBoard(6, 1));
  assert.throws(() => generateBoard(1, 0));
});

test('단계마다의 판: 팀의 수, 판의 종류, 조건. 바른 줄의 수는 모든 차례를 늘어놓아 다시 센다', () => {
  for (const rung of LADDER.filter((item) => item.mode !== 'make')) {
    const spec = SPECS[rung.mode];
    for (let seed = 1; seed <= SEEDS; seed++) {
      const { board } = generateBoard(rung.level, seed);
      assert.equal(checkBoard(board), null, `${rung.mode} ${seed}`);
      assert.ok(board.n >= spec.teams[0] && board.n <= spec.teams[1], `${rung.mode} ${seed}`);
      assert.equal(board.kind, rung.mode === 'insert' ? 'insert' : rung.mode === 'count' ? 'count' : 'build');
      const brute = bruteLines(board.n, board.edges, board.start);
      const solved = solve(board);
      assert.equal(solved.possible, true);
      assert.equal(solved.count, brute.length, `${rung.mode} ${seed}`);
      assert.ok(brute.some((line) => line.join() === solved.line.join()));
      if (rung.mode === 'cycle' || rung.mode === 'big') assert.ok(noExtremesBrute(board), `${rung.mode} ${seed}`);
      if (rung.mode === 'big') assert.ok(cycleCount(board) >= 4);
      if (rung.mode === 'count') assert.ok(brute.length >= spec.count[0] && brute.length <= spec.count[1], `${seed}: ${brute.length}`);
      if (rung.mode === 'insert') {
        // 새 팀은 하나이고 맨 앞에도 맨 뒤에도 설 수 없다. 설 수 있는 자리는 한두 곳
        const fresh = freshOf(board);
        assert.equal(fresh.length, 1);
        const spots = insertSpots(board, board.start, fresh[0]);
        assert.equal(spots.length, brute.length);
        assert.ok(spots.length >= 1 && spots.length <= INSERT_SPOTS);
        assert.ok(!spots.includes(0) && !spots.includes(board.start.length));
        assert.ok(brute.every((line) => line[0] !== fresh[0] && line.at(-1) !== fresh[0]));
      }
    }
  }
});

test('첫 판: 바른 줄이 하나뿐인 세 팀, 어느 팀이든 맨 앞에 설 수 있는 다섯 팀, 자리가 한 곳인 여섯 팀, 여섯 팀, 바른 줄이 세 가지인 네 팀', () => {
  const first = (level) => generateBoard(level, 1).board;
  assert.equal(first(1).n, 3);
  assert.equal(bruteLines(3, first(1).edges).length, 1);
  const cycle = first(2);
  assert.equal(cycle.n, 5);
  assert.equal(new Set(bruteLines(5, cycle.edges).map((line) => line[0])).size, 5);
  const insert = first(3);
  assert.equal(insert.n, 6);
  assert.equal(bruteLines(6, insert.edges, insert.start).length, 1);
  assert.equal(first(4).n, 6);
  const count = first(5);
  assert.equal(count.n, 4);
  assert.equal(bruteLines(4, count.edges).length, 3);
  // 맨 앞은 늘 같은 팀(그 팀이 모두 이겼다)
  assert.deepEqual(firstTeams(count).length, 1);
  assert.deepEqual(extremesOf(count).top, 1);
});

test('같은 번호는 늘 같은 판이고, 다음 번호는 방금 한 판과 다른 판이다. 작은 판은 바른 줄이 세 가지인 세 팀이다', () => {
  for (const rung of LADDER.filter((item) => item.mode !== 'make')) {
    for (const seed of [1, 2, 7]) {
      const a = generateBoard(rung.level, seed).board;
      const b = generateBoard(rung.level, seed).board;
      assert.deepEqual(a, b);
      const next = nextSeed(rung.level, seed);
      assert.ok(next > seed);
      assert.ok(!sameBoard(generateBoard(rung.level, next).board, a));
    }
  }
  for (const seed of [1, 2, 3]) {
    const made = generateBoard(1, seed, { small: true });
    assert.equal(made.small, true);
    assert.equal(made.board.n, 3);
    assert.equal(bruteLines(3, made.board.edges).length, 3);
  }
  assert.equal(generateBoard(2, 1, { small: true }).small, false);
  assert.equal(nextSeed(MAKE_LEVEL, 4), 5);
});

test('더 작은 판: 같은 종류이고 팀이 적다. 끼워 넣기 판은 네 팀이고 새 팀은 가운데에만 선다. 세 팀 판은 더 작은 판이 없다', () => {
  for (const rung of LADDER.filter((item) => item.mode !== 'make')) {
    for (let seed = 1; seed <= 12; seed++) {
      const { board } = generateBoard(rung.level, seed);
      const { yes, no } = smallBoards({ mode: rung.mode, board });
      assert.deepEqual(no, []);
      if (board.n === 3) {
        assert.deepEqual(yes, []);
        assert.equal(SMALLER.lineup({ mode: rung.mode, board }), null);
        continue;
      }
      assert.ok(yes.length >= 1 && yes.length <= 2, `${rung.mode} ${seed}`);
      for (const item of yes) {
        assert.equal(checkBoard(item), null);
        assert.equal(item.kind, board.kind);
        assert.ok(item.n < board.n && item.n >= 3);
        assert.ok(bruteLines(item.n, item.edges, item.start).length >= 1);
        if (board.kind === 'count') assert.equal(item.n, board.n - 1);
        if (board.kind === 'insert') {
          assert.equal(item.n, 4);
          const fresh = freshOf(item);
          const spots = insertSpots(item, item.start, fresh[0]);
          assert.ok(spots.length >= 1 && !spots.includes(0) && !spots.includes(item.start.length));
        }
      }
      assert.ok(!(yes.length === 2 && sameBoard(yes[0], yes[1])));
      assert.deepEqual(SMALLER.lineup({ mode: rung.mode, board }, 0), { board: yes[0] });
      assert.deepEqual(SMALLER.lineup({ mode: rung.mode, board }, 1), { board: yes[1 % yes.length] });
    }
  }
  // 모두 이긴 팀이 없는 판에서 세 팀만 남기면 서로 돌아가며 이긴 세 팀이다
  const { yes } = smallBoards({ mode: 'cycle', board: generateBoard(2, 1).board });
  for (const item of yes) assert.equal(countLines(item), 3);
});

test('직접 만들기: 팀은 3~7, 처음 판은 앞 팀이 뒤의 팀을 모두 이긴 결과(바른 줄 하나)', () => {
  assert.deepEqual([MAKE_MIN, MAKE_MAX, MAKE_FIRST], [3, 7, 4]);
  for (let n = MAKE_MIN; n <= MAKE_MAX; n++) {
    const board = madeBoard(n, blankEdges(n));
    assert.equal(checkBoard(board), null);
    assert.equal(board.kind, 'build');
    assert.equal(countLines(board), 1);
    assert.deepEqual(solve(board).line, Array.from({ length: n }, (_, at) => at));
  }
});
