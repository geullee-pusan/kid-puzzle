// 대각선이 지나는 칸의 사다리와 판 내기를 점검한다: 단계의 꼴, 같은 번호는 같은 판, 단계마다 판의 크기와 꼭짓점,
// 같은 수 찾기의 답(선을 따라가며 센 다른 방법으로 다시 구한다), 칸 누르기 판의 칸 크기, 더 작은 판.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { BASIC_SIZES, BIG_SIZES, LADDER, MAKE_LEVEL, TOP_LEVEL, generateBoard, madeBoard, nextSeed, rungOf, smallBoards, smallSizes } from '../src/core/diagonal-ladder.js';
import { SAME_OPTIONS, TAP_MAX_H, TAP_MAX_W, checkBoard, solve, stepsOf, tapFits } from '../src/core/diagonal.js';
import { SMALLER, smallerDiagonal } from '../src/core/smaller.js';
import { bruteGcd, bruteWalk } from './helpers/brute-diagonal.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SEEDS = Array.from({ length: 60 }, (_, index) => index + 1);
const TURNS = [0, 1, 2, 3];
/** 선을 따라가며 센 칸 수(같은 크기는 한 번만 센다) */
const memo = new Map();
const walked = (w, h) => {
  const key = `${w}x${h}`;
  if (!memo.has(key)) memo.set(key, bruteWalk(w, h));
  return memo.get(key);
};

test('사다리: 다섯 단계와 직접 만들기, 기본·응용·도전', () => {
  assert.deepEqual(
    LADDER.map((rung) => [rung.level, rung.tag, rung.mode]),
    [
      [1, 'basic', 'tap'],
      [2, 'basic', 'points'],
      [3, 'applied', 'table'],
      [4, 'applied', 'big'],
      [5, 'challenge', 'same'],
      [6, 'challenge', 'make'],
    ],
  );
  assert.equal(TOP_LEVEL, 5);
  assert.equal(MAKE_LEVEL, 6);
  assert.throws(() => rungOf(7));
  assert.throws(() => generateBoard(6, 1));
  assert.throws(() => generateBoard(1, 0));
  // 정해 둔 첫 판들
  assert.deepEqual(generateBoard(1, 1).board, { kind: 'tap', w: 3, h: 2, guess: false });
  assert.deepEqual(generateBoard(1, 2).board, { kind: 'tap', w: 3, h: 3, guess: false });
  assert.deepEqual(generateBoard(1, 3).board, { kind: 'tap', w: 1, h: 4, guess: false });
  assert.deepEqual(generateBoard(1, 9, { small: true }).board, { kind: 'tap', w: 3, h: 2, guess: false });
  assert.deepEqual(generateBoard(2, 1).board, { kind: 'tap', w: 4, h: 2, guess: true });
  assert.deepEqual(generateBoard(3, 1).board, { kind: 'table', rows: [[3, 2], [4, 2], [4, 3], [6, 3]], guesses: [[7, 5], [9, 6]] });
  assert.deepEqual(generateBoard(4, 1).board, { kind: 'lock', w: 12, h: 8 });
  assert.deepEqual(generateBoard(5, 1).board, { kind: 'same', w: 8, h: 6, options: [[9, 6], [7, 7], [9, 5], [12, 12], [10, 6]] });
  // 2단계 첫 판 4×2: 가로 + 세로 − 1인 5칸이 아니라 4칸이다
  assert.equal(walked(4, 2).count, 4);
  // 직접 만든 크기: 칸 누르기에 들어가면 칸 누르기, 아니면 맞히기
  assert.deepEqual(madeBoard(10, 8), { kind: 'tap', w: 10, h: 8, guess: false });
  assert.deepEqual(madeBoard(11, 3), { kind: 'lock', w: 11, h: 3 });
});

test('판 번호 1~60: 쓸 수 있는 판이고 같은 번호는 같은 판이다. 단계마다 크기와 꼭짓점이 정한 대로다', () => {
  for (let level = 1; level <= TOP_LEVEL; level++) {
    const rung = rungOf(level);
    for (const seed of SEEDS) {
      const where = `${level}단계 ${seed}번`;
      const made = generateBoard(level, seed);
      const { board } = made;
      assert.equal(checkBoard(board), null, where);
      assert.deepEqual(generateBoard(level, seed), made, where);
      assert.equal(board.kind, rung.kinds[0], where);
      const g = (w, h) => bruteGcd(w, h);
      if (rung.mode === 'tap') {
        assert.equal(board.guess, false, where);
        // 정사각형, 한 줄 띠, 함께 나누어떨어지지 않는 판뿐이다(꼭짓점을 지나는 직사각형은 2단계에서)
        assert.ok(board.w === board.h || g(board.w, board.h) === 1, where);
        assert.ok(BASIC_SIZES.some(([w, h]) => w === board.w && h === board.h), where);
      }
      if (rung.mode === 'points') {
        assert.equal(board.guess, true, where);
        assert.notEqual(board.w, board.h, where);
        // 셋에 둘은 판 안쪽의 꼭짓점을 지나고, 셋에 하나(판 번호가 3의 배수)는 지나지 않는다
        assert.equal(walked(board.w, board.h).hits.length === 0, seed % 3 === 0, where);
        assert.ok(walked(board.w, board.h).count <= 14, where);
      }
      if (rung.mode === 'table') {
        assert.equal(board.rows.length, 4, where);
        assert.equal(board.guesses.length, 2, where);
        assert.equal(board.rows.filter(([w, h]) => g(w, h) === 1).length, 2, where);
        assert.equal(g(...board.guesses[0]), 1, where);
        assert.ok(g(...board.guesses[1]) >= 2, where);
        // 표의 줄은 가로가 짧은 것부터
        for (let index = 1; index < board.rows.length; index++) assert.ok(board.rows[index - 1][0] <= board.rows[index][0], where);
        assert.deepEqual(solve(board).steps.map((item) => item.count), stepsOf(board).map(({ w, h }) => walked(w, h).count), where);
      }
      if (rung.mode === 'big') {
        // 칸을 누르기에는 큰 판이다
        assert.ok(!tapFits(board.w, board.h), where);
        assert.ok(BIG_SIZES.some(([w, h]) => w === board.w && h === board.h), where);
        assert.equal(solve(board).count, walked(board.w, board.h).count, where);
      }
      if (rung.mode === 'same') {
        assert.equal(board.options.length, SAME_OPTIONS, where);
        assert.ok(g(board.w, board.h) >= 2, where);
        const n = walked(board.w, board.h).count;
        const answer = board.options.flatMap(([w, h], at) => (walked(w, h).count === n ? [at] : []));
        assert.deepEqual(solve(board).answer, answer, where);
        assert.ok(answer.length >= 2 && answer.length <= 3, `${where}: 같은 판 ${answer.length}개`);
        // 가로를 세로보다 길게(같게) 놓고, 가로와 세로가 바뀐 것만 같은 판은 없다
        for (const [w, h] of board.options) assert.ok(w >= h && h >= 3, where);
      }
    }
  }
});

test('다음 판 번호: 방금 한 판과 같은 판이 나오는 번호는 건너뛴다', () => {
  for (let level = 1; level <= TOP_LEVEL; level++) {
    for (const seed of SEEDS.slice(0, 20)) {
      const next = nextSeed(level, seed);
      assert.ok(next > seed);
      assert.notDeepEqual(generateBoard(level, next).board, generateBoard(level, seed).board, `${level}단계 ${seed}번`);
    }
  }
  assert.equal(nextSeed(MAKE_LEVEL, 3), 4);
});

test('화면: 가장 큰 칸 누르기 판(가로 10칸, 세로 8칸)에서도 칸이 44픽셀보다 크다', () => {
  const board = readFileSync(resolve(ROOT, 'src/ui/diagonal-board.js'), 'utf8');
  const unit = Number(board.match(/const UNIT = (\d+);/)[1]);
  const edge = Number(board.match(/const EDGE = (\d+);/)[1]);
  // 판 칸은 1180×820 화면에서 가로 490픽셀, 높이 430픽셀쯤이다(규칙 글이 왼쪽 칸에 있다). 높이를 380픽셀로 잡아도
  const px = Math.min(490 / (TAP_MAX_W * unit + 2 * edge), 380 / (TAP_MAX_H * unit + 2 * edge));
  assert.ok(unit * px >= 44, `칸 ${unit * px}`);
  // 같은 수 찾기의 판 카드도 44픽셀보다 크다(높이 140픽셀)
  const css = readFileSync(resolve(ROOT, 'src/app.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.match(css, /\n\.dx-option \{[^}]*min-height: 140px/);
});

test('더 작은 판: 같은 꼴의 더 작은 크기를 칸 누르기로 낸다(띠는 띠, 정사각형은 정사각형, 꼭짓점을 지나는 판은 줄인 모양, 아닌 판은 아닌 판)', () => {
  assert.equal(SMALLER.diagonal, smallerDiagonal);
  let none = 0;
  const kindOf = (w, h) => (w === 1 || h === 1 ? 'strip' : w === h ? 'square' : bruteGcd(w, h) > 1 ? 'scaled' : 'plain');
  for (let level = 1; level <= TOP_LEVEL; level++) {
    for (const seed of SEEDS.slice(0, 30)) {
      const { board } = generateBoard(level, seed);
      const where = `${level}단계 ${seed}번`;
      const origin = { mode: rungOf(level).mode, board };
      const lists = smallBoards(origin);
      assert.deepEqual(lists.no, [], where);
      const sizes = board.kind === 'table' ? board.guesses : [[board.w, board.h]];
      for (const turn of TURNS) {
        const small = smallerDiagonal(origin, turn);
        assert.deepEqual(smallerDiagonal(origin, turn), small, where);
        if (!small) {
          assert.equal(lists.yes.length, 0, where);
          none += turn === 0 ? 1 : 0;
          continue;
        }
        const next = small.board;
        assert.equal(checkBoard(next), null, where);
        assert.equal(next.kind, 'tap', where);
        assert.equal(next.guess, board.kind === 'tap' ? board.guess : false, where);
        assert.ok(walked(next.w, next.h).count >= 2, where);
        // 원래 크기(표는 짐작할 크기 가운데 하나)보다 작고 꼴이 같다
        const from = sizes.find(([w, h]) => next.w * next.h < w * h && (kindOf(w, h) === kindOf(next.w, next.h) || (kindOf(w, h) === 'scaled' && next.w * h === next.h * w)));
        assert.ok(from, `${where}: ${next.w}×${next.h}`);
        if (kindOf(...from) === 'scaled') assert.equal(next.w * from[1], next.h * from[0], `${where}: 줄인 모양`);
      }
    }
  }
  // 더 줄일 수 없는 판: 3×2, 2×2, 1×2
  assert.equal(smallerDiagonal({ mode: 'tap', board: { kind: 'tap', w: 3, h: 2, guess: false } }), null);
  assert.equal(smallerDiagonal({ mode: 'tap', board: { kind: 'tap', w: 2, h: 2, guess: false } }), null);
  assert.equal(smallerDiagonal({ mode: 'tap', board: { kind: 'tap', w: 1, h: 2, guess: false } }), null);
  // 큰 판 12×8은 3×2, 그다음 6×4. 같은 수 찾기의 8×6은 4×3
  assert.deepEqual(smallSizes(12, 8), [[3, 2], [6, 4]]);
  assert.deepEqual(smallerDiagonal({ mode: 'big', board: { kind: 'lock', w: 12, h: 8 } }, 1).board, { kind: 'tap', w: 6, h: 4, guess: false });
  assert.deepEqual(smallerDiagonal({ mode: 'same', board: generateBoard(5, 1).board }, 0).board, { kind: 'tap', w: 4, h: 3, guess: false });
  // 함께 나누어떨어지지 않는 큰 판(17×10)은 두 쪽이 모두 짧은 그런 판, 정사각형은 한 칸 작은 정사각형
  assert.ok(smallSizes(17, 10).every(([w, h]) => w < 17 && h < 10 && bruteGcd(w, h) === 1 && tapFits(w, h)));
  assert.deepEqual(smallSizes(5, 5), [[4, 4], [3, 3]]);
  assert.deepEqual(smallSizes(1, 5), [[1, 4], [1, 3]]);
  // 직접 만든 큰 판(20×18)은 줄인 모양 10×9가 칸 누르기에 들어가지 않아 한 번 더 줄인다
  assert.deepEqual(smallSizes(20, 18), [[9, 8], [9, 7]]);
  assert.equal(smallerDiagonal({ board: null }), null);
  assert.ok(none > 0 && none < 30, `없는 판 ${none}개`);
});
