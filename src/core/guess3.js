// 세 자리 맞히기의 판과 풀이. 순수 함수만 둔다.
// 숨은 줄은 숫자 카드 몇 장(자리 2~4개)으로 되어 있다. 같은 숫자가 두 번 이상 들어 있어도 된다(숫자 추리와 다른 점).
// 판에는 추측한 줄과, 그 줄이 숨은 줄과 같은 자리에 같은 숫자인 곳이 몇 자리인지만 적혀 있다(들어 있지만 자리가 다른 숫자는 세지 않는다).
// 아이는 적힌 줄과 모두 맞는 숨은 줄을 찾아 넣는다.
//
// 판의 꼴: { kind, places, digits, clues, tie }
//   kind    'table'(적힌 줄만 보고 맞힌다) | 'ask'(물을 줄을 골라 물어 가며 맞힌다. 선생님은 숨은 줄을 미리 정해 두지 않고, 남는 숨은 줄이 가장 많은 쪽으로 답한다)
//   places  자리 수(2~4)
//   digits  쓸 수 있는 숫자를 작은 것부터 이은 글(예: '1234', '0123456789')
//   clues   적힌 줄 [{ guess, count }]. guess는 숫자를 이은 글, count는 같은 자리에 같은 숫자인 곳의 수
//   tie     선생님의 대답이 갈리지 않을 때(남는 줄의 수가 같은 대답이 둘 이상일 때) 쓰는 시드
//
// 풀이 프로그램이 정확히 아는 것: 될 수 있는 숨은 줄을 모두 늘어놓고 적힌 줄마다 맞지 않는 것을 지운다(숫자 0~9로 네 자리여도 만 개).
// 테스트는 자리마다 숫자를 세는 다른 방법(tests/helpers/brute-guess3.js)으로 다시 센다.

import { createRng, seedFrom } from './rng.js';

export const MIN_PLACES = 2;
export const MAX_PLACES = 4;
/** 적힌 줄의 수의 위 끝(직접 만들기와 물어 가며 맞히기에서 늘어난 줄까지) */
export const MAX_CLUES = 10;
/** 물어 가며 맞히기에서 물을 수 있는 수의 위 끝(넉넉하게. 64가지 숨은 줄은 여섯 번이면 늘 하나로 좁혀진다) */
export const MAX_ASKS = 8;
/** 물어 가며 맞히기에서 한 번에 내놓는 물을 줄의 수 */
export const OFFER_COUNT = 3;

const isInt = (value) => Number.isInteger(value);

/** 숫자 묶음이 규격에 맞는가: 0~9 가운데 둘 이상을 작은 것부터 겹치지 않게 */
export function digitsOk(digits) {
  if (typeof digits !== 'string' || !/^[0-9]{2,10}$/.test(digits)) return false;
  return [...digits].every((digit, at) => at === 0 || digits[at - 1] < digit);
}

/** 줄 하나(숫자를 이은 글)가 판의 자리 수와 숫자에 맞는가 */
export const rowOk = (row, places, digits) => typeof row === 'string' && row.length === places && [...row].every((digit) => digits.includes(digit));

/** 적힌 줄들이 규격에 맞는가 */
export function cluesOk(clues, places, digits, most = MAX_CLUES) {
  if (!Array.isArray(clues) || clues.length > most) return false;
  return clues.every((clue) => clue && rowOk(clue.guess, places, digits) && isInt(clue.count) && clue.count >= 0 && clue.count <= places);
}

/** 판이 규격에 맞는가. 맞으면 null, 아니면 까닭(개발자용 글) */
export function checkBoard(board) {
  if (!board || typeof board !== 'object') return '판이 없어요';
  const { kind, places, digits, clues, tie } = board;
  if (kind !== 'table' && kind !== 'ask') return `판의 종류가 맞지 않아요: ${kind}`;
  if (!isInt(places) || places < MIN_PLACES || places > MAX_PLACES) return `자리 수가 범위 밖이에요: ${places}`;
  if (!digitsOk(digits)) return `숫자 묶음이 맞지 않아요: ${digits}`;
  if (!cluesOk(clues, places, digits)) return '적힌 줄이 맞지 않아요';
  if (!isInt(tie) || tie < 0) return `시드가 맞지 않아요: ${tie}`;
  return null;
}

export const copyClues = (clues) => clues.map((clue) => ({ guess: clue.guess, count: clue.count }));
export const copyBoard = (board) => ({ kind: board.kind, places: board.places, digits: board.digits, clues: copyClues(board.clues), tie: board.tie });
export const boardKey = (board) => `${board.kind}:${board.places}:${board.digits}:${board.clues.map((clue) => `${clue.guess}=${clue.count}`).join(',')}`;
export const sameBoard = (a, b) => boardKey(a) === boardKey(b);

// ---- 숨은 줄과 적힌 줄 ----

/** 될 수 있는 숨은 줄을 모두(작은 것부터) */
export function allRows(places, digits) {
  let rows = [''];
  for (let at = 0; at < places; at++) rows = rows.flatMap((row) => [...digits].map((digit) => row + digit));
  return rows;
}

/** 두 줄이 같은 자리에 같은 숫자인 곳의 수 */
export function matchCount(a, b) {
  let count = 0;
  for (let at = 0; at < a.length; at++) if (a[at] === b[at]) count += 1;
  return count;
}

/** 줄 row가 적힌 줄 모두와 맞는가 */
export const fitsAll = (row, clues) => clues.every((clue) => matchCount(row, clue.guess) === clue.count);

/** 적힌 줄과 모두 맞는 숨은 줄들 */
export const candidatesOf = (places, digits, clues) => allRows(places, digits).filter((row) => fitsAll(row, clues));

/** 적힌 줄을 차례로 따질 때 줄마다 남는 숨은 줄의 수 */
export function trailOf(places, digits, clues) {
  let alive = allRows(places, digits);
  const start = alive.length;
  const counts = clues.map((clue) => {
    alive = alive.filter((row) => matchCount(row, clue.guess) === clue.count);
    return alive.length;
  });
  return { start, counts };
}

/** 넣은 줄과 맞지 않는 첫 적힌 줄(0부터). 모두 맞으면 -1 */
export const firstMismatch = (row, clues) => clues.findIndex((clue) => matchCount(row, clue.guess) !== clue.count);

/** 줄 하나를 빼도 숨은 줄이 하나뿐인 줄의 차례들(쓸모없는 줄). 모든 줄이 꼭 필요하면 빈 목록 */
export function uselessClues(places, digits, clues) {
  const useless = [];
  clues.forEach((_, at) => {
    const rest = clues.filter((__, other) => other !== at);
    if (candidatesOf(places, digits, rest).length <= 1) useless.push(at);
  });
  return useless;
}

/**
 * 맞는 숨은 줄이 없을 때, 함께 맞출 수 없는 줄을 가장 적게 고른다(앞의 줄부터 빼 보고 그래도 없으면 뺀다).
 * @returns {number[]} 줄의 차례(0부터). 맞는 숨은 줄이 있으면 빈 목록
 */
export function clashOf(places, digits, clues) {
  if (candidatesOf(places, digits, clues).length > 0) return [];
  let keep = clues.map((_, at) => at);
  for (const at of clues.map((__, index) => index)) {
    const rest = keep.filter((index) => index !== at);
    if (candidatesOf(places, digits, rest.map((index) => clues[index])).length === 0) keep = rest;
  }
  return keep;
}

/** 자리마다, 그 자리에 숫자 d가 오는 숨은 줄이 하나라도 남았는가(그림의 "자리마다 될 수 있는 숫자") */
export function openDigits(places, digits, clues) {
  const alive = candidatesOf(places, digits, clues);
  return Array.from({ length: places }, (_, at) => [...digits].filter((digit) => alive.some((row) => row[at] === digit)).join(''));
}

/** 0자리가 맞는 줄들이 자리마다 지우는 숫자(그 자리에 올 수 없다) */
export function zeroCrossed(places, clues) {
  return Array.from({ length: places }, (_, at) => [...new Set(clues.filter((clue) => clue.count === 0).map((clue) => clue.guess[at]))].sort().join(''));
}

// ---- 물어 가며 맞히기 ----

/** 숨은 줄들을 물을 줄과 맞는 자리 수로 묶는다: 자리 수(0부터 places까지)마다 그 대답이면 남는 숨은 줄들 */
export function groupsOf(alive, guess) {
  const groups = Array.from({ length: guess.length + 1 }, () => []);
  for (const row of alive) groups[matchCount(row, guess)].push(row);
  return groups;
}

/** 물을 줄 하나로 가장 많이 남을 수 있는 숨은 줄의 수 */
export const worstOf = (alive, guess) => Math.max(...groupsOf(alive, guess).map((group) => group.length));

/** 선생님의 대답: 남는 숨은 줄이 가장 많은 대답(같으면 판의 시드와 몇 번째 물음인지로 고른다. 같은 물음에는 늘 같은 대답이다) */
export function answerFor(alive, guess, tie, step) {
  const groups = groupsOf(alive, guess);
  const most = Math.max(...groups.map((group) => group.length));
  const top = groups.map((group, count) => (group.length === most ? count : -1)).filter((count) => count >= 0);
  if (top.length === 1) return top[0];
  return top[Math.floor(createRng(seedFrom('guess3-tie', tie, step, guess))() * top.length)];
}

/** 판의 처음 적힌 줄과 맞는 숨은 줄들 */
export const startAlive = (board) => candidatesOf(board.places, board.digits, board.clues);

/**
 * 물어 본 것을 처음부터 따라간다. 물은 줄이 맞지 않거나 대답이 선생님의 대답과 다르면 ok가 거짓이다.
 * @param {object} board 'ask' 판
 * @param {{guess: string, count: number}[]} asked 물은 줄과 들은 대답
 * @returns {{ ok: boolean, alive: string[], lefts: number[] }}
 */
export function replayAsks(board, asked) {
  let alive = startAlive(board);
  const lefts = [];
  if (!Array.isArray(asked) || asked.length > MAX_ASKS) return { ok: false, alive, lefts };
  for (let step = 0; step < asked.length; step++) {
    const entry = asked[step];
    if (!entry || !rowOk(entry.guess, board.places, board.digits) || alive.length < 2) return { ok: false, alive, lefts };
    if (!offersFor(board, alive, step, asked.slice(0, step)).includes(entry.guess)) return { ok: false, alive, lefts };
    const count = answerFor(alive, entry.guess, board.tie, step);
    if (entry.count !== count) return { ok: false, alive, lefts };
    alive = alive.filter((row) => matchCount(row, entry.guess) === count);
    lefts.push(alive.length);
  }
  return { ok: true, alive, lefts };
}

/** 시드로 섞는다(같은 시드는 늘 같은 차례) */
function shuffled(list, seed) {
  const rng = createRng(seed);
  const copy = list.slice();
  for (let at = copy.length - 1; at > 0; at--) {
    const other = Math.floor(rng() * (at + 1));
    [copy[at], copy[other]] = [copy[other], copy[at]];
  }
  return copy;
}

/**
 * 물을 줄 셋을 내놓는다: 가장 많이 남을 수가 가장 적은 줄 하나, 가장 많은 줄 하나(아무것도 가르지 못하는 줄이 있으면 그것), 그 사이의 줄 하나.
 * 이미 적혔거나 물은 줄은 내놓지 않는다. 차례는 시드로 섞는다(가장 좋은 줄이 늘 같은 자리에 있지 않게).
 * @returns {string[]} 남은 숨은 줄이 하나 이하면 빈 목록
 */
export function offersFor(board, alive, step, asked = []) {
  if (alive.length < 2) return [];
  const used = new Set([...board.clues.map((clue) => clue.guess), ...asked.map((entry) => entry.guess)]);
  const order = shuffled(allRows(board.places, board.digits).filter((row) => !used.has(row)), seedFrom('guess3-offer', board.tie, step, alive.length));
  const scored = order.map((guess) => ({ guess, worst: worstOf(alive, guess) }));
  const least = Math.min(...scored.map((item) => item.worst));
  const most = Math.max(...scored.map((item) => item.worst));
  const best = scored.find((item) => item.worst === least);
  const poor = scored.find((item) => item.worst === most && item.guess !== best.guess);
  const middle = scored.find((item) => item.worst > least && item.worst < most) ?? scored.find((item) => item !== best && item !== poor);
  const picked = [best, poor, middle].filter(Boolean).map((item) => item.guess);
  return shuffled([...new Set(picked)], seedFrom('guess3-offer-order', board.tie, step)).slice(0, OFFER_COUNT);
}

/** 내놓은 줄 가운데 가장 많이 남을 수가 가장 적은 줄을 차례로 물어 갈 때(풀이에 보인다) */
export function bestAsks(board) {
  let alive = startAlive(board);
  const steps = [];
  while (alive.length > 1 && steps.length < MAX_ASKS) {
    const offers = offersFor(board, alive, steps.length, steps);
    const guess = offers.reduce((best, item) => (worstOf(alive, item) < worstOf(alive, best) ? item : best));
    const count = answerFor(alive, guess, board.tie, steps.length);
    alive = alive.filter((row) => matchCount(row, guess) === count);
    steps.push({ guess, count, left: alive.length });
  }
  return { steps, alive };
}

// ---- 풀이 ----

/**
 * 판의 풀이.
 *   count     처음 적힌 줄과 모두 맞는 숨은 줄의 수
 *   answer    그 수가 하나면 그 줄, 아니면 null
 *   possible  맞는 숨은 줄이 있는가
 *   start     처음 숨은 줄의 가짓수, trail 줄마다 남는 수
 */
export function solve(board) {
  const { places, digits, clues } = board;
  const alive = candidatesOf(places, digits, clues);
  const { start, counts } = trailOf(places, digits, clues);
  return { possible: alive.length > 0, count: alive.length, answer: alive.length === 1 ? alive[0] : null, start, trail: counts };
}
