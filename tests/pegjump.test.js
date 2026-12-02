// 뛰어넘어 없애기의 풀이 프로그램: 판의 규격, 뛰어넘기와 뛸 수 없는 까닭, 세 가지 무늬, 끝까지 갈 수 있는지, 모든 모습의 수.
// 풀이 프로그램이 말하는 것은 글자 줄로 하나하나 뛰어 보는 다른 방법(tests/helpers/brute-pegjump.js)으로 다시 따진다.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { allowedPatterns, applyJump, blockOf, checkBoard, explore, has, holeCount, isGoal, layout, movesFrom, patternAt, patternCounts, pegCount, replay, rowsOf, solve, startState, tryJump } from '../src/core/pegjump.js';
import { createRng, randInt } from '../src/core/rng.js';
import { bruteCounts, bruteDeep, bruteMoves, brutePath, bruteReach } from './helpers/brute-pegjump.js';

const free = (rows) => ({ rows, target: null, pick: false });
const cellText = (board, at) => layout(board).cells[at].join(',');
/** 풀이 프로그램의 차례 → 다른 방법의 차례 */
const stepsOf = (board, path) => path.map((jump) => ({ from: layout(board).cells[jump.from], to: layout(board).cells[jump.to] }));
/** 한 줄 판(구멍 n개에 말을 다 꽂고 empty번째만 비운다) */
const lineOf = (n, empty) => free([Array.from({ length: n }, (_, c) => (c === empty ? '_' : 'o')).join('')]);
/** 직사각형 판(말을 다 꽂고 [줄, 칸] 하나만 비운다) */
const rectOf = (R, C, [er, ec]) => free(Array.from({ length: R }, (_, r) => Array.from({ length: C }, (_, c) => (r === er && c === ec ? '_' : 'o')).join('')));

/** 풀이 프로그램과 다른 방법이 같은 말을 하는지 본다 */
function agree(board, where) {
  const state = startState(board);
  const mine = explore(board, state);
  const brute = bruteReach(board.rows);
  assert.equal(mine.states, brute.states, `${where}: 모습의 수`);
  assert.equal(mine.fewest, brute.fewest, `${where}: 가장 적게 남는 말`);
  assert.deepEqual(mine.finals.map((at) => cellText(board, at)).sort(), brute.finals, `${where}: 하나가 남는 구멍`);
  const solved = solve(board);
  assert.equal(solved.possible, brute.finals.length > 0, `${where}: 되는가`);
  if (solved.possible) {
    const end = brutePath(board.rows, stepsOf(board, solved.path));
    assert.ok(end && end.join('').split('o').length === 2, `${where}: 차례`);
  }
  // 세 가지 무늬로 막혔다고 하면 정말로 하나가 남는 모습이 없다
  if (blockOf(board, state) === 'all') assert.equal(brute.finals.length, 0, `${where}: 무늬`);
  return brute;
}

test('판의 규격: 줄 길이, 글자, 구멍 수, 빈 구멍, 깃발 구멍, 고르는 판', () => {
  assert.equal(checkBoard(free(['o_oo'])), null);
  assert.equal(checkBoard(free(['oooo'])), 'empty');
  assert.equal(checkBoard(free(['____'])), 'empty');
  assert.equal(checkBoard(free(['o'])), 'holes');
  assert.equal(checkBoard(free(['o_o', 'o_'])), 'shape');
  assert.equal(checkBoard(free(['o_x'])), 'shape');
  assert.equal(checkBoard(free(Array.from({ length: 9 }, () => 'o_'))), 'shape');
  assert.equal(checkBoard(free(['oooooooo_'])), 'shape');
  assert.equal(checkBoard({ rows: ['o_oo'], target: [0, 4], pick: false }), 'target');
  assert.equal(checkBoard({ rows: ['o_o.'], target: [0, 3], pick: false }), 'target');
  assert.equal(checkBoard({ rows: ['o_oo'], target: [0, 1], pick: false }), null);
  assert.equal(checkBoard({ rows: ['oooo'], target: null, pick: true }), null);
  assert.equal(checkBoard({ rows: ['oo_o'], target: null, pick: true }), 'pick');
  assert.equal(checkBoard(null), 'shape');
});

test('뛰어넘기: 가로나 세로로 바로 옆 말을 넘어 빈 구멍으로 간다. 뛸 수 없으면 까닭을 낸다', () => {
  const board = free(['oo_o', 'o..o', '_..o']);
  const state = startState(board);
  const hole = (r, c) => layout(board).index[r][c];
  assert.deepEqual(tryJump(board, state, hole(0, 0), hole(0, 2)).jump, { from: hole(0, 0), over: hole(0, 1), to: hole(0, 2) });
  assert.equal(tryJump(board, state, hole(0, 3), hole(0, 1)).why, 'not-empty');
  assert.equal(tryJump(board, state, hole(0, 2), hole(0, 0)).why, 'no-peg');
  assert.equal(tryJump(board, state, hole(0, 0), hole(0, 0)).why, 'same');
  assert.equal(tryJump(board, state, hole(1, 0), hole(0, 2)).why, 'not-line');
  // 세로: 세 구멍이 세로로 놓여 있어야 한다
  assert.deepEqual(tryJump(board, state, hole(0, 3), hole(2, 3)).why, 'not-empty');
  const moved = applyJump(state, { from: hole(0, 0), over: hole(1, 0), to: hole(2, 0) });
  assert.deepEqual(rowsOf(board, moved), ['_o_o', '_..o', 'o..o']);
  // 사이에 말이 없으면 못 뛴다(사이가 빈 구멍)
  assert.equal(tryJump(board, moved, hole(2, 0), hole(0, 0)).why, 'no-over');
  // 대각선으로는 뛰지 않는다
  const diagonal = free(['o..', '.o.', '.._']);
  assert.equal(movesFrom(diagonal, startState(diagonal)).length, 0);
  // 할 수 있는 뛰기는 다른 방법으로 찾은 것과 같다
  for (const rows of [['oo_o', 'o..o', '_..o'], ['o_oo', 'oooo', 'oo_o'], ['ooo', 'o_o', 'ooo']]) {
    const item = free(rows);
    const mine = movesFrom(item, startState(item)).map((jump) => `${cellText(item, jump.from)}>${cellText(item, jump.to)}`).sort();
    assert.deepEqual(mine, bruteMoves(rows).map((move) => `${move.from.join()}>${move.to.join()}`).sort());
  }
});

test('세 가지 무늬: 한 줄로 붙은 세 구멍은 무늬가 다르고, 한 번 뛸 때마다 세 수가 모두 하나씩 바뀐다', () => {
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 5; c++) {
      assert.equal(new Set([patternAt(r, c), patternAt(r, c + 1), patternAt(r, c + 2)]).size, 3);
      assert.equal(new Set([patternAt(r, c), patternAt(r + 1, c), patternAt(r + 2, c)]).size, 3);
    }
  }
  const rng = createRng(77);
  const board = free(['ooooo', 'oo_oo', 'ooooo', 'ooooo']);
  for (let game = 0; game < 30; game++) {
    let state = startState(board);
    for (;;) {
      const moves = movesFrom(board, state);
      if (moves.length === 0) break;
      const before = patternCounts(board, state);
      assert.deepEqual(before, bruteCounts(rowsOf(board, state)));
      state = applyJump(state, moves[randInt(rng, 0, moves.length - 1)]);
      const after = patternCounts(board, state);
      for (let k = 0; k < 3; k++) assert.equal(Math.abs(after[k] - before[k]), 1);
      assert.equal(after.reduce((a, b) => a + b, 0), before.reduce((a, b) => a + b, 0) - 1);
    }
  }
  // 하나가 남을 수 있는 무늬: 홀짝이 혼자 다른 무늬 하나. 셋이 같으면 없다
  assert.deepEqual(allowedPatterns([2, 2, 3]), [2]);
  assert.deepEqual(allowedPatterns([1, 2, 1]), [1]);
  assert.deepEqual(allowedPatterns([2, 2, 2]), []);
  assert.deepEqual(allowedPatterns([1, 1, 1]), []);
  assert.deepEqual(allowedPatterns([1, 0, 0]), [0]);
});

test('작은 판 모두(한 줄 2~7구멍, 3×3에 말을 꽂는 모든 경우): 되는지, 하나가 남는 구멍, 모습의 수가 다른 방법과 같다', () => {
  let count = 0;
  for (let n = 2; n <= 7; n++) {
    for (let mask = 1; mask < (1 << n) - 1; mask++) {
      const board = free([Array.from({ length: n }, (_, c) => ((mask >> c) & 1 ? 'o' : '_')).join('')]);
      agree(board, board.rows.join('/'));
      count += 1;
    }
  }
  for (let mask = 1; mask < (1 << 9) - 1; mask++) {
    const rows = [0, 1, 2].map((r) => [0, 1, 2].map((c) => ((mask >> (r * 3 + c)) & 1 ? 'o' : '_')).join(''));
    const board = free(rows);
    agree(board, rows.join('/'));
    // 적어 두지 않고 끝까지 해 본 것과도 같다
    assert.equal(solve(board).possible, bruteDeep(rows), rows.join('/'));
    count += 1;
  }
  assert.equal(count, 240 + 510);
});

test('깃발 구멍과 여러 모양: 아무렇게나 꽂은 판 300가지에서 풀이 프로그램이 다른 방법과 같고, 무늬로 막힌 깃발 구멍에는 정말 남지 않는다', () => {
  const rng = createRng(2026);
  const shapes = [
    ['oooo', 'oooo', 'oooo'],
    ['.oo.', 'oooo', 'oooo', '.oo.'],
    ['oooo', 'o..o', 'o..o'],
    ['ooooo', 'o.o.o', 'ooooo'],
  ];
  let blocked = 0;
  for (let k = 0; k < 300; k++) {
    const shape = shapes[k % shapes.length];
    const rows = shape.map((row) => row.split('').map((ch) => (ch === '.' ? '.' : rng() < 0.6 ? 'o' : '_')).join(''));
    const pegs = rows.join('').split('o').length - 1;
    const holes = rows.join('').replace(/\./g, '').length;
    if (pegs === 0 || pegs === holes) continue;
    const board = free(rows);
    const brute = agree(board, rows.join('/'));
    const { cells } = layout(board);
    const pick = cells[randInt(rng, 0, cells.length - 1)];
    const flagged = { rows, target: pick, pick: false };
    const solved = solve(flagged);
    assert.equal(solved.possible, brute.finals.includes(pick.join(',')), `${rows.join('/')} 깃발 ${pick}`);
    if (solved.possible) assert.ok(isGoal(flagged, replay(flagged, startState(flagged), solved.path).at(-1)));
    if (blockOf(flagged, startState(flagged)) !== null) {
      blocked += 1;
      assert.ok(!brute.finals.includes(pick.join(',')));
      assert.notEqual(solved.block, null);
    }
  }
  assert.ok(blocked > 30, `무늬로 막힌 판 ${blocked}`);
});

test('고르는 판: 하나만 남길 수 있는 처음 빈칸은 빈칸마다 다른 방법으로 해 본 것과 같다', () => {
  for (const rows of [['oooo', '.o..', '.o..'], ['oooo', 'oooo', 'oooo'], ['ooo', 'ooo', 'ooo'], ['.o..', 'oooo', '.o..', '.o..'], ['ooooo', 'ooooo', 'ooooo']]) {
    const board = { rows, target: null, pick: true };
    const solved = solve(board);
    const { cells } = layout(board);
    const expected = cells.flatMap(([r, c], at) => (bruteReach(rows.map((row, y) => (y === r ? row.slice(0, c) + '_' + row.slice(c + 1) : row))).finals.length > 0 ? [at] : []));
    assert.deepEqual(solved.starts, expected, rows.join('/'));
    assert.equal(solved.possible, expected.length > 0);
    if (solved.possible) {
      assert.equal(solved.start, expected[0]);
      const [r, c] = cells[solved.start];
      const begin = rows.map((row, y) => (y === r ? row.slice(0, c) + '_' + row.slice(c + 1) : row));
      assert.ok(brutePath(begin, stepsOf(board, solved.path)).join('').split('o').length === 2);
    }
  }
  // 3×3에 가득 꽂은 판은 어느 구멍을 비워도 하나만 남길 수 없다
  assert.deepEqual(solve({ rows: ['ooo', 'ooo', 'ooo'], target: null, pick: true }).starts, []);
});

test('풀이 프로그램이 알려 준 것: 한 줄, 두 줄, 세 줄 판에 말을 가득 꽂고 한 구멍만 비웠을 때', () => {
  // 한 줄: 끝 구멍을 비우면 1×3만 된다(1×2는 처음부터 하나다). 둘째 구멍을 비우면 길이가 짝수일 때만 된다(1×4~1×12)
  for (let n = 3; n <= 12; n++) {
    assert.equal(bruteReach(lineOf(n, 0).rows).finals.length > 0, n === 3, `1×${n} 끝`);
    assert.equal(solve(lineOf(n, 0)).possible, n === 3);
    assert.equal(bruteReach(lineOf(n, 1).rows).finals.length > 0, n % 2 === 0, `1×${n} 둘째`);
  }
  // 길이가 홀수인 한 줄(5~11)은 어느 구멍을 비워도 하나만 남지 않는다
  for (const n of [5, 7, 9, 11]) for (let e = 0; e < n; e++) assert.equal(solve(lineOf(n, e)).possible, false, `1×${n} ${e}`);
  // 1×8과 1×10에서 되는 빈칸
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 7].filter((e) => solve(lineOf(8, e)).possible), [1, 3, 4, 6]);
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9].filter((e) => solve(lineOf(10, e)).possible), [1, 4, 5, 8]);
  // 두 줄: 위아래로 뛸 수 없어서(세로로 세 구멍이 없다) 어느 구멍을 비워도 하나만 남지 않는다(2×2~2×7)
  for (let n = 2; n <= 7; n++) {
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < n; c++) {
        const board = rectOf(2, n, [r, c]);
        assert.ok(layout(board).jumps.every((jump) => layout(board).cells[jump.from][0] === layout(board).cells[jump.to][0]));
        assert.equal(solve(board).possible, false, `2×${n} ${r},${c}`);
      }
    }
  }
  assert.equal(bruteReach(rectOf(2, 4, [0, 0]).rows).finals.length, 0);
  // 세 줄: 구석을 비우면 3×4, 3×6, 3×7은 되고 3×3, 3×5는 안 된다. 가운데 줄의 구멍을 비우면 3×3~3×7 모두 안 된다
  const corner = { 3: false, 4: true, 5: false, 6: true, 7: true };
  for (const [n, yes] of Object.entries(corner)) {
    const board = rectOf(3, Number(n), [0, 0]);
    assert.equal(solve(board).possible, yes, `3×${n} 구석`);
    for (let c = 0; c < Number(n); c++) assert.equal(solve(rectOf(3, Number(n), [1, c])).possible, false, `3×${n} 가운데 줄 ${c}`);
  }
  assert.equal(bruteReach(rectOf(3, 4, [0, 0]).rows).finals.length > 0, true);
  assert.equal(bruteReach(rectOf(3, 5, [0, 0]).rows).finals.length, 0);
  // 3×5는 위 가운데와 아래 가운데를 비울 때만 된다. 모습의 수는 다른 방법으로 센 것과 같다
  assert.deepEqual(solve({ rows: ['ooooo', 'ooooo', 'ooooo'], target: null, pick: true }).starts, [2, 12]);
  assert.equal(explore(rectOf(3, 5, [0, 2]), startState(rectOf(3, 5, [0, 2]))).states, bruteReach(rectOf(3, 5, [0, 2]).rows).states);
  assert.equal(explore(rectOf(3, 5, [0, 2]), startState(rectOf(3, 5, [0, 2]))).states, 1137);
  assert.equal(explore(rectOf(3, 4, [0, 0]), startState(rectOf(3, 4, [0, 0]))).states, 121);
  // 5×5에서 네 구석을 뺀 판(구멍 21개)은 어느 구멍을 비워도 하나만 남지 않는다. 가운데를 비우면 모습 30,532가지에 가장 적게 4개가 남는다
  const cross = free(['.ooo.', 'ooooo', 'oo_oo', 'ooooo', '.ooo.']);
  assert.deepEqual(bruteReach(cross.rows), { states: 30532, finals: [], fewest: 4 });
  assert.deepEqual(solve({ rows: ['.ooo.', 'ooooo', 'ooooo', 'ooooo', '.ooo.'], target: null, pick: true }).starts, []);
});

test('말의 수와 묶음: 비트 묶음이 글자 줄과 같고, 구멍 수는 30개까지다', () => {
  const board = free(['oooooo', 'oooooo', 'oooooo', 'oooooo', 'oooo_o']);
  assert.equal(holeCount(board), 30);
  const state = startState(board);
  assert.equal(pegCount(state), 29);
  assert.ok(state > 0);
  assert.ok(has(state, 29) && !has(state, 28));
  assert.deepEqual(rowsOf(board, state), board.rows);
  assert.equal(checkBoard(free(['ooooooo', 'ooooooo', 'ooooooo', 'ooooooo', 'ooo_ooo'])), 'holes');
});
