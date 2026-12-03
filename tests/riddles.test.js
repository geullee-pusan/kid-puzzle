// 수수께끼 묶음의 풀이 프로그램(src/core/riddles.js) 점검: 답, '알 수 없어요'의 두 경우, 해 보인 그림의 수와 사실을 다른 방법(tests/helpers/brute-riddles.js)으로 다시 따진다.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { generateBoard, smallBoards } from '../src/core/riddles-ladder.js';
import { FAMILY, answerOf, checkBoard, checkRiddle, choicesOf, coveredOf, flipRun, lampAfter, playOf, reachOf, sceneOf, situationsOf, solve, witnessesOf } from '../src/core/riddles.js';
import { bruteAnswer, clapBrute, dominoBrute, flipBrute, hatBrute, passBrute, totalBrute } from './helpers/brute-riddles.js';

/** 사다리의 모든 수수께끼(단계마다 판 번호 1~60)와 그 작은 것들 */
const ALL = [];
for (let level = 1; level <= 5; level++) {
  for (let seed = 1; seed <= 60; seed++) {
    const { board } = generateBoard(level, seed);
    board.riddles.forEach((riddle, at) => {
      ALL.push(riddle);
      if (seed <= 12) for (const small of smallBoards(board, at)) ALL.push(small.riddles[0]);
    });
  }
}

test('작은 흉내들이 다른 방법으로 센 것과 같다: 손뼉의 선과 끝, 모자, 도미노, 공 건네기, 번갈아 바뀌는 것', () => {
  for (let n = 2; n <= 8; n++) {
    const { lines, sum } = clapBrute(n);
    const played = playOf({ kind: 'clap', n: null, show: Math.min(7, Math.max(3, n)) });
    if (n >= 3 && n <= 7) {
      assert.equal(played.facts[0].values.k, lines);
      assert.equal(played.facts[0].values.total, sum);
      assert.equal(sum, 2 * lines);
    }
  }
  // 둥글게 앉아 양옆과 다른 모자: 홀수 명이면 한 가지도 없고, 짝수 명이면 두 가지
  for (let n = 3; n <= 10; n++) assert.equal(hatBrute(n), n % 2 === 0 ? 2 : 0, `${n}명`);
  // 3×3 판에 도미노 1~3장: 덮은 칸은 늘 장 수의 두 배
  for (const k of [1, 2, 3]) for (const cells of dominoBrute(k)) assert.equal(cells, 2 * k);
  assert.equal(dominoBrute(1).length, 12);
  // 공 건네기: 공은 그대로이고 두 개 받은 친구와 못 받은 친구는 같은 수
  for (let n = 3; n <= 7; n++) {
    for (let mask = 0; mask < 2 ** n; mask++) {
      const dirs = Array.from({ length: n }, (_, at) => (mask >> at) & 1);
      const brute = passBrute(dirs);
      const played = playOf({ kind: 'pass', n: null, show: dirs });
      assert.deepEqual([played.facts[0].values.k, played.facts[0].values.n, played.facts[1].values.total], [brute.twos, brute.zeros, brute.balls]);
      assert.equal(brute.twos, brute.zeros);
    }
  }
  // 번갈아 바뀌는 것: 하나씩 해 본 줄이 글자 줄의 n번째와 같다
  for (const kind of ['switch', 'beads', 'ferry', 'turns']) for (const n of [1, 2, 3, 37, 98, 99]) assert.deepEqual(flipRun(kind, n), flipBrute(kind, n), `${kind} ${n}`);
  // 켜진 불: 처음 모습에서 누른 횟수만큼
  assert.equal(lampAfter('off', 37), 'on');
  assert.equal(lampAfter('on', 2), 'on');
});

test('모든 수수께끼의 답이 다른 방법으로 구한 답과 같고, 고르기 안에 있다', () => {
  let checked = 0;
  for (const riddle of ALL) {
    assert.equal(checkRiddle(riddle), null, JSON.stringify(riddle));
    const answer = answerOf(riddle);
    assert.ok(choicesOf(riddle).includes(answer), JSON.stringify(riddle));
    const brute = bruteAnswer(riddle);
    if (brute === null) continue;
    assert.equal(answer, brute, JSON.stringify(riddle));
    checked += 1;
  }
  assert.ok(checked > ALL.length * 0.8, `${checked} / ${ALL.length}`);
  // 큰 것(홀수 11개 이상, 수 7개 이상)은 작은 범위로 다시 따진다: 홀수 n개의 합은 n의 홀짝, 수 n개는 n이 홀수면 짝수가 꼭 있다
  for (let n = 1; n <= 30; n++) assert.equal(answerOf({ kind: 'oddsum', n, values: Array(n).fill(1) }), n % 2 === 0 ? 'even' : 'odd');
  for (let n = 2; n <= 8; n++) assert.equal(answerOf({ kind: 'sumsome', n }), n % 2 === 1 ? 'some' : 'unknown');
  for (let n = 2; n <= 6; n++) assert.equal(bruteAnswer({ kind: 'sumsome', n }), n % 2 === 1 ? 'some' : 'unknown');
  for (let n = 1; n <= 10; n++) assert.equal(bruteAnswer({ kind: 'oddsum', n, values: [] }), n % 2 === 0 ? 'even' : 'odd');
});

test('"알 수 없어요": 답이 다른 두 경우가 있고, 두 경우 모두 수수께끼의 말과 맞는다. 답이 하나인 수수께끼는 모든 경우의 결과가 같다', () => {
  let unknowns = 0;
  for (const riddle of ALL) {
    if (FAMILY[riddle.kind] === 'total') continue;
    const outcomes = new Set(situationsOf(riddle).map((item) => item.outcome));
    const witnesses = witnessesOf(riddle);
    assert.equal(witnesses.length, outcomes.size);
    if (answerOf(riddle) !== 'unknown') {
      assert.equal(outcomes.size, 1);
      continue;
    }
    unknowns += 1;
    assert.ok(witnesses.length >= 2, JSON.stringify(riddle));
    assert.notEqual(witnesses[0].outcome, witnesses[1].outcome);
    // 두 경우가 말과 맞는지 다른 방법으로 본다
    for (const item of witnesses) {
      if (riddle.kind === 'lampwhen') {
        assert.equal(lampAfter(item.start, item.presses), 'on');
        if (riddle.presses) assert.equal(item.presses, riddle.presses);
        else assert.ok(item.presses >= 1 && item.presses <= riddle.upto);
      }
      if (riddle.kind === 'pocket') {
        assert.equal((item.a + item.b) % 2 === 0 ? 'even' : 'odd', riddle.sum);
        assert.ok(item.a <= riddle.max && item.b <= riddle.max);
      }
      if (riddle.kind === 'sumsome') {
        assert.equal(item.list.length, riddle.n);
        assert.equal(item.list.reduce((sum, value) => sum + value, 0) % 2, 0);
      }
    }
  }
  assert.ok(unknowns > 50, `${unknowns}`);
});

test('해 보인 그림의 수와 사실이 다른 방법으로 센 것과 같다', () => {
  for (const riddle of ALL) {
    const { figures, facts } = playOf(riddle, FAMILY[riddle.kind] === 'total' ? riddle.options[0] : null);
    assert.ok(figures.length >= 1 && facts.length >= 1, riddle.kind);
    sceneOf(riddle);
    const { kind } = riddle;
    if (kind === 'clap') assert.equal(facts[0].values.total, clapBrute(riddle.show).sum);
    if (kind === 'domino') {
      assert.equal(facts[0].values.n, 2 * riddle.show.length);
      assert.equal(coveredOf(figures[0].dominoes), facts[0].values.n);
    }
    if (kind === 'glove') assert.equal(facts[0].values.n, 2 * riddle.show - 1);
    if (FAMILY[kind] === 'total') {
      // 고른 수가 될 수 있으면 그렇게 나눈 것이 맞고, 아니면 다른 방법으로도 안 된다
      const value = riddle.options[0];
      assert.equal(facts[0].key.endsWith('-yes'), totalBrute(kind, value), `${kind} ${value}`);
      if (facts[0].key.endsWith('-yes')) {
        const { k, f } = facts[0].values;
        const made = { equal: k + f, more: k + f, triple: 3 * k, legs: 2 * k + 4 * f }[kind];
        assert.equal(made, value);
        if (kind === 'equal') assert.equal(k, f);
        if (kind === 'more') assert.equal(f, k + 1);
      }
      // 수 줄의 점은 될 수 있는 수에만
      for (const item of figures[0].items) assert.equal(item.mark === 'reach', totalBrute(kind, Number(item.text)), `${kind} ${item.text}`);
    }
    if (['switch', 'beads', 'ferry', 'turns'].includes(kind)) {
      assert.deepEqual(figures[0].items.map((item) => item.mark), flipBrute(kind, riddle.n));
      assert.equal(facts[0].key, `${kind}-${flipBrute(kind, riddle.n).at(-1)}`);
    }
    if (kind === 'sum1' || kind === 'range') {
      const from = kind === 'range' ? riddle.f : 1;
      const values = Array.from({ length: riddle.n - from + 1 }, (_, at) => from + at);
      assert.equal(facts[0].values.k, values.filter((value) => value % 2 === 1).length);
      assert.equal(facts[1].values.total, values.reduce((sum, value) => sum + value, 0));
      // 홀수의 수와 합의 홀짝이 같다(계산하지 않고 아는 방법)
      assert.equal(facts[0].values.k % 2, facts[1].values.total % 2);
    }
    if (kind === 'oddsum') assert.equal(facts[1].values.total, riddle.values.reduce((sum, value) => sum + value, 0));
    if (kind === 'product') {
      const values = Array.from({ length: riddle.n }, (_, at) => at + 1).filter((value) => riddle.variant === 'all' || value % 2 === 1);
      assert.equal(facts[1].values.k, String(values.reduce((total, value) => total * BigInt(value), 1n)).length);
      assert.equal(facts[0].key, values.includes(2) ? 'product-two' : 'product-odd');
    }
    if (kind === 'someclap') {
      for (const figure of figures) {
        const counts = Array(figure.n).fill(0);
        for (const [a, b] of figure.edges) {
          counts[a] += 1;
          counts[b] += 1;
        }
        assert.deepEqual(figure.labels, counts);
        assert.equal(figure.note.values.k, counts.filter((value) => value % 2 === 1).length);
        assert.equal(figure.note.values.k % 2, 0);
      }
    }
  }
});

test('될 수 있는 수 고르기: 보기 가운데 될 수 있는 수는 꼭 하나다', () => {
  for (const riddle of ALL) {
    if (FAMILY[riddle.kind] !== 'total') continue;
    assert.equal(riddle.options.filter((value) => totalBrute(riddle.kind, value)).length, 1, JSON.stringify(riddle));
    assert.deepEqual(riddle.options.filter((value) => reachOf(riddle.kind).has(value)), [answerOf(riddle)]);
  }
});

test('규격: 맞지 않는 값은 쓰지 않는다. 판의 풀이는 수수께끼마다의 답이다', () => {
  assert.notEqual(checkRiddle({ kind: 'switch', n: 0 }), null);
  assert.notEqual(checkRiddle({ kind: 'switch', n: 100 }), null);
  assert.notEqual(checkRiddle({ kind: 'nothing' }), null);
  assert.notEqual(checkRiddle({ kind: 'equal', options: [3, 5, 7, 9] }), null, '될 수 있는 수가 없는 보기');
  assert.notEqual(checkRiddle({ kind: 'equal', options: [4, 5, 6, 7] }), null, '될 수 있는 수가 둘인 보기');
  assert.notEqual(checkRiddle({ kind: 'domino', n: null, show: [[0, 0, 0, 1], [0, 1, 1, 1]] }), null, '겹친 도미노');
  assert.notEqual(checkBoard({ kind: 'flip', riddles: [] }), null);
  const { board } = generateBoard(3, 1);
  assert.deepEqual(solve(board).answers, board.riddles.map((riddle) => bruteAnswer(riddle)));
});
