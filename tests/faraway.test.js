// 별까지 몇 년의 셈 점검: 걸리는 시간, 칸, 화면의 값, 네 자리 묶음, 단위 고르기를 다른 방법(숫자 글자의 세로 나눗셈)으로 다시 구한다.
// 거리와 빠르기가 실제 값을 어림한 것인지도 여기서 수로 본다.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { DISTANCE, HOURS, PLACES, RIDES, RUNG_COUNT, SPEED, TIMES, UNITS, baseLineOf, checkBoard, closeness, digitsOf, groupsOf, itemOk, perUnit, readItem, readOf, rungOf, shownOf, solve, timeOf, trailingZeros, unitFor, wholeOf } from '../src/core/faraway.js';
import { DISTANCE_TEXT, HOUR_SPEED_TEXT, LIGHT_SECOND_TEXT, SECONDS, addText, bruteRung, bruteShown, bruteWhole, longDivide, parseKorean, timesSmall, timesText } from './helpers/brute-faraway.js';

test('세로 나눗셈 도우미가 맞게 셈한다', () => {
  assert.equal(longDivide('1000', '7'), '142');
  assert.equal(longDivide('40000000000000', '35040'), '1141552511');
  assert.equal(longDivide('5', '7'), '0');
  assert.equal(addText('999', '1'), '1000');
  assert.equal(timesSmall('35040', 0), '0');
  assert.equal(timesText('300000', '31536000'), '9460800000000');
  assert.equal(parseKorean('1억 5000만'), '150000000');
  assert.equal(parseKorean('4만 75'), '40075');
  assert.equal(parseKorean('40조 2000억'), '40200000000000');
});

test('거리와 빠르기: 따로 적은 읽는 글과 같다. 빛은 1초에 30만 킬로미터이고, 1년은 365일이다', () => {
  assert.deepEqual(PLACES, Object.keys(DISTANCE_TEXT));
  for (const place of PLACES) assert.equal(DISTANCE[place].toString(), parseKorean(DISTANCE_TEXT[place]), place);
  for (const ride of RIDES.filter((item) => item !== 'light')) assert.equal(SPEED[ride].toString(), parseKorean(HOUR_SPEED_TEXT[ride]), ride);
  assert.equal(SPEED.light.toString(), timesSmall(parseKorean(LIGHT_SECOND_TEXT), 3600));
  for (const unit of UNITS) {
    const [num, den] = HOURS[unit];
    assert.equal(Number(num) * 3600, SECONDS[unit] * Number(den), unit);
  }
  // 가까운 차례, 느린 차례
  for (let i = 1; i < PLACES.length; i++) assert.ok(DISTANCE[PLACES[i]] > DISTANCE[PLACES[i - 1]]);
  for (let i = 1; i < RIDES.length; i++) assert.ok(SPEED[RIDES[i]] > SPEED[RIDES[i - 1]]);
});

test('어림한 값은 실제 값에 가깝다(앞의 한두 숫자로 반올림한 값)', () => {
  const round = (value, keep) => {
    const step = 10 ** (Math.floor(Math.log10(value)) + 1 - keep);
    return Math.round(value / step) * step;
  };
  const LY = 9460730472580.8; // 1광년(킬로미터)
  assert.equal(Number(DISTANCE.earth), round(40075, 1)); // 지구 적도 둘레
  assert.equal(Number(DISTANCE.moon), round(384400, 2)); // 달까지의 평균 거리
  assert.equal(Number(DISTANCE.sun), round(149597871, 2)); // 태양까지의 평균 거리
  assert.equal(Number(DISTANCE.nearest), round(4.2465 * LY, 2)); // 가장 가까운 항성(4.2465광년)
  assert.equal(Number(SPEED.rocket), round(11.2 * 3600, 1)); // 지구를 벗어나는 빠르기 1초에 11.2킬로미터
  assert.equal(Number(perUnit('light', 'second')), round(299792.458, 1)); // 빛
  assert.equal(Number(DISTANCE.busan), round(416, 1)); // 경부고속도로
  // "왜 그럴까?" 끝 장의 더 자세한 값
  assert.equal(parseKorean('4만 75'), '40075');
  assert.equal(parseKorean('38만 4400'), '384400');
  assert.equal(Number(parseKorean('1억 4960만')), round(149597871, 4));
  assert.equal(Number(parseKorean('40조 2000억')), round(4.2465 * LY, 3));
  assert.equal(Number(parseKorean('4만 320')), 11.2 * 3600);
  assert.equal(Number(parseKorean('29만 9792')), Math.floor(299792.458));
  assert.equal(365.25 * 24, 365 * 24 + 6);
  // 빛이 1년 동안 가는 거리(이 판의 값)는 9조 4608억, 1광년과 0.01배 안쪽이다
  assert.equal(perUnit('light', 'year').toString(), parseKorean('9조 4608억'));
  assert.ok(Math.abs(Number(perUnit('light', 'year')) - LY) / LY < 0.001);
  // 가장 가까운 별의 빛은 4년쯤 걸린다
  assert.equal(wholeOf(timeOf('nearest', 'light', 'year')), 4n);
});

test('모든 곳, 탈것, 단위, 빠르기의 배에서 걸리는 시간의 정수 부분, 칸, 화면의 값이 세로 나눗셈과 같다', () => {
  let count = 0;
  for (const place of PLACES) {
    for (const ride of RIDES) {
      for (const unit of UNITS) {
        for (const times of TIMES) {
          const time = timeOf(place, ride, unit, times);
          const whole = bruteWhole(place, ride, unit, times);
          const where = `${place} ${ride} ${unit} ×${times}`;
          assert.equal(wholeOf(time).toString(), whole, where);
          assert.equal(rungOf(time), bruteRung(whole), where);
          if (whole !== '0') assert.equal(shownOf(time).toString(), bruteShown(whole), where);
          // 화면의 값은 칸을 바꾸지 않는다
          if (whole !== '0') assert.equal(digitsOf(shownOf(time)), whole.length, where);
          // 분수는 약분되어 있고 분모는 0이 아니다
          assert.ok(time.den > 0n);
          count += 1;
        }
      }
    }
  }
  assert.equal(count, PLACES.length * RIDES.length * UNITS.length * TIMES.length);
});

test('걸리는 시간의 숫자 개수는 두 수(거리와 정한 때 동안 가는 거리)의 숫자 개수의 차이이거나 그보다 하나 많다. 앞자리끼리 견주어 거리가 크거나 같으면 하나 많다', () => {
  const tally = { more: 0, even: 0 };
  for (const place of PLACES) {
    for (const ride of RIDES) {
      for (const unit of UNITS) {
        const per = perUnit(ride, unit);
        const whole = bruteWhole(place, ride, unit);
        if (per === null || whole === '0') continue;
        const [a, b] = [DISTANCE[place].toString(), per.toString()];
        const gap = a.length - b.length;
        // 앞자리끼리: 짧은 쪽 뒤에 0을 붙여 길이를 맞추고 견준다
        const width = Math.max(a.length, b.length);
        const ahead = a.padEnd(width, '0') >= b.padEnd(width, '0');
        assert.equal(whole.length, ahead ? gap + 1 : gap, `${place} ${ride} ${unit}`);
        tally[ahead ? 'more' : 'even'] += 1;
      }
    }
  }
  assert.deepEqual(tally, { more: 43, even: 44 });
});

test('빠르기를 열 배로 하면 칸이 하나 내려간다(정수 부분이 10 이상일 때). 백 배면 둘', () => {
  for (const place of PLACES) {
    for (const ride of RIDES) {
      for (const unit of UNITS) {
        const first = rungOf(timeOf(place, ride, unit));
        if (first >= 1) assert.equal(rungOf(timeOf(place, ride, unit, 10)), first - 1, `${place} ${ride} ${unit}`);
        if (first >= 2) assert.equal(rungOf(timeOf(place, ride, unit, 100)), first - 2, `${place} ${ride} ${unit}`);
      }
    }
  }
});

test('정한 때 동안 가는 거리: 정수일 때만 적는다. 걸어서 1년은 4를 24번, 그것을 365번 더한 3만 5040킬로미터', () => {
  let day = '0';
  for (let i = 0; i < 24; i++) day = addText(day, '4');
  let year = '0';
  for (let i = 0; i < 365; i++) year = addText(year, day);
  assert.equal(perUnit('walk', 'year').toString(), year);
  assert.equal(year, '35040');
  assert.equal(perUnit('walk', 'second'), null);
  assert.equal(perUnit('walk', 'minute'), null);
  assert.equal(perUnit('plane', 'minute'), 15n);
  assert.equal(perUnit('car', 'year', 10), 8760000n);
  assert.deepEqual(baseLineOf('light'), { unit: 'second', value: 300000n });
  assert.deepEqual(baseLineOf('walk', 10), { unit: 'hour', value: 40n });
});

test('네 자리 묶음과 읽는 꼴, 끝의 0', () => {
  assert.deepEqual(groupsOf(40000000000000n), [{ text: '40', at: 3 }, { text: '0000', at: 2 }, { text: '0000', at: 1 }, { text: '0000', at: 0 }]);
  assert.deepEqual(groupsOf(35040n), [{ text: '3', at: 1 }, { text: '5040', at: 0 }]);
  assert.deepEqual(groupsOf(4n), [{ text: '4', at: 0 }]);
  assert.deepEqual(groupsOf(1000n), [{ text: '1000', at: 0 }]);
  assert.deepEqual(readOf(40000000000000n), [{ text: '40', at: 3 }]);
  assert.deepEqual(readOf(150000000n), [{ text: '1', at: 2 }, { text: '5000', at: 1 }]);
  assert.deepEqual(readOf(35040n), [{ text: '3', at: 1 }, { text: '5040', at: 0 }]);
  assert.deepEqual(readOf(1100000000n), [{ text: '11', at: 2 }]);
  // 묶음을 이으면 처음 수, 읽는 꼴을 되읽으면 처음 수
  for (const value of [1n, 9n, 10n, 9999n, 10000n, 10001n, 35040n, 150000000n, 9460800000000n, 40000000000000n]) {
    assert.equal(groupsOf(value).map((group) => group.text).join(''), value.toString());
    assert.equal(parseKorean(readOf(value).map((part) => `${part.text}${['', '만', '억', '조'][part.at]}`).join(' ')), value.toString());
    assert.equal(trailingZeros(value), value.toString().match(/0*$/)[0].length);
  }
});

test('고른 칸과 센 칸: 같으면 same, 한 칸 차이는 near, 두 칸 이상은 far', () => {
  assert.deepEqual(closeness(4, 4), { gap: 0, kind: 'same' });
  assert.deepEqual(closeness(3, 4), { gap: 1, kind: 'near' });
  assert.deepEqual(closeness(5, 4), { gap: 1, kind: 'near' });
  assert.deepEqual(closeness(9, 4), { gap: 5, kind: 'far' });
});

test('직접 만들기의 단위: 시간이 1 이상인 가장 긴 단위. 1초도 안 걸리면 없다', () => {
  for (const place of PLACES) {
    for (const ride of RIDES) {
      const longest = [...UNITS].reverse().find((unit) => bruteWhole(place, ride, unit) !== '0') ?? null;
      assert.equal(unitFor(place, ride), longest, `${place} ${ride}`);
    }
  }
  assert.equal(unitFor('nearest', 'walk'), 'year');
  assert.equal(unitFor('town', 'walk'), 'hour');
  assert.equal(unitFor('earth', 'light'), null);
  assert.equal(unitFor('town', 'rocket'), 'second');
});

test('물음과 판의 규격: 이름, 배, 칸이 0~11인 것만', () => {
  assert.ok(itemOk(readItem('nearest walk year')));
  assert.deepEqual(readItem('sun car year x10'), { ask: 'ten', place: 'sun', ride: 'car', unit: 'year', times: 10 });
  assert.ok(itemOk(readItem('sun car year x10')));
  assert.equal(itemOk(readItem('sun car year x1000')), false);
  assert.equal(itemOk({ ask: 'trip', place: 'mars', ride: 'walk', unit: 'year' }), false);
  assert.equal(itemOk({ ask: 'trip', place: 'sun', ride: 'walk', unit: 'year', times: 10 }), false);
  // 걸어서 별까지 몇 시간은 10조 시간이라 칸(천억까지)을 넘는다. 빛으로 지구 한 바퀴는 1초도 안 걸린다
  assert.equal(itemOk(readItem('nearest walk hour')), false);
  assert.equal(itemOk(readItem('earth light second')), false);
  assert.equal(RUNG_COUNT, 12);
  assert.equal(checkBoard({ items: [] }), 'items');
  assert.equal(checkBoard({ items: [readItem('moon car day')] }), null);
  assert.equal(checkBoard({ items: [readItem('moon car day'), { ask: 'trip' }] }), 'item');
  const solved = solve({ items: [readItem('nearest walk year'), readItem('sun car year x10')] });
  assert.deepEqual(solved.items[0], { rung: 9, whole: '1141552511', shown: '1100000000', base: null });
  assert.deepEqual(solved.items[1], { rung: 1, whole: '17', shown: '17', base: { rung: 2, shown: '170' } });
});
