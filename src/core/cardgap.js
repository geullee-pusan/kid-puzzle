// 같은 수 카드 사이에 끼워 넣기의 판과 풀이. 순수 함수만 둔다.
// 카드 1, 1, 2, 2, …, n, n(2n장)을 자리 2n개에 한 줄로 놓는다.
//   규칙 'gap'(사이에 그 수만큼): 두 1 사이에 카드가 한 장, 두 2 사이에 두 장, …, 두 n 사이에 n장 있게 놓는다.
//   규칙 'near'(사이에 그 수보다 하나 적게): 두 1은 바로 옆에, 두 2 사이에 한 장, …, 두 n 사이에 n − 1장(직접 만들기에서만 고른다).
// 자리는 0부터 센다(화면에는 1부터). 두 k가 놓일 두 자리의 거리(뒤 자리 − 앞 자리)는 gap이면 k + 1, near면 k다.
// 판: { n, rule, given }. given은 자리마다 미리 놓아 둔 카드(0은 빈자리)다. 미리 놓은 카드는 아이가 옮길 수 없다.
//
// 풀이 프로그램: 큰 수부터 두 자리를 정해 모든 경우를 센다(되부름). n이 10까지라 금방 끝난다.
//
// 안 되는 판의 까닭(아이가 볼 수 있는 것):
//   'pattern' 자리에 해와 달을 번갈아 입히면(첫 자리가 해) 해 자리와 달 자리가 n개씩이다. 거리가 둘씩 짝지어 남는 것이 없는 수(2, 4, 6, …)인 쌍은
//     같은 무늬 두 자리에, 거리가 하나 남는 수인 쌍은 해 하나와 달 하나에 놓인다. 해 하나와 달 하나를 차지하는 쌍을 빼고 남은 해 자리는
//     같은 무늬 두 자리를 차지하는 쌍의 수와 같고, 그 쌍들이 해 자리를 둘씩 나눠 가져야 한다. 그래서 같은 무늬를 차지하는 쌍의 수가
//     둘씩 짝지어 남는 것이 없어야 한다. 아니면 미리 놓은 카드와 상관없이 안 된다.
//   'stuck' 미리 놓은 카드 하나의 짝이 갈 자리(두 자리, 거리만큼 왼쪽과 오른쪽)가 모두 판 밖이거나 다른 미리 놓은 카드로 막혀 있다.
//   'search' 둘 다 아닌데 선생님이 모든 경우를 해 보니 안 된다(사다리에는 내지 않는다).

export const MIN_N = 1;
export const MAX_N = 10;
export const RULES = ['gap', 'near'];

const isInt = (value) => Number.isInteger(value);

/** 두 k가 놓일 두 자리의 거리 */
export const distanceOf = (rule, k) => (rule === 'near' ? k : k + 1);
/** 두 k 사이에 있어야 할 카드 수 */
export const betweenOf = (rule, k) => distanceOf(rule, k) - 1;

/** 자리의 무늬: 0 해(첫 자리부터 하나 걸러), 1 달 */
export const patternOf = (seat) => seat % 2;

/** 판이 쓸 수 있는 값인가. 쓸 수 있으면 null, 아니면 까닭(개발용 글) */
export function checkBoard(board) {
  if (!board || typeof board !== 'object') return '판이 없어요';
  const { n, rule, given } = board;
  if (!isInt(n) || n < MIN_N || n > MAX_N) return '쌍의 수가 맞지 않아요';
  if (!RULES.includes(rule)) return '규칙이 맞지 않아요';
  if (!Array.isArray(given) || given.length !== 2 * n || !given.every((value) => isInt(value) && value >= 0 && value <= n)) return '미리 놓은 카드가 맞지 않아요';
  for (let k = 1; k <= n; k++) {
    const spots = seatsOf(given, k);
    if (spots.length > 2) return '한 수는 두 장까지예요';
    if (spots.length === 2 && spots[1] - spots[0] !== distanceOf(rule, k)) return '미리 놓은 두 장의 사이가 맞지 않아요';
  }
  return null;
}

export function copyBoard(board) {
  return { n: board.n, rule: board.rule, given: board.given.slice() };
}

export const emptyBoard = (n, rule = 'gap') => ({ n, rule, given: new Array(2 * n).fill(0) });

/** 판을 부르는 이름(같은 판은 같은 이름) */
export const boardKey = (board) => `${board.rule}:${board.n}:${board.given.join('')}`;
export const sameBoard = (a, b) => boardKey(a) === boardKey(b);

/** 미리 놓은 카드의 수 */
export const givenCount = (board) => board.given.filter((value) => value > 0).length;

/** 그 수가 놓인 자리들(앞에서부터) */
export function seatsOf(seats, k) {
  const list = [];
  seats.forEach((value, seat) => {
    if (value === k) list.push(seat);
  });
  return list;
}

/** 1부터 n까지에서 같은 무늬 두 자리를 차지하는 수들(거리가 둘씩 짝지어 남는 것이 없는 수) */
export const sameNumbers = (n, rule) => Array.from({ length: n }, (_, at) => at + 1).filter((k) => distanceOf(rule, k) % 2 === 0);
/** 해 하나와 달 하나를 차지하는 수들 */
export const mixedNumbers = (n, rule) => Array.from({ length: n }, (_, at) => at + 1).filter((k) => distanceOf(rule, k) % 2 === 1);

/** 무늬로 보아 될 수 있는가: 같은 무늬를 차지하는 쌍의 수가 둘씩 짝지어 남는 것이 없어야 한다 */
export const patternOk = (n, rule) => sameNumbers(n, rule).length % 2 === 0;

/**
 * 해 자리와 달 자리의 셈(도구와 "왜 그럴까?"가 보이는 사실).
 * @returns {{sun: number, moon: number, mixed: number[], same: number[], left: number}} left는 해 하나 달 하나를 차지하는 쌍을 뺀 뒤 남는 해 자리
 */
export function patternCount(n, rule) {
  const mixed = mixedNumbers(n, rule);
  const same = sameNumbers(n, rule);
  return { sun: n, moon: n, mixed, same, left: n - mixed.length };
}

/** 자리마다 무늬로 센 빈자리(도구가 판 아래에 적는다) */
export function emptyByPattern(seats) {
  const counts = [0, 0];
  seats.forEach((value, seat) => {
    if (value === 0) counts[patternOf(seat)] += 1;
  });
  return { sun: counts[0], moon: counts[1] };
}

/** 그 카드의 짝이 갈 수 있는 자리들(거리만큼 왼쪽과 오른쪽 가운데 판 안의 빈자리) */
export function partnerSpots(rule, seats, k, seat) {
  const d = distanceOf(rule, k);
  return [seat - d, seat + d].filter((spot) => spot >= 0 && spot < seats.length && seats[spot] === 0);
}

/** 미리 놓은 카드 가운데 짝이 갈 자리가 없는 것(앞에서부터 첫 것). 없으면 null */
export function stuckGiven(board) {
  const { n, rule, given } = board;
  for (let k = n; k >= 1; k--) {
    const spots = seatsOf(given, k);
    if (spots.length !== 1) continue;
    if (partnerSpots(rule, given, k, spots[0]).length === 0) return { k, seat: spots[0] };
  }
  return null;
}

/**
 * 놓은 줄을 따진다. 쌍마다 두 장이 모두 놓였는지, 사이에 몇 장(자리)이 있는지.
 * @param {string} rule
 * @param {number[]} seats 자리마다 카드(0은 빈자리)
 * @returns {{full: boolean, wrong: {k: number, between: number}[], pairs: {k: number, seats: number[], between: number|null, ok: boolean}[]}}
 */
export function judge(rule, seats) {
  const n = seats.length / 2;
  const pairs = [];
  for (let k = 1; k <= n; k++) {
    const spots = seatsOf(seats, k);
    const between = spots.length === 2 ? spots[1] - spots[0] - 1 : null;
    pairs.push({ k, seats: spots, between, ok: between === betweenOf(rule, k) });
  }
  const full = seats.every((value) => value > 0);
  const wrong = pairs.filter((pair) => pair.between !== null && !pair.ok).map((pair) => ({ k: pair.k, between: pair.between }));
  return { full, wrong, pairs };
}

/** 다 놓은 줄이 규칙에 맞는가 */
export const arrangementOk = (rule, seats) => {
  const { full, wrong } = judge(rule, seats);
  return full && wrong.length === 0;
};

/**
 * 미리 놓은 카드를 그대로 두고 맞게 채우는 방법을 모두 센다. 큰 수부터 두 자리를 정한다.
 * @param {object} board
 * @param {{limit?: number}} options limit: 이만큼 세면 멈춘다(유일한지 볼 때 2)
 * @returns {{count: number, first: number[]|null}}
 */
export function countCompletions(board, { limit = Infinity } = {}) {
  const { n, rule } = board;
  const seats = board.given.slice();
  const size = seats.length;
  const placed = new Array(n + 1).fill(0);
  for (const value of seats) if (value > 0) placed[value] += 1;
  let count = 0;
  let first = null;
  function place(k) {
    if (count >= limit) return;
    if (k === 0) {
      count += 1;
      if (!first) first = seats.slice();
      return;
    }
    const d = distanceOf(rule, k);
    if (placed[k] === 2) {
      place(k - 1);
      return;
    }
    if (placed[k] === 1) {
      const [seat] = seatsOf(seats, k);
      for (const spot of partnerSpots(rule, seats, k, seat)) {
        seats[spot] = k;
        place(k - 1);
        seats[spot] = 0;
      }
      return;
    }
    for (let at = 0; at + d < size; at++) {
      if (seats[at] !== 0 || seats[at + d] !== 0) continue;
      seats[at] = k;
      seats[at + d] = k;
      place(k - 1);
      seats[at] = 0;
      seats[at + d] = 0;
    }
  }
  place(n);
  return { count, first };
}

/** 미리 놓은 카드가 없는 판을 맞게 놓는 모든 줄(사다리가 판을 만들 때 쓴다. n이 8까지) */
export function allArrangements(n, rule = 'gap') {
  const list = [];
  const seats = new Array(2 * n).fill(0);
  function place(k) {
    if (k === 0) {
      list.push(seats.slice());
      return;
    }
    const d = distanceOf(rule, k);
    for (let at = 0; at + d < seats.length; at++) {
      if (seats[at] !== 0 || seats[at + d] !== 0) continue;
      seats[at] = k;
      seats[at + d] = k;
      place(k - 1);
      seats[at] = 0;
      seats[at + d] = 0;
    }
  }
  place(n);
  return list;
}

/**
 * 풀이: 맞게 놓는 방법의 수와 한 가지, 안 되면 까닭.
 * @returns {{possible: boolean, count: number, seats: number[]|null, reason: 'pattern'|'stuck'|'search'|null, stuck: {k: number, seat: number}|null}}
 */
export function solve(board) {
  const { count, first } = countCompletions(board);
  if (count > 0) return { possible: true, count, seats: first, reason: null, stuck: null };
  if (!patternOk(board.n, board.rule)) return { possible: false, count: 0, seats: null, reason: 'pattern', stuck: null };
  const stuck = stuckGiven(board);
  if (stuck) return { possible: false, count: 0, seats: null, reason: 'stuck', stuck };
  return { possible: false, count: 0, seats: null, reason: 'search', stuck: null };
}

/** 줄을 거꾸로 읽은 것 */
export const reversed = (seats) => seats.slice().reverse();
