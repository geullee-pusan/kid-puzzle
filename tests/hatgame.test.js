// 모자 게임: 모든 경우 따지기, 가장 많이 이기는 작전 찾기, 아무렇게나 씌워 보기를 다른 방법(글자로 적은 모자와 표, tests/helpers/brute-hatgame.js)으로 다시 따진다.
// 셋이 저마다의 표를 쓰는 작전 531,441가지 모두는 src/core/hatgame.js의 bestOf가 따지고(빠르다), 다른 방법으로는 표본과 작은 판 전부, 그리고 셈의 까닭으로 확인한다.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { QUIET, RUNS, bestOf, caseCount, checkBoard, evaluate, hatOf, lostCases, moonsSeen, ownRules, pairRules, quietRules, rowCount, rowHats, runMany, seenIndex, solve } from '../src/core/hatgame.js';
import { createRng, randInt } from '../src/core/rng.js';
import { allCases, allRows, bruteCount, ownKeys } from './helpers/brute-hatgame.js';

const own = (n) => ({ n, table: 'own' });
const shared = (n) => ({ n, table: 'shared' });
const most = (n, table, rules, open, must = []) => ({ kind: 'made', n, table, rules, open, goal: 'most', must });

test('돕는 셈이 맞다: 경우의 차례와 표의 열쇠', () => {
  assert.deepEqual(allCases(3).map((hats) => hats.join('')), ['해해해', '달해해', '해달해', '달달해', '해해달', '달해달', '해달달', '달달달']);
  assert.deepEqual(ownKeys(3), ['해해', '달해', '해달', '달달']);
  assert.equal(allRows(4).length, 81);
  // 경우 c의 i번째 친구의 모자, 보는 줄
  for (let c = 0; c < 8; c++) {
    const hats = allCases(3)[c];
    for (let i = 0; i < 3; i++) {
      assert.equal(hatOf(c, i), hats[i] === '달' ? 1 : 0);
      assert.equal(ownKeys(3)[seenIndex(3, c, i)], hats.filter((_, j) => j !== i).join(''));
      assert.equal(moonsSeen(3, c, i), hats.filter((hat, j) => j !== i && hat === '달').length);
    }
  }
  assert.deepEqual(rowHats(3, 1, 2), [[0, 0], [2, 1]]);
});

test('모든 경우 따지기는 글자로 다시 센 것과 같다(셋의 작전 3,000가지, 둘의 작전 81가지 모두, 함께 쓰는 표 모두)', () => {
  const rng = createRng(20261203);
  const rows = allRows(4);
  for (let k = 0; k < 3000; k++) {
    const rules = [0, 1, 2].map(() => rows[randInt(rng, 0, 80)]);
    const mine = evaluate(own(3), rules);
    const brute = bruteCount(3, 'own', rules);
    assert.deepEqual([mine.wins, mine.right, mine.wrong], [brute.wins, brute.right, brute.wrong]);
    assert.deepEqual(lostCases(mine).map((c) => allCases(3)[c].join('')), brute.lost);
  }
  for (const a of allRows(2)) for (const b of allRows(2)) assert.equal(evaluate(own(2), [a, b]).wins, bruteCount(2, 'own', [a, b]).wins);
  for (const n of [2, 3, 4]) {
    for (const row of allRows(n)) {
      const mine = evaluate(shared(n), [row]);
      const brute = bruteCount(n, 'shared', [row]);
      assert.deepEqual([mine.wins, mine.right, mine.wrong], [brute.wins, brute.right, brute.wrong]);
      // 함께 쓰는 표를 친구마다의 표로 펼쳐도 같다
      if (n <= 3) assert.equal(evaluate(own(n), ownRules(shared(n), [row])).wins, mine.wins);
    }
  }
});

test('어떤 작전이든 맞게 말한 것과 잘못 말한 것의 수가 같다(한 줄은 자기 모자만 다른 두 경우에 쓰여 한 번은 맞고 한 번은 잘못)', () => {
  const rng = createRng(7);
  for (const n of [2, 3, 4]) {
    for (let k = 0; k < 400; k++) {
      const rules = Array.from({ length: n }, () => Array.from({ length: rowCount(n, 'own') }, () => randInt(rng, 0, 2)));
      const brute = bruteCount(n, 'own', rules);
      assert.equal(brute.right, brute.wrong);
      // 말하는 줄 하나마다 맞게 하나, 잘못 하나
      const speaking = rules.flat().filter((act) => act !== QUIET).length;
      assert.equal(brute.right, speaking);
      // 그래서 이긴 경우 W마다 맞게 하나 이상, 진 경우마다 잘못은 n개까지: W ≤ n × (경우의 수 − W)
      assert.ok(brute.wins <= n * (caseCount(n) - brute.wins));
    }
  }
});

test('가장 많이 이기는 작전: 셋은 531,441가지 가운데 6가지(넷뿐, 지는 두 경우는 서로 반대), 둘은 81가지 가운데 2가지(30가지)', () => {
  const three = bestOf(most(3, 'own', quietRules(3, 'own'), [0, 1, 2]));
  assert.deepEqual([three.best, three.count, three.space], [6, 4, 531441]);
  // 셈의 까닭으로도 6을 넘을 수 없다: W ≤ 3(8 − W)이면 W ≤ 6
  assert.equal(Math.floor((3 * 8) / 4), 6);
  // 다른 방법으로: 6가지에서 이기는 작전 넷은 지는 두 경우가 서로 반대인 네 쌍이다
  const pairs = [];
  for (let lose = 0; lose < 4; lose++) {
    const brute = bruteCount(3, 'own', pairRules(lose));
    assert.equal(brute.wins, 6);
    assert.equal(brute.right, 6);
    pairs.push(brute.lost.join(','));
  }
  assert.deepEqual(pairs, ['해해해,달달달', '달해해,해달달', '해달해,달해달', '달달해,해해달']);
  // 반대 경우로 만든 작전은 같은 작전이다
  for (let lose = 0; lose < 8; lose++) assert.deepEqual(pairRules(lose), pairRules(7 - lose));
  // 둘: 81가지 모두를 글자로 센다
  let best = 0;
  let count = 0;
  for (const a of allRows(2)) {
    for (const b of allRows(2)) {
      const wins = bruteCount(2, 'own', [a, b]).wins;
      if (wins > best) [best, count] = [wins, 1];
      else if (wins === best) count += 1;
    }
  }
  assert.deepEqual([best, count], [2, 30]);
  assert.deepEqual([bestOf(most(2, 'own', quietRules(2, 'own'), [0, 1])).best, bestOf(most(2, 'own', quietRules(2, 'own'), [0, 1])).count], [2, 30]);
});

test('함께 쓰는 표: 둘은 2가지, 셋은 6가지(27가지 가운데 하나), 넷은 11가지(81가지 가운데 둘). 넷이 저마다의 표를 쓰면 12가지까지 된다', () => {
  const expect = { 2: [2, 4], 3: [6, 1], 4: [11, 2] };
  for (const n of [2, 3, 4]) {
    let best = 0;
    let count = 0;
    let found = null;
    for (const row of allRows(n)) {
      const wins = bruteCount(n, 'shared', [row]).wins;
      if (wins > best) [best, count, found] = [wins, 1, row];
      else if (wins === best) count += 1;
    }
    assert.deepEqual([best, count], expect[n], `친구 ${n}명`);
    const mine = bestOf(most(n, 'shared', quietRules(n, 'shared'), [0]));
    assert.deepEqual([mine.best, mine.count, mine.space], [best, count, 3 ** n]);
    if (n === 3) assert.deepEqual(found, [1, 2, 0]);
  }
  // 셋이 6가지에서 이기는 함께 쓰는 표: 해 둘이면 달, 섞이면 가만히, 달 둘이면 해. 지는 경우는 해 해 해와 달 달 달
  assert.deepEqual(bruteCount(3, 'shared', [[1, 2, 0]]).lost, ['해해해', '달달달']);
  // 넷: 셈의 까닭으로 W ≤ 4(16 − W), W ≤ 12. 셋이 6가지에서 이기는 작전에 넷째가 가만히 있으면 12가지(저마다의 표)
  assert.equal(Math.floor((4 * 16) / 5), 12);
  const four = Array.from({ length: 4 }, (_, i) => Array.from({ length: rowCount(4, 'own') }, (_, row) => {
    if (i === 3) return QUIET;
    // 넷째의 모자는 보지 않는다: 보는 줄에서 첫 셋의 모자만 골라 셋의 표를 쓴다
    const hats = rowHats(4, i, row).filter(([who]) => who < 3);
    const index = hats.reduce((sum, [, hat], b) => sum + (hat << b), 0);
    return pairRules(0)[i][index];
  }));
  assert.equal(bruteCount(4, 'own', four).wins, 12);
});

test('친구가 일곱이면 해밍 부호로 만든 작전이 128가지 가운데 112가지에서 이긴다("왜 그럴까?" 끝 장)', () => {
  const n = 7;
  // 부호: 달 모자인 자리 번호(1~7)를 이진법 자리끼리 더해(홀짝으로) 0이 되는 경우 16가지
  const word = (c) => {
    let s = 0;
    for (let i = 0; i < n; i++) if ((c >> i) & 1) s ^= i + 1;
    return s === 0;
  };
  const words = Array.from({ length: 128 }, (_, c) => c).filter(word);
  assert.equal(words.length, 16);
  // 친구 i는 자기 모자가 무엇이면 부호가 되는지 본다. 그쪽이면 반대를 말하고, 어느 쪽도 아니면 가만히
  const rules = Array.from({ length: n }, (_, i) => Array.from({ length: 2 ** (n - 1) }, (_, row) => {
    let c = 0;
    rowHats(n, i, row).forEach(([who, hat]) => {
      c |= hat << who;
    });
    if (word(c)) return 1; // 해 모자면 부호가 된다: 달이라고 말한다
    if (word(c | (1 << i))) return 0;
    return QUIET;
  }));
  assert.equal(evaluate(own(n), rules).wins, 112);
  assert.equal(bruteCount(n, 'own', rules).wins, 112);
});

test('꼭 이겨야 하는 경우가 하나 있어도 셋은 6가지까지 이긴다(그런 작전은 저마다 셋)', () => {
  for (let must = 0; must < 8; must++) {
    const found = bestOf(most(3, 'own', pairRules(must), [0, 1, 2], [must]));
    assert.deepEqual([found.best, found.count], [6, 3], `경우 ${must}`);
    const brute = bruteCount(3, 'own', found.rules);
    assert.equal(brute.wins, 6);
    assert.ok(!brute.lost.includes(allCases(3)[must].join('')));
  }
});

test('한 친구의 표만 바꿀 때: 나머지가 가만히면 4가지(한 명이 늘 말하면 반만 맞는다)', () => {
  const board = most(3, 'own', quietRules(3, 'own'), [1]);
  assert.equal(bestOf(board).best, 4);
  // 바꿀 수 있는 표 81가지를 글자로 센다
  let best = 0;
  for (const row of allRows(4)) best = Math.max(best, bruteCount(3, 'own', [board.rules[0], row, board.rules[2]]).wins);
  assert.equal(best, 4);
});

test('판의 꼴: 쓸 수 없는 판을 가려낸다', () => {
  const good = most(3, 'shared', quietRules(3, 'shared'), [0]);
  assert.equal(checkBoard(good), null);
  assert.equal(checkBoard(null), 'no-board');
  assert.equal(checkBoard({ ...good, kind: 'x' }), 'kind');
  assert.equal(checkBoard({ ...good, n: 5 }), 'n');
  assert.equal(checkBoard({ ...good, rules: [[0, 1]] }), 'rules');
  assert.equal(checkBoard({ ...good, rules: [[0, 1, 3]] }), 'rules');
  assert.equal(checkBoard({ ...good, open: [] }), 'open');
  assert.equal(checkBoard({ ...good, goal: 'count' }), 'open');
  assert.equal(checkBoard({ ...good, must: [8] }), 'must');
  // 넷이 저마다의 표를 모두 바꾸는 판은 따질 작전이 너무 많아 내지 않는다
  assert.equal(checkBoard(most(4, 'own', quietRules(4, 'own'), [0, 1, 2, 3])), 'space');
  assert.equal(checkBoard(most(4, 'own', quietRules(4, 'own'), [0])), null);
  assert.deepEqual(solve({ ...good, goal: 'count', open: [] }).answer, 0);
});

test('아무렇게나 천 번 씌워 보기: 같은 작전과 시드는 늘 같고, 이긴 횟수는 모든 경우로 센 비율 가까이 나온다', () => {
  const rng = createRng(99);
  assert.equal(RUNS, 1000);
  for (let k = 0; k < 40; k++) {
    const rules = [0, 1, 2].map(() => Array.from({ length: 4 }, () => randInt(rng, 0, 2)));
    const board = own(3);
    const a = runMany(board, rules, 1);
    assert.equal(a, runMany(board, rules, 1));
    const expected = (RUNS * evaluate(board, rules).wins) / 8;
    assert.ok(Math.abs(a - expected) <= 60, `${a}, ${expected}`);
  }
  // 6가지에서 이기는 작전은 천 번에 750번쯤
  const six = runMany(own(3), pairRules(0), 1);
  assert.ok(Math.abs(six - 750) <= 60, String(six));
});
