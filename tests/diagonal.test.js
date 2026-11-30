// 대각선이 지나는 칸의 풀이 프로그램을 점검한다: 칸마다 꼭짓점의 쪽으로 따진 것을, 선을 따라가며 금을 넘는 곳을 모은 다른 방법과
// 가로 + 세로 − (함께 나누는 가장 큰 수)와 견준다(가로와 세로 1~15칸, 큰 판은 20칸까지). 꼭짓점만 스치는 칸, 판의 규격, 누른 차례 다시 해 보기.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  MAX_SIDE,
  TAP_MAX_H,
  TAP_MAX_W,
  allFound,
  cellFact,
  cellsOf,
  checkBoard,
  copyBoard,
  countOf,
  crossingsOf,
  gcd,
  hitsOf,
  passes,
  replay,
  solve,
  stepsOf,
  tapFits,
  touchesCorner,
} from '../src/core/diagonal.js';
import { bruteGcd, bruteWalk } from './helpers/brute-diagonal.js';

test('지나는 칸: 칸마다 따진 것과 선을 따라가며 센 것이 가로와 세로 1~15칸에서 모두 같고, 그 수는 가로 + 세로 − 함께 나누는 가장 큰 수다', () => {
  for (let w = 1; w <= 15; w++) {
    for (let h = 1; h <= 15; h++) {
      const where = `${w}×${h}`;
      const walk = bruteWalk(w, h);
      const g = bruteGcd(w, h);
      assert.equal(gcd(w, h), g, where);
      assert.deepEqual(cellsOf(w, h), walk.cells, where);
      assert.equal(walk.cells.length, walk.count, `${where}: 같은 칸을 두 번 지나지 않는다`);
      assert.equal(countOf(w, h), w + h - g, where);
      // 꼭짓점: 판 안쪽에서 g − 1곳
      assert.deepEqual(hitsOf(w, h), walk.hits, where);
      assert.equal(walk.hits.length, g - 1, where);
      // 처음 칸 하나 + 넘는 세로 금 + 넘는 가로 금 − 꼭짓점에서 함께 넘은 수
      assert.equal(1 + walk.vertical + walk.horizontal - walk.hits.length, countOf(w, h), where);
      // 금을 넘는 곳(왜 그럴까?의 그림): 꼭짓점이 아닌 세로 금과 가로 금, 꼭짓점
      const cross = crossingsOf(w, h);
      assert.equal(cross.vertical.length + cross.both.length, w - 1, where);
      assert.equal(cross.horizontal.length + cross.both.length, h - 1, where);
      for (const [nx, ny, d] of [...cross.vertical, ...cross.horizontal]) assert.equal(h * nx, w * ny, `${where}: 선 위의 점`);
      for (const [nx] of cross.vertical) assert.equal(nx % w, 0, where);
      for (const [, ny] of cross.horizontal) assert.equal(ny % h, 0, where);
    }
  }
  // 큰 판(4단계, 직접 만들기의 20칸까지)도 같은 방법으로
  for (const [w, h] of [[20, 20], [20, 15], [18, 12], [17, 10], [20, 1], [1, 20], [19, 13], [16, 12]]) {
    assert.deepEqual(cellsOf(w, h), bruteWalk(w, h).cells, `${w}×${h}`);
    assert.equal(countOf(w, h), w + h - bruteGcd(w, h));
  }
});

test('꼭짓점만 스치는 칸: 선이 지나는 꼭짓점에 닿고 선이 지나지 않는 칸이다. 틀린 칸의 사실은 꼭짓점과 닿지 않음 둘이다', () => {
  for (let w = 1; w <= 12; w++) {
    for (let h = 1; h <= 12; h++) {
      const walk = bruteWalk(w, h);
      const on = new Set(walk.cells);
      // 선 위의 점: 두 끝과 판 안쪽의 꼭짓점
      const points = [[0, 0], [w, h], ...walk.hits];
      for (let cell = 0; cell < w * h; cell++) {
        const i = cell % w;
        const j = Math.floor(cell / w);
        const corner = !on.has(cell) && points.some(([x, y]) => (x === i || x === i + 1) && (y === j || y === j + 1));
        assert.equal(passes(w, h, i, j), on.has(cell), `${w}×${h} 칸 ${cell}`);
        assert.equal(touchesCorner(w, h, i, j), corner, `${w}×${h} 칸 ${cell}`);
        assert.equal(cellFact(w, h, cell), on.has(cell) ? null : corner ? 'corner' : 'away', `${w}×${h} 칸 ${cell}`);
      }
    }
  }
  // 3×3 판의 오른쪽 위 칸(1, 0)은 꼭짓점 (1, 1)만 스친다. 4×2 판의 칸 (2, 0)도 가운데 꼭짓점만 스친다
  assert.equal(cellFact(3, 3, 1), 'corner');
  assert.equal(cellFact(4, 2, 2), 'corner');
  assert.equal(cellFact(4, 2, 3), 'away');
  assert.equal(cellFact(3, 2, 2), 'away');
});

test('판의 규격: 칸 누르기와 표는 가로 10칸, 세로 8칸까지, 맞히기와 같은 수 찾기는 20칸까지', () => {
  assert.equal(MAX_SIDE, 20);
  assert.deepEqual([TAP_MAX_W, TAP_MAX_H], [10, 8]);
  assert.equal(tapFits(10, 8), true);
  assert.equal(tapFits(11, 2), false);
  assert.equal(tapFits(4, 9), false);
  assert.equal(checkBoard({ kind: 'tap', w: 3, h: 2, guess: false }), null);
  assert.equal(checkBoard({ kind: 'tap', w: 12, h: 2, guess: false }), 'size');
  assert.equal(checkBoard({ kind: 'tap', w: 3, h: 2 }), 'guess');
  assert.equal(checkBoard({ kind: 'lock', w: 20, h: 20 }), null);
  assert.equal(checkBoard({ kind: 'lock', w: 21, h: 2 }), 'size');
  assert.equal(checkBoard({ kind: 'table', rows: [[3, 2]], guesses: [[11, 2]] }), 'size');
  assert.equal(checkBoard({ kind: 'table', rows: [[3, 2], [3, 2]], guesses: [] }), 'rows');
  assert.equal(checkBoard({ kind: 'same', w: 8, h: 6, options: [[8, 6], [9, 6]] }), 'options');
  assert.equal(checkBoard({ kind: 'same', w: 8, h: 6, options: [[9, 6], [7, 7]] }), null);
  assert.equal(checkBoard({ kind: 'what', w: 3, h: 2 }), 'no-board');
  assert.equal(checkBoard(null), 'no-board');
  const table = { kind: 'table', rows: [[3, 2], [4, 2]], guesses: [[7, 5]] };
  assert.deepEqual(copyBoard(table), table);
  assert.notEqual(copyBoard(table).rows[0], table.rows[0]);
  assert.deepEqual(stepsOf(table), [{ w: 3, h: 2, guess: false }, { w: 4, h: 2, guess: false }, { w: 7, h: 5, guess: true }]);
});

test('풀이: 칸 누르기와 맞히기는 수와 꼭짓점, 표는 크기마다, 같은 수 찾기는 같은 수인 판의 번호. 모두 되는 판이다', () => {
  assert.deepEqual(solve({ kind: 'tap', w: 4, h: 2, guess: true }), { possible: true, count: 4, hits: 1, cells: [0, 1, 6, 7] });
  assert.equal(solve({ kind: 'lock', w: 12, h: 8 }).count, 16);
  assert.equal(solve({ kind: 'lock', w: 12, h: 8 }).hits, 3);
  assert.deepEqual(
    solve({ kind: 'table', rows: [[3, 2], [4, 2]], guesses: [[9, 6]] }).steps.map((item) => [item.count, item.hits]),
    [[4, 0], [4, 1], [12, 2]],
  );
  const same = solve({ kind: 'same', w: 8, h: 6, options: [[9, 6], [7, 7], [9, 5], [12, 12], [10, 6]] });
  assert.deepEqual([same.count, same.answer, same.counts], [12, [0, 3], [12, 7, 13, 12, 14]]);
});

test('누른 차례 다시 해 보기: 긋기 전의 칸, 선이 지나지 않는 칸, 두 번 긋기는 적힐 수 없다. 같은 칸을 두 번 누르면 지워진다', () => {
  const size = { w: 4, h: 2 };
  assert.deepEqual(replay(size, ['line', 0, 1, 6]), { ok: true, line: true, marks: [0, 1, 6] });
  assert.deepEqual(replay(size, ['line', 0, 0]).marks, []);
  assert.equal(replay(size, [0]).ok, false);
  assert.equal(replay(size, ['line', 2]).ok, false);
  assert.equal(replay(size, ['line', 'line']).ok, false);
  assert.equal(replay(size, ['line', 8]).ok, false);
  assert.equal(replay(size, 'line').ok, false);
  assert.equal(allFound(size, [0, 1, 6, 7]), true);
  assert.equal(allFound(size, [0, 1, 6]), false);
  // 같은 수 찾기: 판 번호를 누르면 고르고 다시 누르면 그만둔다
  assert.deepEqual(replay(null, [0, 3, 0], 5), { ok: true, line: false, marks: [3] });
  assert.equal(replay(null, [5], 5).ok, false);
});
