// 별까지 몇 년의 사다리(단계)와 판 내기, 더 작은 판. 순수 함수만 둔다.
// (단계, 판 번호) → 판. 같은 번호는 늘 같은 판이다. 단계마다 정해 둔 판을 차례로 돈다(테스트가 모든 답을 다른 방법으로 다시 구한다).
// 판마다 물음이 셋이다. 모두 답이 있는 판이다. 사다리의 물음은 걸리는 시간의 맨 앞 두 숫자가 80보다 작다(9에 가까워 칸이 헷갈리는 물음은 넣지 않는다).
//
//   1단계 가까운 곳(기본): 옆 도시, 서울에서 부산, 지구 한 바퀴를 걸어서·자전거·자동차·기차·비행기로. 몇 시간, 며칠
//   2단계 달과 태양(기본): 달과 태양까지 몇 시간, 며칠, 몇 년
//   3단계 가장 가까운 별(응용): 걸어서부터 로켓까지 몇 년. 로켓으로도 10만 년이 넘는다
//   4단계 열 배 빠르면(응용): 처음 빠르기로 걸리는 시간을 보여 주고, 빠르기를 열 배나 백 배로 했을 때의 칸을 고른다
//   5단계 빛으로(도전): 빛이 달, 태양, 가장 가까운 별에서 오는 시간(1초쯤, 8분쯤, 4년쯤)과 걸어서 가는 시간
import { PLACES, checkBoard, copyBoard, copyItem, itemOk, readItem, solve, solveItem, unitFor } from './faraway.js';

/**
 * 사다리.
 *   tag   'basic'(기본) | 'applied'(응용) | 'challenge'(도전). 난이도를 알려 주는 표시일 뿐이다
 *   mode  'near' | 'moon' | 'nearest' | 'ten' | 'light' | 'make'
 */
export const LADDER = [
  { level: 1, tag: 'basic', mode: 'near' },
  { level: 2, tag: 'basic', mode: 'moon' },
  { level: 3, tag: 'applied', mode: 'nearest' },
  { level: 4, tag: 'applied', mode: 'ten' },
  { level: 5, tag: 'challenge', mode: 'light' },
  { level: 6, tag: 'challenge', mode: 'make' },
];

/** 판을 내는 맨 위 단계(그 위는 직접 만들기) */
export const TOP_LEVEL = 5;
export const MAKE_LEVEL = 6;

/** 직접 만들기의 처음 고른 것 */
export const FIRST_MAKE = { place: 'nearest', ride: 'walk' };

const board = (...texts) => ({ items: texts.map(readItem) });

/** 단계마다 정해 둔 판(차례로 돈다). 'x10'이 붙은 것은 빠르기를 바꾼 물음이다 */
export const BOARDS = {
  1: [
    board('town walk hour', 'busan car hour', 'busan bike hour'),
    board('busan walk hour', 'earth car hour', 'earth car day'),
    board('busan walk day', 'earth plane hour', 'earth walk day'),
    board('busan train hour', 'earth train day', 'earth bike hour'),
  ],
  2: [
    board('moon car day', 'moon plane day', 'sun plane year'),
    board('moon car hour', 'sun car year', 'sun walk year'),
    board('moon walk year', 'moon train hour', 'sun train year'),
    board('moon plane hour', 'sun rocket day', 'moon bike year'),
  ],
  3: [
    board('nearest car year', 'nearest plane year', 'nearest rocket year'),
    board('nearest walk year', 'nearest train year', 'nearest rocket year'),
    board('nearest bike year', 'nearest plane year', 'nearest walk year'),
    board('nearest train year', 'nearest bike year', 'nearest rocket year'),
  ],
  4: [
    board('sun car year x10', 'earth walk day x10', 'nearest plane year x10'),
    board('busan walk hour x10', 'sun walk year x100', 'nearest rocket year x100'),
    board('moon car day x10', 'nearest car year x10', 'sun plane year x10'),
    board('earth car hour x100', 'nearest walk year x10', 'moon plane hour x10'),
  ],
  5: [
    board('moon light second', 'sun light second', 'nearest light year'),
    board('sun light minute', 'nearest light day', 'sun walk year'),
    board('moon light second', 'nearest light hour', 'moon walk year'),
    board('sun light second', 'nearest light year', 'nearest walk year'),
  ],
};

export function rungOf(level) {
  const rung = LADDER.find((item) => item.level === level);
  if (!rung) throw new Error(`없는 단계예요: ${level}`);
  return rung;
}

/**
 * 판 하나를 낸다.
 * @param {number} level 1~5
 * @param {number} seed 판 번호(1부터)
 * @param {{small?: boolean}} options small: 맨 아래 단계에서 작은 판(1번 판)을 낸다(수준 맞추기에서 쓴다)
 */
export function generateBoard(level, seed, { small = false } = {}) {
  const rung = rungOf(level);
  if (rung.mode === 'make') throw new Error('직접 만들기 단계는 판을 내지 않아요');
  if (!Number.isInteger(seed) || seed < 1) throw new Error(`판 번호는 1부터예요: ${seed}`);
  const shrink = small && level === LADDER[0].level;
  const list = BOARDS[level];
  return { level, seed, small: shrink, board: copyBoard(list[((shrink ? 1 : seed) - 1) % list.length]) };
}

/** 다음 판 번호(정해 둔 판을 차례로 돈다. 이웃한 판은 늘 다르다) */
export function nextSeed(level, seed) {
  return seed + 1;
}

/** 한 번 푼 판은 적어 둔다 */
const solved = new Map();
export function solveOnce(board) {
  const key = JSON.stringify(board);
  if (!solved.has(key)) solved.set(key, solve(board));
  return solved.get(key);
}

// ---- 직접 만든 판 ----

/** 직접 고른 곳과 탈것으로 해 볼 판: 걸리는 시간 물음 하나(단위는 시간이 1 이상인 가장 긴 단위). 칸이 0~11이 아니면 null */
export function madeBoard(place, ride) {
  const unit = unitFor(place, ride);
  if (!unit) return null;
  const made = { items: [{ ask: 'trip', place, ride, unit }] };
  return checkBoard(made) === null ? made : null;
}

// ---- 더 작은 판 ----

/**
 * 물음 하나의 더 작은 꼴들(먼저 낼 것부터): 탈것, 단위, 배는 그대로 두고 더 가까운 곳으로 바꾼 꼴.
 * 바로 앞의 곳부터 차례로, 묻는 시간의 칸이 원래보다 낮고 1 이상인 것만.
 */
export function smallerItems(item) {
  const top = solveItem(item).rung;
  const out = [];
  for (let at = PLACES.indexOf(item.place) - 1; at >= 0; at--) {
    const small = copyItem({ ...item, place: PLACES[at] });
    if (!itemOk(small) || solveItem(small).rung >= top) continue;
    out.push(small);
  }
  return out;
}

/**
 * 더 작은 판들(같은 종류로 더 가까운 곳의 판). 같은 판에는 늘 같은 판들이 나온다. 모두 답이 있는 판이라 yes만 있다.
 * 물음마다 더 작은 꼴을 차례(turn 0, 1)대로 고른다. 앞의 물음과 같은 꼴이 되면 다음 꼴을 쓰고, 다음 꼴이 없으면 뺀다.
 * 더 작은 꼴이 없는 물음은 뺀다. 남는 물음이 없으면 더 작은 판이 없다(1단계의 판은 대개 그렇다).
 * @param {object} origin { mode, board }
 * @returns {{yes: object[], no: object[]}}
 */
export function smallBoards(origin) {
  const lists = origin.board.items.map(smallerItems);
  const yes = [];
  for (const turn of [0, 1]) {
    const items = [];
    for (const list of lists) {
      const order = list.slice(Math.min(turn, list.length)).concat(list.slice(0, Math.min(turn, list.length)));
      const fresh = order.find((item) => !items.some((other) => JSON.stringify(other) === JSON.stringify(item)));
      if (fresh) items.push(fresh);
    }
    if (items.length === 0) continue;
    const small = { items };
    if (checkBoard(small) !== null) throw new Error('작은 판이 규격에 맞지 않아요');
    if (!yes.some((other) => JSON.stringify(other) === JSON.stringify(small))) yes.push(small);
  }
  return { yes, no: [] };
}
