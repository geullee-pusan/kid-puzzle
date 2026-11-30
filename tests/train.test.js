// 기차 비켜 가기 풀이 프로그램 점검: 선로와 갈림목, 밀고 끄는 움직임, 가장 적은 횟수와 안 되는 판을 다른 방법(한 칸씩, 고리를 모습에 넣어)으로 다시 따진다.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { boardFrom, checkBoard, flipSwitch, isDone, linkKey, neighbours, nextCell, passBoard, replayRuns, solve, startLinks, startState, step, stopReason, textOf } from '../src/core/train.js';
import { bruteFewest, bruteReachable } from './helpers/brute-train.js';

const board = (start, goal, at) => boardFrom({ start, goal, at });

test('판 적기: 글자로 적은 판을 읽고, 맞지 않는 판은 받지 않는다', () => {
  const b = board('O1..|.', 'O...|1', 2);
  assert.equal(checkBoard(b), null);
  assert.deepEqual(b.units, [{ kind: 'engine', train: 0, no: 0 }, { kind: 'car', train: 0, no: 1 }]);
  assert.deepEqual(b.start, [0, 1]);
  assert.deepEqual(b.goal, [0, 4]);
  assert.equal(textOf(b, b.goal), 'O...|1');
  // 기관차가 없는 판, 갈림목이 큰길 끝에 있는 판, 곁길이 없는 판, 큰길이 너무 짧은 판
  assert.equal(board('1...|.', '...1|.', 2), null);
  assert.equal(board('O1..|.', 'O...|1', 3), null);
  assert.equal(board('O1..', 'O..1', 2), null);
  assert.equal(board('O1.|.', 'O..|1', 1), null);
  assert.equal(checkBoard({ ...b, start: [0, 0] }), 'overlap');
  assert.equal(checkBoard({ ...b, units: [{ kind: 'engine', train: 0, no: 0 }, { kind: 'engine', train: 0, no: 0 }] }), 'engines');
  // 두 기차가 비켜 가는 판: 끝 자리는 서로 반대쪽 끝(칸의 차례는 그대로)
  const pass = passBoard({ left: 1, right: 2, main: 7, at: 3, spur: 2, leftBack: true });
  assert.equal(textOf(pass, pass.start), 'O1..Xab|..');
  assert.equal(textOf(pass, pass.goal), 'Xab..O1|..');
  assert.equal(textOf(passBoard({ left: 1, right: 1, main: 8, at: 4, spur: 1 }), passBoard({ left: 1, right: 1, main: 8, at: 4, spur: 1 }).goal), 'Xa....1O|.');
  assert.equal(passBoard({ left: 2, right: 2, main: 6, at: 3, spur: 1 }), null);
});

test('선로: 갈림목이 곧은 길이면 큰길이 이어지고, 곁길이면 갈림목 왼쪽과 곁길이 이어진다. 곁길에는 왼쪽에서만 들어간다', () => {
  const b = passBoard({ left: 0, right: 0, main: 6, at: 2, spur: 2 });
  // 곧은 길
  assert.equal(nextCell(b, 2, 0, 1), 3);
  assert.equal(nextCell(b, 3, 0, -1), 2);
  assert.equal(nextCell(b, 6, 0, -1), -1);
  assert.equal(stopReason(b, 6, 0, -1), 'switch');
  // 곁길
  assert.equal(nextCell(b, 2, 1, 1), 6);
  assert.equal(nextCell(b, 6, 1, -1), 2);
  assert.equal(nextCell(b, 3, 1, -1), -1);
  assert.equal(stopReason(b, 3, 1, -1), 'switch');
  assert.equal(nextCell(b, 7, 1, 1), -1);
  assert.equal(stopReason(b, 7, 1, 1), 'end');
  assert.equal(nextCell(b, 0, 0, -1), -1);
  assert.equal(nextCell(b, 5, 1, 1), -1);
});

test('움직이기: 앞에 붙은 것은 모두 밀고, 뒤쪽은 고리로 이어진 것만 끈다. 갈림목 칸에 무엇이 있으면 갈림목을 바꿀 수 없다', () => {
  const b = board('.1O2...|..', '.1O2...|..', 3);
  const state = startState(b);
  // 처음 고리: 같은 기차에서 이웃한 것끼리
  // 기호의 차례: 1(0번), O(1번), 2(2번)
  assert.deepEqual(startLinks(b), [linkKey(0, 1), linkKey(1, 2)]);
  // 오른쪽으로: 2를 밀고 1을 끈다
  const right = step(b, state, startLinks(b), 1, 1);
  assert.equal(textOf(b, right.state.pos), '..1O2..|..');
  // 1과의 고리를 떼면 1은 남는다
  const loose = step(b, state, [linkKey(1, 2)], 1, 1);
  assert.equal(textOf(b, loose.state.pos), '.1.O2..|..');
  // 왼쪽으로: 1을 밀고, 고리가 없으면 2는 남는다
  assert.equal(textOf(b, step(b, state, [], 1, -1).state.pos), '1O.2...|..');
  // 맨 앞이 큰길 끝에 닿으면 가지 못한다
  const edge = board('1O...|.', '1O...|.', 2);
  assert.deepEqual(step(edge, startState(edge), [], 1, -1), { problem: 'end' });
  // 갈림목: 칸이 갈림목 칸(3)에 있으면 바꿀 수 없다
  const atJunction = board('..O1...|.', '..O1...|.', 3);
  assert.equal(flipSwitch(atJunction, startState(atJunction)), null);
  assert.equal(flipSwitch(b, state), null);
  const free = board('O1.....|..', 'O1.....|..', 3);
  const side = flipSwitch(free, startState(free));
  assert.equal(side.sw, 1);
  // 곁길로 밀어 넣기: 1이 곁길 첫 칸, 둘째 칸으로
  let now = side;
  for (let index = 0; index < 3; index++) now = step(free, now, startLinks(free), 0, 1).state;
  assert.equal(textOf(free, now.pos), '...O...|1.');
  now = step(free, now, startLinks(free), 0, 1).state;
  assert.equal(textOf(free, now.pos), '.......|O1');
  // 곁길 끝에 닿으면 더 갈 수 없다
  assert.deepEqual(step(free, now, startLinks(free), 0, 1), { problem: 'end' });
  // 곁길에서 나오면 갈림목을 지나 왼쪽으로 간다(곧은 길로 바꾸면 곁길 첫 칸의 왼쪽이 끊긴다)
  assert.deepEqual(neighbours(free, now), [[0, 1]]);
});

test('가장 적은 횟수: 한 칸씩 고리를 모습에 넣어 따진 것과 같다. 모습의 수도 같다', () => {
  const boards = [
    board('O1..|.', 'O...|1', 2),
    board('O...|1', 'O..1|.', 2),
    board('O12...|.', 'O21...|.', 3),
    board('O1.2..|.', 'O....2|1', 3),
    passBoard({ left: 0, right: 0, main: 5, at: 2, spur: 1 }),
    passBoard({ left: 1, right: 0, main: 6, at: 2, spur: 2 }),
    passBoard({ left: 0, right: 1, main: 6, at: 3, spur: 1, rightBack: true }),
    passBoard({ left: 1, right: 1, main: 6, at: 3, spur: 2 }),
    // 안 되는 판: 곁길이 한 칸인데 칸이 하나씩 달린 두 기차, 갈림목 오른쪽 자리가 모자란 판
    passBoard({ left: 1, right: 1, main: 7, at: 3, spur: 1 }),
    passBoard({ left: 1, right: 0, main: 5, at: 3, spur: 1 }),
  ];
  for (const b of boards) {
    const where = `${textOf(b, b.start)} @${b.at}`;
    const result = solve(b);
    const brute = bruteFewest(b);
    assert.equal(result.fewest, brute.fewest, where);
    assert.equal(result.possible, brute.fewest !== null, where);
    assert.equal(result.states, bruteReachable(b), where);
    if (!result.possible) continue;
    // 방법을 해 보면 끝 자리에 닿고, 움직임 수가 가장 적은 횟수다
    const frames = replayRuns(b, result.path);
    assert.equal(frames.length, result.fewest, where);
    assert.ok(isDone(b, frames.at(-1)), where);
  }
  assert.equal(solve(boards[8]).possible, false);
  assert.equal(solve(boards[9]).possible, false);
});

test('방법을 화면에서 하듯이(고리를 끄는 만큼만 잇고, 화살표를 한 칸씩) 해도 끝 자리에 닿고 횟수가 같다', () => {
  for (const b of [passBoard({ left: 1, right: 1, main: 8, at: 4, spur: 1 }), passBoard({ left: 2, right: 0, main: 7, at: 4, spur: 2, leftBack: true }), board('O12...|.', 'O21...|.', 3)]) {
    const { path, fewest } = solve(b);
    let state = startState(b);
    let runs = 0;
    for (const run of path) {
      // 갈림목: 필요하면 바꾼다(갈림목 칸이 비어 있어야 한다)
      if (state.sw !== run.sw) {
        state = flipSwitch(b, state);
        assert.ok(state, '갈림목을 바꿀 수 있다');
      }
      // 고리: 기관차 뒤쪽으로 끄는 것까지만 잇는다
      const behind = [];
      let cell = nextCell(b, state.pos[run.engine], state.sw, -run.dir);
      while (cell >= 0 && state.pos.includes(cell)) {
        behind.push(state.pos.indexOf(cell));
        cell = nextCell(b, cell, state.sw, -run.dir);
      }
      const links = [];
      let last = run.engine;
      for (const unit of behind.slice(0, run.pull)) {
        links.push(linkKey(last, unit));
        last = unit;
      }
      runs += 1;
      for (let index = 0; index < run.steps; index++) {
        const moved = step(b, state, links, run.engine, run.dir);
        assert.ok(moved.state, '움직일 수 있다');
        state = moved.state;
      }
    }
    assert.ok(isDone(b, state));
    assert.equal(runs, fewest);
  }
});

test('풀이 프로그램이 알려 준 것: 두 기차가 비켜 가는 작은 판의 가장 적은 횟수는 4번이거나 10번 이상이다', () => {
  // 기관차가 앞에 있는 두 기차(칸 0~1개씩), 곁길 1~2칸, 두 기차 사이 빈칸 1~4칸, 갈림목은 모든 자리
  const seen = new Set();
  for (let left = 0; left <= 1; left++) {
    for (let right = 0; right <= 1; right++) {
      for (let spur = 1; spur <= 2; spur++) {
        for (let gap = 1; gap <= 4; gap++) {
          const main = left + right + 2 + gap;
          if (main < 4) continue;
          for (let at = 1; at <= main - 2; at++) {
            const result = solve(passBoard({ left, right, main, at, spur }));
            seen.add(result.fewest);
            if (result.possible) assert.ok(result.fewest === 4 || result.fewest >= 10, `${left}-${right} ${main}@${at} 곁길 ${spur}: ${result.fewest}`);
          }
        }
      }
    }
  }
  assert.deepEqual([...seen].sort((a, b) => (a ?? -1) - (b ?? -1)), [null, 4, 10, 14]);
  // 기차 하나가 곁길에 다 들어가면 4번이다(곁길 2칸, 칸 하나 달린 기차와 기관차, 자리가 넉넉한 판)
  assert.equal(solve(passBoard({ left: 1, right: 1, main: 8, at: 4, spur: 2 })).fewest, 4);
  assert.equal(solve(passBoard({ left: 1, right: 1, main: 8, at: 4, spur: 1 })).fewest, 10);
});
