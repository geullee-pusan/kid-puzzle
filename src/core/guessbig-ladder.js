// 어림 수수께끼의 사다리(단계)와 판 내기, 실험의 사실, 직접 만들기의 수수께끼와 선생님의 말, 더 작은 판. 순수 함수만 둔다.
// (단계, 판 번호) → 판. 같은 번호는 늘 같은 판이다. 한 판은 수수께끼 둘이고, 수와 고를 것의 자리는 시드 난수로 고른다.
// 답은 src/core/guessbig.js가 정확히 셈해 정하고, 테스트가 다른 방법(한 번씩 두 배 하기, 좌표로 둘레 재기, 빼기로 나누기)으로 다시 따진다.
//
//   1단계 울타리 옮기기(기본): 작은 밭(한 변 10미터나 100미터) 다음에 아주 큰 밭(1만 미터나 100만 미터). 옮기는 거리는 같다
//   2단계 반으로 접기(기본): 조금 접기(5, 9, 14번) 다음에 많이 접기(20, 27, 32, 42번). 고를 것은 셋이고 서로 멀다
//   3단계 백만 초(응용): 짧은 시간(100초~1000만 초) 다음에 긴 시간(1억 초~1조 초). 고를 것은 이웃한 넷
//   4단계 두 배씩 늘면(응용): 칸마다 두 배(몇째 줄에서 처음 넘을까, 그 칸에는 몇 알쯤) 다음에 날마다 두 배(반이나 반의 반이 덮인 날)
//   5단계 섞어서(도전): 다섯 종류 가운데 서로 다른 둘, 큰 수와 이웃한 고를 것 넷
import {
  CELLS,
  FIELDS,
  LANDMARKS,
  MAX_FOLDS,
  OVERS,
  POWERS,
  answerOf,
  askedStep,
  cellsOf,
  checkBoard,
  checkItem,
  choicesFor,
  fenceAt,
  foldClear,
  grainsOf,
  groupOf,
  passedOf,
  rowOf,
  sheetsOf,
  thicknessOf,
  timeLadder,
} from './guessbig.js';
import { createRng, randInt, seedFrom } from './rng.js';

/**
 * 사다리.
 *   tag   'basic'(기본) | 'applied'(응용) | 'challenge'(도전). 난이도를 알려 주는 표시일 뿐이다
 *   mode  'fence' | 'fold' | 'time' | 'twice' | 'mix' | 'make'. 판의 갈래(board.kind)와 같다
 */
export const LADDER = [
  { level: 1, tag: 'basic', mode: 'fence' },
  { level: 2, tag: 'basic', mode: 'fold' },
  { level: 3, tag: 'applied', mode: 'time' },
  { level: 4, tag: 'applied', mode: 'twice' },
  { level: 5, tag: 'challenge', mode: 'mix' },
  { level: 6, tag: 'challenge', mode: 'make' },
];
export const TOP_LEVEL = 5;
export const MAKE_LEVEL = 6;

/** 사다리에 쓰는 수. 모두 가장 가까운 것과 1.6배 안쪽(접기)이거나 칸의 경계에서 1.5배 넘게 떨어진 수다(테스트가 본다) */
export const SMALL_SIDES = [10, 100];
export const HUGE_SIDES = [10000, 1000000];
export const FOLD_SMALL = [5, 9, 14];
export const FOLD_BIG = [20, 27, 32, 42];
export const FOLD_HARD = [27, 32, 42, 50, 51];
export const LADDER_FOLDS = [4, 5, 9, 14, 20, 27, 32, 42, 50, 51];
export const TIME_SHORT = [2, 3, 4, 6, 7];
export const TIME_LONG = [8, 9, 10, 11, 12];
/** 칸의 수가 만, 억, 조, 경의 경계에서 두 배 넘게 떨어진 칸 */
export const LADDER_CELLS = [8, 10, 12, 20, 24, 32, 36, 48, 52, 60, 64];
export const HARD_CELLS = [36, 48, 52, 60, 64];
export const LILY_LIST = [6, 8, 10, 12, 16, 20, 24, 30, 40, 50, 60];
export const LILY_EASY = [10, 12, 16, 20, 24, 30];
export const LILY_HARD = [30, 40, 50, 60];

/** 1단계 첫 판: 한 변 10미터인 밭과 100만 미터인 밭, 1미터씩 */
export const FIRST = ['fence 10 1', 'fence 1000000 1'];

export function rungOf(level) {
  const rung = LADDER.find((item) => item.level === level);
  if (!rung) throw new Error(`없는 단계예요: ${level}`);
  return rung;
}

const pickOf = (rng, list) => list[randInt(rng, 0, list.length - 1)];

/** 수수께끼 하나(값과 고를 것) */
function itemOf(raw, spread, pos) {
  const item = { ...raw, options: choicesFor(raw, spread, pos) };
  const problem = checkItem(item);
  if (problem) throw new Error(`쓸 수 없는 수수께끼예요: ${JSON.stringify(raw)} ${problem}`);
  return item;
}

/** 종류마다 어려운 값(5단계) */
function hardRaw(kind, rng) {
  if (kind === 'fence') return { kind, side: pickOf(rng, HUGE_SIDES), move: randInt(rng, 2, 3) };
  if (kind === 'fold') return { kind, folds: pickOf(rng, FOLD_HARD) };
  if (kind === 'time') return { kind, power: pickOf(rng, TIME_LONG), story: 'count' };
  if (kind === 'grain') return randInt(rng, 0, 1) === 0 ? { kind, ask: 'cell', cell: pickOf(rng, HARD_CELLS) } : { kind, ask: 'row', over: randInt(rng, 3, 4) };
  return { kind, days: pickOf(rng, LILY_HARD), ask: 'quarter' };
}

/** 단계의 수수께끼 둘 */
function itemsFor(level, seed) {
  const rng = createRng(seedFrom('guessbig', level, seed));
  if (level === 1) {
    if (seed === 1) return FIRST.map((text) => readRaw(text)).map((raw) => itemOf(raw, 'wide', 0));
    const move = randInt(rng, 1, 2);
    return [{ kind: 'fence', side: pickOf(rng, SMALL_SIDES), move }, { kind: 'fence', side: pickOf(rng, HUGE_SIDES), move }].map((raw) => itemOf(raw, 'wide', 0));
  }
  if (level === 2) {
    const first = seed === 1 ? 9 : pickOf(rng, FOLD_SMALL);
    const second = seed === 1 ? 42 : pickOf(rng, FOLD_BIG);
    return [first, second].map((folds) => itemOf({ kind: 'fold', folds }, 'wide', 0));
  }
  if (level === 3) {
    const short = seed === 1 ? { power: 6, story: 'sec' } : { power: pickOf(rng, TIME_SHORT), story: pickOf(rng, ['sec', 'count']) };
    const long = seed === 1 ? { power: 9, story: 'sec' } : { power: pickOf(rng, TIME_LONG), story: pickOf(rng, ['sec', 'count']) };
    return [short, long].map((raw) => itemOf({ kind: 'time', ...raw }, 'close', randInt(rng, 0, 3)));
  }
  if (level === 4) {
    const grain = seed === 1 ? { kind: 'grain', ask: 'row', over: 2 } : randInt(rng, 0, 1) === 0 ? { kind: 'grain', ask: 'row', over: pickOf(rng, OVERS) } : { kind: 'grain', ask: 'cell', cell: pickOf(rng, LADDER_CELLS) };
    const lily = seed === 1 ? { kind: 'lily', days: 30, ask: 'half' } : { kind: 'lily', days: pickOf(rng, LILY_EASY), ask: pickOf(rng, ['half', 'quarter']) };
    return [itemOf(grain, 'close', randInt(rng, 0, 3)), itemOf(lily, 'close', 0)];
  }
  // 5단계: 서로 다른 두 종류
  const kinds = ['fence', 'fold', 'time', 'grain', 'lily'];
  const a = randInt(rng, 0, kinds.length - 1);
  let b = randInt(rng, 0, kinds.length - 2);
  if (b >= a) b += 1;
  return [kinds[a], kinds[b]].map((kind) => itemOf(hardRaw(kind, rng), 'close', randInt(rng, 1, 2)));
}

/** 글로 적은 수수께끼의 값(고를 것 없이) */
function readRaw(text) {
  const [kind, a, b] = text.split(' ');
  if (kind === 'fence') return { kind, side: Number(a), move: Number(b) };
  if (kind === 'fold') return { kind, folds: Number(a) };
  if (kind === 'time') return { kind, power: Number(a), story: b };
  if (kind === 'grain') return a === 'cell' ? { kind, ask: 'cell', cell: Number(b) } : { kind, ask: 'row', over: Number(b) };
  return { kind: 'lily', days: Number(a), ask: b };
}

/**
 * 판 하나를 낸다.
 * @param {number} level 1~5
 * @param {number} seed 판 번호(1부터)
 * @param {{small?: boolean}} options small: 맨 아래 단계에서 수수께끼가 하나뿐인 판(작은 밭)을 낸다(수준 맞추기에서 쓴다)
 */
export function generateBoard(level, seed, { small = false } = {}) {
  const rung = rungOf(level);
  if (rung.mode === 'make') throw new Error('직접 만들기 단계는 판을 내지 않아요');
  if (!Number.isInteger(seed) || seed < 1) throw new Error(`판 번호는 1부터예요: ${seed}`);
  const shrink = small && level === LADDER[0].level;
  const items = itemsFor(level, shrink ? 1 : seed);
  const board = { kind: rung.mode, items: shrink ? items.slice(0, 1) : items };
  if (checkBoard(board) !== null) throw new Error(`쓸 수 없는 판이에요: ${level}단계 ${seed}번`);
  return { level, seed, small: shrink, board };
}

/** 다음 판 번호. 방금 한 판과 같은 판은 건너뛴다 */
export function nextSeed(level, seed) {
  const rung = rungOf(level);
  if (rung.mode === 'make') return seed + 1;
  const key = (at) => JSON.stringify(generateBoard(level, at).board);
  const before = key(seed);
  let next = seed + 1;
  while (key(next) === before && next < seed + 20) next += 1;
  return next;
}

// ---- 실험의 사실: 그 단계에서 판에 적고 선생님이 말하는 것 ----

/**
 * 실험의 그 단계에서 보이는 사실들. 대본의 facts의 열쇠와 채울 값.
 *   values: 그대로 넣는 수, big: 네 자리씩 끊어 읽을 큰 수, words: 대본의 다른 표에서 찾을 낱말([표, 열쇠])
 * @returns {Array<{key: string, values?: object, big?: object, words?: object}>}
 */
export function factsAt(item, step) {
  if (item.kind === 'fence') {
    const side = FIELDS[step];
    const fence = fenceAt(side, item.move);
    return [
      { key: 'fence-before', big: { no: fence.side, face: fence.before } },
      { key: 'fence-after', values: { n: item.move }, big: { face: fence.after } },
      { key: 'fence-extra', big: { face: fence.extra } },
    ];
  }
  if (item.kind === 'fold') {
    const facts = [];
    if (step === 0) facts.push({ key: 'fold-none' });
    else facts.push({ key: 'fold-sheets', values: { n: step }, big: { face: sheetsOf(step) } });
    const thick = thicknessOf(step);
    if (thick.unit === 'under') facts.push({ key: 'fold-thin' });
    else facts.push({ key: 'fold-thick', words: { no: ['units', thick.unit] }, big: { face: thick.value } });
    const passed = passedOf(step);
    if (passed.length === 0) facts.push({ key: 'fold-below', words: { face: ['marks', LANDMARKS[0]] } });
    else if (passed.length === LANDMARKS.length) facts.push({ key: 'fold-above', words: { face: ['marks', LANDMARKS.at(-1)] } });
    else facts.push({ key: 'fold-between', words: { no: ['marks', passed.at(-1)], face: ['marks', LANDMARKS[passed.length]] } });
    return facts;
  }
  if (item.kind === 'time') {
    const ladder = timeLadder(item.power);
    const facts = [{ key: `time-${item.story}`, words: { face: ['powers', String(item.power)] } }];
    for (let at = 1; at <= step; at++) {
      const { unit, value, exact } = ladder[at];
      if (value === 0n) facts.push({ key: `time-none-${unit}` });
      else facts.push({ key: `time-${unit}${exact ? '-exact' : ''}`, big: { face: value } });
    }
    return facts;
  }
  if (item.kind === 'grain') {
    const value = grainsOf(step);
    const facts = [{ key: 'grain-cell', values: { n: step }, big: { face: value }, words: { no: ['rows', String(rowOf(step))] } }];
    const group = groupOf(value);
    if (group !== 'under' && step > 1 && groupOf(grainsOf(step - 1)) !== group) facts.push({ key: 'grain-first', words: { face: ['groupNames', group] } });
    return facts;
  }
  const cells = cellsOf(item.days, step);
  const facts = [];
  if (step === item.days) facts.push({ key: 'lily-full', values: { n: step } });
  else if (cells === 0n) facts.push({ key: 'lily-tiny', values: { n: step } });
  else facts.push({ key: 'lily-cells', values: { n: step, k: Number(cells) } });
  if (step < item.days && cells * 2n === 64n) facts.push({ key: 'lily-half' });
  if (step < item.days && cells * 4n === 64n) facts.push({ key: 'lily-quarter' });
  return facts;
}

// ---- 직접 만들기: 수수께끼의 종류와 수를 고른다 ----

/** 고를 수 있는 종류와 수의 범위(처음 값은 MAKE_FIRST). 울타리의 수는 밭의 차례(0~4), 접기는 횟수, 시간은 10을 곱한 횟수, 쌀알은 칸, 연잎은 다 덮이는 날 */
export const MAKE_KINDS = ['fence', 'fold', 'time', 'grain', 'lily'];
export const MAKE_RANGES = { fence: [0, FIELDS.length - 1], fold: [1, MAX_FOLDS], time: [POWERS[0], POWERS.at(-1)], grain: [1, CELLS], lily: [6, 60] };
export const MAKE_FIRST = { kind: 'fold', n: 42 };

/** 고른 종류와 수의 수수께끼 값(고를 것 없이). 범위 밖이면 null */
export function madeRaw({ kind, n }) {
  if (!MAKE_KINDS.includes(kind)) return null;
  const [low, high] = MAKE_RANGES[kind];
  if (!Number.isInteger(n) || n < low || n > high) return null;
  if (kind === 'fence') return { kind, side: FIELDS[n], move: 1 };
  if (kind === 'fold') return { kind, folds: n };
  if (kind === 'time') return { kind, power: n, story: 'sec' };
  if (kind === 'grain') return { kind, ask: 'cell', cell: n };
  return { kind, days: n, ask: 'half' };
}

/** 직접 만든 판: 수수께끼 하나(고를 것은 이웃한 넷). 맞혀 볼 수 없는 수(가장 가까운 높이와 두 배 넘게 떨어진 접기)는 null */
export function madeBoard(draft) {
  const raw = madeRaw(draft);
  if (!raw) return null;
  if (raw.kind === 'fold' && !foldClear(raw.folds)) return null;
  const item = { ...raw, options: choicesFor(raw, 'close', 1) };
  if (checkItem(item) !== null) return null;
  return { kind: 'made', items: [item] };
}

/**
 * 직접 만든 수수께끼에 선생님이 하는 말. 화면(src/formats/guessbig.js)과 테스트가 같은 함수를 부른다.
 * 선생님은 물은 것이 보이는 단계까지 실험하고 그 사실들을 말한다. 맞혀 볼 수 있는 수수께끼면 답(고를 것)도 말한다.
 *   접기는 가장 가까운 높이와 두 배 넘게 떨어지면 답을 말하지 않고 사이에 있다는 사실만 말한다(어느 쪽이 가까운지 셈하는 방법에 따라 달라질 수 있어서).
 * @returns {{item: object, step: number, answer: *, parts: Array<object>}} answer는 맞혀 볼 수 없으면 null
 */
export function madeAnswer(draft) {
  const raw = madeRaw(draft);
  if (!raw) return null;
  const step = askedStep(raw);
  const clear = raw.kind !== 'fold' || foldClear(raw.folds);
  const answer = clear ? answerOf(raw) : null;
  const parts = factsAt(raw, step);
  if (answer !== null) parts.push({ key: 'made-answer', choice: answer });
  else parts.push({ key: 'made-unclear' });
  return { item: raw, step, answer, parts };
}

// ---- 더 작은 판 ----

/** 수수께끼 하나의 더 작은 꼴들(먼저 낼 것부터): 같은 종류에서 수가 작은 것 */
export function smallerItems(item) {
  const out = [];
  const push = (raw) => {
    if (out.length < 2) out.push(raw);
  };
  if (item.kind === 'fence') {
    const at = FIELDS.indexOf(item.side);
    for (let i = at - 1; i >= 0; i--) push({ kind: 'fence', side: FIELDS[i], move: item.move });
    if (out.length === 0 && item.move > 1) push({ kind: 'fence', side: item.side, move: item.move - 1 });
  } else if (item.kind === 'fold') {
    const top = LANDMARKS.indexOf(answerOf(item));
    for (const folds of LADDER_FOLDS.slice().reverse()) if (folds < item.folds && LANDMARKS.indexOf(answerOf({ kind: 'fold', folds })) < top) push({ kind: 'fold', folds });
  } else if (item.kind === 'time') {
    for (const power of [...TIME_SHORT, ...TIME_LONG].reverse()) if (power < item.power) push({ kind: 'time', power, story: item.story });
  } else if (item.kind === 'grain') {
    if (item.ask === 'row') {
      for (let over = item.over - 1; over >= 1; over--) push({ kind: 'grain', ask: 'row', over });
    } else {
      for (const cell of LADDER_CELLS.slice().reverse()) if (cell < item.cell) push({ kind: 'grain', ask: 'cell', cell });
    }
  } else {
    for (const days of LILY_LIST.slice().reverse()) if (days < item.days) push({ kind: 'lily', days, ask: item.ask });
  }
  return out;
}

/**
 * 더 작은 판들: 지금 푸는 수수께끼(at번째)를 수를 줄여 하나만 낸다. 고를 것은 서로 먼 셋(연잎은 그 꼴).
 * 판의 갈래는 원래 판과 같다(힌트와 말이 같다). 더 줄일 수 없는 수수께끼(한 변 10미터에 1미터, 처음 칸 등)에는 없다.
 */
export function smallBoards(board, at = 0) {
  const item = board.items[Math.min(Math.max(0, at), board.items.length - 1)];
  const out = [];
  for (const raw of smallerItems(item)) {
    const small = { ...raw, options: choicesFor(raw, 'wide', 0) };
    const made = { kind: board.kind, items: [small] };
    if (checkBoard(made) === null && !out.some((other) => JSON.stringify(other) === JSON.stringify(made))) out.push(made);
  }
  return out;
}

