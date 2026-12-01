// 세는 노래의 셈. 순수 함수만 둔다.
// 친구 n명이 둥글게 서 있다. 친구 0이 맨 위이고, 번호는 시계 방향으로 늘어난다.
// 노래의 낱말 하나에 친구 한 명씩 시계 방향으로 짚는다. 첫 낱말은 처음 짚은 친구(시작)에게 간다.
//   세는 판(leave: false)   마지막 낱말(k번째)에 짚인 친구가 술래다. 술래 = (시작 + k - 1)을 n으로 나눈 나머지.
//   빼기 판(leave: true)    마지막 낱말에 짚인 친구는 원에서 빠지고, 그다음 친구부터 노래를 처음부터 다시 부른다. 한 명이 남을 때까지 한다.
//                           마지막까지 남은 친구가 술래다.
// 아이가 고르는 것은 시작이다. 시작을 한 자리 옮기면 술래도 한 자리 옮겨 가므로, 술래가 될 친구(target)마다 시작이 꼭 하나 있다.
//
// 판(board)은 { items: [원, …] }이다. 원(item)은 { n, k, target, leave, song }이다.
//   n 친구 수, k 노래의 낱말 수, target 술래가 될 친구(깃발 친구), leave 빼기 판인가, song 노래 낱말을 어디서부터 쓰는가(대본의 낱말 목록의 자리)
//
// 바퀴 덜어 보기(도구): 낱말 k개를 한 바퀴(n개)씩 끊으면 바퀴 수와 남는 낱말 수가 나온다(k = 바퀴 × n + 남는 수).
// 셈은 두 가지로 한다(술래는 식과 한 낱말씩 짚어 보기, 빼기 판의 술래는 줄여 가는 셈과 한 명씩 빼 보기). 테스트는 또 다른 방법으로 다시 센다.

/** 판에 나오는 친구 수, 낱말 수, 원의 수의 끝 */
export const MIN_FRIENDS = 3;
export const MAX_FRIENDS = 12;
export const MIN_WORDS = 1;
export const MAX_WORDS = 60;
export const MAX_ITEMS = 3;
/** 노래 낱말 목록의 길이(대본의 words와 같다). 노래는 song 자리부터 낱말을 차례로 쓴다 */
export const SONG_WORDS = 64;

/** 음수도 0 이상으로 나누는 나머지 */
export const mod = (value, n) => ((value % n) + n) % n;

/** 세는 판: 시작에서 낱말 k개를 세면 술래가 되는 친구(식으로) */
export const chosenOf = (n, k, start) => mod(start + k - 1, n);

/** 세는 판: 이 친구가 술래가 되려면 시작할 친구(식으로) */
export const startFor = (n, k, target) => mod(target - (k - 1), n);

/** 낱말 k개를 한 바퀴(n개)씩 끊는다: 바퀴 수와 남는 낱말 수 */
export function roundsOf(n, k) {
  return { rounds: Math.floor(k / n), rest: k % n };
}

/**
 * 세는 판을 한 낱말씩 짚는다.
 * @returns {{friend: number, word: number, out: boolean}[]} 낱말마다 짚인 친구와 낱말의 차례(1부터). 마지막 낱말만 out이 true다(술래)
 */
export function countSteps(n, k, start) {
  const steps = [];
  let at = start;
  for (let word = 1; word <= k; word++) {
    steps.push({ friend: at, word, out: word === k });
    at = (at + 1) % n;
  }
  return steps;
}

/**
 * 빼기 판을 한 낱말씩 짚는다. 빠진 친구는 건너뛰고, 빠진 다음 친구부터 노래를 처음부터 다시 부른다.
 * @returns {{steps: {friend: number, word: number, out: boolean}[], order: number[], last: number}} 낱말마다 짚인 친구, 빠진 차례, 마지막까지 남은 친구
 */
export function leaveSteps(n, k, start) {
  const alive = Array.from({ length: n }, (_, friend) => friend);
  const steps = [];
  const order = [];
  let at = alive.indexOf(start);
  while (alive.length > 1) {
    for (let word = 1; word <= k; word++) {
      const out = word === k;
      steps.push({ friend: alive[at], word, out });
      if (!out) at = (at + 1) % alive.length;
    }
    order.push(alive[at]);
    alive.splice(at, 1);
    if (at === alive.length) at = 0;
  }
  return { steps, order, last: alive[0] };
}

/** 빼기 판: 시작 친구에서 시계 방향으로 몇 자리 뒤의 친구가 남는가(줄여 가는 셈: 친구가 m명일 때의 자리를 m-1명일 때의 자리에서 구한다) */
export function survivorOffset(n, k) {
  let offset = 0;
  for (let m = 2; m <= n; m++) offset = (offset + k) % m;
  return offset;
}

/** 빼기 판: 시작에서 마지막까지 남는 친구(줄여 가는 셈으로) */
export const survivorOf = (n, k, start) => mod(start + survivorOffset(n, k), n);

/** 원 하나에서 시작으로 고른 친구에게 일어나는 일: 술래(마지막까지 남은 친구)와 한 낱말씩의 짚기 */
export function playOf(item, start) {
  if (item.leave) {
    const { steps, order, last } = leaveSteps(item.n, item.k, start);
    return { chosen: last, steps, order };
  }
  const steps = countSteps(item.n, item.k, start);
  return { chosen: steps[steps.length - 1].friend, steps, order: [] };
}

/** 원 하나의 답: 시작할 친구(꼭 하나)와 그 시작의 사실 */
export function solveItem(item) {
  const { n, k, target, leave } = item;
  if (leave) {
    const offset = survivorOffset(n, k);
    return { start: mod(target - offset, n), offset, order: leaveSteps(n, k, mod(target - offset, n)).order };
  }
  const { rounds, rest } = roundsOf(n, k);
  return { start: startFor(n, k, target), offset: mod(k - 1, n), rounds, rest };
}

/** 판을 푼다. 모든 원에 시작할 친구가 꼭 하나 있다 */
export function solve(board) {
  return { possible: true, items: board.items.map(solveItem) };
}

const whole = (value, low, high) => Number.isInteger(value) && value >= low && value <= high;

/** 원 하나가 규격에 맞는가 */
export function itemOk(item) {
  if (!item || typeof item !== 'object') return false;
  if (!whole(item.n, MIN_FRIENDS, MAX_FRIENDS) || !whole(item.k, MIN_WORDS, MAX_WORDS)) return false;
  if (!whole(item.target, 0, item.n - 1) || typeof item.leave !== 'boolean') return false;
  return whole(item.song, 0, SONG_WORDS - 1);
}

/** 판이 규격에 맞으면 null, 아니면 까닭 */
export function checkBoard(board) {
  if (!board || typeof board !== 'object' || !Array.isArray(board.items)) return 'no-board';
  if (board.items.length < 1 || board.items.length > MAX_ITEMS) return 'items';
  if (!board.items.every(itemOk)) return 'item';
  return null;
}

export const copyItem = (item) => ({ n: item.n, k: item.k, target: item.target, leave: item.leave, song: item.song });
export const copyBoard = (board) => ({ items: board.items.map(copyItem) });

/** 노래의 낱말 차례(0부터)가 대본의 낱말 목록에서 몇째인가 */
export const wordAt = (song, index) => (song + index) % SONG_WORDS;
