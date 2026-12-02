// 뛰어넘어 없애기의 사다리: 판 모음이 단계의 조건에 맞는지, 되는 판은 정말 끝까지 가고 안 되는 판은 세 가지 무늬로 까닭이 보이는지, 첫 판, 더 작은 판.
// 풀이 프로그램이 말하는 것은 글자 줄로 하나하나 뛰어 보는 다른 방법(tests/helpers/brute-pegjump.js)으로 다시 따진다.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { smallerPegjump } from '../src/core/smaller.js';
import { BIG_SHAPES, FIRST_NO, LADDER, MAKE_LEVEL, PICK_SHAPES, SMALL_SHAPES, TARGET_SHAPES, TOP_LEVEL, bigBoards, generateBoard, impossibleAt, kindOf, lineBoards, nextSeed, pickBoards, rungOf, shapeBoards, smallBoards, solveOnce, targetBoards, turnsOf } from '../src/core/pegjump-ladder.js';
import { blockOf, checkBoard, holeCount, layout, patternAt, pegCount, solve, startState } from '../src/core/pegjump.js';
import { bruteCounts, bruteDone, brutePath, bruteReach } from './helpers/brute-pegjump.js';

const SEEDS = Array.from({ length: 30 }, (_, k) => k + 1);
const stepsOf = (board, path) => path.map((jump) => ({ from: layout(board).cells[jump.from], to: layout(board).cells[jump.to] }));
const emptyAt = (rows, [r, c]) => rows.map((row, y) => (y === r ? row.slice(0, c) + '_' + row.slice(c + 1) : row));

/** 다른 방법: 무늬마다의 말 수로 보아 하나가 남을 수 있는 무늬 */
function bruteAllowed(rows) {
  const counts = bruteCounts(rows);
  return [0, 1, 2].filter((k) => {
    const rest = counts.map((value, at) => (value + (at === k ? 1 : 0)) % 2);
    return rest[0] === rest[1] && rest[1] === rest[2];
  });
}

/** 되는 판: 풀이 프로그램의 차례를 다른 방법으로 뛰어 보면 끝난다 */
function walks(board, where) {
  const solved = solveOnce(board);
  assert.equal(solved.possible, true, where);
  const begin = board.pick ? emptyAt(board.rows, layout(board).cells[solved.start]) : board.rows;
  const end = brutePath(begin, stepsOf(board, solved.path));
  assert.ok(end && bruteDone(end, board.target ? board.target.join(',') : null), where);
}

/** 안 되는 판: 다른 방법으로 센 무늬마다의 말 수가 그 판을 막는다 */
function blocked(board, where) {
  const solved = solveOnce(board);
  assert.equal(solved.possible, false, where);
  assert.notEqual(solved.block, null, where);
  const allowed = bruteAllowed(board.rows);
  if (board.target) {
    assert.equal(solved.block, 'target', where);
    assert.ok(!allowed.includes((board.target[0] + board.target[1]) % 3), where);
  } else {
    assert.equal(solved.block, 'all', where);
    assert.deepEqual(allowed, [], where);
  }
}

test('사다리: 여섯 단계(기본 둘, 응용 둘, 도전 둘), 맨 위는 직접 만들기', () => {
  assert.deepEqual(
    LADDER.map((rung) => [rung.level, rung.tag, rung.mode]),
    [
      [1, 'basic', 'line'],
      [2, 'basic', 'shape'],
      [3, 'applied', 'start'],
      [4, 'applied', 'target'],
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

test('돌리고 뒤집기: 여덟 가지(같은 것은 하나), 줄과 칸을 옮기는 함수가 그림과 맞는다', () => {
  assert.equal(turnsOf(['ooo', 'o..', 'o..']).length, 4);
  assert.equal(turnsOf(['oooo', 'o...', 'o...']).length, 8);
  assert.equal(turnsOf(['oo..', 'oo..', 'oooo', 'o...']).length, 8);
  assert.equal(turnsOf(['oooo', 'oooo']).length, 2);
  for (const { rows, move } of turnsOf(['oo.', 'o..'])) {
    ['oo.', 'o..'].forEach((row, r) => {
      for (let c = 0; c < 3; c++) {
        const [y, x] = move([r, c]);
        assert.equal(rows[y][x], row[c]);
      }
    });
  }
});

test('판 모음: 1~3단계는 모두 되는 판이다. 다른 방법으로 끝까지 가 보고, 고르는 판은 되는 빈칸과 안 되는 빈칸이 다 있다', () => {
  const lines = lineBoards();
  assert.equal(lines.length, 135);
  for (const board of lines) {
    assert.equal(checkBoard(board), null);
    const pegs = pegCount(startState(board));
    assert.ok(pegs >= 3 && pegs <= 6);
    assert.ok([1, 3].includes(board.rows.length));
    assert.ok(bruteReach(board.rows).finals.length > 0, board.rows.join('/'));
  }
  assert.ok(lines.some((board) => board.rows.length === 1) && lines.some((board) => board.rows.length === 3));
  const shapes = shapeBoards();
  for (const board of shapes) {
    const holes = holeCount(board);
    assert.ok(holes >= 6 && holes <= 10, board.rows.join('/'));
    assert.equal(holes - pegCount(startState(board)), 1);
    walks(board, board.rows.join('/'));
  }
  // 모양마다 처음 빈칸은 다른 방법으로 찾은 되는 빈칸과 같다(돌리지 않은 모양)
  for (const rows of [...SMALL_SHAPES, ...PICK_SHAPES.slice(0, 6)]) {
    const board = { rows, target: null, pick: true };
    const expected = layout(board).cells.flatMap((cell, at) => (bruteReach(emptyAt(rows, cell)).finals.length > 0 ? [at] : []));
    assert.deepEqual(solveOnce(board).starts, expected, rows.join('/'));
  }
  const picks = pickBoards();
  assert.ok(picks.length >= 40);
  for (const board of picks) {
    assert.equal(board.pick, true);
    const { starts } = solveOnce(board);
    assert.ok(starts.length > 0 && starts.length < holeCount(board), board.rows.join('/'));
    walks(board, board.rows.join('/'));
  }
});

test('판 모음: 4단계 깃발 구멍. 되는 판은 깃발 구멍에서 끝나고, 안 되는 판은 무늬로 막혀 있다. 처음 빈칸은 늘 하나만 남길 수 있는 빈칸이다', () => {
  const { yes, no } = targetBoards();
  assert.ok(yes.length > 100 && no.length > 100);
  for (const board of yes) walks(board, `${board.rows.join('/')} ${board.target}`);
  for (const board of no) {
    blocked(board, `${board.rows.join('/')} ${board.target}`);
    assert.equal(solve({ ...board, target: null }).possible, true);
  }
  // 하나가 남는 구멍은 다른 방법으로 펼친 것과 같다(돌리지 않은 모양의 처음 빈칸마다)
  for (const rows of TARGET_SHAPES) {
    for (const cell of layout({ rows }).cells) {
      const begin = emptyAt(rows, cell);
      const finals = bruteReach(begin).finals;
      if (finals.length === 0) continue;
      for (const goal of layout({ rows }).cells) {
        const board = { rows: begin, target: goal, pick: false };
        const inYes = yes.some((item) => item.rows.join('/') === begin.join('/') && item.target.join() === goal.join());
        assert.equal(inYes, finals.includes(goal.join(',')), `${begin.join('/')} ${goal}`);
        if (!inYes) assert.equal(no.some((item) => item.rows.join('/') === begin.join('/') && item.target.join() === goal.join()), blockOf(board, startState(board)) === 'target');
      }
    }
  }
});

test('판 모음: 5단계 큰 판. 적어 둔 되는 빈칸은 다른 방법으로 끝까지 가고, 안 되는 판은 무늬로 막혀 있다(작은 것은 모든 경우를 펼쳐도 하나가 남지 않는다)', () => {
  for (const shape of BIG_SHAPES) {
    const holes = holeCount({ rows: shape.rows });
    assert.ok(holes >= 16 && holes <= 24, shape.rows.join('/'));
    assert.ok(shape.rows.length <= 7 && shape.rows[0].length <= 7);
    const cells = shape.good ? shape.good.map((text) => [Number(text[0]), Number(text[1])]) : layout({ rows: shape.rows }).cells;
    for (const cell of cells) walks({ rows: emptyAt(shape.rows, cell), target: null, pick: false }, `${shape.rows.join('/')} ${cell}`);
  }
  const { yes, no } = bigBoards();
  assert.ok(yes.length > 150 && no.length >= 30);
  for (const board of yes) assert.equal(blockOf(board, startState(board)), null);
  let spread = 0;
  for (const board of no) {
    blocked(board, board.rows.join('/'));
    if (holeCount(board) <= 18 && spread < 6) {
      spread += 1;
      assert.equal(bruteReach(board.rows).finals.length, 0, board.rows.join('/'));
    }
  }
  assert.equal(spread, 6);
});

test('첫 판: 1단계는 한 줄 네 구멍(뛸 것이 하나씩뿐), 2·3단계는 구멍 여섯·일곱 개, 처음 만나는 안 되는 판(4단계 2번)은 구멍 여덟 개의 문 모양', () => {
  const first = generateBoard(1, 1).board;
  assert.deepEqual(first.rows, ['o_oo']);
  assert.deepEqual(generateBoard(1, 7, { small: true }).board, first);
  assert.equal(bruteReach(first.rows).states, 3);
  assert.equal(holeCount(generateBoard(2, 1).board), 6);
  assert.equal(holeCount(generateBoard(3, 1).board), 7);
  assert.equal(generateBoard(3, 1).board.pick, true);
  const no = generateBoard(4, 2).board;
  assert.deepEqual(no, FIRST_NO);
  assert.equal(holeCount(no), 8);
  blocked(no, '4단계 2번');
  // 그 판의 무늬마다의 말 수는 2, 2, 3이고, 하나가 남는 구멍은 위 줄 셋째 구멍(네모) 하나뿐이다
  assert.deepEqual(bruteCounts(no.rows), [2, 2, 3]);
  assert.deepEqual(bruteReach(no.rows).finals, ['0,2']);
  assert.equal(patternAt(0, 0), 0);
  assert.ok(targetBoards().no.some((board) => board.rows.join('/') === no.rows.join('/') && board.target.join() === no.target.join()));
});

test('판마다: 규격에 맞고, 같은 번호는 같은 판, 안 되는 판은 4·5단계에만 셋에 하나(연달아 나오지 않는다), 누르는 칸이 넉넉한 크기', () => {
  for (let level = 1; level <= TOP_LEVEL; level++) {
    const rung = rungOf(level);
    let last = true;
    for (const seed of SEEDS) {
      const where = `${level}단계 ${seed}번`;
      const { board } = generateBoard(level, seed);
      assert.equal(checkBoard(board), null, where);
      assert.deepEqual(generateBoard(level, seed).board, board, where);
      assert.ok(board.rows.length <= 7 && board.rows[0].length <= 8, where);
      const solved = solveOnce(board);
      assert.equal(solved.possible, !impossibleAt(rung, seed), where);
      assert.ok(last || solved.possible, `${where}: 안 되는 판이 연달아`);
      last = solved.possible;
      assert.equal(board.pick, rung.mode === 'start', where);
      assert.equal(board.target !== null, rung.mode === 'target', where);
      if (rung.mode === 'line') assert.equal(board.rows.length === 1, seed % 2 === 1, where);
    }
    assert.equal(SEEDS.some((seed) => impossibleAt(rung, seed)), rung.mixesNo);
  }
});

test('다음 판 번호는 방금 한 판과 다른 판을 낸다', () => {
  for (let level = 1; level <= TOP_LEVEL; level++) {
    for (const seed of [1, 2, 3, 4, 5]) {
      const next = nextSeed(level, seed);
      assert.ok(next > seed);
      assert.notDeepEqual(generateBoard(level, next).board, generateBoard(level, seed).board);
    }
  }
});

test('더 작은 판: 같은 종류에서 구멍(1단계는 말)이 더 적은 판. 되는 판에서는 되는 판만, 안 되는 판에서는 되는 판부터 무늬로 막힌 판과 번갈아 낸다', () => {
  let none = 0;
  for (let level = 1; level <= TOP_LEVEL; level++) {
    const mode = rungOf(level).mode;
    for (const seed of SEEDS.slice(0, 20)) {
      const where = `${level}단계 ${seed}번`;
      const { board } = generateBoard(level, seed);
      const origin = { mode, board };
      const from = solveOnce(board);
      for (const turn of [0, 1, 2, 3]) {
        const small = smallerPegjump(origin, turn);
        if (small === null) {
          none += turn === 0 ? 1 : 0;
          continue;
        }
        const item = small.board;
        assert.equal(checkBoard(item), null, where);
        assert.equal(kindOf(item), kindOf(board), where);
        if (mode === 'line') assert.ok(pegCount(startState(item)) < pegCount(startState(board)), where);
        else assert.ok(holeCount(item) < holeCount(board), where);
        const solved = solveOnce(item);
        if (from.possible || turn % 2 === 0) walks(item, `${where} ${turn}번째`);
        else blocked(item, `${where} ${turn}번째`);
        assert.deepEqual(smallerPegjump(origin, turn), small, where);
        assert.equal(solved.possible, from.possible || turn % 2 === 0, where);
      }
    }
  }
  // 가장 작은 판에는 없다(1단계 첫 판, 4단계 2번의 문 모양)
  assert.equal(smallerPegjump({ mode: 'line', board: generateBoard(1, 1).board }), null);
  assert.equal(smallerPegjump({ mode: 'target', board: FIRST_NO }), null);
  assert.equal(smallerPegjump({ mode: 'line', board: null }), null);
  assert.ok(none > 0 && none < 60, `없는 판 ${none}개`);
  // 같은 판에는 늘 같은 작은 판들이 나온다
  const origin = { mode: 'big', board: generateBoard(5, 2).board };
  assert.deepEqual(smallBoards(origin), smallBoards({ ...origin }));
});
