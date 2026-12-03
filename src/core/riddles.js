// 수수께끼 묶음: 수수께끼의 꼴, 답, 해 보이는 그림의 값. 순수 함수만 둔다.
// 수수께끼는 세거나 계산하지 않고 생각 한 번으로 답하는 짧은 물음이고, 답은 고르기다.
// 답은 늘 이 파일이 "그럴 수 있는 경우"를 모두 늘어놓고 하나하나 해 보아 정한다(책의 답이나 식을 믿지 않는다).
//   - 경우마다 나오는 결과가 하나뿐이면 그것이 답이다.
//   - 경우에 따라 결과가 다르면 답은 '알 수 없어요'(unknown)이다. 그때는 결과가 다른 두 경우(witnessesOf)를 그림으로 보인다.
//   - 될 수 있는 수 고르기(family total)는 될 수 있는 합을 모두 만들어 보고, 보기 가운데 그 안에 드는 것 하나가 답이다.
//
// 수수께끼: { kind, ...값 }. 값은 모두 JSON으로 적을 수 있는 수와 글자다(공책과 하던 판에 그대로 적는다).
// 판: { kind(단계의 갈래 situ, total, flip, sum, mix나 직접 만든 판 made), riddles: [수수께끼 1~4개] }
import { createRng, randInt } from './rng.js';
import { ordinal } from './text.js';

/** 수수께끼의 종류와 그 갈래(어느 단계에 나오는가) */
export const FAMILY = {
  clap: 'situ', // 모두 서로 손뼉을 마주쳤다. 저마다 친 횟수를 더하면?
  circle: 'situ', // 둥글게 앉아 양옆과 다른 모자. 모두 몇 명?
  domino: 'situ', // 도미노로 덮은 칸의 수
  pass: 'situ', // 공을 옆 친구에게 건넸다. 두 개 받은 친구와 못 받은 친구
  glove: 'situ', // 장갑 몇 켤레에서 한 짝을 잃었다
  equal: 'total', // 둘이 같은 개수. 합이 될 수 있는 수
  more: 'total', // 한 사람이 하나 더. 합이 될 수 있는 수
  triple: 'total', // 셋이 같은 개수. 합이 될 수 있는 수
  legs: 'total', // 닭과 강아지의 다리
  switch: 'flip', // 스위치를 n번
  beads: 'flip', // 번갈아 꿴 구슬의 n번째
  ferry: 'flip', // 강을 n번 건넌 배
  turns: 'flip', // 번갈아 놓는 바둑돌의 n번째
  sum1: 'sum', // 1부터 n까지 더하기
  range: 'sum', // f부터 n까지 더하기
  oddsum: 'sum', // 홀수 n개를 더하기
  product: 'sum', // 1부터 n까지(또는 홀수만) 곱하기
  someclap: 'mix', // 몇몇끼리 악수. 홀수 번 한 사람의 수
  sumsome: 'mix', // 수 n개를 더해 짝수. 짝수가 끼어 있나?
  lampwhen: 'mix', // 지금 켜진 전등. 처음에는?
  pocket: 'mix', // 두 주머니의 합의 홀짝. 한 주머니는?
};
export const KINDS = Object.keys(FAMILY);
/** 판의 갈래: 1~5단계와 직접 만든 판 */
export const BOARD_KINDS = ['situ', 'total', 'flip', 'sum', 'mix', 'made'];

/** 값의 범위 */
export const LIMITS = {
  people: [2, 8], // 손뼉, 공 건네기에서 따져 보는 사람 수
  seats: [3, 10], // 둥글게 앉은 친구 수
  pairs: [1, 10], // 장갑 켤레
  flip: [1, 99], // 번갈아 바뀌는 횟수
  sum: [1, 100], // 더하는 끝 수
  oddsum: [1, 30], // 더하는 홀수의 개수
  product: [1, 30], // 곱하는 끝 수
  sumsome: [2, 8], // 더하는 수의 개수
  totalMax: 60, // 될 수 있는 수 고르기의 가장 큰 보기
  pocket: [3, 12], // 주머니 하나에 든 구슬의 가장 많은 수(작은 판 3, 보통 12)
};

const range = (low, high) => Array.from({ length: Math.max(0, high - low + 1) }, (_, index) => low + index);
const parity = (value) => (value % 2 === 0 ? 'even' : 'odd');
const int = (value) => Number.isInteger(value);
const between = (value, [low, high]) => int(value) && value >= low && value <= high;

// ---- 상황을 그대로 해 보는 작은 흉내들 ----

/** n명이 서로 한 번씩: 마주친 쌍(선)을 모두 늘어놓고, 사람마다 자기에게 닿은 선을 센다 */
export function clapOf(n) {
  const edges = [];
  for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) edges.push([a, b]);
  return { edges, ...degreesOf(n, edges) };
}

/** 선들에서 사람마다 닿은 선의 수와 그 합 */
export function degreesOf(n, edges) {
  const counts = Array(n).fill(0);
  for (const [a, b] of edges) {
    counts[a] += 1;
    counts[b] += 1;
  }
  return { counts, sum: counts.reduce((total, value) => total + value, 0) };
}

/** 둥글게 앉은 n명에게 두 가지 모자(0, 1)를 씌우는 모든 방법 가운데, 누구나 양옆과 다른 것 */
export function hatWays(n) {
  const ways = [];
  for (let mask = 0; mask < 2 ** n; mask++) {
    const hats = range(0, n - 1).map((at) => (mask >> at) & 1);
    if (hats.every((hat, at) => hat !== hats[(at + 1) % n])) ways.push(hats);
  }
  return ways;
}

/** 번갈아 씌워 한 바퀴 돌기: 0, 1, 0, 1, … 로 씌우고 마지막 친구와 첫 친구가 같은 모자면 그 둘(clash) */
export function hatsAround(n) {
  const hats = range(0, n - 1).map((at) => at % 2);
  return { hats, clash: hats[n - 1] === hats[0] ? [n - 1, 0] : null };
}

/** 가로 w, 세로 h 판에 도미노 한 장이 놓일 수 있는 자리 [r1, c1, r2, c2] */
export function dominoSpots(w, h) {
  const spots = [];
  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      if (c + 1 < w) spots.push([r, c, r, c + 1]);
      if (r + 1 < h) spots.push([r, c, r + 1, c]);
    }
  }
  return spots;
}

/** 도미노들이 덮은 칸: 칸마다 표시해서 센다. 겹치면 null */
export function coveredOf(dominoes) {
  const seen = new Set();
  for (const [r1, c1, r2, c2] of dominoes) {
    for (const key of [`${r1},${c1}`, `${r2},${c2}`]) {
      if (seen.has(key)) return null;
      seen.add(key);
    }
  }
  return seen.size;
}

/** 3×3 판에 도미노 k장을 겹치지 않게 놓는 모든 방법 */
function dominoPlacements(k) {
  const spots = dominoSpots(3, 3);
  const found = [];
  const walk = (from, chosen) => {
    if (chosen.length === k) {
      if (coveredOf(chosen) !== null) found.push(chosen.slice());
      return;
    }
    for (let at = from; at < spots.length; at++) {
      chosen.push(spots[at]);
      if (coveredOf(chosen) !== null) walk(at + 1, chosen);
      chosen.pop();
    }
  };
  walk(0, []);
  return found;
}

/** 둥글게 선 n명이 저마다 공 하나를 왼쪽(0)이나 오른쪽(1) 친구에게 건넨다. 친구마다 받은 공 */
export function passOf(dirs) {
  const n = dirs.length;
  const got = Array(n).fill(0);
  dirs.forEach((dir, at) => {
    got[(at + (dir ? 1 : -1) + n) % n] += 1;
  });
  return { got, twos: got.filter((value) => value === 2).length, zeros: got.filter((value) => value === 0).length, balls: got.reduce((total, value) => total + value, 0) };
}

const compareOf = ({ twos, zeros }) => (twos > zeros ? 'more2' : twos < zeros ? 'more0' : 'same');

/** 장갑 p켤레(왼쪽, 오른쪽)에서 lost번째 한 짝을 잃었다. 남은 장갑의 줄 */
export function glovesOf(p, lost) {
  const all = range(0, 2 * p - 1).map((at) => ({ pair: Math.floor(at / 2), hand: at % 2 }));
  return all.filter((_, at) => at !== lost);
}

/** 될 수 있는 수 고르기: 합이 limit 이하로 될 수 있는 수와 그렇게 되는 한 가지 */
export function reachOf(kind, limit = LIMITS.totalMax) {
  const reach = new Map();
  const put = (total, way) => {
    if (total <= limit && !reach.has(total)) reach.set(total, way);
  };
  if (kind === 'equal') for (let x = 1; 2 * x <= limit; x++) put(2 * x, [x, x]);
  if (kind === 'more') for (let x = 1; 2 * x + 1 <= limit; x++) put(2 * x + 1, [x, x + 1]);
  if (kind === 'triple') for (let x = 1; 3 * x <= limit; x++) put(3 * x, [x, x, x]);
  if (kind === 'legs') {
    // 닭 c마리, 강아지 d마리(적어도 한 마리). 강아지를 많이 두는 쪽부터 적는다
    for (let d = Math.floor(limit / 4); d >= 0; d--) for (let c = 0; 2 * c + 4 * d <= limit; c++) if (c + d > 0) put(2 * c + 4 * d, [c, d]);
  }
  return reach;
}

/** 번갈아 바뀌는 것: 처음 모습과 두 모습 */
export const FLIP = {
  switch: { states: ['off', 'on'], from: 0, counted: 'after' }, // 누른 뒤의 불
  beads: { states: ['round', 'square'], from: 0, counted: 'item' }, // k번째 구슬
  ferry: { states: ['near', 'far'], from: 0, counted: 'after' }, // k번 건넌 뒤의 배
  turns: { states: ['first', 'second'], from: 0, counted: 'item' }, // k번째 돌을 놓는 사람
};

/**
 * 번갈아 바뀌는 것을 n번째까지 하나씩 해 본다. 모습의 줄(1번째부터 n번째까지)을 낸다.
 * 'after'(스위치, 배)는 처음 모습에서 한 번씩 바꾼 뒤의 모습, 'item'(구슬, 돌)은 첫째가 처음 모습이다.
 */
export function flipRun(kind, n, start = FLIP[kind].from) {
  const { states, counted } = FLIP[kind];
  const run = [];
  let now = start;
  for (let step = 1; step <= n; step++) {
    if (counted === 'after' || step > 1) now = 1 - now;
    run.push(states[now]);
  }
  return run;
}

/** f부터 n까지 하나씩 더한 합과 그 가운데 홀수의 개수 */
export function sumRun(f, n) {
  let total = 0;
  let odds = 0;
  for (let value = f; value <= n; value++) {
    total += value;
    if (value % 2 === 1) odds += 1;
  }
  return { total, odds };
}

/** 홀수 k개를 더해 나올 수 있는 합(1, 3, 5, 7, 9에서 고른다). 하나씩 더해 가며 나올 수 있는 합을 모두 적는다 */
export function oddSums(k) {
  let sums = new Set([0]);
  for (let step = 0; step < k; step++) {
    const next = new Set();
    for (const sum of sums) for (const odd of [1, 3, 5, 7, 9]) next.add(sum + odd);
    sums = next;
  }
  return sums;
}

/** 곱하는 수의 줄: 1부터 n까지(all) 또는 그 가운데 홀수만(odd) */
export const productNumbers = (n, variant) => range(1, n).filter((value) => variant === 'all' || value % 2 === 1);

/** 곱한 값(아주 큰 수라 큰 정수로 곱한다) */
export function productOf(values) {
  return values.reduce((total, value) => total * BigInt(value), 1n);
}

/** 사람 m명 사이의 모든 악수 묶음(선이 있거나 없거나) */
function everyGraph(m) {
  const pairs = clapOf(m).edges;
  return range(0, 2 ** pairs.length - 1).map((mask) => pairs.filter((_, at) => (mask >> at) & 1));
}

/** 수 n개(1, 2, 3에서 고른다)를 더한 것이 짝수인 모든 줄 */
function evenSumLists(n) {
  const lists = [];
  const walk = (list) => {
    if (list.length === n) {
      if (list.reduce((total, value) => total + value, 0) % 2 === 0) lists.push(list.slice());
      return;
    }
    for (const value of [1, 2, 3]) {
      list.push(value);
      walk(list);
      list.pop();
    }
  };
  walk([]);
  return lists;
}

/** 전등을 presses번 누른 뒤의 불(start는 'on'이나 'off') */
export function lampAfter(start, presses) {
  let on = start === 'on';
  for (let step = 0; step < presses; step++) on = !on;
  return on ? 'on' : 'off';
}

// ---- 경우를 모두 늘어놓기와 답 ----

/**
 * 수수께끼에 맞는 경우를 모두 늘어놓는다. 경우마다 결과(outcome, 고르기의 열쇠)가 붙는다.
 * 될 수 있는 수 고르기는 경우를 늘어놓지 않는다(reachOf로 따진다).
 */
export function situationsOf(riddle) {
  const { kind } = riddle;
  if (kind === 'clap') return (riddle.n ? [riddle.n] : range(...LIMITS.people)).map((n) => ({ n, outcome: parity(clapOf(n).sum) }));
  if (kind === 'circle') {
    if (riddle.n) return [{ n: riddle.n, outcome: hatWays(riddle.n).length > 0 ? 'can' : 'cannot' }];
    return range(...LIMITS.seats).flatMap((n) => hatWays(n).map((hats) => ({ n, hats, outcome: parity(n) })));
  }
  if (kind === 'domino') return (riddle.n ? [riddle.n] : [1, 2, 3]).flatMap((k) => dominoPlacements(k).map((dominoes) => ({ k, dominoes, outcome: parity(coveredOf(dominoes)) })));
  if (kind === 'pass') {
    return (riddle.n ? [riddle.n] : range(3, LIMITS.people[1])).flatMap((n) =>
      range(0, 2 ** n - 1).map((mask) => {
        const dirs = range(0, n - 1).map((at) => (mask >> at) & 1);
        return { n, dirs, outcome: compareOf(passOf(dirs)) };
      }),
    );
  }
  if (kind === 'glove') return (riddle.n ? [riddle.n] : range(...LIMITS.pairs)).flatMap((p) => range(0, 2 * p - 1).map((lost) => ({ p, lost, outcome: parity(glovesOf(p, lost).length) })));
  if (FLIP[kind]) return [{ n: riddle.n, outcome: flipRun(kind, riddle.n).at(-1) }];
  if (kind === 'sum1') return [{ outcome: parity(sumRun(1, riddle.n).total) }];
  if (kind === 'range') return [{ outcome: parity(sumRun(riddle.f, riddle.n).total) }];
  if (kind === 'oddsum') return [...oddSums(riddle.n)].map((sum) => ({ sum, outcome: parity(sum) }));
  if (kind === 'product') return [{ outcome: productOf(productNumbers(riddle.n, riddle.variant)) % 2n === 0n ? 'even' : 'odd' }];
  if (kind === 'someclap') {
    return (riddle.n ? [riddle.n] : range(2, 5)).flatMap((m) =>
      everyGraph(m).map((edges) => {
        const odd = degreesOf(m, edges).counts.filter((count) => count % 2 === 1).length;
        return { m, edges, odd, outcome: odd % 2 === 0 ? 'even-people' : 'odd-people' };
      }),
    );
  }
  if (kind === 'sumsome') return evenSumLists(riddle.n).map((list) => ({ list, outcome: list.some((value) => value % 2 === 0) ? 'some' : 'zero' }));
  if (kind === 'lampwhen') {
    const presses = riddle.presses ? [riddle.presses] : range(1, riddle.upto);
    return ['on', 'off'].flatMap((start) => presses.filter((count) => lampAfter(start, count) === 'on').map((count) => ({ start, presses: count, outcome: `was-${start}` })));
  }
  if (kind === 'pocket') {
    const cases = [];
    for (let a = 1; a <= riddle.max; a++) {
      for (let b = 1; b <= riddle.max; b++) {
        if (parity(a + b) !== riddle.sum) continue;
        if (riddle.given && parity(a) !== riddle.given) continue;
        cases.push({ a, b, outcome: parity(riddle.given ? b : a) });
      }
    }
    return cases;
  }
  throw new Error(`없는 수수께끼예요: ${kind}`);
}

/** 고를 것(열쇠들, 될 수 있는 수 고르기는 수들) */
export function choicesOf(riddle) {
  const { kind } = riddle;
  if (FAMILY[kind] === 'total') return riddle.options.slice();
  if (kind === 'circle' && riddle.n) return ['can', 'cannot'];
  if (kind === 'pass') return ['more2', 'more0', 'same', 'unknown'];
  // 스위치는 물음의 차례대로(켜져 있을까요, 꺼져 있을까요?)
  if (FLIP[kind]) return kind === 'switch' ? ['on', 'off'] : FLIP[kind].states.slice();
  if (kind === 'sum1' || kind === 'range' || kind === 'product') return ['odd', 'even'];
  if (kind === 'someclap') return ['odd-people', 'even-people', 'unknown'];
  if (kind === 'sumsome') return ['some', 'zero', 'unknown'];
  if (kind === 'lampwhen') return ['was-on', 'was-off', 'unknown'];
  return ['odd', 'even', 'unknown'];
}

/** 결과가 다른 경우마다 첫 경우 하나씩(결과의 차례는 고르기의 차례) */
export function witnessesOf(riddle) {
  const order = choicesOf(riddle);
  const firsts = new Map();
  for (const item of situationsOf(riddle)) if (!firsts.has(item.outcome)) firsts.set(item.outcome, item);
  return [...firsts.values()].sort((x, y) => order.indexOf(x.outcome) - order.indexOf(y.outcome));
}

/**
 * 답. 경우마다 결과가 하나뿐이면 그 결과, 여럿이면 'unknown'.
 * 될 수 있는 수 고르기는 보기 가운데 될 수 있는 수(하나뿐이어야 한다. 아니면 null).
 */
export function answerOf(riddle) {
  if (FAMILY[riddle.kind] === 'total') {
    const reach = reachOf(riddle.kind);
    const hits = riddle.options.filter((value) => reach.has(value));
    return hits.length === 1 ? hits[0] : null;
  }
  const outcomes = new Set(situationsOf(riddle).map((item) => item.outcome));
  if (outcomes.size === 0) return null;
  return outcomes.size === 1 ? [...outcomes][0] : 'unknown';
}

/** 수가 없는 이야기와 그 작은 판(수가 있는 물음)이 있는 종류 */
const COUNTED = ['clap', 'circle', 'domino', 'pass', 'glove', 'someclap'];

/**
 * 물음 글의 열쇠(대본의 riddles)와 채울 값. word는 홀짝을 부르는 말의 열쇠(대본의 words, 글의 {face}에 들어간다)
 * @returns {{key: string, values: object, word: string|null}}
 */
export function questionOf(riddle) {
  const { kind } = riddle;
  const plain = (key, values = {}) => ({ key, values, word: null });
  if (COUNTED.includes(kind)) return riddle.n ? plain(`${kind}-n`, { n: riddle.n }) : plain(kind);
  if (FAMILY[kind] === 'total') return plain(kind);
  if (FLIP[kind]) return plain(kind, { n: riddle.n, no: ordinal(riddle.n) });
  if (kind === 'range') return plain(kind, { f: riddle.f, n: riddle.n });
  if (kind === 'product') return plain(`product-${riddle.variant}`, { n: riddle.n });
  if (kind === 'lampwhen') return riddle.presses ? plain('lampwhen-n', { n: riddle.presses }) : plain(riddle.upto === 2 ? 'lampwhen-few' : 'lampwhen');
  if (kind === 'pocket') return { key: riddle.given ? `pocket-given-${riddle.given}` : 'pocket', values: { n: riddle.max }, word: riddle.sum };
  return plain(kind, { n: riddle.n });
}

/** 고른 것과 답이 같을 때 선생님이 덧붙이는 말의 열쇠(대본의 right). 알 수 없어요는 하나로 말한다 */
export function rightKeyOf(riddle) {
  if (answerOf(riddle) === 'unknown') return 'unknown';
  if (riddle.kind === 'circle' && riddle.n) return 'circle-n';
  return riddle.kind;
}

// ---- 규격 ----

const sorted = (values) => values.every((value, at) => at === 0 || values[at - 1] < value);

/** 수수께끼 하나가 쓸 수 있는 값인가. 쓸 수 있으면 null, 아니면 까닭 */
export function checkRiddle(riddle) {
  if (!riddle || typeof riddle !== 'object' || !KINDS.includes(riddle.kind)) return '수수께끼의 종류가 없어요';
  const { kind } = riddle;
  const family = FAMILY[kind];
  const optionalN = (limits) => riddle.n === null || between(riddle.n, limits);
  // 수가 있는 물음(작은 판)이면 그림도 그 수다
  const sameN = (count) => riddle.n === null || riddle.n === count;
  if (kind === 'clap' && !(optionalN([2, 5]) && between(riddle.show, [3, 7]) && sameN(riddle.show))) return '손뼉의 값이 맞지 않아요';
  if (kind === 'circle' && !(optionalN([3, 6]) && between(riddle.show, [3, 9]) && riddle.show % 2 === 1)) return '모자의 값이 맞지 않아요';
  if (kind === 'domino') {
    if (!optionalN([1, 3]) || !Array.isArray(riddle.show) || riddle.show.length < 1 || riddle.show.length > 8) return '도미노의 값이 맞지 않아요';
    const inside = riddle.show.every((spot) => Array.isArray(spot) && spot.length === 4 && spot.every((value) => between(value, [0, 3])) && Math.abs(spot[0] - spot[2]) + Math.abs(spot[1] - spot[3]) === 1);
    if (!inside || coveredOf(riddle.show) === null || !sameN(riddle.show.length)) return '도미노가 판 밖에 있거나 겹쳐요';
  }
  if (kind === 'pass' && !(optionalN([3, 4]) && Array.isArray(riddle.show) && riddle.show.length >= 3 && riddle.show.length <= 8 && riddle.show.every((dir) => dir === 0 || dir === 1) && sameN(riddle.show.length))) return '공 건네기의 값이 맞지 않아요';
  if (kind === 'glove' && !(optionalN([1, 3]) && between(riddle.show, [2, 5]) && between(riddle.lost, [0, 2 * riddle.show - 1]) && sameN(riddle.show))) return '장갑의 값이 맞지 않아요';
  if (family === 'total') {
    if (!Array.isArray(riddle.options) || riddle.options.length < 3 || riddle.options.length > 4) return '보기가 서너 개가 아니에요';
    if (!riddle.options.every((value) => between(value, [1, LIMITS.totalMax])) || !sorted(riddle.options)) return '보기는 작은 수부터예요';
  }
  if (FLIP[kind] && !between(riddle.n, LIMITS.flip)) return '횟수가 범위 밖이에요';
  if (kind === 'sum1' && !between(riddle.n, LIMITS.sum)) return '끝 수가 범위 밖이에요';
  if (kind === 'range' && !(between(riddle.f, [2, 98]) && between(riddle.n, [riddle.f + 1, 99]))) return '처음 수와 끝 수가 맞지 않아요';
  if (kind === 'oddsum' && !(between(riddle.n, LIMITS.oddsum) && Array.isArray(riddle.values) && riddle.values.length === riddle.n && riddle.values.every((value) => between(value, [1, 99]) && value % 2 === 1))) return '홀수의 값이 맞지 않아요';
  if (kind === 'product' && !(between(riddle.n, LIMITS.product) && ['all', 'odd'].includes(riddle.variant))) return '곱하기의 값이 맞지 않아요';
  if (kind === 'someclap') {
    if (!optionalN([3, 4]) || !Array.isArray(riddle.show) || riddle.show.length !== 2) return '악수의 값이 맞지 않아요';
    const ok = riddle.show.every((graph) => between(graph.m, [3, 7]) && sameN(graph.m) && Array.isArray(graph.edges) && graph.edges.every(([a, b]) => between(a, [0, graph.m - 1]) && between(b, [a + 1, graph.m - 1])));
    if (!ok) return '악수 그림이 맞지 않아요';
  }
  if (kind === 'sumsome' && !between(riddle.n, LIMITS.sumsome)) return '더하는 수의 개수가 범위 밖이에요';
  if (kind === 'lampwhen' && !(riddle.presses === null ? [2, 10].includes(riddle.upto) : between(riddle.presses, [1, 60]) && riddle.upto === null)) return '누른 횟수가 범위 밖이에요';
  if (kind === 'pocket' && !(['odd', 'even'].includes(riddle.sum) && [null, 'odd', 'even'].includes(riddle.given) && between(riddle.max, LIMITS.pocket))) return '주머니의 값이 맞지 않아요';
  const answer = answerOf(riddle);
  if (answer === null || !choicesOf(riddle).includes(answer)) return '답이 고르기 안에 없어요';
  return null;
}

/** 판 하나가 쓸 수 있는 값인가. 쓸 수 있으면 null, 아니면 까닭 */
export function checkBoard(board) {
  if (!board || typeof board !== 'object' || !BOARD_KINDS.includes(board.kind)) return '판의 갈래가 없어요';
  if (!Array.isArray(board.riddles) || board.riddles.length < 1 || board.riddles.length > 4) return '수수께끼는 한 판에 한 개에서 네 개예요';
  for (const riddle of board.riddles) {
    const why = checkRiddle(riddle);
    if (why) return why;
  }
  return null;
}

export const copyBoard = (board) => JSON.parse(JSON.stringify(board));

/** 판의 풀이: 수수께끼마다의 답 */
export function solve(board) {
  return { possible: true, answers: board.riddles.map(answerOf) };
}

// ---- 해 보이는 그림의 값 ----
// 그림(figure)의 꼴(ui/riddles-board.js가 그린다):
//   ring   둥글게 선 사람 n명. edges(선), arrows(건넨 쪽), labels(사람마다 적는 수), marks(사람마다의 표시), hats(모자), clash(같은 모자가 만난 두 사람)
//   cells  칸의 줄(10칸마다 줄을 바꾼다). 칸마다 text(수), mark(표시), ring(굵은 테), pick(고른 것), gap(사이를 건너뛴 칸)
//   chips  수 조각의 줄. pair가 참이면 둘씩 묶어 그린다
//   grid   가로 w, 세로 h 판과 도미노들
// note는 그림 아래 한 줄의 열쇠와 값이다(글은 대본의 notes에 있다). facts는 선생님이 말할 사실의 열쇠와 값이다(대본의 facts).

const cellsOf = (items, cols = 10) => ({ type: 'cells', items, cols });

/** 번갈아 바뀌는 것의 그림: 1번째부터 n번째까지, n번째에 굵은 테 */
function flipCells(kind, n, start) {
  const run = flipRun(kind, n, start);
  return cellsOf(run.map((mark, at) => ({ text: String(at + 1), mark, ring: at === n - 1 })));
}

/** 수의 줄(f부터 n까지). mark가 정하는 수에 표시 */
function numberCells(values, markOf) {
  return cellsOf(values.map((value) => ({ text: String(value), mark: markOf(value) })));
}

/** 될 수 있는 수 고르기의 수 줄: 보기의 앞뒤를 조금 넣어 될 수 있는 수에 표시하고 보기에 굵은 테 */
function totalCells(riddle, pick) {
  const reach = reachOf(riddle.kind);
  const low = Math.max(1, riddle.options[0] - 2);
  const high = riddle.options.at(-1) + 1;
  const items = range(low, high).map((value) => ({ text: String(value), mark: reach.has(value) ? 'reach' : null, ring: riddle.options.includes(value), pick: value === pick }));
  return { ...cellsOf(items), note: { key: 'total-dots', values: {} } };
}

/**
 * 수수께끼를 내놓을 때의 작은 그림(아직 해 보기 전의 모습).
 * @returns {object|null} 그림 하나(없으면 null)
 */
export function sceneOf(riddle) {
  const { kind } = riddle;
  if (kind === 'clap') return { type: 'ring', n: riddle.show };
  if (kind === 'circle') return { type: 'ring', n: riddle.n ?? riddle.show };
  if (kind === 'pass') return { type: 'ring', n: riddle.show.length };
  if (kind === 'someclap') return { type: 'ring', n: riddle.show[0].m };
  if (kind === 'domino') return { type: 'grid', w: 4, h: 4, dominoes: riddle.show };
  // 장갑: 켤레마다 왼쪽과 오른쪽, 잃은 짝은 점선(한 줄에 두 켤레)
  if (kind === 'glove') return cellsOf(playOf(riddle).figures[0].items, 4);
  // 될 수 있는 수 고르기는 보기가 곧 그림이라(오른쪽 칸의 단추) 이야기 그림을 따로 두지 않는다
  if (FAMILY[kind] === 'total') return null;
  if (FLIP[kind]) {
    const run = flipRun(kind, Math.min(riddle.n, 3));
    const head = run.map((mark, at) => ({ text: String(at + 1), mark }));
    const tail = riddle.n > 4 ? [{ text: null, mark: null, gap: true }] : [];
    return cellsOf([...head, ...tail, ...(riddle.n > 3 ? [{ text: String(riddle.n), mark: 'ask', ring: true }] : [])]);
  }
  if (kind === 'sum1' || kind === 'range' || kind === 'product') {
    const from = kind === 'range' ? riddle.f : 1;
    const values = kind === 'product' ? productNumbers(riddle.n, riddle.variant) : range(from, riddle.n);
    const head = values.slice(0, 3).map((value) => ({ text: String(value), mark: null }));
    const tail = values.length > 4 ? [{ text: null, mark: null, gap: true }] : [];
    return cellsOf([...head, ...tail, ...(values.length > 3 ? [{ text: String(values.at(-1)), mark: null }] : [])]);
  }
  if (kind === 'oddsum') return { type: 'chips', items: riddle.values.slice(0, Math.min(riddle.n, 3)).map((value) => ({ text: '?', mark: 'odd' })), more: riddle.n > 3 };
  if (kind === 'sumsome') return { type: 'chips', items: range(1, riddle.n).map(() => ({ text: '?', mark: null })) };
  if (kind === 'lampwhen') return cellsOf([{ text: null, mark: 'on', ring: true }]);
  return { type: 'chips', items: [{ text: '?', mark: 'pocket' }, { text: '?', mark: 'pocket' }] };
}

/** 사람마다 닿은 선이 홀수면 표시 */
const oddMarks = (counts) => counts.map((count) => (count % 2 === 1 ? 'odd' : null));

/**
 * 해 보인 그림과 선생님이 말할 사실. pick은 아이가 고른 것(될 수 있는 수 고르기에서만 그림과 사실이 고른 것에 따라 다르다).
 * @returns {{figures: object[], facts: Array<{key: string, values: object}>}}
 */
export function playOf(riddle, pick = null) {
  const { kind } = riddle;
  if (kind === 'clap') {
    const n = riddle.show;
    const { edges, counts, sum } = clapOf(n);
    return { figures: [{ type: 'ring', n, edges, labels: counts }], facts: [{ key: 'clap', values: { n, k: edges.length, total: sum } }] };
  }
  if (kind === 'circle') {
    const sizes = riddle.n ? [riddle.n] : [riddle.show, riddle.show + 1];
    const figures = sizes.map((n) => {
      const { hats, clash } = hatsAround(n);
      return { type: 'ring', n, hats, clash, note: { key: clash ? 'circle-clash' : 'circle-ok', values: { n } } };
    });
    return { figures, facts: sizes.map((n) => ({ key: hatsAround(n).clash ? 'circle-odd' : 'circle-even', values: { n } })) };
  }
  if (kind === 'domino') {
    const dominoes = riddle.show;
    return { figures: [{ type: 'grid', w: 4, h: 4, dominoes }], facts: [{ key: 'domino', values: { k: dominoes.length, n: coveredOf(dominoes) } }] };
  }
  if (kind === 'pass') {
    const dirs = riddle.show;
    const n = dirs.length;
    const { got, twos, zeros, balls } = passOf(dirs);
    const arrows = dirs.map((dir, at) => [at, (at + (dir ? 1 : -1) + n) % n]);
    const marks = got.map((count) => (count === 2 ? 'two' : count === 0 ? 'zero' : null));
    return { figures: [{ type: 'ring', n, arrows, labels: got, marks }], facts: [{ key: 'pass', values: { k: twos, n: zeros } }, { key: 'pass-balls', values: { total: balls } }] };
  }
  if (kind === 'glove') {
    const p = riddle.show;
    const { lost } = riddle;
    const items = range(0, 2 * p - 1).map((at) => ({ text: String(Math.floor(at / 2) + 1), mark: at === lost ? 'gone' : at % 2 === 0 ? 'left' : 'right' }));
    return { figures: [cellsOf(items)], facts: [{ key: 'glove', values: { k: p, n: glovesOf(p, lost).length } }] };
  }
  if (FAMILY[kind] === 'total') {
    const reach = reachOf(kind);
    const value = pick ?? answerOf(riddle);
    const way = reach.get(value);
    const fact = way ? { key: `${kind}-yes`, values: { n: value, k: way[0], f: way[1] ?? way[0] } } : { key: `${kind}-no`, values: { n: value } };
    return { figures: [totalCells(riddle, value)], facts: [fact] };
  }
  if (FLIP[kind]) {
    const end = flipRun(kind, riddle.n).at(-1);
    return { figures: [flipCells(kind, riddle.n)], facts: [{ key: `${kind}-${end}`, values: { n: riddle.n, no: ordinal(riddle.n) } }] };
  }
  if (kind === 'sum1' || kind === 'range') {
    const f = kind === 'range' ? riddle.f : 1;
    const { total, odds } = sumRun(f, riddle.n);
    return {
      figures: [numberCells(range(f, riddle.n), (value) => (value % 2 === 1 ? 'odd' : null))],
      facts: [
        { key: 'sum-odds', values: { f, n: riddle.n, k: odds } },
        { key: 'sum-total', values: { total } },
      ],
    };
  }
  if (kind === 'oddsum') {
    const total = riddle.values.reduce((sum, value) => sum + value, 0);
    return {
      figures: [{ type: 'chips', items: riddle.values.map((value) => ({ text: String(value), mark: 'odd' })), pair: true }],
      facts: [
        { key: riddle.n % 2 === 0 ? 'oddsum-even' : 'oddsum-odd', values: { n: riddle.n, k: Math.floor(riddle.n / 2) } },
        { key: 'oddsum-total', values: { n: riddle.n, total } },
      ],
    };
  }
  if (kind === 'product') {
    const values = productNumbers(riddle.n, riddle.variant);
    const digits = String(productOf(values)).length;
    const hasTwo = values.includes(2);
    return {
      figures: [numberCells(values, (value) => (value % 2 === 0 ? 'even' : null))],
      facts: [{ key: hasTwo ? 'product-two' : 'product-odd', values: { n: riddle.n } }, { key: 'product-digits', values: { k: digits } }],
    };
  }
  if (kind === 'someclap') {
    const figures = riddle.show.map((graph) => {
      const { counts } = degreesOf(graph.m, graph.edges);
      const odd = counts.filter((count) => count % 2 === 1).length;
      return { type: 'ring', n: graph.m, edges: graph.edges, labels: counts, marks: oddMarks(counts), note: { key: 'someclap', values: { n: graph.m, k: odd } } };
    });
    return { figures, facts: figures.map((figure) => figure.note) };
  }
  if (kind === 'sumsome') {
    const answer = answerOf(riddle);
    // 알 수 없으면 짝수가 낀 줄과 없는 줄 하나씩. 꼭 있으면 짝수가 낀 줄 하나와, 홀수만 더해 본 줄(합이 짝수가 아니라 이 수수께끼의 경우가 아니다)
    const lists = witnessesOf(riddle).map((item) => item.list);
    if (answer === 'some') lists.push(Array(riddle.n).fill(1));
    const figures = lists.map((list) => {
      const total = list.reduce((sum, value) => sum + value, 0);
      const evens = list.filter((value) => value % 2 === 0).length;
      const key = total % 2 === 1 ? 'sumsome-odd' : evens > 0 ? 'sumsome-some' : 'sumsome-zero';
      return { type: 'chips', items: list.map((value) => ({ text: String(value), mark: value % 2 === 0 ? 'even' : 'odd' })), note: { key, values: { total, k: evens } } };
    });
    return { figures, facts: figures.map((figure) => figure.note) };
  }
  if (kind === 'lampwhen') {
    const figures = witnessesOf(riddle).map((item) => {
      const run = [{ text: '0', mark: item.start }];
      let now = item.start;
      for (let step = 1; step <= item.presses; step++) {
        now = now === 'on' ? 'off' : 'on';
        run.push({ text: String(step), mark: now, ring: step === item.presses });
      }
      return { ...cellsOf(run), note: { key: `lamp-from-${item.start}`, values: { n: item.presses } } };
    });
    return { figures, facts: figures.map((figure) => figure.note) };
  }
  // pocket
  const figures = witnessesOf(riddle).map((item) => ({
    type: 'chips',
    items: [
      { text: String(item.a), mark: 'pocket' },
      { text: String(item.b), mark: 'pocket' },
    ],
    note: { key: 'pocket', values: { k: item.a, n: item.b, total: item.a + item.b } },
  }));
  return { figures, facts: figures.map((figure) => figure.note) };
}

// ---- 판을 내는 데 쓰는 것: 시드로 수수께끼의 값을 고른다 ----

const shuffle = (rng, items) => {
  const list = items.slice();
  for (let at = list.length - 1; at > 0; at--) {
    const other = randInt(rng, 0, at);
    [list[at], list[other]] = [list[other], list[at]];
  }
  return list;
};

/** 가로세로 4칸 판에 도미노 k장을 시드대로 겹치지 않게 놓는다 */
function seededDominoes(rng, k) {
  const chosen = [];
  for (const spot of shuffle(rng, dominoSpots(4, 4))) {
    if (chosen.length === k) break;
    if (coveredOf([...chosen, spot]) !== null) chosen.push(spot);
  }
  return chosen;
}

/** 보기: 답 하나(target)와 그 둘레의 다른 수 셋. 다른 수는 될 수 없는 수만 고른다 */
function totalOptions(rng, kind, target) {
  const reach = reachOf(kind);
  const others = shuffle(
    rng,
    range(target - 5, target + 5).filter((value) => value >= 1 && value !== target && !reach.has(value)),
  ).slice(0, 3);
  return [target, ...others].sort((x, y) => x - y);
}

/** 될 수 있는 수 고르기의 답이 될 수(보기가 너무 작지 않게) */
function totalTarget(rng, kind) {
  const reach = [...reachOf(kind).keys()].filter((value) => value >= 10 && value <= 36);
  return reach[randInt(rng, 0, reach.length - 1)];
}

/** 악수 그림: 사람 m명 사이에 시드대로 선을 긋는다(선이 너무 적거나 많지 않게) */
function seededGraph(rng, m) {
  for (;;) {
    const edges = clapOf(m).edges.filter(() => rng() < 0.4);
    if (edges.length >= m - 1 && edges.length <= m + 2) return { m, edges };
  }
}

/**
 * 종류와 시드 난수로 수수께끼 하나를 만든다(단계의 판에 쓴다).
 * @param {string} kind
 * @param {() => number} rng
 */
export function riddleOf(kind, rng) {
  if (kind === 'clap') return { kind, n: null, show: randInt(rng, 4, 6) };
  if (kind === 'circle') return { kind, n: null, show: [5, 7][randInt(rng, 0, 1)] };
  if (kind === 'domino') return { kind, n: null, show: seededDominoes(rng, randInt(rng, 3, 6)) };
  if (kind === 'pass') {
    for (;;) {
      const show = range(1, randInt(rng, 6, 7)).map(() => randInt(rng, 0, 1));
      // 그림에서 두 개 받은 친구가 있게 한다(모두 한쪽으로만 건네면 그림이 밋밋하다)
      if (passOf(show).twos > 0) return { kind, n: null, show };
    }
  }
  if (kind === 'glove') {
    const show = randInt(rng, 3, 5);
    return { kind, n: null, show, lost: randInt(rng, 0, 2 * show - 1) };
  }
  if (FAMILY[kind] === 'total') return { kind, options: totalOptions(rng, kind, totalTarget(rng, kind)) };
  if (FLIP[kind]) return { kind, n: randInt(rng, 21, 99) };
  if (kind === 'sum1') return { kind, n: randInt(rng, 20, 100) };
  if (kind === 'range') {
    const f = randInt(rng, 11, 40);
    return { kind, f, n: randInt(rng, f + 9, Math.min(99, f + 40)) };
  }
  if (kind === 'oddsum') {
    const n = randInt(rng, 10, 30);
    return { kind, n, values: range(1, n).map(() => 2 * randInt(rng, 0, 9) + 1) };
  }
  if (kind === 'product') return { kind, n: randInt(rng, 10, 30), variant: rng() < 0.5 ? 'all' : 'odd' };
  if (kind === 'someclap') return { kind, n: null, show: [seededGraph(rng, 6), seededGraph(rng, 6)] };
  if (kind === 'sumsome') return { kind, n: randInt(rng, 3, 8) };
  if (kind === 'lampwhen') return rng() < 0.5 ? { kind, presses: null, upto: 10 } : { kind, presses: randInt(rng, 11, 40), upto: null };
  if (kind === 'pocket') {
    const given = [null, null, 'odd', 'even'][randInt(rng, 0, 3)];
    return { kind, sum: rng() < 0.5 ? 'even' : 'odd', given, max: 12 };
  }
  throw new Error(`없는 수수께끼예요: ${kind}`);
}

/** 수수께끼 하나와 같은 물음의 작은 것(값을 줄인 것). size 0이 가장 작고 1이 그다음이다 */
export function smallRiddleOf(riddle, size) {
  const { kind } = riddle;
  const pick = (values) => values[size];
  if (kind === 'clap') return { kind, n: pick([3, 4]), show: pick([3, 4]) };
  if (kind === 'circle') return { kind, n: pick([3, 4]), show: 3 };
  if (kind === 'domino') return { kind, n: pick([1, 2]), show: riddle.show.slice(0, pick([1, 2])) };
  if (kind === 'pass') return { kind, n: pick([3, 4]), show: pick([[1, 0, 0], [1, 1, 0, 0]]) };
  if (kind === 'glove') return { kind, n: pick([2, 3]), show: pick([2, 3]), lost: pick([3, 5]) };
  if (kind === 'equal') return { kind, options: pick([[5, 6, 7, 9], [7, 8, 9, 11]]) };
  if (kind === 'more') return { kind, options: pick([[4, 5, 6, 8], [6, 7, 8, 10]]) };
  if (kind === 'triple') return { kind, options: pick([[4, 5, 6, 7], [7, 8, 9, 10]]) };
  if (kind === 'legs') return { kind, options: pick([[3, 5, 6, 7], [5, 7, 8, 9]]) };
  if (FLIP[kind]) return { kind, n: pick([3, 4]) };
  if (kind === 'sum1') return { kind, n: pick([4, 5]) };
  if (kind === 'range') return { kind, f: riddle.f, n: riddle.f + pick([3, 4]) };
  if (kind === 'oddsum') return { kind, n: pick([3, 4]), values: pick([[1, 3, 5], [1, 3, 5, 7]]) };
  if (kind === 'product') return { kind, n: pick([4, 5]), variant: riddle.variant };
  if (kind === 'someclap') {
    const m = pick([3, 4]);
    // 그림도 그 사람 수로: 선 하나인 것과 한 줄로 이은 것
    return { kind, n: m, show: [{ m, edges: [[0, 1]] }, { m, edges: range(0, m - 2).map((at) => [at, at + 1]) }] };
  }
  // 수 셋을 더한 것은 더 작은 것이 수 둘뿐이다
  if (kind === 'sumsome') return { kind, n: Math.min(pick([2, 3]), riddle.n - 1) };
  // 몇 번 눌렀는지 모르는 물음은 "한 번이나 두 번"으로 줄이고, 그다음은 두 번 누른 것
  if (kind === 'lampwhen') return riddle.presses === null && size === 0 ? { kind, presses: null, upto: 2 } : { kind, presses: pick([1, 2]), upto: null };
  return { kind, sum: riddle.sum, given: riddle.given, max: pick([3, 4]) };
}
