// 모자 퍼즐의 풀이 프로그램 점검: 물을 때마다의 대답, 그림이 지워지는 물음, 아이가 아는 것에 맞는 그림, 한 친구가 되어 아는 때를
// "모두가 아는 남은 그림" 없이 그림마다 대답 글자를 적어 두는 다른 방법(tests/helpers/brute-hats.js)으로 다시 따진다.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  MAX_PICTURES,
  candidatesOf,
  checkBoard,
  firstAnyone,
  firstKnows,
  hatsOf,
  isRed,
  knows,
  lengthOf,
  maskOf,
  picturesOf,
  playOut,
  playerView,
  redCount,
  removedAt,
  sayAllows,
  seenBy,
  solve,
  speakersAt,
  whyNotColor,
  whyNotValue,
} from '../src/core/hats.js';
import { bruteCandidates, bruteFirst, bruteGone, bruteKnowsAfter, bruteReplies, bruteWorlds } from './helpers/brute-hats.js';

const LEAST = { kind: 'least', k: 1 };
const reds = (hats) => hats.filter((hat) => hat === 1).length;
const says = (n) => [LEAST, { kind: 'least', k: 2 }, { kind: 'none' }, ...Array.from({ length: n - 1 }, (_, k) => ({ kind: 'exact', k: k + 1 })), { kind: 'box', red: 2, blue: n - 1 }, { kind: 'box', red: 2, blue: n }, { kind: 'box', red: 1, blue: n }];
/** 알림에 맞는 실제 그림마다 일을 시킨다 */
function eachBoard(visit, sizes = [2, 3, 4, 5]) {
  for (const n of sizes) {
    for (const shape of ['circle', 'line']) {
      for (const say of says(n)) {
        for (let mask = 0; mask < 1 << n; mask++) {
          const hats = hatsOf(mask, n);
          if (sayAllows(say, n, reds(hats))) visit({ n, shape, say, hats, mask });
        }
      }
    }
  }
}
const line = (replies) => replies.map((reply) => (reply === null ? '.' : reply ? 'K' : '-')).join('');

test('보는 것과 대답하는 차례: 둥글게는 모두를 보고 모두 함께, 줄은 앞만 보고 맨 뒤(0번)부터 한 명씩', () => {
  assert.deepEqual(seenBy('circle', 3, 1), [0, 2]);
  assert.deepEqual(seenBy('line', 4, 0), [1, 2, 3]);
  assert.deepEqual(seenBy('line', 4, 3), []);
  assert.deepEqual(speakersAt('circle', 3, 5), [0, 1, 2]);
  assert.deepEqual([1, 2, 3, 4, 5].map((step) => speakersAt('line', 3, step)), [[0], [1], [2], [0], [1]]);
  assert.deepEqual(hatsOf(maskOf([1, 0, 1]), 3), [1, 0, 1]);
  assert.equal(redCount(0b1011), 3);
  assert.equal(isRed(0b10, 1), true);
  // 알림에 맞는 그림의 수
  assert.equal(picturesOf(2, LEAST).length, 3);
  assert.equal(picturesOf(4, LEAST).length, 15);
  assert.equal(picturesOf(5, { kind: 'exact', k: 2 }).length, 10);
  assert.equal(picturesOf(3, { kind: 'box', red: 2, blue: 3 }).length, 7);
  for (const n of [2, 3, 4, 5]) for (const say of says(n)) assert.equal(picturesOf(n, say).length, bruteWorlds(n, say).length);
  // 파란 모자를 본 친구는 안다
  assert.equal(knows('circle', 2, 0, maskOf([1, 0]), picturesOf(2, LEAST)), true);
  assert.equal(knows('circle', 2, 1, maskOf([1, 0]), picturesOf(2, LEAST)), false);
});

test('물을 때마다의 대답과 그림이 지워지는 물음이 다른 방법으로 따진 것과 같다(친구 2~5명, 둥글게와 줄, 알림 여러 가지, 모든 모자)', () => {
  let boards = 0;
  eachBoard(({ n, shape, say, hats, mask }) => {
    const { steps } = playOut(shape, n, say, mask);
    const total = steps.length + n;
    const mine = steps.map((step) => line(step.replies));
    // 멈춘 뒤에는 마지막 한 바퀴의 대답이 되풀이된다
    const cycle = shape === 'circle' ? 1 : n;
    while (mine.length < total) mine.push(mine[mine.length - cycle]);
    const where = `${shape} ${hats.join('')} ${JSON.stringify(say)}`;
    assert.deepEqual(mine, bruteReplies(shape, hats, say, total), where);
    const gone = bruteGone(shape, hats, say, total);
    for (const [v, step] of removedAt(shape, n, say, mask)) assert.equal(step, gone.get(hatsOf(v, n).join('')), where);
    assert.deepEqual(firstKnows(steps, n), bruteFirst(shape, hats, say, total), where);
    boards += 1;
  });
  assert.equal(boards, 600);
});

test('풀이 프로그램이 알려 준 것: 둥글게 앉아 "적어도 하나"면 빨간 모자 k개일 때 빨간 모자 친구는 k번째, 파란 모자 친구는 k+1번째 물음에서 안다', () => {
  for (const n of [2, 3, 4, 5]) {
    for (let mask = 1; mask < 1 << n; mask++) {
      const hats = hatsOf(mask, n);
      const k = reds(hats);
      const first = bruteFirst('circle', hats, LEAST, n + 2);
      assert.deepEqual(first, hats.map((hat) => (hat ? k : k + 1)), hats.join(''));
      assert.equal(firstAnyone(playOut('circle', n, LEAST, mask).steps).step, k);
    }
  }
});

test('풀이 프로그램이 알려 준 것: 선생님이 아무 말도 하지 않으면 몇 번을 물어도 아무도 모른다. 줄에서 "적어도 하나"면 맨 앞 친구는 늘 자기 첫 차례에 안다', () => {
  for (const n of [2, 3, 4, 5]) {
    for (const shape of ['circle', 'line']) {
      for (let mask = 0; mask < 1 << n; mask++) {
        const hats = hatsOf(mask, n);
        assert.ok(bruteFirst(shape, hats, { kind: 'none' }, 3 * n).every((step) => step === null), `${shape} ${hats.join('')}`);
        if (mask > 0) assert.equal(bruteFirst('line', hats, LEAST, 3 * n)[n - 1], n, hats.join(''));
      }
    }
  }
  // 상자에 빨간 모자 2개와 파란 모자 3개가 있고 셋이 줄을 서면(빨간 모자 셋은 안 된다), 맨 앞 친구도 늘 자기 첫 차례에 안다
  for (let mask = 0; mask < 7; mask++) assert.equal(bruteFirst('line', hatsOf(mask, 3), { kind: 'box', red: 2, blue: 3 }, 9)[2], 3);
  // 넷이면 그렇지 않다: 맨 뒤만 빨간 모자면 맨 앞 친구는 끝까지 모른다
  assert.equal(bruteFirst('line', [1, 0, 0, 0], { kind: 'box', red: 2, blue: 3 }, 12)[3], null);
});

test('아이가 아는 것에 맞는 그림(가린 모자와 처음 몇 번의 대답)과 답이 하나로 정해지는지가 다른 방법으로 따진 것과 같다', () => {
  let tried = 0;
  eachBoard(({ n, shape, say, hats }) => {
    if (picturesOf(n, say).length > MAX_PICTURES) return;
    const all = Array.from({ length: n }, (_, i) => i);
    for (const shown of [1, 2, 3]) {
      const options = [{ ask: 'count', who: null, hidden: all }, ...all.map((who) => ({ ask: 'color', who, hidden: [who] }))];
      for (const option of options) {
        const board = { shape, hats, say, shown, people: all, ...option };
        const mine = candidatesOf(board).map((v) => hatsOf(v, n).join('')).sort();
        const brute = bruteCandidates(board).map((w) => w.join('')).sort();
        assert.deepEqual(mine, brute, `${shape} ${hats.join('')} ${JSON.stringify(option)} ${shown}`);
        const values = new Set(bruteCandidates(board).map((w) => (option.ask === 'count' ? reds(w) : w[option.who])));
        assert.equal(solve(board).possible, values.size === 1);
        tried += 1;
      }
    }
  }, [2, 3, 4]);
  assert.ok(tried > 1000);
});

test('한 친구가 되어 대답하기: shown번 들은 뒤 그 친구가 아는지와 그 색이 다른 방법으로 따진 것과 같다', () => {
  for (const n of [2, 3, 4]) {
    for (let mask = 1; mask < 1 << n; mask++) {
      const hats = hatsOf(mask, n);
      for (let who = 0; who < n; who++) {
        const board = { shape: 'circle', hats, say: LEAST, ask: 'play', who, hidden: [who], shown: 0, people: hats.map((_, i) => i) };
        const at = solve(board).answer;
        for (let shown = 0; shown <= at; shown++) {
          const view = playerView(board, shown);
          const brute = bruteKnowsAfter('circle', hats, LEAST, who, shown);
          assert.equal(view.knows, brute !== null, `${hats.join('')} ${who} ${shown}`);
          if (view.knows) assert.equal(view.color, brute);
          // 처음 아는 것은 answer번째 물음(그 앞의 대답을 다 들은 뒤)이다
          assert.equal(view.knows, shown === at - 1 || shown === at, `${hats.join('')} ${who} ${shown}`);
        }
      }
    }
  }
});

test('틀린 수나 색에 하는 말의 재료: 그 값인 그림이 모두 지워지는 물음이 다른 방법으로 따진 것과 같다', () => {
  for (const n of [3, 4]) {
    for (let mask = 1; mask < 1 << n; mask++) {
      const hats = hatsOf(mask, n);
      const all = hats.map((_, i) => i);
      const k = reds(hats);
      const board = { shape: 'circle', hats, say: LEAST, ask: 'count', who: null, hidden: all, shown: k, people: all };
      if (!solve(board).possible) continue;
      const gone = bruteGone('circle', hats, LEAST, n + 2);
      for (let value = 0; value <= n; value++) {
        if (value === k) continue;
        const why = whyNotValue(board, value);
        if (value === 0) {
          assert.equal(why.reason, 'say');
          continue;
        }
        assert.equal(why.reason, 'step');
        const steps = [...gone.entries()].filter(([key]) => [...key].filter((c) => c === '1').length === value).map(([, step]) => step);
        assert.equal(why.step, Math.max(...steps), `${hats.join('')} ${value}`);
        assert.ok(why.step <= board.shown);
      }
    }
  }
  // 한 친구가 되어 다른 색을 말했을 때: 내가 보는 모자와 같고 그 색인 그림이 지워진 물음
  const board = { shape: 'circle', hats: [1, 1, 0], say: LEAST, ask: 'play', who: 0, hidden: [0], shown: 0, people: [0, 1, 2] };
  assert.equal(whyNotColor(board, 0), 1);
  assert.equal(whyNotColor({ ...board, hats: [1, 0, 0] }, 0), 0);
});

test('판의 규격: 알림에 맞는 모자, 그림 열여섯 장까지, 묻는 것마다 가린 모자와 들려주는 대답, 답이 하나로 정해지는 판', () => {
  const ok = { shape: 'circle', hats: [1, 0], say: LEAST, ask: 'who', who: null, hidden: [], shown: 0, people: [0, 1] };
  assert.equal(checkBoard(ok), null);
  assert.equal(checkBoard({ ...ok, hats: [0, 0] }), 'say-hats');
  assert.equal(checkBoard({ ...ok, hats: [1] }), 'hats');
  assert.equal(checkBoard({ ...ok, people: [0, 0] }), 'people');
  assert.equal(checkBoard({ ...ok, say: { kind: 'none' } }), 'answer');
  assert.equal(checkBoard({ ...ok, hats: [1, 0, 0, 0, 0], people: [0, 1, 2, 3, 4] }), 'pictures');
  assert.equal(checkBoard({ ...ok, ask: 'count', hidden: [], shown: 1 }), 'ask');
  assert.equal(checkBoard({ ...ok, ask: 'play', who: 0, hidden: [0], shape: 'line' }), 'ask');
  // 대답을 하나만 들려주면 셋 가운데 빨간 모자 둘인지 셋인지 모른다
  const count = { shape: 'circle', hats: [1, 1, 0], say: LEAST, ask: 'count', who: null, hidden: [0, 1, 2], shown: 1, people: [0, 1, 2] };
  assert.equal(checkBoard(count), 'answer');
  assert.equal(checkBoard({ ...count, shown: 2 }), null);
  // 모두 빨간 모자면 두 번의 "몰라요"만 들어도 셋이다
  assert.equal(solve({ ...count, hats: [1, 1, 1], shown: 2 }).answer, 3);
  assert.equal(solve({ ...count, hats: [1, 1, 1], shown: 2 }).possible, true);
  // 끝난 뒤 보여 줄 물음의 수: 모두 알게 된 물음까지
  const { steps } = playOut('circle', 3, LEAST, maskOf([1, 1, 0]));
  assert.equal(lengthOf(steps, 3), 3);
  assert.equal(lengthOf(playOut('circle', 3, { kind: 'none' }, maskOf([1, 1, 0])).steps, 3), 1);
  // 줄에서 아무도 모르면 한 바퀴(맨 뒤부터 맨 앞까지 한 번씩)는 보여 준다
  assert.equal(lengthOf(playOut('line', 3, { kind: 'none' }, maskOf([1, 1, 0])).steps, 3, 3), 3);
  // 줄 둘, 둘 다 빨간 모자: 맨 앞은 두 번째에 알고, 맨 뒤는 끝까지 모른다. 맨 뒤가 다시 "몰라요"라고 하는 세 번째까지 보여 준다
  const two = { shape: 'line', hats: [1, 1], say: LEAST, ask: 'who', who: null, hidden: [], shown: 0, people: [0, 1] };
  assert.deepEqual([solve(two).first, solve(two).length], [[null, 2], 3]);
});
