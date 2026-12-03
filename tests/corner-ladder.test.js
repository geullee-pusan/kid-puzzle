// 구석으로 가는 말의 사다리: 판마다 단계의 조건에 맞는지, 더 작은 판, 직접 만들기에서 선생님이 하는 말(madeAnswer)을 다른 방법으로 다시 따진다.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { LADDER, MAKE_LEVEL, TOP_LEVEL, boardOf, checkTask, generateBoard, madeAnswer, nextSeed, rungOf, smallBoards } from '../src/core/corner-ladder.js';
import { checkBoard, colorsOf, solve } from '../src/core/corner.js';
import { createRng, randInt, seedFrom } from '../src/core/rng.js';
import { fill } from '../src/core/text.js';
import { SMALLER, smallerCorner } from '../src/core/smaller.js';
import { allEndings, allGames, bruteColors, patternColors, reaches, spotOf } from './helpers/brute-corner.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const T = JSON.parse(readFileSync(resolve(ROOT, 'src/content/corner.json'), 'utf8'));

const itemsOf = (rung) => [rung.first, ...rung.boards, rung.small].map(boardOf);
/** 다른 방법으로: 먼저 옮기는 쪽이 이기는가 */
const firstWins = (board) => allGames(board, spotOf(board, board.start));
/** 아이의 자리가 잘 두면 이기는 자리인가 */
const kidWins = (board) => (board.first === 'kid') === firstWins(board);

test('사다리: 여섯 단계(맨 위는 직접 만들기)이고, 모든 판이 규격에 맞고 구석까지 못 가는 칸이 없다', () => {
  assert.deepEqual(LADDER.map((rung) => rung.mode), ['walk', 'paint', 'rook', 'blocked', 'queen', 'make']);
  assert.deepEqual(LADDER.map((rung) => rung.tag), ['basic', 'applied', 'applied', 'applied', 'challenge', 'challenge']);
  assert.equal(TOP_LEVEL, 5);
  assert.equal(MAKE_LEVEL, 6);
  assert.throws(() => rungOf(9));
  assert.throws(() => generateBoard(6, 1));
  for (const rung of LADDER.filter((item) => item.boards)) {
    for (const board of itemsOf(rung)) {
      assert.equal(checkTask(board), null, JSON.stringify(board));
      for (let cell = 0; cell < board.rows * board.cols; cell++) if (!board.blocked.includes(cell)) assert.ok(reaches(board, cell));
      // 풀이 프로그램과 다른 방법의 색이 같다
      assert.deepEqual(colorsOf(board), bruteColors(board), JSON.stringify(board));
      assert.ok(board.rows <= 6 && board.cols <= 6);
    }
  }
});

test('1단계 한 칸씩: 판이 차례를 정해 주고, 맨 처음 판은 어떻게 옮겨도 아이가 구석에 놓는다. 셋에 하나쯤은 어떻게 옮겨도 선생님이 이긴다', () => {
  const rung = rungOf(1);
  const items = itemsOf(rung);
  for (const board of items) {
    assert.equal(board.move, 'step');
    assert.equal(board.task, 'play');
    assert.ok(board.first === 'kid' || board.first === 'teacher');
    assert.equal(board.blocked.length, 0);
    // 어떻게 옮겨도 이기는 쪽이 같다(한 칸씩 가는 말)
    const endings = new Set(allEndings(board, board.first));
    assert.equal(endings.size, 1, JSON.stringify(board));
  }
  const first = boardOf(rung.first);
  assert.deepEqual([...new Set(allEndings(first, first.first))], ['kid']);
  assert.deepEqual([first.rows, first.cols, first.first], [3, 3, 'teacher']);
  const lose = rung.boards.map(boardOf).filter((board) => !kidWins(board)).length;
  assert.ok(lose >= 2 && lose <= Math.ceil(rung.boards.length / 2), `${lose}/${rung.boards.length}`);
  // 수준 맞추기의 작은 판은 아이가 이기는 판이다
  assert.ok(kidWins(boardOf(rung.small)));
});

test('2단계 이기는 칸 칠하기: 한 칸씩 가는 말의 칠하는 판(바둑판 무늬)', () => {
  for (const board of itemsOf(rungOf(2))) {
    assert.deepEqual([board.move, board.task, board.blocked.length, board.first], ['step', 'paint', 0, null]);
    assert.deepEqual(colorsOf(board), patternColors(board));
  }
});

test('3단계 멀리 가는 말: 곧게 가는 말. 두는 판은 옮기기 전에 고르고, 셋에 하나쯤은 나중에 옮기는 쪽이 이긴다. 칠하는 판이 섞인다', () => {
  const items = itemsOf(rungOf(3));
  for (const board of items) {
    assert.equal(board.move, 'rook');
    assert.equal(board.blocked.length, 0);
    assert.equal(board.first, null);
  }
  const plays = items.filter((board) => board.task === 'play');
  const paints = items.filter((board) => board.task === 'paint');
  assert.ok(paints.length >= 3);
  const second = plays.filter((board) => !firstWins(board)).length;
  assert.ok(second >= 2 && second * 2 <= plays.length, `${second}/${plays.length}`);
  // 맨 처음 판은 비스듬한 줄 위에서 시작한다(먼저 옮기면 진다)
  assert.equal(firstWins(boardOf(rungOf(3).first)), false);
});

test('4단계 막힌 칸이 있는 판: 판마다 빗금 칸이 있다. 곧게 가는 말의 판은 비스듬한 줄이 깨지고(구석을 잘라 낸 판 하나만 그대로), 한 칸씩 가는 말의 판은 바둑판 무늬 그대로다', () => {
  const items = itemsOf(rungOf(4));
  for (const board of items) {
    assert.ok(board.blocked.length > 0);
    const pattern = patternColors(board);
    const colors = colorsOf(board);
    const differs = colors.some((color, cell) => color !== null && color !== pattern[cell]);
    // 오른쪽 아래 귀퉁이를 잘라 낸 판(빗금 칸이 모두 비스듬한 줄의 오른쪽 아래에 있다)은 이 사다리에서 줄이 그대로인 판이다
    const cutAway = board.blocked.every((cell) => cell % board.cols > (board.rows - 1 - Math.floor(cell / board.cols)) + (board.cols - board.rows));
    if (board.move === 'rook') assert.equal(differs, !cutAway, JSON.stringify(board));
    else assert.ok(!differs, JSON.stringify(board));
  }
  assert.ok(items.some((board) => board.move === 'step'));
  assert.equal(items.filter((board) => board.move === 'rook' && colorsOf(board).every((color, cell) => color === null || color === patternColors(board)[cell])).length, 1);
  assert.ok(items.filter((board) => board.task === 'paint').length > items.filter((board) => board.task === 'play').length);
  // 맨 처음 판: 빗금 칸 하나로 처음 칸(비스듬한 줄 위)이 지는 칸이 된다
  const first = boardOf(rungOf(4).first);
  assert.equal(patternColors(first)[first.start], 'win');
  assert.equal(colorsOf(first)[first.start], 'lose');
});

test('5단계 비스듬히도 가는 말: 칠하는 판과 두는 판이 섞이고, 칠하는 판의 이기는 칸은 줄로 서지 않는다', () => {
  const items = itemsOf(rungOf(5));
  for (const board of items) {
    assert.equal(board.move, 'queen');
    assert.equal(board.blocked.length, 0);
  }
  const plays = items.filter((board) => board.task === 'play');
  assert.ok(plays.length >= 3);
  assert.ok(plays.some((board) => !firstWins(board)) && plays.some((board) => firstWins(board)));
  // 6×6 판에는 이기는 칸이 다섯이고(구석, 1과 2, 3과 5 자리), 곧게 가는 말의 비스듬한 줄과 겹치는 것은 구석뿐이다
  const six = items.find((board) => board.rows === 6 && board.cols === 6 && board.task === 'paint');
  const wins = solve(six).wins;
  assert.equal(wins.length, 5);
  const rook = colorsOf({ ...six, move: 'rook' });
  assert.deepEqual(wins.filter((cell) => rook[cell] === 'win'), [six.cols - 1]);
});

test('판 내기: 같은 번호는 같은 판이고, 판 번호 1은 첫 판, 다음 번호는 방금 판과 다른 판이다', () => {
  for (let level = 1; level <= TOP_LEVEL; level++) {
    const rung = rungOf(level);
    assert.deepEqual(generateBoard(level, 1).board, boardOf(rung.first));
    assert.deepEqual(generateBoard(level, 1, { small: true }).board, boardOf(rung.small));
    for (let seed = 1; seed <= 25; seed++) {
      const made = generateBoard(level, seed);
      assert.deepEqual(made, generateBoard(level, seed));
      assert.deepEqual(made.solution, solve(made.board));
      const next = nextSeed(level, seed);
      assert.notDeepEqual(generateBoard(level, next).board, made.board);
    }
  }
});

test('더 작은 판: 같은 단계, 같은 가는 법, 같은 할 일이고 칸이 더 적다. 직접 만든 판은 더 작은 빈 판이다. 틀이 이 형식의 더 작은 판을 안다', () => {
  const cells = (board) => board.rows * board.cols - board.blocked.length;
  for (const rung of LADDER.filter((item) => item.boards)) {
    for (const board of itemsOf(rung)) {
      const list = smallBoards({ mode: rung.mode, board });
      for (const item of list) {
        assert.equal(checkTask(item), null);
        assert.ok(cells(item) < cells(board));
        assert.equal(item.move, board.move);
        assert.equal(item.task, board.task);
        if (board.task === 'paint' || board.first === null) assert.equal(item.first, null);
        else assert.ok(item.first === 'kid' || item.first === 'teacher');
      }
      const small = smallerCorner({ mode: rung.mode, board }, 0);
      assert.equal(small === null, list.length === 0);
      if (small) assert.deepEqual(small.board, list[0]);
    }
  }
  const made = { rows: 6, cols: 6, move: 'queen', blocked: [10], start: 30, first: null, task: 'paint' };
  const list = smallBoards({ mode: 'made', board: made });
  assert.ok(list.length >= 3);
  for (const item of list) assert.deepEqual([item.move, item.task, item.blocked.length, item.first], ['queen', 'paint', 0, null]);
  assert.equal(smallerCorner({ mode: 'made', board: { ...made, rows: 2, cols: 3, blocked: [], start: 3 } }, 0), null);
  assert.equal(SMALLER.corner, smallerCorner);
});

/** madeAnswer의 말을 대본으로 채운다 */
const spoken = (board) => madeAnswer(board).parts.map(([key, values]) => fill(T.make[key], values));

test('직접 만들기: 선생님의 말은 madeAnswer가 정한다. 여러 판에 불러 보면 열쇠가 대본에 있고, 말한 사실이 다른 방법으로 구한 것과 같다', () => {
  const rng = createRng(seedFrom('corner-made'));
  let cut = 0;
  let second = 0;
  for (let i = 0; i < 300; i++) {
    const rows = randInt(rng, 2, 7);
    const cols = randInt(rng, 2, 7);
    const move = ['step', 'rook', 'queen'][randInt(rng, 0, 2)];
    const n = rows * cols;
    const blocked = [...new Set(Array.from({ length: randInt(rng, 0, 6) }, () => randInt(rng, 0, n - 1)))].filter((cell) => cell !== cols - 1).sort((a, b) => a - b);
    const open = Array.from({ length: n }, (_, cell) => cell).filter((cell) => cell !== cols - 1 && !blocked.includes(cell));
    if (open.length === 0) continue;
    const board = { rows, cols, move, blocked, start: open[randInt(rng, 0, open.length - 1)], first: null };
    const answer = madeAnswer(board);
    for (const [key, values] of answer.parts) {
      assert.ok(T.make[key], key);
      assert.ok(fill(T.make[key], values).length > 0);
    }
    if (checkBoard(board) === 'cut') {
      cut += 1;
      assert.equal(answer.ok, false);
      const theirs = open.concat(board.start).filter((cell, at, all) => all.indexOf(cell) === at && !reaches(board, cell));
      assert.deepEqual(answer.parts, [['cut', { n: theirs.length }]]);
      continue;
    }
    assert.equal(answer.ok, true);
    const wins = bruteColors(board);
    const first = firstWins(board);
    if (!first) second += 1;
    assert.equal(answer.parts[0][0], first ? 'start-lose' : 'start-win');
    const winsLine = answer.parts.find(([key]) => key === 'wins');
    assert.equal(winsLine[1].n, wins.filter((color) => color === 'win').length);
    const moves = answer.parts.find(([key]) => key === 'first-moves');
    assert.equal(Boolean(moves), first);
    if (moves) assert.ok(moves[1].n >= 1);
    assert.equal(Boolean(answer.parts.find(([key]) => key === 'steps')), move === 'step');
  }
  assert.ok(cut > 10 && second > 10, `${cut} ${second}`);
  assert.deepEqual(madeAnswer({ rows: 3, cols: 3, move: 'rook', blocked: [], start: 2, first: null }).parts, [['not-yet', {}]]);
  assert.deepEqual(spoken({ rows: 4, cols: 4, move: 'rook', blocked: [], start: 12, first: null }), [T.make['start-win'], fill(T.make.wins, { n: 4 })]);
  assert.deepEqual(spoken({ rows: 3, cols: 4, move: 'step', blocked: [], start: 8, first: null }), [T.make['start-lose'], fill(T.make['first-moves'], { n: 2 }), fill(T.make.wins, { n: 6 }), fill(T.make.steps, { n: 5 })]);
});
