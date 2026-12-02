// 격자 따라 똑같이 자르기의 판과 풀이 프로그램 점검: 맞게 자르는 방법의 수를 다른 방법(남은 칸에서 m칸 묶음을 모두 골라 나눈 뒤 모양을 견주기)으로 다시 센다.
// 두 조각은 풀이 프로그램 안의 두 길(돌리고 옮겨 겹치기, 모양을 먼저 정하기)로도 견준다. 돌로 안 되는 판, 칸 넣기를 따지는 것도 여기서 본다.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createRng, randInt } from '../src/core/rng.js';
import { KINDS, MAX_PIECES, MAX_SIDE, MIN_PIECES, checkBoard, isJoined, judgeCut, orientations, sameShape, shapeCells, shapeKey, solve, stoneReason, stonesOf } from '../src/core/samecut.js';
import { bruteCuts, bruteStones, congruent, rowsBoard } from './helpers/brute-samecut.js';

/** 칸 n개짜리 이어진 도형을 아무렇게나 키운 판(시드 난수) */
function randomBoard(rng, w, h, n, k) {
  const shape = new Array(w * h).fill(0);
  shape[randInt(rng, 0, w * h - 1)] = 1;
  let size = 1;
  while (size < n) {
    const cell = randInt(rng, 0, w * h - 1);
    if (shape[cell]) continue;
    const x = cell % w;
    const y = Math.floor(cell / w);
    const near = [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]].some(([a, b]) => a >= 0 && b >= 0 && a < w && b < h && shape[b * w + a]);
    if (near) {
      shape[cell] = 1;
      size += 1;
    }
  }
  return { w, h, k, shape, marks: new Array(w * h).fill(-1) };
}

/** 도형의 칸에 그림을 종류마다 k개씩 아무렇게나 놓는다 */
function withMarks(rng, board, kinds) {
  const cells = shapeCells(board);
  for (let at = cells.length - 1; at > 0; at--) {
    const other = randInt(rng, 0, at);
    [cells[at], cells[other]] = [cells[other], cells[at]];
  }
  const marks = new Array(board.w * board.h).fill(-1);
  let at = 0;
  for (let kind = 0; kind < kinds; kind++) for (let copy = 0; copy < board.k; copy++) marks[cells[at++]] = kind;
  return { ...board, marks };
}

const rect = (w, h, k) => ({ w, h, k, shape: new Array(w * h).fill(1), marks: new Array(w * h).fill(-1) });

test('판의 규격: 가로세로 1~6칸, 조각 2~4개, 그림 세 종류. 그림은 종류마다 조각 수만큼, 도형은 한 덩이', () => {
  assert.deepEqual([MAX_SIDE, MIN_PIECES, MAX_PIECES, KINDS], [6, 2, 4, 3]);
  assert.equal(checkBoard(rowsBoard(['###.', '.###'], 2)), null);
  assert.equal(checkBoard(rowsBoard(['a#b#', '#a#b'], 2)), null);
  assert.equal(checkBoard(rowsBoard(['######'], 3)), null, '한 줄짜리 도형');
  assert.notEqual(checkBoard(rowsBoard(['a###', '####'], 2)), null, '그림이 하나뿐');
  assert.notEqual(checkBoard(rowsBoard(['aaa#', '####'], 2)), null, '그림이 조각 수보다 많다');
  assert.equal(checkBoard(rowsBoard(['a###', '####'], 2), { open: true }), null, '만드는 중인 판');
  assert.notEqual(checkBoard(rowsBoard(['##.#', '##.#'], 2)), null, '떨어진 도형');
  assert.notEqual(checkBoard(rowsBoard(['###', '...'], 2)), null, '칸이 너무 적다');
  assert.notEqual(checkBoard({ ...rect(7, 2, 2) }), null);
  assert.notEqual(checkBoard({ ...rect(3, 3, 5) }), null);
  assert.notEqual(checkBoard({ ...rect(3, 3, 2), marks: [0, -1, -1, -1, -1, -1, -1, -1, 3] }), null);
});

test('모양의 이름: 돌리거나 뒤집어서 겹치는 모양은 이름이 같다(다른 방법으로 견준 것과 같다)', () => {
  const rng = createRng(31);
  let same = 0;
  for (let round = 0; round < 300; round++) {
    const one = shapeCells(randomBoard(rng, 4, 4, randInt(rng, 3, 6), 2));
    const two = shapeCells(randomBoard(rng, 4, 4, one.length, 2));
    assert.equal(sameShape(4, one, two), congruent(4, one, two), `${one} / ${two}`);
    if (congruent(4, one, two)) same += 1;
  }
  assert.ok(same >= 10, `같은 모양 ${same}번`);
  // 돌리고 뒤집은 모양: ㄱ자 네 칸은 여덟 가지, 네모는 한 가지, ㅗ자는 네 가지
  assert.equal(orientations([[0, 0], [0, 1], [0, 2], [1, 2]]).length, 8);
  assert.equal(orientations([[0, 0], [1, 0], [0, 1], [1, 1]]).length, 1);
  assert.equal(orientations([[0, 0], [1, 0], [2, 0], [1, 1]]).length, 4);
  assert.equal(shapeKey(5, [0, 1, 2, 6]), shapeKey(5, [1, 5, 6, 7]));
});

test('풀이 프로그램이 센 자르는 방법의 수가 다른 방법으로 센 수와 같다(작은 도형 500개, 그림이 있는 판과 없는 판)', () => {
  const rng = createRng(7);
  let possible = 0;
  let marked = 0;
  for (let round = 0; round < 500; round++) {
    const w = randInt(rng, 2, 5);
    const h = randInt(rng, 2, 4);
    const k = randInt(rng, 2, 4);
    const n = Math.min(w * h, randInt(rng, 2 * k, 14));
    if (n < 2 * k) continue;
    let board = randomBoard(rng, w, h, n, k);
    const kinds = randInt(rng, 0, 2);
    if (kinds > 0 && n % k === 0 && kinds * k <= n) {
      board = withMarks(rng, board, kinds);
      marked += 1;
    }
    assert.equal(checkBoard(board), null);
    const result = solve(board);
    const cuts = bruteCuts(board);
    assert.equal(result.count, cuts.length, JSON.stringify(board));
    assert.equal(result.possible, cuts.length > 0);
    assert.equal(result.done, true);
    if (result.possible) {
      possible += 1;
      // 보여 주는 한 가지는 맞게 자른 것이다
      assert.equal(judgeCut(board, result.owner).kind, 'ok');
    } else assert.equal(result.owner, null);
  }
  assert.ok(possible >= 100 && marked >= 100, `${possible} ${marked}`);
});

test('네모: 다른 방법으로 다시 센 수와 같고, 두 조각은 풀이 프로그램 안의 두 길이 같은 수를 낸다', () => {
  for (const [w, h, k, count] of [[2, 2, 2, 2], [3, 2, 2, 3], [4, 3, 2, 9], [4, 4, 2, 22], [3, 3, 3, 2], [4, 3, 4, 7], [4, 4, 4, 15], [5, 4, 4, 11], [6, 2, 3, 1]]) {
    assert.equal(solve(rect(w, h, k)).count, count, `${w}×${h}, ${k}조각`);
    assert.equal(bruteCuts(rect(w, h, k)).length, count, `${w}×${h}, ${k}조각(다른 방법)`);
  }
  // 두 조각: 돌리고 옮겨 겹치는 길과 모양을 먼저 정하는 길
  for (const [w, h, count] of [[5, 4, 39], [6, 4, 90], [5, 5, 0]]) {
    assert.equal(solve(rect(w, h, 2)).count, count);
    assert.equal(solve(rect(w, h, 2), { general: true }).count, count);
  }
  const rng = createRng(99);
  for (let round = 0; round < 40; round++) {
    const board = randomBoard(rng, 5, 5, 2 * randInt(rng, 6, 10), 2);
    assert.equal(solve(board).count, solve(board, { general: true }).count, JSON.stringify(board.shape));
  }
  // 가로세로 6칸 네모(풀이 프로그램만으로 센 값): 두 조각 1018가지, 세 조각 2가지, 네 조각 139가지
  assert.equal(solve(rect(6, 6, 2)).count, 1018);
  assert.equal(solve(rect(6, 6, 4)).count, 139);
});

test('돌로 안 되는 판: 돌 칸 수가 다른 방법으로 센 것과 같고, stoneReason이 참인 판은 모두 자를 수 없다', () => {
  const rng = createRng(5);
  let seen = 0;
  for (let round = 0; round < 400; round++) {
    const k = [2, 4][randInt(rng, 0, 1)];
    const n = k * randInt(rng, 2, k === 2 ? 7 : 3);
    const board = randomBoard(rng, 4, 4, Math.min(n, 16), k);
    const cells = shapeCells(board);
    assert.deepEqual(stonesOf(board.w, cells), bruteStones(board));
    if (!stoneReason(board)) continue;
    seen += 1;
    assert.equal(bruteCuts(board).length, 0, JSON.stringify(board.shape));
    assert.equal(solve(board).reason, 'stones');
  }
  assert.ok(seen >= 30, `${seen}판`);
  // 컵 모양(가로세로 3칸 네모에서 위 가운데 칸을 뺀 것): 돌 칸 5개, 돌 없는 칸 3개
  const cup = rowsBoard(['#.#', '###', '###'], 2);
  assert.deepEqual(bruteStones(cup), { stones: 5, plain: 3 });
  assert.equal(solve(cup).reason, 'stones');
  // 칸 수가 나누어떨어지지 않으면 'count'
  assert.equal(solve(rowsBoard(['###', '###', '###'], 2)).reason, 'count');
  // 돌로는 안 보이는데 안 되는 판: 'search'
  const cross = rowsBoard(['.#..', '####', '.#..'], 2);
  assert.equal(bruteCuts(cross).length, 0);
  assert.equal(solve(cross).reason, 'search');
});

test('칸 넣기를 따진다: 넣지 않은 칸, 빈 조각, 떨어진 조각, 칸 수, 모양, 그림의 차례로 처음 걸리는 것 하나', () => {
  const board = rowsBoard(['a##b', '#ab#'], 2);
  const own = (text) => [...text].map((ch) => (ch === '.' ? -1 : Number(ch)));
  assert.equal(judgeCut(board, own('0011.111')).kind, 'loose');
  assert.equal(judgeCut(board, own('00000000')).kind, 'empty');
  assert.deepEqual(judgeCut(board, own('01100110')), { kind: 'apart', piece: 0 });
  assert.deepEqual(judgeCut(board, own('00011111')), { kind: 'size', piece: 0, other: 1 });
  // 왼쪽 네 칸과 오른쪽 네 칸: 왼쪽 조각에 꽃 둘
  assert.deepEqual(judgeCut(board, own('00110011')), { kind: 'double', piece: 0, mark: 0 });
  // ㄱ자와 거울에 비친 ㄱ자는 같은 모양이다. 오른쪽 조각에 하트 둘
  assert.deepEqual(judgeCut(board, own('00010111')), { kind: 'double', piece: 1, mark: 1 });
  // ㄱ자와 번개 모양은 모양이 다르다
  const other = rowsBoard(['###', '###', '##.'], 2);
  assert.deepEqual(judgeCut(other, own('00001111.')), { kind: 'shape', piece: 0, other: 1 });
  // 맞게 자른 것
  const ok = solve(board);
  assert.ok(ok.possible);
  assert.equal(judgeCut(board, ok.owner).kind, 'ok');
  assert.ok(isJoined(board.w, board.h, shapeCells(board)));
});

test('걸음 수의 위 끝을 넘으면 끝까지 못 따졌다고 알린다(찾은 것은 남는다)', () => {
  const big = rect(6, 6, 3);
  const short = solve(big, { limit: 200 });
  assert.equal(short.done, false);
  assert.equal(short.reason, null);
  const full = solve(big, { limit: 2000000 });
  assert.equal(full.done, true);
  assert.equal(full.count, 2);
});
