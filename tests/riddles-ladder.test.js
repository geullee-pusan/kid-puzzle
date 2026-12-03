// 수수께끼 묶음의 사다리 점검: 단계마다의 판(종류, 수의 범위, 단계의 조건), 같은 번호는 같은 판, 수준 맞추기의 작은 판,
// "더 작은 판으로"의 판, 직접 만들기의 수수께끼와 선생님의 말(madeAnswer)을 다른 방법으로 다시 따진다.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { FIRST_KINDS, LADDER, MAKE_FIRST, MAKE_KINDS, MAKE_LEVEL, MAKE_RANGES, MODE_KINDS, PER_BOARD, SMALL_COUNT, TOP_LEVEL, generateBoard, madeAnswer, madeBoard, madeRiddle, nextSeed, rungOf } from '../src/core/riddles-ladder.js';
import { FAMILY, answerOf, checkBoard } from '../src/core/riddles.js';
import { SMALLER, smallerRiddles } from '../src/core/smaller.js';
import { bruteAnswer } from './helpers/brute-riddles.js';

const SEEDS = Array.from({ length: 100 }, (_, index) => index + 1);

test('사다리: 여섯 단계(기본 둘, 응용 둘, 도전 둘)이고 맨 위는 직접 만들기다', () => {
  assert.deepEqual(
    LADDER.map((rung) => [rung.level, rung.tag, rung.mode]),
    [
      [1, 'basic', 'situ'],
      [2, 'basic', 'total'],
      [3, 'applied', 'flip'],
      [4, 'applied', 'sum'],
      [5, 'challenge', 'mix'],
      [6, 'challenge', 'make'],
    ],
  );
  assert.equal(TOP_LEVEL, 5);
  assert.equal(MAKE_LEVEL, 6);
  assert.throws(() => rungOf(7));
  assert.throws(() => generateBoard(6, 1));
  assert.throws(() => generateBoard(1, 0));
  // 단계마다 종류가 넷이나 다섯
  for (const [mode, kinds] of Object.entries(MODE_KINDS)) {
    assert.ok(kinds.length >= 4, mode);
    for (const kind of kinds) assert.equal(FAMILY[kind], mode);
  }
});

test('단계마다의 판: 수수께끼 셋, 종류가 서로 다르고 그 단계의 것이다. 같은 번호는 같은 판이다', () => {
  for (let level = 1; level <= TOP_LEVEL; level++) {
    const { mode } = rungOf(level);
    const seen = new Set();
    for (const seed of SEEDS) {
      const made = generateBoard(level, seed);
      const { board } = made;
      assert.equal(checkBoard(board), null);
      assert.equal(board.kind, mode);
      assert.equal(board.riddles.length, PER_BOARD);
      const kinds = board.riddles.map((riddle) => riddle.kind);
      assert.equal(new Set(kinds).size, PER_BOARD, `${level}단계 ${seed}번`);
      for (const kind of kinds) assert.ok(MODE_KINDS[mode].includes(kind));
      const answers = board.riddles.map((riddle) => bruteAnswer(riddle) ?? answerOf(riddle));
      assert.deepEqual(answers, board.riddles.map(answerOf));
      // 수가 없는 이야기는 답이 다 같지 않고, 알 수 없을 때도 판에는 '알 수 없어요'인 것과 아닌 것이 함께 있다
      if (mode === 'situ') assert.ok(new Set(answers).size > 1, `${seed}번`);
      if (mode === 'mix') assert.ok(answers.includes('unknown') && answers.some((answer) => answer !== 'unknown'), `${seed}번`);
      // 수가 없는 이야기의 물음에는 수가 없다
      if (mode === 'situ') for (const riddle of board.riddles) assert.equal(riddle.n, null);
      // 번갈아 바뀌는 것은 멀리(21번 이상), 아주 큰 합은 20 이상까지
      if (mode === 'flip') for (const riddle of board.riddles) assert.ok(riddle.n >= 21 && riddle.n <= 99);
      if (mode === 'sum') for (const riddle of board.riddles) assert.ok(riddle.n >= 10);
      assert.deepEqual(generateBoard(level, seed), made);
      seen.add(JSON.stringify(board));
    }
    assert.ok(seen.size >= 95, `${level}단계: 서로 다른 판 ${seen.size}`);
  }
  // 첫 판: 모두 서로 손뼉, 공 건네기, 잃어버린 장갑 한 짝
  assert.deepEqual(generateBoard(1, 1).board.riddles.map((riddle) => riddle.kind), FIRST_KINDS);
  // 다음 판 번호는 종류가 다른 판으로 간다
  for (let level = 1; level <= TOP_LEVEL; level++) {
    for (const seed of [1, 2, 3, 4, 5]) {
      const next = nextSeed(level, seed);
      assert.ok(next > seed);
      const kinds = (at) => generateBoard(level, at).board.riddles.map((riddle) => riddle.kind).join(',');
      assert.notEqual(kinds(next), kinds(seed));
    }
  }
  // 알 수 없을 때도 단계에는 '알 수 없어요'가 아닌 답(꼭 있어요, 처음에 꺼져 있었어요 등)도 여러 가지 나온다
  const mixAnswers = new Set(SEEDS.flatMap((seed) => generateBoard(5, seed).board.riddles.map(answerOf)));
  assert.ok(mixAnswers.size >= 5, [...mixAnswers].join(','));
});

test('수준 맞추기의 작은 판: 1단계에서 수수께끼가 둘이다', () => {
  const small = generateBoard(1, 1, { small: true });
  assert.equal(small.small, true);
  assert.equal(small.board.riddles.length, SMALL_COUNT);
  assert.equal(checkBoard(small.board), null);
  assert.equal(generateBoard(2, 1, { small: true }).small, false);
});

test('더 작은 판: 지금 푸는 수수께끼를 수를 줄여 하나만 내고, 종류와 판의 갈래가 같다', () => {
  assert.equal(SMALLER.riddles, smallerRiddles);
  for (let level = 1; level <= TOP_LEVEL; level++) {
    for (const seed of SEEDS.slice(0, 30)) {
      const { board } = generateBoard(level, seed);
      for (let at = 0; at < board.riddles.length; at++) {
        const origin = { mode: board.kind, board, at };
        const first = smallerRiddles(origin, 0);
        const second = smallerRiddles(origin, 1);
        for (const small of [first, second]) {
          assert.ok(small, `${level}단계 ${seed}번 ${at}`);
          assert.equal(checkBoard(small.board), null);
          assert.equal(small.board.kind, board.kind);
          assert.equal(small.board.riddles.length, 1);
          const riddle = small.board.riddles[0];
          const from = board.riddles[at];
          assert.equal(riddle.kind, from.kind);
          // 수를 줄였다: 수가 있는 것은 더 작고, 수가 없는 이야기는 작은 수를 적은 물음이 된다
          if (['clap', 'circle', 'domino', 'pass', 'glove', 'someclap'].includes(riddle.kind)) assert.ok(riddle.n >= 1 && riddle.n <= 4);
          if (from.n && riddle.n && !['clap', 'circle', 'domino', 'pass', 'glove', 'someclap'].includes(riddle.kind)) assert.ok(riddle.n < from.n);
          if (FAMILY[riddle.kind] === 'total') assert.ok(Math.max(...riddle.options) < Math.max(...from.options));
          assert.equal(answerOf(riddle), bruteAnswer(riddle) ?? answerOf(riddle));
        }
        // 둘째는 다른 크기다(수 셋을 더한 것만 더 작은 것이 하나뿐이라 같은 것을 다시 낸다)
        if (board.riddles[at].kind === 'sumsome' && board.riddles[at].n === 3) assert.deepEqual(first, second);
        else assert.notDeepEqual(first, second);
        assert.deepEqual(smallerRiddles(origin, 2), first);
      }
    }
  }
  assert.equal(smallerRiddles({ board: null }), null);
});

test('직접 만들기: 틀마다 범위 안의 수는 모두 수수께끼가 되고, 선생님의 말(madeAnswer)의 답은 다른 방법으로 구한 답과 같다', () => {
  assert.deepEqual(MAKE_FIRST, { kind: 'switch', n: 37 });
  const answers = new Set();
  for (const kind of MAKE_KINDS) {
    const [low, high] = MAKE_RANGES[kind];
    assert.equal(madeBoard({ kind, n: low - 1 }), null);
    assert.equal(madeBoard({ kind, n: high + 1 }), null);
    for (let n = low; n <= high; n++) {
      const board = madeBoard({ kind, n });
      assert.ok(board, `${kind} ${n}`);
      assert.equal(board.kind, 'made');
      assert.equal(checkBoard(board), null);
      const riddle = board.riddles[0];
      assert.deepEqual(riddle, madeRiddle({ kind, n }));
      const result = madeAnswer(riddle);
      assert.equal(result.parts[0].key, 'answer');
      assert.equal(result.parts[0].choice, result.answer);
      assert.ok(result.parts.length >= 2);
      const brute = bruteAnswer(riddle);
      if (brute !== null) assert.equal(result.answer, brute, `${kind} ${n}`);
      answers.add(result.answer);
    }
  }
  // 안내 글의 물음: 답이 '알 수 없어요'인 수수께끼도 만들 수 있다(수 짝수 개를 더해 짝수)
  assert.ok(answers.has('unknown'));
  assert.equal(madeAnswer(madeRiddle({ kind: 'sumsome', n: 4 })).answer, 'unknown');
  assert.equal(madeAnswer(madeRiddle({ kind: 'switch', n: 37 })).answer, 'on');
  assert.equal(madeBoard({ kind: 'clap', n: 3 }), null);
});
