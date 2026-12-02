// 백을 넘으면 끝의 풀이 점검: 손으로 하기를 다시 두는 것, 규칙마다 모든 눈의 줄을 따진 값, 가장 좋은 규칙(끝에서부터 거꾸로 채운 표),
// 컴퓨터가 해 본 수를 다른 방법(tests/helpers/brute-hundred.js)으로 다시 구해 견준다. 풀이 프로그램이 알려 준 것도 여기서 본다.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  GAME,
  LIMITS,
  MANY,
  bestKeep,
  bestRules,
  bestSum,
  bestTable,
  binOf,
  casesOf,
  checkBoard,
  decide,
  dieAt,
  manyOf,
  manySeed,
  parseRule,
  perMany,
  playFaces,
  reachOf,
  replay,
  ruleOk,
  ruleValue,
  solve,
  tally,
  tenSafe,
  topRules,
} from '../src/core/hundred.js';
import { bruteBest, bruteTally, bruteValue } from './helpers/brute-hundred.js';

const PLAY = { kind: 'play', ...GAME, seed: 4321 };
/** 기본 놀이(여섯 번, 100, 열 배)에서 견줄 수 있는 모든 단순한 규칙 */
const SIMPLE = ['plain', 'ten', ...[1, 2, 3, 4, 5].map((k) => `first:${k}`), ...[10, 30, 50, 60, 70, 75, 80, 85, 89, 90, 95, 100].map((x) => `cap:${x}`), ...[1, 2, 3, 4, 5, 6].map((c) => `keep:${c}`)];

test('주사위: 같은 시드와 번째는 늘 같은 눈이고, 여섯 눈이 고르게 나온다', () => {
  assert.equal(dieAt(7, 3), dieAt(7, 3));
  const counts = new Array(7).fill(0);
  for (let index = 0; index < 6000; index++) counts[dieAt(99, index)] += 1;
  assert.equal(counts[0], 0);
  for (let face = 1; face <= 6; face++) assert.ok(counts[face] > 850 && counts[face] < 1150, `${face}: ${counts[face]}`);
});

test('손으로 하기: 굴린 뒤에만 고르고, 고르기 전에는 다시 굴릴 수 없다. 다 굴리거나 넘으면 끝나고 그 뒤에는 둘 수 없다', () => {
  assert.equal(replay(PLAY, ['one']).ok, false);
  assert.equal(replay(PLAY, ['roll', 'roll']).ok, false);
  assert.equal(replay(PLAY, ['jump']).ok, false);
  const rolled = replay(PLAY, ['roll']);
  assert.deepEqual([rolled.pending, rolled.rolled, rolled.total], [dieAt(PLAY.seed, 0), 1, 0]);
  // 늘 그대로 하면 여섯 번을 다 굴리고 끝난다. 합은 굴린 눈의 합이다
  const plain = Array.from({ length: 6 }, () => ['roll', 'one']).flat();
  const done = replay(PLAY, plain);
  assert.ok(done.done && !done.over && done.ok);
  assert.equal(done.total, [0, 1, 2, 3, 4, 5].reduce((sum, index) => sum + dieAt(PLAY.seed, index), 0));
  assert.equal(replay(PLAY, [...plain, 'roll']).ok, false);
  // 늘 열 배는 넘으면 그 자리에서 끝난다
  const tens = [];
  let state = replay(PLAY, tens);
  while (!state.done) {
    tens.push('roll', 'ten');
    state = replay(PLAY, tens);
  }
  assert.ok(state.over && state.total > 100);
  assert.ok(state.steps.at(-2) === undefined || state.steps.at(-2).after <= 100);
  // 고른 것대로 한 판은 같은 눈으로 규칙이 한 판과 같다(늘 그대로, 늘 열 배, 남겨 두는 규칙)
  for (let seed = 1; seed <= 40; seed++) {
    const board = { ...PLAY, seed };
    const faces = Array.from({ length: 6 }, (_, index) => dieAt(seed, index));
    for (const text of ['plain', 'ten', 'keep:5', 'cap:80', 'best']) {
      const rule = parseRule(text);
      const table = text === 'best' ? bestTable(GAME) : null;
      const moves = [];
      let now = replay(board, moves);
      while (!now.done) {
        moves.push('roll');
        now = replay(board, moves);
        moves.push(decide(rule, GAME, now.rolled - 1, now.total, now.pending, table) ? 'ten' : 'one');
        now = replay(board, moves);
      }
      assert.equal(now.over ? null : now.total, playFaces(rule, GAME, faces, table), `${seed} ${text}`);
    }
  }
});

test('남은 횟수로 따져 보기: 남은 굴림을 모두 그대로 하면 적어도 남은 수, 많아야 남은 수의 여섯 배만큼 더해진다', () => {
  const moves = ['roll', 'ten', 'roll'];
  const state = replay(PLAY, moves);
  const [one, ten] = reachOf(PLAY, state);
  const face = state.pending;
  assert.deepEqual([one.from, one.low, one.high, one.ten], [state.total + face, state.total + face + 4, state.total + face + 24, false]);
  assert.deepEqual([ten.from, ten.low, ten.high, ten.ten], [state.total + 10 * face, state.total + 10 * face + 4, state.total + 10 * face + 24, true]);
  const fresh = reachOf(PLAY, replay(PLAY, []));
  assert.deepEqual(fresh, [{ from: 0, low: 6, high: 36, ten: null }]);
});

test('규칙의 값: 모든 눈의 줄을 하나하나 늘어놓고 규칙대로 해 본 것과 같다(넘은 줄과 끝 합마다의 줄 수까지)', () => {
  for (const rule of [...SIMPLE, 'best']) {
    const fast = ruleValue(rule, GAME);
    const slow = bruteValue(rule, GAME);
    assert.deepEqual([fast.sum, fast.overs, fast.counts], [slow.sum, slow.overs, slow.counts], rule);
    assert.equal(fast.counts.reduce((sum, count) => sum + count, 0) + fast.overs, casesOf(GAME), rule);
  }
  // 다른 놀이에서도 같다
  for (const game of [
    { rolls: 4, target: 50, mult: 5 },
    { rolls: 5, target: 30, mult: 3 },
    { rolls: 3, target: 200, mult: 10 },
  ]) {
    for (const rule of ['plain', 'first:1', 'cap:20', 'keep:4', 'keep:6', 'best']) {
      if (!ruleOk(rule, game)) continue;
      const fast = ruleValue(rule, game);
      const slow = bruteValue(rule, game);
      assert.deepEqual([fast.sum, fast.overs], [slow.sum, slow.overs], `${JSON.stringify(game)} ${rule}`);
    }
  }
});

test('가장 좋은 규칙: 거꾸로 채운 표가 앞으로 펼쳐 가는 되부름과 같다(직접 만들기의 모든 놀이). 어떤 단순한 규칙도 그보다 많이 모으지 못한다', () => {
  for (let rolls = 4; rolls <= 8; rolls++) {
    for (const target of [50, 100, 200]) {
      for (const mult of LIMITS.mults) {
        const game = { rolls, target, mult };
        const best = bestSum(game);
        assert.equal(best, bruteBest(game).sum, JSON.stringify(game));
        assert.equal(ruleValue('best', game).sum, best, JSON.stringify(game));
        assert.ok(bestKeep(game).sum <= best);
      }
    }
  }
  const best = bestSum(GAME);
  for (const rule of SIMPLE) assert.ok(ruleValue(rule, GAME).sum <= best, rule);
});

test('풀이 프로그램이 알려 준 것: 여섯 번에 100이면 가장 좋은 규칙은 1,000판에 88,610쯤, 5씩 남겨 두기는 88,402쯤, 한 번도 넘지 않는 6씩은 87,388쯤', () => {
  assert.equal(casesOf(GAME), 46656);
  assert.equal(bestSum(GAME), 4134205);
  assert.equal(perMany(bestSum(GAME), GAME), 88610);
  const per = (rule) => perMany(ruleValue(rule, GAME).sum, GAME);
  assert.deepEqual([per('keep:6'), per('keep:5'), per('keep:4'), per('keep:3')], [87388, 88402, 87628, 81935]);
  assert.equal(ruleValue('keep:6', GAME).overs, 0);
  assert.deepEqual(bestKeep(GAME), { rule: 'keep:5', c: 5, sum: ruleValue('keep:5', GAME).sum });
  // 늘 그대로는 많아야 36이고 1,000판에 21,000, 늘 열 배는 열 줄 가운데 거의 다 넘는다
  assert.equal(per('plain'), 21000);
  assert.equal(ruleValue('plain', GAME).counts.slice(37).every((count) => count === 0), true);
  assert.ok(ruleValue('ten', GAME).overs / casesOf(GAME) > 0.99);
  // 처음 두 번만 열 배가 처음 한 번만 열 배보다 조금 많다(1,000판에 1,197쯤). 처음 세 번은 훨씬 적다
  assert.deepEqual([per('first:1'), per('first:2'), per('first:3')], [52500, 53697, 25898]);
  // 열 배 한 합의 위 끝은 10씩이면 80, 5씩이면 85, 하나씩이면 89가 가장 많다
  const caps = (step) => Array.from({ length: Math.floor(100 / step) }, (_, index) => `cap:${(index + 1) * step}`).filter((rule) => ruleOk(rule, GAME));
  assert.deepEqual(bestRules(caps(10), GAME), ['cap:80']);
  assert.deepEqual(bestRules(caps(5), GAME), ['cap:85']);
  assert.deepEqual(bestRules(caps(1), GAME), ['cap:89']);
  // 처음 열 배를 하는 곳: 가장 좋은 규칙은 첫 굴림에 늘 열 배다(눈이 6이어도 60이고 남은 다섯 번을 그대로 하면 많아야 90)
  const table = bestTable(GAME);
  for (let face = 1; face <= 6; face++) assert.equal(decide(parseRule('best'), GAME, 0, 0, face, table), true);
  // 직접 만들기의 모든 놀이에서 남겨 두는 규칙 가운데 가장 좋은 것은 가장 좋은 규칙과 1,000판에 600보다 적게 차이 난다
  for (let rolls = 4; rolls <= 8; rolls++) {
    for (const target of [50, 100, 200]) {
      for (const mult of LIMITS.mults) {
        const game = { rolls, target, mult };
        assert.ok(perMany(bestSum(game) - bestKeep(game).sum, game) < 600, JSON.stringify(game));
      }
    }
  }
  // 늘 열 배를 해도 넘지 않는 놀이는 늘 열 배가 가장 좋은 규칙이다
  assert.equal(tenSafe({ rolls: 6, target: 100, mult: 2 }), true);
  assert.equal(tenSafe(GAME), false);
  assert.equal(ruleValue('ten', { rolls: 6, target: 100, mult: 2 }).sum, bestSum({ rolls: 6, target: 100, mult: 2 }));
});

test('컴퓨터가 해 본 수: 같은 시드 난수로 다른 코드가 다시 해 본 것과 같다. 더 많이 해 보기는 시드를 바꿔 더하고, 해 본 수는 셈 가까이에 온다', () => {
  const rules = ['plain', 'first:2', 'cap:80', 'keep:6', 'keep:5', 'best'];
  for (const seed of [1, 77]) {
    const fast = tally(rules, GAME, 400, seed);
    const slow = bruteTally(rules, GAME, 400, seed);
    assert.deepEqual(fast.map((item) => [item.total, item.overs, item.bins]), slow.map((item) => [item.total, item.overs, item.bins]));
  }
  const board = { kind: 'trial', ...GAME, rules: ['keep:6', 'keep:5'], seed: 31 };
  const two = manyOf(board, board.rules, 2);
  const first = tally(board.rules, GAME, MANY, manySeed(board, 0));
  const second = tally(board.rules, GAME, MANY, manySeed(board, 1));
  assert.deepEqual(two.map((item) => item.total), [first[0].total + second[0].total, first[1].total + second[1].total]);
  assert.equal(two[0].rounds, 2 * MANY);
  // 5,000판이면 한 판에 모으는 수가 셈과 2보다 적게 차이 난다
  const many = manyOf(board, ['keep:5', 'best', 'first:1'], 5);
  for (const item of many) {
    const exact = ruleValue(item.rule, GAME).sum / casesOf(GAME);
    assert.ok(Math.abs(item.total / item.rounds - exact) < 2, `${item.rule}: ${item.total / item.rounds} ${exact}`);
  }
  // 넘은 판의 칸과 퍼짐 칸
  assert.deepEqual([binOf(null, 100), binOf(0, 100), binOf(9, 100), binOf(90, 100), binOf(100, 100), binOf(24, 50)], [10, 0, 0, 9, 9, 4]);
  assert.deepEqual(topRules([{ rule: 'a', total: 3 }, { rule: 'b', total: 7 }, { rule: 'c', total: 7 }]), ['b', 'c']);
});

test('판 점검과 풀이', () => {
  assert.equal(checkBoard(PLAY), null);
  assert.equal(checkBoard({ ...PLAY, rolls: 2 }), 'rolls');
  assert.equal(checkBoard({ ...PLAY, rolls: 9 }), 'rolls');
  assert.equal(checkBoard({ ...PLAY, target: 120 }), 'target');
  assert.equal(checkBoard({ ...PLAY, mult: 4 }), 'mult');
  assert.equal(checkBoard({ ...PLAY, seed: 1.5 }), 'seed');
  assert.equal(checkBoard({ kind: 'trial', ...GAME, rules: ['plain', 'ten'], seed: 1 }), null);
  assert.equal(checkBoard({ kind: 'trial', ...GAME, rules: ['plain'], seed: 1 }), 'rules');
  assert.equal(checkBoard({ kind: 'trial', ...GAME, rules: ['plain', 'plain'], seed: 1 }), 'rules');
  assert.equal(checkBoard({ kind: 'trial', ...GAME, rules: ['plain', 'best'], seed: 1 }), 'rules');
  assert.equal(checkBoard({ kind: 'trial', ...GAME, rules: ['plain', 'first:6'], seed: 1 }), 'rules');
  assert.equal(checkBoard({ kind: 'trial', ...GAME, rules: ['plain', 'keep:7'], seed: 1 }), 'rules');
  assert.equal(checkBoard({ kind: 'trial', ...GAME, rules: ['plain', 'cap:5'], seed: 1 }), 'rules');
  assert.equal(parseRule('cap:x'), null);
  assert.deepEqual(solve({ kind: 'trial', ...GAME, rules: ['keep:6', 'keep:5', 'keep:3'], seed: 1 }).top, ['keep:5']);
  assert.deepEqual(solve({ kind: 'best', ...GAME, seed: 1 }).keep, 'keep:5');
  assert.equal(solve(PLAY).best, 4134205);
});
