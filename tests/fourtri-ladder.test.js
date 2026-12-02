// 삼각형 네 개 놓기의 사다리와 판 내기, 직접 만들기의 말, 더 작은 판 점검.
// 놓는 방법의 수는 겹친 넓이로 따지는 다른 코드(tests/helpers/brute-fourtri.js)로 다시 센다.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { BIG_SETS, BOTH_SETS, GUESS_SETS, LADDER, MAKE_FIRST, MAKE_LEVEL, SMALL_FIRST, TILT_SETS, TOP_LEVEL, TWO_SETS, generateBoard, madeAnswer, madeBoard, nextSeed, rungOf, smallBoards } from '../src/core/fourtri-ladder.js';
import { LIMITS, checkBoard, emptyOf, sameBoard } from '../src/core/fourtri.js';
import { smallerFourtri } from '../src/core/smaller.js';
import { fill } from '../src/core/text.js';
import { allArrangements } from './helpers/brute-fourtri.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const T = JSON.parse(readFileSync(resolve(ROOT, 'src/content/fourtri.json'), 'utf8'));
const SEEDS = Array.from({ length: 13 }, (_, index) => index + 1);
const RUNGS = LADDER.filter((rung) => rung.mode !== 'make');

test('사다리: 여섯 단계, 맨 위는 직접 만들기. 단계의 종류와 표시', () => {
  assert.deepEqual(LADDER.map((rung) => rung.mode), ['tilt', 'two', 'both', 'guess', 'big', 'make']);
  assert.deepEqual(LADDER.map((rung) => rung.tag), ['basic', 'basic', 'applied', 'applied', 'challenge', 'challenge']);
  assert.equal(TOP_LEVEL, 5);
  assert.equal(MAKE_LEVEL, 6);
  assert.throws(() => generateBoard(6, 1));
  assert.throws(() => generateBoard(1, 0));
  assert.throws(() => rungOf(9));
});

test('판 모음: 첫 판은 1칸과 2칸(3×3 판, 빈 곳 5칸)이고, 2단계 첫 판은 같은 삼각형이다. 5단계 첫 판은 3칸과 4칸(빈 곳 25칸)', () => {
  for (const [a, b] of [...TILT_SETS, ...TWO_SETS, ...BOTH_SETS, ...GUESS_SETS, ...BIG_SETS]) {
    assert.ok(a >= LIMITS.min && b <= LIMITS.max && a <= b, `${a},${b}`);
    // 판(왼쪽)과 쟁반(오른쪽)이 1180×820 화면의 판 칸에 들어가도록 판은 7×7까지
    assert.ok(a + b <= 7, `${a},${b}`);
  }
  assert.deepEqual(TILT_SETS[0], [1, 2]);
  assert.deepEqual(TWO_SETS[0], TILT_SETS[0]);
  assert.deepEqual(BIG_SETS[0], [3, 4]);
  assert.equal(emptyOf({ a: 3, b: 4 }), 25);
  // 두 변이 같은 삼각형은 큰 삼각형 단계에만 있다
  assert.ok(BIG_SETS.some(([a, b]) => a === b));
  for (const [a, b] of [...TILT_SETS, ...TWO_SETS, ...BOTH_SETS, ...GUESS_SETS]) assert.notEqual(a, b);
  // 짐작하기는 앞 단계에서 비스듬한 정사각형을 놓아 보지 않은 삼각형을 먼저 낸다
  assert.ok(!TILT_SETS.slice(0, 1).some((size) => size.join() === GUESS_SETS[0].join()));
  assert.deepEqual(SMALL_FIRST, [1, 1]);
});

test('판 내기: 단계마다 같은 번호는 늘 같은 판이고, 판의 값과 만들 모양이 단계와 맞다', () => {
  const goals = { tilt: ['tilt'], two: ['two'], both: ['tilt', 'two'], guess: ['tilt'], big: ['tilt', 'two'] };
  for (const rung of RUNGS) {
    for (const seed of SEEDS) {
      const { board } = generateBoard(rung.level, seed);
      assert.equal(checkBoard(board), null);
      assert.equal(board.kind, rung.mode);
      assert.deepEqual(board.goals, goals[rung.mode]);
      assert.equal(board.guess, rung.mode === 'guess');
      assert.deepEqual(generateBoard(rung.level, seed), generateBoard(rung.level, seed));
    }
    // 첫 바퀴에 모음의 판이 다 나온다
    const first = SEEDS.slice(0, 4).map((seed) => generateBoard(rung.level, seed).board);
    assert.equal(new Set(first.map((board) => `${board.a},${board.b}`)).size, 4);
  }
  assert.deepEqual(generateBoard(1, 1).board, { kind: 'tilt', a: 1, b: 2, goals: ['tilt'], guess: false });
  assert.deepEqual(generateBoard(1, 1, { small: true }).board, { kind: 'tilt', a: 1, b: 1, goals: ['tilt'], guess: false });
  assert.equal(generateBoard(2, 1, { small: true }).small, false);
  // 다음 판은 방금 한 판과 삼각형이 다르다
  for (const rung of RUNGS) {
    for (const seed of SEEDS) {
      const now = generateBoard(rung.level, seed).board;
      const next = generateBoard(rung.level, nextSeed(rung.level, seed)).board;
      assert.notEqual(`${now.a},${now.b}`, `${next.a},${next.b}`);
    }
  }
});

test('대본의 판 고르기 그림은 단계마다 쓸 수 있는 판이다', () => {
  for (const entry of T.levels) {
    if (entry.picture.blank) continue;
    assert.equal(checkBoard(generateBoard(entry.level, entry.picture.seed).board), null);
  }
});

test('직접 만들기: 짧은 두 변 1~5칸. 선생님의 말은 madeAnswer가 정하고, 놓는 방법의 수는 겹친 넓이로 센 것과 같다', () => {
  assert.deepEqual(MAKE_FIRST, { a: 2, b: 3 });
  assert.equal(madeBoard({ a: 0, b: 2 }), null);
  assert.equal(madeBoard({ a: 6, b: 2 }), null);
  const brute = new Map();
  for (let a = 1; a <= 5; a++) {
    for (let b = 1; b <= 5; b++) {
      const board = madeBoard({ a, b });
      assert.deepEqual(board, { kind: 'made', a, b, goals: ['tilt', 'two'], guess: false });
      const answer = madeAnswer(board);
      assert.equal(answer.empty, a * a + b * b);
      const keys = answer.parts.map((part) => part.key);
      assert.deepEqual(keys, ['tilt', a === b ? 'two-same' : 'two', 'ways']);
      for (const part of answer.parts) {
        const line = fill(T.make[part.key], part.values);
        assert.match(line, /요\.$/);
      }
      assert.deepEqual(answer.parts[0].values, { n: a * a + b * b });
      if (a !== b) assert.deepEqual(answer.parts[1].values, { k: Math.min(a, b) ** 2, f: Math.max(a, b) ** 2, n: a * a + b * b });
      assert.deepEqual(answer.parts[2].values, { k: a + b, total: answer.ways, n: a * a + b * b });
      // 놓는 방법의 수: 작은 판은 다른 방법으로 다시 센다(두 변을 바꾼 삼각형은 수가 같다)
      if (a + b <= 5) {
        const key = [a, b].sort().join();
        if (!brute.has(key)) brute.set(key, allArrangements(a, b).length);
        assert.equal(answer.ways, brute.get(key), `${a},${b}`);
      }
    }
  }
  assert.equal(madeAnswer(madeBoard({ a: 1, b: 2 })).ways, 1254);
  assert.equal(madeAnswer(madeBoard({ a: 5, b: 5 })).ways, 20568);
  // 화면이 채우는 말
  assert.equal(fill(T.make.ways, { k: 3, total: '1,254', n: 5 }), '3×3 판에 삼각형 넷을 겹치지 않게 놓는 방법은 1,254가지예요. 어떻게 놓아도 빈 곳은 5칸이에요.');
  assert.equal(fill(T.make.two, { k: 4, f: 9 }), '직사각형 둘로 놓으면 빈 곳이 4칸과 9칸인 정사각형 둘이에요.');
});

test('더 작은 판: 삼각형이 더 작고 만들 모양이 같다. 1칸과 1칸에는 더 작은 판이 없다', () => {
  for (const rung of RUNGS) {
    for (const seed of SEEDS.slice(0, 4)) {
      const { board } = generateBoard(rung.level, seed);
      const list = smallBoards(board);
      assert.ok(list.length >= 1, `${rung.mode} ${board.a},${board.b}`);
      for (const small of list) {
        assert.equal(checkBoard(small), null);
        assert.ok(small.a + small.b < board.a + board.b);
        assert.deepEqual(small.goals, board.goals);
        assert.equal(small.guess, board.guess);
        assert.ok(!sameBoard(small, board));
      }
      assert.deepEqual(smallerFourtri({ mode: board.kind, board }, 0), { board: list[0] });
      assert.deepEqual(smallerFourtri({ mode: board.kind, board }, 1), { board: list[1 % list.length] });
    }
  }
  assert.deepEqual(smallBoards(generateBoard(1, 1).board), [{ kind: 'tilt', a: 1, b: 1, goals: ['tilt'], guess: false }]);
  assert.deepEqual(smallBoards(generateBoard(5, 1).board).map((board) => [board.a, board.b]), [
    [3, 3],
    [2, 4],
  ]);
  assert.equal(smallerFourtri({ mode: 'tilt', board: { kind: 'tilt', a: 1, b: 1, goals: ['tilt'], guess: false } }, 0), null);
  assert.equal(smallerFourtri({ mode: 'tilt', board: { kind: 'tilt', a: 0, b: 1, goals: ['tilt'], guess: false } }, 0), null);
});
