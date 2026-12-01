// 한 줄 세우기의 풀이 프로그램을 다른 방법(모든 차례를 늘어놓기, tests/helpers/brute-lineup.js)과 견준다.
// 늘 된다는 것: 팀이 여섯까지인 모든 결과(2^15 = 32,768가지)와 아무렇게나 만든 일곱·여덟 팀 판에서 하나씩 끼워 넣은 줄이 바르다.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  allLines,
  backwardCount,
  beats,
  checkBoard,
  countLines,
  cycleCount,
  extremesOf,
  firstTeams,
  insertSpots,
  insertionLine,
  insertionSpot,
  lineOk,
  marksOf,
  pairAt,
  solve,
  subBoard,
  versusOf,
  winsOf,
} from '../src/core/lineup.js';
import { createRng, randInt } from '../src/core/rng.js';
import { bruteLines, bruteMatrix, bruteOk, brutePerms, bruteTournaments } from './helpers/brute-lineup.js';

const faces = (n) => Array.from({ length: n }, (_, at) => at);
const boardOf = (n, edges, kind = 'build', start = []) => ({ kind, n, edges, faces: faces(n), start });
function randomEdges(rng, n) {
  let edges = '';
  for (let at = 0; at < (n * (n - 1)) / 2; at++) edges += rng() < 0.5 ? '1' : '0';
  return edges;
}

test('판의 규격: 종류, 팀의 수, 결과, 동물, 이미 선 줄', () => {
  assert.equal(checkBoard(boardOf(3, '101')), null);
  assert.notEqual(checkBoard(boardOf(2, '1')), null);
  assert.notEqual(checkBoard(boardOf(9, '1'.repeat(36))), null);
  assert.notEqual(checkBoard(boardOf(3, '10')), null);
  assert.notEqual(checkBoard(boardOf(3, '1a1')), null);
  assert.notEqual(checkBoard({ ...boardOf(3, '101'), faces: [0, 0, 1] }), null);
  assert.notEqual(checkBoard({ ...boardOf(3, '101'), faces: [0, 1, 8] }), null);
  assert.notEqual(checkBoard({ ...boardOf(3, '101'), kind: 'other' }), null);
  // 끼워 넣기 판의 이미 선 줄은 바르고, 모든 팀보다 짧다
  assert.equal(checkBoard(boardOf(3, '111', 'insert', [0, 1])), null);
  assert.notEqual(checkBoard(boardOf(3, '111', 'insert', [1, 0])), null);
  assert.notEqual(checkBoard(boardOf(3, '111', 'insert', [0, 1, 2])), null);
  assert.notEqual(checkBoard(boardOf(3, '111', 'build', [0, 1])), null);
});

test('결과 글의 차례와 누가 이겼는지가 다른 방법(행렬)과 같다', () => {
  const rng = createRng(11);
  for (let round = 0; round < 40; round++) {
    const n = randInt(rng, 3, 8);
    const board = boardOf(n, randomEdges(rng, n));
    const win = bruteMatrix(n, board.edges);
    for (let a = 0; a < n; a++) {
      assert.equal(beats(board, a, a), false);
      for (let b = 0; b < n; b++) if (a !== b) assert.equal(beats(board, a, b), win[a][b]);
    }
    assert.deepEqual(winsOf(board), win.map((row) => row.filter(Boolean).length));
  }
  assert.equal(pairAt(4, 0, 1), 0);
  assert.equal(pairAt(4, 0, 3), 2);
  assert.equal(pairAt(4, 1, 2), 3);
  assert.equal(pairAt(4, 2, 3), 5);
});

test('팀이 다섯까지인 모든 결과: 바른 줄의 수와 바른 줄 모두가 모든 차례를 늘어놓은 것과 같다', () => {
  for (const n of [3, 4, 5]) {
    for (const edges of bruteTournaments(n)) {
      const board = boardOf(n, edges);
      const brute = bruteLines(n, edges);
      assert.equal(countLines(board), brute.length, edges);
      assert.deepEqual(allLines(board), brute, edges);
      assert.deepEqual(firstTeams(board), [...new Set(brute.map((line) => line[0]))].sort((a, b) => a - b), edges);
    }
  }
});

test('맨 앞에 설 수 있는 팀은 화살표를 따라 다른 모든 팀에 갈 수 있는 팀이다(팀이 다섯까지인 모든 결과)', () => {
  for (const n of [3, 4, 5]) {
    for (const edges of bruteTournaments(n)) {
      const win = bruteMatrix(n, edges);
      const reachAll = faces(n).filter((start) => {
        const seen = new Set([start]);
        const queue = [start];
        while (queue.length > 0) {
          const at = queue.shift();
          for (let next = 0; next < n; next++) if (win[at][next] && !seen.has(next)) seen.add(next) && queue.push(next);
        }
        return seen.size === n;
      });
      assert.deepEqual(firstTeams(boardOf(n, edges)), reachAll, edges);
    }
  }
});

test('늘 된다: 팀이 여섯까지인 모든 결과에서 하나씩 끼워 넣은 줄이 바르고, 바른 줄의 수는 늘 홀수다', () => {
  for (const n of [3, 4, 5, 6]) {
    let count = 0;
    for (const edges of bruteTournaments(n)) {
      const board = boardOf(n, edges);
      const line = insertionLine(board);
      const win = bruteMatrix(n, edges);
      assert.deepEqual([...line].sort((a, b) => a - b), faces(n), edges);
      assert.ok(bruteOk(win, line), edges);
      assert.ok(countLines(board) % 2 === 1, edges);
      count += 1;
    }
    assert.equal(count, 2 ** ((n * (n - 1)) / 2));
  }
});

test('여섯 팀은 아무렇게나 고른 결과에서, 일곱·여덟 팀은 아무렇게나 만든 판에서도 풀이 프로그램이 다른 방법과 같다', () => {
  const rng = createRng(2026);
  const six = bruteTournaments(6);
  for (let round = 0; round < 60; round++) {
    const edges = six[randInt(rng, 0, six.length - 1)];
    const board = boardOf(6, edges);
    const brute = bruteLines(6, edges);
    assert.equal(countLines(board), brute.length, edges);
    assert.deepEqual(allLines(board), brute, edges);
  }
  for (let round = 0; round < 12; round++) {
    const board = boardOf(7, randomEdges(rng, 7));
    const brute = bruteLines(7, board.edges);
    assert.equal(countLines(board), brute.length, board.edges);
    assert.deepEqual(allLines(board), brute, board.edges);
    assert.ok(lineOk(board, insertionLine(board)));
  }
  for (let round = 0; round < 40; round++) {
    const board = boardOf(8, randomEdges(rng, 8));
    const lines = allLines(board);
    const win = bruteMatrix(8, board.edges);
    assert.equal(countLines(board), lines.length, board.edges);
    assert.ok(lines.every((line) => bruteOk(win, line)));
    assert.ok(bruteOk(win, insertionLine(board)));
    assert.ok(lines.length % 2 === 1);
  }
});

test('끼울 자리, 하나씩 끼워 넣기가 고르는 자리, 끼워 넣기 자리 보기가 다른 방법과 같다', () => {
  const rng = createRng(7);
  for (let round = 0; round < 300; round++) {
    const n = randInt(rng, 3, 8);
    const board = boardOf(n, randomEdges(rng, n));
    const win = bruteMatrix(n, board.edges);
    const team = randInt(rng, 0, n - 1);
    const others = faces(n).filter((other) => other !== team);
    // 바른 줄(나머지 팀들)에 끼울 자리: 넣은 뒤의 줄이 바른 자리. 바른 줄이면 늘 하나 이상 있다
    const line = insertionLine(subBoard(board, others)).map((at) => others[at]);
    const brute = Array.from({ length: line.length + 1 }, (_, at) => at).filter((at) => bruteOk(win, [...line.slice(0, at), team, ...line.slice(at)]));
    assert.deepEqual(insertSpots(board, line, team), brute);
    assert.ok(brute.length >= 1);
    assert.ok(brute.includes(insertionSpot(board, line, team)));
    assert.deepEqual(versusOf(board, line, team), line.map((other) => win[other][team]));
    // 맨 앞 팀이 새 팀을 이기고 맨 뒤 팀이 새 팀에게 지면 가운데에 "이김" 바로 뒤 "짐"인 곳이 있다
    const versus = versusOf(board, line, team);
    if (versus[0] && !versus.at(-1)) assert.ok(versus.some((fact, at) => fact && versus[at + 1] === false));
  }
});

test('이웃의 체크 표시, 거꾸로인 곳, 바른 줄', () => {
  const board = boardOf(3, '101');
  assert.deepEqual(marksOf(board, [0, 1, 2]), [true, true]);
  assert.deepEqual(marksOf(board, [1, 0, 2]), [false, false]);
  assert.equal(backwardCount(board, [1, 0, 2]), 2);
  assert.equal(lineOk(board, [0, 1, 2]), true);
  assert.equal(lineOk(board, [0, 1]), false);
  assert.equal(lineOk(board, [0, 1, 1]), false);
  assert.equal(cycleCount(board), 1);
  assert.deepEqual(extremesOf(board), { top: 0, bottom: 0 });
  assert.deepEqual(extremesOf(boardOf(3, '111')), { top: 1, bottom: 1 });
  assert.equal(cycleCount(boardOf(3, '111')), 0);
});

test('풀이: 끼워 넣기 판은 이미 선 팀의 차례를 지키는 바른 줄을 센다', () => {
  const rng = createRng(31);
  for (let round = 0; round < 40; round++) {
    const n = randInt(rng, 4, 7);
    const draft = boardOf(n, randomEdges(rng, n));
    const fresh = randInt(rng, 0, n - 1);
    const rest = faces(n).filter((team) => team !== fresh);
    const start = insertionLine(subBoard(draft, rest)).map((at) => rest[at]);
    const board = { ...draft, kind: 'insert', start };
    assert.equal(checkBoard(board), null);
    const solved = solve(board);
    assert.equal(solved.count, bruteLines(n, board.edges, start).length);
    assert.equal(solved.count, insertSpots(board, start, fresh).length);
    assert.ok(lineOk(board, solved.line));
    assert.deepEqual(solved.line.filter((team) => team !== fresh), start);
  }
  const plain = solve(boardOf(4, '110101'));
  assert.equal(plain.possible, true);
  assert.equal(plain.count, bruteLines(4, '110101').length);
});

test('이긴 수가 많은 팀부터 세우기: 다섯 팀까지는 늘 그런 바른 줄이 있고, 여섯 팀에는 없는 판이 있다', () => {
  const ordered = (n, edges) => {
    const win = bruteMatrix(n, edges);
    const wins = win.map((row) => row.filter(Boolean).length);
    return brutePerms(n).filter((perm) => perm.every((team, at) => at === 0 || wins[perm[at - 1]] >= wins[team]) && bruteOk(win, perm));
  };
  for (const n of [3, 4, 5]) for (const edges of bruteTournaments(n)) assert.ok(ordered(n, edges).length > 0, edges);
  assert.equal(ordered(6, '000010000010011').length, 0);
});
