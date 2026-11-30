// 모자 퍼즐의 사다리 점검: 단계마다 판의 꼴과 묻는 것, 정해 둔 첫 판, 같은 번호는 같은 판, 다음 판 번호, 더 작은 판,
// 그리고 사다리의 모든 판의 답을 다른 방법(tests/helpers/brute-hats.js)으로 다시 따진다. 가장 큰 판에서도 누르는 칸이 44픽셀보다 작아지지 않는지 본다.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { ANIMALS, LADDER, MAKE_LEVEL, MAKE_MAX, MAKE_MIN, TOP_LEVEL, fewestShown, generateBoard, nextSeed, poolOf, rungOf, smallBoards } from '../src/core/hats-ladder.js';
import { MAX_PICTURES, checkBoard, picturesOf, sameBoard, solve } from '../src/core/hats.js';
import { smallerHats } from '../src/core/smaller.js';
import { bruteCandidates, bruteFirst, bruteKnowsAfter } from './helpers/brute-hats.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const css = readFileSync(resolve(ROOT, 'src/app.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const SEEDS = Array.from({ length: 40 }, (_, index) => index + 1);
const reds = (hats) => hats.filter((hat) => hat === 1).length;

/** 다른 방법으로 따진 답 */
function bruteAnswer(board) {
  const n = board.hats.length;
  const first = bruteFirst(board.shape, board.hats, board.say, 4 * n);
  if (board.ask === 'who') {
    const step = Math.min(...first.filter((value) => value !== null));
    return first.map((value, i) => (value === step ? i : null)).filter((i) => i !== null);
  }
  if (board.ask === 'when') return board.who === null ? Math.min(...first.filter((value) => value !== null)) : first[board.who];
  if (board.ask === 'play') return first[board.who];
  const values = new Set(bruteCandidates(board).map((w) => (board.ask === 'count' ? reds(w) : w[board.who])));
  assert.equal(values.size, 1, JSON.stringify(board));
  return [...values][0];
}

test('사다리: 여섯 단계이고 맨 위는 직접 만들기다', () => {
  assert.deepEqual(
    LADDER.map((rung) => [rung.level, rung.tag, rung.mode]),
    [
      [1, 'basic', 'pair'],
      [2, 'basic', 'line'],
      [3, 'applied', 'muddy'],
      [4, 'applied', 'play'],
      [5, 'challenge', 'big'],
      [6, 'challenge', 'make'],
    ],
  );
  assert.equal(TOP_LEVEL, 5);
  assert.equal(MAKE_LEVEL, 6);
  assert.deepEqual([MAKE_MIN, MAKE_MAX], [2, 4]);
  assert.throws(() => generateBoard(6, 1));
  assert.throws(() => generateBoard(1, 0));
  assert.throws(() => rungOf(9));
});

test('정해 둔 첫 판: 마주 본 둘(파란 모자를 본 토끼가 바로 안다), 줄 선 셋, 대답만 듣고 빨간 모자 2개, 바로 아는 나, 넷이 한 줄', () => {
  const first = (level) => generateBoard(level, 1).board;
  assert.deepEqual(first(1), { shape: 'circle', hats: [1, 0], say: { kind: 'least', k: 1 }, ask: 'who', who: null, hidden: [], shown: 0, people: [0, 1] });
  assert.deepEqual(solve(first(1)).answer, [0]);
  assert.deepEqual(first(2).hats, [0, 1, 1]);
  assert.deepEqual(first(2).say, { kind: 'box', red: 2, blue: 3 });
  assert.deepEqual(solve(first(2)).answer, [0]);
  assert.deepEqual([first(3).ask, first(3).shown, solve(first(3)).answer], ['count', 2, 2]);
  assert.deepEqual([first(4).ask, first(4).who, solve(first(4)).answer], ['play', 0, 1]);
  assert.deepEqual([first(5).shape, first(5).hats.length, first(5).ask, solve(first(5)).answer], ['line', 4, 'color', 1]);
  // 5단계 첫 판: 뒤의 셋이 모두 "몰라요"
  assert.deepEqual(solve(first(5)).steps.slice(0, 3).map((step) => step.replies.filter((reply) => reply !== null)), [[false], [false], [false]]);
  for (const level of [1, 2, 3, 4, 5]) {
    assert.equal(checkBoard(first(level)), null, `${level}단계`);
    if (first(level).shown > 0) assert.equal(fewestShown(first(level)), first(level).shown, `${level}단계`);
  }
  // 들려주는 대답은 답이 정해지는 가장 적은 수다
  assert.equal(fewestShown(first(3)), 2);
  assert.equal(fewestShown(first(5)), 3);
  // 수준 맞추기의 작은 판은 1단계 첫 판이다
  assert.deepEqual(generateBoard(1, 7, { small: true }).board, first(1));
  assert.equal(generateBoard(2, 7, { small: true }).small, false);
});

test('단계마다 판의 꼴: 같은 번호는 늘 같은 판, 다음 번호는 방금 한 판과 다르다. 그림은 열여섯 장까지, 동물 친구는 서로 다르다', () => {
  const want = {
    pair: (b) => b.shape === 'circle' && b.ask === 'who' && (b.hats.length === 2 || (b.hats.length === 3 && reds(b.hats) === 1)),
    line: (b) => b.shape === 'line' && b.hats.length === 3 && (b.ask === 'who' || (b.ask === 'color' && b.who === 2)),
    muddy: (b) => b.shape === 'circle' && [3, 4].includes(b.hats.length) && b.say.kind === 'least' && (b.ask === 'when' ? b.who === null : b.ask === 'count'),
    play: (b) => b.shape === 'circle' && [3, 4].includes(b.hats.length) && b.ask === 'play',
    big: (b) => [4, 5].includes(b.hats.length) && (b.shape === 'line' ? ['who', 'color'].includes(b.ask) : ['when', 'count'].includes(b.ask)),
  };
  for (const rung of LADDER.filter((item) => item.mode !== 'make')) {
    const asks = new Set();
    for (const seed of SEEDS) {
      const { board } = generateBoard(rung.level, seed);
      const where = `${rung.level}단계 ${seed}번`;
      assert.equal(checkBoard(board), null, where);
      assert.ok(want[rung.mode](board), where);
      assert.ok(picturesOf(board.hats.length, board.say).length <= MAX_PICTURES, where);
      assert.ok(board.people.every((p) => p >= 0 && p < ANIMALS), where);
      assert.deepEqual(generateBoard(rung.level, seed).board, board, where);
      const next = nextSeed(rung.level, seed);
      assert.ok(next > seed);
      assert.equal(sameBoard({ ...generateBoard(rung.level, next).board, people: [] }, { ...board, people: [] }), false, where);
      asks.add(board.ask);
    }
    // 묻는 것이 고루 나온다
    const kinds = { pair: 1, line: 2, muddy: 2, play: 1, big: 4 }[rung.mode];
    assert.equal(asks.size, kinds, `${rung.level}단계`);
  }
});

test('사다리의 판마다 답을 다른 방법으로 다시 따진다(목록의 모든 판)', () => {
  let boards = 0;
  for (const mode of ['pair', 'line', 'muddy', 'play', 'big']) {
    for (const board of poolOf(mode)) {
      const mine = solve(board);
      assert.equal(mine.possible, true);
      assert.deepEqual(mine.answer, bruteAnswer(board), `${mode} ${JSON.stringify(board)}`);
      // 들려주는 대답이 하나 적으면 답이 정해지지 않는다(대답을 하나도 안 들어도 정해지는 판은 없다)
      if (board.ask === 'count' || board.ask === 'color') assert.ok(new Set(bruteCandidates({ ...board, shown: 0 }).map((w) => (board.ask === 'count' ? reds(w) : w[board.who]))).size > 1);
      if (board.shown > 1) assert.ok(new Set(bruteCandidates({ ...board, shown: board.shown - 1 }).map((w) => (board.ask === 'count' ? reds(w) : w[board.who]))).size > 1);
      // 내가 맞혀 보기: 답의 바로 앞 물음까지 들으면 알고, 그보다 덜 들으면 모른다
      if (board.ask === 'play') {
        assert.equal(bruteKnowsAfter('circle', board.hats, board.say, board.who, mine.answer - 1), board.hats[board.who]);
        if (mine.answer > 1) assert.equal(bruteKnowsAfter('circle', board.hats, board.say, board.who, mine.answer - 2), null);
      }
      boards += 1;
    }
  }
  assert.equal(boards, 6 + 42 + 44 + 81 + 219);
});

test('더 작은 판: 친구가 하나 적은 같은 꼴, 같은 물음의 판이다. 같은 판, 같은 차례에는 같은 판이 나온다. 친구가 둘인 판에는 없다', () => {
  for (const rung of LADDER.filter((item) => item.mode !== 'make')) {
    for (const seed of SEEDS.slice(0, 20)) {
      const { board } = generateBoard(rung.level, seed);
      const origin = { mode: rung.mode, board };
      const where = `${rung.level}단계 ${seed}번`;
      for (const turn of [0, 1, 2]) {
        const small = smallerHats(origin, turn);
        if (board.hats.length === 2) {
          assert.equal(small, null, where);
          continue;
        }
        if (!small) continue;
        assert.equal(checkBoard(small.board), null, where);
        assert.equal(small.board.hats.length, board.hats.length - 1, where);
        assert.equal(small.board.shape, board.shape, where);
        assert.equal(small.board.ask, board.ask, where);
        assert.deepEqual(smallerHats(origin, turn), small, where);
        if (board.ask === 'count' || board.ask === 'color') assert.equal(solve({ ...small.board, shown: 0 }).possible, false, where);
      }
    }
  }
  // 1단계의 셋이 앉은 판, 그 위 단계의 판에는 늘 더 작은 판이 있다
  for (const rung of LADDER.filter((item) => item.mode !== 'make' && item.level > 1)) for (const seed of SEEDS.slice(0, 20)) assert.ok(smallBoards({ mode: rung.mode, board: generateBoard(rung.level, seed).board }).yes.length > 0, `${rung.level}단계 ${seed}번`);
  // 고전 판(상자에 빨간 모자 2개, 파란 모자 3개)에서 빨간 모자 친구를 빼면 상자에서도 빨간 모자 하나를 뺀다
  const lineSmall = smallBoards({ mode: 'line', board: generateBoard(2, 1).board }).yes;
  assert.ok(lineSmall.some((item) => item.say.kind === 'box' && item.say.red === 1 && item.say.blue === 3));
  assert.equal(smallerHats({ mode: 'pair', board: generateBoard(1, 1).board }), null);
  assert.equal(smallerHats({ mode: 'pair', board: null }), null);
});

test('누르는 칸: 친구 다섯이 한 줄로 서도(화살표 넷) 판 칸 476픽셀에 들어가고, 친구 칸과 그림 칸은 44픽셀보다 작지 않다', () => {
  const block = (selector) => css.match(new RegExp(`\\n${selector.replace(/[.]/g, '\\.')} \\{([^}]*)\\}`))[1];
  const friend = block('.ht-friend');
  const width = Number(friend.match(/min-width: (\d+)px/)[1]);
  assert.ok(width >= 44);
  assert.ok(Number(friend.match(/min-height: (\d+)px/)[1]) >= 44);
  const picture = block('.ht-picture');
  assert.ok(Number(picture.match(/min-width: (\d+)px/)[1]) >= 44);
  assert.ok(Number(picture.match(/min-height: (\d+)px/)[1]) >= 44);
  const gap = Number(block('.ht-row').match(/gap: (\d+)px/)[1]);
  const arrow = Number(block('.ht-arrow').match(/font-size: (\d+)px/)[1]);
  // 판 칸은 가로 476픽셀쯤이다(규칙 글이 왼쪽 칸에 있다). 화살표 하나는 글자 크기만큼 넓다고 본다
  assert.ok(5 * width + 4 * arrow + 8 * gap <= 476);
});
