// 아무렇게나 누르기의 셈: 컴퓨터의 짐작(규칙 글 그대로 다시 짠 것과 견준다), 줄 살펴보기, 동전과 사람이 적은 줄,
// 같은 면이 k번 이상 이어질 확률(모든 줄을 늘어놓아 다시 센다), 판 점검과 풀이.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  LIMITS,
  MANY,
  PERSON,
  bookOf,
  checkBoard,
  coinGuessCount,
  coinRow,
  copyBoard,
  exactlyCount,
  facesOf,
  guessNext,
  longRowCount,
  longestRun,
  longestTally,
  perThousand,
  personRow,
  playAgainst,
  runsOf,
  sameBoard,
  shortRowCount,
  solve,
  switchesOf,
} from '../src/core/random.js';
import { bruteGuess, bruteHits, bruteLongest, longestHistogram, rowOf } from './helpers/brute-random.js';

test('컴퓨터의 짐작은 규칙 글 그대로 다시 짠 것과 모든 줄(12개까지)에서 같다', () => {
  for (let n = 0; n <= 12; n++) {
    for (let mask = 0; mask < 2 ** n; mask++) {
      const row = rowOf(mask, n);
      assert.equal(guessNext(row), bruteGuess(row), row.join(''));
    }
  }
  // 처음은 해, 둘째와 셋째는 바로 앞과 다른 쪽
  assert.equal(guessNext([]), 0);
  assert.equal(guessNext([0]), 1);
  assert.equal(guessNext([1, 1]), 0);
  // 해 해 달 뒤에 달이 두 번, 해가 한 번 나왔으면 달
  assert.equal(guessNext([0, 0, 1, 1, 0, 0, 1, 1, 0, 0, 1, 0, 0, 0, 1]), 1);
});

test('하나씩 맞혀 보기: 매번 그 앞까지만 보고 짐작한다. 맞힌 수는 다시 짠 것과 같다', () => {
  for (let n = 1; n <= 10; n++) {
    for (let mask = 0; mask < 2 ** n; mask += 7) {
      const row = rowOf(mask, n);
      const result = playAgainst(row);
      assert.deepEqual(result.guesses, row.map((_, index) => guessNext(row.slice(0, index))));
      assert.deepEqual(result.hits, row.map((face, index) => result.guesses[index] === face));
      assert.equal(result.count, bruteHits(row));
    }
  }
  // 번갈아 누르면 모두 맞히고, 짐작과 반대로 누르면 하나도 못 맞힌다
  assert.equal(playAgainst(Array.from({ length: 30 }, (_, index) => index % 2)).count, 30);
  const anti = [];
  for (let index = 0; index < 30; index++) anti.push(1 - guessNext(anti));
  assert.equal(playAgainst(anti).count, 0);
});

test('진짜 동전이면 어떤 줄이 나와도 맞히는 수의 평균이 꼭 절반이다(14개까지의 모든 줄을 더한다)', () => {
  for (let n = 1; n <= 14; n++) {
    let total = 0;
    for (let mask = 0; mask < 2 ** n; mask++) total += playAgainst(rowOf(mask, n)).count;
    assert.equal(total, n * 2 ** (n - 1), `${n}번`);
  }
});

test('공책: 세 번의 묶음마다 그다음 면의 수. 다 더하면 누른 수에서 3을 뺀 수다', () => {
  const row = [0, 0, 1, 1, 0, 0, 1, 1, 0];
  const table = bookOf(row);
  assert.equal(table.length, 8);
  assert.deepEqual(table[0b001], [0, 2]);
  assert.deepEqual(table[0b011], [2, 0]);
  assert.deepEqual(table[0b110], [1, 0]);
  assert.deepEqual(table[0b100], [0, 1]);
  for (let mask = 0; mask < 2 ** 9; mask += 5) {
    const seq = rowOf(mask, 9);
    assert.equal(bookOf(seq).flat().reduce((sum, value) => sum + value, 0), 6);
  }
  assert.equal(bookOf([0, 1]).flat().reduce((sum, value) => sum + value, 0), 0);
});

test('줄 살펴보기: 묶음, 가장 길게 이어진 수, 바뀐 수, 면마다의 수(10개까지의 모든 줄)', () => {
  for (let n = 1; n <= 10; n++) {
    for (let mask = 0; mask < 2 ** n; mask++) {
      const row = rowOf(mask, n);
      const runs = runsOf(row);
      assert.deepEqual(runs.flatMap((run) => Array.from({ length: run.length }, () => run.face)), row);
      assert.ok(runs.every((run, index) => index === 0 || run.face !== runs[index - 1].face));
      assert.equal(longestRun(row), bruteLongest(row));
      assert.equal(switchesOf(row), runs.length - 1);
      assert.deepEqual(facesOf(row), [row.length - row.reduce((sum, face) => sum + face, 0), row.reduce((sum, face) => sum + face, 0)]);
    }
  }
  assert.equal(longestRun([]), 0);
});

test('같은 면이 k번 이상 이어지는 줄의 수: 셈이 모든 줄을 늘어놓아 센 것과 같다(1~18개, 20개)', () => {
  for (const n of [...Array.from({ length: 18 }, (_, index) => index + 1), 20]) {
    const histogram = longestHistogram(n);
    for (let k = 1; k <= n + 1; k++) {
      const brute = histogram.slice(k).reduce((sum, value) => sum + value, 0);
      assert.equal(longRowCount(n, k).count, BigInt(brute), `${n}개, ${k}번 이상`);
      assert.equal(shortRowCount(n, k), BigInt(2 ** n - brute));
      if (k <= n) assert.equal(exactlyCount(n, k), BigInt(histogram[k]));
    }
  }
  // 모든 길이를 더하면 모든 줄이다
  assert.equal(Array.from({ length: 100 }, (_, index) => exactlyCount(100, index + 1)).reduce((sum, value) => sum + value, 0n), 2n ** 100n);
});

test('1,000번에 몇 번쯤: 정확한 분수를 반올림한다. 선생님이 말하는 수', () => {
  const near = (n, k) => {
    const { count, total } = longRowCount(n, k);
    const value = perThousand({ count, total });
    // 반올림이 맞는지: 정확한 값과의 차가 0.5 이하
    const exact = (Number((count * 10n ** 12n) / total) / 10 ** 12) * 1000;
    assert.ok(Math.abs(value - exact) <= 0.5, `${n} ${k}: ${value} ${exact}`);
    return value;
  };
  assert.deepEqual([5, 6, 7].map((k) => near(100, k)), [972, 807, 542]);
  assert.equal(near(50, 5), 821);
  assert.equal(near(30, 5), 625);
  assert.equal(near(30, 4), 900);
  assert.equal(near(20, 4), 768);
  assert.equal(near(12, 4), 547);
  assert.equal(perThousand({ count: 1n, total: 2000n }), 1);
  assert.equal(perThousand({ count: 1n, total: 2001n }), 0);
});

test('동전과 사람이 적은 줄: 같은 시드는 같은 줄. 사람이 적은 줄은 3번까지만 이어지고 자주 바뀐다', () => {
  assert.deepEqual(coinRow(7, 30), coinRow(7, 30));
  assert.notDeepEqual(coinRow(7, 30), coinRow(8, 30));
  // 동전은 반반쯤(10만 번)
  let ones = 0;
  for (let seed = 0; seed < 100; seed++) ones += coinRow(seed, 1000).reduce((sum, face) => sum + face, 0);
  assert.ok(Math.abs(ones / 100000 - 0.5) < 0.01, String(ones));
  let switches = 0;
  for (let seed = 1; seed <= 200; seed++) {
    const row = personRow(seed, 30);
    assert.ok(longestRun(row) <= PERSON.longest, `${seed}`);
    switches += switchesOf(row);
  }
  assert.ok(switches / 200 > 17 && switches / 200 < 21, String(switches / 200));
});

test('컴퓨터가 많이 해 보기: 동전 1,000번을 맞힌 수는 절반 가까이, 100번 던지기 1,000번은 다 더하면 1,000번', () => {
  assert.equal(coinGuessCount(3), 492);
  let sum = 0;
  for (let seed = 1; seed <= 40; seed++) sum += coinGuessCount(seed);
  assert.ok(Math.abs(sum / 40 - 500) < 12, String(sum / 40));
  const tally = longestTally(100, 11);
  assert.equal(tally.reduce((total, value) => total + value, 0), MANY);
  assert.deepEqual(longestTally(100, 11), tally);
  // 1,000번 가운데 5번 이상은 셈(972번쯤)과 가깝다
  const long = tally.slice(5).reduce((total, value) => total + value, 0);
  assert.ok(Math.abs(long - 972) < 25, String(long));
});

test('판 점검: 종류, 목표, 수, 시드, 줄. 고쳐 쓴 판과 같은 판', () => {
  assert.equal(checkBoard({ kind: 'press', goal: 'free', n: 30, seed: 3 }), null);
  assert.equal(checkBoard({ kind: 'press', goal: 'win', n: 30, seed: 3 }), 'goal');
  assert.equal(checkBoard({ kind: 'press', goal: 'free', n: 31, seed: 3 }), 'n');
  assert.equal(checkBoard({ kind: 'runs', n: 100, seed: 3 }), null);
  assert.equal(checkBoard({ kind: 'runs', n: 70, seed: 3 }), 'n');
  const row = coinRow(1, 20);
  assert.equal(checkBoard({ kind: 'pick', rows: [row, personRow(1, 20)], coin: 0, made: false }), null);
  assert.equal(checkBoard({ kind: 'pick', rows: [row, personRow(1, 19)], coin: 0, made: false }), 'length');
  assert.equal(checkBoard({ kind: 'pick', rows: [row.slice(0, 10), row.slice(0, 10)], coin: 0, made: false }), 'length');
  assert.equal(checkBoard({ kind: 'pick', rows: [row, [...row.slice(1), 2]], coin: 0, made: false }), 'rows');
  assert.equal(checkBoard({ kind: 'pick', rows: [row, row], coin: 2, made: false }), 'coin');
  assert.equal(checkBoard(null), 'kind');
  assert.ok(LIMITS.press.every((n) => n % 2 === 0));
  const board = { kind: 'pick', rows: [row, personRow(1, 20)], coin: 1, made: true };
  assert.ok(sameBoard(board, copyBoard(board)));
  assert.notEqual(copyBoard(board).rows[0], board.rows[0]);
});

test('풀이: 누르기 판은 견줄 동전, 진짜 동전 찾기는 줄마다의 사실, 던지기는 던질 줄', () => {
  const press = solve({ kind: 'press', goal: 'free', n: 30, seed: 5 });
  assert.deepEqual(press.coin, coinRow(5, 30));
  assert.equal(press.coinHits, playAgainst(press.coin).count);
  assert.equal(press.manyHits, coinGuessCount(5));
  const rows = [coinRow(2, 20), personRow(2, 20)];
  const pick = solve({ kind: 'pick', rows, coin: 0, made: false });
  assert.deepEqual(pick.longest, rows.map(bruteLongest));
  assert.deepEqual(pick.hits, rows.map(bruteHits));
  const runs = solve({ kind: 'runs', n: 100, seed: 9 });
  assert.equal(runs.longest, bruteLongest(coinRow(9, 100)));
});
