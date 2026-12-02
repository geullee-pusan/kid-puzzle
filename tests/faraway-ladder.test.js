// 별까지 몇 년의 사다리 점검: 단계마다 정해 둔 판이 규격에 맞고, 답(칸)을 세로 나눗셈으로 다시 구한다.
// 단계의 뜻(가까운 곳, 달과 태양, 가장 가까운 별, 열 배, 빛)에 맞는지, 더 작은 판이 더 가까운 곳의 같은 꼴인지도 본다.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { BOARDS, FIRST_MAKE, LADDER, MAKE_LEVEL, TOP_LEVEL, generateBoard, madeBoard, nextSeed, rungOf, smallBoards, smallerItems, solveOnce } from '../src/core/faraway-ladder.js';
import { PLACES, RIDES, RUNG_COUNT, checkBoard } from '../src/core/faraway.js';
import { smallerFaraway } from '../src/core/smaller.js';
import { bruteRung, bruteShown, bruteWhole } from './helpers/brute-faraway.js';

const asked = (item) => (item.ask === 'ten' ? item.times : 1);
const whole = (item, times = asked(item)) => bruteWhole(item.place, item.ride, item.unit, times);

test('사다리: 다섯 단계와 직접 만들기, 기본·응용·도전', () => {
  assert.deepEqual(LADDER.map((rung) => [rung.level, rung.tag, rung.mode]), [
    [1, 'basic', 'near'],
    [2, 'basic', 'moon'],
    [3, 'applied', 'nearest'],
    [4, 'applied', 'ten'],
    [5, 'challenge', 'light'],
    [6, 'challenge', 'make'],
  ]);
  assert.equal(TOP_LEVEL, 5);
  assert.equal(MAKE_LEVEL, 6);
  assert.throws(() => rungOf(7));
  assert.throws(() => generateBoard(6, 1));
  assert.throws(() => generateBoard(1, 0));
});

test('정해 둔 판: 규격에 맞고 물음이 셋이다. 답(칸)과 화면의 값을 세로 나눗셈으로 다시 구한다. 칸이 헷갈리는 물음(앞 두 숫자가 80 이상)은 없다', () => {
  for (const [level, list] of Object.entries(BOARDS)) {
    assert.equal(list.length, 4, level);
    for (const board of list) {
      assert.equal(checkBoard(board), null);
      assert.equal(board.items.length, 3);
      const solution = solveOnce(board);
      board.items.forEach((item, index) => {
        const text = whole(item);
        assert.equal(solution.items[index].rung, bruteRung(text), JSON.stringify(item));
        assert.equal(solution.items[index].shown, bruteShown(text));
        assert.ok(solution.items[index].rung >= 0 && solution.items[index].rung < RUNG_COUNT);
        assert.ok(Number(text.slice(0, 2)) < 80 || text.length === 1, `${JSON.stringify(item)}: ${text}`);
        if (item.ask === 'ten') assert.equal(solution.items[index].base.shown, bruteShown(whole(item, 1)));
      });
      // 한 판의 답이 모두 같은 칸이 아니다
      assert.ok(new Set(solution.items.map((item) => item.rung)).size >= 2, JSON.stringify(board));
      // 한 판에 같은 물음이 두 번 나오지 않는다
      assert.equal(new Set(board.items.map((item) => JSON.stringify(item))).size, 3);
    }
  }
});

test('단계의 뜻: 가까운 곳은 몇 시간·며칠, 달과 태양, 가장 가까운 별은 몇 년, 열 배는 모두 빠르기를 바꾼 물음, 빛은 판마다 빛이 둘 이상', () => {
  const items = (level) => BOARDS[level].flatMap((board) => board.items);
  for (const item of items(1)) {
    assert.ok(['town', 'busan', 'earth'].includes(item.place));
    assert.ok(['hour', 'day'].includes(item.unit));
    assert.equal(item.ask, 'trip');
  }
  for (const item of items(2)) assert.ok(['moon', 'sun'].includes(item.place) && item.ask === 'trip' && item.ride !== 'light');
  for (const item of items(3)) assert.ok(item.place === 'nearest' && item.unit === 'year' && item.ride !== 'light' && item.ask === 'trip');
  // 3단계: 로켓으로 가도 10만 년이 넘는다
  assert.ok(items(3).some((item) => item.ride === 'rocket' && whole(item).length === 6));
  for (const item of items(4)) {
    assert.equal(item.ask, 'ten');
    assert.ok([10, 100].includes(item.times));
    // 처음 빠르기의 칸에서 열 배면 하나, 백 배면 둘 내려간다
    assert.equal(bruteRung(whole(item)), bruteRung(whole(item, 1)) - String(item.times).length + 1);
  }
  for (const board of BOARDS[5]) assert.ok(board.items.filter((item) => item.ride === 'light').length >= 2);
  assert.ok(items(5).some((item) => item.ride === 'walk'));
  // 빛: 달에서 1초쯤, 태양에서 8분쯤, 가장 가까운 별에서 4년쯤
  assert.equal(bruteWhole('moon', 'light', 'second'), '1');
  assert.equal(bruteWhole('sun', 'light', 'minute'), '8');
  assert.equal(bruteWhole('nearest', 'light', 'year'), '4');
  // 첫 판의 첫 물음: 걸어서 옆 도시까지 5시간
  assert.deepEqual(generateBoard(1, 1).board.items[0], { ask: 'trip', place: 'town', ride: 'walk', unit: 'hour' });
  assert.equal(bruteWhole('town', 'walk', 'hour'), '5');
});

test('판 내기: 같은 번호는 같은 판, 이웃한 판은 다르다. 작은 판은 1단계의 1번 판', () => {
  for (let level = 1; level <= TOP_LEVEL; level++) {
    for (let seed = 1; seed <= 8; seed++) {
      assert.deepEqual(generateBoard(level, seed), generateBoard(level, seed));
      assert.notDeepEqual(generateBoard(level, seed).board, generateBoard(level, nextSeed(level, seed)).board);
    }
  }
  assert.deepEqual(generateBoard(1, 3, { small: true }).board, generateBoard(1, 1).board);
  assert.equal(generateBoard(2, 3, { small: true }).small, false);
});

test('더 작은 판: 탈것, 단위, 배는 그대로이고 더 가까운 곳이다. 칸이 원래보다 낮다. 같은 판에는 같은 판들이 나온다', () => {
  let withSmall = 0;
  for (let level = 1; level <= TOP_LEVEL; level++) {
    for (const board of BOARDS[level]) {
      const { yes, no } = smallBoards({ board });
      assert.deepEqual(no, []);
      assert.deepEqual(smallBoards({ board }), { yes, no });
      if (yes.length > 0) withSmall += 1;
      for (const small of yes) {
        assert.equal(checkBoard(small), null);
        for (const item of small.items) {
          const from = board.items.find((origin) => origin.ask === item.ask && origin.ride === item.ride && origin.unit === item.unit && origin.times === item.times && PLACES.indexOf(origin.place) > PLACES.indexOf(item.place) && bruteRung(whole(origin)) > bruteRung(whole(item)));
          assert.ok(from, JSON.stringify(item));
          assert.ok(bruteRung(whole(item)) >= 0);
        }
      }
      for (const item of board.items) for (const small of smallerItems(item)) assert.ok(bruteRung(whole(small)) < bruteRung(whole(item)));
      // 틀에 내놓는 함수
      const picked = smallerFaraway({ board }, 0);
      if (yes.length === 0) assert.equal(picked, null);
      else assert.deepEqual(picked, { board: yes[0] });
    }
  }
  // 2단계부터는 대개 더 작은 판이 있다
  assert.ok(withSmall >= 16, String(withSmall));
});

test('직접 만든 판: 걸리는 시간 물음 하나. 1초도 안 걸리거나 천억 칸을 넘으면 판이 되지 않는다', () => {
  let made = 0;
  for (const place of PLACES) {
    for (const ride of RIDES) {
      const board = madeBoard(place, ride);
      if (!board) continue;
      made += 1;
      assert.equal(checkBoard(board), null);
      assert.equal(board.items.length, 1);
      const [item] = board.items;
      assert.equal(item.place, place);
      assert.equal(item.ride, ride);
      assert.notEqual(whole(item), '0');
      // 직접 만든 판의 칸은 늘 천억 안쪽이다(가장 긴 것이 걸어서 가장 가까운 별까지 십억 칸)
      assert.ok(bruteRung(whole(item)) <= 9);
    }
  }
  // 판이 되지 않는 것은 빛으로 옆 도시, 부산, 지구 한 바퀴(1초도 안 걸린다)뿐이다
  assert.deepEqual(PLACES.flatMap((place) => RIDES.filter((ride) => !madeBoard(place, ride)).map((ride) => `${place} ${ride}`)), ['town light', 'busan light', 'earth light']);
  assert.deepEqual(madeBoard(FIRST_MAKE.place, FIRST_MAKE.ride), { items: [{ ask: 'trip', place: 'nearest', ride: 'walk', unit: 'year' }] });
  assert.equal(madeBoard('earth', 'light'), null);
  assert.ok(made >= 38, String(made));
});
