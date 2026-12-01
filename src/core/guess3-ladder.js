// 세 자리 맞히기의 사다리(단계)와 판 내기, 더 작은 판. 순수 함수만 둔다.
// (단계, 판 번호) → 판. 같은 번호는 늘 같은 판이다. 풀이 프로그램으로 확인한 판만 내보낸다.
// 적힌 줄만 보고 맞히는 판은 늘 숨은 줄이 하나뿐이고, 적힌 줄은 모두 꼭 필요하다(어느 한 줄을 빼도 숨은 줄이 둘 이상 남는다).
// 판을 만드는 법: 숨은 줄 하나를 시드로 고르고, 남는 숨은 줄을 줄이는 추측 줄을 하나씩 더해 숨은 줄이 하나가 되면,
// 시드로 섞은 차례대로 줄을 하나씩 빼 보아 빼도 하나뿐이면 뺀다. 남은 줄의 수와 단계의 조건이 맞으면 낸다.
import { allRows, boardKey, candidatesOf, checkBoard, matchCount, sameBoard, uselessClues } from './guess3.js';
import { createRng, randInt, seedFrom } from './rng.js';

/**
 * 사다리.
 *   tag    'basic'(기본) | 'applied'(응용) | 'challenge'(도전). 난이도를 알려 주는 표시일 뿐이다
 *   mode   'zero'(0자리가 맞는 줄이 있는 판) | 'pair'(0자리 줄이 없는 판: 두 줄을 견줘야 한다) | 'wide'(숫자 0~9)
 *          | 'ask'(물을 줄을 골라 물어 가며 맞히기) | 'four'(네 자리) | 'make'(직접 만든다)
 */
export const LADDER = [
  { level: 1, tag: 'basic', mode: 'zero' },
  { level: 2, tag: 'basic', mode: 'pair' },
  { level: 3, tag: 'applied', mode: 'wide' },
  { level: 4, tag: 'applied', mode: 'ask' },
  { level: 5, tag: 'challenge', mode: 'four' },
  { level: 6, tag: 'challenge', mode: 'make' },
];

/** 판을 내는 맨 위 단계(그 위는 직접 만들기) */
export const TOP_LEVEL = 5;
export const MAKE_LEVEL = 6;

/** 직접 만들기: 고를 수 있는 판의 꼴(자리 수와 숫자)과 적을 수 있는 줄의 수 */
export const MAKE_SHAPES = [
  { places: 2, digits: '1234' },
  { places: 3, digits: '1234' },
  { places: 3, digits: '123456' },
  { places: 3, digits: '0123456789' },
  { places: 4, digits: '123456' },
];
export const MAKE_FIRST = 1;
export const MAKE_MAX_ROWS = 8;

/**
 * 단계마다의 판의 꼴.
 *   places, digits  자리 수와 숫자
 *   clues           적힌 줄의 수 [가장 적게, 가장 많게]
 *   zero            'need'(0자리 줄이 하나 이상, 0자리가 아닌 줄도 하나 이상) | 'none'(0자리 줄이 없다) | 'any'
 */
export const SPECS = {
  zero: { places: 3, digits: '1234', clues: [3, 4], zero: 'need' },
  pair: { places: 3, digits: '1234', clues: [3, 5], zero: 'none' },
  wide: { places: 3, digits: '0123456789', clues: [4, 5], zero: 'any' },
  four: { places: 4, digits: '123456', clues: [5, 6], zero: 'any' },
};
/** 물어 가며 맞히기: 처음 적힌 줄 하나로 남는 숨은 줄의 수의 범위 */
export const ASK_SPEC = { places: 3, digits: '1234', left: [6, 16] };
/** 수준 맞추기의 작은 판(맨 아래 단계): 두 자리, 숫자 1~4 */
export const SMALL_SPEC = { places: 2, digits: '1234', clues: [2, 3], zero: 'need' };

/** 한 판을 고르려고 다시 뽑아 보는 횟수의 위 끝(실제로는 넘지 않는다. 테스트로 확인한다) */
const MAX_TRIES = 400;

export function rungOf(level) {
  const rung = LADDER.find((item) => item.level === level);
  if (!rung) throw new Error(`없는 단계예요: ${level}`);
  return rung;
}

/** 시드로 섞는다 */
function shuffle(rng, list) {
  const copy = list.slice();
  for (let at = copy.length - 1; at > 0; at--) {
    const other = randInt(rng, 0, at);
    [copy[at], copy[other]] = [copy[other], copy[at]];
  }
  return copy;
}

/** 적힌 줄들이 단계의 조건에 맞는가 */
function specOk(spec, clues, extra) {
  if (clues.length < spec.clues[0] || clues.length > spec.clues[1]) return false;
  const zeros = clues.filter((clue) => clue.count === 0).length;
  if (spec.zero === 'need' && (zeros === 0 || zeros === clues.length)) return false;
  if (spec.zero === 'none' && zeros > 0) return false;
  if (new Set(clues.map((clue) => clue.guess)).size !== clues.length) return false;
  return extra ? extra(clues) : true;
}

/**
 * 숨은 줄이 하나뿐이고 모든 줄이 꼭 필요한 표를 만든다.
 * @returns {{ answer: string, clues: {guess: string, count: number}[] }}
 */
export function makeTable(rng, spec, extra = null) {
  const { places, digits } = spec;
  const rows = allRows(places, digits);
  for (let attempt = 0; attempt < MAX_TRIES; attempt++) {
    const answer = rows[randInt(rng, 0, rows.length - 1)];
    const clues = [];
    let alive = rows;
    let picks = 0;
    while (alive.length > 1 && clues.length < spec.clues[1] + 4 && picks < 400) {
      picks += 1;
      const guess = rows[randInt(rng, 0, rows.length - 1)];
      const count = matchCount(guess, answer);
      // 숨은 줄 그 자체(모든 자리가 맞는 줄)는 적지 않는다
      if (count === places || (spec.zero === 'none' && count === 0)) continue;
      const next = alive.filter((row) => matchCount(row, guess) === count);
      if (next.length === alive.length) continue;
      clues.push({ guess, count });
      alive = next;
    }
    if (alive.length !== 1) continue;
    // 빼도 하나뿐인 줄은 뺀다(시드로 섞은 차례로). 0자리 줄이 꼭 있어야 하는 판은 마지막 0자리 줄을 남긴다
    let kept = clues;
    for (const clue of shuffle(rng, clues)) {
      const rest = kept.filter((item) => item !== clue);
      const lastZero = spec.zero === 'need' && clue.count === 0 && rest.every((item) => item.count !== 0);
      if (!lastZero && candidatesOf(places, digits, rest).length === 1) kept = rest;
    }
    if (uselessClues(places, digits, kept).length > 0) continue;
    if (!specOk(spec, kept, extra)) continue;
    return { answer, clues: kept.map((clue) => ({ guess: clue.guess, count: clue.count })) };
  }
  throw new Error('판을 만들지 못했어요');
}

/** 첫 판(판 번호 1)의 조건: 0자리 판은 0자리 줄이 둘(자리마다 숫자가 둘씩 남는다), 다른 판은 줄이 가장 적은 판 */
const FIRST_EXTRA = {
  zero: (clues) => clues.filter((clue) => clue.count === 0).length === 2,
  pair: (clues) => clues.length === 3,
  wide: (clues) => clues.length === 4,
  four: (clues) => clues.length === 5,
};

/** 판의 시드(대답이 갈리지 않을 때 쓴다) */
const tieOf = (...parts) => seedFrom('guess3-tie-seed', ...parts) % 100000;

/** 물어 가며 맞히기의 판: 처음 적힌 줄 하나로 숨은 줄이 6~16개 남는다(첫 판은 9개) */
function askBoard(rng, tie, first) {
  const { places, digits, left } = ASK_SPEC;
  const rows = allRows(places, digits);
  for (let attempt = 0; attempt < MAX_TRIES; attempt++) {
    const guess = rows[randInt(rng, 0, rows.length - 1)];
    const count = randInt(rng, 0, places - 1);
    const n = candidatesOf(places, digits, [{ guess, count }]).length;
    if (first ? n === 9 : n >= left[0] && n <= left[1]) return { kind: 'ask', places, digits, clues: [{ guess, count }], tie };
    // 한 줄로 범위에 들지 않으면 줄 둘로 만든다
    const second = rows[randInt(rng, 0, rows.length - 1)];
    const two = [{ guess, count }, { guess: second, count: randInt(rng, 0, places - 1) }];
    const m = candidatesOf(places, digits, two).length;
    if (!first && second !== guess && m >= left[0] && m <= left[1]) return { kind: 'ask', places, digits, clues: two, tie };
  }
  throw new Error('판을 만들지 못했어요');
}

/** 적힌 줄만 보고 맞히는 판 */
const tableBoard = (spec, rng, tie, extra) => {
  const { clues } = makeTable(rng, spec, extra);
  return { kind: 'table', places: spec.places, digits: spec.digits, clues, tie };
};

/** 그 단계의 판 번호로 만드는 판 */
function boardAt(rung, seed, small = false) {
  const tie = tieOf(rung.level, seed, small ? 'small' : '');
  const rng = createRng(seedFrom('guess3', rung.level, seed, small ? 'small' : ''));
  if (small) return tableBoard(SMALL_SPEC, rng, tie, null);
  if (rung.mode === 'ask') return askBoard(rng, tie, seed === 1);
  return tableBoard(SPECS[rung.mode], rng, tie, seed === 1 ? FIRST_EXTRA[rung.mode] : null);
}

/**
 * 판 하나를 낸다.
 * @param {number} level 1~5
 * @param {number} seed 판 번호(1부터)
 * @param {{small?: boolean}} options small: 맨 아래 단계에서 작은 판(두 자리, 숫자 1~4)을 낸다(수준 맞추기에서 쓴다)
 * @returns {{level: number, seed: number, small: boolean, board: object}}
 */
export function generateBoard(level, seed, { small = false } = {}) {
  const rung = rungOf(level);
  if (rung.mode === 'make') throw new Error('직접 만들기 단계는 판을 내지 않아요');
  if (!Number.isInteger(seed) || seed < 1) throw new Error(`판 번호는 1부터예요: ${seed}`);
  const shrink = small && level === LADDER[0].level;
  const board = boardAt(rung, seed, shrink);
  if (checkBoard(board) !== null) throw new Error(`규격에 맞지 않는 판이에요: ${checkBoard(board)}`);
  return { level, seed, small: shrink, board };
}

/** 다음 판 번호. 방금 한 판과 같은 판이 나오는 번호는 건너뛴다 */
export function nextSeed(level, seed, { small = false } = {}) {
  const rung = rungOf(level);
  if (rung.mode === 'make') return seed + 1;
  const shrink = small && level === LADDER[0].level;
  const before = boardAt(rung, seed, shrink);
  let next = seed + 1;
  while (sameBoard(boardAt(rung, next, shrink), before)) next += 1;
  return next;
}

/** 직접 만든 판(적힌 줄만 보고 맞히는 판). 시드는 줄로 정한다 */
export const madeBoard = (places, digits, clues) => ({ kind: 'table', places, digits, clues: clues.map((clue) => ({ guess: clue.guess, count: clue.count })), tie: seedFrom('guess3-made', places, digits, clues.map((clue) => `${clue.guess}=${clue.count}`).join(',')) % 100000 });

// ---- 더 작은 판 ----

/** 자리나 숫자가 하나 적은 판의 꼴: 네 자리는 세 자리(숫자 1~4), 숫자가 넷보다 많은 세 자리는 숫자 1~4, 숫자 1~4의 세 자리는 두 자리. 두 자리는 없다 */
export function smallerShape(places, digits) {
  if (places >= 4) return { places: 3, digits: '1234' };
  if (places === 3 && digits.length > 4) return { places: 3, digits: '1234' };
  if (places === 3) return { places: 2, digits: '1234' };
  return null;
}

/**
 * 더 작은 판들. 모두 되는 판이라 yes에만 넣는다. 같은 판에는 늘 같은 판들이 나온다.
 *   적힌 줄만 보고 맞히는 판: 자리나 숫자가 적은 같은 종류의 판 둘(0자리 줄이 없는 판에서 왔으면 0자리 줄이 없는 판)
 *   물어 가며 맞히기: 두 자리 숫자 1~4의 물어 가며 맞히기 판 둘(처음 줄 하나로 3~6개가 남는다)
 * @param {object} origin { mode, board }
 * @returns {{ yes: object[], no: object[] }}
 */
export function smallBoards(origin) {
  const { board, mode } = origin;
  const empty = { yes: [], no: [] };
  if (!board || checkBoard(board) !== null) return empty;
  const shape = smallerShape(board.places, board.digits);
  if (!shape) return empty;
  const rng = createRng(seedFrom('guess3-small', boardKey(board), board.tie));
  const yes = [];
  for (let at = 0; at < 2; at++) {
    const tie = seedFrom('guess3-small-tie', boardKey(board), at) % 100000;
    if (board.kind === 'ask') {
      const rows = allRows(shape.places, shape.digits);
      for (let attempt = 0; attempt < MAX_TRIES; attempt++) {
        const guess = rows[randInt(rng, 0, rows.length - 1)];
        const count = randInt(rng, 0, shape.places - 1);
        const n = candidatesOf(shape.places, shape.digits, [{ guess, count }]).length;
        if (n >= 3 && n <= 6 && !yes.some((item) => item.clues[0].guess === guess && item.clues[0].count === count)) {
          yes.push({ kind: 'ask', ...shape, clues: [{ guess, count }], tie });
          break;
        }
      }
      continue;
    }
    const zero = mode === 'pair' ? 'none' : 'any';
    const most = shape.places === 2 ? 3 : 4;
    yes.push(tableBoard({ ...shape, clues: [2, most], zero }, rng, tie, (clues) => !yes.some((item) => item.clues.map((clue) => clue.guess).join() === clues.map((clue) => clue.guess).join())));
  }
  return { yes, no: [] };
}

/** 판의 풀이(틀과 더 작은 판이 쓴다): 숨은 줄이 하나뿐인가 */
export function solveOnce(board) {
  const alive = candidatesOf(board.places, board.digits, board.clues);
  return { possible: alive.length > 0, count: alive.length, answer: alive.length === 1 ? alive[0] : null };
}
