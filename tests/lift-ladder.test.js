// 두 단추 승강기의 사다리 점검: 단계마다 판의 조건, 같은 번호는 같은 판, 못 가는 판의 비율과 보이는 까닭, 더 작은 판, 직접 만든 판에 선생님이 할 말.
// 판의 답은 풀이 프로그램과 다른 방법(tests/helpers/brute-lift.js)으로 다시 푼 것과 견준다.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { FIRST, FIRST_NO, FIRST_PAINT, FIRST_ROW, FIRST_SHORT, LADDER, LADDER_FLOORS, MAKE_FIRST, MAKE_LEVEL, TOP_LEVEL, draftOk, generateBoard, kindAt, madeAnswer, madeBoard, nextSeed, roomy, rungOf, smallBoards } from '../src/core/lift-ladder.js';
import { MAX_FLOORS, MAX_STEP, boardKey, checkBoard, movesAt, rowOf, solve } from '../src/core/lift.js';
import { smallerLift } from '../src/core/smaller.js';
import { fill } from '../src/core/text.js';
import { bruteFewest, bruteStuck } from './helpers/brute-lift.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const T = JSON.parse(readFileSync(resolve(ROOT, 'src/content/lift.json'), 'utf8'));
const SEEDS = Array.from({ length: 60 }, (_, index) => index + 1);
const common = (a, b) => {
  for (let d = Math.min(a, b); d >= 1; d--) if (a % d === 0 && b % d === 0) return d;
  return 1;
};
/** 다른 방법으로 푼 답: 갈 수 있는가와 가장 적은 횟수 */
function brute(board) {
  const { fewest, reach } = bruteFewest(board);
  if (board.task === 'go') return { possible: fewest.has(board.goal), min: fewest.get(board.goal) ?? null, reach };
  return { possible: reach.length === board.floors, min: null, reach };
}
const eachBoard = (visit) => {
  for (let level = 1; level <= TOP_LEVEL; level++) for (const seed of SEEDS) visit(generateBoard(level, seed).board, rungOf(level), `${level}단계 ${seed}번`, seed);
};

test('사다리: 다섯 단계와 직접 만들기, 단계마다 기본·응용·도전 표시', () => {
  assert.deepEqual(LADDER.map((rung) => rung.mode), ['go', 'paint', 'maybe', 'far', 'short', 'make']);
  assert.deepEqual(LADDER.map((rung) => rung.tag), ['basic', 'basic', 'applied', 'applied', 'challenge', 'challenge']);
  assert.equal(TOP_LEVEL, 5);
  assert.equal(MAKE_LEVEL, 6);
  assert.throws(() => generateBoard(6, 1));
  assert.throws(() => generateBoard(1, 0));
  assert.throws(() => rungOf(9));
});

test('판은 규격에 맞고, 같은 번호는 늘 같은 판이다. 건물은 9층까지이고 답은 다른 방법으로 푼 것과 같다', () => {
  eachBoard((board, rung, where) => {
    assert.equal(checkBoard(board), null, where);
    assert.ok(board.floors <= LADDER_FLOORS, where);
    assert.ok(board.up < board.floors && board.down < board.floors && board.up !== board.down, where);
    assert.deepEqual(generateBoard(rung.level, Number(where.split(' ')[1].replace('번', ''))).board, board, where);
    const found = solve(board);
    const again = brute(board);
    assert.equal(found.possible, again.possible, where);
    assert.equal(found.min, again.min, where);
    assert.deepEqual(found.reach, again.reach, where);
  });
});

test('정해 둔 판: 1단계 첫 판은 9층에 3층과 2층으로 5층(세 번), 3단계 첫 판과 처음 만나는 못 가는 층, 5단계 첫 판', () => {
  assert.deepEqual(generateBoard(1, 1).board, FIRST);
  assert.equal(brute(FIRST).min, 3);
  assert.deepEqual(generateBoard(2, 1).board, FIRST_PAINT);
  assert.equal(brute(FIRST_PAINT).reach.length, 8);
  assert.deepEqual(generateBoard(3, 1).board, FIRST_ROW);
  assert.deepEqual(brute(FIRST_ROW).reach, [1, 3, 5, 7, 9]);
  assert.deepEqual(generateBoard(3, 2).board, FIRST_NO);
  assert.equal(brute(FIRST_NO).possible, false);
  assert.deepEqual(brute(FIRST_NO).reach, [1, 3, 5, 7]);
  assert.deepEqual(generateBoard(5, 1).board, FIRST_SHORT);
  assert.deepEqual(brute(FIRST_SHORT).reach, [1, 2, 3, 4, 6, 7, 8]);
  assert.ok(bruteStuck(FIRST_SHORT, 4));
  // 작은 판(수준 맞추기)은 1단계의 첫 판이다
  assert.deepEqual(generateBoard(1, 7, { small: true }).board, FIRST);
  // 다음 판 번호는 같은 판을 건너뛴다
  for (let level = 1; level <= TOP_LEVEL; level++) for (const seed of SEEDS.slice(0, 20)) assert.notEqual(boardKey(generateBoard(level, nextSeed(level, seed)).board), boardKey(generateBoard(level, seed).board));
});

test('단계마다의 조건: 함께 나누는 수, 건물 높이, 할 일, 가장 적은 횟수', () => {
  const kinds = {};
  eachBoard((board, rung, where, seed) => {
    const found = solve(board);
    const d = common(board.up, board.down);
    const key = `${rung.mode}:${board.task}:${found.possible ? 'yes' : found.reason}`;
    kinds[key] = (kinds[key] ?? 0) + 1;
    if (rung.mode === 'go' || rung.mode === 'paint' || rung.mode === 'far') {
      assert.equal(d, 1, where);
      assert.ok(board.floors >= board.up + board.down, where);
      assert.equal(found.reach.length, board.floors, where);
    }
    if (rung.mode === 'go') assert.ok(board.task === 'go' && found.min >= 2 && found.min <= 4 && !board.fewest, where);
    if (rung.mode === 'paint') assert.ok(board.task === 'paint' && board.start <= 3, where);
    if (rung.mode === 'far') assert.ok(board.task === 'go' && board.fewest && found.min >= 5 && found.min <= 8, where);
    if (rung.mode === 'maybe') {
      // 함께 나누는 수가 2나 3이고 건물이 넉넉히 높다: 처음 층과 같은 줄의 층에는 모두 가고, 다른 줄에는 못 간다
      assert.ok([2, 3].includes(d), where);
      assert.ok(roomy(board), where);
      assert.deepEqual(found.reach, rowOf(board), where);
      assert.ok([1, 2].includes(board.start), where);
    }
    if (rung.mode === 'short') {
      // 함께 나누는 수는 1인데 건물이 두 수의 합보다 낮다: 한 길로 가다 두 단추 모두 움직이지 않는 층에서 멈추고, 못 가는 층이 있다
      assert.equal(d, 1, where);
      assert.ok(board.floors < board.up + board.down, where);
      assert.ok(found.reach.length >= 3 && found.reach.length < board.floors, where);
      for (const floor of found.reach) assert.ok(movesAt(board, floor).length <= 1, where);
      assert.equal(found.reach.filter((floor) => bruteStuck(board, floor)).length, 1, where);
      const used = new Set(found.reach.flatMap((floor) => movesAt(board, floor)));
      assert.ok(used.has('u') && used.has('d'), `${where}: 두 단추를 다 쓴다`);
    }
    if (['maybe', 'short'].includes(rung.mode) && seed > 2) {
      const kind = kindAt(seed);
      if (kind === 'paint') assert.equal(board.task, 'paint', where);
      if (kind === 'no') assert.ok(board.task === 'go' && !found.possible && found.reason === (rung.mode === 'maybe' ? 'divisor' : 'stuck'), where);
      if (kind === 'yes') assert.ok(board.task === 'go' && found.possible && found.min >= 2 && found.min <= 6, where);
    }
  });
  // 못 가는 층을 묻는 판은 3, 5단계에서 셋에 하나쯤이다
  for (const mode of ['maybe', 'short']) {
    const no = kinds[`${mode}:go:${mode === 'maybe' ? 'divisor' : 'stuck'}`];
    assert.ok(no >= 18 && no <= 22, `${mode}: ${no}`);
  }
  // 연달아 못 가는 층이 나오지 않는다
  for (const seed of SEEDS) assert.ok(!(kindAt(seed) === 'no' && kindAt(seed + 1) === 'no'));
});

test('더 작은 판: 할 일이 같고 더 작다. 가기 판은 가장 적은 횟수가 많지 않고, 못 가는 판에서는 같은 까닭으로 못 가는 판과 번갈아 낸다', () => {
  const size = (board) => board.floors + board.up + board.down;
  let none = 0;
  eachBoard((board, rung, where) => {
    if (Number(where.split(' ')[1].replace('번', '')) > 24) return;
    const from = solve(board);
    const lists = smallBoards(board);
    if (lists.yes.length === 0 && lists.no.length === 0) none += 1;
    for (const small of [...lists.yes, ...lists.no]) {
      assert.equal(checkBoard(small), null, where);
      assert.equal(small.task, board.task, where);
      assert.equal(small.fewest, board.fewest, where);
      assert.ok(size(small) < size(board), where);
      assert.equal(roomy(small), roomy(board), where);
      assert.equal(common(small.up, small.down) > 1, common(board.up, board.down) > 1, where);
    }
    for (const small of lists.yes) {
      const found = brute(small);
      if (board.task === 'go') {
        assert.ok(found.possible && found.min >= 2, where);
        if (from.possible) assert.ok(found.min <= from.min, where);
      } else assert.equal(solve(small).reason, from.reason, where);
    }
    for (const small of lists.no) {
      assert.equal(board.task, 'go', where);
      assert.equal(brute(small).possible, false, where);
      assert.equal(solve(small).reason, from.reason, where);
    }
    if (from.possible || board.task === 'paint') assert.equal(lists.no.length, 0, where);
    // 틀이 부르는 함수: 차례마다 같은 판, 못 가는 판에서는 갈 수 있는 판부터
    const first = smallerLift({ board }, 0);
    if (first) {
      assert.deepEqual(smallerLift({ board }, 0), first);
      if (board.task === 'go' && !from.possible && lists.yes.length > 0) assert.equal(brute(first.board).possible, true, where);
      if (board.task === 'go' && !from.possible && lists.no.length > 0) assert.equal(brute(smallerLift({ board }, 1).board).possible, false, where);
    }
  });
  assert.equal(none, 0);
  assert.equal(smallerLift({ board: null }), null);
});

test('직접 만들기: 처음 값과 쓸 수 있는 값, 만든 판은 칠하기 판이다', () => {
  assert.ok(draftOk(MAKE_FIRST));
  assert.equal(madeBoard(MAKE_FIRST).task, 'paint');
  assert.equal(checkBoard(madeBoard(MAKE_FIRST)), null);
  assert.equal(draftOk({ ...MAKE_FIRST, floors: MAX_FLOORS + 1 }), false);
  assert.equal(draftOk({ ...MAKE_FIRST, up: 0 }), false);
  assert.equal(draftOk({ ...MAKE_FIRST, down: MAX_STEP + 1 }), false);
  assert.equal(draftOk({ ...MAKE_FIRST, start: MAKE_FIRST.floors + 1 }), false);
  assert.equal(draftOk(null), false);
});

test('직접 만든 판에 선생님이 할 말(madeAnswer): 2~20층, 두 수 1~9, 모든 처음 층에서 다른 방법으로 푼 것과 맞고 대본의 말이 된다', () => {
  let said = 0;
  const seen = new Set();
  for (let floors = 2; floors <= MAX_FLOORS; floors++) {
    for (let up = 1; up <= MAX_STEP; up++) for (let down = 1; down <= MAX_STEP; down++) for (let start = 1; start <= floors; start++) {
      const board = madeBoard({ floors, up, down, start });
      const answer = madeAnswer(board);
      const { fewest, reach } = bruteFewest(board);
      assert.deepEqual(answer.reach, reach);
      for (let floor = 1; floor <= floors; floor++) assert.equal(answer.fewest[floor], fewest.get(floor) ?? null);
      const keys = answer.parts.map(([key]) => key);
      seen.add(keys.join('+'));
      // 모든 층에 가면 그 사실, 아니면 갈 수 있는 층과 그 수
      if (reach.length === floors) assert.deepEqual(answer.parts[0], ['all', { total: floors }]);
      else assert.deepEqual(answer.parts[0], ['reach', { face: reach.join(', '), k: reach.length }]);
      assert.equal(keys[1], 'fewest');
      const d = common(up, down);
      const missing = [];
      for (let floor = 1; floor <= floors; floor++) if (!fewest.has(floor)) missing.push(floor);
      const away = missing.filter((floor) => Math.abs(floor - start) % d !== 0);
      const blocked = missing.filter((floor) => Math.abs(floor - start) % d === 0);
      const divisor = answer.parts.find(([key]) => key === 'divisor');
      const stuck = answer.parts.find(([key]) => key === 'stuck');
      assert.equal(Boolean(divisor), away.length > 0);
      assert.equal(Boolean(stuck), blocked.length > 0);
      if (divisor) {
        assert.deepEqual(divisor[1], { no: start, f: d, face: away.join(', ') });
        // 말한 대로: 갈 수 있는 층은 모두 처음 층에서 d층씩 떨어져 있다
        for (const floor of reach) assert.equal(Math.abs(floor - start) % d, 0);
      }
      if (stuck) {
        // 말한 대로: 멈춘 층은 갈 수 있는 층이고 거기서는 두 단추 모두 움직이지 않는다
        assert.ok(reach.includes(stuck[1].no));
        assert.ok(bruteStuck(board, stuck[1].no));
        assert.equal(stuck[1].face, blocked.join(', '));
      }
      // 대본의 말로 채울 수 있다
      for (const [key, values] of answer.parts) {
        assert.ok(typeof T.make[key] === 'string', key);
        assert.doesNotMatch(fill(T.make[key], values), /\{/);
      }
      said += 1;
    }
  }
  assert.ok(said > 15000);
  // 네 가지 말이 모두 나온다(모두 가는 판, 줄이 다른 판, 멈추는 판, 둘 다)
  for (const keys of ['all+fewest', 'reach+fewest+divisor', 'reach+fewest+stuck', 'reach+fewest+divisor+stuck']) assert.ok(seen.has(keys), keys);
});
