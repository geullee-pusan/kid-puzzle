// 문지기와 문의 풀이 프로그램을 다른 방법(문마다 모든 수로 나누어 보기, tests/helpers/brute-doors.js)과 견준다.
// 문 2~100개와 걷는 문지기(모두, 몇 번까지, 홀수 번, 짝수 번)의 모든 판에서 문마다 만진 횟수와 열린 문이 같다.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  checkBoard,
  countsOf,
  keepersOf,
  openDoors,
  pairsOf,
  replayFound,
  replayMarks,
  replayWalk,
  solve,
  stopsOf,
  stopsUntil,
  tapFact,
  touchersOf,
} from '../src/core/doors.js';
import { createRng, randInt } from '../src/core/rng.js';
import { bruteBoard, bruteOpen, bruteSquare, bruteTouchers } from './helpers/brute-doors.js';

/** 문 n개에서 걷는 문지기의 꼴(몇 번까지는 1~6번, 절반, 끝까지) */
function allKeeps(n) {
  const boards = [bruteBoard(n, 'all'), bruteBoard(n, 'odd'), bruteBoard(n, 'even')];
  for (const upto of new Set([1, 2, 3, 4, 5, 6, Math.ceil(n / 2), n])) if (upto <= n) boards.push(bruteBoard(n, 'upto', upto));
  return boards;
}

test('판의 규격: 종류, 문의 수, 걷는 문지기, 고른 문, 짐작', () => {
  assert.equal(checkBoard(bruteBoard(10)), null);
  assert.equal(checkBoard(bruteBoard(100)), null);
  assert.equal(checkBoard({ ...bruteBoard(30), kind: 'walk', guess: true }), null);
  assert.equal(checkBoard(bruteBoard(12, 'all', 0, 'who')), null);
  assert.notEqual(checkBoard(bruteBoard(1)), null);
  assert.notEqual(checkBoard(bruteBoard(101)), null);
  assert.notEqual(checkBoard({ ...bruteBoard(10), kind: 'other' }), null);
  assert.notEqual(checkBoard({ ...bruteBoard(10), keep: 'some' }), null);
  assert.notEqual(checkBoard({ ...bruteBoard(10), keep: 'upto', upto: 0 }), null);
  assert.notEqual(checkBoard({ ...bruteBoard(10), keep: 'upto', upto: 11 }), null);
  assert.notEqual(checkBoard({ ...bruteBoard(10), upto: 3 }), null);
  assert.notEqual(checkBoard({ ...bruteBoard(10), guess: true }), null);
  assert.notEqual(checkBoard({ ...bruteBoard(10), door: 4 }), null);
  assert.notEqual(checkBoard({ ...bruteBoard(12, 'all', 0, 'who'), door: 6 }), null);
  // 문 하나하나를 누르는 판(문지기 되어 보기, 가린 판)은 서른 개까지, 가린 판은 모든 문지기가 걷는다
  assert.notEqual(checkBoard({ ...bruteBoard(31), kind: 'walk' }), null);
  assert.notEqual(checkBoard({ ...bruteBoard(20, 'odd'), kind: 'odd' }), null);
});

test('문 2~100개, 걷는 문지기의 여러 꼴: 문마다 만진 횟수, 만지는 문지기, 열린 문이 나누어 보는 방법과 같다', () => {
  for (let n = 2; n <= 100; n++) {
    for (const board of allKeeps(n)) {
      const counts = countsOf(board);
      for (let door = 1; door <= n; door++) {
        const brute = bruteTouchers(board, door);
        assert.deepEqual(touchersOf(board, door), brute, `${n} ${board.keep} ${board.upto} ${door}`);
        assert.equal(counts[door], brute.length);
      }
      const open = openDoors(board);
      assert.deepEqual(open, bruteOpen(board));
      assert.deepEqual(solve(board).open, open);
      assert.equal(solve(board).count, open.length);
      // 어느 판에서나 열린 문이 하나는 있다(1번 문이나 2번 문은 문지기 하나만 만진다)
      assert.ok(open.length >= 1);
    }
  }
});

test('모든 문지기가 걸으면 열린 문은 같은 수를 두 번 곱한 번호의 문이다. 문 n개면 그 수는 n 안에 있는 그런 수의 개수다', () => {
  for (let n = 2; n <= 100; n++) {
    const open = openDoors(bruteBoard(n));
    const squares = Array.from({ length: n }, (_, at) => at + 1).filter(bruteSquare);
    assert.deepEqual(open, squares, String(n));
  }
  assert.deepEqual(openDoors(bruteBoard(10)), [1, 4, 9]);
  assert.deepEqual(openDoors(bruteBoard(30)), [1, 4, 9, 16, 25]);
  assert.equal(openDoors(bruteBoard(100)).length, 10);
});

test('걷는 문지기를 바꾼 판: 홀수 번만이면 그런 수와 그 두 배, 짝수 번만이면 그 두 배, 1번과 2번만이면 홀수 번째 문이 열린다', () => {
  for (let n = 2; n <= 100; n++) {
    const numbers = Array.from({ length: n }, (_, at) => at + 1);
    const twice = (door) => door % 2 === 0 && bruteSquare(door / 2);
    assert.deepEqual(openDoors(bruteBoard(n, 'odd')), numbers.filter((door) => bruteSquare(door) || twice(door)), `odd ${n}`);
    assert.deepEqual(openDoors(bruteBoard(n, 'even')), numbers.filter(twice), `even ${n}`);
    if (n >= 2) assert.deepEqual(openDoors(bruteBoard(n, 'upto', 2)), numbers.filter((door) => door % 2 === 1), `upto2 ${n}`);
    assert.deepEqual(openDoors(bruteBoard(n, 'upto', 1)), numbers, `upto1 ${n}`);
  }
});

test('짝 지어 보기: 짝을 곱하면 문 번호이고, 짝이 없는 문지기는 같은 수를 두 번 곱한 번호의 문에만 하나 있다', () => {
  for (let door = 1; door <= 100; door++) {
    const touchers = bruteTouchers(bruteBoard(Math.max(door, 2)), door);
    const { pairs, alone, waiting } = pairsOf(door, touchers);
    assert.deepEqual(waiting, []);
    for (const [a, b] of pairs) {
      assert.ok(a < b);
      assert.equal(a * b, door);
    }
    const listed = [...pairs.flat(), ...(alone === null ? [] : [alone])].sort((x, y) => x - y);
    assert.deepEqual(listed, touchers);
    assert.equal(alone !== null, bruteSquare(door), String(door));
    if (alone !== null) assert.equal(alone * alone, door);
    assert.equal(touchers.length % 2 === 1, bruteSquare(door));
  }
  // 일부만 있으면 짝이 없는 쪽을 따로 적는다
  assert.deepEqual(pairsOf(12, [1, 2, 3]), { pairs: [], alone: null, waiting: [[1, 12], [2, 6], [3, 4]] });
  assert.deepEqual(pairsOf(16, [2, 4, 8]), { pairs: [[2, 8]], alone: 4, waiting: [] });
});

test('문지기가 만지는 문: k, 2k, 3k, …', () => {
  assert.deepEqual(stopsOf(3, 10), [3, 6, 9]);
  assert.deepEqual(stopsOf(7, 10), [7]);
  assert.deepEqual(stopsUntil(5, 12), [5, 10, 15]);
  assert.deepEqual(stopsUntil(4, 12), [4, 8, 12]);
  assert.deepEqual(keepersOf(bruteBoard(10, 'even')), [2, 4, 6, 8, 10]);
  assert.deepEqual(keepersOf(bruteBoard(10, 'upto', 3)), [1, 2, 3]);
});

/** 걷는 판에서 아무렇게나 한 일(맞는 일만) */
function randomWalk(rng, board) {
  const trail = [];
  if (board.guess) {
    for (let at = randInt(rng, 0, 4); at > 0; at--) trail.push({ mark: randInt(rng, 1, board.n) });
    trail.push('start');
  }
  for (let guard = 0; guard < 2000; guard++) {
    const state = replayWalk(board, trail);
    assert.ok(state.ok);
    if (state.phase === 'done') return trail;
    const roll = rng();
    if (roll < 0.08) trail.push('walk');
    else if (roll < 0.1) trail.push('all');
    else {
      const left = stopsOf(state.keeper, board.n).filter((door) => !state.tapped.includes(door));
      trail.push({ tap: left[randInt(rng, 0, left.length - 1)] });
    }
  }
  throw new Error('끝나지 않았어요');
}

test('문지기 되어 보기: 아무렇게나 누르고 보내도, 지금까지 지나간 문지기와 누른 문만큼 만진 횟수가 나누어 보는 방법과 같고, 끝나면 열린 문이 같다', () => {
  const rng = createRng(70);
  for (let round = 0; round < 60; round++) {
    const n = randInt(rng, 2, 30);
    const keep = ['all', 'odd', 'even', 'upto'][randInt(rng, 0, 3)];
    const board = { ...bruteBoard(n, keep, randInt(rng, 1, n)), kind: 'walk', guess: rng() < 0.5 };
    assert.equal(checkBoard(board), null);
    const trail = randomWalk(rng, board);
    for (let cut = 0; cut <= trail.length; cut++) {
      const state = replayWalk(board, trail.slice(0, cut));
      if (state.phase !== 'walk') continue;
      // 앞의 문지기는 모두 지나갔고, 지금 문지기는 누른 문만 만졌다
      const passed = keepersOf(board).slice(0, state.at);
      for (let door = 1; door <= n; door++) {
        const brute = bruteTouchers(board, door).filter((k) => passed.includes(k)).length + (state.tapped.includes(door) ? 1 : 0);
        assert.equal(state.counts[door], brute);
      }
    }
    const end = replayWalk(board, trail);
    assert.equal(end.phase, 'done');
    assert.deepEqual(end.counts.slice(1).flatMap((value, at) => (value % 2 === 1 ? [at + 1] : [])), bruteOpen(board));
  }
});

test('문지기 되어 보기: 지금 문지기가 만지지 않는 문과 이미 만진 문은 받지 않는다. 짐작하는 판은 깃발을 꽂았다 뺀다', () => {
  const board = { ...bruteBoard(10), kind: 'walk' };
  let state = replayWalk(board, ['walk']);
  assert.equal(state.keeper, 2);
  assert.equal(tapFact(board, state, 3), 'other');
  assert.equal(tapFact(board, state, 4), null);
  state = replayWalk(board, ['walk', { tap: 4 }]);
  assert.equal(tapFact(board, state, 4), 'again');
  assert.equal(replayWalk(board, ['walk', { tap: 3 }]).ok, false);
  assert.equal(replayWalk(board, ['walk', { tap: 4 }, { tap: 4 }]).ok, false);
  assert.equal(replayWalk(board, [{ mark: 3 }]).ok, false);
  // 마지막 문을 누르면 다음 문지기 차례다
  assert.equal(replayWalk(board, ['walk', 'walk', { tap: 3 }, { tap: 6 }, { tap: 9 }]).keeper, 4);
  assert.equal(replayWalk(board, ['all']).phase, 'done');
  assert.equal(replayWalk(board, ['all', 'walk']).ok, false);
  const guess = { ...board, guess: true };
  assert.equal(replayWalk(guess, []).phase, 'guess');
  assert.deepEqual(replayWalk(guess, [{ mark: 4 }, { mark: 9 }, { mark: 4 }]).marks, [9]);
  assert.equal(replayWalk(guess, [{ mark: 4 }, 'start']).phase, 'walk');
  assert.equal(replayWalk(guess, ['walk']).ok, false);
  // 마지막 일이 바꾼 것(그리기에 쓴다)
  const sent = replayWalk(board, ['walk', 'walk']);
  assert.deepEqual(sent.last.keepers, [2]);
  assert.deepEqual(sent.last.doors, [[2, 2], [2, 4], [2, 6], [2, 8], [2, 10]]);
  assert.deepEqual(replayWalk(board, ['walk', { tap: 2 }, 'walk']).last.doors, [[2, 4], [2, 6], [2, 8], [2, 10]]);
});

test('가린 판의 깃발과 누가 만질까요?의 찾은 문지기', () => {
  const odd = { ...bruteBoard(12), kind: 'odd' };
  assert.deepEqual(replayMarks(odd, [{ mark: 1 }, { mark: 4 }, { mark: 1 }]).marks, [4]);
  assert.equal(replayMarks(odd, [{ mark: 13 }]).ok, false);
  const who = bruteBoard(12, 'all', 0, 'who');
  assert.deepEqual(replayFound(who, [{ keeper: 4 }, { keeper: 1 }]).found, [4, 1]);
  assert.equal(replayFound(who, [{ keeper: 5 }]).ok, false);
  assert.equal(replayFound(who, [{ keeper: 4 }, { keeper: 4 }]).ok, false);
  assert.deepEqual(solve(who).touchers, [1, 2, 3, 4, 6, 12]);
});
