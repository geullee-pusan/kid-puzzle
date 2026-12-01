// 의자 돌리기의 풀이 프로그램 점검: 돌리기, 바뀌지 않는 짝, 너비 우선 탐색의 판정과 가장 적은 횟수, 안 되는 까닭.
// 다른 방법(tests/helpers/brute-chair.js: 꼭짓점을 좌표로 직접 돌리고, 깊이 우선으로 모은 뒤 벨만-포드로 센다)과 견준다.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { CCW, CW, areaOf, checkBoard, colourOf, landing, movesOf, openMin, pairOf, replay, samePose, solve, turnOf } from '../src/core/chair.js';
import { createRng, randInt } from '../src/core/rng.js';
import { bruteArea, bruteDistances, bruteMoves, bruteTurn, bruteWalk } from './helpers/brute-chair.js';

const open = (w, h, start, target) => ({ w, h, boxes: [], start, target });

test('돌리기: 귀퉁이와 돌리는 쪽마다 가는 옆 칸과 등받이가 좌표로 직접 돌린 것과 같다', () => {
  // 오른쪽 아래 귀퉁이를 축으로 시계 방향이면 오른쪽 칸으로 가고 등받이가 위에서 오른쪽으로 돈다
  assert.deepEqual(landing(open(3, 3), { cell: 4, face: 0 }, 2, CW), { cell: 5, face: 1 });
  assert.deepEqual(landing(open(3, 3), { cell: 4, face: 0 }, 2, CCW), { cell: 7, face: 3 });
  assert.deepEqual([0, 1, 2, 3].map((corner) => turnOf(corner, CW).dir), [3, 0, 1, 2]);
  assert.deepEqual([0, 1, 2, 3].map((corner) => turnOf(corner, CCW).dir), [0, 1, 2, 3]);
  const board = { w: 3, h: 3, boxes: [], start: { cell: 0, face: 0 }, target: { cell: 0, face: 0 } };
  for (let cell = 0; cell < 9; cell++) {
    for (let face = 0; face < 4; face++) {
      const pose = { cell, face };
      const mine = movesOf(board, pose).map((move) => `${move.corner}${move.spin}:${move.pose.cell}.${move.pose.face}`).sort();
      const theirs = bruteMoves(board, pose).map((move) => `${move.corner}${move.spin}:${move.pose.cell}.${move.pose.face}`).sort();
      assert.deepEqual(mine, theirs, `${cell}.${face}`);
      // 가운데 칸에서는 여덟 가지, 옆 칸 넷에 저마다 등받이가 두 쪽
      if (cell === 4) assert.equal(new Set(mine.map((item) => item.split(':')[1])).size, 8);
    }
  }
  // 상자 칸과 방 밖에는 놓을 수 없다
  const boxed = { w: 2, h: 2, boxes: [1], start: { cell: 0, face: 0 }, target: { cell: 3, face: 0 } };
  assert.equal(landing(boxed, boxed.start, 2, CW), null);
  assert.equal(bruteTurn(boxed, boxed.start, 2, CW), null);
  assert.equal(landing(boxed, boxed.start, 0, CW), null);
});

test('바뀌지 않는 짝: 한 번 돌리면 칸의 색도 등받이 갈래도 바뀌고, (색 + 갈래)의 짝은 그대로다', () => {
  const board = open(5, 4, { cell: 0, face: 0 }, { cell: 0, face: 0 });
  for (let cell = 0; cell < 20; cell++) {
    for (let face = 0; face < 4; face++) {
      for (const move of bruteMoves(board, { cell, face })) {
        assert.notEqual(colourOf(5, move.pose.cell), colourOf(5, cell));
        assert.notEqual(move.pose.face % 2, face % 2);
        assert.equal(pairOf(5, move.pose), pairOf(5, { cell, face }));
      }
    }
  }
});

test('빈 방(1×1~5×5)의 모든 처음 자리와 점선 자리: 판정과 가장 적은 횟수가 다른 방법과 같고, 짝이 같으면 늘 놓을 수 있다', () => {
  for (let w = 1; w <= 5; w++) {
    for (let h = 1; h <= 5; h++) {
      const n = w * h;
      for (let s = 0; s < n * 4; s++) {
        const start = { cell: s >> 2, face: s & 3 };
        const dist = bruteDistances(open(w, h, start, start));
        for (let t = 0; t < n * 4; t++) {
          const target = { cell: t >> 2, face: t & 3 };
          const board = open(w, h, start, target);
          const found = solve(board);
          const min = dist.get(`${target.cell}/${target.face}`) ?? null;
          assert.equal(found.min, min, `${w}x${h} ${s}>${t}`);
          assert.equal(found.possible, min !== null);
          // 찾은 규칙: 칸이 둘 이상인 방에서는 짝이 같으면 늘 되고, 가장 적은 횟수는 가로·세로 칸 수의 합
          const match = pairOf(w, start) === pairOf(w, target);
          assert.equal(found.possible, samePose(start, target) || (match && n > 1));
          if (found.possible) assert.equal(found.min, openMin(w, start, target));
          else assert.equal(found.reason, match ? 'stuck' : 'colour');
        }
      }
    }
  }
});

test('6×6 빈 방: 처음 자리 몇 곳에서 모든 점선 자리를 다른 방법과 견준다', () => {
  for (const start of [{ cell: 0, face: 0 }, { cell: 14, face: 1 }, { cell: 35, face: 2 }]) {
    const dist = bruteDistances(open(6, 6, start, start));
    for (let t = 0; t < 144; t++) {
      const target = { cell: t >> 2, face: t & 3 };
      assert.equal(solve(open(6, 6, start, target)).min, dist.get(`${target.cell}/${target.face}`) ?? null);
    }
  }
});

test('상자를 놓은 방 1,500개: 판정, 가장 적은 횟수, 한 가지 방법, 안 되는 까닭이 다른 방법과 같다', () => {
  const rng = createRng(2026);
  let walled = 0;
  for (let index = 0; index < 1500; index++) {
    const w = randInt(rng, 1, 6);
    const h = randInt(rng, 1, 6);
    const n = w * h;
    const boxes = [...new Set(Array.from({ length: randInt(rng, 0, Math.floor(n / 2)) }, () => randInt(rng, 0, n - 1)))].sort((a, b) => a - b);
    const free = Array.from({ length: n }, (_, cell) => cell).filter((cell) => !boxes.includes(cell));
    if (free.length === 0) continue;
    const pick = () => ({ cell: free[randInt(rng, 0, free.length - 1)], face: randInt(rng, 0, 3) });
    const board = { w, h, boxes, start: pick(), target: pick() };
    assert.equal(checkBoard(board), null);
    const found = solve(board);
    const dist = bruteDistances(board);
    const min = dist.get(`${board.target.cell}/${board.target.face}`) ?? null;
    assert.equal(found.min, min, JSON.stringify(board));
    assert.equal(found.reach, dist.size);
    if (found.possible) {
      assert.equal(found.path.length, min);
      assert.deepEqual(bruteWalk(board, found.path), board.target);
      assert.deepEqual(replay(board, found.path), { ok: true, pose: board.target, moves: min });
      continue;
    }
    // 까닭: 짝이 다르면 'colour', 짝이 같으면 상자가 막았거나('walled') 둘레가 다 막혔다('stuck')
    const area = bruteArea(board, board.start.cell);
    assert.deepEqual([...areaOf(board, board.start.cell)].sort((a, b) => a - b), [...area].sort((a, b) => a - b));
    if (pairOf(w, board.start) !== pairOf(w, board.target)) assert.equal(found.reason, 'colour');
    else {
      assert.equal(found.reason, area.size === 1 ? 'stuck' : 'walled');
      // 짝이 같은데 안 되면 점선 칸이 의자 칸과 이어져 있지 않거나, 의자가 한 칸에 갇혀 있다
      assert.ok(area.size === 1 || !area.has(board.target.cell));
      if (found.reason === 'walled') walled += 1;
    }
  }
  assert.ok(walled > 10, `${walled}`);
});

test('판의 규격과 돌린 차례 다시 하기', () => {
  const board = open(3, 3, { cell: 4, face: 0 }, { cell: 5, face: 1 });
  assert.equal(checkBoard(board), null);
  assert.equal(checkBoard({ ...board, w: 7 }), 'size');
  assert.equal(checkBoard({ ...board, boxes: [5] }), 'on-box');
  assert.equal(checkBoard({ ...board, boxes: [2, 1] }), 'boxes');
  assert.equal(checkBoard({ ...board, start: { cell: 4, face: 4 } }), 'pose');
  assert.deepEqual(replay(board, [[2, CW]]), { ok: true, pose: { cell: 5, face: 1 }, moves: 1 });
  assert.equal(replay(board, [[2, CW], [2, CW]]).ok, false);
  assert.equal(replay(board, [[2, 0]]).ok, false);
  assert.equal(replay(board, 'x').ok, false);
});
