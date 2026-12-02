// 두 조각으로 가르기의 판과 풀이 프로그램 점검: 맞게 가르는 방법의 수를 다른 방법(칸마다 쪽을 모두 정해 보기)으로 다시 센다.
// 가르는 선이 가장자리에 닿는 곳(두 곳 또는 없음), 가장자리를 두 곳에서 끊는 방법, 나란히 붙은 짝도 다른 방법으로 다시 따진다.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createRng, randInt } from '../src/core/rng.js';
import { KINDS, MAX_SIDE, MIN_SIDE, checkBoard, divisionOk, kindsOf, piecesOf, rimCells, rimCuts, rimReading, rimSplits, sideBySide, solve, tally } from '../src/core/twopiece.js';
import { bruteDivisions, bruteRim, bruteRimCuts, bruteSideBySide, rimChanges, rowsBoard } from './helpers/brute-twopiece.js';

/** 아무렇게나 놓은 판(시드 난수) */
function randomBoard(rng, w, h, k) {
  const cells = Array.from({ length: w * h }, (_, cell) => cell);
  for (let at = cells.length - 1; at > 0; at--) {
    const other = randInt(rng, 0, at);
    [cells[at], cells[other]] = [cells[other], cells[at]];
  }
  const pics = new Array(w * h).fill(-1);
  for (let kind = 0; kind < k; kind++) {
    pics[cells[2 * kind]] = kind;
    pics[cells[2 * kind + 1]] = kind;
  }
  return { w, h, pics };
}

/** 종류 k개를 짝으로 놓는 모든 판(종류의 이름만 다른 것은 한 번) */
function allBoards(w, h, k) {
  const n = w * h;
  const pics = new Array(n).fill(-1);
  const out = [];
  const place = (kind, from) => {
    if (kind === k) {
      out.push({ w, h, pics: pics.slice() });
      return;
    }
    for (let one = from; one < n; one++) {
      if (pics[one] !== -1) continue;
      pics[one] = kind;
      for (let two = one + 1; two < n; two++) {
        if (pics[two] !== -1) continue;
        pics[two] = kind;
        place(kind + 1, one + 1);
        pics[two] = -1;
      }
      pics[one] = -1;
    }
  };
  place(0, 0);
  return out;
}

test('판의 규격: 크기 2~5, 그림은 여섯 종류, 종류마다 꼭 두 개, 두 종류 이상', () => {
  assert.deepEqual([MIN_SIDE, MAX_SIDE, KINDS], [2, 5, 6]);
  assert.equal(checkBoard(rowsBoard(['ab.', '...', 'ab.'])), null);
  assert.notEqual(checkBoard(rowsBoard(['a..', '...', '..a'])), null, '한 종류뿐');
  assert.notEqual(checkBoard(rowsBoard(['ab.', '...', 'a..'])), null, '짝이 없는 그림');
  assert.notEqual(checkBoard(rowsBoard(['aab', '...', 'ab.'])), null, '세 개');
  assert.equal(checkBoard(rowsBoard(['ab.', '...', 'a..']), { open: true }), null, '놓는 중인 판');
  assert.notEqual(checkBoard({ w: 6, h: 3, pics: new Array(18).fill(-1) }, { open: true }), null);
  assert.notEqual(checkBoard({ w: 3, h: 3, pics: [0, 0, 6, 6, -1, -1, -1, -1, -1] }), null);
});

test('조각 나누기와 세기: 같은 색끼리 이어진 덩이가 한 조각이다. 맞게 가른 것은 두 조각이고 조각마다 종류마다 하나씩이다', () => {
  const board = rowsBoard(['a.b', '...', 'a.b']);
  assert.equal(piecesOf(board, [0, 0, 0, 0, 0, 0, 0, 0, 0]).length, 1);
  // 가운데 줄만 파랑: 노랑이 위와 아래로 떨어져 조각이 셋
  assert.equal(piecesOf(board, [0, 0, 0, 1, 1, 1, 0, 0, 0]).length, 3);
  const top = [1, 1, 1, 0, 0, 0, 0, 0, 0];
  assert.equal(divisionOk(board, top), true);
  assert.deepEqual(tally(board, [0, 1, 2]).slice(0, 2), [1, 1]);
  const left = [1, 0, 0, 1, 0, 0, 1, 0, 0];
  assert.equal(piecesOf(board, left).length, 2);
  assert.equal(divisionOk(board, left), false, '사과 둘이 왼쪽 조각에');
});

test('풀이 프로그램이 센 맞게 가르는 방법의 수가, 칸마다 쪽을 모두 정해 보는 방법으로 센 수와 같다(3×3~4×4, 2×5의 판 300개)', () => {
  const rng = createRng(20261202);
  const sizes = [[3, 3, 2], [3, 3, 3], [3, 3, 4], [4, 3, 3], [3, 4, 4], [4, 3, 5], [4, 4, 4], [4, 4, 5], [4, 4, 6], [2, 5, 3]];
  for (const [w, h, k] of sizes) {
    for (let at = 0; at < 30; at++) {
      const board = randomBoard(rng, w, h, k);
      const result = solve(board);
      const all = bruteDivisions(board);
      assert.equal(result.count, all.length, `${w}×${h} ${board.pics.join(',')}`);
      assert.equal(result.possible, all.length > 0);
      if (result.possible) assert.equal(divisionOk(board, result.colors), true);
      else assert.equal(result.colors, null);
    }
  }
});

test('가르는 선은 가장자리의 두 곳에 닿거나 한 곳에도 닿지 않는다: 두 조각으로 가르는 모든 방법에서 가장자리를 돌 때 쪽이 바뀌는 수는 2나 0이다', () => {
  for (const [w, h] of [[3, 3], [4, 3], [4, 4], [2, 5], [5, 3]]) {
    const all = bruteDivisions({ w, h, pics: new Array(w * h).fill(-1) });
    const changes = new Set(all.map((side) => rimChanges(w, h, side)));
    assert.deepEqual([...changes].sort(), w >= 3 && h >= 3 ? [0, 2] : [2], `${w}×${h}`);
  }
  // 그림이 없는 판을 두 조각으로 가르는 방법: 3×3은 53가지, 4×4는 627가지
  assert.equal(bruteDivisions({ w: 3, h: 3, pics: new Array(9).fill(-1) }).length, 53);
  assert.equal(bruteDivisions({ w: 4, h: 4, pics: new Array(16).fill(-1) }).length, 627);
});

test('가장자리: 왼쪽 위에서 시계 방향으로 한 바퀴. 두 곳에서 끊는 방법은 칸 수 × (칸 수 − 1) ÷ 2가지다', () => {
  for (let w = MIN_SIDE; w <= MAX_SIDE; w++) {
    for (let h = MIN_SIDE; h <= MAX_SIDE; h++) {
      assert.deepEqual(rimCells(w, h), bruteRim(w, h), `${w}×${h}`);
      const length = bruteRim(w, h).length;
      assert.equal(rimCuts(w, h), (length * (length - 1)) / 2);
      // 이웃한 가장자리 칸은 변으로 붙어 있다
      const rim = rimCells(w, h);
      rim.forEach((cell, index) => {
        const next = rim[(index + 1) % rim.length];
        assert.equal(Math.abs((cell % w) - (next % w)) + Math.abs(Math.floor(cell / w) - Math.floor(next / w)), 1, `${w}×${h} ${cell}`);
      });
    }
  }
  assert.equal(rimCuts(3, 3), 28);
  assert.equal(rimCuts(5, 5), 120);
});

test('가장자리를 두 곳에서 끊어 짝을 모두 가를 수 있는지와 나란히 붙은 짝을 다른 방법으로 다시 따진다. 끊을 수 없으면 가를 수 없다', () => {
  const rng = createRng(7);
  for (const [w, h, k] of [[3, 3, 3], [3, 3, 4], [4, 3, 4], [4, 4, 5], [5, 4, 6], [5, 5, 6]]) {
    for (let at = 0; at < 40; at++) {
      const board = randomBoard(rng, w, h, k);
      const { good } = bruteRimCuts(board);
      const onRim = kindsOf(board).some((kind) => rimCells(w, h).filter((cell) => board.pics[cell] === kind).length === 2);
      assert.equal(rimSplits(board), good > 0 || !onRim, board.pics.join(','));
      assert.deepEqual(rimReading(board).side, bruteSideBySide(board), board.pics.join(','));
      const result = solve(board);
      if (!rimSplits(board)) assert.equal(result.possible, false, board.pics.join(','));
      if (sideBySide(board)) {
        assert.equal(rimSplits(board), false);
        assert.equal(result.reason, 'rim');
      }
    }
  }
});

test('가장자리를 따라 읽는 줄은 나란히 붙은 짝을 끝과 처음으로 가르지 않는 칸에서 시작한다', () => {
  // 위 줄 오른쪽 끝과 오른쪽 줄의 짝, 왼쪽 위 칸과 왼쪽 줄의 짝: 왼쪽 위에서 읽으면 사과 짝이 끝과 처음으로 갈린다
  const board = rowsBoard(['a.b', 'a.b', 'c.c']);
  const reading = rimReading(board);
  const letters = reading.cells.map((cell) => board.pics[cell]).filter((kind) => kind >= 0);
  assert.notEqual(letters[0], letters.at(-1));
  assert.equal(reading.start, reading.cells[0]);
  assert.deepEqual(reading.side, [0, 1, 2]);
  assert.equal(solve(board).possible, false);
});

test('그림이 두 종류인 판은 모두 가를 수 있다(3×3, 4×3의 모든 판). 세 종류인 판은 가장자리에 짝 셋이 저마다 나란히 붙어 있을 때만 안 된다(3×3, 4×3의 모든 판)', () => {
  for (const [w, h] of [[3, 3], [4, 3]]) {
    const two = allBoards(w, h, 2);
    assert.equal(two.length, w * h === 9 ? 378 : 1485);
    for (const board of two) assert.equal(solve(board).possible, true, board.pics.join(','));
    const three = allBoards(w, h, 3);
    let no = 0;
    for (const board of three) {
      const result = solve(board);
      assert.equal(result.possible, !sideBySide(board), board.pics.join(','));
      if (!result.possible) no += 1;
    }
    // 3×3은 1,260판 가운데 56판, 4×3은 13,860판 가운데 420판이 안 된다
    assert.deepEqual([three.length, no], w * h === 9 ? [1260, 56] : [13860, 420]);
  }
});

test('네 종류부터는 나란히 붙은 짝이 셋이 아니어도 안 되는 판이 있고, 가장자리로는 보이지 않는 판도 있다', () => {
  // 붙은 짝이 둘(사과, 물고기)뿐인데 가장자리를 두 곳에서 끊어 짝을 모두 가를 수 없는 판
  const rim = rowsBoard(['aab', 'c.b', 'dcd']);
  assert.equal(sideBySide(rim), false);
  assert.deepEqual(rimReading(rim).side, [0, 1]);
  assert.equal(bruteRimCuts(rim).good, 0);
  assert.equal(bruteDivisions(rim).length, 0);
  assert.equal(solve(rim).reason, 'rim');
  // 가장자리를 두 곳에서 끊어 짝을 가를 수는 있지만 모든 경우를 따져야 안 되는 줄 아는 판(4×3)
  const search = rowsBoard(['aab.', 'ccb.', 'dd..']);
  assert.ok(bruteRimCuts(search).good > 0);
  assert.equal(bruteDivisions(search).length, 0);
  assert.equal(solve(search).reason, 'search');
});

test('가장 큰 판(5×5)도 금방 푼다', () => {
  const rng = createRng(99);
  const started = performance.now();
  for (let at = 0; at < 30; at++) solve(randomBoard(rng, 5, 5, 2 + (at % 5)));
  assert.ok(performance.now() - started < 1500, `${performance.now() - started}ms`);
});
